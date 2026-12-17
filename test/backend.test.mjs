import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { generateKeyPairSync, sign } from 'node:crypto';
import { Store, validateQuiz } from '../lib/store.mjs';
import { Game } from '../lib/game.mjs';
import { Telnyx, verifyWebhook, roundState, callerIdentity } from '../lib/telnyx.mjs';
import { createApp, isLocalRequest } from '../server.mjs';
import { acquireDataLock } from '../lib/ownership.mjs';

const keys = generateKeyPairSync('ed25519');
const publicKey = keys.publicKey.export({ type: 'spki', format: 'der' }).subarray(-32).toString('base64');
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partyline-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let time = 1800000000000;
  const now = () => time;
  const store = new Store(dir), game = new Game(store, { now });
  return { dir, store, game, now, add: milliseconds => { time += milliseconds; } };
}
function signed(event, now) {
  const raw = Buffer.from(JSON.stringify({ data: event })), timestamp = String(Math.floor(now() / 1000));
  return { raw, headers: { 'telnyx-timestamp': timestamp, 'telnyx-signature-ed25519': sign(null, Buffer.concat([Buffer.from(`${timestamp}|`), raw]), keys.privateKey).toString('base64') } };
}
function phoneFixture(t, options = {}) {
  const f = fixture(t); let id = 0;
  const requests = [];
  const telnyx = new Telnyx(f.store, f.game, { publicKey, apiKey: 'fake-api-key', now: f.now, fetchImpl: async (url, init) => { requests.push({ url, body: JSON.parse(init.body) }); return { ok: true }; }, ...options });
  t.after(() => telnyx.close());
  const event = (type, payload = {}, extra = {}) => {
    const e = { id: `event-${++id}`, event_type: type, occurred_at: new Date(f.now()).toISOString(), payload: { call_control_id: 'call-one', ...payload }, ...extra };
    const s = signed(e, f.now); telnyx.receive(s.raw, s.headers); return { e, ...s };
  };
  const connect = (callId = 'call-one', from = '+12025550123') => {
    event('call.initiated', { call_control_id: callId, direction: 'incoming', from });
    event('call.answered', { call_control_id: callId });
    return f.store.data.calls[callId];
  };
  return { ...f, telnyx, requests, event, connect };
}

test('M1 new sample quiz and durable edits survive restart', t => {
  const f = fixture(t);
  assert.equal(f.store.data.quiz.questions.length, 5);
  const quiz = structuredClone(f.store.data.quiz); quiz.title = 'My quiz';
  f.game.saveQuiz(quiz);
  assert.equal(new Store(f.dir).data.quiz.title, 'My quiz');
});
test('M1 corruption fails visibly without replacing original bytes', t => {
  const f = fixture(t), file = path.join(f.dir, 'store.json');
  fs.writeFileSync(file, '{broken');
  assert.throws(() => new Store(f.dir), /corrupt/);
  assert.equal(fs.readFileSync(file, 'utf8'), '{broken');
});
test('M1 failed durable commit never advances memory', t => {
  const f = fixture(t); const original = f.store.write;
  f.store.write = () => { throw new Error('disk full'); };
  assert.throws(() => f.game.demoJoin('Example'), /disk full/);
  assert.equal(f.store.data.game.players.length, 0);
  f.store.write = original;
});
test('M1 structurally corrupt saved submissions cannot be silently recovered', t => {
  const f = fixture(t); f.game.action('lobby'); const id = f.game.demoJoin('Example'); f.game.action('start');
  const invalid = structuredClone(f.store.data); invalid.game.submissions[id] = { answer: 99, at: f.now() };
  const serialized = JSON.stringify(invalid); fs.writeFileSync(f.store.file, serialized);
  assert.throws(() => new Store(f.dir), /corrupt/);
  assert.equal(fs.readFileSync(f.store.file, 'utf8'), serialized);
});
test('M1 data directory rejects a second live owner before recovery or writes', async t => {
  const f = fixture(t), app = createApp({ dataDir: f.dir, env: {}, now: f.now, timer: false });
  t.after(() => app.close());
  app.game.action('lobby'); app.game.demoJoin('Player'); app.game.action('start');
  const original = fs.readFileSync(f.store.file, 'utf8');
  assert.throws(() => createApp({ dataDir: f.dir, env: {}, timer: false }), /already owns/);
  assert.equal(fs.readFileSync(f.store.file, 'utf8'), original);
  await app.close();
  assert.equal(fs.existsSync(path.join(f.dir, 'instance.lock')), false);
  const second = createApp({ dataDir: f.dir, env: {}, now: f.now, timer: false });
  assert.equal(second.store.data.game.phase, 'reveal'); await second.close();
});
test('M1 corrupt startup releases only its own data lock', t => {
  const f = fixture(t); fs.writeFileSync(f.store.file, '{broken');
  assert.throws(() => createApp({ dataDir: f.dir, env: {}, timer: false }), /corrupt/);
  assert.equal(fs.existsSync(path.join(f.dir, 'instance.lock')), false);
  assert.equal(fs.existsSync(path.join(f.dir, 'startup.guard')), false);
});
test('M1 stale instance reclaims only positively dead child PID under startup guard', t => {
  const f = fixture(t), source = new URL('../lib/ownership.mjs', import.meta.url).href;
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', `import { acquireDataLock } from ${JSON.stringify(source)}; acquireDataLock(process.argv[1]); process.exit(0);`, f.dir], { timeout: 5000, windowsHide: true });
  assert.equal(child.status, 0, child.stderr.toString()); assert.ok(child.pid > 0);
  assert.throws(() => process.kill(child.pid, 0), error => error.code === 'ESRCH');
  const lock = path.join(f.dir, 'instance.lock'); assert.equal(JSON.parse(fs.readFileSync(lock)).pid, child.pid);
  const release = acquireDataLock(f.dir); assert.equal(JSON.parse(fs.readFileSync(lock)).pid, process.pid); release();
  assert.equal(fs.existsSync(lock), false);
});
test('M1 uncertain startup guard refuses, and release preserves a changed ownership token', t => {
  const f = fixture(t), guard = path.join(f.dir, 'startup.guard'); fs.writeFileSync(guard, 'uncertain');
  assert.throws(() => acquireDataLock(f.dir), /prior startup was interrupted/);
  assert.equal(fs.readFileSync(guard, 'utf8'), 'uncertain'); fs.unlinkSync(guard);
  const release = acquireDataLock(f.dir), lock = path.join(f.dir, 'instance.lock');
  const changed = JSON.stringify({ pid: process.pid, token: 'changed-owner' }); fs.writeFileSync(lock, changed); release();
  assert.equal(fs.readFileSync(lock, 'utf8'), changed);
});
test('M1 HTTP listen failure releases ownership', async t => {
  const f = await httpFixture(t), dir = path.join(f.dir, 'second');
  const app = createApp({ dataDir: dir, env: {}, timer: false }); t.after(() => app.close());
  await new Promise(resolve => { app.server.once('error', resolve); app.server.listen(f.port, '127.0.0.1'); });
  await app.close(); assert.equal(fs.existsSync(path.join(dir, 'instance.lock')), false);
});
test('M2 first answer wins; speed points and previous streak bonus score once', t => {
  const f = fixture(t); f.game.action('lobby'); const id = f.game.demoJoin('Player'); f.game.action('start');
  f.add(4000); f.game.answer(id, 0);
  assert.throws(() => f.game.answer(id, 1), /first answer/);
  f.game.action('reveal');
  assert.equal(f.store.data.game.players[0].score, 900);
  assert.equal(f.store.data.game.players[0].streak, 1);
  assert.throws(() => f.game.action('reveal'), /no open question/);
  assert.equal(f.store.data.game.players[0].score, 900);
  f.game.action('leaderboard'); f.game.action('next'); f.game.answer(id, 2); f.game.action('reveal');
  assert.equal(f.store.data.game.players[0].score, 2000);
  assert.equal(f.store.data.game.rounds.length, 2);
});
test('M2 deadline closes automatically and rejects late answers; missing/wrong resets streak', t => {
  const f = fixture(t); f.game.action('lobby'); const id = f.game.demoJoin('Player'); f.game.action('start');
  f.game.answer(id, 0); f.game.action('reveal'); f.game.action('leaderboard'); f.game.action('next');
  f.add(20000);
  assert.throws(() => f.game.answer(id, 2), /closed/);
  assert.equal(f.store.data.game.phase, 'reveal');
  assert.equal(f.store.data.game.players[0].streak, 0);
  assert.equal(f.store.data.game.players[0].score, 1000);
  assert.equal(f.store.data.game.rounds[1].results[0].answer, null);
});
test('M2 streak bonus caps at five, and wrong answers reset it', t => {
  const f = fixture(t); f.game.action('lobby'); const id = f.game.demoJoin('Player');
  f.store.transact(d => { d.game.players[0].streak = 8; });
  f.game.action('start'); f.game.answer(id, 0); f.game.action('reveal');
  assert.equal(f.store.data.game.players[0].score, 1500);
  f.game.action('leaderboard'); f.game.action('next'); f.game.answer(id, 0); f.game.action('reveal');
  assert.equal(f.store.data.game.players[0].score, 1500); assert.equal(f.store.data.game.players[0].streak, 0);
});
test('M2 legal transitions, quiz snapshot, finish history and new lobby', t => {
  const f = fixture(t);
  assert.throws(() => f.game.action('start'), /lobby/);
  f.game.action('lobby', '1234'); const id = f.game.demoJoin('Player'); f.game.action('start');
  assert.throws(() => f.game.saveQuiz(f.store.data.quiz), /Finish/);
  f.game.answer(id, 0); f.game.action('finish');
  assert.equal(f.store.data.history.length, 1);
  assert.equal(f.store.data.history[0].rounds[0].results[0].points, 1000);
  const quiz = structuredClone(f.store.data.quiz); quiz.title = 'Edited'; f.game.saveQuiz(quiz);
  assert.notEqual(f.store.data.game.quiz.title, 'Edited');
  f.game.action('lobby');
  assert.equal(f.store.data.game.players[0].score, 0);
  assert.equal(f.store.data.history.length, 1);
  assert.equal(f.store.data.game.quiz.title, 'Edited');
});
test('M1/M2 recovery reveals interrupted round once and disconnects players', t => {
  const f = fixture(t); f.game.action('lobby'); const id = f.game.demoJoin('Player'); f.game.action('start'); f.game.answer(id, 0);
  const recovered = new Store(f.dir); new Game(recovered, { now: f.now });
  assert.equal(recovered.data.game.phase, 'reveal');
  assert.equal(recovered.data.game.players[0].score, 1000);
  assert.equal(recovered.data.game.players[0].connected, false);
  assert.equal(recovered.data.game.submissions[id].answer, 0);
  assert.equal(recovered.data.game.rounds[0].recovered, true);
  new Game(recovered, { now: f.now }); assert.equal(recovered.data.game.players[0].score, 1000);
});
test('M3 signature validates exact raw bytes and rejects tamper, stale, future and missing key', () => {
  const now = () => 1800000000000, s = signed({ id: 'x' }, now);
  assert.doesNotThrow(() => verifyWebhook(s.raw, s.headers, publicKey, now()));
  assert.throws(() => verifyWebhook(Buffer.concat([s.raw, Buffer.from(' ')]), s.headers, publicKey, now()), /signature/);
  assert.throws(() => verifyWebhook(s.raw, s.headers, publicKey, now() + 301000), /timestamp/);
  assert.throws(() => verifyWebhook(s.raw, s.headers, publicKey, now() - 301000), /timestamp/);
  assert.throws(() => verifyWebhook(s.raw, s.headers, '', now()), /not configured/);
});
test('M3 incoming is answered once, joins only on answered, ignores outbound and SIP noise', async t => {
  const f = phoneFixture(t);
  const inbound = f.event('call.initiated', { direction: 'incoming', from: '+12025550123' });
  assert.equal(f.store.data.game.players.length, 0);
  f.telnyx.receive(inbound.raw, inbound.headers);
  f.event('call.initiated', { direction: 'outgoing', call_control_id: 'outbound' });
  f.event('call.speak.ended', { call_control_id: 'unknown' });
  f.event('call.answered');
  await f.telnyx.drain();
  assert.equal(f.store.data.game.players.length, 1);
  assert.equal(f.requests.filter(r => r.url.endsWith('/answer')).length, 1);
  assert.equal(f.requests[0].body.send_silence_when_idle, true);
  assert.ok(f.requests.every(r => typeof r.body.command_id === 'string'));
  assert.equal(f.store.data.calls.outbound, undefined);
});
test('M3 normalized caller reclaims score, replaces old call, and stale hangup cannot disconnect new call', t => {
  const f = phoneFixture(t); f.game.action('lobby'); const first = f.connect();
  f.game.action('start'); f.telnyx.announce();
  f.event('call.dtmf.received', { digit: '1', client_state: roundState(f.store.data.game) });
  f.game.action('reveal'); const score = f.store.data.game.players[0].score;
  f.connect('call-two', '+1 (202) 555-0123');
  assert.equal(f.store.data.game.players.length, 1);
  assert.equal(f.store.data.calls['call-two'].playerId, first.playerId);
  assert.equal(f.store.data.game.players[0].score, score);
  assert.equal(f.store.data.calls['call-one'].state, 'replaced');
  f.event('call.hangup');
  assert.equal(f.store.data.game.players[0].connected, true);
  f.event('call.hangup', { call_control_id: 'call-two' });
  assert.equal(f.store.data.game.players[0].connected, false);
  assert.equal(f.store.data.game.players[0].score, score);
  assert.notEqual(callerIdentity('anonymous', 'a').identity, callerIdentity('anonymous', 'b').identity);
});
test('M3 optional code collects digits and pound, retry stays active and deduplicated', async t => {
  const f = phoneFixture(t); f.game.action('lobby', '12'); f.connect();
  assert.equal(f.store.data.game.players.length, 0);
  let client_state = f.store.data.calls['call-one'].codeState;
  f.event('call.dtmf.received', { digit: '9', client_state }); f.event('call.dtmf.received', { digit: '#', client_state });
  f.telnyx.announce(); await f.telnyx.drain();
  assert.ok(f.requests.some(r => r.url.endsWith('/gather_using_speak')));
  const previous = client_state; client_state = f.store.data.calls['call-one'].codeState;
  assert.notEqual(previous, client_state);
  f.event('call.dtmf.received', { digit: '9', client_state: previous });
  f.event('call.dtmf.received', { digit: '1', client_state }); f.event('call.dtmf.received', { digit: '2', client_state }); f.event('call.dtmf.received', { digit: '#', client_state });
  assert.equal(f.store.data.game.players.length, 1);
});
test('M3 DTMF must belong to current gather and cannot answer twice or after deadline', t => {
  const f = phoneFixture(t); f.game.action('lobby'); f.connect(); f.game.action('start');
  const oldState = roundState(f.store.data.game);
  f.event('call.dtmf.received', { digit: '5', client_state: oldState });
  assert.equal(Object.keys(f.store.data.game.submissions).length, 0);
  f.event('call.dtmf.received', { digit: '1', client_state: oldState });
  f.event('call.dtmf.received', { digit: '2', client_state: oldState });
  assert.equal(Object.values(f.store.data.game.submissions)[0].answer, 0);
  f.game.action('reveal'); f.game.action('leaderboard'); f.add(1); f.game.action('next');
  f.event('call.dtmf.received', { digit: '1', client_state: oldState });
  f.event('call.dtmf.received', { digit: '1', client_state: roundState(f.store.data.game) }, { occurred_at: new Date(f.now() - 1000).toISOString() });
  assert.equal(Object.keys(f.store.data.game.submissions).length, 0);
  f.add(20000); f.event('call.dtmf.received', { digit: '3', client_state: roundState(f.store.data.game) });
  assert.equal(Object.keys(f.store.data.game.submissions).length, 0);
  assert.equal(f.store.data.game.phase, 'reveal');
});
test('M3 late answered event from an older call cannot replace a newer call', t => {
  const f = phoneFixture(t); f.event('call.initiated', { direction: 'incoming', from: '+12025550123' });
  f.add(1000); f.connect('newer-call'); f.event('call.answered');
  assert.equal(f.store.data.game.players[0].currentCall, 'newer-call');
  assert.equal(f.store.data.calls['call-one'].state, 'replaced');
});
test('M3 in-flight question listening stops at the reveal without speech, and obsolete queued listens cancel', async t => {
  let releaseGather; const requests = [];
  const f = phoneFixture(t, { fetchImpl: async (url, { body }) => {
    requests.push({ url, body: JSON.parse(body) });
    if (url.endsWith('/gather')) await new Promise(resolve => { releaseGather = resolve; });
    return { ok: true };
  } });
  f.game.action('lobby'); f.connect(); f.game.chooseAnimal(f.store.data.game.players[0].id, 0, f.store.data.game.id); f.telnyx.announce(); await f.telnyx.drain();
  f.game.action('start'); f.telnyx.announce(); const drain = f.telnyx.drain();
  assert.equal(typeof releaseGather, 'function');
  f.game.action('reveal'); f.telnyx.announce(); releaseGather(); await drain;
  const actions = requests.map(r => r.url.split('/').at(-1));
  assert.deepEqual(actions.slice(-2), ['gather', 'gather_stop']);
  f.game.action('leaderboard'); f.game.action('next'); f.telnyx.announce(); f.game.action('reveal'); f.telnyx.announce();
  assert.ok(f.store.data.commands.some(c => c.action === 'gather' && c.status === 'cancelled'));
});
test('M3 durable event dedup survives restart and queued commands do not replay', t => {
  const f = phoneFixture(t), initial = f.event('call.initiated', { direction: 'incoming', from: '+12025550123' });
  const store = new Store(f.dir), game = new Game(store, { now: f.now });
  const bridge = new Telnyx(store, game, { publicKey, now: f.now });
  assert.deepEqual(bridge.receive(initial.raw, initial.headers), { duplicate: true });
  assert.equal(store.data.commands.length, 1);
  assert.equal(store.data.commands[0].status, 'interrupted');
});
test('M3 mock command failure is retried at most twice, then visible and bounded', async t => {
  let attempts = 0;
  const f = phoneFixture(t, { timeoutMs: 20, fetchImpl: async (_url, { signal }) => { attempts++; await new Promise((resolve, reject) => { signal.addEventListener('abort', () => reject(new Error('abort')), { once: true }); }); } });
  f.event('call.initiated', { direction: 'incoming', from: '+12025550123' });
  await f.telnyx.drain(); await f.telnyx.drain(); assert.equal(attempts, 1); assert.equal(f.telnyx.status(true).commandFailures, 0);
  for (let i = 0; i < 4; i++) { f.add(1000); await f.telnyx.drain(); }
  assert.equal(attempts, 3); assert.equal(f.telnyx.status(true).commandFailures, 1);
});
test('M3 a 4xx provider rejection is not retried', async t => {
  let attempts = 0;
  const f = phoneFixture(t, { fetchImpl: async () => { attempts++; return { ok: false, status: 422 }; } });
  f.event('call.initiated', { direction: 'incoming', from: '+12025550123' });
  for (let i = 0; i < 3; i++) { f.add(1000); await f.telnyx.drain(); }
  assert.equal(attempts, 1);
});

async function httpFixture(t, options = {}) {
  const f = fixture(t), publicDir = path.join(f.dir, 'public'); fs.mkdirSync(publicDir); fs.writeFileSync(path.join(publicDir, 'index.html'), '<h1>PartyLine</h1>');
  const app = createApp({ dataDir: f.dir, publicDir, env: {}, timer: false, now: f.now, ...options });
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  t.after(() => app.close());
  const port = app.server.address().port;
  const request = (route, { method = 'GET', headers = {}, data, raw } = {}) => new Promise((resolve, reject) => {
    const payload = raw ?? (data === undefined ? undefined : JSON.stringify(data));
    const req = http.request({ host: '127.0.0.1', port, path: route, method, headers: { ...(data === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers } }, res => {
      const chunks = []; res.on('data', c => chunks.push(c)); res.on('end', () => { const text = Buffer.concat(chunks).toString(); let value; try { value = JSON.parse(text); } catch {} resolve({ status: res.statusCode, headers: res.headers, text, value }); });
    }); req.on('error', reject); req.end(payload);
  });
  return { ...f, app, request, port };
}
test('M4 host guard rejects remote socket, tunnel headers and external Host', async t => {
  assert.equal(isLocalRequest({ socket: { remoteAddress: '192.0.2.1' }, headers: { host: 'localhost:3000' } }), false);
  assert.equal(isLocalRequest({ socket: { remoteAddress: '::1' }, headers: { host: '[::1]:3000' } }), true);
  const f = await httpFixture(t);
  for (const route of ['/api/state', '/api/export', '/', '/board', '/uploads/a.png']) {
    assert.equal((await f.request(route, { headers: { Host: 'example.com', 'X-Forwarded-For': '192.0.2.1' } })).status, 403);
    assert.equal((await f.request(route, { headers: { Forwarded: 'for=192.0.2.1' } })).status, 403);
  }
  assert.equal((await f.request('/api/state', { headers: { Host: 'localhost.evil.example' } })).status, 403);
});
test('M4 mutations reject cross-site Origin and support direct local requests', async t => {
  const f = await httpFixture(t);
  assert.equal((await f.request('/api/game', { method: 'POST', data: { action: 'lobby' }, headers: { Origin: 'https://example.com' } })).status, 403);
  assert.equal((await f.request('/api/game', { method: 'POST', data: { action: 'lobby' }, headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
  assert.equal((await f.request('/api/game', { method: 'POST', data: { action: 'lobby' }, headers: { Origin: `http://127.0.0.1:${f.port}` } })).status, 200);
});
test('M4 public path accepts signed webhook only; no-key and tampered signatures rejected', async t => {
  const f = await httpFixture(t, { env: { TELNYX_PUBLIC_KEY: publicKey } });
  const event = { id: 'public-webhook', event_type: 'call.initiated', occurred_at: new Date(f.now()).toISOString(), payload: { call_control_id: 'public-call', direction: 'incoming', from: '+12025550123' } };
  const s = signed(event, f.now), headers = { ...s.headers, Host: 'example.com', 'X-Forwarded-For': '192.0.2.1' };
  assert.equal((await f.request('/api/telnyx', { method: 'POST', raw: s.raw, headers })).status, 200);
  assert.equal((await f.request('/api/telnyx', { method: 'POST', raw: Buffer.concat([s.raw, Buffer.from(' ')]), headers })).status, 401);
  assert.equal((await f.request('/api/telnyx', { headers })).status, 403);
  const noKey = await httpFixture(t);
  assert.equal((await noKey.request('/api/telnyx', { method: 'POST', raw: s.raw, headers })).status, 503);
});
test('M1/M4 image validation, durable image bytes, JSON errors and export', async t => {
  const f = await httpFixture(t);
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6PAAAAABJRU5ErkJggg==';
  const uploaded = await f.request('/api/upload', { method: 'POST', data: { type: 'image/png', data: png, name: '../unsafe.png' } });
  assert.equal(uploaded.status, 201); assert.match(uploaded.value.url, /^\/uploads\/[a-f0-9-]+\.png$/);
  const image = await f.request(uploaded.value.url); assert.equal(image.status, 200); assert.equal(image.headers['content-type'], 'image/png');
  assert.equal(fs.readFileSync(path.join(f.dir, uploaded.value.url.slice(1))).toString('base64'), png);
  assert.equal((await f.request('/api/upload', { method: 'POST', data: { type: 'image/png', data: Buffer.from('html').toString('base64') } })).status, 400);
  assert.equal((await f.request('/api/upload', { method: 'POST', data: { type: 'image/svg+xml', data: png } })).status, 400);
  assert.equal((await f.request('/api/upload', { method: 'POST', data: { type: '__proto__', data: png } })).status, 400);
  assert.equal((await f.request('/api/game', { method: 'POST', raw: '{broken', headers: { 'Content-Type': 'application/json' } })).status, 400);
  const exported = await f.request('/api/export'); assert.equal(exported.value.version, 1); assert.match(exported.headers['content-disposition'], /attachment/);
});
test('M1/M4 full-size image upload is bounded and validates without regex overflow', async t => {
  const f = await httpFixture(t), bytes = Buffer.alloc(8 * 1024 * 1024); Buffer.from('89504e470d0a1a0a', 'hex').copy(bytes);
  assert.equal((await f.request('/api/upload', { method: 'POST', data: { type: 'image/png', data: bytes.toString('base64') } })).status, 201);
  assert.equal((await f.request('/api/upload', { method: 'POST', data: { type: 'image/png', data: Buffer.concat([bytes, Buffer.from([0])]).toString('base64') } })).status, 413);
});
test('M2 server timer closes a deadline without state polling', async t => {
  const f = await httpFixture(t, { timer: true }); f.app.game.action('lobby'); f.app.game.action('start'); f.add(20001);
  await new Promise(resolve => setTimeout(resolve, 150));
  assert.equal(f.app.store.data.game.phase, 'reveal');
});
test('M4 traversal cannot read private data; demo disabled consistently', async t => {
  const f = await httpFixture(t, { env: { DEMO_MODE: 'false' } });
  for (const route of ['/..%2fstore.json', '/%2e%2e%5cstore.json', '/uploads/..%2fstore.json']) assert.equal((await f.request(route)).status, 404);
  for (const route of ['/api/demo/join', '/api/demo/answer', '/api/demo/disconnect']) assert.equal((await f.request(route, { method: 'POST', data: {} })).status, 403);
  assert.equal((await f.request('/api/state')).value.status.demoEnabled, false);
});
test('M5 state contract, sample quiz, board and complete HTTP gameplay', async t => {
  const f = await httpFixture(t);
  assert.equal((await f.request('/board')).status, 200);
  const state = (await f.request('/api/state')).value;
  assert.equal(state.quiz.questions.length, 5); assert.equal(state.game.phase, 'idle'); assert.deepEqual(state.game.answerCounts, [0, 0, 0, 0]);
  assert.deepEqual(state.settings, { phoneNumber: '', joinCode: '', animalChoiceSeconds: 30, auto: { on: false, resultsSeconds: 8, leaderboardSeconds: 8 } }); assert.equal(state.status.telnyxConfigured, false); assert.equal(state.serverNow, f.now());
  await f.request('/api/game', { method: 'POST', data: { action: 'lobby' } });
  const playerId = (await f.request('/api/demo/join', { method: 'POST', data: { name: '<script>Example</script>' } })).value.playerId;
  await f.request('/api/game', { method: 'POST', data: { action: 'start' } });
  assert.equal((await f.request('/api/demo/answer', { method: 'POST', data: { playerId, answer: 0 } })).status, 200);
  const answered = (await f.request('/api/state')).value;
  assert.equal(answered.game.players[0].answered, true); assert.deepEqual(answered.game.answerCounts, [1, 0, 0, 0]);
  assert.equal(answered.game.players[0].identity, undefined); assert.equal(answered.game.players[0].currentCall, undefined);
  await f.request('/api/game', { method: 'POST', data: { action: 'finish' } });
  assert.equal((await f.request('/api/state')).value.history[0].players[0].score, 1000);
});
test('M4 quiz bounds reject malformed inputs', () => {
  const q = { title: 'Example', questions: [{ text: 'Question', answers: ['A', 'B', 'C', 'D'], correctIndex: 0, seconds: 20 }] };
  assert.equal(validateQuiz({ ...q, questions: [] }).questions.length, 0); // a new game starts empty
  assert.throws(() => validateQuiz({ ...q, questions: [{ ...q.questions[0], seconds: -1 }] }), /5–300/);
  assert.throws(() => validateQuiz({ ...q, questions: [{ ...q.questions[0], image: 'https://example.com/image.png' }] }), /uploaded/);
  assert.throws(() => validateQuiz({ ...q, questions: [{ ...q.questions[0], correctIndex: 4 }] }), /correct/);
});

test('a game with no questions cannot open a lobby until one is written', t => {
  const f = fixture(t);
  f.game.saveQuiz({ title: 'Empty', titleHe: '', questions: [] });
  assert.throws(() => f.game.action('lobby'), /at least one question/);
  f.game.saveQuiz({ title: 'One', titleHe: '', questions: [{ text: 'Q?', answers: ['A', 'B'], correctIndex: 0 }] });
  f.game.action('lobby');
  assert.equal(f.store.data.game.phase, 'lobby');
});
