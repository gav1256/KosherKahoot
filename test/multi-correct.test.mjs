import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Store, correctAnswers, validateQuiz } from '../lib/store.mjs';
import { Game } from '../lib/game.mjs';

const quizWith = extra => ({ title: 'T', questions: [{ text: 'Which are fruit?', answers: ['Apple', 'Rock', 'Pear', 'Car'], ...extra }] });

test('Multiple correct answers: validateQuiz keeps every right answer and correctIndex as the first', () => {
  const q = validateQuiz(quizWith({ correctIndexes: [2, 0, 2] })).questions[0];
  assert.equal(q.correctIndex, 0); assert.deepEqual(q.correctIndexes, [0, 2]); assert.deepEqual(correctAnswers(q), [0, 2]);
  const single = validateQuiz(quizWith({ correctIndex: 3 })).questions[0];
  assert.equal(single.correctIndex, 3); assert.equal(single.correctIndexes, undefined); assert.deepEqual(correctAnswers(single), [3]);
  assert.throws(() => validateQuiz(quizWith({ correctIndexes: [0, 4] })), /correct/);
  assert.throws(() => validateQuiz(quizWith({ correctIndexes: [], correctIndex: 9 })), /correct/);
});

test('Multiple correct answers: every right pick scores, wrong picks do not, and saved games reload', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partyline-multi-correct-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let time = 1800000000000; const now = () => time;
  const store = new Store(dir), game = new Game(store, { now });
  game.saveQuiz(quizWith({ correctIndexes: [0, 2], seconds: 20 }));
  game.action('lobby');
  const ids = ['A', 'B', 'C', 'D'].map(name => game.demoJoin(name));
  game.action('start');
  ids.forEach((id, answer) => game.answer(id, answer));
  game.action('next');
  const round = store.data.game.rounds[0];
  assert.deepEqual(round.results.map(r => r.correct), [true, false, true, false]);
  assert.deepEqual(round.correctIndexes, [0, 2]);
  assert.ok(round.results[0].points > 0 && round.results[2].points > 0 && round.results[1].points === 0);
  assert.doesNotThrow(() => new Store(dir));
});

