// Website figures without cookies (Kav Hub's "traffic" block, see HUB.md): the small pure parts that the Stats
// Durable Object (cloud/stats.mjs) and the tests share. Nothing here stores an IP address or a visitor id.
//
// A page sends one beacon per page view (public/stats.js): the path, the device type and the landing page of the
// tab (referring site's host name and utm_source / utm_medium / utm_campaign, kept in sessionStorage for that tab
// only). Marked buttons (data-track) send a click beacon. Counting happens on the server, by day.

export const VISIT_GAP_MS = 30 * 60 * 1000;
export const KEEP_DAYS = 400;
export const DEVICES = ['mobile', 'tablet', 'desktop'];
// How many different rows one month may have per list before the rest are added up as "(other)",
// so made-up paths or campaigns cannot fill the store.
export const ROW_CAP = { page: 500, source: 300, campaign: 300, click: 200, country: 300, device: 3 };
// How many rows of each list go to the hub per month (HUB.md).
export const FEED_TOP = { page: 50, source: 50, campaign: 100, click: 100, country: 60, device: 3 };
export const OTHER = '(other)';

// User agents of crawlers, link previews and headless browsers: never counted.
const BOT = /bot|crawl|spider|slurp|preview|scrape|fetch|headless|lighthouse|pagespeed|facebookexternalhit|whatsapp|telegram|embedly|curl|wget|python|java\/|go-http|node-fetch|axios|okhttp|monitor|uptime/i;
export function isBot(userAgent) {
  const ua = String(userAgent ?? '');
  return !ua || ua.length < 20 || BOT.test(ua);
}

export const dayOf = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
export const monthOfDay = day => day.slice(0, 7);
// The first day still kept, and its month.
export const keepFromDay = (now = Date.now()) => dayOf(now - (KEEP_DAYS - 1) * 86400000);

const text = (value, max) => String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
// A campaign word, lower case. Anything that looks like an email address or a phone number is dropped.
function word(value, max = 60) {
  const v = text(value, max).toLowerCase();
  return /@|\d{7,}/.test(v) ? '' : v;
}
// A referring site's host name: "google.com", or "" for none (direct).
export function cleanHost(value) {
  let h = text(value, 120).toLowerCase();
  if (/^[a-z][a-z0-9+.-]*:\/\//.test(h)) { try { h = new URL(h).hostname; } catch { return ''; } }
  h = h.replace(/^www\./, '').replace(/\.$/, '');
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(h) || h === 'localhost' ? h : '';
}
// A page path: no query string, no fragment, no address or number that could name a person.
export function cleanPath(value) {
  let p = text(value, 200).split(/[?#]/)[0];
  if (!p.startsWith('/') || p.startsWith('//')) return '';
  p = p.replace(/\/{2,}/g, '/');
  if (/@/.test(p)) return '';
  // Every game's own pages count as one page each: "/g/*/join", "/g/*/submit".
  p = p.replace(/^\/g\/[^/]+/, '/g/*');
  // Long digit runs (phone numbers, join codes) become "#".
  return p.replace(/\d{5,}/g, '#');
}
// The landing page of a tab, as the browser sends it: { r: referrer host, s, m, c: utm source/medium/campaign }.
export function cleanLanding(input) {
  const i = input && typeof input === 'object' ? input : {};
  return { ref: cleanHost(i.r ?? i.ref), source: word(i.s ?? i.source), medium: word(i.m ?? i.medium), campaign: word(i.c ?? i.campaign) };
}
export const hasCampaign = landing => Boolean(landing && (landing.source || landing.medium || landing.campaign));

// One beacon from public/stats.js. Returns null for anything that is not a page view or a click.
export function cleanBeacon(input) {
  const i = input && typeof input === 'object' ? input : {};
  const path = cleanPath(i.p);
  if (i.t === 'view') {
    if (!path) return null;
    return { type: 'view', path, device: DEVICES.includes(i.d) ? i.d : 'desktop', landing: cleanLanding(i.l) };
  }
  if (i.t === 'click') {
    const event = text(i.e, 40).toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (!event) return null;
    const label = text(i.lb, 60).toLowerCase();
    return { type: 'click', path, event, label: /@|\d{7,}/.test(label) ? '' : label };
  }
  return null;
}
export function cleanCountry(value) {
  const c = text(value, 2).toUpperCase();
  return /^[A-Z]{2}$/.test(c) && c !== 'XX' && c !== 'T1' ? c : '';
}

const round = n => Math.round(n * 100) / 100;
const top = (rows, n, by) => rows.sort((a, b) => by(b) - by(a)).slice(0, n);

// The hub's "traffic" block from the stored rows.
// days: [{ date, views, visitors, visits, bounces, clicks, signups }]
// items: [{ month, kind, a, b, c, views, visits, count, signups, paying, revenue }]
export function trafficBlock({ days = [], items = [] }) {
  const block = { days: [], pages: [], sources: [], campaigns: [], clicks: [], countries: [], devices: [] };
  block.days = [...days].sort((x, y) => (x.date < y.date ? -1 : 1)).slice(-KEEP_DAYS)
    .map(d => ({ date: d.date, views: d.views, visitors: d.visitors, visits: d.visits, bounces: Math.max(0, d.bounces), clicks: d.clicks, signups: d.signups }));
  const months = [...new Set(items.map(i => i.month))].sort();
  for (const month of months) {
    const of = kind => items.filter(i => i.month === month && i.kind === kind);
    block.pages.push(...top(of('page'), FEED_TOP.page, i => i.views).map(i => ({ month, path: i.a, views: i.views, visits: i.visits })));
    block.sources.push(...top(of('source'), FEED_TOP.source, i => i.visits).map(i => ({ month, source: i.a, visits: i.visits, signups: i.signups })));
    block.campaigns.push(...top(of('campaign'), FEED_TOP.campaign, i => i.visits + i.signups + i.paying).map(i => ({ month, source: i.a, medium: i.b, campaign: i.c, visits: i.visits, signups: i.signups, paying_customers: i.paying, revenue: round(i.revenue) })));
    block.clicks.push(...top(of('click'), FEED_TOP.click, i => i.count).map(i => ({ month, event: i.a, label: i.b, count: i.count })));
    block.countries.push(...top(of('country'), FEED_TOP.country, i => i.visits).map(i => ({ month, country: i.a, visits: i.visits })));
    block.devices.push(...top(of('device'), FEED_TOP.device, i => i.visits).map(i => ({ month, device: i.a, visits: i.visits })));
  }
  return block;
}
