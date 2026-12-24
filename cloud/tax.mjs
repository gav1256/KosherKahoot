// Tax pack: one tax year of the business, laid out the way the accountant needs it
// (IRS Schedule C lines, quarters for estimated tax, deadlines, documents).
// It is information for the accountant, not tax advice: the estimates use the
// rates on the admin page, and the accountant decides the real figures.
import { orderFee, providerOf } from './finance.mjs';
import { makePdf } from './pdf.mjs';

// Schedule C (Form 1040) lines used here.
export const LINES = {
  1: 'Gross receipts or sales', 2: 'Returns and allowances', 6: 'Other income',
  8: 'Advertising', 10: 'Commissions and fees', 11: 'Contract labor', 13: 'Depreciation and section 179',
  15: 'Insurance', 17: 'Legal and professional services', 18: 'Office expense', 22: 'Supplies',
  23: 'Taxes and licenses', '24a': 'Travel', '24b': 'Deductible meals', '27a': 'Other expenses (listed in Part V)'
};
const EXPENSE_LINES = ['8', '10', '11', '13', '15', '17', '18', '22', '23', '24a', '24b', '27a'];

// What an entry on the admin page can be. kind: expense, income or payment (tax already paid).
export const CATEGORIES = [
  { key: 'phone', kind: 'expense', line: '27a', name: 'Phone service (Telnyx bills)', he: 'שירות טלפון (חשבוניות Telnyx)' },
  { key: 'hosting', kind: 'expense', line: '27a', name: 'Hosting and servers', he: 'אחסון ושרתים' },
  { key: 'software', kind: 'expense', line: '27a', name: 'Software and subscriptions', he: 'תוכנות ומנויים' },
  { key: 'domain', kind: 'expense', line: '27a', name: 'Domains and email', he: 'דומיינים ומייל' },
  { key: 'ads', kind: 'expense', line: '8', name: 'Advertising', he: 'פרסום' },
  { key: 'fees', kind: 'expense', line: '10', name: 'Bank and payment fees', he: 'עמלות בנק ותשלומים' },
  { key: 'fx', kind: 'expense', line: '27a', name: 'Currency conversion (actual, from PayPal)', he: 'המרת מטבע (בפועל)' },
  { key: 'contract', kind: 'expense', line: '11', name: 'Contract labor (freelancers)', he: 'פרילנסרים' },
  { key: 'legal', kind: 'expense', line: '17', name: 'Accountant, lawyer, registered agent', he: 'רואה חשבון, עו"ד, סוכן רשום' },
  { key: 'licenses', kind: 'expense', line: '23', name: 'State fees and licenses (e.g. Wyoming annual report)', he: 'אגרות מדינה ורישיונות' },
  { key: 'startup', kind: 'expense', line: '27a', name: 'LLC formation and start-up costs', he: 'הקמת החברה' },
  { key: 'office', kind: 'expense', line: '18', name: 'Office expense', he: 'הוצאות משרד' },
  { key: 'supplies', kind: 'expense', line: '22', name: 'Supplies', he: 'ציוד מתכלה' },
  { key: 'equipment', kind: 'expense', line: '13', name: 'Equipment (computer, phone)', he: 'ציוד (מחשב, טלפון)' },
  { key: 'insurance', kind: 'expense', line: '15', name: 'Insurance', he: 'ביטוח' },
  { key: 'travel', kind: 'expense', line: '24a', name: 'Travel', he: 'נסיעות' },
  { key: 'meals', kind: 'expense', line: '24b', name: 'Business meals (50% counts)', he: 'ארוחות עסקיות (50%)' },
  { key: 'other', kind: 'expense', line: '27a', name: 'Other expense', he: 'הוצאה אחרת' },
  { key: 'sales', kind: 'income', line: '1', name: 'Other sales (e.g. CallKav)', he: 'מכירות אחרות (למשל CallKav)' },
  { key: 'otherincome', kind: 'income', line: '6', name: 'Other business income', he: 'הכנסה עסקית אחרת' },
  { key: 'us-estimate', kind: 'payment', name: 'US estimated tax paid (1040-ES)', he: 'מקדמת מס בארה"ב' },
  { key: 'us-state', kind: 'payment', name: 'US state tax paid', he: 'מס מדינה בארה"ב' },
  { key: 'il-advance', kind: 'payment', name: 'Israel tax advance paid (mikdamot)', he: 'מקדמות מס הכנסה' },
  { key: 'il-bl', kind: 'payment', name: 'Bituach Leumi paid', he: 'ביטוח לאומי' }
];
const CATEGORY = Object.fromEntries(CATEGORIES.map(c => [c.key, c]));
// Older entries have free text as their category: they count as "Other expense".
export const categoryOf = key => CATEGORY[key] ?? CATEGORY.other;
export const BUSINESSES = { kavpop: 'KavPop!', callkav: 'CallKav', shared: 'Shared (both)' };

// The IRS yearly average rate, shekels per dollar (irs.gov "Yearly average currency exchange rates").
export const IRS_ILS_PER_USD = { 2023: 3.687, 2024: 3.701, 2025: 3.451 };

export const DEFAULT_BUSINESS = {
  legalName: 'Kav LLC', state: 'Wyoming',
  entityType: "Single-member LLC, disregarded entity: its profit goes on the owner's Form 1040, Schedule C",
  owner: '', ein: '', filingId: '', address: '', formed: '', started: '',
  method: 'Cash', businessCode: '',
  description: 'Online quiz game platform (KavPop!) and AI phone services (CallKav)',
  accountant: '', notes: ''
};
const PROVIDER = { stripe: 'Stripe', paypal: 'PayPal' };
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
const date = v => /^\d{4}-\d{2}-\d{2}$/.test(v ?? '') && !Number.isNaN(Date.parse(v)) ? v : '';
export function cleanBusiness(input) {
  const i = input && typeof input === 'object' ? input : {}, d = DEFAULT_BUSINESS;
  const has = k => i[k] !== undefined;
  return {
    legalName: has('legalName') ? text(i.legalName, 80) : d.legalName, state: has('state') ? text(i.state, 40) : d.state,
    entityType: has('entityType') ? text(i.entityType, 160) : d.entityType,
    owner: text(i.owner, 80), ein: /^\d{2}-?\d{7}$/.test(text(i.ein, 10)) ? text(i.ein, 10).replace(/^(\d{2})-?/, '$1-') : '',
    filingId: text(i.filingId, 40), address: text(i.address, 200), formed: date(i.formed), started: date(i.started),
    method: i.method === 'Accrual' ? 'Accrual' : 'Cash', businessCode: /^\d{6}$/.test(text(i.businessCode, 6)) ? text(i.businessCode, 6) : '',
    description: has('description') ? text(i.description, 160) : d.description,
    accountant: text(i.accountant, 120), notes: text(i.notes, 1000)
  };
}

export function cleanEntry(input, now = Date.now()) {
  const c = CATEGORY[input?.category];
  if (!c) throw new Error('Pick a category.');
  const day = date(input.day) || new Date(now).toISOString().slice(0, 10);
  const amount = Math.round(Number(input.amount) * 100) / 100;
  if (!(Number.isFinite(amount) && amount > 0 && amount <= 1e6)) throw new Error('Enter an amount.');
  const taxYear = Number(input.taxYear);
  return {
    month: day.slice(0, 7), day, category: c.key, kind: c.kind, note: text(input.note, 200), amount,
    currency: input.currency === 'ILS' ? 'ILS' : 'USD', biz: BUSINESSES[input.biz] ? input.biz : 'kavpop',
    tax_year: c.kind === 'payment' ? (Number.isInteger(taxYear) && taxYear >= 2000 && taxYear <= 2100 ? taxYear : Number(day.slice(0, 4))) : null
  };
}

const round = n => Math.round(n * 100) / 100;
export const rateFor = (year, s) => {
  const own = Number(s.yearRates?.[year]);
  if (own > 0) return { rate: own, source: 'yours' };
  if (IRS_ILS_PER_USD[year]) return { rate: IRS_ILS_PER_USD[year], source: 'irs' };
  return { rate: s.ilsPerUsd, source: 'guess' };
};

// Deadlines move to the next business day after a weekend or a federal holiday that falls on one of them.
function nthMonday(y, m, n) { const first = new Date(Date.UTC(y, m, 1)).getUTCDay(); return 1 + ((8 - first) % 7) + 7 * (n - 1); }
function holiday(d) {
  const y = d.getUTCFullYear(), m = d.getUTCMonth(), day = d.getUTCDate(), wd = d.getUTCDay();
  if (m === 0 && day === nthMonday(y, 0, 3)) return true; // Martin Luther King Jr. Day
  if (m === 3 && (day === 16 || day === 17 && wd === 1 || day === 15 && wd === 5)) return true; // Emancipation Day (DC)
  if (m === 9 && day === nthMonday(y, 9, 2)) return true; // Columbus Day
  return false;
}
export function businessDay(iso) {
  const d = new Date(`${iso}T12:00:00Z`);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6 || holiday(d)) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

const QUARTERS = [[1, 3], [4, 5], [6, 8], [9, 12]]; // the IRS "quarters" for estimated tax are uneven
export function quarterDue(year, q) { return businessDay([`${year}-04-15`, `${year}-06-15`, `${year}-09-15`, `${year + 1}-01-15`][q]); }

// Turns an amount into dollars: shekels at the year's rate, pounds at the rate in the settings.
const usdAt = (rate, s) => (amount, currency) => currency === 'USD' ? amount : currency === 'GBP' ? amount * s.usdPerGbp : amount / rate;
const saleCurrency = o => ['USD', 'GBP'].includes(o.currency) ? o.currency : 'ILS';

// orders: paid orders of the year; entries: expense/income rows of the year and payment rows for the year;
// phone: [{ month, seconds }] for the year.
export function taxYear(year, { orders, entries, phone }, s, biz, now = Date.now()) {
  const { rate, source } = rateFor(year, s);
  const usd = usdAt(rate, s);
  const lastMonth = Math.min(12, year < new Date(now).getUTCFullYear() ? 12 : year > new Date(now).getUTCFullYear() ? 0 : new Date(now).getUTCMonth() + 1);
  const startIso = biz.started || biz.formed;
  const activity = [...orders.map(o => new Date(o.paid_at).getUTCMonth() + 1), ...entries.filter(e => e.kind !== 'payment').map(e => Number(e.month.slice(5)))];
  const firstMonth = startIso ? (Number(startIso.slice(0, 4)) < year ? 1 : Number(startIso.slice(0, 4)) > year ? 13 : Number(startIso.slice(5, 7))) : (activity.length ? Math.min(...activity) : 13);

  const lines = Object.fromEntries([...Object.keys(LINES)].map(k => [k, { line: k, name: LINES[k], usd: 0, items: [] }]));
  const byMonth = Array.from({ length: 13 }, () => ({ income: 0, refunds: 0, expenses: 0 }));
  const add = (line, name, amountUsd, month, { estimated = false, note = '', count = 1 } = {}) => {
    const L = lines[line];
    L.usd += amountUsd;
    const item = L.items.find(i => i.name === name && i.estimated === estimated);
    if (item) { item.usd += amountUsd; item.count += count; } else L.items.push({ name, usd: amountUsd, estimated, note, count });
    if (line === '1' || line === '6') byMonth[month].income += amountUsd;
    else if (line === '2') byMonth[month].refunds += amountUsd;
    else byMonth[month].expenses += amountUsd;
  };

  let feesEstimated = false;
  for (const o of orders) {
    const m = new Date(o.paid_at).getUTCMonth() + 1, cur = saleCurrency(o);
    add('1', `KavPop! sales (${PROVIDER[providerOf(o)]})`, usd(o.amount, cur), m);
    if (o.refunded) add('2', 'KavPop! refunds', usd(o.refunded, cur), m);
    const f = orderFee(o, s); feesEstimated ||= f.estimated;
    if (f.fee) add('10', `${PROVIDER[providerOf(o)]} fees`, usd(f.fee, cur), m, { estimated: f.estimated });
  }
  const payments = [];
  // Months with real KavPop! bills need no estimate (CallKav's own phone bill says nothing about KavPop! calls).
  const actual = { phone: new Set(), fx: new Set() };
  for (const e of entries) {
    const c = categoryOf(e.category), m = Number(e.month.slice(5));
    if (e.kind === 'payment' || c.kind === 'payment') { payments.push({ day: e.day ?? `${e.month}-01`, name: c.name, note: e.note, amount: e.amount, currency: e.currency, usd: round(usd(e.amount, e.currency)), category: c.key }); continue; }
    if (e.biz !== 'callkav') actual[c.key]?.add(m);
    const value = usd(e.amount, e.currency);
    if (c.key === 'meals') add('24b', c.name, value * 0.5, m, { note: '50% of what was paid' });
    else add(c.line, CATEGORY[e.category] ? c.name : (e.category || c.name), value, m);
  }
  // Estimates, only for months where no real bill was entered.
  const estimates = [];
  for (const p of phone) {
    const m = Number(p.month.slice(5)), minutes = Math.round(p.seconds / 60);
    if (!minutes || actual.phone.has(m)) continue;
    add('27a', 'Phone calls (from caller-minutes)', usd(minutes * s.phoneCostPerMinute, 'ILS'), m, { estimated: true });
    estimates.push('phone');
  }
  for (const f of s.fixed) {
    if (!f.amount) continue;
    for (let m = Math.max(1, firstMonth); m <= lastMonth; m++) {
      if (actual.phone.has(m) && /telnyx|phone|טלפון/i.test(f.name)) continue;
      add('27a', `${f.name} (monthly cost from settings)`, usd(f.amount, f.currency), m, { estimated: true });
      estimates.push('fixed');
    }
  }
  // Only PayPal's shekel and pound balances are converted later; Stripe's fee already includes it.
  const paypal = orders.filter(o => providerOf(o) === 'paypal' && o.currency !== 'USD');
  for (let m = 1; m <= 12; m++) {
    if (actual.fx.has(m) || !s.conversionPercent) continue;
    const net = paypal.filter(o => new Date(o.paid_at).getUTCMonth() + 1 === m).reduce((t, o) => t + usd(o.amount - (o.refunded ?? 0) - orderFee(o, s).fee, saleCurrency(o)), 0);
    if (net <= 0) continue;
    add('27a', `PayPal currency conversion (${s.conversionPercent}%)`, net * s.conversionPercent / 100, m, { estimated: true });
    estimates.push('fx');
  }

  for (const L of Object.values(lines)) { L.usd = round(L.usd); for (const i of L.items) i.usd = round(i.usd); }
  const grossIncome = round(lines[1].usd - lines[2].usd + lines[6].usd); // line 7 (no cost of goods sold)
  const totalExpenses = round(EXPENSE_LINES.reduce((t, k) => t + lines[k].usd, 0)); // line 28
  const net = round(grossIncome - totalExpenses); // line 31
  const seBase = net * 0.9235;
  const seTax = seBase >= 400 ? round(seBase * s.selfEmploymentPercent / 100) : 0;
  const incomeTax = net > 0 ? round(net * (s.federalPercent + s.statePercent) / 100) : 0;

  const quarters = QUARTERS.map(([from, to], q) => {
    let income = 0, refunds = 0, expenses = 0;
    for (let m = from; m <= to; m++) { income += byMonth[m].income; refunds += byMonth[m].refunds; expenses += byMonth[m].expenses; }
    const qNet = income - refunds - expenses, profit = Math.max(0, qNet);
    const setAside = profit * 0.9235 * s.selfEmploymentPercent / 100 + profit * (s.federalPercent + s.statePercent) / 100;
    return { q: q + 1, months: `${from}-${to}`, income: round(income), refunds: round(refunds), expenses: round(expenses), net: round(qNet), setAside: round(setAside), due: quarterDue(year, q) };
  });
  const paid = { us: round(payments.filter(p => p.category.startsWith('us-')).reduce((t, p) => t + p.usd, 0)), il: round(payments.filter(p => p.category.startsWith('il-')).reduce((t, p) => t + p.usd, 0)) };

  return {
    year, rate, rateSource: source, usdPerGbp: orders.some(o => o.currency === 'GBP') ? s.usdPerGbp : null, months: lastMonth, sales: orders.length, feesEstimated, estimates: [...new Set(estimates)],
    lines: Object.values(lines), grossIncome, totalExpenses, net,
    estimate: { seTax, incomeTax, total: round(seTax + incomeTax), sePercent: s.selfEmploymentPercent, federalPercent: s.federalPercent, statePercent: s.statePercent },
    quarters, payments: payments.sort((a, b) => a.day.localeCompare(b.day)), paid,
    partV: lines['27a'].items
  };
}

// ----- deadlines and the checklist (for the tax year's return, filed the year after) -----
export function deadlines(year, biz) {
  const n = year + 1, d = iso => businessDay(iso);
  const list = [
    { date: d(`${n}-01-15`), what: `Q4 ${year} US estimated tax payment (Form 1040-ES)`, note: 'Not needed if you file the whole return and pay by January 31.' },
    { date: d(`${n}-04-15`), what: `Pay any US tax still owed for ${year}`, note: 'Interest runs from this date even when you file later.' },
    { date: d(`${n}-04-15`), what: `FBAR (FinCEN Form 114) for ${year}`, note: 'Only if your foreign accounts (e.g. Israeli bank) together passed $10,000 at any time. Extends by itself to October 15.' },
    { date: d(`${n}-04-15`), what: `Q1 ${n} US estimated tax payment` },
    { date: d(`${n}-06-15`), what: `File Form 1040 for ${year} (with Schedule C and Schedule SE)`, note: 'Automatic 2-month extension for US citizens living abroad: attach a statement saying you lived outside the US. File Form 4868 by this date to get to October 15.' },
    { date: d(`${n}-06-15`), what: `Q2 ${n} US estimated tax payment` },
    { date: d(`${n}-09-15`), what: `Q3 ${n} US estimated tax payment` },
    { date: d(`${n}-10-15`), what: `Last date for the ${year} Form 1040 with Form 4868, and for the FBAR` }
  ];
  if (biz.formed && Number(biz.formed.slice(0, 4)) <= year) {
    const due = `${n}-${biz.formed.slice(5, 7)}-01`;
    list.push({ date: due, what: `${biz.legalName || 'LLC'}: Wyoming annual report (at least $60)`, note: 'Due on the first day of the month the LLC was formed. File it at wyobiz.wyo.gov.' });
    list.push({ date: `${n}${biz.formed.slice(4)}`, what: 'Registered agent renews ($25 a year)', note: 'Keep the invoice for next year\'s expenses.' });
  }
  list.push({ date: '', what: `Israeli annual tax report for ${year} and Bituach Leumi`, note: 'Ask your Israeli accountant for the dates. Israel taxes residents on this income too.' });
  return list.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
}

export function checklist(year, pack, biz) {
  return [
    { group: 'From this admin', items: [
      `This tax pack (PDF) and the CSV of every transaction for ${year}.`,
      'Enter real bills from the year below (Telnyx, hosting, domain, software, LLC fees) so nothing is an estimate.'
    ] },
    { group: 'Business documents', items: [
      `${biz.legalName || 'LLC'} Articles of Organization (from Wyoming) and the formation invoice.`,
      biz.ein ? `EIN ${biz.ein}: the IRS letter that confirms it (CP 575).` : 'EIN: not entered yet. Apply free at irs.gov once the LLC is approved, then add it here.',
      'Registered agent invoice and the Wyoming annual report receipt.'
    ] },
    { group: 'Money statements', items: [
      `PayPal: the ${year} activity download and annual statement, and Form 1099-K if PayPal sends one.`,
      `Stripe: the ${year} balance report and Form 1099-K if Stripe sends one. Stripe and PayPal sales together should match line 1 here.`,
      `US business bank account statements for ${year}.`,
      'Invoices for every expense: Telnyx, Cloudflare, Oracle, domain, software, advertising, freelancers.',
      'Records of any US estimated tax, Israeli tax advances or Bituach Leumi you paid (enter them below too).'
    ] },
    { group: 'For the foreign parts (you live in Israel)', items: [
      `Every bank, PayPal-like or investment account outside the US with its highest balance in ${year} (for the FBAR and Form 8938).`,
      `Your Israeli tax return or assessment for ${year} and what you paid there (for the US foreign tax credit, Form 1116).`,
      'Your Bituach Leumi status (self-employed / atzmai) and payments.'
    ] }
  ];
}

export const QUESTIONS = [
  'Should KavPop! and CallKav go on one Schedule C or two?',
  'Israel is not on the list of countries with a US totalization agreement, so US self-employment tax and Bituach Leumi may both apply. What do I pay where?',
  'Foreign tax credit (Form 1116) or foreign earned income exclusion (Form 2555): which is better for me?',
  'Do I need to register the business in Israel (Mas Hachnasa, VAT / Ma\'am, Bituach Leumi), and does Israeli VAT apply to sales to Israeli customers?',
  'Do I owe New Jersey (or any state) tax because of my US mailing address?',
  'Should I make US estimated tax payments, and how much each quarter?',
  'Which exchange rate should I use: the IRS yearly average or the rate on each day?',
  'How do I deduct the LLC formation and start-up costs (first-year deduction up to $5,000 each)?'
];

// ----- CSV for the accountant -----
const csvCell = v => { const t = v === null || v === undefined ? '' : String(v); if (/^-?\d+(\.\d+)?$/.test(t)) return t; return /[",\n]/.test(t) || /^[=+\-@]/.test(t) ? `"${(/^[=+\-@]/.test(t) ? `'${t}` : t).replaceAll('"', '""')}"` : t; };
const csvRows = rows => rows.map(r => r.map(csvCell).join(',')).join('\r\n');
const money = n => (Math.round(n * 100) / 100).toFixed(2);
export function taxCsv(pack, biz, { orders, entries }, s) {
  const { rate } = pack, usd = usdAt(rate, s);
  const head = [
    [`${biz.legalName || 'Business'} tax pack ${pack.year}`], ['Information for your accountant, not tax advice. Amounts in US dollars.'],
    ['Exchange rate', `${rate} ILS per USD (${pack.rateSource === 'irs' ? 'IRS yearly average' : pack.rateSource === 'yours' ? 'set on the admin page' : 'estimate: update when the IRS publishes this year'})`],
    ...(orders.some(o => o.currency === 'GBP') ? [['Exchange rate, pounds', `${s.usdPerGbp} USD per GBP (set on the admin page)`]] : []),
    ['State', biz.state], ['State filing ID', biz.filingId], ['EIN', biz.ein], ['Owner', biz.owner], ['Accounting method', biz.method], [],
    ['Schedule C line', 'Name', 'Item', 'USD', 'Estimated']
  ];
  const body = [];
  for (const L of pack.lines) {
    if (!L.usd && !['1', '2'].includes(L.line)) continue;
    body.push([L.line, L.name, '', money(L.usd), '']);
    for (const i of L.items) body.push(['', '', i.name, money(i.usd), i.estimated ? 'yes' : '']);
  }
  body.push(['7', 'Gross income', '', money(pack.grossIncome), ''], ['28', 'Total expenses', '', money(pack.totalExpenses), ''], ['31', 'Net profit (or loss)', '', money(pack.net), '']);
  const quarters = [[], ['Quarter', 'Months', 'Income', 'Refunds', 'Expenses', 'Net', 'Rough tax set-aside', 'US estimate due'], ...pack.quarters.map(q => [`Q${q.q}`, q.months, money(q.income), money(q.refunds), money(q.expenses), money(q.net), money(q.setAside), q.due])];
  const tx = [[], ['Transactions'], ['Date', 'Type', 'Business', 'Category', 'Schedule C line', 'Description', 'Currency', 'Amount', 'Payment fee', 'Refunded', 'USD (net of refund)', 'Reference']];
  for (const o of [...orders].sort((a, b) => a.paid_at - b.paid_at)) {
    const f = orderFee(o, s), cur = saleCurrency(o);
    tx.push([new Date(o.paid_at).toISOString().slice(0, 10), 'sale', 'KavPop!', o.kind === 'member' ? 'Membership' : o.kind === 'minutes' ? 'Extra minutes' : o.kind === 'phones' ? `${o.players} phones` : `Pass ${o.players ?? ''}`, '1', o.email ?? '', cur, money(o.amount), `${money(f.fee)}${f.estimated ? ' (est.)' : ''}`, money(o.refunded ?? 0), money(usd(o.amount - (o.refunded ?? 0), cur)), o.provider_id ?? o.id]);
  }
  for (const e of [...entries].sort((a, b) => String(a.day ?? a.month).localeCompare(String(b.day ?? b.month)))) {
    const c = categoryOf(e.category);
    tx.push([e.day ?? `${e.month}-01`, e.kind ?? c.kind, BUSINESSES[e.biz] ?? BUSINESSES.kavpop, CATEGORY[e.category] ? c.name : e.category, c.line ?? '', e.note, e.currency, money(e.amount), '', '', money(usd(e.amount, e.currency)), e.id]);
  }
  return csvRows([...head, ...body, ...quarters, ...tx]) + '\r\n';
}

// ----- the PDF for the accountant -----
const usdText = n => `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const longDate = iso => iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : 'ask your accountant';
export function taxPdf(pack, biz, { now = Date.now() } = {}) {
  const name = biz.legalName || 'Business';
  const pdf = makePdf({ title: `${name} tax pack ${pack.year}`, footer: `${name} - tax pack ${pack.year} - made ${new Date(now).toISOString().slice(0, 10)} - information for your accountant, not tax advice` });
  pdf.heading(`${name}: tax pack for ${pack.year}`, 18);
  pdf.para('Information for your accountant, not tax advice. Figures come from the KavPop! admin: sales and Stripe/PayPal fees are recorded automatically; other expenses and income were entered by hand. Amounts are in US dollars.', { color: '0.37 0.35 0.5' });
  const rateNote = pack.rateSource === 'irs' ? 'IRS yearly average rate' : pack.rateSource === 'yours' ? 'rate set on the admin page' : 'estimate - the IRS publishes this year\'s average in January';
  pdf.table([{ w: 30 }, { w: 70 }], [
    ['Business', `${name} (${biz.state || 'state not set'})`], ['Type', biz.entityType], ['Owner', biz.owner || '(not entered)'],
    ['EIN', biz.ein || '(not issued yet)'], ...(biz.filingId ? [['State filing ID', biz.filingId]] : []), ['Formed', biz.formed || '(not entered)'], ['Business started', biz.started || biz.formed || '(not entered)'],
    ['Address', biz.address || '(not entered)'], ['What it does', biz.description], ['Principal business code', biz.businessCode || '(accountant to choose)'],
    ['Accounting method', biz.method], ['Currency', `Sales in Israeli shekels are converted at ${pack.rate} ILS per USD (${rateNote}).${pack.usdPerGbp ? ` Sales in pounds are converted at ${pack.usdPerGbp} USD per GBP (rate set on the admin page).` : ''}`],
    ...(pack.months < 12 ? [['Note', `The year is not over: this covers January to month ${pack.months}.`]] : []),
    ...(biz.accountant ? [['Accountant', biz.accountant]] : []), ...(biz.notes ? [['Notes', biz.notes]] : [])
  ]);

  pdf.heading('Schedule C summary');
  const rows = [];
  const line = (no, label, amount, style = {}) => rows.push({ cells: [no, label, usdText(amount)], ...style });
  line('1', LINES[1], pack.lines.find(l => l.line === '1').usd);
  line('2', LINES[2], pack.lines.find(l => l.line === '2').usd);
  const other = pack.lines.find(l => l.line === '6').usd; if (other) line('6', LINES[6], other);
  line('7', 'Gross income', pack.grossIncome, { bold: true, shade: true });
  for (const L of pack.lines.filter(l => EXPENSE_LINES.includes(l.line) && l.usd)) line(L.line, `${L.name}${L.items.some(i => i.estimated) ? ' *' : ''}`, L.usd);
  line('28', 'Total expenses', pack.totalExpenses, { bold: true, shade: true });
  line('31', 'Net profit (or loss)', pack.net, { bold: true, rule: true });
  pdf.table([{ w: 10 }, { w: 65 }, { w: 25, align: 'right' }], rows, { header: ['Line', 'Description', 'USD'] });
  if (pack.lines.some(l => l.items.some(i => i.estimated))) pdf.para('* Includes an estimate (marked below). Replace it with the real bills where you have them.', { size: 8.5, color: '0.6 0.3 0' });

  pdf.heading('Where each line comes from');
  const detail = [];
  for (const L of pack.lines.filter(l => l.usd)) for (const i of L.items) detail.push([L.line, `${i.name}${i.estimated ? ' (estimate)' : ''}${i.note ? ` - ${i.note}` : ''}`, usdText(i.usd)]);
  pdf.table([{ w: 10 }, { w: 65 }, { w: 25, align: 'right' }], detail.length ? detail : [['', 'Nothing recorded yet', '']], { header: ['Line', 'Item', 'USD'] });

  pdf.heading('Rough US tax estimate');
  pdf.table([{ w: 75 }, { w: 25, align: 'right' }], [
    [`Self-employment tax (${pack.estimate.sePercent}% of 92.35% of net profit, only if that is $400 or more)`, usdText(pack.estimate.seTax)],
    [`Income tax at the rate set on the admin page (federal ${pack.estimate.federalPercent}% + state ${pack.estimate.statePercent}%)`, usdText(pack.estimate.incomeTax)],
    { cells: ['Total to plan for (before credits, e.g. the foreign tax credit for Israeli tax)', usdText(pack.estimate.total)], bold: true, shade: true },
    ['US tax already paid for this year (entered on the admin page)', usdText(pack.paid.us)],
    ['Israeli tax and Bituach Leumi already paid for this year (entered on the admin page)', usdText(pack.paid.il)]
  ]);
  pdf.para('A set-aside guide from flat rates only. The accountant works out the real tax, credits and deductions.', { size: 8.5, color: '0.37 0.35 0.5' });

  pdf.heading('By quarter (for estimated tax payments)');
  pdf.table([{ w: 8 }, { w: 10 }, { w: 14, align: 'right' }, { w: 13, align: 'right' }, { w: 14, align: 'right' }, { w: 14, align: 'right' }, { w: 13, align: 'right' }, { w: 14 }],
    pack.quarters.map(q => [`Q${q.q}`, q.months.replace('-', ' to '), usdText(q.income), usdText(q.refunds), usdText(q.expenses), usdText(q.net), usdText(q.setAside), q.due]),
    { header: ['', 'Months', 'Income', 'Refunds', 'Expenses', 'Net', 'Set aside', 'Payment due'], size: 8.5 });
  if (pack.payments.length) {
    pdf.heading('Tax payments recorded');
    pdf.table([{ w: 16 }, { w: 46 }, { w: 20, align: 'right' }, { w: 18, align: 'right' }], pack.payments.map(p => [p.day, `${p.name}${p.note ? ` - ${p.note}` : ''}`, `${p.currency} ${p.amount.toFixed(2)}`, usdText(p.usd)]), { header: ['Date', 'Payment', 'Paid', 'USD'] });
  }

  pdf.heading(`Deadlines for the ${pack.year} return`);
  pdf.table([{ w: 24 }, { w: 76 }], deadlines(pack.year, biz).map(d => [longDate(d.date), `${d.what}${d.note ? `. ${d.note}` : ''}`]), { header: ['Date', 'What'] });
  pdf.para('Dates after a weekend or federal holiday move to the next business day; check irs.gov before relying on them.', { size: 8.5, color: '0.37 0.35 0.5' });

  pdf.heading('Documents to give the accountant');
  for (const g of checklist(pack.year, pack, biz)) { pdf.para(g.group, { bold: true }); for (const item of g.items) pdf.bullet(item); }
  pdf.heading('Questions to ask the accountant');
  for (const q of QUESTIONS) pdf.bullet(q);
  return pdf.bytes();
}
