import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export class AppError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
export function requireThat(ok, message, status = 400) { if (!ok) throw new AppError(message, status); }
export function cleanText(value, max, label) {
  requireThat(typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max, `${label} must be 1–${max} characters.`);
  return value.trim();
}
export function validateQuiz(input) {
  requireThat(input && typeof input === 'object', 'A quiz is required.');
  const title = cleanText(input.title, 120, 'Quiz title');
  requireThat(Array.isArray(input.questions) && input.questions.length > 0 && input.questions.length <= 100, 'Use between 1 and 100 questions.');
  const ids = new Set();
  const questions = input.questions.map((q) => {
    requireThat(q && typeof q === 'object', 'Invalid question.');
    const id = q.id ? cleanText(q.id, 80, 'Question ID') : randomUUID();
    requireThat(!ids.has(id), 'Question IDs must be unique.'); ids.add(id);
    requireThat(Array.isArray(q.answers) && q.answers.length === 4, 'Every question needs four answers.');
    requireThat(Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex <= 3, 'Choose a correct answer.');
    const seconds = q.seconds ?? 20;
    requireThat(Number.isInteger(seconds) && seconds >= 5 && seconds <= 300, 'Question time must be 5–300 seconds.');
    requireThat(q.image == null || /^\/uploads\/[a-f0-9-]+\.(png|jpg|webp|gif)$/.test(q.image), 'Use an uploaded question image.');
    const imageSetting = (key, fallback, min, max) => {
      const value = q[key] ?? fallback;
      requireThat(Number.isFinite(value) && value >= min && value <= max, `Invalid ${key}.`); return value;
    };
    return { id, text: cleanText(q.text, 2000, 'Question'), answers: q.answers.map(a => cleanText(a, 300, 'Answer')), correctIndex: q.correctIndex, seconds, image: q.image ?? null, zoom: imageSetting('zoom', 3, 1, 10), focusX: imageSetting('focusX', 50, 0, 100), focusY: imageSetting('focusY', 50, 0, 100) };
  });
  return { title, questions };
}

export function sampleQuiz() {
  return validateQuiz({ title: 'The Great Table Quiz', questions: [
    { id: 'welcome', text: 'Which ingredient makes bread rise?', answers: ['Yeast', 'Salt', 'Olive oil', 'Water alone'], correctIndex: 0, seconds: 20 },
    { id: 'planet', text: 'Which planet is famous for its rings?', answers: ['Mars', 'Venus', 'Saturn', 'Mercury'], correctIndex: 2, seconds: 20 },
    { id: 'honey', text: 'Which tiny team makes honey?', answers: ['Ants', 'Bees', 'Butterflies', 'Ladybirds'], correctIndex: 1, seconds: 15 },
    { id: 'music', text: 'How many strings does a standard violin have?', answers: ['Three', 'Five', 'Six', 'Four'], correctIndex: 3, seconds: 20 },
    { id: 'finish', text: 'What is the largest ocean on Earth?', answers: ['Atlantic', 'Indian', 'Pacific', 'Arctic'], correctIndex: 2, seconds: 20 }
  ] });
}
export function emptyGame() {
  return { id: null, phase: 'idle', questionIndex: -1, startedAt: null, endsAt: null, players: [], submissions: {}, rounds: [], quiz: null };
}

function validateStored(data) {
  const record = value => value && typeof value === 'object' && !Array.isArray(value);
  const nonempty = value => typeof value === 'string' && value.length > 0;
  const integer = value => Number.isSafeInteger(value) && value >= 0;
  requireThat(data?.version === 1, 'Unsupported store version.', 500);
  validateQuiz(data.quiz);
  requireThat(data.game && ['idle', 'lobby', 'question', 'reveal', 'leaderboard', 'finished'].includes(data.game.phase), 'Invalid saved game.', 500);
  requireThat(Array.isArray(data.game.players) && Array.isArray(data.game.rounds) && record(data.game.submissions), 'Invalid saved players or rounds.', 500);
  requireThat(Array.isArray(data.history) && Array.isArray(data.events) && Array.isArray(data.commands) && record(data.calls) && typeof data.settings?.joinCode === 'string' && /^(\d{1,8})?$/.test(data.settings.joinCode), 'Invalid saved history or phone state.', 500);
  for (const p of data.game.players) requireThat(record(p) && nonempty(p.id) && nonempty(p.name) && nonempty(p.identity) && typeof p.connected === 'boolean' && integer(p.score) && integer(p.streak) && (p.currentCall === null || nonempty(p.currentCall)), 'Invalid saved player.', 500);
  requireThat(new Set(data.game.players.map(p => p.id)).size === data.game.players.length, 'Duplicate saved player.', 500);
  for (const [id, s] of Object.entries(data.game.submissions)) requireThat(data.game.players.some(p => p.id === id) && record(s) && Number.isInteger(s.answer) && s.answer >= 0 && s.answer <= 3 && Number.isFinite(s.at), 'Invalid saved submission.', 500);
  const validateRounds = rounds => {
    requireThat(Array.isArray(rounds), 'Invalid saved rounds.', 500);
    for (const r of rounds) {
      requireThat(record(r) && integer(r.questionIndex) && nonempty(r.questionId) && Number.isInteger(r.correctIndex) && r.correctIndex >= 0 && r.correctIndex <= 3 && Number.isFinite(r.closedAt) && Array.isArray(r.results), 'Invalid saved round.', 500);
      for (const result of r.results) requireThat(record(result) && nonempty(result.playerId) && (result.answer === null || Number.isInteger(result.answer) && result.answer >= 0 && result.answer <= 3) && typeof result.correct === 'boolean' && integer(result.points) && integer(result.score), 'Invalid saved score.', 500);
    }
  };
  validateRounds(data.game.rounds);
  for (const h of data.history) {
    requireThat(record(h) && nonempty(h.id) && nonempty(h.title) && Number.isFinite(h.finishedAt) && Array.isArray(h.players), 'Invalid saved history.', 500);
    for (const p of h.players) requireThat(record(p) && nonempty(p.id) && nonempty(p.name) && integer(p.score) && integer(p.streak), 'Invalid saved ranking.', 500);
    validateRounds(h.rounds);
  }
  requireThat(data.events.every(nonempty) && new Set(data.events).size === data.events.length, 'Invalid saved event receipts.', 500);
  for (const [id, c] of Object.entries(data.calls)) requireThat(!['__proto__', 'constructor', 'prototype'].includes(id) && record(c) && ['ringing', 'answered', 'ended', 'replaced'].includes(c.state) && typeof c.joined === 'boolean' && (!['ringing', 'answered'].includes(c.state) || nonempty(c.identity) && nonempty(c.name) && Number.isFinite(c.initiatedAt)), 'Invalid saved call.', 500);
  for (const c of data.commands) requireThat(record(c) && nonempty(c.id) && nonempty(c.callId) && ['answer', 'gather_stop', 'gather_using_speak', 'speak', 'hangup'].includes(c.action) && ['queued', 'sending', 'sent', 'failed', 'uncertain', 'cancelled', 'interrupted'].includes(c.status) && record(c.body) && c.body.command_id === c.id, 'Invalid saved command.', 500);
  if (data.event != null) {
    const e = data.event;
    requireThat(record(e) && nonempty(e.id) && ['disabled', 'active', 'restored', 'attention', 'activating', 'restoring'].includes(e.phase) && typeof e.message === 'string' && typeof e.owned === 'boolean' && Number.isFinite(Date.parse(e.endsAt)) && typeof e.publicUrl === 'string' && nonempty(e.gameId) && nonempty(e.numberId) && (e.originalConnectionId === null || nonempty(e.originalConnectionId)) && (!e.owned || nonempty(e.originalConnectionId)), 'Invalid saved event.', 500);
  }
  if (data.game.phase !== 'idle') {
    requireThat(nonempty(data.game.id), 'Invalid saved game ID.', 500);
    validateQuiz(data.game.quiz);
    requireThat(Number.isInteger(data.game.questionIndex) && data.game.questionIndex >= -1 && data.game.questionIndex < data.game.quiz.questions.length, 'Invalid saved question.', 500);
  }
  if (data.game.phase === 'question') requireThat(Number.isFinite(data.game.startedAt) && data.game.endsAt > data.game.startedAt && data.game.questionIndex >= 0, 'Invalid saved deadline.', 500);
}

// Synchronous transactions keep each mutation and webhook receipt in one durable commit.
// Memory advances only after the atomic replacement succeeds.
export class Store {
  constructor(directory) {
    this.directory = directory;
    this.file = path.join(directory, 'store.json');
    fs.mkdirSync(path.join(directory, 'uploads'), { recursive: true });
    if (fs.existsSync(this.file)) {
      try { this.data = JSON.parse(fs.readFileSync(this.file, 'utf8')); validateStored(this.data); }
      catch { throw new AppError('Saved data is corrupt or unsupported. Preserve data/store.json and restore a valid backup before starting.', 500); }
    } else {
      this.data = { version: 1, quiz: sampleQuiz(), game: emptyGame(), history: [], settings: { joinCode: '' }, calls: {}, events: [], commands: [] };
      this.write(this.data);
    }
  }
  write(data) {
    const temporary = `${this.file}.${randomUUID()}.tmp`;
    let fd;
    try {
      fd = fs.openSync(temporary, 'wx', 0o600);
      fs.writeFileSync(fd, JSON.stringify(data, null, 2)); fs.fsyncSync(fd); fs.closeSync(fd); fd = undefined;
      fs.renameSync(temporary, this.file);
    } catch {
      if (fd !== undefined) fs.closeSync(fd);
      try { fs.unlinkSync(temporary); } catch { /* no partial snapshot replaces the valid store */ }
      throw new AppError('Could not save data. Check available disk space and folder permissions.', 500);
    }
  }
  transact(change) {
    const next = structuredClone(this.data);
    const result = change(next);
    this.write(next); this.data = next; return result;
  }
}
