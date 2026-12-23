// Tax pack (cloud/tax.mjs): Schedule C lines, quarters, deadlines, CSV and PDF,
// and the admin endpoints on the Node server.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DEFAULT_FINANCE, cleanFinance, monthReport } from '../cloud/finance.mjs';
import { taxYear, cleanBusiness, cleanEntry, businessDay, quarterDue, deadlines, taxCsv, taxPdf, rateFor } from '../cloud/tax.mjs';

const s = cleanFinance({ ...DEFAULT_FINANCE, conversionPercent: 0, fixed: [] });
const biz = cleanBusiness({ formed: '2026-12-16', ein: '123456789', owner: 'Test Owner' });
const at = (y, m, d = 10) => Date.UTC(y, m - 1, d);
const entry = (category, amount, currency, day, extra = {}) => ({ id: `e-${category}-${day}`, ...cleanEntry({ category, amount, currency, day, ...extra }) });

test('business details are cleaned; SSN-like or bad values are dropped', () => {
  assert.equal(biz.legalName, 'Kav LLC');
  assert.equal(biz.ein, '12-3456789');
  assert.equal(cleanBusiness({ filingId: ' 2026-002160984 ' }).filingId, '2026-002160984');
  assert.equal(cleanBusiness({ ein: '123-45-6789' }).ein, '');
  assert.equal(cleanBusiness({ formed: '2026-13-40' }).formed, '');
  assert.equal(cleanBusiness({ legalName: '' }).legalName, '');
});

test('entries need a known category and a positive amount', () => {
  assert.throws(() => cleanEntry({ category: 'nope', amount: 5 }), /category/);
  assert.throws(() => cleanEntry({ category: 'ads', amount: -5 }), /amount/);
  const p = cleanEntry({ category: 'us-estimate', amount: 100, currency: 'USD', day: '2027-01-15', taxYear: 2026 });
  assert.equal(p.kind, 'payment'); assert.equal(p.tax_year, 2026); assert.equal(p.month, '2027-01');
  assert.equal(cleanEntry({ category: 'ads', amount: 5, day: '2026-03-02' }).tax_year, null);
});

test('a year in Schedule C lines and quarters', () => {
  const orders = [
    { id: 'o1', kind: 'pass', players: 100, amount: 345.1, currency: 'ILS', fee: 17.255, refunded: 0, paid_at: at(2025, 2) },
    { id: 'o2', kind: 'member', amount: 69.02, currency: 'ILS', fee: null, refunded: 69.02, paid_at: at(2025, 5) }
  ];
  const entries = [
    entry('startup', 153, 'USD', '2025-01-05'),
    entry('phone', 20, 'USD', '2025-02-01'),
    entry('meals', 40, 'USD', '2025-07-01'),
    entry('sales', 100, 'USD', '2025-10-01', { biz: 'callkav' }),
    { id: 'old', month: '2025-03', category: 'My own words', note: '', amount: 10, currency: 'USD', kind: 'expense' },
    entry('us-estimate', 50, 'USD', '2025-04-15', { taxYear: 2025 })
  ];
  const p = taxYear(2025, { orders, entries, phone: [{ month: '2025-02', seconds: 6000 }] }, s, biz, at(2026, 6));
  assert.equal(p.rate, 3.451); assert.equal(p.rateSource, 'irs'); assert.equal(p.months, 12);
  const L = k => p.lines.find(l => l.line === k);
  assert.equal(L('1').usd, Math.round(((345.1 + 69.02) / 3.451 + 100) * 100) / 100);
  assert.equal(L('2').usd, 20);
  assert.equal(L('10').usd, 5); // the real fee only; the fully refunded order with no fee costs nothing
  assert.equal(L('24b').usd, 20); // half of the meal
  // Real Telnyx bills replace the phone estimate; old free-text categories land in line 27a by name.
  assert.ok(!L('27a').items.some(i => i.estimated));
  assert.ok(L('27a').items.some(i => i.name === 'My own words' && i.usd === 10));
  assert.equal(L('27a').usd, 153 + 20 + 10);
  assert.equal(p.grossIncome, Math.round((L('1').usd - 20) * 100) / 100);
  assert.equal(p.totalExpenses, 5 + 20 + 183);
  assert.equal(p.net, Math.round((p.grossIncome - p.totalExpenses) * 100) / 100);
  assert.equal(p.paid.us, 50); assert.equal(p.payments.length, 1);
  assert.equal(p.quarters.length, 4);
  assert.equal(p.quarters[0].months, '1-3'); assert.equal(p.quarters[1].months, '4-5');
  assert.ok(Math.abs(p.quarters.reduce((t, q) => t + q.net, 0) - p.net) < 0.05);
  assert.equal(p.quarters[0].due, '2025-04-15');
  assert.equal(p.estimate.seTax, 0); // under $400 of self-employment earnings
});

test('estimates: phone from minutes, conversion, monthly costs from the start date', () => {
  const t = cleanFinance({ ...DEFAULT_FINANCE, conversionPercent: 3.5, fixed: [{ name: 'Numbers', amount: 2, currency: 'USD' }] });
  const orders = [{ id: 'o', kind: 'pass', players: 50, amount: 200, currency: 'ILS', fee: 10, refunded: 0, paid_at: at(2026, 12, 2) }];
  const p = taxYear(2026, { orders, entries: [], phone: [{ month: '2026-12', seconds: 600 }] }, t, biz, at(2026, 12, 16));
  assert.equal(p.rateSource, 'guess'); assert.equal(p.months, 12);
  assert.deepEqual(p.estimates.sort(), ['fixed', 'fx', 'phone']);
  const items = p.lines.find(l => l.line === '27a').items;
  assert.equal(items.find(i => i.name.startsWith('Numbers')).usd, 2); // December only: formed 2026-12-16
  assert.ok(items.find(i => i.name.startsWith('Phone calls')).estimated);
  // A real bill replaces that month's estimate only; CallKav's phone bill replaces nothing.
  const months = [{ month: '2025-01', seconds: 6000 }, { month: '2025-02', seconds: 6000 }];
  const phoneCount = bill => taxYear(2025, { orders: [], entries: [bill], phone: months }, t, biz, at(2026, 6)).lines.find(l => l.line === '27a').items.find(i => i.name.startsWith('Phone calls'))?.count;
  assert.equal(phoneCount(entry('phone', 10, 'USD', '2025-02-01')), 1);
  assert.equal(phoneCount(entry('phone', 10, 'USD', '2025-02-01', { biz: 'callkav' })), 2);
  // A loss below $400 of self-employment earnings has no SE tax.
  assert.equal(taxYear(2026, { orders: [], entries: [], phone: [] }, t, biz, at(2026, 12, 16)).estimate.seTax, 0);
  assert.equal(rateFor(2026, cleanFinance({ ...t, yearRates: { 2026: 3.6 } })).source, 'yours');
});

test('Stripe sales: own name, own fee estimate, no PayPal conversion', () => {
  const t = cleanFinance({ ...DEFAULT_FINANCE, fixed: [] });
  const orders = [{ id: 'a', provider: 'stripe', kind: 'pass', players: 100, amount: 100, currency: 'ILS', fee: null, refunded: 0, paid_at: at(2025, 2) }];
  const p = taxYear(2025, { orders, entries: [], phone: [] }, t, biz, at(2026, 6));
  assert.equal(p.lines.find(l => l.line === '1').items[0].name, 'KavPop! sales (Stripe)');
  assert.equal(p.lines.find(l => l.line === '10').items[0].name, 'Stripe fees');
  assert.equal(p.lines.find(l => l.line === '27a').usd, 0);
});

test('sales in dollars and pounds in the tax pack', () => {
  const t = cleanFinance({ ...DEFAULT_FINANCE, fixed: [], usdPerGbp: 1.25, conversionPercent: 10 });
  const orders = [
    { id: 'a', provider: 'paypal', kind: 'pass', players: 100, amount: 30, currency: 'USD', fee: 2, refunded: 0, paid_at: at(2025, 2) },
    { id: 'b', provider: 'paypal', kind: 'pass', players: 100, amount: 24, currency: 'GBP', fee: 4, refunded: 0, paid_at: at(2025, 2) }];
  const p = taxYear(2025, { orders, entries: [], phone: [] }, t, biz, at(2026, 6)), usd = line => p.lines.find(l => l.line === line).usd;
  assert.deepEqual([usd('1'), usd('10'), usd('27a')], [60, 7, 2.5]);
  assert.match(taxCsv(p, biz, { orders, entries: [] }, t), /1\.25 USD per GBP/);
});

test('the monthly report uses real phone bills instead of the estimate', () => {
  const r = monthReport('2026-12', { orders: [], expenses: [{ category: 'phone', amount: 10, currency: 'ILS' }], phoneSeconds: 6000 }, s);
  assert.equal(r.phone, 0); assert.equal(r.manual, 10); assert.ok(r.phoneBills);
});

test('deadlines move past weekends and holidays', () => {
  assert.equal(businessDay('2028-01-15'), '2028-01-18'); // Saturday, then MLK Day
  assert.equal(businessDay('2027-04-15'), '2027-04-15');
  assert.equal(businessDay('2033-04-15'), '2033-04-18'); // DC Emancipation Day, observed on the Friday
  assert.equal(quarterDue(2027, 3), '2028-01-18');
  const list = deadlines(2026, biz);
  assert.ok(list.some(d => d.date === '2027-06-15' && /Form 1040/.test(d.what)));
  assert.ok(list.some(d => d.date === '2027-12-01' && /annual report/.test(d.what)));
  assert.ok(list.some(d => d.date === '2027-04-15' && /FBAR/.test(d.what)));
  assert.equal(list.at(-1).date, ''); // Israel: ask the accountant
});

test('CSV and PDF for the accountant', () => {
  const orders = [{ id: 'o1', kind: 'pass', players: 100, amount: 99, currency: 'ILS', fee: 5, refunded: 0, paid_at: at(2025, 2), email: '=evil@x' }];
  const entries = [entry('hosting', 12, 'USD', '2025-03-01', { note: 'Oracle, "free"' })];
  const p = taxYear(2025, { orders, entries, phone: [] }, s, biz, at(2026, 6));
  const csv = taxCsv(p, biz, { orders, entries }, s);
  assert.match(csv, /^Kav LLC tax pack 2025/);
  assert.match(csv, /"'=evil@x"/);
  assert.match(csv, /"Oracle, ""free"""/);
  assert.match(csv, /\r\n31,Net profit \(or loss\),,/);
  // A loss stays a number in the spreadsheet; formulas are still blocked.
  const loss = taxYear(2025, { orders: [], entries, phone: [] }, s, biz, at(2026, 6));
  assert.match(taxCsv(loss, biz, { orders: [], entries }, s), /\r\n31,Net profit \(or loss\),,-12\.00,/);
  const pdf = taxPdf(p, biz, { now: at(2026, 6) });
  const raw = pdf.toString('latin1');
  assert.ok(raw.startsWith('%PDF-1.4')); assert.ok(raw.trimEnd().endsWith('%%EOF'));
  assert.match(raw, /\(Kav LLC: tax pack for 2025\)/);
  assert.match(raw, /\/Count [2-9]/);
  // Every xref offset points at its object.
  const xrefAt = Number(raw.match(/startxref\n(\d+)/)[1]);
  const offsets = raw.slice(xrefAt).split('\n').slice(3).filter(l => / 00000 n $/.test(l)).map(l => Number(l.slice(0, 10)));
  offsets.forEach((o, i) => assert.ok(raw.slice(o).startsWith(`${i + 1} 0 obj`), `object ${i + 1}`));
});

test('tax endpoints on the Node server', async () => {
  process.env.MAINT_KEY = 'test-maint-key';
  const { start } = await import('../host/server.mjs');
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kk-tax-'));
  const { server, url } = await start({ port: 0, dataDir });
  const H = { 'x-maint-key': 'test-maint-key', 'content-type': 'application/json' };
  const call = (p, body, method = body ? 'POST' : 'GET') => fetch(url + p, { method, headers: H, body: body && JSON.stringify(body) });
  try {
    assert.equal((await fetch(url + '/api/admin/money/tax?year=2026')).status, 401);
    assert.equal((await call('/api/admin/money/business', { legalName: 'Kav LLC', ein: '12-3456789', formed: '2026-12-16' }, 'PUT')).status, 200);
    assert.equal((await call('/api/admin/money/entries', { category: 'startup', amount: 153, currency: 'USD', day: '2026-12-16' })).status, 201);
    assert.equal((await call('/api/admin/money/entries', { category: 'il-bl', amount: 300, currency: 'ILS', day: '2027-01-10', taxYear: 2026 })).status, 201);
    assert.equal((await call('/api/admin/money/entries', { category: 'bogus', amount: 1 })).status, 400);
    assert.equal((await call('/api/admin/money/year-rate', { year: 2026, rate: 3.6 }, 'PUT')).status, 200);
    const t = await (await call('/api/admin/money/tax?year=2026')).json();
    assert.equal(t.business.ein, '12-3456789');
    assert.equal(t.pack.rate, 3.6);
    assert.equal(t.pack.totalExpenses, 153);
    assert.equal(t.pack.paid.il, Math.round(300 / 3.6 * 100) / 100);
    assert.equal(t.entries.length, 2);
    assert.equal((await call('/api/admin/money/entries', { category: 'hosting', amount: 9, currency: 'USD', day: '2026-12-16', biz: 'callkav' })).status, 201);
    // The monthly Money page shows the expense but not the tax payment.
    const money = await (await call('/api/admin/money?month=2026-12')).json();
    assert.equal(money.expenses.length, 1);
    const pdf = await call('/api/admin/money/tax.pdf?year=2026');
    assert.equal(pdf.headers.get('content-type'), 'application/pdf');
    assert.match(pdf.headers.get('content-disposition'), /Kav-LLC-tax-pack-2026\.pdf/);
    assert.ok((await pdf.arrayBuffer()).byteLength > 2000);
    const csv = await call('/api/admin/money/tax.csv?year=2026');
    assert.match(await csv.text(), /LLC formation/);
    // The backup keeps the entries.
    const backup = await (await call('/api/admin/backup')).text();
    assert.ok(backup.split('\n').some(l => l.includes('"table":"expenses"')));
  } finally { server.close(); }
});
