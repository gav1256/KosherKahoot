// One live game (its quiz, players, scores, phone calls and saved history),
// running inside a Cloudflare Durable Object. The game rules are the same
// modules the Windows version uses (lib/*.mjs); only storage, timers and the
// web layer are different here.
import { DurableObject } from 'cloudflare:workers';
import { AppError, requireThat, validateQuiz } from '../lib/store.mjs';
const SAMPLE_IDS = ['welcome', 'planet', 'honey', 'music', 'finish'];
import { Game } from '../lib/game.mjs';
import { Telnyx } from '../lib/telnyx.mjs';
import { Event } from '../lib/event.mjs';
import { WebPlayers, bearerToken } from '../lib/web.mjs';
import { animalPending } from '../lib/animals.mjs';
import { createTranslator } from '../lib/translation.mjs';
import { CloudStore, freshData } from './store.mjs';
import { qrSvgFor, json, readJson, errorResponse, imageTypes, storeImage } from './common.mjs';

const quizFormat = 'rosenthal-channukah-quiz';

export class GameRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.store = new CloudStore(ctx.storage.kv);
    this.pushTimer = null;
    if (this.store.data) this.boot();
  }

  get cloud() { return this.store.data?.cloud ?? {}; }
  get isPhoneGame() { return this.cloud.slug === (this.env.PHONE_GAME || 'rosenthal'); }

  boot() {
    const env = this.env, phone = this.isPhoneGame, origin = this.cloud.origin;
    const phoneEnv = phone ? { ...env, TELNYX_WEBHOOK_ORIGIN: env.TELNYX_WEBHOOK_ORIGIN || origin } : {};
    this.game = new Game(this.store, { recover: false });
    this.web = new WebPlayers(this.store, this.game, {});
    const baseLimit = this.web.limit.bind(this.web);
    // Pushing state to open screens is not a guest request; never rate limit it.
    this.web.limit = (...args) => { if (!this.pushing) baseLimit(...args); };
    this.web.share = () => {
      const url = `${this.cloud.origin}/g/${this.cloud.slug}/join`;
      return { url, configured: true, qrUrl: '/api/share/qr' };
    };
    this.web.setShare = () => { throw new AppError('The join link is set automatically online.', 409); };
    this.phoneNumber = phone ? env.TELNYX_PHONE_NUMBER ?? '' : '';
    this.event = new Event(this.store, { env: phoneEnv, trustSaved: true, timeoutMs: 10000, adoptGameAssignment: true, onDisable: id => { this.telnyx.endManagedCalls(id); this.background(); } });
    this.telnyx = new Telnyx(this.store, this.game, { apiKey: phone ? env.TELNYX_API_KEY ?? '' : '', publicKey: phone ? env.TELNYX_PUBLIC_KEY ?? '' : '', phoneNumber: this.phoneNumber, event: this.event });
    void this.event.ready.catch(() => {});
    const google = createTranslator({ loadCredentials: async () => env.GOOGLE_TRANSLATION_CREDENTIALS || '' });
    // Online: Google Translate when a credential is set, otherwise Cloudflare Workers AI.
    this.translate = env.GOOGLE_TRANSLATION_CREDENTIALS || !env.AI ? google : async input => {
      requireThat(Array.isArray(input?.items) && input.items.length >= 1 && input.items.length <= 6, 'Send between one and six quiz fields.');
      return Promise.all(input.items.map(async item => {
        requireThat(['en', 'he'].includes(item?.source) && typeof item.text === 'string' && item.text.trim() && item.text.length <= 2000, 'Provide English or Hebrew text for each quiz field.');
        const result = await env.AI.run('@cf/meta/m2m100-1.2b', { text: item.text.trim(), source_lang: item.source, target_lang: item.source === 'en' ? 'he' : 'en' });
        const text = String(result?.translated_text ?? '').trim();
        requireThat(text, 'Translation returned nothing. Please try again.', 502);
        return text;
      }));
    };
    this.demoEnabled = env.DEMO_MODE !== 'false';
  }

  advance() { this.event.tick(); this.game.tick(); this.telnyx.announce(); }
  background() {
    void this.telnyx.drain().catch(() => {}).finally(() => this.schedule());
  }

  // ----- timers: one alarm at the next moment something must happen -----
  nextDeadline() {
    const d = this.store.data, g = d.game, now = Date.now(), times = [];
    if (g.phase === 'question') times.push(g.endsAt);
    if (g.phase !== 'lobby') for (const p of g.players) if (animalPending(p)) times.push(p.animalChoiceEndsAt);
    const e = d.event;
    if (e?.owned && !e.untilClose && ['active', 'activating', 'attention'].includes(e.phase)) times.push(Date.parse(e.endsAt));
    for (const c of d.commands) if (c.status === 'queued') times.push(c.retryAt ?? now);
    for (const c of Object.values(d.calls)) if (c.capacity && c.state === 'answered') times.push(c.capacityEndsAt);
    const valid = times.filter(Number.isFinite);
    return valid.length ? Math.min(...valid) : null;
  }
  schedule() {
    if (!this.store.data) return;
    const at = this.nextDeadline();
    if (at === null) void this.ctx.storage.deleteAlarm();
    else void this.ctx.storage.setAlarm(Math.max(at + 20, Date.now() + 20));
  }
  async alarm() {
    if (!this.store.data) return;
    try { this.advance(); } catch { /* the next request or alarm retries */ }
    this.background();
    this.pushNow();
    this.schedule();
  }

  // ----- live screens over websockets -----
  hostState(view) {
    const state = { ...this.game.state({ phoneNumber: this.phoneNumber }, this.telnyx.status(this.demoEnabled)), share: this.web.share(), paid: { configured: false, unlocked: true }, cloud: { slug: this.cloud.slug, title: this.cloud.title, titleHe: this.cloud.titleHe } };
    if (view === 'host') for (const player of state.game.players) {
      const hostName = this.telnyx.hostName(player.id); if (hostName !== undefined) player.hostName = hostName;
    }
    return state;
  }
  viewFor(info) {
    try {
      if (info.view === 'player') {
        if (!info.token) return null;
        return { type: 'state', token: info.token, status: 200, body: this.web.state(info.token) };
      }
      return { type: 'state', status: 200, body: this.hostState(info.view) };
    } catch (error) {
      return { type: 'state', token: info.token, status: error instanceof AppError ? error.status : 500, body: { error: error instanceof AppError ? error.message : 'The server could not complete this request.' } };
    }
  }
  sendTo(ws) {
    const info = ws.deserializeAttachment() ?? {};
    this.pushing = true;
    let message;
    try { message = this.viewFor(info); } finally { this.pushing = false; }
    if (message) try { ws.send(JSON.stringify(message)); } catch { /* closed */ }
  }
  pushNow() {
    clearTimeout(this.pushTimer); this.pushTimer = null;
    for (const ws of this.ctx.getWebSockets()) this.sendTo(ws);
  }
  push() {
    if (this.pushTimer) return;
    this.pushTimer = setTimeout(() => this.pushNow(), 100);
  }
  async webSocketMessage(ws, message) {
    if (!this.store.data) return;
    let input;
    try { input = JSON.parse(typeof message === 'string' ? message : new TextDecoder().decode(message)); } catch { return; }
    const info = ws.deserializeAttachment() ?? {};
    if (input?.type === 'auth' && info.view === 'player' && typeof input.token === 'string' && input.token.length <= 64) {
      ws.serializeAttachment({ ...info, token: input.token });
    }
    try { this.advance(); } catch { /* still answer with the saved state */ }
    this.sendTo(ws);
  }
  async webSocketClose(ws, code) { try { ws.close(code === 1005 ? 1000 : code, 'bye'); } catch { /* already closed */ } }
  async webSocketError() {}

  // ----- requests from the Worker -----
  async fetch(request) {
    const url = new URL(request.url), path = url.pathname, method = request.method;
    const admin = request.headers.get('x-kk-admin') === '1';
    try {
      if (path === '/internal/init' && method === 'POST') return json(201, this.init(await request.json()));
      requireThat(this.store.data, 'This game does not exist.', 404);
      const origin = request.headers.get('x-kk-origin');
      if (origin && origin !== this.cloud.origin && !/^http:\/\/(localhost|127\.)/.test(origin)) this.store.transact(d => { d.cloud.origin = origin; });

      if (path === '/internal/summary') return json(200, this.summary());
      if (path === '/internal/remove-samples' && method === 'POST') return json(200, this.removeSamples());
      if (path === '/internal/link-submissions' && method === 'POST') return json(200, this.linkSubmissions((await request.json()).items));
      if (path === '/internal/remove-question' && method === 'POST') { const { id } = await request.json(); return json(200, this.removeQuestion(id)); }
      if (path === '/internal/edit-question' && method === 'POST') { const { id, question } = await request.json(); return json(200, this.editQuestion(id, question)); }
      if (path === '/internal/add-question' && method === 'POST') return json(200, this.addQuestion(await request.json()));
      if (path === '/internal/update' && method === 'POST') return json(200, this.updateInfo(await request.json()));

      if (path === '/api/ws') {
        requireThat(request.headers.get('upgrade') === 'websocket', 'Expected a websocket.', 426);
        const view = url.searchParams.get('view');
        requireThat(['player', 'host', 'board'].includes(view), 'Unknown screen.', 400);
        requireThat(view === 'player' || admin, 'Sign in as the host first.', 401);
        const pair = new WebSocketPair();
        this.ctx.acceptWebSocket(pair[1]);
        pair[1].serializeAttachment({ view });
        if (view !== 'player') this.sendTo(pair[1]);
        return new Response(null, { status: 101, webSocket: pair[0] });
      }

      if (path === '/api/telnyx' && method === 'POST') {
        requireThat(this.isPhoneGame, 'Phone calls go to another game.', 404);
        const raw = new Uint8Array(await request.arrayBuffer());
        requireThat(raw.length <= 256 * 1024, 'Request is too large.', 413);
        const headers = Object.fromEntries(request.headers);
        const result = this.telnyx.receive(Buffer.from(raw), headers);
        this.advance(); this.background(); this.push(); this.schedule();
        return json(200, result);
      }

      const playerRoutes = ['/api/web/join', '/api/web/state', '/api/web/answer', '/api/web/animal'];
      if (playerRoutes.includes(path)) {
        this.web.limit('public', 60000);
        this.advance();
        let response;
        if (method === 'POST' && path === '/api/web/join') response = json(201, this.web.join(await readJson(request, 4096)));
        else if (method === 'GET' && path === '/api/web/state') response = json(200, this.web.state(bearerToken(request.headers.get('authorization'))));
        else if (method === 'POST' && path === '/api/web/answer') {
          const token = bearerToken(request.headers.get('authorization')), input = await readJson(request, 4096);
          this.web.answer(token, input); response = json(200, { ok: true });
        } else if (method === 'POST' && path === '/api/web/animal') {
          const token = bearerToken(request.headers.get('authorization')), input = await readJson(request, 4096);
          this.web.animal(token, input); response = json(200, { ok: true });
        } else throw new AppError('Route not found.', 404);
        this.after(method);
        return response;
      }

      requireThat(admin, 'Sign in as the host first.', 401);
      this.advance();
      const response = await this.hostRoute(request, url, method, path);
      this.after(method);
      return response;
    } catch (error) {
      return errorResponse(error);
    }
  }
  after(method) {
    this.background();
    if (method !== 'GET') this.push();
    this.schedule();
  }

  async hostRoute(request, url, method, path) {
    const { store, game } = this;
    if (method === 'GET' && path === '/api/state') return json(200, this.hostState(url.searchParams.get('view') === 'host' ? 'host' : 'board'));
    if (method === 'GET' && path === '/api/export') return json(200, { ...store.data, calls: undefined, commands: undefined, events: undefined, webSessions: undefined }, { 'Content-Disposition': `attachment; filename="${this.cloud.slug}-backup.json"` });
    if (method === 'PUT' && path === '/api/quiz') return json(200, { quiz: game.saveQuiz(await readJson(request)) });
    if (method === 'GET' && path === '/api/quiz/file') return this.exportQuiz();
    if (method === 'POST' && path === '/api/quiz/file') {
      requireThat(['idle', 'finished'].includes(store.data.game.phase), 'Finish the current game before editing the quiz.', 409);
      return json(200, { quiz: await this.importQuiz(request) });
    }
    if (method === 'POST' && path === '/api/quiz/translate') {
      requireThat(['idle', 'finished'].includes(store.data.game.phase), 'Finish the current game before editing the quiz.', 409);
      return json(200, { suggestions: await this.translate(await readJson(request, 24 * 1024)) });
    }
    if (method === 'POST' && path === '/api/paid-access') return json(200, { configured: false, unlocked: true });
    if (method === 'POST' && path === '/api/share') return json(200, { share: this.web.share() });
    if (method === 'POST' && path === '/api/settings') return json(200, { settings: game.configureAnimalSeconds((await readJson(request, 4096)).animalChoiceSeconds) });
    if (method === 'GET' && path === '/api/share/qr') return new Response(qrSvgFor(this.web.share().url), { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8' } });
    if (method === 'POST' && path === '/api/event') {
      requireThat(this.isPhoneGame, 'The phone line belongs to another game.', 409);
      const input = await readJson(request);
      requireThat(['activate', 'restore'].includes(input.action), 'Unknown event action.');
      const status = input.action === 'activate' ? this.event.activate(input) : this.event.restore();
      void this.event.running?.finally(() => { this.push(); this.schedule(); });
      return json(202, { event: status });
    }
    if (method === 'POST' && path === '/api/game') { const input = await readJson(request); game.action(input.action, input.joinCode); this.advance(); return json(200, { ok: true }); }
    if (method === 'POST' && path === '/api/player') { const input = await readJson(request); game.rename(input.id, input.name); return json(200, { ok: true }); }
    if (method === 'POST' && path.startsWith('/api/demo/')) {
      requireThat(this.demoEnabled, 'Demo players are disabled.', 403);
      const input = await readJson(request), kind = path.slice('/api/demo/'.length);
      const demo = () => requireThat(store.data.game.players.some(p => p.id === input.playerId && p.identity.startsWith('demo:')), 'Demo player not found.', 404);
      if (kind === 'join') return json(201, { playerId: game.demoJoin(input.name) });
      if (kind === 'animal') { demo(); game.chooseAnimal(input.playerId, input.avatar, input.gameId); return json(200, { ok: true }); }
      if (kind === 'answer') { demo(); game.answer(input.playerId, input.answer); return json(200, { ok: true }); }
      if (kind === 'disconnect') { game.disconnect(input.playerId); return json(200, { ok: true }); }
    }
    throw new AppError('Route not found.', 404);
  }

  // ----- game set-up and the question submissions page -----
  init(input) {
    requireThat(!this.store.data, 'This game already exists.', 409);
    const data = freshData({ quiz: input.quiz, history: input.history });
    data.cloud = { slug: input.slug, title: input.title, titleHe: input.titleHe ?? '', origin: input.origin ?? '' };
    this.store.create(data);
    this.boot();
    return this.summary();
  }
  updateInfo(input) {
    this.store.transact(d => {
      if (typeof input.title === 'string') d.cloud.title = input.title;
      if (typeof input.titleHe === 'string') d.cloud.titleHe = input.titleHe;
    });
    return this.summary();
  }
  summary() {
    const d = this.store.data, g = d.game;
    return { slug: this.cloud.slug, title: this.cloud.title, titleHe: this.cloud.titleHe, questionCount: d.quiz.questions.length, samples: d.quiz.questions.filter(q => SAMPLE_IDS.includes(q.id)).length, phase: g.phase, players: g.players.length, gamesPlayed: d.history.length, phone: this.isPhoneGame };
  }
  removeSamples() {
    // Drop the example questions every new game starts with (only if real ones remain).
    let quiz;
    this.store.transact(d => {
      const rest = d.quiz.questions.filter(q => !SAMPLE_IDS.includes(q.id));
      requireThat(rest.length > 0, 'Add or approve at least one question before removing the samples.', 409);
      quiz = validateQuiz({ ...d.quiz, questions: rest });
      d.quiz = quiz;
    });
    this.push();
    return { questionCount: quiz.questions.length };
  }
  addQuestion(question) {
    // The approved question joins the game's saved quiz. A game already in
    // progress keeps its own copy; the new question is there from the next lobby.
    let quiz;
    this.store.transact(d => {
      quiz = validateQuiz({ ...d.quiz, questions: [...d.quiz.questions, question] });
      d.quiz = quiz;
    });
    this.push();
    return { questionCount: quiz.questions.length, questionId: quiz.questions.at(-1).id };
  }

  linkSubmissions(items) {
    // One-time repair: questions approved before names were kept get their
    // sender's name, matched by question and answer text. Returns key -> question id.
    const same = (a, b) => JSON.stringify([a.text ?? '', a.textHe ?? '', a.answers, a.answersHe ?? []]) === JSON.stringify([b.text ?? '', b.textHe ?? '', b.answers, b.answersHe ?? []]);
    const links = {};
    this.store.transact(d => {
      for (const item of items) {
        const q = d.quiz.questions.find(x => !Object.values(links).includes(x.id) && same(x, item));
        if (!q) continue;
        links[item.key] = q.id;
        if (item.author && !q.author) q.author = String(item.author).trim().slice(0, 60);
      }
    });
    this.push();
    return { links };
  }

  removeQuestion(id) {
    let quiz;
    this.store.transact(d => {
      const rest = d.quiz.questions.filter(q => q.id !== id);
      requireThat(rest.length < d.quiz.questions.length, 'This question is no longer in the game.', 404);
      requireThat(rest.length > 0, 'The game needs at least one question.', 409);
      quiz = validateQuiz({ ...d.quiz, questions: rest });
      d.quiz = quiz;
    });
    this.push();
    return { questionCount: quiz.questions.length };
  }
  editQuestion(id, question) {
    // An approved question was edited on the admin page: change the game's saved copy.
    let quiz;
    this.store.transact(d => {
      const index = d.quiz.questions.findIndex(q => q.id === id);
      requireThat(index >= 0, 'This question is no longer in the game. It may have been deleted on the host screen.', 404);
      const questions = [...d.quiz.questions];
      questions[index] = { ...question, id };
      quiz = validateQuiz({ ...d.quiz, questions });
      d.quiz = quiz;
    });
    this.push();
    return { questionCount: quiz.questions.length };
  }

  // ----- quiz backup file (same format as the Windows version) -----
  async exportQuiz() {
    const quiz = this.store.data.quiz, hub = this.env.HUB.get(this.env.HUB.idFromName('hub'));
    const names = [...new Set(quiz.questions.flatMap(q => q.image ? [q.image.slice('/uploads/'.length)] : []))];
    let out = `${JSON.stringify({ format: quizFormat, version: 1, quiz })}\n`;
    for (const name of names) {
      const response = await hub.fetch(`https://hub/images/${name}`);
      requireThat(response.ok, 'A quiz photo is missing or unreadable.', 409);
      out += `${JSON.stringify({ name, data: Buffer.from(await response.arrayBuffer()).toString('base64') })}\n`;
    }
    return new Response(out, { headers: { 'Content-Type': 'application/x-ndjson', 'Content-Disposition': 'attachment; filename="Rosenthal-Channukah-Quiz.jsonl"' } });
  }
  async importQuiz(request) {
    requireThat(request.headers.get('content-type') === 'application/x-ndjson', 'Choose a Rosenthal Channukah quiz file.');
    const text = await request.text();
    requireThat(text.length <= 40 * 1024 * 1024, 'The quiz file is too large.', 413);
    const rows = text.split('\n').filter(row => row.trim()).map(row => { try { return JSON.parse(row); } catch { throw new AppError('This file is not a valid Rosenthal Channukah quiz.'); } });
    requireThat(rows[0]?.format === quizFormat && rows[0].version === 1, 'This file is not a valid Rosenthal Channukah quiz.');
    const quiz = validateQuiz(rows[0].quiz);
    const expected = new Set(quiz.questions.flatMap(q => q.image ? [q.image.slice('/uploads/'.length)] : []));
    const photos = new Map();
    for (const row of rows.slice(1)) {
      requireThat(expected.has(row?.name) && !photos.has(row.name), 'The quiz file has an unexpected or duplicate photo.');
      const type = imageTypes[row.name.split('.').pop()];
      photos.set(row.name, (await storeImage(this.env, { type, data: row.data })).url);
    }
    requireThat(photos.size === expected.size, 'The quiz file is incomplete.');
    for (const q of quiz.questions) if (q.image) q.image = photos.get(q.image.slice('/uploads/'.length));
    return this.game.saveQuiz(quiz);
  }
}
