import { randomUUID } from 'node:crypto';
import { cleanText, correctAnswers, emptyGame, quizTitle, requireThat, validateQuiz } from './store.mjs';
import { MAX_CHARACTERS, animalPending, availableAnimals, characterCount, characterIds, resetAnimal, settleAnimals } from './animals.mjs';

export function playerCharacter(player, game) {
  let reaction = 'idle', festivalBonus = 0;
  if (game && ['reveal', 'leaderboard', 'finished'].includes(game.phase)) {
    const index = game.rounds.findIndex(round => round.questionIndex === game.questionIndex);
    const result = game.rounds[index]?.results.find(result => result.playerId === player.id);
    festivalBonus = result?.festivalBonus ?? 0;
    if (result?.correct) {
      const submission = game.submissions[player.id], duration = game.endsAt - game.startedAt;
      reaction = submission && duration > 0 && submission.at >= game.startedAt && submission.at - game.startedAt <= duration * 0.25 ? 'fast' : 'happy';
    } else if (result && game.rounds[index - 1]?.results.some(result => result.playerId === player.id && result.correct)) reaction = 'sad';
    else if (result && Number.isInteger(result.answer)) reaction = 'wrong';
  }
  return { avatar: player.avatar ?? null, reaction, festivalBonus };
}
// In the lobby, guests may pick (and the host may wait) until Start is pressed.
export function animalDeadline(p, game) { return game?.phase === 'lobby' ? null : p.animalChoiceEndsAt; }
export function playerView(p, submissions = {}, game = null) {
  return { id: p.id, name: p.name, connected: p.connected, score: p.score, streak: p.streak, answered: Boolean(submissions[p.id]), ...(game ? { ...playerCharacter(p, game), animalChoiceEndsAt: animalDeadline(p, game), animalPending: animalPending(p), demo: p.identity.startsWith('demo:') } : {}) };
}
// A caller with a hidden number who hung up. Calling again makes a new player, so this one must not keep a place.
export const goneHidden = player => player.identity.startsWith('call:') && !player.connected;
export const hasRoom = game => game.players.filter(p => !goneHidden(p)).length < characterCount(game);
export function joinPlayer(data, { identity, name, callId = null, now = Date.now() }) {
  let p = data.game.players.find(p => p.identity === identity);
  if (!p) {
    requireThat(hasRoom(data.game), `This game is full (${characterCount(data.game)} players).`, 409);
    // A full game: the newcomer gets the place and the character of a hidden caller who left, the lowest score first.
    if (data.game.players.length >= characterCount(data.game)) {
      const left = data.game.players.filter(goneHidden).reduce((a, b) => b.score < a.score ? b : a);
      data.game.players = data.game.players.filter(x => x !== left);
      if (data.game.submissions) delete data.game.submissions[left.id];
    }
    p = { id: randomUUID(), identity, name, connected: true, score: 0, streak: 0, currentCall: callId };
    resetAnimal(p, now, data.game.animalChoiceSeconds);
    data.game.players.push(p);
  }
  p.connected = true; p.currentCall = callId;
  return p;
}
export function claimAnimal(data, playerId, avatar, gameId, now) {
  requireThat(Number.isInteger(avatar) && avatar >= 0 && avatar < MAX_CHARACTERS && characterIds(data.game).includes(avatar), 'Choose one of the animals on the screen.');
  requireThat(data.game.id === gameId, 'This animal choice belongs to a different game.', 409);
  const player = data.game.players.find(p => p.id === playerId);
  requireThat(player?.connected, 'Reconnect before choosing an animal.', 409);
  requireThat(animalPending(player) && (data.game.phase === 'lobby' || now < player.animalChoiceEndsAt), 'Your animal has already been selected or the selection time has ended.', 409);
  requireThat(availableAnimals(data.game).includes(avatar), 'That animal is already taken. Choose another available animal.', 409);
  player.avatar = avatar;
}
export function submitAnswer(data, playerId, answer, now) {
  const g = data.game;
  requireThat(g.phase === 'question' && now < g.endsAt, 'This question is closed.', 409);
  requireThat(Number.isInteger(answer) && answer >= 0 && answer < g.quiz.questions[g.questionIndex].answers.length, 'Choose one of the answers shown.');
  const p = g.players.find(p => p.id === playerId);
  requireThat(p?.connected, 'Join the game before answering.', 409);
  requireThat(p.avatar !== null, 'Choose an animal before answering.', 409);
  requireThat(!g.submissions[playerId], 'Your first answer is already locked in.', 409);
  g.submissions[playerId] = { answer, at: Math.max(now, g.startedAt) };
}
export function reveal(data, now, recovered = false) {
  const g = data.game;
  if (g.phase !== 'question') return false;
  const q = g.quiz.questions[g.questionIndex];
  const results = g.players.map(p => {
    const s = g.submissions[p.id];
    const correct = s ? correctAnswers(q).includes(s.answer) : false;
    const elapsed = s ? Math.min(1, Math.max(0, (s.at - g.startedAt) / (g.endsAt - g.startedAt))) : 1;
    // The 800-point Menorah Bonus is part of the Hanukkah theme only.
    const festivalBonus = correct && p.streak === 7 && (g.theme ?? 'hanukkah') === 'hanukkah' ? 800 : 0;
    const points = correct ? Math.round(1000 * (1 - 0.5 * elapsed)) + Math.min(p.streak, 5) * 100 + festivalBonus : 0;
    p.score += points; p.streak = correct ? p.streak + 1 : 0;
    return { playerId: p.id, answer: s?.answer ?? null, correct, points, score: p.score, festivalBonus };
  });
  g.rounds.push({ questionIndex: g.questionIndex, questionId: q.id, correctIndex: q.correctIndex, ...(q.correctIndexes ? { correctIndexes: [...q.correctIndexes] } : {}), closedAt: now, recovered, results });
  g.phase = 'reveal'; g.phaseAt = now;
  return true;
}
export class Game {
  // recover=false is for hosts (like a Cloudflare Durable Object) that reload the
  // same live game from storage: nothing was interrupted, so keep it running.
  constructor(store, { now = Date.now, recover = true } = {}) {
    this.store = store; this.now = now;
    const d = store.data;
    if (recover && (d.game.phase === 'question' || d.game.players.some(p => p.connected) || Object.values(d.calls).some(c => c.state !== 'ended') || d.commands.some(c => ['queued', 'sending'].includes(c.status)))) {
      store.transact(next => {
        reveal(next, now(), true);
        for (const p of next.game.players) { p.connected = false; p.currentCall = null; }
        for (const c of Object.values(next.calls)) c.state = 'ended';
        for (const c of next.commands) if (['queued', 'sending'].includes(c.status)) c.status = 'interrupted';
      });
    }
    this.tick();
  }
  tick(now = this.now()) {
    const d0 = this.store.data, g = d0.game;
    const expired = g.phase !== 'lobby' && g.players.some(p => animalPending(p) && now >= p.animalChoiceEndsAt), ended = g.phase === 'question' && now >= g.endsAt;
    if (expired || ended) return this.store.transact(d => { settleAnimals(d, now); return ended ? reveal(d, now) : true; });
    // Automatic mode: results, then the leaderboard, then the next question, each after its set time.
    const at = this.autoAt();
    if (at !== null && now >= at) return this.store.transact(d => { this.nextStep(d, now); return true; });
    return false;
  }
  // When automatic mode will move the screen on next (or null).
  autoAt() {
    const d = this.store.data, g = d.game, auto = d.settings.auto;
    if (!auto?.on || !['reveal', 'leaderboard'].includes(g.phase) || !Number.isFinite(g.phaseAt)) return null;
    return g.phaseAt + (g.phase === 'reveal' ? auto.resultsSeconds : auto.leaderboardSeconds) * 1000;
  }
  configureAuto(input) {
    const on = input?.on === true, results = Number(input?.resultsSeconds), board = Number(input?.leaderboardSeconds);
    requireThat(Number.isInteger(results) && results >= 3 && results <= 120 && Number.isInteger(board) && board >= 3 && board <= 120, 'Seconds on each screen must be a whole number from 3 to 120.');
    this.store.transact(d => { d.settings.auto = { on, resultsSeconds: results, leaderboardSeconds: board }; d.game.phaseAt = this.now(); });
    return { auto: this.store.data.settings.auto };
  }
  // Next, one screen at a time: question -> results -> leaderboard -> next question
  // (or the final standings after the last question).
  nextStep(d, now = this.now()) {
    const g = d.game;
    if (g.phase === 'question') { settleAnimals(d, now, true); reveal(d, now); return; }
    if (g.phase === 'reveal') { g.phase = 'leaderboard'; g.phaseAt = now; return; }
    requireThat(['lobby', 'leaderboard'].includes(g.phase), 'Open a lobby first.', 409);
    if (g.phase !== 'lobby' && g.questionIndex + 1 >= g.quiz.questions.length) { this.finishGame(d); return; }
    requireThat(g.questionIndex + 1 < g.quiz.questions.length, 'No more questions. Finish the game.', 409);
    settleAnimals(d, now, true);
    g.questionIndex++; g.phase = 'question'; g.startedAt = now;
    g.endsAt = g.startedAt + g.quiz.questions[g.questionIndex].seconds * 1000; g.submissions = {};
  }
  saveQuiz(quiz) {
    requireThat(['idle', 'finished'].includes(this.store.data.game.phase), 'Finish the current game before editing the quiz.', 409);
    const valid = validateQuiz(quiz);
    this.store.saveQuiz(valid); return valid;
  }
  action(action, joinCode) {
    this.tick();
    return this.store.transact(d => {
      const g = d.game;
      if (action === 'lobby') {
        requireThat(['idle', 'finished'].includes(g.phase), 'Finish this game before opening a new lobby.', 409);
        // New games start with no questions: the host writes their own first.
        requireThat(d.quiz.questions.length > 0, 'Write at least one question in the quiz workshop first.', 409);
        requireThat(joinCode === undefined || typeof joinCode === 'string' && /^(\d{1,8})?$/.test(joinCode), 'Join code must be empty or 1–8 digits.');
        d.settings.joinCode = joinCode ?? d.settings.joinCode;
        const players = g.players.filter(p => p.connected && !p.identity.startsWith('web:')).map(p => ({ ...p, score: 0, streak: 0 }));
        d.webSessions = {};
        // Finished calls from earlier games are no longer needed; keep live ones.
        for (const [id, call] of Object.entries(d.calls)) if (['ended', 'replaced'].includes(call.state) && !d.commands.some(c => c.callId === id && ['queued', 'sending'].includes(c.status))) delete d.calls[id];
        d.commands = d.commands.filter(c => Object.hasOwn(d.calls, c.callId));
        d.game = { ...emptyGame(), id: randomUUID(), phase: 'lobby', players, quiz: structuredClone(d.quiz), animalChoiceSeconds: d.settings.animalChoiceSeconds, ...(d.settings.characterCount ? { characterCount: Math.max(d.settings.characterCount, players.length) } : {}), ...(d.settings.theme ? { theme: d.settings.theme } : {}) };
        for (const player of players) resetAnimal(player, this.now(), d.game.animalChoiceSeconds);
      } else if (action === 'next') {
        requireThat(['lobby', 'question', 'reveal', 'leaderboard'].includes(g.phase), 'There is no live game to continue.', 409);
        this.nextStep(d);
      } else if (action === 'start') {
        requireThat(g.phase === 'lobby', 'Open a lobby first.', 409);
        this.nextStep(d);
      } else if (action === 'reveal') {
        requireThat(g.phase === 'question', 'There is no open question.', 409); reveal(d, this.now());
      } else if (action === 'leaderboard') {
        requireThat(g.phase === 'reveal', 'Reveal the answer first.', 409); g.phase = 'leaderboard'; g.phaseAt = this.now();
      } else if (action === 'finish') {
        requireThat(!['idle', 'finished'].includes(g.phase), 'There is no live game to finish.', 409);
        this.finishGame(d);
      } else requireThat(false, 'Unknown game action.');
    });
  }
  finishGame(d) {
    const g = d.game;
    settleAnimals(d, this.now(), true); reveal(d, this.now()); g.phase = 'finished';
    d.history.push({ id: g.id, title: quizTitle(g.quiz), finishedAt: this.now(), players: g.players.map(p => playerView(p)), rounds: structuredClone(g.rounds) });
  }
  demoJoin(name) {
    const valid = cleanText(name ?? 'Demo player', 40, 'Player name');
    return this.store.transact(d => joinPlayer(d, { identity: `demo:${randomUUID()}`, name: valid, now: this.now() }).id);
  }
  chooseAnimal(playerId, avatar, gameId) { const receivedAt = this.now(); this.tick(receivedAt); this.store.transact(d => claimAnimal(d, playerId, avatar, gameId, receivedAt)); }
  configureAnimalSeconds(seconds) {
    requireThat(['idle', 'finished'].includes(this.store.data.game.phase), 'Finish the current game before changing the animal timer.', 409);
    requireThat(Number.isInteger(seconds) && seconds >= 20 && seconds <= 60, 'Animal selection time must be an integer from 20 to 60 seconds.');
    this.store.transact(d => { d.settings.animalChoiceSeconds = seconds; d.game.animalChoiceSeconds = seconds; });
    return { animalChoiceSeconds: seconds };
  }
  animalChoices() {
    const d = this.store.data, g = d.game;
    // 'hanukkah': Greek soldiers and Maccabees; 'animals': plain animals with no sides.
    const theme = g.theme ?? d.settings.theme ?? 'hanukkah';
    return { available: availableAnimals(g), count: characterCount(g), selectionSeconds: g.animalChoiceSeconds, theme };
  }
  answer(id, answer) { this.tick(); this.store.transact(d => submitAnswer(d, id, answer, this.now())); }
  rename(id, name) {
    const valid = cleanText(name, 40, 'Player name');
    this.store.transact(d => { const p = d.game.players.find(p => p.id === id); requireThat(p, 'Player not found.', 404); p.name = valid; p.nameCustomized = true; });
  }
  disconnect(id) {
    this.store.transact(d => { const p = d.game.players.find(p => p.id === id); requireThat(p?.identity.startsWith('demo:'), 'Demo player not found.', 404); p.connected = false; });
  }
  state(settings, status) {
    this.tick();
    const d = this.store.data, g = d.game;
    const counts = Array((g.quiz?.questions[g.questionIndex]?.answers.length) || 4).fill(0);
    for (const s of Object.values(g.submissions)) counts[s.answer]++;
    return { quiz: structuredClone(['idle', 'finished'].includes(g.phase) ? d.quiz : g.quiz), game: { id: g.id, phase: g.phase, questionIndex: g.questionIndex, startedAt: g.startedAt, endsAt: g.endsAt, players: g.players.map(p => playerView(p, g.submissions, g)), answerCounts: counts, answeredCount: Object.keys(g.submissions).length }, history: structuredClone(d.history), settings: { ...settings, joinCode: d.settings.joinCode, animalChoiceSeconds: d.settings.animalChoiceSeconds, auto: d.settings.auto ?? { on: false, resultsSeconds: 8, leaderboardSeconds: 8 } }, animalChoices: this.animalChoices(), status, serverNow: this.now() };
  }
}
