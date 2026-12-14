// What each kind of account or paid game gets, and the default prices.
// The admin page can change prices, player limits and the member discount;
// the saved copy lives in the Hub ('pricing').
export const DEFAULT_PRICING = {
  currency: 'ILS',
  // Guests and free accounts: web players only.
  free: { players: 20, phone: false },
  // Membership: bigger games with phone call-in, for one prepaid month.
  member: { players: 50, phone: true, price: 49, days: 30 },
  // One-time pass for one game: unlocks more players and the phone line.
  passes: [
    { id: 'p50', players: 50, price: 39 },
    { id: 'p100', players: 100, price: 69 },
    { id: 'p150', players: 150, price: 99 },
    { id: 'p200', players: 200, price: 129 }
  ],
  passDays: 3,
  memberDiscountPercent: 30
};
export const MAX_PLAYERS = 200;

export function cleanPricing(input) {
  const money = (v, fallback) => { const n = Math.round(Number(v) * 100) / 100; return Number.isFinite(n) && n >= 0 && n <= 100000 ? n : fallback; };
  const players = (v, fallback) => { const n = Math.trunc(Number(v)); return n >= 1 && n <= MAX_PLAYERS ? n : fallback; };
  const d = DEFAULT_PRICING, i = input && typeof input === 'object' ? input : {};
  const passes = Array.isArray(i.passes) && i.passes.length ? i.passes.slice(0, 6) : d.passes;
  return {
    currency: /^[A-Z]{3}$/.test(i.currency ?? '') ? i.currency : d.currency,
    free: { players: players(i.free?.players, d.free.players), phone: false },
    member: { players: players(i.member?.players, d.member.players), phone: true, price: money(i.member?.price, d.member.price), days: players(i.member?.days, d.member.days) },
    passes: passes.map((p, index) => ({ id: /^[a-z0-9]{1,12}$/.test(p?.id ?? '') ? p.id : `p${index + 1}`, players: players(p?.players, 50), price: money(p?.price, 0) })),
    passDays: Math.min(30, Math.max(1, Math.trunc(Number(i.passDays)) || d.passDays)),
    memberDiscountPercent: Math.min(90, Math.max(0, Math.trunc(Number(i.memberDiscountPercent ?? d.memberDiscountPercent)) || 0))
  };
}

export function passPrice(pricing, pass, isMember) {
  const price = isMember ? pass.price * (100 - pricing.memberDiscountPercent) / 100 : pass.price;
  return Math.round(price * 100) / 100;
}

// What one game may use right now.
//   owner: 'admin' (games made with the site password, like rosenthal) -> everything
//   a member's game -> member limits; any game with a live pass -> the pass
export function entitlement(pricing, game, user, now = Date.now()) {
  if (game.owner === 'admin') return { players: MAX_PLAYERS, phone: true, reason: 'admin' };
  let best = { players: pricing.free.players, phone: false, reason: 'free' };
  if (game.owner !== 'guest' && user && user.memberUntil > now) best = { players: pricing.member.players, phone: true, reason: 'member' };
  if (game.pass && game.pass.until > now && game.pass.players >= best.players) best = { players: game.pass.players, phone: true, reason: 'pass', until: game.pass.until };
  if (game.owner !== 'guest' && user?.isAdmin) best = { players: MAX_PLAYERS, phone: true, reason: 'admin' };
  return best;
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
