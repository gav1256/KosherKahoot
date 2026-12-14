import test from 'node:test';
import assert from 'node:assert/strict';
import { phoneNumbersFrom, isOurNumber } from '../lib/telnyx.mjs';

test('Several dial-in numbers: Israel and US, old single number still works', () => {
  const list = phoneNumbersFrom({ TELNYX_PHONE_NUMBERS: 'IL:+972 55-000-0001, US:+18885550002', TELNYX_PHONE_NUMBER: '+972550000001' });
  assert.deepEqual(list.map(n => n.country), ['IL', 'US']);
  assert.equal(isOurNumber(list, '+18885550002'), true);
  assert.equal(isOurNumber(list, '+972550000001'), true);
  assert.equal(phoneNumbersFrom({ TELNYX_PHONE_NUMBERS: 'US:+18885550002', TELNYX_PHONE_NUMBER: '+972550000009' }).length, 1);
  assert.equal(isOurNumber(list, '+15555555555'), false);
  assert.deepEqual(phoneNumbersFrom({ TELNYX_PHONE_NUMBER: '+18885550002' }), [{ country: 'US', number: '+18885550002' }]);
  assert.deepEqual(phoneNumbersFrom({}), []);
});

import { validateQuiz } from '../lib/store.mjs';
test('Yiddish is an optional third language; a Yiddish-only question is allowed', () => {
  const quiz = validateQuiz({ titleYi: 'א חידון', questions: [{ textYi: 'וואס?', answers: ['', ''], answersYi: ['יא', 'ניין'], correctIndex: 0 }, { text: 'Q', answers: ['A'], correctIndex: 0 }] });
  assert.equal(quiz.titleYi, 'א חידון');
  assert.deepEqual(quiz.questions[0].answersYi, ['יא', 'ניין']);
  assert.equal('textYi' in quiz.questions[1], false);
  assert.throws(() => validateQuiz({ title: 'T', questions: [{ text: 'Q', answers: ['A', 'B'], answersYi: ['א'], correctIndex: 0 }] }), /Yiddish answers must match/);
});

test('French is an optional quiz language', () => {
  const quiz = validateQuiz({ titleFr: 'Un quiz', questions: [{ textFr: 'Quoi ?', answers: ['', ''], answersFr: ['Oui', 'Non'], correctIndex: 0 }, { text: 'Q', answers: ['A'], correctIndex: 0 }] });
  assert.equal(quiz.titleFr, 'Un quiz');
  assert.deepEqual(quiz.questions[0].answersFr, ['Oui', 'Non']);
  assert.equal('textFr' in quiz.questions[1], false);
  assert.throws(() => validateQuiz({ title: 'T', questions: [{ text: 'Q', answers: ['A', 'B'], answersFr: ['a'], correctIndex: 0 }] }), /French answers must match/);
});
