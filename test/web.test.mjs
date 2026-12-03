import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { createApp } from '../server.mjs';
import { shareOrigin } from '../lib/web.mjs';

async function fixture(t, { configured = true, timer = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partyline-web-test-')), publicDir = path.join(dir, 'public'); fs.mkdirSync(publicDir);
  for (const [file, content] of Object.entries({ 'index.html': 'Private host', 'player.html': 'Public player', 'player.js': '/* player */', 'player.css': '/* player */', 'characters.js': '/* characters */', 'characters.css': '/* characters */' })) fs.writeFileSync(path.join(publicDir, file), content);
  let time = 1800000000000, app, port;
  const now = () => time;
  const start = async () => { app = createApp({ dataDir: dir, publicDir, env: {}, now, timer }); await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve)); port = app.server.address().port; };
  await start(); if (configured) app.web.setShare('https://quiz.example.com');
  t.after(async () => { try { await app.close(); } finally { fs.rmSync(dir, { recursive: true, force: true }); } });
  const request = (route, { method = 'GET', data, raw, token, local = false, headers = {} } = {}) => new Promise((resolve, reject) => {
    const payload = raw ?? (data === undefined ? undefined : JSON.stringify(data));
    const req = http.request({ host: '127.0.0.1', port, path: route, method, headers: {
      Host: local ? `127.0.0.1:${port}` : 'quiz.example.com',
      ...(method === 'POST' || method === 'PUT' ? { Origin: local ? `http://127.0.0.1:${port}` : 'https://quiz.example.com', 'Sec-Fetch-Site': 'same-origin' } : {}),
      ...(payload === undefined ? {} : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers
    } }, res => { const chunks = []; res.on('data', c => chunks.push(c)); res.on('end', () => { const bytes = Buffer.concat(chunks), text = bytes.toString('utf8'); let value; try { value = JSON.parse(text); } catch {} resolve({ status: res.statusCode, headers: res.headers, value, text, bytes }); }); });
    req.on('error', reject); req.end(payload);
  });
  const join = async (name = 'Example', extra = {}) => request('/api/web/join', { method: 'POST', data: { name, ...extra } });
  return { dir, get app() { return app; }, now, add: ms => { time += ms; }, request, join, async restart() { await app.close(); await start(); } };
}

test('Web join requires an open game, validates code/name, and never merges equal names', async t => {
  const f = await fixture(t);
  assert.equal((await f.join()).status, 409);
  f.app.game.action('lobby', '1234');
  assert.equal((await f.join('Example')).status, 403);
  assert.equal((await f.join('Example', { joinCode: '9999' })).status, 403);
  assert.equal((await f.join('x'.repeat(41), { joinCode: '1234' })).status, 400);
  const a = await f.join('Example', { joinCode: '1234' }), b = await f.join('Example', { joinCode: '1234' });
  assert.equal(a.status, 201); assert.equal(b.status, 201); assert.notEqual(a.value.playerId, b.value.playerId); assert.notEqual(a.value.token, b.value.token);
  assert.match(a.value.token, /^[A-Za-z0-9_-]{43}$/); assert.equal(f.app.store.data.game.players.length, 2);
});
test('Web tokens are hashed durably; public state hides quiz futures, other answers, IDs and provider metadata', async t => {
  const f = await fixture(t); f.app.game.action('lobby'); const a = (await f.join('Alice')).value, b = (await f.join('Bob')).value;
  f.app.game.action('start'); const g = f.app.store.data.game, q = g.quiz.questions[g.questionIndex];
  await f.request('/api/web/answer', { method: 'POST', token: b.token, data: { gameId: g.id, questionId: q.id, answer: 2, playerId: a.playerId } });
  const result = await f.request('/api/web/state', { token: a.token }); assert.equal(result.status, 200);
  assert.equal(result.value.self.id, a.playerId); assert.equal(result.value.self.answer, null); assert.equal(result.value.answeredCount, 1);
  assert.equal(result.value.correctIndex, undefined); assert.equal(result.value.answerCounts, undefined); assert.equal(result.value.question.correctIndex, undefined);
  assert.deepEqual(Object.keys(result.value.quiz).sort(), ['title', 'titleHe']);
  assert.deepEqual(Object.keys(result.value.leaderboard[0]).sort(), ['avatar', 'festivalBonus', 'name', 'reaction', 'score', 'streak']);
  for (const privateValue of [b.playerId, a.token, b.token, g.quiz.questions[1].text, 'phoneNumber', 'connectionId', 'submissions', 'webSessions']) assert.ok(!result.text.includes(privateValue));
  const exported = await f.request('/api/export', { local: true }), expectedHash = createHash('sha256').update(a.token).digest('hex');
  assert.ok(exported.value.webSessions[expectedHash]); assert.ok(!exported.text.includes(a.token)); assert.ok(!exported.text.includes(b.token));
});
test('Web answers use shared scoring, validate own token, stale question/game, deadline and first answer', async t => {
  const f = await fixture(t); f.app.game.action('lobby'); const a = (await f.join('Alice')).value, b = (await f.join('Bob')).value;
  f.app.game.action('start'); const g = f.app.store.data.game, first = g.quiz.questions[0];
  const answer = (token, data) => f.request('/api/web/answer', { method: 'POST', token, data: { gameId: g.id, questionId: first.id, answer: 0, ...data } });
  assert.equal((await answer('x'.repeat(43))).status, 401);
  assert.equal((await answer(a.token, { gameId: 'old-game' })).status, 409);
  assert.equal((await answer(a.token, { answer: 4 })).status, 400);
  f.add(4000); assert.equal((await answer(a.token, { playerId: b.playerId })).status, 200);
  assert.equal((await answer(a.token, { answer: 1 })).status, 409);
  assert.equal(f.app.store.data.game.submissions[b.playerId], undefined);
  f.app.game.action('reveal');
  const revealed = (await f.request('/api/web/state', { token: a.token })).value;
  assert.equal(revealed.self.score, 900); assert.equal(revealed.correctIndex, 0); assert.deepEqual(revealed.answerCounts, [1, 0, 0, 0]);
  f.app.game.action('leaderboard'); f.app.game.action('next');
  assert.equal((await answer(a.token)).status, 409);
  f.add(20000); const current = f.app.store.data.game.quiz.questions[1];
  assert.equal((await answer(b.token, { questionId: current.id, answer: 2 })).status, 409); assert.equal(f.app.store.data.game.phase, 'reveal');
});
test('Web resume and authenticated state reconnect only own player after restart without losing answer or score', async t => {
  const f = await fixture(t); f.app.game.action('lobby'); const a = (await f.join('Alice')).value, b = (await f.join('Bob')).value;
  f.app.game.action('start'); const g = f.app.store.data.game;
  await f.request('/api/web/answer', { method: 'POST', token: a.token, data: { gameId: g.id, questionId: g.quiz.questions[0].id, answer: 0 } });
  await f.restart();
  assert.ok(f.app.store.data.game.players.every(p => !p.connected));
  const state = await f.request('/api/web/state', { token: a.token });
  assert.equal(state.value.self.id, a.playerId); assert.equal(state.value.self.answer, 0); assert.equal(state.value.self.score, 1000);
  assert.equal(f.app.store.data.game.players.find(p => p.id === b.playerId).connected, false);
  const resume = await f.join('New name ignored', { resumeToken: a.token, playerId: b.playerId });
  assert.equal(resume.status, 201); assert.equal(resume.value.token, a.token); assert.equal(resume.value.playerId, a.playerId);
  assert.equal((await f.join('Impersonator', { resumeToken: 'x'.repeat(43) })).status, 401);
});
test('Web valid token works at finished standings; new game expires tokens and removes old web roster', async t => {
  const f = await fixture(t); f.app.game.action('lobby'); const a = (await f.join('Alice')).value; const demo = f.app.game.demoJoin('Local demo');
  f.app.game.action('finish'); assert.equal((await f.request('/api/web/state', { token: a.token })).status, 200);
  assert.equal((await f.join('Resume', { resumeToken: a.token })).status, 201); assert.equal((await f.join('New player')).status, 409);
  f.app.game.action('lobby');
  assert.equal((await f.request('/api/web/state', { token: a.token })).status, 401);
  assert.equal((await f.join('Resume', { resumeToken: a.token })).status, 401);
  assert.equal(f.app.store.data.game.players.length, 1); assert.equal(f.app.store.data.game.players[0].id, demo); assert.deepEqual(f.app.store.data.webSessions, {});
});
test('Web mutation Origin, configured Host, Sec-Fetch-Site and JSON/body limits are enforced', async t => {
  const f = await fixture(t); f.app.game.action('lobby');
  for (const headers of [{ Origin: 'https://other.example.com' }, { Origin: '' }, { 'Sec-Fetch-Site': 'cross-site' }, { Host: 'other.example.com' }]) assert.equal((await f.request('/api/web/join', { method: 'POST', data: { name: 'Example' }, headers })).status, 403);
  assert.equal((await f.request('/api/web/join', { method: 'POST', data: { name: 'Example' }, headers: { 'Content-Type': 'text/plain' } })).status, 415);
  assert.equal((await f.request('/api/web/join', { method: 'POST', raw: '{broken' })).status, 400);
  assert.equal((await f.request('/api/web/join', { method: 'POST', data: { name: 'x'.repeat(5000) } })).status, 413);
  assert.equal((await f.request('/api/web/state?token=secret')).status, 400);
});
test('Web player and image routes never expose host routes, uploads or authorized host actions', async t => {
  const f = await fixture(t); f.app.game.action('lobby'); const a = (await f.join()).value;
  assert.equal((await f.request('/join')).text, 'Public player'); assert.equal((await f.request('/join/')).status, 200);
  assert.equal((await f.request('/player.js')).status, 200); assert.equal((await f.request('/player.css')).status, 200);
  assert.equal((await f.request('/characters.js')).status, 200); assert.equal((await f.request('/characters.css')).status, 200);
  for (const route of ['/', '/board', '/api/state', '/api/export', '/api/share/qr', '/uploads/a.png', '/app.js']) assert.equal((await f.request(route, { token: a.token })).status, 403);
  for (const route of ['/api/player', '/api/demo/disconnect', '/api/game', '/api/share']) assert.equal((await f.request(route, { method: 'POST', token: a.token, data: { id: a.playerId, playerId: a.playerId, name: 'Changed', action: 'finish', publicUrl: 'https://evil.example.com' } })).status, 403);
  assert.equal(f.app.store.data.game.phase, 'lobby'); assert.equal(f.app.store.data.game.players[0].name, 'Example');
});
test('Web public image serves only matching current projected question asset', async t => {
  const f = await fixture(t), first = '00000000-0000-0000-0000-000000000001.png', future = '00000000-0000-0000-0000-000000000002.png';
  fs.writeFileSync(path.join(f.dir, 'uploads', first), Buffer.from('89504e470d0a1a0a', 'hex')); fs.writeFileSync(path.join(f.dir, 'uploads', future), 'Private future image');
  const quiz = structuredClone(f.app.store.data.quiz); quiz.questions[0].image = `/uploads/${first}`; quiz.questions[1].image = `/uploads/${future}`; f.app.game.saveQuiz(quiz);
  f.app.game.action('lobby'); const a = (await f.join()).value, g = f.app.store.data.game;
  const image = `/play-image/${first}?game=${g.id}&q=${g.quiz.questions[0].id}`;
  assert.equal((await f.request(image)).status, 404); f.app.game.action('start');
  const state = (await f.request('/api/web/state', { token: a.token })).value; assert.equal(state.question.image, image);
  const shown = await f.request(image); assert.equal(shown.status, 200); assert.equal(shown.headers['cache-control'], 'no-store'); assert.equal(shown.headers['referrer-policy'], 'no-referrer');
  for (const route of [`/play-image/${future}?game=${g.id}&q=${g.quiz.questions[1].id}`, `/play-image/${first}?game=wrong&q=${g.quiz.questions[0].id}`, '/play-image/..%2fstore.json?game=x&q=y']) assert.equal((await f.request(route)).status, 404);
  f.app.game.action('reveal'); assert.equal((await f.request(image)).status, 200);
  f.app.game.action('leaderboard'); f.app.game.action('next'); assert.equal((await f.request(image)).status, 404);
});
test('Web share origin and QR persist privately without activating phone routing', async t => {
  const f = await fixture(t, { configured: false });
  assert.deepEqual((await f.request('/api/state', { local: true })).value.share, { url: null, configured: false, qrUrl: null });
  assert.equal((await f.request('/api/share/qr', { local: true })).status, 409);
  assert.equal((await f.request('/join', { local: true })).status, 200); assert.equal((await f.request('/join')).status, 403);
  for (const publicUrl of ['http://quiz.example.com', 'https://quiz.example.com/path', 'https://user:secret@quiz.example.com', 'https://quiz.example.com?token=secret', 'https://quiz.example.com#fragment']) assert.equal((await f.request('/api/share', { method: 'POST', local: true, data: { publicUrl } })).status, 400);
  const saved = await f.request('/api/share', { method: 'POST', local: true, data: { publicUrl: ' https://quiz.example.com/ ' } });
  assert.deepEqual(saved.value.share, { url: 'https://quiz.example.com/join', configured: true, qrUrl: '/api/share/qr' });
  assert.equal(f.app.store.data.event, undefined);
  const qr = await f.request('/api/share/qr', { local: true }); assert.equal(qr.status, 200); assert.match(qr.headers['content-type'], /image\/svg\+xml/); assert.match(qr.text, /<svg/);
  assert.ok(!qr.text.includes('localhost')); assert.ok(!qr.text.includes('Bearer'));
  await f.restart(); assert.equal(f.app.web.share().url, 'https://quiz.example.com/join');
});
test('Web share rejects loopback/unspecified origins and numeric aliases without excluding owner LAN domains', async t => {
  const rejected = ['localhost', 'LOCALHOST.', 'quiz.localhost', '127.0.0.1', '127.99.12.3', '127.1', '2130706433', '0x7f000001', '0177.0.0.1', '0.0.0.0', '0', '[::1]', '[::]', '[0:0:0:0:0:0:0:1]', '[::ffff:127.0.0.1]', '[::ffff:0.0.0.0]', '[::127.0.0.1]'];
  for (const host of rejected) assert.throws(() => shareOrigin(`https://${host}`), /public HTTPS tunnel/);
  for (const origin of ['https://quiz.example.com', 'https://127.quiz.example.com', 'https://quiz.lan:8443', 'https://192.168.1.20']) assert.equal(shareOrigin(origin), origin);
  const f = await fixture(t, { configured: false });
  assert.equal((await f.request('/api/share', { local: true, method: 'POST', data: { publicUrl: 'https://127.1' } })).status, 400);
  assert.equal(f.app.web.share().configured, false);
});
test('Web cap/rate limits bound participant creation and polling', async t => {
  const f = await fixture(t); f.app.game.action('lobby'); f.app.web.maxPlayers = 2;
  const a = (await f.join('Alice')).value; await f.join('Bob'); assert.equal((await f.join('Third')).status, 429);
  f.app.web.rates.set(`state:${createHash('sha256').update(a.token).digest('hex')}`, { start: f.now(), count: 300 });
  assert.equal((await f.request('/api/web/state', { token: a.token })).status, 429); f.add(60001);
  assert.equal((await f.request('/api/web/state', { token: a.token })).status, 200);
  f.app.web.rates.set('joins', { start: f.now(), count: 300 }); assert.equal((await f.join('Third')).status, 429);
});
