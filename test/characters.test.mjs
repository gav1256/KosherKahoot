import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Store } from '../lib/store.mjs';
import { Game, playerCharacter } from '../lib/game.mjs';
import { ANIMAL_COUNT } from '../lib/animals.mjs';
import { WebPlayers } from '../lib/web.mjs';

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partyline-characters-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let time = 1800000000000; const now = () => time;
  const store = new Store(dir), game = new Game(store, { now });
  return { dir, store, game, now, add: ms => { time += ms; }, players: () => game.state({}, {}).game.players };
}
test('Characters M1 metadata uses selected durable avatar rather than nickname or UUID hash', () => {
  assert.equal(ANIMAL_COUNT, 24);
  assert.equal(playerCharacter({ id: 'same-id', name: 'Same', avatar: null }, null).avatar, null);
  assert.equal(playerCharacter({ id: 'same-id', name: 'Same', avatar: 23 }, null).avatar, 23);
});
test('Characters M1 selected avatar survives restart and rename while reaction remains derived', t => {
  const f = fixture(t); f.game.action('lobby'); const id = f.game.demoJoin('Same nickname');
  f.game.chooseAnimal(id, 17, f.store.data.game.id);
  const initial = f.players()[0]; f.game.rename(id, 'Renamed');
  const loaded = new Store(f.dir), recovered = new Game(loaded, { now: f.now });
  assert.equal(recovered.state({}, {}).game.players[0].avatar, initial.avatar);
  assert.equal(recovered.state({}, {}).game.players[0].reaction, 'idle');
  assert.equal(loaded.data.game.players[0].avatar, 17); assert.ok(!fs.readFileSync(loaded.file, 'utf8').includes('"reaction"'));
});
test('Characters M2 reactions stay hidden until reveal and respect the first-quarter boundary', t => {
  const f = fixture(t); f.game.action('lobby'); const fast = f.game.demoJoin('Fast'), happy = f.game.demoJoin('Happy');
  f.game.action('start'); f.add(5000); f.game.answer(fast, 0); f.add(1); f.game.answer(happy, 0);
  assert.ok(f.players().every(p => p.reaction === 'idle'));
  f.game.action('reveal'); const players = f.players();
  assert.equal(players.find(p => p.id === fast).reaction, 'fast'); assert.equal(players.find(p => p.id === happy).reaction, 'happy');
  assert.equal(players.find(p => p.id === fast).score, 875); assert.equal(players.find(p => p.id === happy).score, 875);
  const saved = structuredClone(f.store.data);
  for (const p of f.store.data.game.players) playerCharacter(p, f.store.data.game);
  assert.deepEqual(f.store.data, saved);
  f.game.action('leaderboard'); assert.equal(f.players().find(p => p.id === fast).reaction, 'fast');
  f.game.action('next'); assert.ok(f.players().every(p => p.reaction === 'idle'));
});
test('Characters M2 wrong and missing answers become sad only when breaking a prior correct streak', t => {
  const f = fixture(t); f.game.action('lobby'); const wrong = f.game.demoJoin('Wrong'), missing = f.game.demoJoin('Missing'), idle = f.game.demoJoin('Idle');
  f.game.action('start'); f.game.answer(wrong, 0); f.game.answer(missing, 0); f.game.answer(idle, 1);
  assert.ok(f.players().every(p => p.reaction === 'idle')); f.game.action('reveal');
  assert.equal(f.players().find(p => p.id === idle).reaction, 'wrong');
  f.game.action('leaderboard'); f.game.action('next'); f.game.answer(wrong, 0);
  assert.ok(f.players().every(p => p.reaction === 'idle')); f.game.action('reveal');
  assert.equal(f.players().find(p => p.id === wrong).reaction, 'sad'); assert.equal(f.players().find(p => p.id === missing).reaction, 'sad');
  assert.equal(f.players().find(p => p.id === idle).reaction, 'idle');
  const scores = f.store.data.game.players.map(p => p.score);
  f.game.action('finish'); assert.equal(f.players().find(p => p.id === wrong).reaction, 'sad');
  assert.deepEqual(f.store.data.game.players.map(p => p.score), scores);
  const recovered = new Game(new Store(f.dir), { now: f.now });
  assert.equal(recovered.state({}, {}).game.players.find(p => p.id === missing).reaction, 'sad');
});
test('Characters M1/M2 web self and leaderboard add metadata without exposing other IDs or pre-reveal correctness', t => {
  const f = fixture(t), web = new WebPlayers(f.store, f.game, { now: f.now }); f.game.action('lobby');
  const a = web.join({ name: 'Same nickname' }), b = web.join({ name: 'Same nickname' }); assert.notEqual(a.playerId, b.playerId);
  f.game.action('start'); const g = f.store.data.game;
  web.answer(a.token, { gameId: g.id, questionId: g.quiz.questions[0].id, answer: 0 });
  web.answer(b.token, { gameId: g.id, questionId: g.quiz.questions[0].id, answer: 1 });
  let state = web.state(b.token);
  assert.ok(state.leaderboard.every(p => p.reaction === 'idle')); assert.ok(!JSON.stringify(state).includes(a.playerId)); assert.equal(state.self.id, b.playerId);
  assert.deepEqual(Object.keys(state.leaderboard[0]).sort(), ['avatar', 'festivalBonus', 'name', 'reaction', 'score', 'streak']);
  f.game.action('reveal'); state = web.state(a.token);
  assert.equal(state.self.avatar, f.store.data.game.players.find(p => p.id === a.playerId).avatar); assert.equal(state.self.reaction, 'fast');
  assert.equal(state.leaderboard.find(p => p.score > 0).avatar, state.self.avatar);
  assert.ok(!JSON.stringify(state).includes(b.playerId));
  assert.equal(web.state(b.token).self.reaction, 'wrong'); assert.equal(web.state(b.token).leaderboard.find(p => p.score === 0).reaction, 'wrong');
});
