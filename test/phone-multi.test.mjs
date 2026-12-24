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
import { ANIMAL_COUNT } from '../lib/animals.mjs';

const keys = generateKeyPairSync('ed25519'), publicKey = keys.publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64');
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partyline-multi-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let time = 1800000000000, sequence = 0;
  const now = () => time, store = new Store(dir), game = new Game(store, { now }), web = new WebPlayers(store, game, { now }), requests = [];
  const bridge = new Telnyx(store, game, { publicKey, apiKey: 'mock-api-key', now, fetchImpl: async (url, request) => { requests.push({ url, body: JSON.parse(request.body) }); return { ok: true }; } });
  t.after(() => bridge.close());
  const event = (type, payload = {}, extra = {}) => {
    const e = { id: `multi-event-${++sequence}`, event_type: type, occurred_at: new Date(now()).toISOString(), payload: { call_control_id: 'call-one', ...payload }, ...extra };
    const raw = Buffer.from(JSON.stringify({ data: e })), timestamp = String(Math.floor(now() / 1000));
    const headers = { 'telnyx-timestamp': timestamp, 'telnyx-signature-ed25519': sign(null, Buffer.concat([Buffer.from(`${timestamp}|`), raw]), keys.privateKey).toString('base64') };
    bridge.receive(raw, headers); return { raw, headers };
  };
  const connect = (id = 'call-one', from = '+12025550123') => { event('call.initiated', { call_control_id: id, direction: 'incoming', from }); event('call.answered', { call_control_id: id }); return store.data.calls[id]; };
  const choose = (code, callId = 'call-one') => { const client_state = store.data.calls[callId].choiceState; for (const digit of `${code}#`) event('call.dtmf.received', { call_control_id: callId, digit, client_state }); };
  return { dir, store, game, web, bridge, requests, now, add: ms => { time += ms; }, event, connect, choose };
}


const phone = i => `+1202555${String(1000 + i).slice(-4)}`;
const call = i => `call-${i}`;
const key = (f, id, digit, extra = {}) => f.event('call.dtmf.received', { call_control_id: id, digit, client_state: roundState(f.store.data.game), ...extra });
const playerFor = (f, id) => f.store.data.game.players.find(p => p.id === f.store.data.calls[id].playerId);

test('Phone: 20 callers join at once, pick characters, and all answer the same question', async t => {
  const f = fixture(t); f.game.action('lobby');
  for (let i = 0; i < 20; i++) f.connect(call(i), phone(i));
  assert.equal(f.store.data.game.players.length, 20);
  assert.equal(new Set(f.store.data.game.players.map(p => p.id)).size, 20);
  for (let i = 0; i < 19; i++) f.choose(String(i + 1), call(i));
  // Caller 19 tries a taken number, hears so, then picks a free one.
  f.choose('1', call(19)); assert.equal(playerFor(f, call(19)).avatar, null);
  assert.match(f.store.data.commands.findLast(c => c.callId === call(19) && c.action === 'gather_using_speak').body.payload, /already taken/);
  f.choose('24', call(19)); assert.equal(playerFor(f, call(19)).avatar, 23);
  f.game.action('start'); f.bridge.announce();
  const correct = f.store.data.game.quiz.questions[0].correctIndex;
  for (let i = 0; i < 20; i++) key(f, call(i), String(i % 2 ? correct + 1 : ((correct + 1) % 4) + 1));
  assert.equal(Object.keys(f.store.data.game.submissions).length, 20);
  f.game.action('reveal');
  const results = f.store.data.game.rounds[0].results;
  assert.equal(results.filter(r => r.correct).length, 10);
  // Every caller got their own question prompt, and the commands drain in parallel.
  await f.bridge.drain();
  for (let i = 0; i < 20; i++) assert.ok(f.requests.some(r => r.url.endsWith(`/calls/${call(i)}/actions/gather`) && r.body.payload === undefined));
});
test('Phone: a caller who drops mid-question and calls back can still answer once', t => {
  const f = fixture(t); f.game.action('lobby'); f.connect(call(1), phone(1)); f.connect(call(2), phone(2)); f.game.action('start');
  f.event('call.hangup', { call_control_id: call(1) }); assert.equal(playerFor(f, call(1)).connected, false);
  f.add(2000); f.connect('call-1b', phone(1)); f.bridge.announce();
  assert.equal(f.store.data.game.players.length, 2); assert.equal(playerFor(f, 'call-1b').connected, true);
  key(f, 'call-1b', '2'); key(f, 'call-1b', '3');
  assert.equal(f.store.data.game.submissions[playerFor(f, 'call-1b').id].answer, 1);
  // A caller who already answered, then redials, cannot answer again.
  key(f, call(2), '1'); f.event('call.hangup', { call_control_id: call(2) }); f.connect('call-2b', phone(2)); key(f, 'call-2b', '4');
  assert.equal(f.store.data.game.submissions[playerFor(f, 'call-2b').id].answer, 0);
});
test('Phone: redialing before the old call ends replaces it; the late hangup does not kick the new call', async t => {
  const f = fixture(t); f.game.action('lobby'); f.connect(call(1), phone(1)); f.choose('5', call(1));
  f.add(1000); f.connect('call-1b', phone(1));
  assert.equal(f.store.data.calls[call(1)].state, 'replaced'); assert.equal(f.store.data.game.players.length, 1);
  await f.bridge.drain(); assert.ok(f.requests.some(r => r.url.includes(`/calls/${call(1)}/actions/hangup`)));
  f.event('call.hangup', { call_control_id: call(1) });
  const player = playerFor(f, 'call-1b'); assert.equal(player.connected, true); assert.equal(player.avatar, 4); assert.equal(player.currentCall, 'call-1b');
  f.game.action('start'); key(f, 'call-1b', '1'); assert.ok(f.store.data.game.submissions[player.id]);
});
test('Phone: callers with hidden numbers each get their own player', t => {
  const f = fixture(t); f.game.action('lobby');
  f.connect('anon-1', 'anonymous'); f.connect('anon-2', ''); f.connect('anon-3', 'sip:someone@example.com');
  assert.equal(f.store.data.game.players.length, 3);
  assert.equal(new Set(f.store.data.game.players.map(p => p.identity)).size, 3);
});
test('Phone: a 25th caller hears the game is full, but a dropped player can still call back', async t => {
  const f = fixture(t); f.game.action('lobby');
  for (let i = 0; i < ANIMAL_COUNT; i++) f.connect(call(i), phone(i));
  f.connect('extra', phone(99)); assert.equal(f.store.data.game.players.length, ANIMAL_COUNT); assert.ok(f.store.data.calls.extra.capacity);
  await f.bridge.drain(); assert.ok(f.requests.some(r => r.url.includes('/calls/extra/') && /game is full/.test(r.body.payload ?? '')));
  f.event('call.hangup', { call_control_id: call(3) }); f.connect('back', phone(3));
  assert.equal(f.store.data.calls.back.capacity, undefined); assert.equal(playerFor(f, 'back').connected, true);
});
test('Phone: keys before the call is answered, duplicate deliveries and stray keys are ignored safely', t => {
  const f = fixture(t); f.game.action('lobby');
  f.event('call.initiated', { call_control_id: 'early', direction: 'incoming', from: phone(5) });
  f.event('call.dtmf.received', { call_control_id: 'early', digit: '1' });
  assert.equal(f.store.data.game.players.length, 0);
  f.event('call.answered', { call_control_id: 'early' }); f.choose('2', 'early'); f.game.action('start');
  const sent = key(f, 'early', '*'); key(f, 'early', '#'); key(f, 'early', '9');
  assert.equal(Object.keys(f.store.data.game.submissions).length, 0);
  const duplicate = f.event('call.dtmf.received', { call_control_id: 'early', digit: '1', client_state: roundState(f.store.data.game) });
  assert.deepEqual(f.bridge.receive(duplicate.raw, duplicate.headers), { duplicate: true });
  assert.equal(Object.keys(f.store.data.game.submissions).length, 1);
  assert.ok(sent);
});
test('Phone: an answer key counts even if the question prompt had not reached the call yet', t => {
  const f = fixture(t); f.game.action('lobby'); f.connect(call(1), phone(1)); f.choose('3', call(1)); f.game.action('start');
  key(f, call(1), '2', { client_state: undefined });
  assert.equal(f.store.data.game.submissions[playerFor(f, call(1)).id].answer, 1);
  // A key tagged with an older question is still refused.
  const old = roundState(f.store.data.game); f.game.action('next'); f.game.action('next'); f.game.action('next'); key(f, call(1), '1', { client_state: old });
  assert.equal(Object.keys(f.store.data.game.submissions).length, 0);
});
test('Phone: a caller who joins mid-game gets a timed character pick, then plays the next question', t => {
  const f = fixture(t); f.game.action('lobby'); f.connect(call(1), phone(1)); f.game.action('start');
  f.connect('late', phone(7)); const late = playerFor(f, 'late'); assert.equal(late.avatar, null);
  assert.match(f.store.data.commands.findLast(c => c.callId === 'late' && c.action === 'gather_using_speak').body.payload, /seconds remaining/);
  f.add(31000); f.game.tick(); assert.ok(Number.isInteger(playerFor(f, 'late').avatar));
  assert.equal(f.store.data.game.phase, 'reveal'); f.game.action('next'); f.game.action('next'); f.bridge.announce(); key(f, 'late', '1'); assert.ok(f.store.data.game.submissions[late.id]);
});
test('Phone: a caller who rings before the lobby opens is kept when the host opens it', t => {
  const f = fixture(t); f.connect(call(1), phone(1));
  assert.equal(f.store.data.game.players.length, 1); f.game.action('lobby');
  assert.equal(f.store.data.game.players.length, 1); assert.equal(f.store.data.game.players[0].connected, true);
  f.bridge.announce(); assert.match(f.store.data.commands.findLast(c => c.callId === call(1) && c.action === 'gather_using_speak').body.payload, /character number/);
});
test('Phone: a busy provider (429/5xx) is retried with the same command id', async t => {
  const f = fixture(t); let calls = 0; const ids = [];
  f.bridge.fetchImpl = async (_url, init) => { calls++; ids.push(JSON.parse(init.body).command_id); return calls === 1 ? { ok: false, status: 503 } : { ok: true, status: 200 }; };
  f.event('call.initiated', { call_control_id: 'busy', direction: 'incoming', from: phone(1) });
  await f.bridge.drain(); f.add(1000); await f.bridge.drain();
  assert.equal(calls, 2); assert.equal(ids[0], ids[1]); assert.equal(f.store.data.commands[0].status, 'sent');
});
test('Phone: the save file stays bounded over a long party', t => {
  const f = fixture(t); f.game.action('lobby'); f.connect(call(1), phone(1)); f.choose('1', call(1)); f.game.action('start');
  for (let i = 0; i < 2100; i++) f.event('call.dtmf.received', { call_control_id: call(1), digit: '*', client_state: roundState(f.store.data.game) });
  assert.ok(f.store.data.events.length <= 2000);
  f.event('call.hangup', { call_control_id: call(1) }); f.game.action('finish'); f.game.action('lobby');
  assert.equal(Object.keys(f.store.data.calls).length, 0); assert.equal(f.store.data.commands.length, 0);
});

test('Phone: the plan limits callers, not web players; a caller who is in can call back', async t => {
  const f = fixture(t); f.game.action('lobby');
  f.store.transact(d => { d.cloud = { callers: 2 }; });
  f.web.join({ name: 'Dana' }, 'one');
  for (let i = 0; i < 3; i++) f.connect(call(i), phone(i));
  assert.equal(f.store.data.game.players.length, 3);
  assert.equal(f.store.data.calls[call(2)].joined, false);
  await f.bridge.flush?.();
  assert.match(JSON.stringify([f.store.data.commands, f.requests]), /all 2 phone places in this game are taken/);
  f.event('call.hangup', { call_control_id: call(0) });
  assert.equal(f.connect('again', phone(0)).joined, true);
  f.web.join({ name: 'Eli' }, 'two');
  assert.equal(f.store.data.game.players.length, 4);
});

test('Phone: free call-in stops before the game reaches the free size', async t => {
  const f = fixture(t); f.game.action('lobby');
  f.store.transact(d => { d.cloud = { callers: 19, callersUnder: 4 }; });
  f.web.join({ name: 'Dana' }, 'one'); f.web.join({ name: 'Eli' }, 'two');
  assert.equal(f.connect(call(0), phone(0)).joined, true);
  assert.equal(f.connect(call(1), phone(1)).joined, false);
  await f.bridge.flush?.();
  assert.match(JSON.stringify([f.store.data.commands, f.requests]), /free only in games with under 4 players/);
  f.web.join({ name: 'Fay' }, 'three');
  assert.equal(f.store.data.game.players.length, 4);
});
