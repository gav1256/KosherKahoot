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
  const { server, url } = await start({ port: 0, dataDir });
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

    const backup = await (await fetch(url + '/api/admin/backup', { headers: H })).json();
    assert.equal(backup.format, 'partyquiz-site-backup');
    assert.ok(backup.rooms.hosttest);
    const file = path.join(dataDir, 'backup.json');
    fs.writeFileSync(file, JSON.stringify(backup));
    const fresh = fs.mkdtempSync(path.join(os.tmpdir(), 'kk-restore-'));
    const out = execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', 'host/restore.mjs', file], { env: { ...process.env, DATA_DIR: fresh }, encoding: 'utf8' });
    assert.match(out, /Restored \d+ game/);
    assert.ok(fs.readdirSync(path.join(fresh, 'GameRoom')).includes('hosttest.sqlite'));
  } finally { server.close(); }
});
