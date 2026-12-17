import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_FINANCE, cleanFinance, monthReport, ordersCsv, lastMonths, previousMonth, reportText, mimeMessage } from '../cloud/finance.mjs';

const s = cleanFinance({ ...DEFAULT_FINANCE, fixed: [{ name: 'Numbers', amount: 10, currency: 'USD' }] });

test('monthly report math', () => {
  const orders = [
    { kind: 'pass', players: 100, amount: 99, fee: 5.5, refunded: 0 },
    { kind: 'member', amount: 69, fee: null, refunded: 69 },
    { kind: 'minutes', amount: 45, refunded: 0 }
  ];
  const r = monthReport('2026-12', { orders, expenses: [{ amount: 20, currency: 'ILS' }], phoneSeconds: 600 * 60 }, s);
  assert.equal(r.gross, 213); assert.equal(r.refunds, 69); assert.equal(r.revenue, 144);
  // 5.5 reported + one estimate (4.99% + 1.2); the fully refunded order with no fee costs nothing
  const est = n => Math.round((n * 0.0499 + 1.2) * 100) / 100;
  assert.equal(r.fees, Math.round((5.5 + est(45)) * 100) / 100);
  assert.ok(r.feesEstimated);
  assert.equal(r.conversion, Math.round((144 - r.fees) * 0.035 * 100) / 100);
  assert.equal(r.phoneMinutes, 600); assert.equal(r.phone, 19.8);
  assert.equal(r.fixed, 37); assert.equal(r.manual, 20);
  const net = 144 - r.fees - r.conversion - 19.8 - 37 - 20;
  assert.ok(Math.abs(r.net - net) < 0.02);
  assert.ok(Math.abs(r.selfEmployment - Math.max(0, net) * 0.9235 * 0.153) < 0.02);
  assert.ok(Math.abs(r.incomeTax - Math.max(0, net) * 0.12) < 0.02);
  assert.ok(Math.abs(r.afterTax - (r.net - r.taxes)) < 0.02);
  assert.deepEqual(Object.keys(r.products).sort(), ['member', 'minutes', 'pass100']);
});

test('other income tax (e.g. Israel) is added to the set-aside', () => {
  const t = cleanFinance({ ...s, otherTaxPercent: 10 });
  const r = monthReport('2026-12', { orders: [{ kind: 'pass', players: 100, amount: 1000, fee: 50, refunded: 0 }], expenses: [], phoneSeconds: 0 }, t);
  const profit = Math.max(0, r.net);
  assert.ok(Math.abs(r.otherTax - profit * 0.1) < 0.02);
  assert.ok(Math.abs(r.taxes - (r.selfEmployment + r.incomeTax + r.otherTax)) < 0.02);
  assert.ok(reportText(r, 'https://kavpop.com').text.includes('Israel'));
});

test('a loss has no tax', () => {
  const r = monthReport('2026-12', { orders: [], expenses: [{ amount: 50, currency: 'ILS' }], phoneSeconds: 0 }, s);
  assert.ok(r.net < 0); assert.equal(r.taxes, 0);
});

test('months, CSV and email', () => {
  assert.deepEqual(lastMonths(3, Date.UTC(2027, 0, 10)), ['2026-11', '2026-12', '2027-01']);
  assert.equal(previousMonth(Date.UTC(2027, 0, 1, 7)), '2026-12');
  const csv = ordersCsv([{ id: 'o1', status: 'paid', amount: 69, currency: 'ILS', kind: 'member', created_at: 0, paid_at: 0, email: '=evil', fee: 3 }], s);
  assert.match(csv, /"'=evil"/);
  assert.match(csv.split('\r\n')[1], /,66,paypal$/);
  const r = monthReport('2026-12', { orders: [], expenses: [], phoneSeconds: 0 }, s);
  const mail = reportText(r, 'https://kavpop.com');
  assert.match(mail.subject, /December 2026/);
  const raw = mimeMessage({ from: 'reports@kavpop.com', to: 'x@example.com', ...mail });
  assert.match(raw, /multipart\/alternative/);
});
