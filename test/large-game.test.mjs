// Games of more than 200 players: recoloured animals, phone codes past 999, and
// storage that saves each finished round and past game once.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MAX_CHARACTERS, SPECIES_COUNT, availableAnimals, offeredAnimals, settleAnimals } from '../lib/animals.mjs';
import { MAX_PLAYERS } from '../cloud/plans.mjs';
import { CloudStore, freshData } from '../cloud/store.mjs';
import { Game } from '../lib/game.mjs';
import { WebPlayers } from '../lib/web.mjs';
import { Telnyx } from '../lib/telnyx.mjs';

function memoryKv() {
  const map = new Map(), puts = [];
  return { map, puts, get: key => structuredClone(map.get(key)), put: (key, value) => { puts.push(key); map.set(key, structuredClone(value)); }, delete: key => map.delete(key) };
}
function fixture(characterCount) {
  let time = 1800000000000;
  const kv = memoryKv(), store = new CloudStore(kv), now = () => time;
  store.create(freshData());
  store.transact(d => { d.settings.theme = 'animals'; d.settings.characterCount = characterCount; });
  const game = new Game(store, { now, recover: false }), web = new WebPlayers(store, game, { now, maxPlayers: MAX_CHARACTERS });
  return { kv, store, game, web, add: ms => { time += ms; } };
}
const taken = (n, pending = 0) => [...Array.from({ length: n }, (_, i) => ({ avatar: i, animalChoiceEndsAt: 1 })), ...Array.from({ length: pending }, () => ({ avatar: null, animalChoiceEndsAt: 1 }))];

test('a new colour is offered only when the open animals run out', () => {
  const offered = (count, n, pending) => { const ids = offeredAnimals({ theme: 'animals', characterCount: count, players: taken(n, pending) }); return [ids.length, ids[0], ids.at(-1)]; };
  assert.deepEqual(offered(200, 199, 1), [1, 199, 199]);
  assert.deepEqual(offered(1000, 0, 1), [200, 0, 199]);
  assert.deepEqual(offered(1000, 0, 900), [200, 0, 199]);
  assert.deepEqual(offered(1000, 199, 1), [1, 199, 199]);
  assert.deepEqual(offered(1000, 199, 2), [201, 199, 399]);
  assert.deepEqual(offered(1000, 200, 0), [200, 200, 399]);
  assert.deepEqual(offered(300, 200, 5), [100, 200, 299]);
  // Opened for 40 choosing with 30 left, then 11 pick there: it stays open.
  const players = [...taken(170), ...Array.from({ length: 11 }, (_, i) => ({ avatar: 300 + i, animalChoiceEndsAt: 1 })), ...taken(0, 29)];
  assert.ok(offeredAnimals({ theme: 'animals', characterCount: 1000, players }).includes(250));
  assert.deepEqual(offeredAnimals({ theme: 'animals', characterCount: 1000, players: taken(1000) }), []);
});
test('every character number up to the limit has its own picture', () => {
  assert.equal(MAX_PLAYERS, MAX_CHARACTERS);
  assert.equal(MAX_CHARACTERS % SPECIES_COUNT, 0);
  const files = fs.readdirSync(new URL('../public/animals/', import.meta.url)).sort((a, b) => parseInt(a) - parseInt(b));
  assert.deepEqual(files, Array.from({ length: MAX_CHARACTERS }, (_, i) => `${String(i + 1).padStart(3, '0')}.webp`));
});
test('1,000 players each get a different character; player 1,001 is told the game is full', () => {
  const f = fixture(MAX_CHARACTERS); f.game.action('lobby');
  // Joining one at a time copies the game each time; put most of them in at once.
  f.store.transact(d => { d.game.players = Array.from({ length: 999 }, (_, i) => ({ id: `p${i}`, identity: `web:${i}`, name: `P${i}`, connected: true, score: 0, streak: 0, currentCall: null, avatar: null, animalChoiceEndsAt: 1 })); });
  const last = f.web.join({ name: 'Last' });
  assert.throws(() => f.web.join({ name: 'Too many' }), /full \(1000 players\)/);
  assert.throws(() => f.web.animal(last.token, { avatar: 700, gameId: f.store.data.game.id }), /on the screen/);
  f.game.action('start');
  assert.equal(new Set(f.store.data.game.players.map(p => p.avatar)).size, 1000);
  assert.equal(availableAnimals(f.store.data.game).length, 0);
  const state = f.web.state(last.token);
  assert.equal(state.playerCount, 1000); assert.equal(state.leaderboard.length, 50); assert.equal(state.self.name, 'Last');
});
test('a caller can pick character 1000 with four digits', () => {
  const f = fixture(MAX_CHARACTERS); f.game.action('lobby');
  f.store.transact(d => { d.game.players = taken(999).map((p, i) => ({ ...p, id: `p${i}`, identity: `web:${i}`, name: `P${i}`, connected: true, score: 0, streak: 0, currentCall: null })); });
  const phone = new Telnyx(f.store, f.game, { now: f.game.now });
  phone.adopt({ callId: 'c1', from: '+12025550123' });
  assert.equal(f.store.data.calls.c1.joined, true);
  assert.deepEqual(offeredAnimals(f.store.data.game), [999]);
});
test('finished rounds and past games are saved once, load back the same, and go away with the game', () => {
  const f = fixture(300), questions = f.store.data.quiz.questions.length;
  for (let round = 0; round < 2; round++) {
    f.game.action('lobby'); const a = f.web.join({ name: `A${round}` });
    f.game.action('start');
    for (let q = 0; q < questions; q++) {
      f.web.answer(a.token, { gameId: f.store.data.game.id, questionId: f.store.data.game.quiz.questions[q].id, answer: 0 });
      f.game.action('next'); f.game.action('next'); if (q + 1 < questions) f.game.action('next');
    }
    if (f.store.data.game.phase !== 'finished') f.game.action('finish');
  }
  assert.equal(f.store.data.history.length, 2);
  assert.equal(f.kv.puts.filter(key => key === 'history:000000').length, 1);
  assert.equal(f.kv.puts.filter(key => key === 'round:000000').length, 2);
  assert.equal(f.kv.map.get('store').history.length, 0);
  assert.deepEqual(new CloudStore(f.kv).data, f.store.data);
  f.game.action('lobby');
  assert.equal([...f.kv.map.keys()].some(key => key.startsWith('round:')), false);
  assert.deepEqual(new CloudStore(f.kv).data, f.store.data);
});
test('a game saved before the split opens unchanged and is split by the next save', () => {
  const f = fixture(50); f.game.action('lobby'); f.web.join({ name: 'A' }); f.game.action('start'); f.game.action('next'); f.game.action('finish');
  const kv = memoryKv(); const whole = structuredClone({ ...f.store.data, history: [f.store.pastGame(0)] });
  kv.map.set('store', whole);
  const old = new CloudStore(kv); assert.deepEqual(old.data, whole);
  old.transact(d => { d.settings.joinCode = '12'; });
  assert.equal(kv.map.get('store').history.length, 0);
  assert.deepEqual(new CloudStore(kv).data, old.data);
  assert.equal(old.data.history[0].rounds, undefined); assert.equal(old.data.history[0].roundCount, 1);
  assert.deepEqual(old.pastGame(0), f.store.pastGame(0)); assert.equal(old.pastGame(0).rounds.length, 1);
});
test('a game whose saved parts are missing still opens, and later past games keep their rounds', () => {
  const kv = memoryKv(), store = new CloudStore(kv), round = n => ({ questionIndex: n, results: [] });
  store.create(freshData({ history: [0, 1, 2].map(n => ({ id: `g${n}`, title: 'T', players: [], rounds: [round(n)] })) }));
  store.transact(d => { d.game.rounds.push(round(7), round(8), round(9)); });
  kv.map.delete('history:000001'); kv.map.delete('round:000001');
  let open = new CloudStore(kv);
  assert.deepEqual(open.data.history.map(h => h.id), ['g0', 'g2']); assert.deepEqual(open.data.game.rounds.map(r => r.questionIndex), [7, 9]);
  open.transact(() => {}); open = new CloudStore(kv);
  assert.deepEqual([open.pastGame(0), open.pastGame(1)].map(h => h.rounds), [[round(0)], [round(2)]]); assert.deepEqual(open.data.game.rounds.map(r => r.questionIndex), [7, 9]);
  for (const key of [...kv.map.keys()]) if (key !== 'store') kv.map.delete(key);
  assert.deepEqual(new CloudStore(kv).data.history, []);
});
test('finished phone commands are cleared once there are many; failed ones stay', () => {
  const f = fixture(300), phone = new Telnyx(f.store, f.game, {});
  f.store.transact(d => { d.calls.c = { state: 'answered', gatherCommandId: 'g' }; d.commands = [{ id: 'g', callId: 'c', status: 'sent' }, { id: 'bad', callId: 'c', status: 'failed' }, ...Array.from({ length: 1000 }, (_, i) => ({ id: `x${i}`, callId: 'c', status: 'sent' }))]; });
  phone.pruneCommands();
  assert.deepEqual(f.store.data.commands.map(c => c.id), ['g', 'bad']);
});
test('recoloured animals do not keep a colour in their name', async () => {
  globalThis.KK_CLOUD = {}; await import('../public/characters.js?large'); delete globalThis.KK_CLOUD;
  const { describe, html } = globalThis.PartyCharacters;
  assert.equal(describe(27, 'en').species, 'Pink pig'); assert.equal(describe(227, 'en').species, 'Pig'); assert.equal(describe(227, 'he').species, 'חזיר');
  assert.equal(describe(212, 'en').species, 'Red panda');
  assert.match(html(999), /\/animals\/1000\.webp/); assert.equal(describe(1000).id, null);
});
