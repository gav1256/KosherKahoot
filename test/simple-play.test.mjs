import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { generateKeyPairSync, sign } from 'node:crypto';
import { Store, validateQuiz } from '../lib/store.mjs';
import { Game } from '../lib/game.mjs';
import { WebPlayers } from '../lib/web.mjs';
import { Telnyx, roundState } from '../lib/telnyx.mjs';

const keys = generateKeyPairSync('ed25519'), publicKey = keys.publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64');
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partyline-simple-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let time = 1800000000000, sequence = 0;
  const now = () => time, store = new Store(dir), game = new Game(store, { now }), web = new WebPlayers(store, game, { now }), requests = [];
  const bridge = new Telnyx(store, game, { publicKey, apiKey: 'mock-api-key', now, fetchImpl: async (url, request) => { requests.push({ url, body: JSON.parse(request.body) }); return { ok: true }; } });
  t.after(() => bridge.close());
  const event = (type, payload = {}, extra = {}) => {
    const e = { id: `simple-event-${++sequence}`, event_type: type, occurred_at: new Date(now()).toISOString(), payload: { call_control_id: 'call-one', ...payload }, ...extra };
    const raw = Buffer.from(JSON.stringify({ data: e })), timestamp = String(Math.floor(now() / 1000));
    const headers = { 'telnyx-timestamp': timestamp, 'telnyx-signature-ed25519': sign(null, Buffer.concat([Buffer.from(`${timestamp}|`), raw]), keys.privateKey).toString('base64') };
    bridge.receive(raw, headers); return { raw, headers };
  };
  const connect = (id = 'call-one', from = '+12025550123') => { event('call.initiated', { call_control_id: id, direction: 'incoming', from }); event('call.answered', { call_control_id: id }); return store.data.calls[id]; };
  const choose = (code, callId = 'call-one') => { const client_state = store.data.calls[callId].choiceState; for (const digit of `${code}#`) event('call.dtmf.received', { call_control_id: callId, digit, client_state }); };
  return { dir, store, game, web, bridge, requests, now, add: ms => { time += ms; }, event, connect, choose };
}

const question = (extra = {}) => ({ text: 'Q', answers: ['A', 'B'], correctIndex: 0, ...extra });

test('Simple play: questions accept 1 to 4 answers and reject 0 or 5', () => {
  for (const count of [1, 2, 3, 4]) {
    const answers = Array.from({ length: count }, (_, i) => `A${i}`);
    assert.equal(validateQuiz({ title: 'T', questions: [question({ answers, correctIndex: count - 1 })] }).questions[0].answers.length, count);
  }
  for (const answers of [[], ['1', '2', '3', '4', '5']]) assert.throws(() => validateQuiz({ title: 'T', questions: [question({ answers })] }), /1 to 4/);
  assert.throws(() => validateQuiz({ title: 'T', questions: [question({ answers: ['A', 'B'], correctIndex: 2 })] }), /correct/);
});
test('Simple play: Hebrew-only and English-only content are both valid, but empty items are not', () => {
  const hebrew = validateQuiz({ titleHe: 'חידון', questions: [{ textHe: 'שאלה?', answers: ['', ''], answersHe: ['כן', 'לא'], correctIndex: 1 }] });
  assert.equal(hebrew.title, ''); assert.equal(hebrew.titleHe, 'חידון'); assert.deepEqual(hebrew.questions[0].answers, ['', '']);
  const english = validateQuiz({ title: 'Quiz', questions: [question()] });
  assert.equal(english.titleHe, ''); assert.deepEqual(english.questions[0].answersHe, ['', '']);
  assert.throws(() => validateQuiz({ title: ' ', titleHe: '', questions: [question()] }), /Quiz title needs/);
  assert.throws(() => validateQuiz({ title: 'T', questions: [question({ text: '', textHe: '' })] }), /Question needs/);
  assert.throws(() => validateQuiz({ title: 'T', questions: [question({ answers: ['A', ''], answersHe: ['', ' '] })] }), /Answer 2 needs/);
});
test('Simple play: a Hebrew-only finished game is saved to history and survives a restart', t => {
  const f = fixture(t);
  f.game.saveQuiz({ titleHe: 'חידון', questions: [{ textHe: 'שאלה?', answers: ['', '', ''], answersHe: ['א', 'ב', 'ג'], correctIndex: 2 }] });
  f.game.action('lobby'); const id = f.game.demoJoin('P'); f.game.action('start');
  assert.deepEqual(f.game.state({}, {}).game.answerCounts, [0, 0, 0]);
  assert.throws(() => f.game.answer(id, 3), /answers shown/); f.game.answer(id, 2);
  f.game.action('next'); assert.equal(f.store.data.game.phase, 'reveal');
  f.game.action('next'); assert.equal(f.store.data.game.phase, 'leaderboard');
  f.game.action('next'); assert.equal(f.store.data.game.phase, 'finished');
  assert.equal(f.store.data.history[0].title, 'חידון'); assert.ok(f.store.data.history[0].rounds[0].results[0].correct);
  assert.doesNotThrow(() => new Store(f.dir));
});
test('Simple play: Next goes question -> results -> leaderboard -> next question, scoring each question once', t => {
  const f = fixture(t); f.game.action('lobby'); const id = f.game.demoJoin('P');
  f.game.action('next'); assert.equal(f.store.data.game.questionIndex, 0);
  f.game.answer(id, f.store.data.game.quiz.questions[0].correctIndex);
  f.game.action('next'); assert.equal(f.store.data.game.phase, 'reveal');
  f.game.action('next'); assert.equal(f.store.data.game.phase, 'leaderboard');
  f.game.action('next'); assert.equal(f.store.data.game.questionIndex, 1); assert.equal(f.store.data.game.phase, 'question');
  assert.equal(f.store.data.game.rounds.length, 1); const score = f.store.data.game.players[0].score; assert.ok(score > 0);
  f.add(60000); f.game.tick(); assert.equal(f.store.data.game.phase, 'reveal');
  f.game.action('next'); f.game.action('next'); assert.equal(f.store.data.game.questionIndex, 2);
  assert.equal(f.store.data.game.rounds.length, 2); assert.equal(f.store.data.game.players[0].score, score);
});
test('Simple play: automatic mode moves from results to leaderboard to the next question by itself', t => {
  const f = fixture(t); f.game.action('lobby'); f.game.demoJoin('P');
  f.game.configureAuto({ on: true, resultsSeconds: 5, leaderboardSeconds: 7 });
  f.game.action('start'); f.game.action('next'); assert.equal(f.store.data.game.phase, 'reveal');
  f.add(4000); f.game.tick(); assert.equal(f.store.data.game.phase, 'reveal');
  f.add(1500); f.game.tick(); assert.equal(f.store.data.game.phase, 'leaderboard');
  f.add(7500); f.game.tick(); assert.equal(f.store.data.game.phase, 'question'); assert.equal(f.store.data.game.questionIndex, 1);
  assert.throws(() => f.game.configureAuto({ on: true, resultsSeconds: 1, leaderboardSeconds: 7 }), /3 to 120/);
});
test('Simple play: the phone stays silent during a question and ignores keys that are not answers', async t => {
  const f = fixture(t);
  f.game.saveQuiz({ title: 'T', questions: [question({ answers: ['A', 'B', 'C'] })] });
  f.game.action('lobby'); f.connect(); f.choose('1'); f.game.action('start'); f.bridge.announce();
  const listen = f.store.data.commands.findLast(c => c.callId === 'call-one'); assert.equal(listen.action, 'gather'); assert.equal(listen.body.payload, undefined);
  f.game.action('reveal'); f.bridge.announce(); assert.ok(!f.store.data.commands.some(c => c.action === 'speak' && /answer was|Time is up|scores/i.test(c.body.payload ?? '')));
  f.game.action('leaderboard'); f.bridge.announce(); assert.ok(!f.store.data.commands.some(c => c.action === 'speak' && /scores/i.test(c.body.payload ?? '')));
  for (const digit of ['4']) f.event('call.dtmf.received', { digit, client_state: roundState(f.store.data.game) });
  assert.equal(Object.keys(f.store.data.game.submissions).length, 0);
});
test('Simple play: a caller who drops mid-game calls back and keeps score, streak and animal', t => {
  const f = fixture(t); f.game.action('lobby'); f.connect(); f.choose('7'); f.game.action('start');
  const correct = f.store.data.game.quiz.questions[0].correctIndex;
  f.event('call.dtmf.received', { digit: String(correct + 1), client_state: roundState(f.store.data.game) });
  f.game.action('next'); const before = structuredClone(f.store.data.game.players[0]); assert.ok(before.score > 0);
  f.event('call.hangup'); assert.equal(f.store.data.game.players[0].connected, false);
  f.add(3000); f.connect('call-two');
  const after = f.store.data.game.players; assert.equal(after.length, 1);
  assert.equal(after[0].id, before.id); assert.equal(after[0].score, before.score); assert.equal(after[0].streak, before.streak); assert.equal(after[0].avatar, 6); assert.equal(after[0].connected, true);
  f.event('call.dtmf.received', { call_control_id: 'call-two', digit: '1', client_state: roundState(f.store.data.game) });
  assert.ok(f.store.data.game.submissions[before.id]);
});
test('Simple play: a web guest who lost their phone rejoins by name and keeps their place', t => {
  const f = fixture(t); f.game.action('lobby'); const first = f.web.join({ name: 'Dana' }); f.web.animal(first.token, { avatar: 3, gameId: f.store.data.game.id });
  f.game.action('start'); f.web.answer(first.token, { gameId: f.store.data.game.id, questionId: f.store.data.game.quiz.questions[0].id, answer: f.store.data.game.quiz.questions[0].correctIndex });
  f.game.action('next'); const score = f.store.data.game.players[0].score; assert.ok(score > 0);
  // While the original device is still active, the same name makes a separate player.
  const twin = f.web.join({ name: 'dana' }); assert.notEqual(twin.playerId, first.playerId);
  f.add(10000); f.web.state(twin.token);
  const back = f.web.join({ name: ' DANA ' }); assert.equal(back.playerId, first.playerId); assert.equal(back.returning, true);
  const state = f.web.state(back.token); assert.equal(state.self.score, score); assert.equal(state.self.avatar, 3);
  assert.throws(() => f.web.state(first.token), error => error.status === 401);
});
