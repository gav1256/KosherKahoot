// The business dashboard hub feed (format 1): KavPop! works out its own monthly figures and hands them to the
// owner's dashboard, which adds up every program and works out tax and maaser for the business as a whole.
// Every amount is in shekels (the price currency). See HUB.md.
//
// Payment provider: each order says which provider took it (orders.provider, 'paypal' when not set), so a new way
// to pay shows up in by_provider with no change here.

export const HUB_FEED_VERSION = 1;
export const PROGRAM = { id: 'kavpop', name: 'KavPop!' };
export const FEEDBACK_KINDS = ['suggestion', 'bug', 'question', 'feedback'];

const round = n => Math.round(n * 100) / 100;

// One month for the dashboard, from the money page's report (cloud/finance.mjs) and the month's own counts.
// report: monthReport(); orders: the month's paid orders, each with its fee as the report counted it;
// activity: { games, lobbies } (games that opened a lobby, lobbies opened); signups: new accounts;
// customers: { unique, new } from customerCounts(), left out of the month when not given.
export function feedMonth(report, { orders = [], activity = {}, signups = 0, customers } = {}) {
  const byProvider = {};
  for (const o of orders) {
    const p = providerOf(o);
    byProvider[p] = byProvider[p] ?? { orders: 0, gross: 0, refunds: 0, fees: 0 };
    byProvider[p].orders++;
    byProvider[p].gross += Number(o.amount) || 0;
    byProvider[p].refunds += Number(o.refunded) || 0;
    byProvider[p].fees += Number(o.feeCounted) || 0;
  }
  for (const p of Object.values(byProvider)) for (const k of ['gross', 'refunds', 'fees']) p[k] = round(p[k]);
  return {
    month: report.month,
    gross: report.gross,
    refunds: report.refunds,
    // KavPop! prices are not split into VAT here: the dashboard works it out from its own VAT setting.
    vat: null,
    // What the payment providers kept, then everything else the month cost: currency conversion, phone minutes,
    // fixed monthly costs and other expenses entered on the money page.
    fees: report.fees,
    costs: round(report.conversion + report.expenses),
    active_users: activity.games ?? 0,
    sessions: activity.lobbies ?? 0,
    signups,
    paying_customers: report.sales,
    ...(customers ? { unique_customers: customers.unique, new_customers: customers.new } : {}),
    // unique_visitors is left out on purpose: the site's visitor count (cloud/stats.mjs) uses a salt that changes
    // every day, so the same person can't be recognised across a month, and a sum of daily counts would be wrong.
    phone_minutes: report.phoneMinutes,
    by_provider: byProvider
  };
}

// A payment refunded in full is not a payment for the customer counts.
export const fullyRefunded = o => o?.status === 'refunded' && (Number(o.refunded) || 0) >= (Number(o.amount) || 0);

// Different accounts that paid in the month (however many orders each made), and how many of them paid for the
// first time ever. orders: the month's paid orders; firstPaid: Map of account id -> month (YYYY-MM) of its first
// payment ever (fully refunded payments not counted), month: the month being counted.
export function customerCounts(orders, firstPaid, month) {
  const who = new Set(orders.filter(o => o.user_id && !fullyRefunded(o)).map(o => o.user_id));
  let fresh = 0;
  for (const uid of who) if (firstPaid.get(uid) === month) fresh++;
  return { unique: who.size, new: fresh };
}

export function providerOf(order) {
  const p = String(order?.provider ?? '').trim().toLowerCase();
  return /^[a-z0-9_-]{1,32}$/.test(p) ? p : 'paypal';
}

// A suggestion, bug report, question or note sent from the site.
export function cleanFeedback(input) {
  const i = input && typeof input === 'object' ? input : {};
  const kind = FEEDBACK_KINDS.includes(i.kind) ? i.kind : 'suggestion';
  const text = String(i.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 1000);
  const name = String(i.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
  return { kind, text, name };
}

// Submissions as the dashboard's inbox shows them: no email addresses, only a first name or a short id.
export function feedSubmission(row) {
  if (row.source === 'feedback') {
    return { id: `kavpop-f-${row.id}`, date: new Date(row.created_at).toISOString().slice(0, 10), kind: row.kind, text: row.text, from_user: row.name || `user #${String(row.id).slice(0, 4)}` };
  }
  const q = (() => { try { return JSON.parse(row.data); } catch { return {}; } })();
  const text = String(q.text || q.textHe || '').slice(0, 300);
  return { id: `kavpop-q-${row.id}`, date: new Date(row.created_at).toISOString().slice(0, 10), kind: 'quiz question', text, from_user: String(row.author || '').slice(0, 60) || `game ${row.slug}` };
}

export function hubFeed({ months, submissions, now = Date.now() }) {
  return { hub: HUB_FEED_VERSION, program: PROGRAM, currency: 'ILS', generated_at: new Date(now).toISOString(), months, submissions };
}
