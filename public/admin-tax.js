'use strict';
// Admin "Taxes" page: one tax year laid out for the accountant (Schedule C lines,
// quarters, payments, deadlines, documents), with the business details, entries
// typed by hand (bills, other income, tax paid) and PDF/CSV downloads.
// The math is on the server (cloud/tax.mjs). Information for the accountant, not tax advice.
window.AdminTax = (() => {
  const { esc, bi, api } = window.Site;
  const thisYear = new Date().getUTCFullYear();
  let data = null, year = thisYear, msg = '', prefill = null;
  const usd = n => `${n < 0 ? '-' : ''}$${Math.abs(Number(n ?? 0)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const amount = (n, c) => c === 'USD' ? usd(n) : `₪${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const today = () => new Date().toISOString().slice(0, 10);
  const longDate = iso => iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '—';
  // Costs the LLC is known to have, to fill the form with one click (check the amounts on the invoices).
  const KNOWN = [
    { label: 'LLC formation $153', category: 'startup', amount: 153, currency: 'USD', note: 'Wyoming LLC formation (Wyoming Agents, incl. state fee)' },
    { label: 'Registered agent $25/yr', category: 'legal', amount: 25, currency: 'USD', note: 'Registered agent, one year' },
    { label: 'Wyoming annual report $60', category: 'licenses', amount: 60, currency: 'USD', note: 'Wyoming annual report' },
    { label: 'Domain', category: 'domain', amount: '', currency: 'USD', note: 'kavpop.com' },
    { label: 'Telnyx bill', category: 'phone', amount: '', currency: 'USD', note: 'Telnyx monthly invoice' }
  ];

  async function load() { data = await api(`/api/admin/money/tax?year=${year}`); }

  const tile = (label, value, sub = '', cls = '') => `<div class="mv-tile ${cls}"><div class="mv-tlabel">${label}</div><div class="mv-tvalue">${esc(value)}</div>${sub ? `<div class="mv-tsub">${esc(sub)}</div>` : ''}</div>`;

  function render() {
    if (!data) return `<div class="card">${bi('טוען…', 'Loading…')}</div>`;
    const p = data.pack, b = data.business, s = data.settings, line = k => p.lines.find(l => l.line === k);
    const years = []; for (let y = thisYear + (new Date().getUTCMonth() === 11 ? 1 : 0); y >= 2025; y--) years.push(y);
    const head = `<div class="mv-head"><label>${bi('שנת מס', 'Tax year')} <select id="tx-year">${years.map(y => `<option ${y === year ? 'selected' : ''}>${y}</option>`).join('')}</select></label>
      <div class="actions"><a class="btn small" href="/api/admin/money/tax.pdf?year=${year}" download>${bi('PDF לרואה החשבון', 'PDF for the accountant')}</a><a class="btn small alt" href="/api/admin/money/tax.csv?year=${year}" download>${bi('CSV של כל התנועות', 'CSV of every transaction')}</a></div></div>
      <div class="card tx-note">${bi('מידע לרואה החשבון, לא ייעוץ מס. המכירות והעמלות של Stripe ו-PayPal נרשמות לבד; חשבונות, הכנסות אחרות ומס ששולם מוסיפים למטה.', 'Information for your accountant, not tax advice. Sales and Stripe/PayPal fees are recorded by themselves; add bills, other income and tax you paid below.')}</div>`;
    const missing = [!b.ein && 'EIN', !b.owner && 'owner name', !b.formed && 'date formed', !b.address && 'address'].filter(Boolean);
    const warn = [
      missing.length && `Business details missing: ${missing.join(', ')}.`,
      p.rateSource === 'guess' && `The ${year} exchange rate is a guess (₪${p.rate} per $1). The IRS publishes the yearly average in January: set it below then.`,
      p.estimates.includes('phone') && 'Phone cost is estimated from caller-minutes. Add your Telnyx bills (category "Phone service") and the estimate for that month goes away.',
      p.estimates.includes('fx') && 'Currency conversion is an estimate. Add PayPal\'s real conversion amounts (category "Currency conversion") to replace it month by month.',
      p.estimates.includes('fixed') && 'Monthly costs from the Money settings are counted from the business start date.'
    ].filter(Boolean);
    const warnings = warn.length ? `<div class="card msg tx-warn"><ul>${warn.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>` : '';
    const tiles = `<div class="mv-tiles">
      ${tile(bi('הכנסה ברוטו', 'Gross income'), usd(p.grossIncome), `${p.sales} sales · line 7`)}
      ${tile(bi('הוצאות', 'Expenses'), usd(p.totalExpenses), 'line 28')}
      ${tile(bi('רווח נקי', 'Net profit'), usd(p.net), 'Schedule C line 31', p.net >= 0 ? 'good' : 'bad')}
      ${tile(bi('מס משוער בארה"ב', 'Rough US tax'), usd(p.estimate.total), `SE ${usd(p.estimate.seTax)} + income ${usd(p.estimate.incomeTax)}`)}
      ${tile(bi('כבר שולם', 'Already paid'), usd(p.paid.us + p.paid.il), `US ${usd(p.paid.us)} · Israel ${usd(p.paid.il)}`, 'strong')}
    </div>`;
    const rows = [];
    const row = (no, name, v, cls = '', items = []) => rows.push(`<tr class="${cls}"><td class="tx-no">${esc(no)}</td><td>${esc(name)}${items.length ? `<div class="tx-items">${items.map(i => `<div><span>${esc(i.name)}${i.estimated ? ' <em>(estimate)</em>' : ''}${i.count > 1 ? ` <span class="hint">× ${i.count}</span>` : ''}</span><span dir="ltr">${esc(usd(i.usd))}</span></div>`).join('')}</div>` : ''}</td><td dir="ltr">${esc(usd(v))}</td></tr>`);
    row('1', line('1').name, line('1').usd, '', line('1').items);
    row('2', line('2').name, line('2').usd);
    if (line('6').usd) row('6', line('6').name, line('6').usd, '', line('6').items);
    row('7', 'Gross income', p.grossIncome, 'b');
    for (const L of p.lines.filter(l => !['1', '2', '6'].includes(l.line) && l.usd)) row(L.line, L.name, L.usd, '', L.items);
    row('28', 'Total expenses', p.totalExpenses, 'b');
    row('31', 'Net profit (or loss)', p.net, 'b');
    const schedule = `<section class="card mv-card"><h3>${bi('סיכום לפי Schedule C', 'Schedule C summary')} <span class="hint">· $ at ₪${p.rate} per $1${p.months < 12 ? ` · Jan to month ${p.months}` : ''}</span></h3><table class="mv-table tx-sched"><thead><tr><th>Line</th><th>Description</th><th></th></tr></thead><tbody>${rows.join('')}</tbody></table></section>`;
    const quarters = `<section class="card mv-card"><h3>${bi('לפי רבעון (מקדמות מס)', 'By quarter (estimated tax)')}</h3><div class="mv-scroll"><table class="mv-table"><thead><tr><th></th><th>Months</th><th>Income</th><th>Refunds</th><th>Expenses</th><th>Net</th><th>Set aside</th><th>US payment due</th></tr></thead><tbody>${p.quarters.map(q => `<tr><td><b>Q${q.q}</b></td><td>${esc(q.months)}</td><td dir="ltr">${usd(q.income)}</td><td dir="ltr">${usd(q.refunds)}</td><td dir="ltr">${usd(q.expenses)}</td><td dir="ltr">${usd(q.net)}</td><td dir="ltr">${usd(q.setAside)}</td><td>${esc(longDate(q.due))}</td></tr>`).join('')}</tbody></table></div>
      <p class="hint">Set aside = self-employment ${s.selfEmploymentPercent}% on 92.35% plus federal ${s.federalPercent}% and state ${s.statePercent}% of the quarter's profit (rates from the Money settings). If you owed no US tax for last year, there is usually no penalty for skipping estimates: ask your accountant.</p></section>`;

    const cats = data.categories, groups = [['expense', 'Expenses'], ['income', 'Income not from KavPop! sales'], ['payment', 'Tax paid']];
    const f = prefill ?? {};
    const options = groups.map(([kind, label]) => `<optgroup label="${esc(label)}">${cats.filter(c => c.kind === kind).map(c => `<option value="${esc(c.key)}" ${f.category === c.key ? 'selected' : ''}>${esc(c.name)}${c.line ? ` (line ${c.line})` : ''}</option>`).join('')}</optgroup>`).join('');
    const form = `<form id="tx-entry" class="mv-form tx-form">
      <select id="te-cat" required>${options}</select>
      <input id="te-day" type="date" value="${esc(f.day ?? (year === thisYear ? today() : `${year}-12-31`))}" required>
      <input id="te-amount" type="number" min="0.01" step="0.01" placeholder="Amount" value="${esc(f.amount ?? '')}" required dir="ltr">
      <select id="te-cur"><option ${f.currency !== 'ILS' ? 'selected' : ''}>USD</option><option ${f.currency === 'ILS' ? 'selected' : ''}>ILS</option></select>
      <select id="te-biz">${Object.entries(data.businesses).map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join('')}</select>
      <input id="te-note" placeholder="Note (who, invoice number)" maxlength="200" value="${esc(f.note ?? '')}">
      <label class="tx-ty">Tax year (payments) <input id="te-ty" type="number" min="2020" max="2100" value="${year}" dir="ltr"></label>
      <button class="btn small" type="submit">${bi('הוספה', 'Add')}</button></form>
      <div class="tx-chips"><span class="hint">Quick fill:</span>${KNOWN.map((k, i) => `<button type="button" class="btn small alt" data-tax="prefill" data-id="${i}">${esc(k.label)}</button>`).join('')}</div>`;
    const entries = data.entries;
    const list = entries.length ? `<div class="mv-scroll"><table class="mv-table"><thead><tr><th>Date</th><th>Category</th><th>Business</th><th>Note</th><th>Amount</th><th></th></tr></thead><tbody>${entries.map(e => { const c = cats.find(x => x.key === e.category); return `<tr><td>${esc(e.day ?? e.month)}</td><td>${esc(c ? c.name : e.category)}${(e.kind ?? 'expense') !== 'expense' ? ` <span class="badge ${e.kind === 'income' ? 'approved' : 'pending'}">${esc(e.kind === 'payment' ? `tax paid for ${e.tax_year}` : e.kind)}</span>` : ''}</td><td>${esc(data.businesses[e.biz] ?? 'KavPop!')}</td><td>${esc(e.note)}</td><td dir="ltr">${esc(amount(e.amount, e.currency))}</td><td><button class="btn small bad" type="button" data-tax="del" data-id="${esc(e.id)}">${bi('מחיקה', 'Delete')}</button></td></tr>`; }).join('')}</tbody></table></div>` : `<p class="hint">${bi('עוד לא נרשם כלום לשנה הזו', 'Nothing entered for this year yet')}</p>`;
    const entrySection = `<section class="card mv-card"><h3>${bi('הוצאות, הכנסות ומס ששולם', 'Bills, other income and tax paid')}</h3>
      <p class="hint">Enter each real bill once (Telnyx, hosting, domain, software, LLC fees), CallKav income, and any US or Israeli tax you paid. Keep the invoice; the accountant may ask for it.</p>${form}${list}</section>`;

    const v = k => esc(b[k] ?? '');
    const business = `<details class="card mv-card" ${missing.length ? 'open' : ''}><summary><h3 style="display:inline">${bi('פרטי העסק', 'Business details')}</h3></summary>
      <form id="tx-business" class="mv-settings tx-biz">
        <label>Legal name <input id="tb-legalName" value="${v('legalName')}" maxlength="80"></label>
        <label>State <input id="tb-state" value="${v('state')}" maxlength="40"></label>
        <label>EIN <input id="tb-ein" value="${v('ein')}" placeholder="12-3456789" maxlength="10" dir="ltr"></label>
        <label>State filing ID <input id="tb-filingId" value="${v('filingId')}" maxlength="40" dir="ltr"></label>
        <label>Owner (as on the tax return) <input id="tb-owner" value="${v('owner')}" maxlength="80"></label>
        <label>Date formed <input id="tb-formed" type="date" value="${v('formed')}"></label>
        <label>Business started <input id="tb-started" type="date" value="${v('started')}"></label>
        <label class="wide">Business address <input id="tb-address" value="${v('address')}" maxlength="200"></label>
        <label class="wide">Type <input id="tb-entityType" value="${v('entityType')}" maxlength="160"></label>
        <label class="wide">What it does <input id="tb-description" value="${v('description')}" maxlength="160"></label>
        <label>Business code (6 digits) <input id="tb-businessCode" value="${v('businessCode')}" maxlength="6" placeholder="accountant picks" dir="ltr"></label>
        <label>Accounting method <select id="tb-method"><option ${b.method !== 'Accrual' ? 'selected' : ''}>Cash</option><option ${b.method === 'Accrual' ? 'selected' : ''}>Accrual</option></select></label>
        <label class="wide">Accountant (name, email) <input id="tb-accountant" value="${v('accountant')}" maxlength="120"></label>
        <label class="wide">Notes for the accountant <textarea id="tb-notes" maxlength="1000" rows="3">${v('notes')}</textarea></label>
        <p class="hint wide">Your SSN is never stored here: give it to the accountant directly.</p>
        <div class="actions wide"><button class="btn" type="submit">${bi('שמירה', 'Save')}</button></div></form></details>`;
    const rate = `<details class="card mv-card"><summary><h3 style="display:inline">${bi('שער המרה לשנה', 'Exchange rate for the year')}</h3></summary>
      <form id="tx-rate" class="mv-form"><label>₪ per $1 for ${year} <input id="tr-rate" type="number" min="0" step="0.0001" value="${esc(s.yearRates?.[year] ?? '')}" placeholder="${esc(p.rate)}" dir="ltr"></label><button class="btn small" type="submit">${bi('שמירה', 'Save')}</button></form>
      <p class="hint">Now using ₪${p.rate} (${p.rateSource === 'irs' ? 'the IRS yearly average' : p.rateSource === 'yours' ? 'your rate' : 'a guess from the Money settings'}). Leave empty to use the IRS yearly average from irs.gov ("Yearly average currency exchange rates") once it's out. Ask your accountant which rate to use.</p></details>`;

    const now = today();
    const dl = `<section class="card mv-card"><h3>${bi(`מועדים לדוח של ${year}`, `Deadlines for the ${year} return`)}</h3><table class="mv-table">${data.deadlines.map(d => `<tr class="${d.date && d.date < now ? 'tx-past' : ''}"><td class="tx-date">${esc(longDate(d.date))}</td><td><b>${esc(d.what)}</b>${d.note ? `<div class="hint">${esc(d.note)}</div>` : ''}</td></tr>`).join('')}</table>
      <p class="hint">Dates after a weekend or federal holiday move to the next business day. Check irs.gov before relying on them.</p></section>`;
    const docs = `<section class="card mv-card"><h3>${bi('מסמכים לרואה החשבון', 'Documents for the accountant')}</h3>${data.checklist.map(g => `<h4>${esc(g.group)}</h4><ul class="tx-list">${g.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`).join('')}
      <h4>Questions to ask</h4><ul class="tx-list">${data.questions.map(q => `<li>${esc(q)}</li>`).join('')}</ul></section>`;
    // The figures and forms are in English (they go to a US accountant), so they read left to right.
    return `${msg}${head}<div class="tx-page" dir="ltr">${warnings}${tiles}${schedule}${quarters}${entrySection}<div class="mv-grid2">${dl}${docs}</div>${business}${rate}</div>`;
  }

  async function onClick(el, rerender) {
    const what = el.dataset.tax; if (!what) return false;
    msg = '';
    try {
      if (what === 'prefill') { const k = KNOWN[Number(el.dataset.id)]; prefill = { ...k, day: document.getElementById('te-day')?.value }; rerender(); document.getElementById('te-amount')?.focus(); return true; }
      if (what === 'del') { if (!confirm('Delete this entry?')) return true; await api(`/api/admin/money/expenses/${el.dataset.id}/delete`, {}); }
      await load();
    } catch (error) { msg = `<div class="card msg err">${esc(error.message)}</div>`; }
    rerender(); return true;
  }
  async function onSubmit(event, rerender) {
    const id = event.target.id; if (!['tx-entry', 'tx-business', 'tx-rate'].includes(id)) return false;
    event.preventDefault(); msg = '';
    const v = x => document.getElementById(x).value;
    try {
      if (id === 'tx-entry') { await api('/api/admin/money/entries', { category: v('te-cat'), day: v('te-day'), amount: v('te-amount'), currency: v('te-cur'), biz: v('te-biz'), note: v('te-note'), taxYear: v('te-ty') }); prefill = null; msg = `<div class="card msg ok">${bi('נוסף', 'Added')}</div>`; }
      if (id === 'tx-business') { await api('/api/admin/money/business', Object.fromEntries(['legalName', 'state', 'ein', 'filingId', 'owner', 'formed', 'started', 'address', 'entityType', 'description', 'businessCode', 'method', 'accountant', 'notes'].map(k => [k, v(`tb-${k}`)])), 'PUT'); msg = `<div class="card msg ok">${bi('נשמר', 'Saved')}</div>`; }
      if (id === 'tx-rate') { await api('/api/admin/money/year-rate', { year, rate: v('tr-rate') }, 'PUT'); msg = `<div class="card msg ok">${bi('נשמר', 'Saved')}</div>`; }
      await load();
    } catch (error) { msg = `<div class="card msg err">${esc(error.message)}</div>`; }
    rerender(); return true;
  }
  async function onChange(event, rerender) {
    if (event.target.id !== 'tx-year') return false;
    year = Number(event.target.value); msg = ''; prefill = null; await load(); rerender(); return true;
  }
  return { load, render, onClick, onSubmit, onChange };
})();
