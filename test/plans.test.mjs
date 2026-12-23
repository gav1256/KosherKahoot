import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PRICING, cleanPricing, entitlement, splitUsage, passPrice, currencyFor, currenciesOf, pricingIn } from '../cloud/plans.mjs';

const now = Date.UTC(2026, 11, 15);
// The plans without the launch offer (tested on its own below).
const pricing = cleanPricing({ ...DEFAULT_PRICING, promo: { ...DEFAULT_PRICING.promo, until: '' } });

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
  assert.deepEqual(splitUsage(e, game, null, 300), { pass: 120, member: 0, extra: 180, promo: 0 });
  assert.deepEqual(splitUsage(e, game, null, 900), { pass: 300, member: 0, extra: 600, promo: 0 });
  const user = { memberUntil: now + 1e6, phoneSeconds: 60 };
  const mg = { owner: 'u1' };
  assert.deepEqual(splitUsage(entitlement(pricing, mg, user, now), mg, user, 180), { pass: 0, member: 180, extra: 0, promo: 0 });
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

test('launch offer: free phone minutes once, monthly cap', async () => {
  const { cleanPricing, entitlement, splitUsage, promoActive } = await import('../cloud/plans.mjs');
  const p = cleanPricing({ promo: { until: '2027-03-31', players: 50, minutes: 300, monthlyCap: 15000 } });
  const during = Date.parse('2027-02-01T10:00:00Z'), after = Date.parse('2027-04-01T00:00:00+02:00');
  assert.equal(promoActive(p, during), true);
  assert.equal(promoActive(p, Date.parse('2027-03-31T23:00:00+02:00')), true, 'last day counts (Israel time)');
  assert.equal(promoActive(p, after), false);
  const user = { id: 'u1', memberUntil: 0, promoSeconds: null };
  let e = entitlement(p, { owner: 'u1' }, user, during);
  assert.deepEqual([e.players, e.callers, e.phone, e.reason, e.phoneSeconds], [200, 50, true, 'promo', 18000]);
  e = entitlement(p, { owner: 'guest' }, null, during);
  assert.deepEqual([e.players, e.phone], [200, false], 'guests: web players, no phone');
  e = entitlement(p, { owner: 'u1' }, { ...user, promoSeconds: 0 }, during);
  assert.deepEqual([e.players, e.phone, e.reason], [200, false, 'free'], 'minutes used up');
  e = entitlement(p, { owner: 'u1' }, user, during, { promoCapReached: true });
  assert.equal(e.phone, false, 'monthly cap reached');
  e = entitlement(p, { owner: 'u1' }, user, after);
  assert.deepEqual([e.players, e.phone], [200, false], 'offer over');
  e = entitlement(p, { owner: 'u1' }, { ...user, memberUntil: during + 1e9 }, during);
  assert.equal(e.reason, 'member', 'members keep their own minutes');
  const promoE = entitlement(p, { owner: 'u1', extraSeconds: 600 }, { ...user, promoSeconds: 120 }, during);
  assert.equal(promoE.phoneSeconds, 720);
  assert.deepEqual(splitUsage(promoE, { extraSeconds: 600 }, user, 300), { pass: 0, member: 0, extra: 180, promo: 120 });
  assert.equal(cleanPricing({ promo: { until: '' } }).promo.until, '', 'empty date turns it off');
  assert.equal(promoActive(cleanPricing({ promo: { until: '' } }), during), false);
});

test('during the launch offer only games bigger than the free limit are sold', async () => {
  const { cleanPricing, forSale } = await import('../cloud/plans.mjs');
  const p = cleanPricing({ promo: { until: '2027-03-31', players: 50 } });
  assert.deepEqual(forSale(p, Date.parse('2027-01-10T00:00:00Z')), { member: false, passIds: ['p100', 'p150', 'p200'], minutesFor: ['pass', 'member'] });
  assert.deepEqual(forSale(p, Date.parse('2027-04-02T00:00:00Z')), { member: true, passIds: ['p50', 'p100', 'p150', 'p200'], minutesFor: null });
});

test('web players are free up to 200 with any plan; plans count phone callers', () => {
  const of = (game, user = null) => { const e = entitlement(pricing, game, user, now); return [e.players, e.callers, e.reason]; };
  assert.deepEqual(of({ owner: 'guest' }), [200, 0, 'free']);
  assert.deepEqual(of({ owner: 'u1', pass: { players: 100, until: now + 1e6, seconds: 60 } }), [200, 100, 'pass']);
  assert.deepEqual(of({ owner: 'u1' }, { memberUntil: now + 1e6, phoneSeconds: 60 }), [200, 50, 'member']);
  assert.deepEqual(of({ owner: 'admin' }), [200, null, 'admin']);
  // Prices saved before web players were free do not bring the old limit back.
  assert.equal(cleanPricing({ free: { players: 20 } }).free.webPlayers, 200);
});

test('the currency follows the country', () => {
  assert.deepEqual(['IL', 'PS', 'US', 'GB', 'FR', 'XX', 'T1', '', undefined].map(currencyFor), ['ILS', 'ILS', 'USD', 'GBP', 'USD', 'USD', 'USD', 'ILS', 'ILS']);
});

test('prices in dollars and pounds', () => {
  assert.deepEqual(currenciesOf(pricing), ['ILS', 'USD', 'GBP']);
  const usd = pricingIn(pricing, 'USD');
  assert.equal(usd.currency, 'USD');
  assert.deepEqual(usd.passes.map(p => p.price), [21, 30, 39, 48]);
  assert.deepEqual([usd.member.price, usd.extra.price, usd.member.minutes], [21, 14, 1500]);
  assert.equal(passPrice(usd, usd.passes[1], true), 27);
  assert.equal(pricingIn(pricing, 'ILS').passes[1].price, 99);
  assert.equal(pricingIn(pricing, 'EUR'), null);
  // A currency with a missing price is not sold in; saved prices are kept.
  const partial = cleanPricing({ ...pricing, prices: { USD: { ...pricing.prices.USD, extra: 0 }, GBP: { member: 20 } } });
  assert.deepEqual(currenciesOf(partial), ['ILS', 'GBP']);
  assert.equal(partial.prices.GBP.member, 20);
  assert.equal(partial.prices.GBP.passes.p100, 24);
});
