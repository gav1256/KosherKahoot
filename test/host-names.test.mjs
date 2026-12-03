import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { generateKeyPairSync, sign } from 'node:crypto';
import { createApp } from '../server.mjs';

const keys = generateKeyPairSync('ed25519'), publicKey = keys.publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64');
const phone = '+12025550199';
// Exercise the actual HTTP handler without opening a listener/socket.
function dispatch(app, url, { method = 'GET', data, raw, token, host = '127.0.0.1:3000', headers = {}, remoteAddress = '127.0.0.1' } = {}) {
  const payload = raw ?? (data === undefined ? null : Buffer.from(JSON.stringify(data)));
  const req = Readable.from(payload ? [payload] : []);
  Object.assign(req, { url, method, headers: { host, ...(payload ? { 'content-type': 'application/json', 'content-length': String(payload.length) } : {}), ...(method === 'POST' ? { origin: `http://${host}` } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers }, socket: { remoteAddress } });
  return new Promise(resolve => {
    const response = { headersSent: false, headers: {}, setHeader(key, value) { this.headers[key.toLowerCase()] = value; }, writeHead(status, values) { this.status = status; Object.assign(this.headers, values); this.headersSent = true; }, end(value = '') { const text = value.toString(); let body; try { body = JSON.parse(text); } catch {} resolve({ status: this.status, body, text, headers: this.headers }); } };
    app.server.emit('request', req, response);
  });
}
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partyline-host-name-test-')), now = () => 1800000000000, requests = [];
  const start = () => createApp({ dataDir: dir, env: { TELNYX_PUBLIC_KEY: publicKey, TELNYX_API_KEY: 'mock-api-key' }, now, timer: false, fetchImpl: async (url, request) => { requests.push({ url, body: JSON.parse(request.body) }); return { ok: true }; } });
  let app = start(), index = 0;
  t.after(async () => { try { await app.close(); } finally { fs.rmSync(dir, { recursive: true, force: true }); } });
  const signed = (type, payload = {}) => {
    const raw = Buffer.from(JSON.stringify({ data: { id: `host-name-event-${++index}`, event_type: type, occurred_at: new Date(now()).toISOString(), payload: { call_control_id: 'call-one', ...payload } } })), timestamp = String(Math.floor(now() / 1000));
    return { raw, headers: { 'telnyx-timestamp': timestamp, 'telnyx-signature-ed25519': sign(null, Buffer.concat([Buffer.from(`${timestamp}|`), raw]), keys.privateKey).toString('base64') } };
  };
  const event = (type, payload) => dispatch(app, '/api/telnyx', { method: 'POST', ...signed(type, payload) });
  const connect = async (callId = 'call-one', from = phone) => { assert.equal((await event('call.initiated', { call_control_id: callId, direction: 'incoming', from })).status, 200); assert.equal((await event('call.answered', { call_control_id: callId })).status, 200); };
  return { dir, requests, get app() { return app; }, signed, event, connect, request: (url, options) => dispatch(app, url, options), async restart() { await app.close(); app = start(); } };
}
test('Host names: accepted signed caller number appears only in local explicit host view', async t => {
  const f = fixture(t); f.app.game.action('lobby'); await f.connect('call-one', '+1 (202) 555-0199');
  const host = await f.request('/api/state?view=host'); assert.equal(host.status, 200); assert.equal(host.body.game.players[0].hostName, phone); assert.match(host.body.game.players[0].name, /0199/);
  const standard = await f.request('/api/state'), exported = await f.request('/api/export');
  assert.equal(standard.body.game.players[0].hostName, undefined); assert.ok(!standard.text.includes(phone)); assert.ok(!exported.text.includes(phone)); assert.ok(!exported.text.includes(phone.slice(1)));
  f.app.web.setShare('https://quiz.example.com'); const visitor = f.app.web.join({ name: 'Guest' });
  const guest = await f.request('/api/web/state', { token: visitor.token, host: 'quiz.example.com' }); assert.equal(guest.status, 200); assert.ok(!guest.text.includes(phone)); assert.ok(!guest.text.includes('hostName'));
  assert.equal((await f.request('/api/state?view=host', { host: 'quiz.example.com' })).status, 403);
  assert.equal((await f.request('/api/state?view=host', { remoteAddress: '192.0.2.1' })).status, 403);
  await f.app.telnyx.drain(); assert.ok(!JSON.stringify(f.requests).includes(phone)); assert.ok(!fs.readFileSync(path.join(f.dir, 'store.json'), 'utf8').includes(phone.slice(1)));
});
test('Host names: optional code must succeed before host label is published', async t => {
  const f = fixture(t); f.app.game.action('lobby', '12'); await f.connect();
  assert.equal(f.app.telnyx.playerNumbers.size, 0); assert.equal((await f.request('/api/state?view=host')).body.game.players.length, 0);
  let client_state = f.app.store.data.calls['call-one'].codeState;
  for (const digit of '9#') await f.event('call.dtmf.received', { digit, client_state });
  assert.equal(f.app.telnyx.playerNumbers.size, 0); client_state = f.app.store.data.calls['call-one'].codeState;
  for (const digit of '12#') await f.event('call.dtmf.received', { digit, client_state });
  assert.equal((await f.request('/api/state?view=host')).body.game.players[0].hostName, phone);
});
test('Host names: custom rename persists and wins over redial and process restart', async t => {
  const f = fixture(t); f.app.game.action('lobby'); await f.connect(); const id = f.app.store.data.game.players[0].id;
  assert.equal((await f.request('/api/player', { method: 'POST', data: { id, name: 'Alex' } })).status, 200);
  await f.event('call.hangup'); await f.connect('redial', '1 (202) 555-0199');
  let host = (await f.request('/api/state?view=host')).body.game.players[0]; assert.equal(host.id, id); assert.equal(host.name, 'Alex'); assert.equal(host.hostName, undefined);
  await f.restart(); await f.connect('restart-redial'); host = (await f.request('/api/state?view=host')).body.game.players[0];
  assert.equal(host.id, id); assert.equal(host.name, 'Alex'); assert.equal(host.hostName, undefined); assert.equal(f.app.store.data.game.players[0].nameCustomized, true);
});
test('Host names: same-default explicit rename is still treated as custom', async t => {
  const f = fixture(t); f.app.game.action('lobby'); await f.connect(); const player = f.app.store.data.game.players[0];
  f.app.game.rename(player.id, player.name); assert.equal((await f.request('/api/state?view=host')).body.game.players[0].hostName, undefined);
  await f.event('call.hangup'); await f.connect('redial'); assert.equal((await f.request('/api/state?view=host')).body.game.players[0].hostName, undefined);
});
test('Host names: restart clears transient labels; redial restores default while preserving plus/local form', async t => {
  const f = fixture(t); f.app.game.action('lobby'); await f.connect(); const id = f.app.store.data.game.players[0].id;
  const oldBridge = f.app.telnyx; await f.restart(); assert.equal(oldBridge.playerNumbers.size, 0); assert.equal(oldBridge.callNumbers.size, 0);
  assert.equal((await f.request('/api/state?view=host')).body.game.players[0].hostName, undefined);
  await f.connect('redial', '1 (202) 555-0199'); let player = (await f.request('/api/state?view=host')).body.game.players[0]; assert.equal(player.id, id); assert.equal(player.hostName, phone.slice(1));
  await f.event('call.hangup', { call_control_id: 'redial' }); await f.connect('with-plus', '+1 (202) 555-0199'); player = (await f.request('/api/state?view=host')).body.game.players[0]; assert.equal(player.id, id); assert.equal(player.hostName, phone);
});
test('Host names: unsigned/outbound/anonymous calls cannot publish a full caller label', async t => {
  const f = fixture(t); f.app.game.action('lobby'); const signed = f.signed('call.initiated', { direction: 'incoming', from: phone }); signed.headers['telnyx-signature-ed25519'] = 'A'.repeat(86) + '==';
  assert.equal((await f.request('/api/telnyx', { method: 'POST', ...signed })).status, 401); assert.equal(f.app.telnyx.callNumbers.size, 0);
  await f.event('call.initiated', { call_control_id: 'outbound', direction: 'outgoing', from: phone }); assert.equal(f.app.telnyx.callNumbers.size, 0);
  await f.connect('anonymous', 'anonymous'); assert.equal((await f.request('/api/state?view=host')).body.game.players[0].hostName, undefined); assert.equal(f.app.telnyx.playerNumbers.size, 0);
});
test('Host names: failed durable join never publishes memory label before successful commit', async t => {
  const f = fixture(t); f.app.game.action('lobby'); await f.event('call.initiated', { direction: 'incoming', from: phone }); await f.app.telnyx.drain();
  const answered = f.signed('call.answered'), write = f.app.store.write.bind(f.app.store); f.app.store.write = () => { throw new Error('Simulated full disk'); };
  assert.equal((await f.request('/api/telnyx', { method: 'POST', ...answered })).status, 500); assert.equal(f.app.telnyx.playerNumbers.size, 0); assert.equal(f.app.store.data.game.players.length, 0);
  f.app.store.write = write; assert.equal((await f.request('/api/telnyx', { method: 'POST', ...answered })).status, 200); assert.equal((await f.request('/api/state?view=host')).body.game.players[0].hostName, phone);
});
test('Host names: current-roster pruning removes departed entries and closed bridge clears all maps', async t => {
  const f = fixture(t); f.app.game.action('lobby'); await f.connect(); assert.equal(f.app.telnyx.playerNumbers.size, 1);
  await f.event('call.hangup'); assert.equal(f.app.telnyx.callNumbers.size, 0); f.app.game.action('finish'); f.app.game.action('lobby'); f.app.telnyx.announce(); assert.equal(f.app.telnyx.playerNumbers.size, 0);
  await f.connect('new-caller'); const bridge = f.app.telnyx; assert.equal(bridge.playerNumbers.size, 1); await f.app.close(); assert.equal(bridge.playerNumbers.size, 0); assert.equal(bridge.callNumbers.size, 0);
});
