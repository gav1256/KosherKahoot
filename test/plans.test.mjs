import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PRICING, cleanPricing, entitlement, splitUsage, passPrice } from '../cloud/plans.mjs';

const now = Date.UTC(2026, 11, 15);
const pricing = cleanPricing(DEFAULT_PRICING);

test('default prices include phone minutes and a 10% member discount', () => {
  assert.deepEqual(pricing.passes.map(p => [p.players, p.price, p.minutes]), [[50, 69, 1000], [100, 99, 2000], [150, 129, 3000], [200, 159, 4000]]);
  assert.equal(pricing.member.minutes, 1500);
  assert.deepEqual(pricing.extra, { minutes: 1000, price: 45 });
  assert.equal(passPrice(pricing, pricing.passes[3], true), 143.1);
});

test('older saved prices without minutes get the defaults', () => {
  const old = cleanPricing({ currency: 'ILS', member: { players: 50, price: 49, days: 30 }, passes: [{ id: 'p50', players: 50, price: 39 }, { id: 'px', players: 70, price: 80 }], memberDiscountPercent: 30 });
  assert.equal(old.member.minutes, 1500);
  assert.equal(old.passes[0].minutes, 1000);
  assert.equal(old.passes[1].minutes, 1400);
  assert.deepEqual(old.extra, { minutes: 1000, price: 45 });
  assert.equal(cleanPricing({ ...pricing, member: { ...pricing.member, minutes: 0 } }).member.minutes, 0);
});

test('phone time left follows the plan', () => {
  assert.equal(entitlement(pricing, { owner: 'admin' }, null, now).phoneSeconds, null);
  assert.equal(entitlement(pricing, { owner: 'u1' }, { memberUntil: 0 }, now).phoneSeconds, 0);
  const member = { memberUntil: now + 1e6, phoneSeconds: 600 };
  assert.equal(entitlement(pricing, { owner: 'u1', extraSeconds: 60 }, member, now).phoneSeconds, 660);
  const pass = { players: 100, until: now + 1e6, seconds: 1200 };
  assert.equal(entitlement(pricing, { owner: 'u1', pass, extraSeconds: 60 }, member, now).phoneSeconds, 1260);
  // A pass sold before minutes existed keeps no limit.
  assert.equal(entitlement(pricing, { owner: 'u1', pass: { players: 100, until: now + 1e6 } }, null, now).phoneSeconds, null);
  // Extra minutes alone do not give a free game the phone.
  const free = entitlement(pricing, { owner: 'u1', extraSeconds: 6000 }, null, now);
  assert.equal(free.phone, false);
});

test('used time comes off the pass or membership first, then extra minutes', () => {
  const game = { owner: 'u1', pass: { players: 100, until: now + 1e6, seconds: 120 }, extraSeconds: 600 };
  const e = entitlement(pricing, game, null, now);
  assert.deepEqual(splitUsage(e, game, null, 300), { pass: 120, member: 0, extra: 180 });
  assert.deepEqual(splitUsage(e, game, null, 900), { pass: 300, member: 0, extra: 600 });
  const user = { memberUntil: now + 1e6, phoneSeconds: 60 };
  const mg = { owner: 'u1' };
  assert.deepEqual(splitUsage(entitlement(pricing, mg, user, now), mg, user, 180), { pass: 0, member: 180, extra: 0 });
});

test('quiz languages: one or two of four, any order, default left out', async () => {
  const { validateQuiz } = await import('../lib/store.mjs');
  const base = { title: 'T', questions: [{ text: 'Q', answers: ['a'], correctIndex: 0 }] };
  assert.equal(validateQuiz(base).languages, undefined);
  assert.equal(validateQuiz({ ...base, languages: ['he', 'en'] }).languages, undefined);
  assert.deepEqual(validateQuiz({ ...base, languages: ['fr', 'yi'] }).languages, ['fr', 'yi']);
  assert.deepEqual(validateQuiz({ ...base, languages: ['he', 'yi'] }).languages, ['he', 'yi']);
  assert.deepEqual(validateQuiz({ ...base, languages: ['en'] }).languages, ['en']);
  assert.deepEqual(validateQuiz({ ...base, languages: ['he'] }).languages, ['he']);
  assert.throws(() => validateQuiz({ ...base, languages: ['he', 'he'] }));
  assert.throws(() => validateQuiz({ ...base, languages: [] }));
  assert.throws(() => validateQuiz({ ...base, languages: ['he', 'en', 'fr'] }));
  assert.throws(() => validateQuiz({ ...base, languages: ['de'] }));
});
