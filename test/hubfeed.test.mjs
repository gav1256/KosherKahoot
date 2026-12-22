import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_FINANCE, cleanFinance, monthReport, orderFee } from '../cloud/finance.mjs';
import { feedMonth, providerOf, cleanFeedback, feedSubmission, hubFeed, HUB_FEED_VERSION, customerCounts, fullyRefunded } from '../cloud/hubfeed.mjs';

const s = cleanFinance(DEFAULT_FINANCE);

test('a hub month carries the money report and splits orders by payment provider', () => {
  const orders = [
    { kind: 'pass', players: 100, amount: 99, fee: 5.5, refunded: 0, provider: 'paypal' },
    { kind: 'member', amount: 69, fee: 2, refunded: 10, provider: 'stripe' },
    { kind: 'minutes', amount: 45, fee: null, refunded: 0 }
  ];
  const report = monthReport('2026-11', { orders, expenses: [{ amount: 20, currency: 'ILS' }], phoneSeconds: 120 * 60 }, s);
  const m = feedMonth(report, { orders: orders.map(o => ({ ...o, feeCounted: orderFee(o, s).fee })), activity: { games: 4, lobbies: 9 }, signups: 3 });
  assert.equal(m.month, '2026-11');
  assert.equal(m.gross, 213); assert.equal(m.refunds, 10); assert.equal(m.fees, report.fees);
  assert.equal(m.vat, null);
  assert.equal(m.costs, Math.round((report.conversion + report.expenses) * 100) / 100);
  assert.equal(m.active_users, 4); assert.equal(m.sessions, 9); assert.equal(m.signups, 3); assert.equal(m.paying_customers, 3);
  assert.deepEqual(Object.keys(m.by_provider).sort(), ['paypal', 'stripe']);
  assert.equal(m.by_provider.paypal.orders, 2);
  assert.equal(m.by_provider.stripe.refunds, 10);
  const feeSum = Object.values(m.by_provider).reduce((a, p) => a + p.fees, 0);
  assert.ok(Math.abs(feeSum - report.fees) < 0.02);
});

test('an unknown or missing provider counts as PayPal', () => {
  assert.equal(providerOf({}), 'paypal');
  assert.equal(providerOf({ provider: 'Bit' }), 'bit');
  assert.equal(providerOf({ provider: 'no spaces allowed' }), 'paypal');
});

test('feedback is cleaned and shown without email addresses', () => {
  assert.deepEqual(cleanFeedback({ kind: 'nope', text: '  hello \n there ', name: ' Dov ' }), { kind: 'suggestion', text: 'hello there', name: 'Dov' });
  assert.equal(cleanFeedback({ text: 'x'.repeat(2000) }).text.length, 1000);
  const f = feedSubmission({ source: 'feedback', id: 'abcd-1234', kind: 'bug', text: 'It broke', name: '', created_at: Date.UTC(2026, 10, 3) });
  assert.deepEqual(f, { id: 'kavpop-f-abcd-1234', date: '2026-11-03', kind: 'bug', text: 'It broke', from_user: 'user #abcd' });
  const q = feedSubmission({ id: 'q1', slug: 'party', author: '', data: JSON.stringify({ text: 'Who?' }), created_at: Date.UTC(2026, 11, 1) });
  assert.equal(q.kind, 'quiz question'); assert.equal(q.text, 'Who?'); assert.equal(q.from_user, 'game party');
});

test('the feed names its format, program and currency', () => {
  const f = hubFeed({ months: [], submissions: [], now: Date.UTC(2026, 11, 16) });
  assert.equal(f.hub, HUB_FEED_VERSION);
  assert.deepEqual(f.program, { id: 'kavpop', name: 'KavPop!' });
  assert.equal(f.currency, 'ILS');
  assert.equal(f.generated_at, '2026-12-16T00:00:00.000Z');
});

test('unique and new customers: accounts counted once, full refunds left out, first payment ever', () => {
  const orders = [
    { user_id: 'a', status: 'paid', amount: 99, refunded: 0 },
    { user_id: 'a', status: 'paid', amount: 45, refunded: 0 },   // same account again
    { user_id: 'b', status: 'refunded', amount: 69, refunded: 10 }, // partly refunded: still a customer
    { user_id: 'c', status: 'refunded', amount: 69, refunded: 69 }, // refunded in full: not counted
    { user_id: 'd', status: 'paid-not-given', amount: 45, refunded: 0 }
  ];
  assert.equal(fullyRefunded(orders[3]), true);
  assert.equal(fullyRefunded(orders[2]), false);
  // a paid before this month; b, d paid first this month; c's only payment was refunded.
  const firstPaid = new Map([['a', '2026-10'], ['b', '2026-11'], ['d', '2026-11']]);
  assert.deepEqual(customerCounts(orders, firstPaid, '2026-11'), { unique: 3, new: 2 });
  assert.deepEqual(customerCounts([], firstPaid, '2026-11'), { unique: 0, new: 0 });

  const report = monthReport('2026-11', { orders, expenses: [], phoneSeconds: 0 }, s);
  const m = feedMonth(report, { orders, customers: customerCounts(orders, firstPaid, '2026-11') });
  assert.equal(m.paying_customers, 5); // paid orders, unchanged
  assert.equal(m.unique_customers, 3);
  assert.equal(m.new_customers, 2);
  assert.equal('unique_visitors' in m, false); // daily salt: can't tell people apart for a month
  assert.equal('unique_customers' in feedMonth(report, { orders }), false);
});
