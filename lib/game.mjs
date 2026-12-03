import { randomUUID } from 'node:crypto';
import { cleanText, emptyGame, requireThat, validateQuiz } from './store.mjs';

export function playerAvatar(id) {
  let hash = 0;
  for (let index = 0; index < id.length; index++) hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
  return hash % 12;
}
export function playerCharacter(player, game) {
  let reaction = 'idle';
  if (game && ['reveal', 'leaderboard', 'finished'].includes(game.phase)) {
    const index = game.rounds.findIndex(round => round.questionIndex === game.questionIndex);
    const result = game.rounds[index]?.results.find(result => result.playerId === player.id);
    if (result?.correct) {
      const submission = game.submissions[player.id], duration = game.endsAt - game.startedAt;
      reaction = submission && duration > 0 && submission.at >= game.startedAt && submission.at - game.startedAt <= duration * 0.25 ? 'fast' : 'happy';
    } else if (result && game.rounds[index - 1]?.results.some(result => result.playerId === player.id && result.correct)) reaction = 'sad';
  }
  return { avatar: playerAvatar(player.id), reaction };
}
export function playerView(p, submissions = {}, game = null) {
  return { id: p.id, name: p.name, connected: p.connected, score: p.score, streak: p.streak, answered: Boolean(submissions[p.id]), ...(game ? playerCharacter(p, game) : {}) };
}
export function joinPlayer(data, { identity, name, callId = null }) {
  let p = data.game.players.find(p => p.identity === identity);
  if (!p) {
    p = { id: randomUUID(), identity, name, connected: true, score: 0, streak: 0, currentCall: callId };
    data.game.players.push(p);
  }
  p.connected = true; p.currentCall = callId;
  return p;
}
export function submitAnswer(data, playerId, answer, now) {
  const g = data.game;
  requireThat(Number.isInteger(answer) && answer >= 0 && answer <= 3, 'Answer must be 0, 1, 2 or 3.');
  requireThat(g.phase === 'question' && now < g.endsAt, 'This question is closed.', 409);
  const p = g.players.find(p => p.id === playerId);
  requireThat(p?.connected, 'Join the game before answering.', 409);
  requireThat(!g.submissions[playerId], 'Your first answer is already locked in.', 409);
  g.submissions[playerId] = { answer, at: Math.max(now, g.startedAt) };
}
export function reveal(data, now, recovered = false) {
  const g = data.game;
  if (g.phase !== 'question') return false;
  const q = g.quiz.questions[g.questionIndex];
  const results = g.players.map(p => {
    const s = g.submissions[p.id];
    const correct = s?.answer === q.correctIndex;
    const elapsed = s ? Math.min(1, Math.max(0, (s.at - g.startedAt) / (g.endsAt - g.startedAt))) : 1;
    const points = correct ? Math.round(1000 * (1 - 0.5 * elapsed)) + Math.min(p.streak, 5) * 100 : 0;
    p.score += points; p.streak = correct ? p.streak + 1 : 0;
    return { playerId: p.id, answer: s?.answer ?? null, correct, points, score: p.score };
  });
  g.rounds.push({ questionIndex: g.questionIndex, questionId: q.id, correctIndex: q.correctIndex, closedAt: now, recovered, results });
  g.phase = 'reveal';
  return true;
}
export class Game {
  constructor(store, { now = Date.now } = {}) {
    this.store = store; this.now = now;
    const d = store.data;
    if (d.game.phase === 'question' || d.game.players.some(p => p.connected) || Object.values(d.calls).some(c => c.state !== 'ended') || d.commands.some(c => ['queued', 'sending'].includes(c.status))) {
      store.transact(next => {
        reveal(next, now(), true);
        for (const p of next.game.players) { p.connected = false; p.currentCall = null; }
        for (const c of Object.values(next.calls)) c.state = 'ended';
        for (const c of next.commands) if (['queued', 'sending'].includes(c.status)) c.status = 'interrupted';
      });
    }
  }
  tick() {
    const g = this.store.data.game;
    if (g.phase === 'question' && this.now() >= g.endsAt) return this.store.transact(d => reveal(d, this.now()));
    return false;
  }
  saveQuiz(quiz) {
    requireThat(['idle', 'finished'].includes(this.store.data.game.phase), 'Finish the current game before editing the quiz.', 409);
    const valid = validateQuiz(quiz);
    this.store.transact(d => { d.quiz = valid; }); return valid;
  }
  action(action, joinCode) {
    this.tick();
    return this.store.transact(d => {
      const g = d.game;
      if (action === 'lobby') {
        requireThat(['idle', 'finished'].includes(g.phase), 'Finish this game before opening a new lobby.', 409);
        requireThat(joinCode === undefined || typeof joinCode === 'string' && /^(\d{1,8})?$/.test(joinCode), 'Join code must be empty or 1–8 digits.');
        d.settings.joinCode = joinCode ?? d.settings.joinCode;
        const players = g.players.filter(p => p.connected && !p.identity.startsWith('web:')).map(p => ({ ...p, score: 0, streak: 0 }));
        d.webSessions = {};
        d.game = { ...emptyGame(), id: randomUUID(), phase: 'lobby', players, quiz: structuredClone(d.quiz) };
      } else if (action === 'start' || action === 'next') {
        requireThat(action === 'start' ? g.phase === 'lobby' : g.phase === 'leaderboard', 'Show the leaderboard before moving to the next question.', 409);
        requireThat(g.questionIndex + 1 < g.quiz.questions.length, 'No more questions. Finish the game.', 409);
        g.questionIndex++; g.phase = 'question'; g.startedAt = this.now();
        g.endsAt = g.startedAt + g.quiz.questions[g.questionIndex].seconds * 1000; g.submissions = {};
      } else if (action === 'reveal') {
        requireThat(g.phase === 'question', 'There is no open question.', 409); reveal(d, this.now());
      } else if (action === 'leaderboard') {
        requireThat(g.phase === 'reveal', 'Reveal the answer first.', 409); g.phase = 'leaderboard';
      } else if (action === 'finish') {
        requireThat(!['idle', 'finished'].includes(g.phase), 'There is no live game to finish.', 409);
        reveal(d, this.now()); g.phase = 'finished';
        d.history.push({ id: g.id, title: g.quiz.title, finishedAt: this.now(), players: g.players.map(p => playerView(p)), rounds: structuredClone(g.rounds) });
      } else requireThat(false, 'Unknown game action.');
    });
  }
  demoJoin(name) {
    const valid = cleanText(name ?? 'Demo player', 40, 'Player name');
    return this.store.transact(d => joinPlayer(d, { identity: `demo:${randomUUID()}`, name: valid }).id);
  }
  answer(id, answer) { this.tick(); this.store.transact(d => submitAnswer(d, id, answer, this.now())); }
  rename(id, name) {
    const valid = cleanText(name, 40, 'Player name');
    this.store.transact(d => { const p = d.game.players.find(p => p.id === id); requireThat(p, 'Player not found.', 404); p.name = valid; });
  }
  disconnect(id) {
    this.store.transact(d => { const p = d.game.players.find(p => p.id === id); requireThat(p?.identity.startsWith('demo:'), 'Demo player not found.', 404); p.connected = false; });
  }
  state(settings, status) {
    this.tick();
    const d = this.store.data, g = d.game;
    const counts = [0, 0, 0, 0];
    for (const s of Object.values(g.submissions)) counts[s.answer]++;
    return { quiz: structuredClone(['idle', 'finished'].includes(g.phase) ? d.quiz : g.quiz), game: { id: g.id, phase: g.phase, questionIndex: g.questionIndex, startedAt: g.startedAt, endsAt: g.endsAt, players: g.players.map(p => playerView(p, g.submissions, g)), answerCounts: counts, answeredCount: Object.keys(g.submissions).length }, history: structuredClone(d.history), settings: { ...settings, joinCode: d.settings.joinCode }, status, serverNow: this.now() };
  }
}
