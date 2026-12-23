// Game data for one cloud game, kept in its Durable Object's own storage.
// Same shape and transaction rules as lib/store.mjs, without the local files.
import { emptyGame, sampleQuiz, validateQuiz } from '../lib/store.mjs';
import { DEFAULT_ANIMAL_SECONDS, migrateAnimals } from '../lib/animals.mjs';

// 'store' holds everything that changes during play. Finished rounds and past games
// never change, and in a big game they are far larger than the rest, so each one has
// its own key and is saved once: 'round:N' (this game), 'history:N' and its
// 'history:N:round:N'. 'store' says how many of each there are (saved).
const KEY = 'store';
const id = n => String(n).padStart(6, '0');
const roundKey = i => `round:${id(i)}`;
const gameKey = i => `history:${id(i)}`;
const gameRoundKey = (i, r) => `${gameKey(i)}:round:${id(r)}`;

// The saved data is only plain objects, lists and simple values, and with 1,000
// players this is several times faster than structuredClone (it runs on every answer).
function copy(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(copy);
  const out = {};
  for (const key of Object.keys(value)) out[key] = copy(value[key]);
  return out;
}

export function freshData({ quiz, history = [] } = {}) {
  return {
    version: 1, quiz: validateQuiz(quiz ?? sampleQuiz()), game: emptyGame(), history,
    settings: { joinCode: '', animalChoiceSeconds: DEFAULT_ANIMAL_SECONDS }, calls: {}, events: [], commands: []
  };
}

export class CloudStore {
  constructor(kv) {
    this.kv = kv;
    this.kept = { history: [], rounds: [] };
    this.data = this.load();
    if (this.data) migrateAnimals(this.data);
  }
  load() {
    const main = this.kv.get(KEY);
    if (!main) return null;
    // Games saved before this split have it all inside 'store'; the next save splits it.
    if (!main.saved) return main;
    const { saved, ...data } = main;
    data.game.rounds = Array.from({ length: saved.rounds }, (_, i) => this.kv.get(roundKey(i)));
    data.history = Array.from({ length: saved.history }, (_, i) => {
      const { roundCount, ...game } = this.kv.get(gameKey(i));
      return { ...game, rounds: Array.from({ length: roundCount }, (_, r) => this.kv.get(gameRoundKey(i, r))) };
    });
    this.kept = { history: [...data.history], rounds: [...data.game.rounds] };
    return data;
  }
  create(data) { this.write(data); this.data = data; }
  // No awaits here: Cloudflare commits all of these writes together.
  write(data) {
    const { history, game: { rounds, ...game }, ...rest } = data, kept = this.kept;
    rounds.forEach((round, i) => { if (round !== kept.rounds[i]) this.kv.put(roundKey(i), round); });
    history.forEach((past, i) => {
      if (past === kept.history[i]) return;
      const { rounds: pastRounds = [], ...info } = past;
      pastRounds.forEach((round, r) => this.kv.put(gameRoundKey(i, r), round));
      this.kv.put(gameKey(i), { ...info, roundCount: pastRounds.length });
    });
    this.kv.put(KEY, { ...rest, history: [], game: { ...game, rounds: [] }, saved: { history: history.length, rounds: rounds.length } });
    for (let i = rounds.length; i < kept.rounds.length; i++) this.kv.delete(roundKey(i));
    this.kept = { history: [...history], rounds: [...rounds] };
  }
  // Changes get their own copy of the data, except the finished rounds and past
  // games themselves: those lists may only be added to or replaced.
  transact(change) {
    const { history, game: { rounds, ...game }, ...rest } = this.data;
    const next = copy({ ...rest, game });
    next.game.rounds = [...rounds]; next.history = [...history];
    const result = change(next);
    this.write(next); this.data = next; return result;
  }
  saveQuiz(quiz) { this.transact(d => { d.quiz = quiz; }); }
}
