// What each kind of account or paid game gets, and the default prices.
// The admin page can change prices, player limits and the member discount;
// the saved copy lives in the Hub ('pricing').
// Prices in the plan itself are shekels, the currency the money reports count in;
// `prices` holds the same items in the other currencies.
export const BASE_CURRENCY = 'ILS';
export const DEFAULT_PRICING = {
  currency: BASE_CURRENCY,
  // Web players are free in every game, with or without a plan. The players number of a
  // membership, a pass or the launch offer is how many may join by phone.
  free: { webPlayers: 200, phone: false },
  // Membership: bigger games with phone call-in, for one prepaid month.
  // minutes = phone minutes included (every caller-minute counts).
  member: { players: 50, phone: true, price: 69, days: 30, minutes: 1500 },
  // One-time pass for one game: unlocks more players and the phone line.
  passes: [
    { id: 'p50', players: 50, price: 69, minutes: 1000 },
    { id: 'p100', players: 100, price: 99, minutes: 2000 },
    { id: 'p150', players: 150, price: 129, minutes: 3000 },
    { id: 'p200', players: 200, price: 159, minutes: 4000 }
  ],
  passDays: 3,
  memberDiscountPercent: 10,
  // Top-up for one game when its phone minutes run out.
  extra: { minutes: 1000, price: 45 },
  // The shekel prices at the Bank of Israel rates of 22 Dec 2026 (3.333 per $, 4.261 per £), rounded up.
  prices: {
    USD: { member: 21, passes: { p50: 21, p100: 30, p150: 39, p200: 48 }, extra: 14 },
    GBP: { member: 17, passes: { p50: 17, p100: 24, p150: 31, p200: 38 }, extra: 11 }
  },
  // Launch offer, until the end of `until` (Israel time; '' = off): each free account
  // gets phone minutes once, for up to `players` callers in a game. All free phone
  // use stops for the month after monthlyCap minutes, so the cost has a ceiling.
  promo: { until: '2027-03-31', players: 50, minutes: 300, monthlyCap: 15000 }
};
// Is the launch offer on right now?
export function promoActive(pricing, now = Date.now()) {
  const until = pricing.promo?.until;
  return Boolean(until) && now <= Date.parse(`${until}T23:59:59+02:00`);
}
// Phone minutes a pass includes when the saved prices name none: 20 per player.
export function defaultMinutes(players) {
  return DEFAULT_PRICING.passes.find(p => p.players === players)?.minutes ?? players * 20;
}
export const MAX_PLAYERS = 200;
// Which currency a visitor sees first, by country (Cloudflare's two letters). Israel, and the
// Palestinian areas where Israeli connections are sometimes placed, see shekels; the UK pounds;
// everyone else dollars. No country at all (a local run) keeps the base currency.
const COUNTRY_CURRENCY = { IL: 'ILS', PS: 'ILS', GB: 'GBP', US: 'USD' };
export function currencyFor(country) {
  const c = String(country ?? '').trim().toUpperCase();
  return c ? COUNTRY_CURRENCY[c] ?? 'USD' : BASE_CURRENCY;
}
// The currencies on sale: the base one, and each other one that has a price for every item.
export function currenciesOf(pricing) {
  const complete = x => x && x.member > 0 && x.extra > 0 && pricing.passes.every(p => x.passes[p.id] > 0);
  return [BASE_CURRENCY, ...Object.keys(pricing.prices).filter(c => complete(pricing.prices[c]))];
}
// The same plans with their prices in one currency, or null when it is not on sale.
export function pricingIn(pricing, currency) {
  if (!currenciesOf(pricing).includes(currency)) return null;
  const { prices, ...plan } = pricing, x = prices[currency];
  if (!x) return plan;
  return { ...plan, currency, member: { ...plan.member, price: x.member }, passes: plan.passes.map(p => ({ ...p, price: x.passes[p.id] })), extra: { ...plan.extra, price: x.extra } };
}
// What can be bought right now. During the launch offer games up to its number of callers
// are free, so only bigger games are sold: no membership, no small passes, and extra
// minutes only for games that already have a pass or membership.
export function forSale(pricing, now = Date.now()) {
  if (!promoActive(pricing, now)) return { member: true, passIds: pricing.passes.map(p => p.id), minutesFor: null };
  return { member: false, passIds: pricing.passes.filter(p => p.players > pricing.promo.players).map(p => p.id), minutesFor: ['pass', 'member'] };
}
// A free account's launch-offer phone time still unused (seconds).
export function promoSecondsLeft(pricing, user) {
  if (!user) return 0;
  return Math.max(0, user.promoSeconds ?? (pricing.promo?.minutes ?? 0) * 60);
}

export function cleanPricing(input) {
  const money = (v, fallback) => { const n = Math.round(Number(v) * 100) / 100; return Number.isFinite(n) && n >= 0 && n <= 100000 ? n : fallback; };
  const players = (v, fallback) => { const n = Math.trunc(Number(v)); return n >= 1 && n <= MAX_PLAYERS ? n : fallback; };
  const minutes = (v, fallback) => { const n = Math.trunc(Number(v)); return v !== undefined && v !== null && v !== '' && n >= 0 && n <= 1000000 ? n : fallback; };
  const d = DEFAULT_PRICING, i = input && typeof input === 'object' ? input : {};
  const passes = Array.isArray(i.passes) && i.passes.length ? i.passes.slice(0, 6) : d.passes;
  const cleanPasses = passes.map((p, index) => { const n = players(p?.players, 50); return { id: /^[a-z0-9]{1,12}$/.test(p?.id ?? '') ? p.id : `p${index + 1}`, players: n, price: money(p?.price, 0), minutes: minutes(p?.minutes, defaultMinutes(n)) }; });
  return {
    currency: BASE_CURRENCY,
    // (Older saved prices have free.players, the limit from before web players were free.)
    free: { webPlayers: players(i.free?.webPlayers, d.free.webPlayers), phone: false },
    member: { players: players(i.member?.players, d.member.players), phone: true, price: money(i.member?.price, d.member.price), days: players(i.member?.days, d.member.days), minutes: minutes(i.member?.minutes, d.member.minutes) },
    passes: cleanPasses,
    extra: { minutes: minutes(i.extra?.minutes, d.extra.minutes), price: money(i.extra?.price, d.extra.price) },
    prices: Object.fromEntries(Object.entries(d.prices).map(([c, x]) => { const y = i.prices?.[c]; return [c, { member: money(y?.member, x.member), passes: Object.fromEntries(cleanPasses.map(p => [p.id, money(y?.passes?.[p.id], x.passes[p.id] ?? 0)])), extra: money(y?.extra, x.extra) }]; })),
    passDays: Math.min(30, Math.max(1, Math.trunc(Number(i.passDays)) || d.passDays)),
    memberDiscountPercent: Math.min(90, Math.max(0, Math.trunc(Number(i.memberDiscountPercent ?? d.memberDiscountPercent)) || 0)),
    promo: {
      until: i.promo?.until === '' ? '' : /^\d{4}-\d{2}-\d{2}$/.test(i.promo?.until ?? '') && !Number.isNaN(Date.parse(i.promo.until)) ? i.promo.until : d.promo.until,
      players: players(i.promo?.players, d.promo.players),
      minutes: minutes(i.promo?.minutes, d.promo.minutes),
      monthlyCap: minutes(i.promo?.monthlyCap, d.promo.monthlyCap)
    }
  };
}

export function passPrice(pricing, pass, isMember) {
  const price = isMember ? pass.price * (100 - pricing.memberDiscountPercent) / 100 : pass.price;
  return Math.round(price * 100) / 100;
}

// What one game may use right now.
//   players: everyone together; web players are free up to pricing.free.webPlayers
//   callers: how many of them may join by phone (null = no limit of its own)
//   owner: 'admin' (games made with the site password, like rosenthal) -> everything
//   a member's game -> member limits; any game with a live pass -> the pass
//   phoneSeconds: phone time left (null = no limit). Pass time is the game's;
//   member time is the account's, shared by all its games; bought extra time is the game's.
//   During the launch offer a free account's game also gets the account's free minutes
//   (user.promoSeconds; null = not used yet = the full grant), unless promoCapReached.
export function entitlement(pricing, game, user, now = Date.now(), { promoCapReached = false } = {}) {
  if (game.owner === 'admin') return { players: MAX_PLAYERS, callers: null, phone: true, reason: 'admin', phoneSeconds: null };
  const web = pricing.free.webPlayers, plan = (callers, rest) => ({ players: Math.max(web, callers), callers, phone: true, ...rest });
  const extra = Math.max(0, game.extraSeconds ?? 0);
  let best = { players: web, callers: 0, phone: false, reason: 'free', phoneSeconds: 0 };
  if (promoActive(pricing, now)) {
    const left = promoSecondsLeft(pricing, user);
    if (game.owner !== 'guest' && user && left > 0 && !promoCapReached) best = plan(pricing.promo.players, { reason: 'promo', phoneSeconds: left + extra, until: Date.parse(`${pricing.promo.until}T23:59:59+02:00`) });
  }
  if (game.owner !== 'guest' && user && user.memberUntil > now) best = plan(pricing.member.players, { reason: 'member', phoneSeconds: Math.max(0, user.phoneSeconds ?? 0) + extra });
  if (game.pass && game.pass.until > now && game.pass.players >= best.callers) best = plan(game.pass.players, { reason: 'pass', until: game.pass.until, phoneSeconds: game.pass.seconds == null ? null : Math.max(0, game.pass.seconds) + extra });
  if (game.owner !== 'guest' && user?.isAdmin) best = { players: MAX_PLAYERS, callers: null, phone: true, reason: 'admin', phoneSeconds: null };
  return best;
}
// Takes used phone time off what the game's current plan draws from: the pass
// (or the member's account) first, then the game's bought extra time.
// Returns { pass, extra, member } seconds to take from each.
export function splitUsage(e, game, user, seconds) {
  const out = { pass: 0, member: 0, extra: 0, promo: 0 };
  let left = Math.max(0, Math.ceil(seconds));
  const take = (have, key) => { const n = Math.min(left, Math.max(0, have)); out[key] += n; left -= n; };
  if (e.reason === 'pass' && game.pass?.seconds != null) take(game.pass.seconds, 'pass');
  if (e.reason === 'member') take(user?.phoneSeconds ?? 0, 'member');
  if (e.reason === 'promo') take(e.phoneSeconds - Math.max(0, game.extraSeconds ?? 0), 'promo');
  take(game.extraSeconds ?? 0, 'extra');
  // Anything past zero (calls already running when time ran out) comes off the main source.
  if (left) { if (e.reason === 'pass' && game.pass?.seconds != null) out.pass += left; else if (e.reason === 'member') out.member += left; else if (e.reason === 'promo') out.promo += left; else out.extra += left; }
  return out;
}

// Hanukkah (first candle evening -> last day), Israel dates.
const HANUKKAH = [
  ['2025-12-14', '2025-12-22'], ['2026-12-04', '2026-12-12'], ['2027-12-24', '2028-01-01'],
  ['2028-12-12', '2028-12-20'], ['2029-12-01', '2029-12-09'], ['2030-12-20', '2030-12-28'],
  ['2031-12-09', '2031-12-17'], ['2032-11-27', '2032-12-05'], ['2033-12-16', '2033-12-24']
];
export function isHanukkah(now = Date.now()) {
  const day = new Date(now + 2 * 3600 * 1000).toISOString().slice(0, 10);
  return HANUKKAH.some(([from, to]) => day >= from && day <= to);
}
// 'auto' follows the calendar: Greeks vs Maccabees during Hanukkah, plain animals otherwise.
export function effectiveTheme(theme, now = Date.now()) {
  if (theme === 'hanukkah' || theme === 'animals') return theme;
  return isHanukkah(now) ? 'hanukkah' : 'animals';
}
