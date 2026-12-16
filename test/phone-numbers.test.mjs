import test from 'node:test';
import assert from 'node:assert/strict';
import { phoneNumbersFrom, isOurNumber, formatPhone } from '../lib/telnyx.mjs';

test('Several dial-in numbers: Israel and US, old single number still works', () => {
  const list = phoneNumbersFrom({ TELNYX_PHONE_NUMBERS: 'IL:+972 55-000-0001, US:+18885550002', TELNYX_PHONE_NUMBER: '+972550000001' });
  assert.deepEqual(list.map(n => n.country), ['IL', 'US']);
  assert.equal(isOurNumber(list, '+18885550002'), true);
  assert.equal(isOurNumber(list, '+972550000001'), true);
  assert.equal(phoneNumbersFrom({ TELNYX_PHONE_NUMBERS: 'US:+18885550002', TELNYX_PHONE_NUMBER: '+972550000009' }).length, 1);
  assert.equal(isOurNumber(list, '+15555555555'), false);
  assert.deepEqual(phoneNumbersFrom({ TELNYX_PHONE_NUMBER: '+18885550002' }), [{ country: 'US', number: '+1 888-555-0002' }]);
  assert.deepEqual(phoneNumbersFrom({}), []);
});

test('A UK number can be added by updating the secret alone', () => {
  const list = phoneNumbersFrom({ TELNYX_PHONE_NUMBERS: 'IL:+97239707202, US:+18455528767, UK:+442071234567' });
  assert.deepEqual(list, [
    { country: 'IL', number: '+972 3-970-7202' },
    { country: 'US', number: '+1 845-552-8767' },
    { country: 'GB', number: '+44 20 7123 4567' }
  ]);
  assert.equal(isOurNumber(list, '+442071234567'), true);
  assert.equal(isOurNumber(list, '+442071234568'), false);
  // GB works as the code too, and the code can be left out for +44.
  assert.deepEqual(phoneNumbersFrom({ TELNYX_PHONE_NUMBERS: 'GB:+44 161 234 5678' }), [{ country: 'GB', number: '+44 161 234 5678' }]);
  assert.deepEqual(phoneNumbersFrom({ TELNYX_PHONE_NUMBERS: '+447700900123' }), [{ country: 'GB', number: '+44 7700 900123' }]);
});

test('Numbers are written the local way', () => {
  for (const [input, shown] of [['+97239707202', '+972 3-970-7202'], ['+972521234567', '+972 52-123-4567'], ['+18455528767', '+1 845-552-8767'],
    ['+442071234567', '+44 20 7123 4567'], ['+441612345678', '+44 161 234 5678'], ['+441632960123', '+44 1632 960123'], ['+443001234567', '+44 300 123 4567'], ['+33 1 23 45 67 89', '+33 1 23 45 67 89']])
    assert.equal(formatPhone(input), shown);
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

test('Canada: told apart from the US by area code, or by CA:', () => {
  const list = phoneNumbersFrom({ TELNYX_PHONE_NUMBERS: 'US:+18455528767, +14165550123, CA:+18885550100, +16045550199' });
  assert.deepEqual(list, [
    { country: 'US', number: '+1 845-552-8767' },
    { country: 'CA', number: '+1 416-555-0123' },
    { country: 'CA', number: '+1 888-555-0100' },
    { country: 'CA', number: '+1 604-555-0199' }
  ]);
  assert.equal(isOurNumber(list, '+14165550123'), true);
});
