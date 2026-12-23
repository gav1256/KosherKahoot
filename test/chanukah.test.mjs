import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import http from 'node:http';
import { Store, sampleQuiz } from '../lib/store.mjs';
import { Game } from '../lib/game.mjs';
import { WebPlayers } from '../lib/web.mjs';
import { createApp } from '../server.mjs';

function fixture(t, count = 18) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partyline-festival-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let time = 1800000000000; const now = () => time;
  const store = new Store(dir), game = new Game(store, { now }), web = new WebPlayers(store, game, { now });
  const sample = sampleQuiz(); sample.questions = Array.from({ length: count }, (_, index) => ({ ...sample.questions[0], id: `festival-${index}` })); game.saveQuiz(sample); game.action('lobby');
  const player = web.join({ name: 'Example' });
  const open = index => { if (index === 0) game.action('start'); else { game.action('leaderboard'); game.action('next'); } };
  return { dir, store, game, web, player, now, add: ms => { time += ms; }, open };
}
test('Chanukah M3 exact7->8 adds800 while capped streak/speed math remains unchanged', t => {
  const f = fixture(t); f.store.transact(d => { d.game.players[0].streak = 7; }); f.open(0); f.add(10000); f.game.answer(f.player.playerId, 0); f.game.action('reveal');
  const result = f.store.data.game.rounds[0].results[0]; assert.equal(result.festivalBonus, 800); assert.equal(result.points, 750 + 500 + 800); assert.equal(result.score, 2050); assert.equal(f.store.data.game.players[0].streak, 8);
  assert.throws(() => f.game.action('reveal'), /no open question/); assert.equal(f.store.data.game.players[0].score, 2050);
});
test('Chanukah M3 uninterrupted streak9 and16 never repeat the eighth-answer reward', t => {
  const f = fixture(t);
  for (let index = 0; index < 16; index++) { f.open(index); f.game.answer(f.player.playerId, 0); f.game.action('reveal'); }
  const results = f.store.data.game.rounds.map(r => r.results[0]);
  assert.equal(results.filter(r => r.festivalBonus === 800).length, 1); assert.equal(results[7].festivalBonus, 800); assert.equal(results[8].festivalBonus, 0); assert.equal(results[15].festivalBonus, 0);
  assert.equal(f.store.data.game.players[0].score, 23300); assert.equal(f.store.data.game.players[0].streak, 16);
});
test('Chanukah M3 wrong or missing resets streak and a fresh8-run can earn another800', t => {
  for (const missing of [false, true]) {
    const f = fixture(t);
    for (let index = 0; index < 17; index++) {
      f.open(index); if (index !== 8 || !missing) f.game.answer(f.player.playerId, index === 8 ? 1 : 0); f.game.action('reveal');
      if (index === 8) { assert.equal(f.store.data.game.players[0].streak, 0); assert.equal(f.store.data.game.rounds[8].results[0].festivalBonus, 0); }
    }
    assert.equal(f.store.data.game.rounds.filter(r => r.results[0].festivalBonus === 800).length, 2); assert.equal(f.store.data.game.rounds[16].results[0].festivalBonus, 800); assert.equal(f.store.data.game.players[0].score, 22600);
  }
});
test('Chanukah M3 metadata hides current bonus until reveal and clears it for the next question', t => {
  const f = fixture(t), other = f.web.join({ name: 'Other' }); f.store.transact(d => { d.game.players[0].streak = 7; }); f.open(0); f.game.answer(f.player.playerId, 0);
  const hostBefore = f.game.state({}, {}).game.players, publicBefore = f.web.state(other.token);
  assert.ok(hostBefore.every(p => p.festivalBonus === 0)); assert.ok(publicBefore.leaderboard.every(p => p.festivalBonus === 0)); assert.equal(publicBefore.self.festivalBonus, 0); assert.equal(publicBefore.correctIndex, undefined);
  f.game.action('reveal'); const host = f.game.state({}, {}).game.players, publicState = f.web.state(f.player.token);
  assert.equal(host.find(p => p.id === f.player.playerId).festivalBonus, 800); assert.equal(publicState.self.festivalBonus, 800); assert.equal(publicState.leaderboard.find(p => p.name === 'Example').festivalBonus, 800); assert.ok(!JSON.stringify(publicState).includes(other.playerId));
  f.game.action('leaderboard'); assert.equal(f.web.state(f.player.token).self.festivalBonus, 800); f.game.action('next'); assert.equal(f.web.state(f.player.token).self.festivalBonus, 0); assert.ok(f.game.state({}, {}).game.players.every(p => p.festivalBonus === 0));
});
test('Chanukah M3 interrupted reveal awards once, persists/export serializes, and survives reload', t => {
  const f = fixture(t); f.store.transact(d => { d.game.players[0].streak = 7; }); f.open(0); f.game.answer(f.player.playerId, 0);
  const loaded = new Store(f.dir); new Game(loaded, { now: f.now }); assert.equal(loaded.data.game.players[0].score, 2300); assert.equal(loaded.data.game.rounds[0].results[0].festivalBonus, 800);
  const exported = JSON.parse(JSON.stringify(loaded.data)); assert.equal(exported.game.rounds[0].results[0].festivalBonus, 800);
  const reloaded = new Store(f.dir), game = new Game(reloaded, { now: f.now }); assert.equal(reloaded.data.game.players[0].score, 2300); assert.equal(game.state({}, {}).game.players[0].festivalBonus, 800); assert.equal(reloaded.data.game.rounds.length, 1);
});
test('Chanukah M3 old revealed results without bonus remain valid and are never rescored', t => {
  const f = fixture(t); f.store.transact(d => { d.game.players[0].streak = 7; }); f.open(0); f.game.answer(f.player.playerId, 0); f.game.action('reveal');
  const old = structuredClone(f.store.data); old.game.players[0].score -= 800; old.game.rounds[0].results[0].points -= 800; old.game.rounds[0].results[0].score -= 800; delete old.game.rounds[0].results[0].festivalBonus;
  fs.writeFileSync(f.store.file, JSON.stringify(old)); const loaded = new Store(f.dir), game = new Game(loaded, { now: f.now });
  assert.equal(loaded.data.game.players[0].score, 1500); assert.equal(loaded.data.game.players[0].streak, 8); assert.equal(game.state({}, {}).game.players[0].festivalBonus, 0); assert.equal(loaded.data.game.rounds[0].results[0].festivalBonus, undefined);
});
test('Chanukah M4 private export carries the durable800 reward and rejects malformed stored bonus', async t => {
  const f = fixture(t); f.store.transact(d => { d.game.players[0].streak = 7; }); f.open(0); f.game.answer(f.player.playerId, 0); f.game.action('reveal');
  const app = createApp({ dataDir: f.dir, env: {}, timer: false, now: f.now });
  try {
    await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
    const exported = await new Promise((resolve, reject) => {
      http.get(`http://127.0.0.1:${app.server.address().port}/api/export`, response => { const chunks = []; response.on('data', chunk => chunks.push(chunk)); response.on('end', () => resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))); }).on('error', reject);
    });
    assert.equal(exported.game.rounds[0].results[0].festivalBonus, 800); assert.equal(exported.game.players[0].score, 2300);
  } finally { await app.close(); }
  const corrupt = JSON.parse(fs.readFileSync(f.store.file, 'utf8')); corrupt.game.rounds[0].results[0].festivalBonus = 900;
  const bytes = JSON.stringify(corrupt); fs.writeFileSync(f.store.file, bytes); assert.throws(() => new Store(f.dir), /corrupt/); assert.equal(fs.readFileSync(f.store.file, 'utf8'), bytes);
});

const context = vm.createContext({}); vm.runInContext(fs.readFileSync(new URL('../public/characters.js', import.meta.url), 'utf8'), context);
const art = context.PartyCharacters;
function balanced(markup) {
  const stack = [];
  for (const match of markup.matchAll(/<\/?([A-Za-z][\w:-]*)\b[^>]*>/g)) {
    if (match[0].startsWith('</')) assert.equal(stack.pop(), match[1]); else if (!match[0].endsWith('/>')) stack.push(match[1]);
  }
  assert.equal(stack.length, 0);
}
test('Chanukah M1 all24 bounded cute animal costumes keep species and have visually distinct original artwork', () => {
  const rendered = new Set();
  for (let id = 0; id < 50; id++) {
    const en = art.describe(id, 'en'), he = art.describe(id, 'he'), svg = art.html(id, 'idle', 0);
    assert.equal(en.id, id); assert.equal(en.code, id + 1); assert.equal(en.costume, id < 25 ? 'greek' : 'chashmonai'); assert.match(en.costumeLabel, id < 25 ? /Greek/ : /Chashmonaim/); assert.match(he.costumeLabel, /[א-ת]/);
    assert.ok(en.species);
    assert.match(svg, /data-animal="[a-z]+"/); assert.match(svg, id < 25 ? /costume-helmet/ : /costume-headband/); assert.match(svg, /costume-shield/); assert.match(svg, /costume-tunic/);
    assert.doesNotMatch(svg, /human|teeth|finger|sword|weapon|foreignObject|<script|href=|onload=/i); balanced(svg);
    rendered.add(svg.replace(/\s(?:class|id|data-[\w-]+)="[^"]*"/g, ''));
  }
  assert.equal(rendered.size, 50);
  assert.equal(new Set(Array.from({ length: 50 }, (_, id) => art.describe(id, 'en').species)).size, 50);
  assert.equal(new Set(Array.from({ length: 50 }, (_, id) => art.describe(id, 'he').species)).size, 50);
});
test('Chanukah M2 menorah has exactly8 bounded streak slots plus center shamash with correct lit counts', () => {
  for (const streak of [0, 1, 2, 7, 8, 9, 16, -2, 3.8, NaN, Infinity, '8', '<script>']) {
    const svg = art.menorah(streak), count = typeof streak === 'number' && Number.isFinite(streak) ? Math.min(8, Math.max(0, Math.trunc(streak))) : 0;
    assert.equal([...svg.matchAll(/class="menorah-candle(?: is-lit)?"/g)].length, 8); assert.equal([...svg.matchAll(/class="menorah-shamash(?: is-lit)?"/g)].length, 1);
    assert.equal([...svg.matchAll(/class="menorah-candle is-lit"/g)].length, count); assert.equal(svg.includes('class="menorah-shamash is-lit"'), count > 0); assert.equal(svg.includes('has-festival-streak'), count === 8);
    assert.equal([...svg.matchAll(/class="menorah-flame"/g)].length, 9); assert.match(svg, /viewBox="0 0 180 104"/); assert.match(svg, /aria-hidden="true"/); assert.doesNotMatch(svg, /NaN|Infinity|script|undefined/); balanced(svg);
  }
});
test('Chanukah M1/M2 renderer preserves reaction hooks across every costume/streak combination and rejects injection', () => {
  for (let id = 0; id < 50; id++) for (const reaction of ['idle', 'fast', 'happy', 'sad', 'wrong']) for (const streak of [0, 1, 8, 16]) {
    const svg = art.html(id, reaction, streak); assert.match(svg, new RegExp(`reaction-${reaction}`)); assert.equal(svg.includes(' has-streak'), streak > 0); assert.equal(svg.includes(' has-festival-streak'), streak >= 8); assert.equal(svg.includes('character-menorah'), streak > 0); assert.doesNotMatch(svg, /character-flame/); balanced(svg);
  }
  for (const id of [-1, 1000, 1.5, null, '1', '<script>']) { const svg = art.html(id, 'happy', 8); assert.match(svg, /character-pending/); assert.doesNotMatch(svg, /has-festival-streak|<script/); }
  assert.doesNotMatch(art.html(0, '\"><script>alert(1)</script>', '<script>'), /<script|alert\(/);
});
