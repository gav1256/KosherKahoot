// Game data for one cloud game, kept in its Durable Object's own storage.
// Same shape and transaction rules as lib/store.mjs, without the local files.
import { emptyGame, sampleQuiz, validateQuiz } from '../lib/store.mjs';
import { DEFAULT_ANIMAL_SECONDS, migrateAnimals } from '../lib/animals.mjs';

const KEY = 'store';

export function freshData({ quiz, history = [] } = {}) {
  return {
    version: 1, quiz: validateQuiz(quiz ?? sampleQuiz()), game: emptyGame(), history,
    settings: { joinCode: '', animalChoiceSeconds: DEFAULT_ANIMAL_SECONDS }, calls: {}, events: [], commands: []
  };
}

export class CloudStore {
  constructor(kv) {
    this.kv = kv;
    const saved = kv.get(KEY);
    this.data = saved ?? null;
    if (this.data) migrateAnimals(this.data);
  }
  create(data) { this.write(data); this.data = data; }
  write(data) { this.kv.put(KEY, data); }
  transact(change) {
    const next = structuredClone(this.data);
    const result = change(next);
    this.write(next); this.data = next; return result;
  }
  saveQuiz(quiz) { this.transact(d => { d.quiz = quiz; }); }
}
