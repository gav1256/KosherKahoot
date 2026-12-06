import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { generateKeyPairSync, sign } from 'node:crypto';
import { Store } from '../lib/store.mjs';
import { Game } from '../lib/game.mjs';
import { WebPlayers } from '../lib/web.mjs';
import { Telnyx, roundState } from '../lib/telnyx.mjs';
import { ANIMAL_COUNT } from '../lib/animals.mjs';
import { createApp } from '../server.mjs';

const keys = generateKeyPairSync('ed25519'), publicKey = keys.publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64');
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partyline-animals-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let time = 1800000000000, sequence = 0;
  const now = () => time, store = new Store(dir), game = new Game(store, { now }), web = new WebPlayers(store, game, { now }), requests = [];
  const bridge = new Telnyx(store, game, { publicKey, apiKey: 'mock-api-key', now, fetchImpl: async (url, request) => { requests.push({ url, body: JSON.parse(request.body) }); return { ok: true }; } });
  t.after(() => bridge.close());
  const event = (type, payload = {}, extra = {}) => {
    const e = { id: `animal-event-${++sequence}`, event_type: type, occurred_at: new Date(now()).toISOString(), payload: { call_control_id: 'call-one', ...payload }, ...extra };
    const raw = Buffer.from(JSON.stringify({ data: e })), timestamp = String(Math.floor(now() / 1000));
    const headers = { 'telnyx-timestamp': timestamp, 'telnyx-signature-ed25519': sign(null, Buffer.concat([Buffer.from(`${timestamp}|`), raw]), keys.privateKey).toString('base64') };
    bridge.receive(raw, headers); return { raw, headers };
  };
  const connect = (id = 'call-one', from = '+12025550123') => { event('call.initiated', { call_control_id: id, direction: 'incoming', from }); event('call.answered', { call_control_id: id }); return store.data.calls[id]; };
  const choose = (code, callId = 'call-one') => { const client_state = store.data.calls[callId].choiceState; for (const digit of `${code}#`) event('call.dtmf.received', { call_control_id: callId, digit, client_state }); };
  return { dir, store, game, web, bridge, requests, now, add: ms => { time += ms; }, event, connect, choose };
}
test('Animals M1 choices persist uniquely and disconnected players retain reservations/deadlines', t => {
  const f = fixture(t); f.game.action('lobby'); const a = f.game.demoJoin('A'), b = f.game.demoJoin('B');
  const deadline = f.store.data.game.players[0].animalChoiceEndsAt; assert.equal(deadline, f.now() + 30000);
  f.game.chooseAnimal(a, 23, f.store.data.game.id); f.game.disconnect(a);
  assert.throws(() => f.game.chooseAnimal(b, 23, f.store.data.game.id), /taken/);
  const recovered = new Store(f.dir); assert.equal(recovered.data.game.players[0].avatar, 23); assert.equal(recovered.data.game.players[0].animalChoiceEndsAt, deadline);
  assert.equal(recovered.data.game.players[1].avatar, null); assert.equal(recovered.data.game.players[1].animalChoiceEndsAt, deadline);
  assert.equal(f.game.animalChoices().available.includes(23), false);
});
test('Animals M1 settings validate 20..60 and cannot change active selection deadlines', t => {
  const f = fixture(t), id = f.game.demoJoin('Before settings'), deadline = f.store.data.game.players[0].animalChoiceEndsAt;
  for (const seconds of [19, 61, 30.5, '30', null]) assert.throws(() => f.game.configureAnimalSeconds(seconds), /20 to 60/);
  f.game.configureAnimalSeconds(60); assert.equal(f.store.data.game.players[0].animalChoiceEndsAt, deadline);
  f.game.action('lobby'); assert.equal(f.store.data.game.players.find(p => p.id === id).animalChoiceEndsAt, f.now() + 60000);
  assert.equal(f.game.animalChoices().selectionSeconds, 60); assert.throws(() => f.game.configureAnimalSeconds(20), /Finish/);
  f.game.action('finish'); f.game.configureAnimalSeconds(20); f.game.action('lobby'); assert.equal(f.store.data.game.players[0].animalChoiceEndsAt, f.now() + 20000);
});
test('Animals M2 one expired tick atomically assigns pending uniquely; later ticks do not write', t => {
  const f = fixture(t); f.game.action('lobby'); const a = f.game.demoJoin('A'); f.game.chooseAnimal(a, 0, f.store.data.game.id); f.game.action('start');
  const b = f.game.demoJoin('B'); f.add(30000); f.game.tick(); assert.equal(f.store.data.game.players.find(p => p.id === b).avatar, 1);
  let writes = 0; const original = f.store.write.bind(f.store); f.store.write = data => { writes++; original(data); };
  for (let i = 0; i < 5; i++) f.game.tick(); assert.equal(writes, 0);
  assert.throws(() => f.game.chooseAnimal(b, 2, f.store.data.game.id), /already been selected/); assert.equal(f.store.data.game.players.find(p => p.id === b).avatar, 1);
});
test('Animals M2 claim received just before deadline uses one consistent receipt timestamp', t => {
  const f = fixture(t); f.game.action('lobby'); const id = f.game.demoJoin('Boundary'), deadline = f.store.data.game.players[0].animalChoiceEndsAt;
  let reads = 0; f.game.now = () => ++reads === 1 ? deadline - 1 : deadline + 1;
  f.game.chooseAnimal(id, 23, f.store.data.game.id); assert.equal(f.store.data.game.players[0].avatar, 23);
});
test('Animals M2 start/next/finish settle pending in their transition and new lobby resets selections', t => {
  const f = fixture(t); f.game.action('lobby'); const a = f.game.demoJoin('A'); f.game.action('start');
  assert.equal(f.store.data.game.phase, 'question'); assert.equal(f.store.data.game.players[0].avatar, 0); f.game.answer(a, 0);
  f.game.action('reveal'); f.game.action('leaderboard'); const b = f.game.demoJoin('B'); assert.equal(f.store.data.game.players.find(p => p.id === b).avatar, null);
  f.game.action('next'); assert.equal(f.store.data.game.players.find(p => p.id === b).avatar, 1);
  const c = f.game.demoJoin('C'); f.game.action('finish'); assert.equal(f.store.data.game.players.find(p => p.id === c).avatar, 2);
  assert.equal(f.store.data.history[0].players.find(p => p.id === a).score, 1000);
  f.game.action('lobby'); assert.ok(f.store.data.game.players.every(p => p.avatar === null && p.animalChoiceEndsAt === f.now() + 30000)); assert.equal(f.store.data.history.length, 1);
});
test('Animals M3 phone uses separate join-code and 24# selection buffers/client states', async t => {
  const f = fixture(t); f.game.action('lobby', '12'); f.connect(); const codeState = f.store.data.calls['call-one'].codeState;
  for (const digit of '12#') f.event('call.dtmf.received', { digit, client_state: codeState });
  assert.equal(f.store.data.game.players[0].avatar, null); const choiceState = f.store.data.calls['call-one'].choiceState; assert.notEqual(choiceState, codeState);
  f.event('call.dtmf.received', { digit: '2', client_state: codeState }); assert.equal(f.store.data.calls['call-one'].animalDigits, '');
  await f.bridge.drain(); const command = f.requests.find(r => r.body.client_state === choiceState);
  assert.ok(command.url.endsWith('/gather_using_speak')); assert.equal(command.body.maximum_digits, 128); assert.equal(command.body.terminating_digit, ''); assert.match(command.body.payload, /until the host starts the game/);
  assert.match(command.body.payload, /Greek soldiers are 1 to 25/); assert.match(command.body.payload, /Maccabees are 26 to 50/); assert.match(command.body.payload, /then press pound/);
  f.choose('24'); assert.equal(f.store.data.game.players[0].avatar, 23); assert.equal(f.store.data.game.players[0].animalChoiceEndsAt, f.now() + 30000);
  await f.bridge.drain(); assert.ok(f.requests.some(r => /is number 24/.test(r.body.payload ?? '')));
});
test('Animals M3 phone/web share atomic first-claim wins and taken retry never extends time', t => {
  const f = fixture(t); f.game.action('lobby'); const web = f.web.join({ name: 'Web' }); f.connect(); const deadline = f.store.data.game.players[1].animalChoiceEndsAt;
  f.web.animal(web.token, { avatar: 23, gameId: f.store.data.game.id }); f.add(5000); f.choose('24');
  assert.equal(f.store.data.game.players[1].avatar, null); assert.equal(f.store.data.game.players[1].animalChoiceEndsAt, deadline);
  const retry = f.store.data.commands.findLast(c => c.action === 'gather_using_speak'); assert.match(retry.body.payload, /already taken/); assert.match(retry.body.payload, /until the host starts the game/);
  f.choose('1'); assert.equal(f.store.data.game.players[1].avatar, 0); assert.throws(() => f.web.animal(web.token, { avatar: 0, gameId: f.store.data.game.id }), /already been selected/);
});
test('Animals M3 invalid/taken/stale choices and replaced calls cannot claim or become votes', t => {
  const f = fixture(t); f.game.action('lobby'); f.connect(); const originalState = f.store.data.calls['call-one'].choiceState;
  for (const code of ['', '0', '51', '123']) { f.choose(code); assert.equal(f.store.data.game.players[0].avatar, null); assert.match(f.store.data.commands.findLast(c => c.action === 'gather_using_speak').body.payload, /invalid/); }
  const retryState = f.store.data.calls['call-one'].choiceState; f.event('call.dtmf.received', { digit: '1', client_state: originalState }); f.event('call.dtmf.received', { digit: '#', client_state: originalState }); assert.equal(f.store.data.game.players[0].avatar, null);
  f.add(1000); f.connect('call-two');
  for (const digit of '1#') f.event('call.dtmf.received', { digit, client_state: retryState }); assert.equal(f.store.data.game.players[0].avatar, null);
  const currentState = f.store.data.calls['call-two'].choiceState; f.game.action('start'); f.bridge.announce();
  for (const digit of '2#') f.event('call.dtmf.received', { call_control_id: 'call-two', digit, client_state: currentState }); assert.equal(Object.keys(f.store.data.game.submissions).length, 0);
  f.event('call.dtmf.received', { call_control_id: 'call-two', digit: '1', client_state: roundState(f.store.data.game) }); assert.equal(Object.values(f.store.data.game.submissions)[0].answer, 0);
});
test('Animals M3 late choices autoassign, redial preserves original deadline, prior-game choice state is ignored', t => {
  const f = fixture(t); f.game.action('lobby'); f.game.action('start'); f.connect(); const deadline = f.store.data.game.players[0].animalChoiceEndsAt;
  f.add(10000); f.event('call.hangup'); f.connect('redial'); assert.equal(f.store.data.game.players[0].animalChoiceEndsAt, deadline);
  const old = f.store.data.calls.redial.choiceState; f.add(20000); f.choose('24', 'redial'); assert.equal(f.store.data.game.players[0].avatar, 0);
  f.game.action('finish'); f.game.action('lobby'); f.bridge.announce(); assert.equal(f.store.data.game.players[0].avatar, null);
  for (const digit of '2#') f.event('call.dtmf.received', { call_control_id: 'redial', digit, client_state: old }); assert.equal(f.store.data.game.players[0].avatar, null);
});
test('Animals M3 process recovery preserves pending phone identity and absolute deadline on redial', t => {
  const f = fixture(t); f.game.action('lobby'); const original = f.connect(), player = structuredClone(f.store.data.game.players[0]); f.add(10000);
  const store = new Store(f.dir), game = new Game(store, { now: f.now });
  const bridge = new Telnyx(store, game, { publicKey, now: f.now }); t.after(() => bridge.close());
  let sequence = 0;
  const send = type => {
    const raw = Buffer.from(JSON.stringify({ data: { id: `after-restart-${++sequence}`, event_type: type, occurred_at: new Date(f.now()).toISOString(), payload: { call_control_id: 'after-restart', direction: 'incoming', from: '+12025550123' } } })), timestamp = String(Math.floor(f.now() / 1000));
    bridge.receive(raw, { 'telnyx-timestamp': timestamp, 'telnyx-signature-ed25519': sign(null, Buffer.concat([Buffer.from(`${timestamp}|`), raw]), keys.privateKey).toString('base64') });
  };
  send('call.initiated'); send('call.answered');
  assert.equal(store.data.game.players.length, 1); assert.equal(store.data.game.players[0].id, original.playerId); assert.equal(store.data.game.players[0].animalChoiceEndsAt, player.animalChoiceEndsAt);
  assert.equal(store.data.game.players[0].avatar, null); assert.match(store.data.commands.findLast(c => c.action === 'gather_using_speak').body.payload, /until the host starts the game/);
});
test('Animals M1/M3 exhausted24 pool rejects new joins but allows reconnection and phone capacity message/end', async t => {
  const f = fixture(t); f.game.action('lobby'); const first = f.web.join({ name: 'First' });
  for (let i = 1; i < ANIMAL_COUNT; i++) f.game.demoJoin(`Player ${i}`);
  assert.throws(() => f.web.join({ name: 'Overflow' }), error => error.status === 409 && /full/.test(error.message));
  assert.equal(f.web.join({ resumeToken: first.token }).playerId, first.playerId);
  f.connect(); assert.equal(f.store.data.game.players.length, ANIMAL_COUNT); await f.bridge.drain();
  const capacity = f.requests.find(r => /game is full/.test(r.body.payload ?? '')); assert.ok(capacity); assert.match(capacity.body.payload, /50 players/);
  f.event('call.speak.ended', { client_state: capacity.body.client_state }); await f.bridge.drain(); assert.ok(f.requests.some(r => r.url.endsWith('/hangup')));
  f.game.action('start'); assert.equal(new Set(f.store.data.game.players.map(p => p.avatar)).size, ANIMAL_COUNT); assert.deepEqual(f.game.animalChoices().available, []);
});
test('Animals M1 legacy migration assigns unique deterministic selections and preserves oversized scores/history/submissions', t => {
  const f = fixture(t); f.game.action('lobby'); const input = structuredClone(f.store.data);
  delete input.settings.animalChoiceSeconds; delete input.game.animalChoiceSeconds;
  input.game.players = Array.from({ length: 52 }, (_, index) => ({ id: `00000000-0000-0000-0000-${index.toString().padStart(12, '0')}`, identity: `demo:legacy-${index}`, name: `Legacy ${index}`, connected: false, currentCall: null, score: index * 100, streak: index % 3 })).reverse();
  input.game.phase = 'question'; input.game.questionIndex = 0; input.game.startedAt = f.now(); input.game.endsAt = f.now() + 20000;
  input.game.submissions = Object.fromEntries(input.game.players.map(p => [p.id, { answer: 0, at: f.now() }]));
  fs.writeFileSync(f.store.file, JSON.stringify(input)); const loaded = new Store(f.dir);
  assert.deepEqual(loaded.data.game.submissions, input.game.submissions); assert.deepEqual(loaded.data.history, input.history);
  for (const p of loaded.data.game.players) assert.equal(p.score, input.game.players.find(old => old.id === p.id).score);
  const selected = loaded.data.game.players.filter(p => p.avatar !== null); assert.equal(selected.length, 50); assert.equal(new Set(selected.map(p => p.avatar)).size, 50);
  assert.equal(loaded.data.game.players.find(p => p.id.endsWith('000000000000')).avatar, 0);
  assert.equal(loaded.data.game.players.filter(p => p.animalLegacyOverflow).length, 2);
  const recovered = new Game(loaded, { now: f.now }); assert.equal(loaded.data.game.rounds[0].results.length, 52); assert.equal(Object.keys(loaded.data.game.submissions).length, 52);
  recovered.action('finish'); assert.equal(loaded.data.history[0].players.length, 52); recovered.action('lobby'); assert.equal(loaded.data.game.players.length, 0); assert.equal(loaded.data.history[0].players.length, 52);
});
test('Animals M1 malformed or duplicate persisted selections refuse to overwrite saved files', t => {
  const f = fixture(t); f.game.action('lobby'); f.game.demoJoin('A'); f.game.demoJoin('B');
  for (const avatars of [[50, 1], [1, 1]]) {
    const invalid = structuredClone(f.store.data); invalid.game.players[0].avatar = avatars[0]; invalid.game.players[1].avatar = avatars[1];
    const bytes = JSON.stringify(invalid); fs.writeFileSync(f.store.file, bytes); assert.throws(() => new Store(f.dir), /corrupt/); assert.equal(fs.readFileSync(f.store.file, 'utf8'), bytes);
  }
});

async function httpFixture(t) {
  const f = fixture(t), app = createApp({ dataDir: path.join(f.dir, 'http'), env: { TELNYX_PUBLIC_KEY: publicKey }, now: f.now, timer: true }); app.web.setShare('https://quiz.example.com');
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve)); t.after(() => app.close()); const port = app.server.address().port;
  const request = (route, { local = false, token, data, headers = {} } = {}) => new Promise((resolve, reject) => {
    const raw = data === undefined ? undefined : JSON.stringify(data), origin = local ? `http://127.0.0.1:${port}` : 'https://quiz.example.com';
    const req = http.request({ host: '127.0.0.1', port, path: route, method: raw ? 'POST' : 'GET', headers: { Host: local ? `127.0.0.1:${port}` : 'quiz.example.com', ...(raw ? { Origin: origin, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers } }, res => {
      const chunks = []; res.on('data', c => chunks.push(c)); res.on('end', () => resolve({ status: res.statusCode, value: JSON.parse(Buffer.concat(chunks).toString()) }));
    }); req.on('error', reject); req.end(raw);
  });
  return { ...f, app, request };
}
test('Animals M2 real timer settles selection expiry without polling or webhook requests', async t => {
  const f = await httpFixture(t); f.app.game.action('lobby'); f.app.game.action('start'); f.app.game.demoJoin('Timer'); f.add(30001);
  await new Promise(resolve => setTimeout(resolve, 150)); assert.equal(f.app.store.data.game.players[0].avatar, 0);
});
test('Animals M4 public claims race atomically and enforce auth/origin/stale/range guards; host demo/settings stay private', async t => {
  const f = await httpFixture(t); f.app.game.action('lobby'); const a = f.app.web.join({ name: 'A' }), b = f.app.web.join({ name: 'B' }), gameId = f.app.store.data.game.id;
  const path = '/api/web/animal', payload = { avatar: 23, gameId };
  assert.equal((await f.request(path, { data: payload })).status, 401);
  assert.equal((await f.request(path, { token: a.token, data: payload, headers: { Origin: 'https://evil.example.com' } })).status, 403);
  for (const avatar of [-1, 50, 1.2, '1', null]) assert.equal((await f.request(path, { token: a.token, data: { avatar, gameId } })).status, 400);
  assert.equal((await f.request(path, { token: a.token, data: { avatar: 23, gameId: 'old' } })).status, 409);
  const results = await Promise.all([f.request(path, { token: a.token, data: payload }), f.request(path, { token: b.token, data: payload })]); assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  assert.equal(f.app.store.data.game.players.filter(p => p.avatar === 23).length, 1);
  const state = (await f.request('/api/web/state', { token: a.token })).value; assert.equal(state.animalChoices.count, 50); assert.equal(state.animalChoices.selectionSeconds, 30); assert.ok(!JSON.stringify(state).includes(b.playerId)); assert.equal(state.self.demo, undefined);
  for (const route of ['/api/settings', '/api/demo/animal']) assert.equal((await f.request(route, { token: a.token, data: { animalChoiceSeconds: 20, playerId: a.playerId, avatar: 0, gameId } })).status, 403);
  assert.equal((await f.request('/api/settings', { local: true, data: { animalChoiceSeconds: 20 } })).status, 409);
  f.app.game.action('finish'); assert.equal((await f.request('/api/settings', { local: true, data: { animalChoiceSeconds: 19 } })).status, 400);
  assert.equal((await f.request('/api/settings', { local: true, data: { animalChoiceSeconds: 20 } })).status, 200);
  f.app.game.action('lobby'); const demo = f.app.game.demoJoin('Demo');
  assert.equal((await f.request('/api/demo/animal', { local: true, data: { playerId: demo, avatar: 22, gameId: f.app.store.data.game.id } })).status, 200);
  const host = (await f.request('/api/state', { local: true })).value; assert.equal(host.game.players[0].demo, true); assert.equal(host.game.players[0].avatar, 22); assert.equal(host.animalChoices.count, 50);
});
test('Animals M5 concurrent signed phone24# and web claim produce exactly one winning reservation', async t => {
  const f = await httpFixture(t); f.app.game.action('lobby'); const web = f.app.web.join({ name: 'Web race' }); let index = 0;
  const send = (type, payload) => {
    const data = { data: { id: `http-animal-race-${++index}`, event_type: type, occurred_at: new Date(f.now()).toISOString(), payload: { call_control_id: 'race-call', ...payload } } }, timestamp = String(Math.floor(f.now() / 1000));
    return f.request('/api/telnyx', { data, headers: { 'telnyx-timestamp': timestamp, 'telnyx-signature-ed25519': sign(null, Buffer.concat([Buffer.from(`${timestamp}|`), Buffer.from(JSON.stringify(data))]), keys.privateKey).toString('base64') } });
  };
  assert.equal((await send('call.initiated', { direction: 'incoming', from: '+12025550123' })).status, 200); assert.equal((await send('call.answered', {})).status, 200);
  const client_state = f.app.store.data.calls['race-call'].choiceState;
  await send('call.dtmf.received', { digit: '2', client_state }); await send('call.dtmf.received', { digit: '4', client_state });
  const [webResult, phoneResult] = await Promise.all([f.request('/api/web/animal', { token: web.token, data: { avatar: 23, gameId: f.app.store.data.game.id } }), send('call.dtmf.received', { digit: '#', client_state })]);
  assert.ok([200, 409].includes(webResult.status)); assert.equal(phoneResult.status, 200);
  const players = f.app.store.data.game.players; assert.equal(players.filter(p => p.avatar === 23).length, 1); assert.equal(players.filter(p => p.avatar === null).length, 1);
  if (webResult.status === 200) assert.equal(players.find(p => p.id === web.playerId).avatar, 23); else assert.equal(players.find(p => p.id === f.app.store.data.calls['race-call'].playerId).avatar, 23);
});

test('Lobby keeps animal choice open until the host presses Start, which assigns the rest', t => {
  const f = fixture(t); f.game.action('lobby'); const a = f.game.demoJoin('A'), b = f.game.demoJoin('B');
  f.add(120000); f.game.tick(); assert.equal(f.store.data.game.players.find(p => p.id === a).avatar, null);
  f.game.chooseAnimal(a, 5, f.store.data.game.id); assert.equal(f.store.data.game.players.find(p => p.id === a).avatar, 5);
  assert.equal(f.game.state({}, {}).game.players.find(p => p.id === b).animalChoiceEndsAt, null);
  assert.equal(f.store.data.game.phase, 'lobby');
  f.game.action('start'); assert.equal(f.store.data.game.phase, 'question'); assert.equal(f.store.data.game.players.find(p => p.id === b).avatar, 0);
});
