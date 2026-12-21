import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DEFAULT_ANIMAL_SECONDS, characterIds, migrateAnimals } from './animals.mjs';

export class AppError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
export function requireThat(ok, message, status = 400) { if (!ok) throw new AppError(message, status); }
export function cleanText(value, max, label) {
  requireThat(typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max, `${label} must be 1–${max} characters.`);
  return value.trim();
}
function translation(value, max, label) {
  if (value === undefined) return '';
  requireThat(typeof value === 'string' && value.trim().length <= max, `${label} must be text up to ${max} characters.`);
  return value.trim();
}
// Either language may be left blank, but every visible item needs at least one.
function pair(english, hebrew, max, label, yiddish = '', french = '') {
  const en = translation(english, max, `English ${label.toLowerCase()}`), he = translation(hebrew, max, `Hebrew ${label.toLowerCase()}`);
  requireThat(en || he || yiddish || french, `${label} needs Hebrew or English text.`);
  return [en, he];
}
export const MAX_ANSWERS = 4;
// Every answer index that counts as right for a question (one or more).
export function correctAnswers(q) { return Array.isArray(q?.correctIndexes) && q.correctIndexes.length ? q.correctIndexes : [q?.correctIndex]; }
export function validateQuiz(input) {
  requireThat(input && typeof input === 'object', 'A quiz is required.');
  // Yiddish is an optional third language: titleYi, textYi, answersYi.
  // French is another optional language: titleFr, textFr, answersFr.
  const titleYi = translation(input.titleYi, 120, 'Yiddish quiz title'), titleFr = translation(input.titleFr, 120, 'French quiz title');
  const [title, titleHe] = pair(input.title, input.titleHe, 120, 'Quiz title', titleYi, titleFr);
  requireThat(Array.isArray(input.questions) && input.questions.length <= 100, 'Use between 1 and 100 questions.');
  const ids = new Set();
  const questions = input.questions.map((q) => {
    requireThat(q && typeof q === 'object', 'Invalid question.');
    const id = q.id ? cleanText(q.id, 80, 'Question ID') : randomUUID();
    requireThat(!ids.has(id), 'Question IDs must be unique.'); ids.add(id);
    requireThat(Array.isArray(q.answers) && q.answers.length >= 1 && q.answers.length <= MAX_ANSWERS, 'Every question needs 1 to 4 answers.');
    requireThat(q.answersHe === undefined || Array.isArray(q.answersHe) && q.answersHe.length === q.answers.length, 'The Hebrew answers must match the English answers.');
    requireThat(q.answersYi === undefined || Array.isArray(q.answersYi) && q.answersYi.length === q.answers.length, 'The Yiddish answers must match the English answers.');
    const answersYi = q.answers.map((_, index) => translation(q.answersYi?.[index], 300, `Yiddish answer ${index + 1}`));
    requireThat(q.answersFr === undefined || Array.isArray(q.answersFr) && q.answersFr.length === q.answers.length, 'The French answers must match the English answers.');
    const answersFr = q.answers.map((_, index) => translation(q.answersFr?.[index], 300, `French answer ${index + 1}`));
    const pairs = q.answers.map((answer, index) => {
      const hebrew = q.answersHe === undefined ? '' : q.answersHe[index];
      requireThat(typeof hebrew === 'string', 'Every Hebrew answer must be text.');
      requireThat(typeof answer === 'string', 'Every English answer must be text.');
      return pair(answer, hebrew, 300, `Answer ${index + 1}`, answersYi[index], answersFr[index]);
    });
    // One or more answers can be right: correctIndexes lists them all, and
    // correctIndex (the first of them) stays for older saved games and files.
    const rightOnes = Array.isArray(q.correctIndexes) && q.correctIndexes.length ? q.correctIndexes : [q.correctIndex];
    requireThat(rightOnes.every(i => Number.isInteger(i) && i >= 0 && i < q.answers.length), 'Choose a correct answer.');
    const correctIndexes = [...new Set(rightOnes)].sort((a, b) => a - b);
    const seconds = q.seconds ?? 20;
    requireThat(Number.isInteger(seconds) && seconds >= 5 && seconds <= 300, 'Question time must be 5–300 seconds.');
    requireThat(q.image == null || /^\/uploads\/[a-f0-9-]+\.(png|jpg|webp|gif)$/.test(q.image), 'Use an uploaded question image.');
    const imageSetting = (key, fallback, min, max) => {
      const value = q[key] ?? fallback;
      requireThat(Number.isFinite(value) && value >= min && value <= max, `Invalid ${key}.`); return value;
    };
    const textYi = translation(q.textYi, 2000, 'Yiddish question'), textFr = translation(q.textFr, 2000, 'French question');
    const [text, textHe] = pair(q.text, q.textHe, 2000, 'Question', textYi, textFr);
    const yiddish = textYi || answersYi.some(Boolean) ? { textYi, answersYi } : {};
    const french = textFr || answersFr.some(Boolean) ? { textFr, answersFr } : {};
    // Who sent the question (from the online submission page); shown small when the answer is revealed.
    const author = typeof q.author === 'string' ? q.author.trim().slice(0, 60) : '';
    return { id, text, textHe, answers: pairs.map(([en]) => en), answersHe: pairs.map(([, he]) => he), correctIndex: correctIndexes[0], ...(correctIndexes.length > 1 ? { correctIndexes } : {}), seconds, image: q.image ?? null, zoom: imageSetting('zoom', 3, 1, 10), focusX: imageSetting('focusX', 50, 0, 100), focusY: imageSetting('focusY', 50, 0, 100), ...yiddish, ...french, ...(author ? { author } : {}) };
  });
  // The two languages the game shows, first one on top: one Hebrew-script (he/yi)
  // and one Latin-script (en/fr). Left out = Hebrew then English.
  const languages = cleanLanguages(input.languages);
  return { title, titleHe, ...(titleYi ? { titleYi } : {}), ...(titleFr ? { titleFr } : {}), ...(languages ? { languages } : {}), questions };
}
// Game languages: one or two of Hebrew, Yiddish, English and French, in any order.
// The first is the main language (shown first and bigger); the second is optional.
export const GAME_LANGUAGES = ['he', 'yi', 'en', 'fr'];
export function cleanLanguages(value) {
  if (value === undefined || value === null) return null;
  requireThat(Array.isArray(value) && value.length >= 1 && value.length <= 2 && value.every(l => GAME_LANGUAGES.includes(l)) && new Set(value).size === value.length, 'Choose one or two game languages: Hebrew, Yiddish, English or French.');
  return value.length === 2 && value[0] === 'he' && value[1] === 'en' ? null : [...value];
}
export function quizTitle(quiz) { return quiz.titleHe || quiz.title; }

export function sampleQuiz() {
  return validateQuiz({ title: 'The Great Table Quiz', titleHe: 'החידון הגדול סביב השולחן', questions: [
    { id: 'welcome', text: 'Which ingredient makes bread rise?', textHe: 'איזה מרכיב גורם ללחם לתפוח?', answers: ['Yeast', 'Salt', 'Olive oil', 'Water alone'], answersHe: ['שמרים', 'מלח', 'שמן זית', 'מים בלבד'], correctIndex: 0, seconds: 20 },
    { id: 'planet', text: 'Which planet is famous for its rings?', textHe: 'איזה כוכב לכת מפורסם בטבעותיו?', answers: ['Mars', 'Venus', 'Saturn', 'Mercury'], answersHe: ['מאדים', 'נוגה', 'שבתאי', 'חמה'], correctIndex: 2, seconds: 20 },
    { id: 'honey', text: 'Which tiny team makes honey?', textHe: 'איזה צוות זעיר מייצר דבש?', answers: ['Ants', 'Bees', 'Butterflies', 'Ladybirds'], answersHe: ['נמלים', 'דבורים', 'פרפרים', 'מושיות'], correctIndex: 1, seconds: 15 },
    { id: 'music', text: 'How many strings does a standard violin have?', textHe: 'כמה מיתרים יש בכינור רגיל?', answers: ['Three', 'Five', 'Six', 'Four'], answersHe: ['שלושה', 'חמישה', 'שישה', 'ארבעה'], correctIndex: 3, seconds: 20 },
    { id: 'finish', text: 'What is the largest ocean on Earth?', textHe: 'מהו האוקיינוס הגדול ביותר בכדור הארץ?', answers: ['Atlantic', 'Indian', 'Pacific', 'Arctic'], answersHe: ['האוקיינוס האטלנטי', 'האוקיינוס ההודי', 'האוקיינוס השקט', 'אוקיינוס הקרח הצפוני'], correctIndex: 2, seconds: 20 }
  ] });
}
function bilingualQuiz(quiz, sample) {
  const blank = value => value === undefined || value.trim() === '';
  const titleHe = quiz.title === sample.title && blank(quiz.titleHe) ? sample.titleHe : quiz.titleHe ?? '';
  const questions = quiz.questions.map(q => {
    const known = sample.questions.find(s => s.text === q.text && s.answers.every((answer, index) => answer === q.answers[index]));
    const textHe = known && blank(q.textHe) ? known.textHe : q.textHe ?? '';
    const answersHe = q.answers.map((_, index) => q.answersHe?.[index] ?? '').map((answer, index) => known && blank(answer) ? known.answersHe[index] : answer);
    return { ...q, textHe, answersHe };
  });
  return { ...quiz, titleHe, questions };
}
export function emptyGame() {
  return { id: null, phase: 'idle', questionIndex: -1, startedAt: null, endsAt: null, players: [], submissions: {}, rounds: [], quiz: null, animalChoiceSeconds: DEFAULT_ANIMAL_SECONDS };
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
  for (const p of data.game.players) {
    if (p.avatar === undefined && p.animalChoiceEndsAt === undefined) continue;
    requireThat((p.avatar === null || Number.isInteger(p.avatar) && p.avatar >= 0 && characterIds(data.game).includes(p.avatar)) && (p.animalChoiceEndsAt === null || Number.isFinite(p.animalChoiceEndsAt)) && (p.avatar !== null || Number.isFinite(p.animalChoiceEndsAt) || p.animalLegacyOverflow === true), 'Invalid saved animal selection.', 500);
  }
  const selected = data.game.players.map(p => p.avatar).filter(avatar => Number.isInteger(avatar));
  requireThat(new Set(selected).size === selected.length, 'Duplicate saved animal selection.', 500);
  for (const seconds of [data.settings.animalChoiceSeconds, data.game.animalChoiceSeconds]) requireThat(seconds === undefined || Number.isInteger(seconds) && seconds >= 20 && seconds <= 60, 'Invalid saved animal timer.', 500);
  requireThat(new Set(data.game.players.map(p => p.id)).size === data.game.players.length, 'Duplicate saved player.', 500);
  for (const [id, s] of Object.entries(data.game.submissions)) requireThat(data.game.players.some(p => p.id === id) && record(s) && Number.isInteger(s.answer) && s.answer >= 0 && s.answer <= 3 && Number.isFinite(s.at), 'Invalid saved submission.', 500);
  const validateRounds = rounds => {
    requireThat(Array.isArray(rounds), 'Invalid saved rounds.', 500);
    for (const r of rounds) {
      requireThat(record(r) && integer(r.questionIndex) && nonempty(r.questionId) && Number.isInteger(r.correctIndex) && r.correctIndex >= 0 && r.correctIndex <= 3 && (r.correctIndexes === undefined || Array.isArray(r.correctIndexes) && r.correctIndexes.every(i => Number.isInteger(i) && i >= 0 && i <= 3)) && Number.isFinite(r.closedAt) && Array.isArray(r.results), 'Invalid saved round.', 500);
      for (const result of r.results) requireThat(record(result) && nonempty(result.playerId) && (result.answer === null || Number.isInteger(result.answer) && result.answer >= 0 && result.answer <= 3) && typeof result.correct === 'boolean' && integer(result.points) && integer(result.score) && (result.festivalBonus === undefined || [0, 800].includes(result.festivalBonus)), 'Invalid saved score.', 500);
    }
  };
  validateRounds(data.game.rounds);
  for (const h of data.history) {
    requireThat(record(h) && nonempty(h.id) && nonempty(h.title) && Number.isFinite(h.finishedAt) && Array.isArray(h.players), 'Invalid saved history.', 500);
    for (const p of h.players) requireThat(record(p) && nonempty(p.id) && nonempty(p.name) && integer(p.score) && integer(p.streak), 'Invalid saved ranking.', 500);
    validateRounds(h.rounds);
  }
  requireThat(data.events.every(nonempty) && new Set(data.events).size === data.events.length, 'Invalid saved event receipts.', 500);
  if (data.webSessions !== undefined) {
    requireThat(record(data.webSessions), 'Invalid saved web sessions.', 500);
    for (const [key, session] of Object.entries(data.webSessions)) requireThat(/^[a-f0-9]{64}$/.test(key) && record(session) && nonempty(session.playerId) && nonempty(session.gameId) && Number.isFinite(session.createdAt), 'Invalid saved web session.', 500);
  }
  if (data.settings.publicUrl !== undefined) {
    let origin;
    try { origin = new URL(data.settings.publicUrl); } catch { requireThat(false, 'Invalid saved public origin.', 500); }
    requireThat(typeof data.settings.publicUrl === 'string' && origin.protocol === 'https:' && !origin.username && !origin.password && origin.origin === data.settings.publicUrl, 'Invalid saved public origin.', 500);
  }
  for (const [id, c] of Object.entries(data.calls)) requireThat(!['__proto__', 'constructor', 'prototype'].includes(id) && record(c) && ['ringing', 'answered', 'ended', 'replaced'].includes(c.state) && typeof c.joined === 'boolean' && (!['ringing', 'answered'].includes(c.state) || nonempty(c.identity) && nonempty(c.name) && Number.isFinite(c.initiatedAt)), 'Invalid saved call.', 500);
  for (const c of data.commands) requireThat(record(c) && nonempty(c.id) && nonempty(c.callId) && ['answer', 'gather', 'gather_stop', 'gather_using_speak', 'speak', 'hangup'].includes(c.action) && ['queued', 'sending', 'sent', 'failed', 'uncertain', 'cancelled', 'interrupted'].includes(c.status) && record(c.body) && c.body.command_id === c.id, 'Invalid saved command.', 500);
  if (data.event != null) {
    const e = data.event;
    const deadline = e?.untilClose === true ? e.endsAt === null : Number.isFinite(Date.parse(e?.endsAt));
    requireThat(record(e) && nonempty(e.id) && ['disabled', 'active', 'restored', 'attention', 'activating', 'restoring'].includes(e.phase) && typeof e.message === 'string' && typeof e.owned === 'boolean' && deadline && typeof e.publicUrl === 'string' && nonempty(e.gameId) && nonempty(e.numberId) && (e.originalConnectionId === null || nonempty(e.originalConnectionId)) && (!e.owned || nonempty(e.originalConnectionId)), 'Invalid saved event.', 500);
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
  constructor(directory, quizDirectory) {
    this.directory = directory;
    this.file = path.join(directory, 'store.json');
    this.uploads = path.join(directory, 'uploads');
    this.quizFile = quizDirectory && path.join(quizDirectory, 'Quiz.json');
    this.photos = quizDirectory && path.join(quizDirectory, 'Photos');
    fs.mkdirSync(this.uploads, { recursive: true });
    if (fs.existsSync(this.file)) {
      try { this.data = JSON.parse(fs.readFileSync(this.file, 'utf8')); validateStored(this.data); }
      catch { throw new AppError('Saved data is corrupt or unsupported. Preserve data/store.json and restore a valid backup before starting.', 500); }
      // createApp holds the data-directory ownership lock before constructing
      // Store. Add translations without replacing any gameplay or user fields.
      const next = structuredClone(this.data), sample = sampleQuiz();
      migrateAnimals(next);
      next.quiz = this.loadQuiz(bilingualQuiz(next.quiz, sample));
      if (next.game.quiz != null) {
        validateQuiz(next.game.quiz);
        next.game.quiz = bilingualQuiz(next.game.quiz, sample);
      }
      if (JSON.stringify(next) !== JSON.stringify(this.data)) { this.write(next); this.data = next; }
    } else {
      this.data = { version: 1, quiz: sampleQuiz(), game: emptyGame(), history: [], settings: { joinCode: '', animalChoiceSeconds: DEFAULT_ANIMAL_SECONDS }, calls: {}, events: [], commands: [] };
      this.data.quiz = this.loadQuiz(this.data.quiz);
      this.write(this.data);
    }
  }
  loadQuiz(fallback) {
    if (!this.quizFile) return fallback;
    if (!fs.existsSync(this.quizFile)) {
      this.writeQuiz(fallback);
      return fallback;
    }
    let quiz;
    try { quiz = validateQuiz(JSON.parse(fs.readFileSync(this.quizFile, 'utf8'))); }
    catch { throw new AppError('Quiz Questions/Quiz.json is unreadable or invalid.', 500); }
    for (const { image } of quiz.questions) {
      if (image) requireThat(fs.statSync(path.join(this.photos, path.basename(image)), { throwIfNoEntry: false })?.isFile(),
        'A photo is missing from Quiz Questions/Photos. Copy the complete Quiz Questions folder.', 500);
    }
    return quiz;
  }
  uploadDirectory(name) {
    return this.photos && fs.existsSync(path.join(this.photos, name)) ? this.photos : this.uploads;
  }
  writeQuiz(quiz) {
    fs.mkdirSync(this.photos, { recursive: true });
    for (const { image } of quiz.questions) {
      if (!image) continue;
      const name = path.basename(image);
      const target = path.join(this.photos, name);
      if (fs.statSync(target, { throwIfNoEntry: false })?.isFile()) continue;
      const source = path.join(this.uploads, name);
      requireThat(fs.statSync(source, { throwIfNoEntry: false })?.isFile(), 'A quiz photo is missing or unreadable.', 409);
      const temporary = `${target}.${randomUUID()}.tmp`;
      try {
        fs.copyFileSync(source, temporary);
        fs.renameSync(temporary, target);
      } finally { if (fs.existsSync(temporary)) fs.unlinkSync(temporary); }
    }
    this.write(quiz, this.quizFile);
  }
  saveQuiz(quiz) {
    if (!this.quizFile) return this.transact(data => { data.quiz = quiz; });
    this.writeQuiz(quiz);
    this.data = { ...this.data, quiz };
  }
  write(data, file = this.file) {
    const temporary = `${file}.${randomUUID()}.tmp`;
    let fd;
    try {
      fd = fs.openSync(temporary, 'wx', 0o600);
      fs.writeFileSync(fd, JSON.stringify(data, null, 2)); fs.fsyncSync(fd); fs.closeSync(fd); fd = undefined;
      fs.renameSync(temporary, file);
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
