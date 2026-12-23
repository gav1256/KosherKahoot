// One live game (its quiz, players, scores, phone calls and saved history),
// running inside a Cloudflare Durable Object. The game rules are the same
// modules the Windows version uses (lib/*.mjs); only storage, timers and the
// web layer are different here.
import { DurableObject } from 'cloudflare:workers';
import { AppError, requireThat, validateQuiz } from '../lib/store.mjs';
const SAMPLE_IDS = ['welcome', 'planet', 'honey', 'music', 'finish'];
import { Game } from '../lib/game.mjs';
import { goneHidden, isCaller, Telnyx, phoneNumbersFrom } from '../lib/telnyx.mjs';
const FILLER = Object.freeze({ IL: '+972 3-000-0000', US: '+1 800-000-0000', GB: '+44 20 0000 0000', CA: '+1 416-000-0000' });
// One filler per real number's country (in the same order), so the screens look the same before and after go-live.
const fillerNumbers = list => list.map(n => ({ country: n.country, number: FILLER[n.country] ?? '+000 000 0000' }));
// A call still open this long is charged and stops counting (a lost hang-up).
const MAX_CALL_MS = 4 * 3600 * 1000;
import { WebPlayers, bearerToken } from '../lib/web.mjs';
import { animalPending, characterIds, MAX_CHARACTERS } from '../lib/animals.mjs';
import { googleTranslate } from './translate.mjs';
import { CloudStore, freshData } from './store.mjs';
import { qrSvgFor, json, readJson, errorResponse, imageTypes, storeImage } from './common.mjs';
import { makeZip, readZip } from './zip.mjs';

const quizFormat = 'rosenthal-channukah-quiz';
const safeName = text => String(text || 'quiz').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'quiz';

export class GameRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.store = new CloudStore(ctx.storage.kv);
    this.pushTimer = null;
    if (this.store.data) this.boot();
  }

  get cloud() { return this.store.data?.cloud ?? {}; }
  // Phone call-in comes with the game's plan (set by the Hub). Games from before
  // plans existed: only the first phone game.
  get isPhoneGame() { return this.cloud.phone ?? this.cloud.slug === (this.env.PHONE_GAME || 'rosenthal'); }
  hub() { return this.env.HUB.get(this.env.HUB.idFromName('hub')); }

  boot() {
    const env = this.env, phone = this.isPhoneGame;
    this.game = new Game(this.store, { recover: false });
    // The game's plan (characterCount) limits players online, not a fixed web cap.
    this.web = new WebPlayers(this.store, this.game, { maxPlayers: MAX_CHARACTERS });
    const baseLimit = this.web.limit.bind(this.web);
    // Pushing state to open screens is not a guest request; never rate limit it.
    this.web.limit = (...args) => { if (!this.pushing) baseLimit(...args); };
    this.web.share = () => {
      const url = `${this.cloud.origin}/g/${this.cloud.slug}/join`;
      return { url, configured: true, qrUrl: '/api/share/qr', code: this.cloud.code ?? '', site: this.cloud.origin };
    };
    this.web.setShare = () => { throw new AppError('The join link is set automatically online.', 409); };
    this.phoneNumbers = phone ? phoneNumbersFrom(env) : [];
    this.phoneNumber = this.phoneNumbers[0]?.number ?? '';
    // Pages show filler numbers until real ones are bought; set PHONE_DISPLAY=live
    // to show the real list. Call routing always uses the real numbers.
    this.shownNumbers = env.PHONE_DISPLAY === 'live' ? this.phoneNumbers : fillerNumbers(this.phoneNumbers);
    // One shared number for every game: the phone line (cloud/phone.mjs) answers,
    // asks for the game code and hands the call over here. No per-game routing.
    // The keys stay when the phones close, to finish the calls still on the line.
    this.telnyx = new Telnyx(this.store, this.game, { apiKey: env.TELNYX_API_KEY ?? '', publicKey: env.TELNYX_PUBLIC_KEY ?? '', phoneNumber: this.phoneNumber, phoneNumbers: this.phoneNumbers, timeoutMs: 10000 });
    // Google Translate when a Google secret is set (cloud/translate.mjs); otherwise off.
    this.translate = googleTranslate(env);
    this.demoEnabled = env.DEMO_MODE !== 'false';
  }

  advance() { this.game.tick(); this.telnyx.announce(); }
  background() {
    void this.telnyx.drain().catch(() => {}).finally(() => this.schedule());
  }

  // ----- timers: one alarm at the next moment something must happen -----
  nextDeadline() {
    const d = this.store.data, g = d.game, now = Date.now(), times = [];
    if (g.phase === 'question') times.push(g.endsAt);
    const auto = this.game.autoAt(); if (auto !== null) times.push(auto);
    if (g.phase !== 'lobby') for (const p of g.players) if (animalPending(p)) times.push(p.animalChoiceEndsAt);
    for (const c of d.commands) if (c.status === 'queued') times.push(c.retryAt ?? now);
    for (const c of Object.values(d.calls)) if (c.capacity && c.state === 'answered') times.push(c.capacityEndsAt);
    for (const start of Object.values(d.cloud?.meter ?? {})) times.push(start + MAX_CALL_MS + 1000);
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
    await this.settle();
    this.schedule();
  }

  phoneMinutesLeft() { const left = this.phoneSecondsLeft(); return left === null ? null : Math.floor(left / 60); }
  // ----- phones paid for one by one -----
  // Remembers each different phone on the line since the card was held, and the most players
  // there were in a game with callers. The hub asks for it when it charges the card.
  // Callers left over from before the hold do not count. Hidden numbers cannot be told apart,
  // so they count by how many were on the line at once: calling again is not another phone.
  countPhones(call = false) {
    const d = this.store.data, count = d?.cloud?.phones;
    if (!count || count.closed) return;
    const players = d.game.players.filter(p => !p.identity.startsWith('demo:') && !goneHidden(p)), known = new Set(count.ids);
    const live = players.filter(p => isCaller(p) && p.connected), fresh = live.map(p => p.identity).filter(id => id.startsWith('phone:') && !known.has(id));
    for (const id of fresh) known.add(id);
    const callers = players.filter(p => known.has(p.identity) || p.identity.startsWith('call:'));
    const hidden = Math.max(count.hidden, live.filter(p => p.identity.startsWith('call:')).length);
    const most = callers.length ? Math.max(count.players, players.filter(p => !isCaller(p)).length + callers.length) : count.players;
    const changed = fresh.length || hidden !== count.hidden;
    if (!changed && most === count.players && !call) return;
    this.store.transact(x => { const c = x.cloud.phones; c.ids.push(...fresh); c.hidden = hidden; c.players = most; if (call || changed) c.lastAt = Date.now(); });
  }
  // The hub reads the count, and closes the phones when it charges the card: 'calls' also ends every call,
  // with its minutes reported before the answer.
  async phonesUsed(hold, close) {
    this.countPhones();
    const c = this.cloud.phones;
    if (c?.hold !== hold) return { phones: 0, players: 0, lastAt: 0 };
    if (close) this.store.transact(d => { d.cloud.phones.closed = true; });
    if (close === 'calls') {
      this.telnyx.hangUpAll(`phones-closed:${hold}`);
      this.after('POST');
      await this.reporting;
      await this.settle();
    }
    return { phones: c.ids.length + c.hidden, players: c.players, lastAt: c.lastAt };
  }
  // ----- phone minutes -----
  // phoneSeconds: what the plan has left (null = no limit). Calls still running
  // count against it, so a full line cannot start more calls than it has time for.
  phoneSecondsLeft(now = Date.now()) {
    const left = this.cloud.phoneSeconds;
    if (left === null || left === undefined) return null;
    const running = Object.values(this.cloud.meter ?? {}).reduce((sum, start) => sum + Math.max(0, now - start) / 1000, 0);
    return Math.max(0, Math.floor(left - running));
  }
  // Every finished call is charged in whole minutes (as the phone company bills us),
  // taken off here at once and sent to the hub, which keeps the real balance.
  async settle(now = Date.now()) {
    const d = this.store.data;
    if (!d?.cloud) return;
    const meter = d.cloud.meter ?? {}, done = [];
    for (const [callId, start] of Object.entries(meter)) {
      const c = d.calls[callId];
      if (!c || ['ended', 'replaced'].includes(c.state) || now - start > MAX_CALL_MS) done.push([callId, Math.ceil(Math.max(1, now - start) / 60000) * 60]);
    }
    if (done.length) this.store.transact(x => {
      for (const [callId, seconds] of done) {
        delete x.cloud.meter[callId];
        x.cloud.unreported = (x.cloud.unreported ?? 0) + seconds;
        x.cloud.phoneUsed = (x.cloud.phoneUsed ?? 0) + seconds;
        if (typeof x.cloud.phoneSeconds === 'number') x.cloud.phoneSeconds = Math.max(0, x.cloud.phoneSeconds - seconds);
      }
    });
    const seconds = this.cloud.unreported ?? 0;
    if (!seconds || this.reporting) return;
    let reported;
    this.reporting = new Promise(resolve => { reported = resolve; });
    try {
      const response = await this.hub().fetch(`https://hub/games/${this.cloud.slug}/phone-usage`, { method: 'POST', body: JSON.stringify({ seconds }) });
      if (response.ok) {
        const plan = await response.json();
        this.store.transact(x => {
          x.cloud.unreported = Math.max(0, (x.cloud.unreported ?? 0) - seconds);
          // Anything used while we waited is taken off the hub's fresh number too.
          if (plan.phoneSeconds === null || typeof plan.phoneSeconds === 'number') x.cloud.phoneSeconds = plan.phoneSeconds === null ? null : Math.max(0, plan.phoneSeconds - x.cloud.unreported);
        });
        this.push();
      }
    } catch { /* kept in unreported; sent with the next call */ } finally { this.reporting = null; reported(); }
  }

  // Before the game is deleted: hang up on everyone still on the line, count their minutes, and stop
  // the phone code, which would otherwise save the deleted game again when Telnyx answers.
  async stopCalls() {
    this.telnyx.hangUpAll();
    await this.settle();
    await Promise.race([this.telnyx.drain().catch(() => {}), new Promise(done => setTimeout(done, 5000))]);
    await this.telnyx.close().catch(() => {});
  }
  // The names of the pictures in the quiz and in the game being played.
  pictures() {
    const d = this.store.data, used = q => q.image ? [q.image.slice('/uploads/'.length)] : [];
    return [...new Set([...d.quiz.questions, ...(d.game.quiz?.questions ?? [])].flatMap(used))];
  }

  // ----- live screens over websockets -----
  hostState(view) {
    const state = { ...this.game.state({ phoneNumber: this.shownNumbers[0]?.number ?? '', phoneNumbers: this.shownNumbers }, this.telnyx.status(this.demoEnabled)), share: this.web.share(), paid: { configured: false, unlocked: true }, translation: Boolean(this.translate), cloud: { slug: this.cloud.slug, title: this.cloud.title, titleHe: this.cloud.titleHe, code: this.cloud.code ?? '', phone: this.isPhoneGame, players: this.store.data.settings.characterCount ?? 50, theme: this.store.data.settings.theme ?? 'hanukkah', themeChoice: this.cloud.themeChoice ?? 'auto', phoneMinutesLeft: this.phoneMinutesLeft() } };
    // For the host's own prompts only (never on the board or a player's screen).
    if (view === 'host') Object.assign(state.cloud, { plan: this.cloud.plan ?? '', callersUnder: this.cloud.callersUnder ?? null });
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
      if (path === '/internal/destroy' && method === 'POST') {
        if (this.store.data) await this.stopCalls();
        clearTimeout(this.pushTimer); this.pushTimer = null;
        for (const ws of this.ctx.getWebSockets()) try { ws.close(1000, 'deleted'); } catch { /* gone */ }
        await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll();
        this.store = new CloudStore(this.ctx.storage.kv);
        return json(200, { ok: true });
      }
      requireThat(this.store.data, 'This game does not exist.', 404);
      const origin = request.headers.get('x-kk-origin');
      if (origin && origin !== this.cloud.origin && !/^http:\/\/(localhost|127\.)/.test(origin)) this.store.transact(d => { d.cloud.origin = origin; });

      if (path === '/internal/pictures') return json(200, { pictures: this.pictures() });
      if (path === '/internal/summary') return json(200, this.summary());
      // Everything this game keeps, for moving the site to another server (admin backup).
      if (path === '/internal/backup') return json(200, { kv: [...this.ctx.storage.kv.list()] });
      if (path === '/internal/remove-samples' && method === 'POST') return json(200, this.removeSamples());
      if (path === '/internal/link-submissions' && method === 'POST') return json(200, this.linkSubmissions((await request.json()).items));
      if (path === '/internal/remove-question' && method === 'POST') { const { id } = await request.json(); return json(200, this.removeQuestion(id)); }
      if (path === '/internal/edit-question' && method === 'POST') { const { id, question } = await request.json(); return json(200, this.editQuestion(id, question)); }
      if (path === '/internal/add-question' && method === 'POST') return json(200, this.addQuestion(await request.json()));
      if (path === '/internal/update' && method === 'POST') return json(200, this.updateInfo(await request.json()));
      if (path === '/internal/phones') return json(200, await this.phonesUsed(url.searchParams.get('hold'), method === 'POST' ? url.searchParams.get('close') : ''));
      if (path === '/internal/entitlement' && method === 'POST') return json(200, this.applyPlan(await request.json()));
      if (path === '/internal/phone-adopt' && method === 'POST') {
        requireThat(this.isPhoneGame, 'This game has no phone line.', 409);
        const input = await request.json();
        await this.settle();
        requireThat(this.phoneSecondsLeft() !== 0, 'This game has used all its phone minutes.', 402);
        const result = this.telnyx.adopt(input);
        if (!result.duplicate) this.store.transact(d => { (d.cloud.meter ??= {})[input.callId] = Date.now(); });
        this.countPhones(true);
        this.advance(); this.background(); this.push(); this.schedule();
        return json(200, result);
      }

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
        const raw = new Uint8Array(await request.arrayBuffer());
        requireThat(raw.length <= 256 * 1024, 'Request is too large.', 413);
        // Without a phone line, only news about calls that were already here (they still have to end and be counted).
        requireThat(this.isPhoneGame || this.knowsCall(raw), 'Phone calls go to another game.', 404);
        const headers = Object.fromEntries(request.headers);
        const result = this.telnyx.receive(Buffer.from(raw), headers);
        this.countPhones(true);
        this.advance(); this.background(); this.push(); this.schedule();
        await this.settle();
        return json(200, result);
      }

      const playerRoutes = ['/api/web/join', '/api/web/state', '/api/web/answer', '/api/web/animal'];
      if (playerRoutes.includes(path)) {
        this.web.limit('public', 60000);
        this.advance();
        let response;
        if (method === 'POST' && path === '/api/web/join') { response = json(201, this.web.join(await readJson(request, 4096))); this.countPhones(); }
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
  knowsCall(raw) {
    try { return Object.hasOwn(this.store.data.calls, JSON.parse(Buffer.from(raw).toString('utf8')).data.payload.call_control_id); } catch { return false; }
  }
  after(method) {
    this.background();
    if (method !== 'GET') this.push();
    this.schedule();
  }

  async hostRoute(request, url, method, path) {
    const { store, game } = this;
    if (method === 'GET' && path === '/api/state') return json(200, this.hostState(url.searchParams.get('view') === 'host' ? 'host' : 'board'));
    if (method === 'GET' && path === '/api/export') return json(200, { ...store.data, cloud: { ...store.data.cloud, phones: undefined }, calls: undefined, commands: undefined, events: undefined, webSessions: undefined }, { 'Content-Disposition': `attachment; filename="${this.cloud.slug}-backup.json"` });
    if (method === 'PUT' && path === '/api/quiz') return json(200, { quiz: game.saveQuiz(await readJson(request)) });
    if (method === 'GET' && path === '/api/quiz/file') return this.exportQuiz();
    if (method === 'POST' && path === '/api/quiz/file') {
      requireThat(['idle', 'finished'].includes(store.data.game.phase), 'Finish the current game before editing the quiz.', 409);
      return json(200, { quiz: await this.importQuiz(request) });
    }
    if (method === 'POST' && path === '/api/quiz/translate') {
      requireThat(['idle', 'finished'].includes(store.data.game.phase), 'Finish the current game before editing the quiz.', 409);
      requireThat(this.translate, 'Translation suggestions are not available. Please type the other language yourself.', 503);
      return json(200, { suggestions: await this.translate(await readJson(request, 24 * 1024)) });
    }
    if (method === 'POST' && path === '/api/paid-access') return json(200, { configured: false, unlocked: true });
    if (method === 'POST' && path === '/api/share') return json(200, { share: this.web.share() });
    if (method === 'POST' && path === '/api/settings') { const input = await readJson(request, 4096); return json(200, { settings: input.auto ? game.configureAuto(input.auto) : game.configureAnimalSeconds(input.animalChoiceSeconds) }); }
    if (method === 'GET' && path === '/api/share/qr') return new Response(qrSvgFor(this.web.share().url), { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8' } });
    if (method === 'POST' && path === '/api/event') throw new AppError('The phone line is shared by all games now. It is switched on the admin page.', 409);
    if (method === 'POST' && path === '/api/game') {
      const input = await readJson(request);
      if (input.action === 'lobby') {
        requireThat(['idle', 'finished'].includes(store.data.game.phase), 'Finish this game before opening a new lobby.', 409);
        // Each lobby gets a fresh random join code (for the website and the phone line),
        // and the game's current plan decides how many can join.
        const response = await this.hub().fetch(`https://hub/games/${this.cloud.slug}/lobby`, { method: 'POST' });
        requireThat(response.ok, 'Could not make a join code. Please try again.', 502);
        this.applyPlan(await response.json());
      }
      game.action(input.action, input.action === 'lobby' ? '' : input.joinCode); this.advance(); return json(200, { ok: true });
    }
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
    data.cloud = { slug: input.slug, title: input.title, titleHe: input.titleHe ?? '', origin: input.origin ?? '', phone: false };
    this.store.create(data);
    this.boot();
    return this.summary();
  }
  applyPlan(input) {
    const wasPhone = this.isPhoneGame;
    this.store.transact(d => {
      if (typeof input.code === 'string') d.cloud.code = input.code;
      if (typeof input.phone === 'boolean') d.cloud.phone = input.phone;
      if (input.phoneSeconds === null || Number.isFinite(input.phoneSeconds)) d.cloud.phoneSeconds = input.phoneSeconds === null ? null : Math.max(0, input.phoneSeconds - (d.cloud.unreported ?? 0));
      if (typeof input.themeChoice === 'string') d.cloud.themeChoice = input.themeChoice;
      if (['hanukkah', 'animals'].includes(input.theme)) d.settings.theme = input.theme;
      if (input.callers === null || Number.isInteger(input.callers)) d.cloud.callers = input.callers;
      if (typeof input.plan === 'string') d.cloud.plan = input.plan;
      if (input.under === null || Number.isInteger(input.under)) d.cloud.callersUnder = input.under;
      // Phones paid for one by one: count the ones that join from here on (the hold's order id).
      if (typeof input.hold === 'string' && d.cloud.phones?.hold !== input.hold) d.cloud.phones = { hold: input.hold, ids: [], hidden: 0, players: 0, lastAt: 0 };
      if (Number.isInteger(input.players)) d.settings.characterCount = Math.max(1, Math.min(200, input.players));
      // Already-open lobbies take the new player limit at once (never below who is in).
      if (d.game.phase === 'lobby' && Number.isInteger(input.players)) {
        const next = Math.max(d.game.players.length, d.settings.characterCount);
        const ids = new Set(characterIds({ ...d.game, characterCount: next }));
        // Keep the old size only if someone already holds a character the new size would drop.
        if (d.game.players.every(p => !Number.isInteger(p.avatar) || ids.has(p.avatar))) d.game.characterCount = next;
      }
    });
    this.countPhones();
    if (wasPhone !== this.isPhoneGame) this.boot();
    this.push();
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
    return { slug: this.cloud.slug, title: this.cloud.title, titleHe: this.cloud.titleHe, languages: d.quiz.languages ?? ['he', 'en'], questionCount: d.quiz.questions.length, samples: d.quiz.questions.filter(q => SAMPLE_IDS.includes(q.id)).length, phase: g.phase, players: g.players.length, gamesPlayed: d.history.length, phone: this.isPhoneGame, phoneMinutesLeft: this.phoneMinutesLeft(), phoneMinutesUsed: Math.round((d.cloud.phoneUsed ?? 0) / 60) };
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

  // ----- quiz files: a zip with quiz.json and the pictures -----
  // (The older one-file .jsonl backups from the Windows version still open.)
  async exportQuiz() {
    const quiz = this.store.data.quiz, hub = this.hub();
    const names = [...new Set(quiz.questions.flatMap(q => q.image ? [q.image.slice('/uploads/'.length)] : []))];
    const files = [{ name: 'quiz.json', data: new TextEncoder().encode(JSON.stringify({ format: 'partyline-quiz', version: 2, quiz }, null, 1)) }];
    for (const name of names) {
      const response = await hub.fetch(`https://hub/images/${name}`);
      requireThat(response.ok, 'A quiz photo is missing or unreadable.', 409);
      files.push({ name: `pictures/${name}`, data: new Uint8Array(await response.arrayBuffer()) });
    }
    const file = `${safeName(quiz.titleHe || quiz.title)}.zip`;
    return new Response(makeZip(files), { headers: { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="quiz.zip"; filename*=UTF-8''${encodeURIComponent(file)}` } });
  }
  async importQuiz(request) {
    const raw = new Uint8Array(await request.arrayBuffer());
    requireThat(raw.length <= 40 * 1024 * 1024, 'The quiz file is too large.', 413);
    const bad = 'This file is not a quiz file from this site.';
    let quiz, pictures = new Map();
    if (raw[0] === 0x50 && raw[1] === 0x4b) {
      let files;
      try { files = await readZip(raw); } catch (error) { throw new AppError(`${bad} (${error.message})`); }
      const main = files.get('quiz.json');
      requireThat(main, bad);
      let head; try { head = JSON.parse(new TextDecoder().decode(main)); } catch { throw new AppError(bad); }
      requireThat(['partyline-quiz', quizFormat].includes(head?.format), bad);
      quiz = validateQuiz(head.quiz);
      for (const [name, data] of files) if (name.startsWith('pictures/')) pictures.set(name.slice('pictures/'.length), Buffer.from(data).toString('base64'));
    } else {
      const rows = new TextDecoder().decode(raw).split('\n').filter(row => row.trim()).map(row => { try { return JSON.parse(row); } catch { throw new AppError(bad); } });
      requireThat(rows[0]?.format === quizFormat && rows[0].version === 1, bad);
      quiz = validateQuiz(rows[0].quiz);
      for (const row of rows.slice(1)) { requireThat(typeof row?.name === 'string' && !pictures.has(row.name), 'The quiz file has a duplicate photo.'); pictures.set(row.name, row.data); }
    }
    const expected = new Set(quiz.questions.flatMap(q => q.image ? [q.image.slice('/uploads/'.length)] : []));
    const stored = new Map();
    for (const name of expected) {
      requireThat(pictures.has(name), 'The quiz file is missing a photo.');
      const type = imageTypes[name.split('.').pop()];
      stored.set(name, (await storeImage(this.env, { type, data: pictures.get(name) }, this.cloud.slug)).url);
    }
    for (const q of quiz.questions) if (q.image) q.image = stored.get(q.image.slice('/uploads/'.length));
    return this.game.saveQuiz(quiz);
  }
}
