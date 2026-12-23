'use strict';
// Admin "Money" page: monthly revenue, PayPal fees, expenses, net profit and a
// US tax set-aside, with charts, the month's payments (refunds, CSV) and settings.
// All the math is done on the server (cloud/finance.mjs); this page only shows it.
window.AdminMoney = (() => {
  const { esc, bi, api } = window.Site;
  let data = null, month = new Date().toISOString().slice(0, 7), filter = 'all', msg = '';
  const ils = n => `₪${Number(n ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const ils0 = n => `₪${Math.round(Number(n ?? 0)).toLocaleString('en-US')}`;
  const usd = n => `$${Number(n ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  // A payment in the currency it was made in.
  const cash = (n, currency) => currency === 'USD' ? usd(n) : currency === 'GBP' ? usd(n).replace('$', '£') : ils(n);
  const monthName = (m, style = 'long') => new Date(`${m}-01T00:00:00Z`).toLocaleString('en-US', { month: style, year: style === 'long' ? 'numeric' : undefined, timeZone: 'UTC' });
  const ITEMS = { member: ['מנוי', 'Membership'], minutes: ['דקות נוספות', 'Extra minutes'], phones: ['טלפונים', 'Phones'], pass50: ['כרטיס 50', 'Pass 50'], pass100: ['כרטיס 100', 'Pass 100'], pass150: ['כרטיס 150', 'Pass 150'], pass200: ['כרטיס 200', 'Pass 200'] };
  // Expense kinds (same keys as cloud/tax.mjs, which puts each on its Schedule C line). More on the Taxes tab.
  const EXPENSE_CATS = [['phone', 'Phone service (Telnyx)'], ['hosting', 'Hosting and servers'], ['software', 'Software and subscriptions'], ['domain', 'Domains and email'], ['ads', 'Advertising'], ['fees', 'Bank and payment fees'], ['fx', 'Currency conversion'], ['contract', 'Freelancers'], ['legal', 'Accountant, registered agent'], ['licenses', 'State fees and licenses'], ['startup', 'LLC formation'], ['office', 'Office expense'], ['other', 'Other']];
  const catName = k => EXPENSE_CATS.find(c => c[0] === k)?.[1] ?? k;
  const itemOf = o => o.kind === 'member' ? 'member' : o.kind === 'minutes' ? 'minutes' : o.kind === 'phones' ? 'phones' : `pass${o.players ?? ''}`;

  async function load() { data = await api(`/api/admin/money?month=${month}`); }

  // ----- charts (plain SVG; hover shows a tooltip) -----
  const W = 640, H = 220, PAD = { l: 52, r: 8, t: 12, b: 26 };
  function niceMax(v) { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); return Math.ceil(v / p / (v / p > 5 ? 2 : 1)) * p * (v / p > 5 ? 2 : 1); }
  function grid(min, max, fmt) {
    const y = v => PAD.t + (max - v) / (max - min) * (H - PAD.t - PAD.b), ticks = [];
    const step = (max - min) / 4;
    for (let k = 0; k <= 4; k++) { const v = min + step * k; ticks.push(`<line x1="${PAD.l}" x2="${W - PAD.r}" y1="${y(v)}" y2="${y(v)}" class="mv-grid${Math.abs(v) < 1e-9 ? ' zero' : ''}"/><text x="${PAD.l - 6}" y="${y(v) + 4}" class="mv-axis" text-anchor="end">${esc(fmt(v))}</text>`); }
    return { y, svg: ticks.join('') };
  }
  // Grouped bars: series = [{ key, name, cls, values[] }]
  function bars(labels, series, fmt, tipFmt) {
    const all = series.flatMap(s => s.values), max = niceMax(Math.max(0, ...all)), lo = Math.min(0, ...all), min = lo < 0 ? -niceMax(-lo) : 0;
    const g = grid(min, max, fmt), band = (W - PAD.l - PAD.r) / labels.length, gap = 2, bw = Math.max(4, Math.min(22, (band - 10) / series.length - gap));
    const marks = labels.map((label, i) => {
      const x0 = PAD.l + band * i + (band - (bw + gap) * series.length + gap) / 2;
      const rects = series.map((s, k) => {
        const v = s.values[i], top = g.y(Math.max(v, 0)), h = Math.max(v === 0 ? 0 : 1, Math.abs(g.y(v) - g.y(0)));
        const r = Math.min(4, bw / 2, h);
        // Rounded at the data end only (top for positive, bottom for negative).
        const x = x0 + k * (bw + gap), yTop = v >= 0 ? top : g.y(0), d = v >= 0
          ? `M${x},${yTop + h}V${yTop + r}Q${x},${yTop} ${x + r},${yTop}H${x + bw - r}Q${x + bw},${yTop} ${x + bw},${yTop + r}V${yTop + h}Z`
          : `M${x},${yTop}V${yTop + h - r}Q${x},${yTop + h} ${x + r},${yTop + h}H${x + bw - r}Q${x + bw},${yTop + h} ${x + bw},${yTop + h - r}V${yTop}Z`;
        return h ? `<path d="${d}" class="mv-bar ${s.cls}"/>` : '';
      }).join('');
      const tip = esc(tipFmt(i));
      return `<g class="mv-col" data-tip="${tip}"><rect x="${PAD.l + band * i}" y="${PAD.t}" width="${band}" height="${H - PAD.t - PAD.b}" class="mv-hit"/>${rects}<text x="${PAD.l + band * i + band / 2}" y="${H - 8}" class="mv-axis" text-anchor="middle">${esc(label)}</text></g>`;
    }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" class="mv-svg" role="img">${g.svg}${marks}</svg>`;
  }
  function hbars(rows) {
    if (!rows.length) return `<p class="hint">${bi('אין מכירות בחודש הזה', 'No sales this month')}</p>`;
    const max = Math.max(...rows.map(r => r.amount), 1);
    return `<div class="mv-hbars">${rows.map(r => `<div class="mv-hrow" data-tip="${esc(`${r.name}: ${r.count} sold, ${ils(r.amount)}`)}"><span class="mv-hname">${esc(r.name)}</span><span class="mv-htrack"><span class="mv-hfill" style="width:${Math.max(1, r.amount / max * 100)}%"></span></span><span class="mv-hval">${esc(ils0(r.amount))} · ${r.count}</span></div>`).join('')}</div>`;
  }
  const legend = items => `<div class="mv-legend">${items.map(([cls, name]) => `<span><i class="mv-key ${cls}"></i>${esc(name)}</span>`).join('')}</div>`;

  function tile(label, value, sub = '', cls = '') { return `<div class="mv-tile ${cls}"><div class="mv-tlabel">${label}</div><div class="mv-tvalue">${esc(value)}</div>${sub ? `<div class="mv-tsub">${esc(sub)}</div>` : ''}</div>`; }

  function render() {
    if (!data) return `<div class="card">${bi('טוען…', 'Loading…')}</div>`;
    const r = data.report, s = data.settings, months = data.months;
    const options = [];
    for (let k = 0; k < 24; k++) { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - k); const m = d.toISOString().slice(0, 7); options.push(`<option value="${m}" ${m === month ? 'selected' : ''}>${esc(monthName(m))}</option>`); }
    const head = `<div class="mv-head"><label>${bi('חודש', 'Month')} <select id="mv-month">${options.join('')}</select></label>
      <div class="actions"><a class="btn small alt" href="/api/admin/money/csv?month=${month}" download>${bi('הורדת CSV', 'Download CSV')}</a><button class="btn small alt" type="button" data-money="send">${bi('שליחת הדוח במייל', 'Email this report')}</button></div></div>`;
    const tiles = `<div class="mv-tiles">
      ${tile(bi('הכנסות', 'Revenue'), ils(r.revenue), `${r.sales} sales${r.refunds ? ` · ${ils(r.refunds)} refunded` : ''}`)}
      ${tile(bi('עמלות תשלום והמרה', 'Payment fees + conversion'), `-${ils(r.fees + r.conversion)}`, `${ils(r.fees)} fees${r.feesEstimated ? ' (est.)' : ''} · ${ils(r.conversion)} FX`)}
      ${tile(bi('הוצאות', 'Expenses'), `-${ils(r.expenses)}`, `${r.phoneMinutes.toLocaleString('en-US')} phone min · fixed · other`)}
      ${tile(bi('רווח נקי', 'Net profit'), ils(r.net), usd(r.usd.net), r.net >= 0 ? 'good' : 'bad')}
      ${tile(bi('לשים בצד למס', 'Set aside for taxes'), ils(r.taxes), `${usd(r.usd.taxes)} · ${month.slice(0, 4)} so far ${ils(months.filter(m => m.month.startsWith(month.slice(0, 4)) && m.month <= month).reduce((t, m) => t + (m.taxes ?? 0), 0))}`)}
      ${tile(bi('נשאר אחרי מס', 'Left after taxes'), ils(r.afterTax), usd(r.usd.afterTax), 'strong')}
    </div>`;
    const labels = months.map(m => monthName(m.month, 'short'));
    const trend = `<section class="card mv-card"><h3>${bi('הכנסות ורווח, 12 חודשים', 'Revenue and profit, last 12 months')}</h3>${legend([['s1', 'Revenue'], ['s2', 'Net profit']])}
      ${bars(labels, [{ cls: 's1', values: months.map(m => m.revenue) }, { cls: 's2', values: months.map(m => m.net) }], ils0, i => `${monthName(months[i].month)}: revenue ${ils(months[i].revenue)}, net profit ${ils(months[i].net)}`)}</section>`;
    const phone = `<section class="card mv-card"><h3>${bi('דקות טלפון בחודש', 'Phone minutes per month')}</h3>
      ${bars(labels, [{ cls: 's3', values: months.map(m => m.phoneMinutes) }], v => Math.round(v).toLocaleString('en-US'), i => `${monthName(months[i].month)}: ${months[i].phoneMinutes.toLocaleString('en-US')} minutes, about ${ils(months[i].phone)}`)}</section>`;
    const mix = `<section class="card mv-card"><h3>${bi('מה נמכר החודש', 'What sold this month')}</h3>${hbars(Object.entries(r.products).map(([k, v]) => ({ name: ITEMS[k]?.[1] ?? k, ...v })).sort((a, b) => b.amount - a.amount))}</section>`;
    const lines = [
      ['Gross sales', ils(r.gross)], ['Refunds', `-${ils(r.refunds)}`], ['Revenue', ils(r.revenue), 'b'],
      [`Payment fees (Stripe/PayPal)${r.feesEstimated ? ' (some estimated)' : ''}`, `-${ils(r.fees)}`], [`PayPal currency conversion (${s.conversionPercent}%, est.)`, `-${ils(r.conversion)}`], ['After payment fees', ils(r.afterPaypal), 'b'],
      [`Phone: ${r.phoneMinutes.toLocaleString('en-US')} min × ₪${s.phoneCostPerMinute}`, `-${ils(r.phone)}`], ['Fixed monthly costs', `-${ils(r.fixed)}`], ['Other expenses', `-${ils(r.manual)}`], ['Net profit', ils(r.net), 'b'],
      [`Self-employment tax (${s.selfEmploymentPercent}% of 92.35%)`, `-${ils(r.selfEmployment)}`], [`US income tax (federal ${s.federalPercent}% + state ${s.statePercent}%)`, `-${ils(r.incomeTax)}`], ...(s.otherTaxPercent ? [[`Other income tax, e.g. Israel (${s.otherTaxPercent}%)`, `-${ils(r.otherTax)}`]] : []), ['Total set aside for taxes', ils(r.taxes), 'b'], ['Left after taxes', ils(r.afterTax), 'b']
    ];
    const statement = `<section class="card mv-card"><h3>${bi(`הדוח של ${monthName(month)}`, `${monthName(month)} report`)}</h3>
      <table class="mv-table">${lines.map(([a, b, cls]) => `<tr class="${cls ?? ''}"><td>${esc(a)}</td><td dir="ltr">${esc(b)}</td></tr>`).join('')}</table>
      <details class="mv-how"><summary>${bi('איך זה מחושב', 'How this is calculated')}</summary><ul>
        <li>Revenue = paid orders this month (by payment date, UTC) minus refunds you recorded. Sales in dollars count at ₪${s.ilsPerUsd} per $1, sales in pounds at $${s.usdPerGbp} per £1.</li>
        <li>Payment fees = the fee Stripe or PayPal reports on each payment. If none was sent: Stripe ${s.stripeFeePercent}% + ${ils(s.stripeFeeFixed)}, PayPal ${s.feePercent}% + ${ils(s.feeFixed)} per sale (marked "est.").</li>
        <li>Stripe pays out in dollars and its fee already includes turning shekels or pounds into dollars. PayPal keeps shekels and pounds: ${s.conversionPercent}% of what's left after PayPal's fees is counted for turning them into dollars for your US bank.</li>
        <li>Phone = caller minutes used this month × ${ils(s.phoneCostPerMinute)} per minute. Fixed costs and other expenses in dollars use ₪${s.ilsPerUsd} per $1.</li>
        <li>Taxes (only when there's a profit): self-employment ${s.selfEmploymentPercent}% on 92.35% of profit, plus federal ${s.federalPercent}% and state ${s.statePercent}% on profit${s.otherTaxPercent ? `, plus ${s.otherTaxPercent}% other income tax (e.g. Israel)` : ''}. If you live in Israel, Israel also taxes this income; the US tax you pay is usually credited against it, so set "Other income tax" to the extra Israeli rate your accountant gives you. This is a rough amount to set aside, not tax advice. Ask your accountant for your real rates, then change them below.</li>
      </ul></details></section>`;
    const shown = data.orders.filter(o => filter === 'all' || o.status === filter);
    const orders = `<section class="card mv-card"><div class="mv-head"><h3>${bi('תשלומים', 'Payments')}</h3><div class="tabs seg">${[['all', 'הכול', 'All'], ['paid', 'שולמו', 'Paid'], ['refunded', 'הוחזרו', 'Refunded'], ['paid-not-given', 'לטיפול', 'Needs you']].map(([k, he, en]) => `<button type="button" data-money="filter" data-id="${k}" class="${filter === k ? 'on' : ''}">${bi(he, en)}</button>`).join('')}</div></div>
      ${shown.length ? `<div class="mv-scroll"><table class="mv-table mv-orders"><thead><tr><th>Date</th><th>Account</th><th>Item</th><th>Paid</th><th>Via</th><th>Fee</th><th>Status</th><th></th></tr></thead><tbody>${shown.map(o => `<tr><td>${esc(new Date(o.paid_at ?? o.created_at).toLocaleDateString('en-GB'))}</td><td dir="ltr">${esc(o.email ?? '')}</td><td>${bi(...(ITEMS[itemOf(o)] ?? [itemOf(o), itemOf(o)]))}</td><td dir="ltr">${esc(cash(o.amount, o.currency))}${o.refunded ? `<div class="hint">-${esc(cash(o.refunded, o.currency))}</div>` : ''}</td><td>${o.provider === 'stripe' ? 'Stripe' : 'PayPal'}</td><td dir="ltr">${o.feeEstimated ? `<span class="hint">${esc(cash(o.feeCounted, o.currency))} est.</span>` : esc(cash(o.feeCounted, o.currency))}</td><td><span class="badge ${o.status === 'paid' ? 'approved' : o.status === 'refunded' ? 'rejected' : 'pending'}">${esc(o.status)}</span></td><td>${o.status !== 'refunded' ? `<button class="btn small alt" type="button" data-money="refund" data-id="${esc(o.id)}">${bi('החזר', 'Refund')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : `<p class="hint">${bi('אין תשלומים כאן', 'No payments here')}</p>`}
      <p class="hint">${bi('החזר כאן רק רושם אותו בדוח. את הכסף מחזירים ב-Stripe או ב-PayPal.', 'Refund here only records it in the report. Send the money back in Stripe or PayPal.')}</p></section>`;
    const holds = data.holds.length ? `<section class="card mv-card"><h3>${bi('סכומים שנתפסו בכרטיסים', 'Amounts held on cards')}</h3><table class="mv-table">${data.holds.map(o => `<tr><td dir="ltr">${esc(o.email ?? '')}</td><td>${esc(`${o.players} phones`)}</td><td dir="ltr">${esc(cash(o.amount, o.currency))}</td><td>${o.status === 'held' ? bi('מחויב אחרי המשחק', 'Charged after the game') : bi('פג לפני החיוב', 'Ran out before it was charged')}</td></tr>`).join('')}</table></section>` : '';
    const expenses = `<section class="card mv-card"><h3>${bi('הוצאות החודש', 'Expenses this month')}</h3>
      ${data.expenses.length ? `<table class="mv-table">${data.expenses.map(e => `<tr><td>${esc(catName(e.category))}${e.note ? ` · <span class="hint">${esc(e.note)}</span>` : ''}</td><td dir="ltr">${esc(e.currency === 'USD' ? usd(e.amount) : ils(e.amount))}</td><td><button class="btn small bad" type="button" data-money="del-expense" data-id="${esc(e.id)}">${bi('מחיקה', 'Delete')}</button></td></tr>`).join('')}</table>` : `<p class="hint">${bi('אין הוצאות נוספות', 'No other expenses')}</p>`}
      <form id="mv-expense" class="mv-form"><select id="mx-cat" required>${EXPENSE_CATS.map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join('')}</select><input id="mx-note" placeholder="Note" maxlength="200"><input id="mx-amount" type="number" min="0.01" step="0.01" placeholder="Amount" required dir="ltr"><select id="mx-cur"><option>USD</option><option>ILS</option></select><button class="btn small" type="submit">${bi('הוספה', 'Add')}</button></form></section>`;
    const n = (id, v, step = '0.01') => `<input id="${id}" type="number" min="0" step="${step}" value="${esc(v)}" dir="ltr">`;
    const settings = `<details class="card mv-card"><summary><h3 style="display:inline">${bi('הגדרות החישוב', 'Calculation settings')}</h3></summary><form id="mv-settings" class="mv-settings">
      <fieldset><legend>PayPal</legend><label>Fee % (estimate) ${n('ms-fp', s.feePercent)}</label><label>Fixed fee ₪ ${n('ms-ff', s.feeFixed)}</label><label>Conversion % ${n('ms-cv', s.conversionPercent)}</label><label>₪ per $1 ${n('ms-fx', s.ilsPerUsd, '0.0001')}</label><label>$ per £1 ${n('ms-gbp', s.usdPerGbp, '0.0001')}</label></fieldset>
      <fieldset><legend>Stripe</legend><label>Fee % (estimate) ${n('ms-sfp', s.stripeFeePercent)}</label><label>Fixed fee ₪ ${n('ms-sff', s.stripeFeeFixed)}</label></fieldset>
      <fieldset><legend>Costs</legend><label>Phone ₪ per caller-minute ${n('ms-pm', s.phoneCostPerMinute, '0.0001')}</label>${[0, 1, 2].map(i => `<div class="mv-fixed"><input id="ms-fn${i}" placeholder="Monthly cost name" value="${esc(s.fixed[i]?.name ?? '')}"><input id="ms-fa${i}" type="number" min="0" step="0.01" value="${esc(s.fixed[i]?.amount ?? '')}" placeholder="Amount" dir="ltr"><select id="ms-fc${i}"><option ${s.fixed[i]?.currency !== 'ILS' ? 'selected' : ''}>USD</option><option ${s.fixed[i]?.currency === 'ILS' ? 'selected' : ''}>ILS</option></select></div>`).join('')}</fieldset>
      <fieldset><legend>Taxes (estimate)</legend><label>Self-employment % ${n('ms-se', s.selfEmploymentPercent)}</label><label>Federal % ${n('ms-fed', s.federalPercent)}</label><label>State % ${n('ms-st', s.statePercent)}</label><label>Other income tax %, e.g. Israel ${n('ms-ot', s.otherTaxPercent)}</label></fieldset>
      <label class="mv-check"><input id="ms-mail" type="checkbox" ${s.reportEmail ? 'checked' : ''}> ${bi('לשלוח את הדוח במייל ב-1 לכל חודש', 'Email the report on the 1st of each month')}</label>
      <div class="actions"><button class="btn" type="submit">${bi('שמירה', 'Save')}</button></div></form></details>`;
    return `${msg}${head}${tiles}${trend}<div class="mv-grid2">${mix}${phone}</div>${statement}${holds}${orders}${expenses}${settings}<div class="mv-tip" hidden></div>`;
  }

  // Hover tooltips for chart columns and rows.
  function bindTips(root) {
    const tip = root.querySelector('.mv-tip'); if (!tip) return;
    root.querySelectorAll('[data-tip]').forEach(el => {
      el.addEventListener('pointermove', e => { tip.hidden = false; tip.textContent = el.dataset.tip; const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8); tip.style.left = `${Math.max(8, x)}px`; tip.style.top = `${e.clientY + 14}px`; });
      el.addEventListener('pointerleave', () => { tip.hidden = true; });
    });
  }

  async function onClick(el, rerender) {
    const what = el.dataset.money; if (!what) return false;
    msg = '';
    try {
      if (what === 'filter') { filter = el.dataset.id; rerender(); return true; }
      if (what === 'refund') {
        const o = data.orders.find(x => x.id === el.dataset.id);
        const amount = prompt(`Refund amount in ${{ USD: '$', GBP: '£' }[o.currency] ?? '₪'} (paid ${o.amount}). Send the money back in ${o.provider === 'stripe' ? 'Stripe' : 'PayPal'} too.`, String(o.amount));
        if (!amount) return true;
        await api(`/api/admin/orders/${o.id}/refund`, { amount });
      }
      if (what === 'del-expense') { if (!confirm('Delete this expense?')) return true; await api(`/api/admin/money/expenses/${el.dataset.id}/delete`, {}); }
      if (what === 'send') { el.disabled = true; const r = await api('/api/admin/money/send-report', { month }); msg = `<div class="card msg ok">${bi('הדוח נשלח', `Report for ${monthName(r.month)} sent`)}</div>`; }
      await load();
    } catch (error) { msg = `<div class="card msg err">${esc(error.message)}</div>`; }
    rerender(); return true;
  }
  async function onSubmit(event, rerender) {
    const id = event.target.id; if (id !== 'mv-expense' && id !== 'mv-settings') return false;
    event.preventDefault(); msg = '';
    const v = x => document.getElementById(x).value;
    try {
      if (id === 'mv-expense') await api('/api/admin/money/entries', { day: month === new Date().toISOString().slice(0, 7) ? new Date().toISOString().slice(0, 10) : `${month}-01`, category: v('mx-cat'), note: v('mx-note'), amount: v('mx-amount'), currency: v('mx-cur') });
      else {
        await api('/api/admin/money/settings', { feePercent: v('ms-fp'), feeFixed: v('ms-ff'), conversionPercent: v('ms-cv'), stripeFeePercent: v('ms-sfp'), stripeFeeFixed: v('ms-sff'), ilsPerUsd: v('ms-fx'), usdPerGbp: v('ms-gbp'), phoneCostPerMinute: v('ms-pm'), selfEmploymentPercent: v('ms-se'), federalPercent: v('ms-fed'), statePercent: v('ms-st'), otherTaxPercent: v('ms-ot'), reportEmail: document.getElementById('ms-mail').checked, fixed: [0, 1, 2].map(i => ({ name: v(`ms-fn${i}`), amount: v(`ms-fa${i}`), currency: v(`ms-fc${i}`) })).filter(f => f.name.trim() && Number(f.amount) > 0) }, 'PUT');
        msg = `<div class="card msg ok">${bi('נשמר', 'Saved')}</div>`;
      }
      await load();
    } catch (error) { msg = `<div class="card msg err">${esc(error.message)}</div>`; }
    rerender(); return true;
  }
  async function onChange(event, rerender) {
    if (event.target.id !== 'mv-month') return false;
    month = event.target.value; msg = ''; await load(); rerender(); return true;
  }
  return { load, render, bindTips, onClick, onSubmit, onChange };
})();
