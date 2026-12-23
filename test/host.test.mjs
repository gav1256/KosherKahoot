// The VPS server (host/server.mjs) runs the Cloudflare code on Node: pages, games,
// websockets, alarms, and a backup that restores into a fresh data folder.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import WebSocket from 'ws';

process.env.MAINT_KEY = 'test-maint-key';
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kk-host-'));
const { start } = await import('../host/server.mjs');

test('online version runs on Node', async () => {
  const { server, env, url } = await start({ port: 0, dataDir });
  const H = { 'x-maint-key': 'test-maint-key', 'content-type': 'application/json' };
  const post = (p, body, method = 'POST') => fetch(url + p, { method, headers: H, body: JSON.stringify(body) });
  try {
    const home = await fetch(url + '/');
    assert.equal(home.status, 200);
    assert.match(home.headers.get('content-type'), /text\/html/);
    assert.equal((await fetch(url + '/site.css')).status, 200);
    assert.equal((await fetch(url + '/../package.json')).status, 404);

    assert.equal((await post('/api/admin/games', { slug: 'hosttest', title: 'Host test' })).status, 201);
    const quiz = { title: 'T', questions: [{ text: 'Q', textHe: 'ש', answers: ['a', 'b'], answersHe: ['א', 'ב'], correctIndex: 0, seconds: 5 }] };
    assert.equal((await post('/g/hosttest/api/quiz', quiz, 'PUT')).status, 200);

    const ws = new WebSocket(`${url.replace('http', 'ws')}/g/hosttest/api/ws?view=host`, { headers: { 'x-maint-key': 'test-maint-key' } });
    const phases = [];
    ws.on('message', m => phases.push(JSON.parse(m).body?.game?.phase));
    await new Promise((resolve, reject) => { ws.on('open', resolve); ws.on('error', reject); });
    assert.equal((await post('/g/hosttest/api/game', { action: 'lobby' })).status, 200);
    const join = await fetch(url + '/g/hosttest/api/web/join', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'P' }) });
    assert.equal(join.status, 201);
    assert.equal((await post('/g/hosttest/api/game', { action: 'start' })).status, 200);
    await new Promise(r => setTimeout(r, 6000)); // the 5-second question ends by alarm
    ws.close();
    assert.ok(phases.includes('question'), phases.join());
    assert.equal(phases.at(-1), 'reveal', phases.join());

    // A second game with enough rounds to need more than one backup part.
    assert.equal((await post('/g/hosttest/api/game', { action: 'finish' })).status, 200);
    assert.equal((await post('/g/hosttest/api/quiz', { title: 'Long', questions: Array.from({ length: 45 }, (_, i) => ({ ...quiz.questions[0], text: `Q${i}` })) }, 'PUT')).status, 200);
    for (const action of ['lobby', 'start', ...Array.from({ length: 44 }, () => ['reveal', 'leaderboard', 'next']).flat(), 'finish']) assert.equal((await post('/g/hosttest/api/game', { action })).status, 200, action);
    const results = async base => (await (await fetch(base + '/g/hosttest/api/export', { headers: H })).json());
    const before = await results(url);
    assert.deepEqual(before.history.map(h => h.rounds.length), [1, 45]);
    assert.equal(before.webSessions, undefined);
    const shown = await (await fetch(url + '/g/hosttest/api/state?view=host', { headers: H })).json();
    assert.deepEqual(shown.history.map(h => [h.questionCount, h.rounds]), [[1, undefined], [45, undefined]]);

    const text = await (await fetch(url + '/api/admin/backup', { headers: H })).text();
    const records = text.trim().split('\n').map(line => JSON.parse(line));
    assert.equal(records[0].format, 'partyquiz-site-backup');
    assert.equal(records[0].version, 3);
    assert.ok(records.some(r => r.type === 'room' && r.slug === 'hosttest'));
    assert.ok(records.some(r => r.type === 'room-more' && r.slug === 'hosttest'));
    assert.equal(records.at(-1).type, 'end');
    const file = path.join(dataDir, 'backup.jsonl');
    const restore = (f, dir) => execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', 'host/restore.mjs', f], { env: { ...process.env, DATA_DIR: dir }, encoding: 'utf8', stdio: 'pipe' });
    // A download that was cut short (no end line) is refused and changes nothing.
    const cut = path.join(dataDir, 'cut.jsonl');
    fs.writeFileSync(cut, text.trim().split('\n').slice(0, -1).join('\n') + '\n');
    const untouched = fs.mkdtempSync(path.join(os.tmpdir(), 'kk-restore-'));
    assert.throws(() => restore(cut, untouched), /cut short/);
    assert.ok(!fs.existsSync(path.join(untouched, 'GameRoom')));
    fs.writeFileSync(file, text);
    const fresh = fs.mkdtempSync(path.join(os.tmpdir(), 'kk-restore-'));
    const out = restore(file, fresh);
    assert.match(out, /Restored \d+ game/);
    assert.ok(fs.readdirSync(path.join(fresh, 'GameRoom')).includes('hosttest.sqlite'));
    const again = await start({ port: 0, dataDir: fresh });
    try { assert.deepEqual(await results(again.url), before); } finally { again.server.close(); }

    // 200 people can join by phone; someone already in may call again.
    assert.equal((await post('/g/hosttest/api/game', { action: 'lobby' })).status, 200);
    const room = env.ROOM.get(env.ROOM.idFromName('hosttest'));
    const call = async (n, callId = `call${n}`) => (await room.fetch('https://room/internal/phone-adopt', { method: 'POST', body: JSON.stringify({ callId, from: `+97250${1000000 + n}` }) })).status;
    for (let n = 0; n < 200; n++) assert.equal(await call(n), 200);
    assert.equal(await call(200), 409); assert.equal(await call(5, 'again'), 200);
  } finally { server.close(); }
});
