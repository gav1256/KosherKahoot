import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { cleanText, correctAnswers, requireThat } from './store.mjs';
import { animalDeadline, joinPlayer, playerCharacter } from './game.mjs';
import { ANIMAL_COUNT, animalPending, characterCount } from './animals.mjs';

const hash = token => createHash('sha256').update(token).digest('hex');
const openPhases = ['lobby', 'question', 'reveal', 'leaderboard'];
export const RECLAIM_AFTER_MS = 8000;
const revealedPhases = ['reveal', 'leaderboard', 'finished'];
function loopbackOrigin(url) {
  const host = url.hostname.toLowerCase().replace(/\.+$/, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host === '0.0.0.0' || /^127(?:\.\d{1,3}){3}$/.test(host)) return true;
  if (!host.startsWith('[')) return false;
  const pieces = host.slice(1, -1).split('::');
  const left = pieces[0] ? pieces[0].split(':') : [], right = pieces[1] ? pieces[1].split(':') : [];
  const words = (pieces.length === 1 ? left : [...left, ...Array(8 - left.length - right.length).fill('0'), ...right]).map(word => Number.parseInt(word, 16));
  if (words.slice(0, 7).every(word => word === 0) && words[7] === 1) return true;
  const mapped = words.slice(0, 5).every(word => word === 0) && [0, 65535].includes(words[5]);
  const ipv4 = words[6] * 65536 + words[7];
  return mapped && (ipv4 === 0 || Math.floor(ipv4 / 16777216) === 127);
}
export function shareOrigin(value) {
  let url;
  try { url = new URL(typeof value === 'string' ? value.trim() : ''); } catch { requireThat(false, 'Enter an HTTPS public origin.'); }
  requireThat(url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash && url.pathname === '/', 'Use an HTTPS origin without a path, credentials, query or fragment.');
  requireThat(!loopbackOrigin(url), 'Use a public HTTPS tunnel address. Localhost and loopback addresses do not work on guests\' phones.');
  requireThat(url.origin.length + '/join'.length <= 1024, 'The public join address is too long.');
  return url.origin;
}
export function bearerToken(header) {
  const match = typeof header === 'string' && /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(header);
  requireThat(match, 'Your player session is missing or expired. Join again.', 401);
  return match[1];
}
export class WebPlayers {
  constructor(store, game, { now = Date.now, maxPlayers = ANIMAL_COUNT, defaultOrigin = '' } = {}) {
    Object.assign(this, { store, game, now, maxPlayers }); this.rates = new Map(); this.seen = new Map();
    this.defaultOrigin = defaultOrigin ? shareOrigin(defaultOrigin) : '';
  }
  limit(key, maximum, window = 60000) {
    const now = this.now();
    for (const [id, value] of this.rates) if (now - value.start >= window) this.rates.delete(id);
    let counter = this.rates.get(key);
    if (!counter) { counter = { start: now, count: 0 }; this.rates.set(key, counter); }
    requireThat(++counter.count <= maximum, 'Too many requests. Please wait a moment and try again.', 429);
  }
  session(token) {
    requireThat(typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token), 'Your player session is missing or expired. Join again.', 401);
    const key = hash(token), session = this.store.data.webSessions?.[key], g = this.store.data.game;
    const player = session && session.gameId === g.id && g.players.find(p => p.id === session.playerId && p.identity.startsWith('web:'));
    requireThat(player, 'Your player session is missing or expired. Join again.', 401);
    this.seen.set(player.id, this.now());
    return { key, player, game: g };
  }
  reconnect(token) {
    let auth = this.session(token);
    if (!auth.player.connected) {
      this.store.transact(d => { d.game.players.find(p => p.id === auth.player.id).connected = true; });
      auth = this.session(token);
    }
    return auth;
  }
  join(input) {
    this.limit('joins', Math.max(300, characterCount(this.store.data.game) * 3));
    if (input.resumeToken !== undefined) {
      const auth = this.reconnect(input.resumeToken);
      return { token: input.resumeToken, playerId: auth.player.id };
    }
    const g = this.store.data.game;
    requireThat(g.id && openPhases.includes(g.phase), 'The host has not opened a game lobby yet.', 409);
    const name = cleanText(input.name, 40, 'Player name');
    const returning = this.returningPlayer(name);
    if (returning) return this.issue(returning.id, true);
    requireThat(g.players.length < characterCount(g), `This game is full (${characterCount(g)} players).`, 409);
    requireThat(g.players.filter(p => p.identity.startsWith('web:')).length < this.maxPlayers, 'This game has reached its web player limit.', 429);
    return this.issue(null, false, name);
  }
  // A guest whose phone died (or who lost the saved browser session) can join
  // again with the same name and keep their score, streak and animal. Only a
  // player who has been silent for a while can be taken over this way.
  returningPlayer(name) {
    const g = this.store.data.game, wanted = name.toLocaleLowerCase();
    return g.players.find(p => p.identity.startsWith('web:') && p.name.trim().toLocaleLowerCase() === wanted && this.now() - (this.seen.get(p.id) ?? 0) >= RECLAIM_AFTER_MS);
  }
  issue(playerId, returning, name) {
    const token = randomBytes(32).toString('base64url'), key = hash(token);
    const id = this.store.transact(d => {
      d.webSessions ??= {};
      let p;
      if (returning) {
        p = d.game.players.find(x => x.id === playerId); p.connected = true;
        for (const [old, session] of Object.entries(d.webSessions)) if (session.playerId === playerId) delete d.webSessions[old];
      } else p = joinPlayer(d, { identity: `web:${randomUUID()}`, name, now: this.now() });
      d.webSessions[key] = { playerId: p.id, gameId: d.game.id, createdAt: this.now() };
      return p.id;
    });
    this.seen.set(id, this.now());
    return { token, playerId: id, ...(returning ? { returning: true } : {}) };
  }
  answer(token, input) {
    const auth = this.reconnect(token); this.limit(`answer:${auth.key}`, 60);
    const g = this.store.data.game, q = g.quiz?.questions[g.questionIndex];
    requireThat(input.gameId === g.id && q && input.questionId === q.id, 'This answer belongs to a different question. Watch the current screen.', 409);
    this.game.answer(auth.player.id, input.answer);
  }
  animal(token, input) {
    const auth = this.reconnect(token); this.limit(`animal:${auth.key}`, 60);
    this.game.chooseAnimal(auth.player.id, input.avatar, input.gameId);
  }
  state(token) {
    this.game.tick();
    const auth = this.reconnect(token); this.limit(`state:${auth.key}`, 300);
    const g = this.store.data.game, submission = g.submissions[auth.player.id];
    return {
      serverNow: this.now(), ...this.shared(),
      self: { id: auth.player.id, name: auth.player.name, score: auth.player.score, streak: auth.player.streak, answered: Boolean(submission), answer: submission?.answer ?? null, ...playerCharacter(auth.player, g), animalChoiceEndsAt: animalDeadline(auth.player, g), animalPending: animalPending(auth.player) }
    };
  }
  // The part of the state that is the same for every player, worked out once per
  // change (each change replaces store.data) and not again for each phone.
  shared() {
    if (this.sharedFor === this.store.data) return this.sharedState;
    const g = this.store.data.game, q = g.quiz?.questions[g.questionIndex];
    const image = q?.image ? `/play-image/${q.image.slice('/uploads/'.length)}?game=${encodeURIComponent(g.id)}&q=${encodeURIComponent(q.id)}` : null;
    const question = q ? { id: q.id, text: q.text, textHe: q.textHe ?? '', answers: [...q.answers], answersHe: q.answers.map((_, index) => q.answersHe?.[index] ?? ''), textYi: q.textYi ?? '', answersYi: q.answers.map((_, index) => q.answersYi?.[index] ?? ''), textFr: q.textFr ?? '', answersFr: q.answers.map((_, index) => q.answersFr?.[index] ?? ''), image, zoom: q.zoom, focusX: q.focusX, focusY: q.focusY } : null;
    const result = {
      gameId: g.id, phase: g.phase, questionIndex: g.questionIndex, questionNumber: g.questionIndex + 1,
      questionCount: g.quiz.questions.length, startedAt: g.startedAt, endsAt: g.endsAt,
      quiz: { title: g.quiz.title, titleHe: g.quiz.titleHe ?? '', titleYi: g.quiz.titleYi ?? '', titleFr: g.quiz.titleFr ?? '', languages: g.quiz.languages ?? ['he', 'en'] }, question,
      // The phone screen lists the first 50.
      leaderboard: [...g.players].sort((a, b) => b.score - a.score).slice(0, 50).map(p => ({ name: p.name, score: p.score, streak: p.streak, ...playerCharacter(p, g) })),
      answeredCount: Object.keys(g.submissions).length, playerCount: g.players.length, animalChoices: this.game.animalChoices()
    };
    if (q && revealedPhases.includes(g.phase)) {
      result.correctIndex = q.correctIndex; result.correctIndexes = correctAnswers(q); result.answerCounts = q.answers.map(() => 0);
      for (const s of Object.values(g.submissions)) result.answerCounts[s.answer]++;
    }
    this.sharedFor = this.store.data; this.sharedState = result;
    return result;
  }
  currentImage(filename, gameId, questionId) {
    const g = this.store.data.game, q = g.quiz?.questions[g.questionIndex];
    requireThat(['question', ...revealedPhases].includes(g.phase) && g.id === gameId && q?.id === questionId && q.image === `/uploads/${filename}` && /^[a-f0-9-]+\.(png|jpg|webp|gif)$/.test(filename), 'Image not found.', 404);
    return filename;
  }
  share() {
    const origin = this.defaultOrigin || this.store.data.settings.publicUrl;
    return { url: origin ? `${origin}/join` : null, configured: Boolean(origin), qrUrl: origin ? '/api/share/qr' : null };
  }
  setShare(value) {
    const origin = shareOrigin(value);
    requireThat(!this.defaultOrigin || origin === this.defaultOrigin, 'The public join address is set by the host configuration.', 409);
    this.store.transact(d => { d.settings.publicUrl = origin; });
    return this.share();
  }
}
