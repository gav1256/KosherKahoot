import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { generateKeyPairSync, sign } from 'node:crypto';
import { Store } from '../lib/store.mjs';
import { Game } from '../lib/game.mjs';
import { Telnyx, roundState } from '../lib/telnyx.mjs';
import { Event, eventInput } from '../lib/event.mjs';
import { createApp } from '../server.mjs';

const keys = generateKeyPairSync('ed25519');
const publicKey = keys.publicKey.export({ type: 'spki', format: 'der' }).subarray(-32).toString('base64');
const env = { TELNYX_API_KEY: 'fake-api-key', TELNYX_GAME_CONNECTION_ID: 'private-game', TELNYX_PHONE_NUMBER_ID: 'private-number', TELNYX_RESTORE_CONNECTION_ID: 'private-original', TELNYX_EVENT_END_AT: '2027-01-01T00:00:00Z', TELNYX_PHONE_NUMBER: '+12025550123', TELNYX_PUBLIC_KEY: publicKey };
function fixture(t, options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partyline-event-test-'));
  const store = new Store(dir); let time = Date.parse('2026-12-01T12:00:00Z');
  const now = () => time, add = ms => { time += ms; };
  const provider = { phoneNumber: env.TELNYX_PHONE_NUMBER, connection: env.TELNYX_RESTORE_CONNECTION_ID, app: { active: true, application_name: 'Dedicated game app', webhook_api_version: '2', webhook_event_url: 'https://old.example.com/api/telnyx' }, requests: [], hook: null };
  const fetchImpl = async (url, init) => {
    const resource = new URL(url).pathname.slice(4), body = init.body ? JSON.parse(init.body) : undefined;
    const request = { method: init.method, resource, body, signal: init.signal };
    provider.requests.push(request);
    if (provider.hook) { const response = await provider.hook(request); if (response) return response; }
    let data;
    if (resource === `phone_numbers/${env.TELNYX_PHONE_NUMBER_ID}`) {
      if (init.method === 'PATCH') provider.connection = body.connection_id;
      data = { id: env.TELNYX_PHONE_NUMBER_ID, phone_number: provider.phoneNumber, connection_id: provider.connection };
    } else if (resource === `call_control_applications/${env.TELNYX_GAME_CONNECTION_ID}`) {
      if (init.method === 'PATCH') Object.assign(provider.app, body);
      data = { ...provider.app };
    } else if (resource.startsWith('calls/')) data = { result: 'ok' };
    else throw new Error(`Unexpected mocked resource ${resource}`);
    return { ok: true, json: async () => ({ data }) };
  };
  const game = new Game(store, { now }); let bridge;
  const event = new Event(store, { env: { ...env, ...options.env }, now, fetchImpl, timeoutMs: 30, onDisable: id => bridge?.endManagedCalls(id), ...options.event });
  bridge = new Telnyx(store, game, { apiKey: env.TELNYX_API_KEY, publicKey, now, fetchImpl, event });
  t.after(async () => { await bridge.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  let index = 0;
  const webhook = (type, payload = {}, extra = {}) => {
    const e = { id: `event-${++index}`, event_type: type, occurred_at: new Date(now()).toISOString(), payload: { call_control_id: 'game-call', connection_id: env.TELNYX_GAME_CONNECTION_ID, ...payload }, ...extra };
    const raw = Buffer.from(JSON.stringify({ data: e })), timestamp = String(Math.floor(now() / 1000));
    return bridge.receive(raw, { 'telnyx-timestamp': timestamp, 'telnyx-signature-ed25519': sign(null, Buffer.concat([Buffer.from(`${timestamp}|`), raw]), keys.privateKey).toString('base64') });
  };
  const activate = async input => { event.activate({ publicUrl: 'https://event.example.com/', endsAt: new Date(now() + 60000).toISOString(), ...input }); await event.running; };
  return { dir, store, game, event, bridge, provider, fetchImpl, now, add, webhook, activate };
}

test('Event M1 activation verifies assignment and preserves the original before any mutation', async t => {
  const f = fixture(t);
  f.provider.hook = request => {
    if (request.method === 'PATCH') {
      const saved = JSON.parse(fs.readFileSync(f.store.file));
      assert.equal(saved.event.owned, true); assert.equal(saved.event.originalConnectionId, env.TELNYX_RESTORE_CONNECTION_ID);
      assert.equal(saved.event.phase, 'activating');
    }
  };
  await f.activate();
  assert.equal(f.provider.connection, env.TELNYX_GAME_CONNECTION_ID);
  assert.equal(f.event.status().phase, 'active'); assert.equal(f.event.allowsCalls(), true);
  assert.deepEqual(f.provider.requests.filter(r => r.method === 'PATCH').map(r => ({ resource: r.resource, body: r.body })), [
    { resource: `call_control_applications/${env.TELNYX_GAME_CONNECTION_ID}`, body: { application_name: 'Dedicated game app', webhook_event_url: 'https://event.example.com/api/telnyx' } },
    { resource: `phone_numbers/${env.TELNYX_PHONE_NUMBER_ID}`, body: { connection_id: env.TELNYX_GAME_CONNECTION_ID } }
  ]);
  assert.equal(f.provider.requests.at(-1).method, 'GET');
  const serialized = JSON.stringify(f.event.status());
  for (const value of Object.values(env).slice(0, 4)) assert.ok(!serialized.includes(value));
});
test('Event M1 validates origin/end time, uses env fallback, and rejects unsafe configuration', async t => {
  const f = fixture(t); assert.equal(f.event.status().endsAt, env.TELNYX_EVENT_END_AT.replace('Z', '.000Z'));
  for (const url of ['http://event.example.com', 'https://user:password@event.example.com', 'https://event.example.com/path', 'https://event.example.com?x=1', 'https://event.example.com#x']) assert.throws(() => eventInput(url, env.TELNYX_EVENT_END_AT, f.now()), /HTTPS/);
  assert.throws(() => eventInput('https://event.example.com', '2020-01-01T00:00:00Z', f.now()), /future/);
  f.event.activate({ publicUrl: ' https://event.example.com/ ' }); await f.event.running;
  assert.equal(f.event.status().phase, 'active'); assert.equal(f.store.data.event.endsAt, '2027-01-01T00:00:00.000Z');
  const same = fixture(t, { env: { TELNYX_RESTORE_CONNECTION_ID: env.TELNYX_GAME_CONNECTION_ID } });
  assert.equal(same.event.status().managed, false); assert.equal(same.event.allowsCalls(), false);
  assert.throws(() => same.event.activate({ publicUrl: 'https://event.example.com' }), /Configure/);
  same.webhook('call.initiated', { direction: 'incoming', from: '+12025550123' });
  assert.equal(same.store.data.commands.length, 0);
});
test('Event M1 refuses a third-party or unowned game assignment before provider writes', async t => {
  for (const connection of ['third-party', env.TELNYX_GAME_CONNECTION_ID]) {
    const f = fixture(t); f.provider.connection = connection; await f.activate();
    assert.equal(f.event.status().phase, 'attention');
    assert.equal(f.provider.requests.filter(r => r.method === 'PATCH').length, 0);
    assert.equal(f.provider.connection, connection);
  }
});
test('Event readiness: missing or invalid verification key/phone rejects activation before provider requests', async t => {
  const wrongKey = generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).publicKey.export({ type: 'spki', format: 'pem' });
  for (const settings of [{ TELNYX_PUBLIC_KEY: '' }, { TELNYX_PUBLIC_KEY: 'invalid' }, { TELNYX_PUBLIC_KEY: wrongKey }, { TELNYX_PHONE_NUMBER: '' }, { TELNYX_PHONE_NUMBER: 'local-number' }]) {
    const f = fixture(t, { env: settings });
    assert.equal(f.event.status().managed, true);
    assert.throws(() => f.event.activate({ publicUrl: 'https://event.example.com', endsAt: env.TELNYX_EVENT_END_AT }), /verification key and international phone number/);
    assert.equal(f.provider.requests.length, 0); assert.equal(f.event.allowsCalls(), false);
  }
});
test('Event readiness: provider number mismatch refuses all routing mutations', async t => {
  for (const phone of ['+12025550999', undefined]) {
    const f = fixture(t); f.provider.phoneNumber = phone; await f.activate();
    assert.equal(f.event.status().phase, 'attention'); assert.equal(f.event.allowsCalls(), false);
    assert.equal(f.provider.requests.filter(request => request.method === 'PATCH').length, 0);
    assert.equal(f.provider.connection, env.TELNYX_RESTORE_CONNECTION_ID); assert.equal(f.store.data.event.owned, false);
  }
});
test('Event readiness: provider number is rechecked immediately before assigning the number', async t => {
  const f = fixture(t); let reads = 0;
  f.provider.hook = request => { if (request.method === 'GET' && request.resource.startsWith('phone_numbers') && ++reads === 2) f.provider.phoneNumber = '+12025550999'; };
  await f.activate(); assert.equal(f.event.status().phase, 'attention');
  assert.equal(f.provider.requests.filter(request => request.method === 'PATCH' && request.resource.startsWith('phone_numbers')).length, 0);
  assert.equal(f.provider.connection, env.TELNYX_RESTORE_CONNECTION_ID);
});
test('Event M1 restore verifies saved assignment and never patches the original application', async t => {
  const f = fixture(t); await f.activate();
  f.event.restore(); assert.equal(f.event.allowsCalls(), false); assert.equal(f.event.status().phase, 'restoring'); await f.event.running;
  assert.equal(f.event.status().phase, 'restored'); assert.equal(f.provider.connection, env.TELNYX_RESTORE_CONNECTION_ID);
  assert.equal(f.store.data.event.originalConnectionId, env.TELNYX_RESTORE_CONNECTION_ID);
  assert.equal(f.provider.requests.filter(r => r.method === 'PATCH' && r.resource.startsWith('phone_numbers')).length, 2);
  assert.ok(f.provider.requests.every(r => !r.resource.includes(`call_control_applications/${env.TELNYX_RESTORE_CONNECTION_ID}`)));
  const count = f.provider.requests.length; f.event.restore(); await f.event.running; assert.equal(f.provider.requests.length, count);
});
test('Event M1 updating an owned active event preserves its original assignment', async t => {
  const f = fixture(t); await f.activate();
  await f.activate({ publicUrl: 'https://new-tunnel.example.com', endsAt: env.TELNYX_EVENT_END_AT });
  assert.equal(f.event.status().phase, 'active'); assert.equal(f.store.data.event.originalConnectionId, env.TELNYX_RESTORE_CONNECTION_ID);
  assert.equal(f.provider.requests.filter(r => r.method === 'PATCH' && r.resource.startsWith('phone_numbers')).length, 1);
  f.provider.connection = env.TELNYX_RESTORE_CONNECTION_ID;
  f.event.restore(); await f.event.running;
  assert.equal(f.event.status().phase, 'restored');
  assert.equal(f.provider.requests.filter(r => r.method === 'PATCH' && r.resource.startsWith('phone_numbers')).length, 1);
});
test('Event M1 third-party change prevents restoration write and leaves assignment untouched', async t => {
  const f = fixture(t); await f.activate(); f.provider.connection = 'third-party'; const before = f.provider.requests.filter(r => r.method === 'PATCH').length;
  f.event.restore(); await f.event.running;
  assert.equal(f.event.status().phase, 'attention'); assert.equal(f.provider.connection, 'third-party');
  assert.equal(f.provider.requests.filter(r => r.method === 'PATCH').length, before);
});
test('Event M1 timeouts reconcile successful app/number writes by GET without duplicate PATCH', async t => {
  const f = fixture(t);
  f.provider.hook = async request => {
    if (request.method !== 'PATCH') return;
    if (request.resource.startsWith('call_control_applications')) Object.assign(f.provider.app, request.body);
    else f.provider.connection = request.body.connection_id;
    return new Promise(() => {}); // Provider applied it, but the response never arrives.
  };
  await f.activate(); assert.equal(f.event.status().phase, 'active');
  f.event.restore(); await f.event.running; assert.equal(f.event.status().phase, 'restored');
  assert.equal(f.provider.requests.filter(r => r.method === 'PATCH').length, 3);
});
test('Event M1 uncertain restore persists attention and timer/manual attempts do not repeat the write', async t => {
  const f = fixture(t); await f.activate();
  f.provider.hook = request => { if (request.method === 'PATCH' && request.resource.startsWith('phone_numbers')) throw new Error('Unknown timeout'); };
  f.event.restore(); await f.event.running;
  assert.equal(f.event.status().phase, 'attention'); assert.equal(f.store.data.event.restoreAttempted, true);
  const patches = f.provider.requests.filter(r => r.method === 'PATCH').length;
  f.add(120000); f.event.tick(); f.event.restore(); await f.event.running; assert.equal(f.provider.requests.filter(r => r.method === 'PATCH').length, patches);
  assert.throws(() => f.event.activate({ publicUrl: 'https://event.example.com', endsAt: env.TELNYX_EVENT_END_AT }), /uncertain/);
  f.provider.connection = env.TELNYX_RESTORE_CONNECTION_ID; f.event.restore(); await f.event.running;
  assert.equal(f.event.status().phase, 'restored');
});
test('Event M2 managed calls require active event and matching game connection; expiry closes joining immediately', async t => {
  const f = fixture(t);
  f.webhook('call.initiated', { direction: 'incoming', from: '+12025550123' }); f.webhook('call.answered');
  assert.equal(f.store.data.game.players.length, 0); assert.equal(f.store.data.commands.filter(c => c.action === 'answer').length, 0);
  assert.equal(f.store.data.commands.filter(c => c.action === 'hangup' && c.status === 'queued').length, 1);
  await f.activate();
  f.webhook('call.initiated', { call_control_id: 'active-call', direction: 'incoming', from: '+12025550123' });
  f.webhook('call.answered', { call_control_id: 'active-call' });
  assert.equal(f.store.data.game.players.length, 1);
  const commands = f.store.data.commands.length;
  assert.deepEqual(f.webhook('call.initiated', { call_control_id: 'original-call', direction: 'incoming', connection_id: env.TELNYX_RESTORE_CONNECTION_ID }), { ignored: true });
  assert.equal(f.store.data.commands.length, commands); assert.equal(f.store.data.calls['original-call'], undefined);
  f.add(60001);
  f.webhook('call.initiated', { call_control_id: 'expired-call', direction: 'incoming', from: '+12025550124' }); f.webhook('call.answered', { call_control_id: 'expired-call' });
  assert.equal(f.store.data.game.players.length, 1);
});
test('Event M2 partial private settings fail closed when API key is missing', async t => {
  const f = fixture(t, { env: { TELNYX_API_KEY: '' } });
  assert.equal(f.event.status().managed, false); assert.equal(f.event.gated, true); assert.equal(f.event.allowsCalls(), false);
  f.webhook('call.initiated', { direction: 'incoming', from: '+12025550123' }); f.webhook('call.answered');
  assert.equal(f.store.data.game.players.length, 0); assert.equal(f.store.data.commands.filter(c => c.action === 'answer').length, 0);
});
test('Event M2 restoration disconnects owned calls, retains scores, and ignores another app calls', async t => {
  const f = fixture(t); await f.activate(); f.game.action('lobby');
  f.webhook('call.initiated', { direction: 'incoming', from: '+12025550123' }); f.webhook('call.answered');
  f.game.action('start'); f.webhook('call.dtmf.received', { digit: '1', client_state: roundState(f.store.data.game) }); f.game.action('reveal');
  const score = f.store.data.game.players[0].score;
  f.store.transact(d => { d.calls.unrelated = { state: 'answered', joined: false, connectionId: env.TELNYX_RESTORE_CONNECTION_ID }; });
  f.event.restore();
  assert.equal(f.store.data.game.players[0].connected, false); assert.equal(f.store.data.game.players[0].score, score);
  assert.equal(f.store.data.game.rounds.length, 1); assert.equal(f.store.data.calls.unrelated.state, 'answered');
  assert.ok(f.store.data.commands.some(c => c.callId === 'game-call' && c.action === 'hangup'));
  assert.ok(!f.store.data.commands.some(c => c.callId === 'unrelated'));
  await f.event.running;
});
test('Event M3 cutoff restores once and finish keeps the program active', async t => {
  const f = fixture(t); await f.activate(); f.game.action('lobby'); f.game.action('finish');
  assert.equal(f.event.status().phase, 'active');
  f.add(60001); f.event.tick(); f.event.tick(); await f.event.running;
  assert.equal(f.event.status().phase, 'restored');
  const patches = f.provider.requests.filter(r => r.method === 'PATCH').length;
  f.event.tick(); await f.event.running; assert.equal(f.provider.requests.filter(r => r.method === 'PATCH').length, patches);
});
test('Event M3 cutoff reconciles an uncertain activation without repeating its assignment write', async t => {
  const f = fixture(t); let numberReads = 0;
  f.provider.hook = request => {
    if (request.method === 'GET' && request.resource.startsWith('phone_numbers') && ++numberReads === 3) throw new Error('Confirmation unavailable');
  };
  await f.activate(); assert.equal(f.event.status().phase, 'attention'); assert.equal(f.provider.connection, env.TELNYX_GAME_CONNECTION_ID);
  f.provider.hook = null; f.add(60001); f.event.tick(); await f.event.running;
  assert.equal(f.event.status().phase, 'restored'); assert.equal(f.provider.connection, env.TELNYX_RESTORE_CONNECTION_ID);
  assert.equal(f.provider.requests.filter(r => r.method === 'PATCH' && r.body?.connection_id === env.TELNYX_GAME_CONNECTION_ID).length, 1);
});
test('Event M3 nonexpired restart verifies by reads and never automatically claims a number', async t => {
  const f = fixture(t); await f.activate(); const count = f.provider.requests.filter(r => r.method === 'PATCH').length;
  const recovered = new Store(f.dir), event = new Event(recovered, { env, now: f.now, fetchImpl: f.fetchImpl, timeoutMs: 30 });
  assert.equal(event.allowsCalls(), false); await event.ready;
  assert.equal(event.status().phase, 'active'); assert.equal(event.allowsCalls(), true);
  assert.equal(f.provider.requests.filter(r => r.method === 'PATCH').length, count);
  await event.close();
});
test('Event readiness: safe restoration still works when webhook key/phone settings are removed', async t => {
  const f = fixture(t); await f.activate();
  const recovered = new Store(f.dir);
  const event = new Event(recovered, { env: { ...env, TELNYX_PUBLIC_KEY: '', TELNYX_PHONE_NUMBER: '' }, now: f.now, fetchImpl: f.fetchImpl, timeoutMs: 30 });
  assert.equal(event.allowsCalls(), false); await event.ready;
  assert.equal(event.status().phase, 'restored'); assert.equal(f.provider.connection, env.TELNYX_RESTORE_CONNECTION_ID);
  await event.close();
});
test('Event readiness: blocked resume still honors the saved cutoff and safely restores its owned number', async t => {
  const f = fixture(t); await f.activate();
  const event = new Event(new Store(f.dir), { env: { ...env, TELNYX_PHONE_NUMBER: '+12025550999' }, now: f.now, fetchImpl: f.fetchImpl, timeoutMs: 30 });
  await event.ready; assert.equal(event.status().phase, 'attention'); assert.equal(event.allowsCalls(), false);
  f.add(60001); event.tick(); await event.running;
  assert.equal(event.status().phase, 'restored'); assert.equal(f.provider.connection, env.TELNYX_RESTORE_CONNECTION_ID);
  await event.close();
});
test('Event M3 expired/interrupted restart restores owned game assignment', async t => {
  for (const interrupted of [false, true]) {
    const f = fixture(t); await f.activate();
    if (interrupted) f.store.transact(d => { d.event.phase = 'activating'; d.event.intent = 'activate'; });
    else f.add(60001);
    const recovered = new Store(f.dir), event = new Event(recovered, { env, now: f.now, fetchImpl: f.fetchImpl, timeoutMs: 30 });
    await event.ready; assert.equal(event.status().phase, 'restored'); assert.equal(f.provider.connection, env.TELNYX_RESTORE_CONNECTION_ID);
    await event.close();
  }
});
test('Event M3 changed configuration cannot restore with different private IDs', async t => {
  const f = fixture(t); await f.activate();
  const before = f.provider.requests.length, recovered = new Store(f.dir);
  let disabled = false;
  const event = new Event(recovered, { env: { ...env, TELNYX_RESTORE_CONNECTION_ID: 'different-original' }, now: f.now, fetchImpl: f.fetchImpl, onDisable: () => { disabled = true; } });
  await event.ready; assert.equal(event.status().phase, 'attention'); assert.equal(f.provider.requests.length, before);
  await assert.rejects(event.close(), /attention/); assert.equal(f.provider.requests.length, before);
  assert.equal(disabled, false);
});
test('Event M3 explicit restore serializes behind activation and prevents a late active state', async t => {
  const f = fixture(t); let resolveRead;
  f.provider.hook = request => { if (request.method === 'GET' && !resolveRead) return new Promise(resolve => { resolveRead = resolve; }); };
  f.event.activate({ publicUrl: 'https://event.example.com', endsAt: env.TELNYX_EVENT_END_AT });
  await new Promise(resolve => setImmediate(resolve));
  f.event.restore(); assert.equal(f.event.allowsCalls(), false);
  resolveRead({ ok: true, json: async () => ({ data: { connection_id: env.TELNYX_RESTORE_CONNECTION_ID } }) });
  await f.event.running;
  assert.equal(f.event.status().phase, 'restored'); assert.equal(f.provider.requests.filter(r => r.method === 'PATCH').length, 0);
});
test('Event M3 provider timeout is bounded even if mocked transport ignores abort', async t => {
  const f = fixture(t); f.provider.hook = () => new Promise(() => {});
  f.event.activate({ publicUrl: 'https://event.example.com', endsAt: env.TELNYX_EVENT_END_AT });
  await f.event.running; assert.equal(f.event.status().phase, 'attention'); assert.equal(f.event.allowsCalls(), false);
  f.event.restore(); assert.equal(f.event.status().phase, 'restored');
});
test('Event M3 async persistence failure surfaces attention and keeps phone joining disabled', async t => {
  const f = fixture(t); let originalWrite;
  f.provider.hook = request => {
    if (request.method === 'PATCH' && request.resource.startsWith('phone_numbers')) {
      originalWrite = f.store.write; f.store.write = () => { throw new Error('disk full'); };
    }
  };
  f.event.activate({ publicUrl: 'https://event.example.com', endsAt: env.TELNYX_EVENT_END_AT });
  await assert.rejects(f.event.running, /disk full/);
  assert.equal(f.event.status().phase, 'attention'); assert.equal(f.event.allowsCalls(), false); assert.match(f.event.status().message, /could not be saved/);
  f.store.write = originalWrite;
});
test('Event M3 app close restores routing; attention close still releases data ownership', async t => {
  for (const conflict of [false, true]) {
    const f = fixture(t), appDir = path.join(f.dir, 'app');
    const app = createApp({ dataDir: appDir, env, now: f.now, fetchImpl: f.fetchImpl, timer: false, commandTimeoutMs: 30 });
    app.event.activate({ publicUrl: 'https://event.example.com', endsAt: env.TELNYX_EVENT_END_AT }); await app.event.running;
    if (conflict) f.provider.connection = 'third-party';
    if (conflict) await assert.rejects(app.close(), /attention/); else await app.close();
    assert.equal(app.event.status().phase, conflict ? 'attention' : 'restored');
    assert.equal(fs.existsSync(path.join(appDir, 'instance.lock')), false);
    assert.equal(f.provider.connection, conflict ? 'third-party' : env.TELNYX_RESTORE_CONNECTION_ID);
  }
});
test('Event M4 HTTP activation is asynchronous, host-only, and status polling stays responsive', async t => {
  const f = fixture(t), appDir = path.join(f.dir, 'http');
  const app = createApp({ dataDir: appDir, env, now: f.now, fetchImpl: f.fetchImpl, timer: false, commandTimeoutMs: 30 });
  t.after(() => app.close().catch(() => {}));
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  const port = app.server.address().port;
  const request = (route, data, headers = {}) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: route, method: data ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...headers } }, res => {
      const chunks = []; res.on('data', chunk => chunks.push(chunk)); res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(Buffer.concat(chunks)) }));
    }); req.on('error', reject); req.end(data ? JSON.stringify(data) : undefined);
  });
  assert.equal((await request('/api/event', { action: 'activate' }, { Host: 'external.example.com' })).status, 403);
  const result = await request('/api/event', { action: 'activate', publicUrl: 'https://event.example.com', endsAt: env.TELNYX_EVENT_END_AT });
  assert.equal(result.status, 202); assert.equal(result.body.event.phase, 'activating');
  const state = await request('/api/state'); assert.equal(state.status, 200); assert.equal(state.body.status.event.managed, true);
  await app.event.running; assert.equal(app.event.status().phase, 'active');
  assert.equal((await request('/api/event', { action: 'restore' })).status, 202); await app.event.running;
  assert.equal(app.event.status().phase, 'restored'); await app.close();
});
