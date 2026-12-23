// Money: monthly revenue report (admin page and the monthly email).
// Everything is counted in shekels (ILS); dollar and pound amounts are converted
// with the rates in the settings. Tax lines are rough set-aside estimates for a
// US business, not tax advice: the rates are the admin's to set.

export const DEFAULT_FINANCE = {
  // PayPal (US account): used only for payments where PayPal sent no fee figure.
  feePercent: 4.99, feeFixed: 1.2,
  // PayPal's spread when the ILS balance is turned into dollars for the bank.
  conversionPercent: 3.5,
  // Stripe (US account), used only when Stripe sent no fee: 2.9% + 1.5% non-US card
  // + 1% conversion, and $0.30 in shekels. Stripe's own figure already has the conversion.
  stripeFeePercent: 5.4, stripeFeeFixed: 1.1,
  // What one caller-minute costs on the phone line (ILS), and fixed monthly costs.
  phoneCostPerMinute: 0.033,
  fixed: [{ name: 'Telnyx phone numbers', amount: 0, currency: 'USD' }],
  ilsPerUsd: 3.7,
  // Dollars per £1, for sales in pounds.
  usdPerGbp: 1.28,
  // US set-aside estimate: self-employment tax on 92.35% of profit, plus income tax.
  selfEmploymentPercent: 15.3, federalPercent: 12, statePercent: 0,
  // Other income tax on the profit, e.g. Israel for an Israeli resident (after the US credit). 0 = none.
  otherTaxPercent: 0,
  // ₪ per $1 for a whole tax year (the tax pack), when it differs from the IRS average: { "2026": 3.6 }.
  yearRates: {},
  reportEmail: true
};

const num = (v, fallback, max = 1e7) => { const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= max ? Math.round(n * 10000) / 10000 : fallback; };
export function cleanFinance(input) {
  const d = DEFAULT_FINANCE, i = input && typeof input === 'object' ? input : {};
  const fixed = Array.isArray(i.fixed) ? i.fixed : d.fixed;
  return {
    feePercent: num(i.feePercent, d.feePercent, 50), feeFixed: num(i.feeFixed, d.feeFixed, 100),
    conversionPercent: num(i.conversionPercent, d.conversionPercent, 50),
    stripeFeePercent: num(i.stripeFeePercent, d.stripeFeePercent, 50), stripeFeeFixed: num(i.stripeFeeFixed, d.stripeFeeFixed, 100),
    phoneCostPerMinute: num(i.phoneCostPerMinute, d.phoneCostPerMinute, 100),
    fixed: fixed.slice(0, 20).map(f => ({ name: String(f?.name ?? '').trim().slice(0, 60) || 'Cost', amount: num(f?.amount, 0, 1e6), currency: f?.currency === 'USD' ? 'USD' : 'ILS' })),
    ilsPerUsd: num(i.ilsPerUsd, d.ilsPerUsd, 100) || d.ilsPerUsd,
    usdPerGbp: num(i.usdPerGbp, d.usdPerGbp, 100) || d.usdPerGbp,
    selfEmploymentPercent: num(i.selfEmploymentPercent, d.selfEmploymentPercent, 100),
    federalPercent: num(i.federalPercent, d.federalPercent, 100),
    statePercent: num(i.statePercent, d.statePercent, 100),
    otherTaxPercent: num(i.otherTaxPercent, d.otherTaxPercent, 100),
    yearRates: Object.fromEntries(Object.entries(i.yearRates && typeof i.yearRates === 'object' ? i.yearRates : {}).filter(([y, r]) => /^20\d\d$/.test(y) && Number(r) > 0 && Number(r) < 100).slice(0, 30).map(([y, r]) => [y, Math.round(Number(r) * 10000) / 10000])),
    reportEmail: i.reportEmail === undefined ? d.reportEmail : Boolean(i.reportEmail)
  };
}

// The conversion every report uses (also the customer list, cloud/customers.mjs).
export { toIls };

export const monthOf = t => new Date(t).toISOString().slice(0, 7);
export function lastMonths(count, now = Date.now()) {
  const d = new Date(now), out = [];
  for (let k = count - 1; k >= 0; k--) out.push(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - k, 1)).toISOString().slice(0, 7));
  return out;
}
export function previousMonth(now = Date.now()) { return lastMonths(2, now)[0]; }

const round = n => Math.round(n * 100) / 100;
// Orders from before Stripe have no provider: they were PayPal.
export const providerOf = order => order.provider === 'stripe' ? 'stripe' : 'paypal';
// Shekels for one unit of a sale's currency (orders with none are in shekels).
export const ilsRate = (currency, s) => currency === 'USD' ? s.ilsPerUsd : currency === 'GBP' ? s.usdPerGbp * s.ilsPerUsd : 1;
// An order with its amount, refund and fee in shekels, for the reports.
export function orderInIls(order, s) {
  const rate = ilsRate(order.currency, s);
  if (rate === 1) return order;
  const by = v => v === null || v === undefined ? v : round(v * rate);
  return { ...order, currency: 'ILS', amount: by(order.amount), refunded: by(order.refunded), fee: by(order.fee) };
}
// What Stripe or PayPal kept on one order, in the order's currency: its own figure when it
// sent one, else the estimate (the fixed part of the estimate is set in shekels).
export function orderFee(order, s) {
  // A fully refunded order with no fee figure (e.g. a test order) costs nothing.
  if ((order.fee === null || order.fee === undefined) && Number(order.refunded) >= Number(order.amount)) return { fee: 0, estimated: false };
  if (Number.isFinite(order.fee) && order.fee !== null) return { fee: order.fee, estimated: false };
  const stripe = providerOf(order) === 'stripe';
  return { fee: round(order.amount * (stripe ? s.stripeFeePercent : s.feePercent) / 100 + (stripe ? s.stripeFeeFixed : s.feeFixed) / ilsRate(order.currency, s)), estimated: true };
}
const toIls = (amount, currency, s) => amount * ilsRate(currency, s);

// orders: rows paid in this month (status paid / paid-not-given / refunded);
// expenses: rows for this month; phoneSeconds: caller time used this month.
export function monthReport(month, { orders, expenses, phoneSeconds }, s) {
  let gross = 0, refunds = 0, fees = 0, feesEstimated = false, paypalKept = 0;
  const products = {};
  for (const sold of orders) {
    const o = orderInIls(sold, s);
    gross += o.amount;
    refunds += o.refunded ?? 0;
    const f = orderFee(o, s); fees += f.fee; feesEstimated ||= f.estimated;
    // Only PayPal's shekel and pound balances are converted later: Stripe converts as it pays
    // (in its fee), and dollars need no conversion.
    if (providerOf(o) === 'paypal' && sold.currency !== 'USD') paypalKept += o.amount - (o.refunded ?? 0) - f.fee;
    const key = productKey(o);
    products[key] = products[key] ?? { count: 0, amount: 0 };
    products[key].count++; products[key].amount += o.amount - (o.refunded ?? 0);
  }
  const revenue = gross - refunds;
  const phoneMinutes = Math.round((phoneSeconds ?? 0) / 60);
  // Real bills entered for the month (Telnyx, PayPal conversion) replace the estimates.
  const phoneBills = expenses.some(e => e.category === 'phone'), fxBills = expenses.some(e => e.category === 'fx');
  const phone = phoneBills ? 0 : phoneMinutes * s.phoneCostPerMinute;
  const fixed = s.fixed.filter(f => !(phoneBills && /telnyx|phone|טלפון/i.test(f.name))).reduce((sum, f) => sum + toIls(f.amount, f.currency, s), 0);
  const manual = expenses.reduce((sum, e) => sum + toIls(e.amount, e.currency, s), 0);
  const conversion = fxBills ? 0 : Math.max(0, paypalKept) * s.conversionPercent / 100;
  const expensesTotal = phone + fixed + manual;
  const net = revenue - fees - conversion - expensesTotal;
  const profit = Math.max(0, net);
  const selfEmployment = profit * 0.9235 * s.selfEmploymentPercent / 100;
  const income = profit * (s.federalPercent + s.statePercent) / 100;
  const otherTax = profit * s.otherTaxPercent / 100;
  const taxes = selfEmployment + income + otherTax;
  const r = round;
  return {
    month, sales: orders.length, gross: r(gross), refunds: r(refunds), revenue: r(revenue),
    fees: r(fees), feesEstimated, conversion: r(conversion), afterPaypal: r(revenue - fees - conversion),
    phoneMinutes, phoneBills, fxBills, phone: r(phone), fixed: r(fixed), manual: r(manual), expenses: r(expensesTotal),
    net: r(net), selfEmployment: r(selfEmployment), incomeTax: r(income), otherTax: r(otherTax), taxes: r(taxes), afterTax: r(net - taxes),
    usd: { revenue: r(revenue / s.ilsPerUsd), net: r(net / s.ilsPerUsd), afterTax: r((net - taxes) / s.ilsPerUsd), taxes: r(taxes / s.ilsPerUsd) },
    products: Object.fromEntries(Object.entries(products).map(([k, v]) => [k, { count: v.count, amount: r(v.amount) }]))
  };
}
export function productKey(o) {
  if (o.kind === 'member') return 'member';
  if (o.kind === 'minutes') return 'minutes';
  if (o.kind === 'phones') return 'phones';
  return `pass${o.players ?? ''}`;
}
export const PRODUCT_NAMES = { member: 'Membership', minutes: 'Extra minutes', phones: 'Phones', pass50: 'Pass 50', pass100: 'Pass 100', pass150: 'Pass 150', pass200: 'Pass 200' };

const csvCell = v => { const t = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(t) || /^[=+\-@]/.test(t) ? `"${(/^[=+\-@]/.test(t) ? `'${t}` : t).replaceAll('"', '""')}"` : t; };
export function ordersCsv(orders, s) {
  const head = ['date', 'order', 'payment_id', 'email', 'item', 'game', 'status', 'currency', 'amount', 'payment_fee', 'fee_estimated', 'refunded', 'net', 'provider'];
  const rows = orders.map(o => {
    const f = orderFee(o, s);
    return [o.paid_at ? new Date(o.paid_at).toISOString() : new Date(o.created_at).toISOString(), o.id, o.provider_id, o.email, PRODUCT_NAMES[productKey(o)] ?? productKey(o), o.slug, o.status, o.currency, o.amount, o.status === 'paid' || o.status === 'refunded' || o.status === 'paid-not-given' ? f.fee : '', f.estimated ? 'yes' : 'no', o.refunded ?? 0, o.status === 'paid' || o.status === 'refunded' || o.status === 'paid-not-given' ? round(o.amount - (o.refunded ?? 0) - f.fee) : '', providerOf(o)];
  });
  return [head, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

// ----- the monthly email -----
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ils = n => `₪${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const usd = n => `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export function reportText(r, site) {
  const name = new Date(`${r.month}-01T00:00:00Z`).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const lines = [
    ['Sales', String(r.sales)],
    ['Gross sales', ils(r.gross)], ['Refunds', `-${ils(r.refunds)}`], ['Revenue (before fees)', ils(r.revenue)],
    [`Payment fees (Stripe/PayPal)${r.feesEstimated ? ' (part estimated)' : ''}`, `-${ils(r.fees)}`], ['PayPal currency conversion (est.)', `-${ils(r.conversion)}`],
    ['After payment fees', ils(r.afterPaypal)],
    [`Phone minutes (${r.phoneMinutes.toLocaleString('en-US')} min)`, `-${ils(r.phone)}`], ['Fixed monthly costs', `-${ils(r.fixed)}`], ['Other expenses', `-${ils(r.manual)}`],
    ['Net profit', `${ils(r.net)}  (${usd(r.usd.net)})`],
    ['Self-employment tax (est.)', `-${ils(r.selfEmployment)}`], ['US income tax (est.)', `-${ils(r.incomeTax)}`], ...(r.otherTax ? [['Other income tax, e.g. Israel (est.)', `-${ils(r.otherTax)}`]] : []),
    ['Set aside for taxes', `${ils(r.taxes)}  (${usd(r.usd.taxes)})`],
    ['Left after taxes', `${ils(r.afterTax)}  (${usd(r.usd.afterTax)})`]
  ];
  const subject = `KavPop! revenue report: ${name}`;
  const note = 'Tax lines are rough set-aside estimates from the rates on the admin page, not tax advice. Check with your accountant.';
  const text = `${subject}\n\n${lines.map(([a, b]) => `${a}: ${b}`).join('\n')}\n\n${note}\nDetails and CSV: ${site}/admin#_money\n`;
  const bold = new Set(['Revenue (before fees)', 'After payment fees', 'Net profit', 'Set aside for taxes', 'Left after taxes']);
  const html = `<!doctype html><html><body style="margin:0;background:#f7f2ff;font-family:Arial,Helvetica,sans-serif;color:#1a0a24">
<div style="max-width:560px;margin:0 auto;padding:24px">
<div style="background:#1b0e4d;color:#ffc81f;border-radius:16px 16px 0 0;padding:18px 22px;font-size:22px;font-weight:bold">KavPop! <span style="color:#fff6e6;font-weight:normal;font-size:16px">${esc(name)} report</span></div>
<table role="presentation" style="width:100%;border-collapse:collapse;background:#fff;border-radius:0 0 16px 16px">
${lines.map(([a, b]) => `<tr><td style="padding:9px 22px;border-top:1px solid #eee6fb;${bold.has(a) ? 'font-weight:bold' : 'color:#5f5880'}">${esc(a)}</td><td style="padding:9px 22px;border-top:1px solid #eee6fb;text-align:right;white-space:nowrap;${bold.has(a) ? 'font-weight:bold' : ''}">${esc(b)}</td></tr>`).join('\n')}
</table>
<p style="font-size:12px;color:#5f5880;line-height:1.5">${esc(note)}<br><a href="${esc(site)}/admin#_money" style="color:#7b1fff">Open the money page</a></p>
</div></body></html>`;
  return { subject, text, html };
}
export function mimeMessage({ from, to, subject, text, html, now = Date.now() }) {
  const boundary = `kp${crypto.randomUUID().replaceAll('-', '')}`;
  const b64 = s => Buffer.from(s, 'utf8').toString('base64').replace(/.{76}/g, '$&\r\n');
  return [
    `From: KavPop! <${from}>`, `To: ${to}`, `Subject: =?UTF-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`,
    `Date: ${new Date(now).toUTCString()}`, `Message-ID: <${crypto.randomUUID()}@${from.split('@')[1]}>`, 'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`, '',
    `--${boundary}`, 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '', b64(text),
    `--${boundary}`, 'Content-Type: text/html; charset=utf-8', 'Content-Transfer-Encoding: base64', '', b64(html),
    `--${boundary}--`, ''
  ].join('\r\n');
}
