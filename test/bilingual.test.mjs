import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { Store, sampleQuiz, validateQuiz } from '../lib/store.mjs';
import { Game } from '../lib/game.mjs';
import { createApp } from '../server.mjs';

function directory(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partyline-bilingual-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function legacy(quiz) {
  const copy = structuredClone(quiz); delete copy.titleHe;
  for (const q of copy.questions) { delete q.textHe; delete q.answersHe; }
  return copy;
}
function englishOnly(quiz) {
  const copy = structuredClone(quiz); delete copy.titleHe;
  for (const q of copy.questions) { delete q.textHe; delete q.answersHe; }
  return copy;
}
function saveRaw(store, data) { fs.writeFileSync(store.file, JSON.stringify(data)); }

test('Bilingual M1 legacy quiz requests normalize Hebrew to blank fields without changing English indices', () => {
  const input = legacy(sampleQuiz()), quiz = validateQuiz(input);
  assert.equal(quiz.titleHe, ''); assert.deepEqual(englishOnly(quiz), input);
  for (const q of quiz.questions) { assert.equal(q.textHe, ''); assert.deepEqual(q.answersHe, ['', '', '', '']); }
});
test('Bilingual M1 Hebrew text accepts blanks and the same limits as English', () => {
  const input = sampleQuiz(); input.titleHe = 'א'.repeat(120); input.questions[0].textHe = 'א'.repeat(2000); input.questions[0].answersHe = ['א'.repeat(300), '', '', ''];
  const quiz = validateQuiz(input);
  assert.equal(quiz.titleHe.length, 120); assert.equal(quiz.questions[0].textHe.length, 2000); assert.equal(quiz.questions[0].answersHe[0].length, 300);
  assert.equal(quiz.questions[0].correctIndex, input.questions[0].correctIndex);
  for (const [property, value] of [['titleHe', null], ['titleHe', 12], ['titleHe', 'א'.repeat(121)]]) assert.throws(() => validateQuiz({ ...input, [property]: value }), /Hebrew/);
  for (const value of [false, null, 'א'.repeat(2001)]) assert.throws(() => validateQuiz({ ...input, questions: [{ ...input.questions[0], textHe: value }] }), /Hebrew/);
});
test('Bilingual M1 Hebrew answers reject wrong lengths, nonstrings and sparse arrays', () => {
  const quiz = sampleQuiz();
  for (const answersHe of [null, 'not an array', [], ['א', 'ב', 'ג'], ['א', 'ב', 'ג', 'ד', 'ה'], ['א', 2, 'ג', 'ד'], ['א', undefined, 'ג', 'ד'], new Array(4), ['א'.repeat(301), '', '', '']]) {
    assert.throws(() => validateQuiz({ ...quiz, questions: [{ ...quiz.questions[0], answersHe }] }), /Hebrew/);
  }
});
test('Bilingual M2 every built-in sample question and all four answers have aligned Hebrew', () => {
  const quiz = sampleQuiz(); assert.match(quiz.titleHe, /[א-ת]/);
  assert.deepEqual(quiz.questions.map(q => q.answersHe[q.correctIndex]), ['שמרים', 'שבתאי', 'דבורים', 'ארבעה', 'האוקיינוס השקט']);
  for (const q of quiz.questions) { assert.match(q.textHe, /[א-ת]/); assert.equal(q.answersHe.length, 4); for (const a of q.answersHe) assert.match(a, /[א-ת]/); }
});
test('Bilingual M2 legacy built-ins enrich atomically and persist while preserving IDs and image settings', t => {
  const dir = directory(t), store = new Store(dir), input = structuredClone(store.data), sample = sampleQuiz();
  input.quiz = legacy(input.quiz); input.quiz.questions[0].id = 'preserve-custom-id'; input.quiz.questions[0].seconds = 35;
  Object.assign(input.quiz.questions[0], { image: '/uploads/00000000-0000-0000-0000-000000000000.png', zoom: 6.5, focusX: 17, focusY: 82 });
  saveRaw(store, input);
  const migrated = new Store(dir), disk = JSON.parse(fs.readFileSync(store.file, 'utf8'));
  assert.equal(migrated.data.quiz.titleHe, sample.titleHe); assert.deepEqual(englishOnly(migrated.data.quiz), input.quiz);
  for (let i = 0; i < sample.questions.length; i++) { assert.equal(disk.quiz.questions[i].textHe, sample.questions[i].textHe); assert.deepEqual(disk.quiz.questions[i].answersHe, sample.questions[i].answersHe); }
  assert.deepEqual(disk, migrated.data);
  const bytes = fs.readFileSync(store.file, 'utf8'); new Store(dir); assert.equal(fs.readFileSync(store.file, 'utf8'), bytes);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['store.json', 'uploads']);
});
test('Bilingual M2 custom English stays exact and receives only blank missing Hebrew', t => {
  const dir = directory(t), store = new Store(dir), input = structuredClone(store.data);
  input.quiz = legacy(input.quiz); input.quiz.title = 'Custom title';
  input.quiz.questions[0].text += ' Custom edit';
  input.quiz.questions[1].answers[0] = 'A custom answer';
  input.quiz.questions[2].answers.reverse();
  input.quiz.questions[3].text = ` ${input.quiz.questions[3].text}`;
  input.quiz.questions[4].text = 'Owner question'; input.quiz.questions[4].answers = ['First', 'Second', 'Third', 'Fourth'];
  saveRaw(store, input);
  const migrated = new Store(dir);
  assert.deepEqual(englishOnly(migrated.data.quiz), input.quiz); assert.equal(migrated.data.quiz.titleHe, '');
  for (const q of migrated.data.quiz.questions) { assert.equal(q.textHe, ''); assert.deepEqual(q.answersHe, ['', '', '', '']); }
});
test('Bilingual M2 partial custom Hebrew is preserved while only blank known translations fill', t => {
  const dir = directory(t), store = new Store(dir), input = structuredClone(store.data), expected = sampleQuiz();
  input.quiz.titleHe = 'כותרת אישית'; input.quiz.questions[0].textHe = ' נוסח אישי עם רווחים ';
  input.quiz.questions[0].answersHe = ['תשובה אישית', '', ' ', 'מים בנוסח אישי'];
  input.quiz.questions[1].textHe = ''; input.quiz.questions[1].answersHe = ['בחירה אישית', '', '', ''];
  input.quiz.questions[2].text = 'Custom English'; input.quiz.questions[2].textHe = 'שאלה אישית'; input.quiz.questions[2].answersHe = ['מענה אישי', '', '', ''];
  saveRaw(store, input);
  const migrated = new Store(dir).data.quiz;
  assert.equal(migrated.titleHe, input.quiz.titleHe); assert.equal(migrated.questions[0].textHe, input.quiz.questions[0].textHe);
  assert.deepEqual(migrated.questions[0].answersHe, ['תשובה אישית', expected.questions[0].answersHe[1], expected.questions[0].answersHe[2], 'מים בנוסח אישי']);
  assert.equal(migrated.questions[1].textHe, expected.questions[1].textHe); assert.equal(migrated.questions[1].answersHe[0], 'בחירה אישית');
  assert.equal(migrated.questions[2].textHe, input.quiz.questions[2].textHe); assert.deepEqual(migrated.questions[2].answersHe, input.quiz.questions[2].answersHe);
  assert.deepEqual(englishOnly(migrated), englishOnly(input.quiz));
});
test('Bilingual M2 active snapshot migration preserves submissions, scores, history and phone event state', t => {
  const dir = directory(t), store = new Store(dir), now = () => 1800000000000, game = new Game(store, { now });
  game.action('lobby'); const id = game.demoJoin('Example'); game.action('start'); game.answer(id, 0); game.action('finish');
  game.action('lobby'); game.action('start'); game.answer(id, 0);
  const input = structuredClone(store.data); input.quiz = legacy(input.quiz); input.game.quiz = legacy(input.game.quiz);
  input.game.quiz.questions[0].id = 'round-snapshot-id'; input.game.quiz.questions[0].textHe = 'טקסט מותאם בסיבוב';
  input.events = ['durable-event']; input.calls = { ended: { state: 'ended', joined: false, providerEnded: true } };
  saveRaw(store, input);
  const migrated = new Store(dir).data;
  assert.deepEqual({ ...migrated, quiz: input.quiz, game: { ...migrated.game, quiz: input.game.quiz } }, input);
  assert.equal(migrated.game.phase, 'question'); assert.equal(migrated.game.quiz.questions[0].id, 'round-snapshot-id');
  assert.equal(migrated.game.quiz.questions[0].textHe, input.game.quiz.questions[0].textHe);
  assert.deepEqual(migrated.game.quiz.questions[0].answersHe, sampleQuiz().questions[0].answersHe);
  assert.equal(migrated.game.submissions[id].answer, 0); assert.equal(migrated.history[0].players[0].score, 1000);
});
test('Bilingual M2 failed migration preserves original bytes and surfaces the save failure', t => {
  const dir = directory(t), store = new Store(dir), input = structuredClone(store.data); input.quiz = legacy(input.quiz); saveRaw(store, input);
  const bytes = fs.readFileSync(store.file, 'utf8');
  class UnwritableStore extends Store { write() { throw new Error('Simulated save failure'); } }
  assert.throws(() => new UnwritableStore(dir), /Simulated save failure/);
  assert.equal(fs.readFileSync(store.file, 'utf8'), bytes);
  assert.equal(JSON.parse(bytes).quiz.titleHe, undefined);
});
test('Bilingual M2 malformed saved Hebrew fails visibly without modifying the saved data', t => {
  const dir = directory(t), store = new Store(dir), input = structuredClone(store.data); input.quiz.questions[0].answersHe[0] = null; saveRaw(store, input);
  const bytes = fs.readFileSync(store.file, 'utf8'); assert.throws(() => new Store(dir), /corrupt/); assert.equal(fs.readFileSync(store.file, 'utf8'), bytes);
});
test('Bilingual M3 bilingual save response, durable export, snapshot and restart round-trip', async t => {
  const dir = directory(t), app = createApp({ dataDir: dir, env: {}, timer: false });
  t.after(() => app.close()); await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  const port = app.server.address().port;
  const request = (route, method = 'GET', data) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: route, method, headers: { 'Content-Type': 'application/json' } }, res => {
      const chunks = []; res.on('data', c => chunks.push(c)); res.on('end', () => resolve({ status: res.statusCode, value: JSON.parse(Buffer.concat(chunks).toString('utf8')) }));
    }); req.on('error', reject); req.end(data ? JSON.stringify(data) : undefined);
  });
  const quiz = sampleQuiz(); quiz.title = 'Custom bilingual quiz'; quiz.titleHe = 'חידון דו־לשוני אישי';
  quiz.questions[0].text = 'Custom question?'; quiz.questions[0].textHe = 'שאלה אישית?'; quiz.questions[0].answersHe = ['ראשונה', 'שנייה', 'שלישית', 'רביעית'];
  const response = await request('/api/quiz', 'PUT', quiz); assert.equal(response.status, 200); assert.deepEqual(response.value.quiz, quiz);
  await request('/api/game', 'POST', { action: 'lobby' });
  const state = await request('/api/state'), exported = await request('/api/export');
  assert.deepEqual(state.value.quiz, quiz); assert.deepEqual(exported.value.quiz, quiz); assert.deepEqual(exported.value.game.quiz, quiz);
  await app.close();
  const restarted = createApp({ dataDir: dir, env: {}, timer: false });
  assert.deepEqual(restarted.store.data.quiz, quiz); assert.deepEqual(restarted.store.data.game.quiz, quiz); await restarted.close();
});
