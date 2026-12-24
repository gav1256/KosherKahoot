import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PRICING, cleanPricing, entitlement, splitUsage, phoneRates, phonesPrice, currencyFor, currenciesOf, pricingIn, MAX_CALLERS } from '../cloud/plans.mjs';

const now = Date.UTC(2026, 11, 15);
// The plans without the launch offer (tested on its own below).
const pricing = cleanPricing({ ...DEFAULT_PRICING, promo: { ...DEFAULT_PRICING.promo, until: '' } });

test('default prices', () => {
  assert.deepEqual(pricing.passes.map(p => [p.players, p.price, p.minutes]), [[50, 79, 1000], [100, 129, 2000], [150, 149, 3000], [200, 189, 4000]]);
  assert.deepEqual([pricing.member.price, pricing.member.minutes, pricing.member.days], [99, 2000, 30]);
  assert.deepEqual(pricing.phone, { each: 2, min: 25, minutes: 20, days: 3 });
  assert.deepEqual(pricing.extra, { minutes: 1000, price: 45 });
});

test('prices saved for the old plans give way to today\'s; only the offer\'s date and cap stay', () => {
  const old = cleanPricing({ currency: 'ILS', free: { players: 20 }, member: { players: 50, price: 69, days: 30, minutes: 1500 }, passes: [{ id: 'p50', players: 50, price: 39 }], extra: { minutes: 1000, price: 45 }, promo: { until: '2027-05-01', players: 50, minutes: 300, monthlyCap: 9000 } });
  assert.deepEqual(old, { ...pricing, promo: { until: '2027-05-01', under: 20, dayMinutes: 600, monthlyCap: 9000 } });
  assert.equal(cleanPricing({ ...pricing, phone: { ...pricing.phone, each: 3 } }).phone.each, 3);
  assert.equal(cleanPricing({ ...pricing, member: { ...pricing.member, minutes: 0 } }).member.minutes, 0);
});

test('paying per phone: a minimum, a price for each, and a ceiling by size', () => {
  const ils = phoneRates(pricing), price = n => phonesPrice(ils, n);
  assert.deepEqual([0, 1, 12, 13, 30, 39, 40, 50, 51, 65, 100, 101, 150, 151, 200].map(price), [0, 25, 25, 26, 60, 78, 79, 79, 102, 129, 129, 149, 149, 189, 189]);
  for (const currency of ['ILS', 'USD', 'GBP']) {
    const rates = phoneRates(pricingIn(pricing, currency));
    for (let n = 1; n <= 200; n++) assert.ok(phonesPrice(rates, n) >= phonesPrice(rates, n - 1), `${currency} ${n}`);
  }
});

test('a card hold opens the phones the host picked, until it is being charged', () => {
  const hold = { callers: 30, seconds: 36000, until: now + 1e6 };
  const e = entitlement(pricing, { owner: 'u1', hold, extraSeconds: 60 }, { memberUntil: 0 }, now);
  assert.deepEqual([e.players, e.callers, e.reason, e.phoneSeconds, e.under], [200, 30, 'phones', 36060, undefined]);
  assert.equal(entitlement(pricing, { owner: 'u1', hold: { ...hold, settling: true } }, { memberUntil: 0 }, now).phone, false);
  assert.deepEqual(splitUsage(e, { hold, extraSeconds: 60 }, null, 600), { pass: 0, member: 0, extra: 0, promo: 0, hold: 600 });
});

test('a card hold on top of a membership or pass adds to it', () => {
  const now = Date.parse('2027-06-01'), member = { memberUntil: now + 1e6, phoneSeconds: 600 };
  const hold = { callers: 100, seconds: 1000, until: now + 1e6 }, game = { owner: 'u1', hold, extraSeconds: 60 };
  const e = entitlement(pricing, game, member, now);
  assert.deepEqual([e.callers, e.reason, e.base, e.phoneSeconds], [100, 'phones', 'member', 1660]);
  // The membership's own minutes go first, then the hold's, then the extra ones.
  assert.deepEqual(splitUsage(e, game, member, 1630), { pass: 0, member: 600, extra: 30, promo: 0, hold: 1000 });
  assert.equal(entitlement(pricing, { ...game, hold: { ...hold, callers: 40 } }, member, now).reason, 'member');
  // Out of minutes: the hold opens the phones even for fewer callers than the membership.
  assert.equal(entitlement(pricing, { owner: 'u1', hold: { ...hold, callers: 40 } }, { ...member, phoneSeconds: 0 }, now).reason, 'phones');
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
  assert.deepEqual(splitUsage(e, game, null, 300), { pass: 120, member: 0, extra: 180, promo: 0, hold: 0 });
  assert.deepEqual(splitUsage(e, game, null, 900), { pass: 300, member: 0, extra: 600, promo: 0, hold: 0 });
  const user = { memberUntil: now + 1e6, phoneSeconds: 60 };
  const mg = { owner: 'u1' };
  assert.deepEqual(splitUsage(entitlement(pricing, mg, user, now), mg, user, 180), { pass: 0, member: 180, extra: 0, promo: 0, hold: 0 });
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

test('launch offer: free calls in small games, a daily and a monthly cap', async () => {
  const { cleanPricing, entitlement, splitUsage, promoActive } = await import('../cloud/plans.mjs');
  const p = cleanPricing({ promo: { until: '2027-03-31', monthlyCap: 15000 } });
  const during = Date.parse('2027-02-01T10:00:00Z'), after = Date.parse('2027-04-01T00:00:00+02:00');
  assert.equal(promoActive(p, during), true);
  assert.equal(promoActive(p, Date.parse('2027-03-31T23:00:00+02:00')), true, 'last day counts (Israel time)');
  assert.equal(promoActive(p, after), false);
  const user = { id: 'u1', memberUntil: 0, promoUsedToday: 0 };
  let e = entitlement(p, { owner: 'u1' }, user, during);
  assert.deepEqual([e.players, e.callers, e.phone, e.reason, e.phoneSeconds, e.under], [200, 19, true, 'promo', 36000, 20]);
  e = entitlement(p, { owner: 'guest' }, null, during);
  assert.deepEqual([e.players, e.phone], [200, false], 'guests: web players, no phone');
  e = entitlement(p, { owner: 'u1' }, { ...user, promoUsedToday: 36000 }, during);
  assert.deepEqual([e.players, e.phone, e.reason], [200, false, 'free'], 'minutes used up');
  e = entitlement(p, { owner: 'u1' }, user, during, { promoCapReached: true });
  assert.equal(e.phone, false, 'monthly cap reached');
  e = entitlement(p, { owner: 'u1' }, user, after);
  assert.deepEqual([e.players, e.phone], [200, false], 'offer over');
  const member = { ...user, memberUntil: after + 1e9 };
  assert.equal(entitlement(p, { owner: 'u1' }, { ...member, phoneSeconds: 60 }, during).reason, 'member', 'members keep their own minutes');
  assert.deepEqual([entitlement(p, { owner: 'u1' }, member, during).phoneSeconds, entitlement(p, { owner: 'u1' }, member, after).reason], [36000, 'member'], 'out of minutes: the free offer, like everyone');
  const promoE = entitlement(p, { owner: 'u1', extraSeconds: 600 }, { ...user, promoUsedToday: 35880 }, during);
  assert.equal(promoE.phoneSeconds, 720);
  assert.deepEqual(splitUsage(promoE, { extraSeconds: 600 }, user, 300), { pass: 0, member: 0, extra: 180, promo: 120, hold: 0 });
  assert.equal(cleanPricing({ promo: { until: '' } }).promo.until, '', 'empty date turns it off');
  assert.equal(promoActive(cleanPricing({ promo: { until: '' } }), during), false);
});

test('web players are free up to 200 with any plan; plans count phone callers', () => {
  const of = (game, user = null) => { const e = entitlement(pricing, game, user, now); return [e.players, e.callers, e.reason]; };
  assert.deepEqual(of({ owner: 'guest' }), [200, 0, 'free']);
  assert.deepEqual(of({ owner: 'u1', pass: { players: 100, until: now + 1e6, seconds: 60 } }), [200, 100, 'pass']);
  assert.deepEqual(of({ owner: 'u1' }, { memberUntil: now + 1e6, phoneSeconds: 60 }), [200, 50, 'member']);
  assert.deepEqual(of({ owner: 'admin' }), [200, MAX_CALLERS, 'admin']);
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
  assert.deepEqual(usd.passes.map(p => p.price), [24, 39, 45, 57]);
  assert.deepEqual([usd.member.price, usd.extra.price, usd.phone.each, usd.phone.min, usd.phone.minutes], [30, 14, 0.6, 8, 20]);
  assert.equal(pricingIn(pricing, 'ILS').passes[1].price, 129);
  assert.equal(pricingIn(pricing, 'EUR'), null);
  // A currency with a missing price is not sold in; saved prices are kept.
  const partial = cleanPricing({ ...pricing, prices: { USD: { ...pricing.prices.USD, extra: 0 }, GBP: { member: 20 } } });
  assert.deepEqual(currenciesOf(partial), ['ILS', 'GBP']);
  assert.equal(partial.prices.GBP.member, 20);
  assert.equal(partial.prices.GBP.passes.p100, 30);
});

test('every plan has a limit on phone callers, admin games included', () => {
  assert.equal(MAX_CALLERS, 200);
  assert.equal(entitlement(pricing, { owner: 'admin' }, null, now).callers, MAX_CALLERS);
  assert.equal(entitlement(pricing, { owner: 'u1' }, { isAdmin: true }, now).callers, MAX_CALLERS);
  assert.equal(cleanPricing({ ...DEFAULT_PRICING, member: { ...DEFAULT_PRICING.member, players: 500 } }).member.players, DEFAULT_PRICING.member.players);
});
