// Website statistics without cookies (HUB.md, "Website figures"). Its own small Durable Object, so page views
// never queue behind the games, accounts and payments in the Hub.
//
// Stored: daily counters (views, visits, visitors, bounces, clicks, signups) and monthly lists (pages, sources,
// campaigns, clicks, countries, devices), kept 400 days at most. Not stored: IP addresses, user agents, cookies or
// any id that lasts. A "visitor" is a hash of (today's random salt + IP + user agent + site), kept only for today
// to tell visits apart (a new visit after 30 minutes without a page); at the first beacon of a new day (UTC) the
// salt and every hash are thrown away, so nobody can be followed from one day to the next.
import { DurableObject } from 'cloudflare:workers';
import { json, errorResponse } from './common.mjs';
import { AppError } from '../lib/store.mjs';
import { VISIT_GAP_MS, ROW_CAP, OTHER, dayOf, keepFromDay, cleanBeacon, cleanLanding, cleanCountry, hasCampaign, isBot, trafficBlock } from './traffic.mjs';

const MAX_EVENTS_PER_VISITOR = 500; // a day; more is a script, not a person
const MAX_PAGES_PER_VISIT = 30;

export class Stats extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS t_days (date TEXT PRIMARY KEY, views INTEGER NOT NULL DEFAULT 0, visitors INTEGER NOT NULL DEFAULT 0, visits INTEGER NOT NULL DEFAULT 0, bounces INTEGER NOT NULL DEFAULT 0, clicks INTEGER NOT NULL DEFAULT 0, signups INTEGER NOT NULL DEFAULT 0)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS t_items (month TEXT NOT NULL, kind TEXT NOT NULL, a TEXT NOT NULL, b TEXT NOT NULL DEFAULT '', c TEXT NOT NULL DEFAULT '', views INTEGER NOT NULL DEFAULT 0, visits INTEGER NOT NULL DEFAULT 0, count INTEGER NOT NULL DEFAULT 0, signups INTEGER NOT NULL DEFAULT 0, paying INTEGER NOT NULL DEFAULT 0, revenue REAL NOT NULL DEFAULT 0, PRIMARY KEY (month, kind, a, b, c))`);
    // Today's visitors only (emptied with the salt every day): the hash, when the current visit's last page
    // was seen, and whether that visit is still a one-page visit (a bounce).
    this.sql.exec(`CREATE TABLE IF NOT EXISTS t_seen (hash TEXT PRIMARY KEY, last_at INTEGER NOT NULL, bounce INTEGER NOT NULL, events INTEGER NOT NULL, pages TEXT NOT NULL)`);
  }

  // The day's salt. A new day: new salt, today's hashes gone, and anything older than 400 days removed.
  today(now) {
    const day = dayOf(now);
    let salt = this.ctx.storage.kv.get('salt');
    if (!salt || salt.day !== day) {
      this.sql.exec(`DELETE FROM t_seen`);
      salt = { day, value: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url') };
      this.ctx.storage.kv.put('salt', salt);
      const keep = keepFromDay(now);
      this.sql.exec(`DELETE FROM t_days WHERE date < ?`, keep);
      this.sql.exec(`DELETE FROM t_items WHERE month < ?`, keep.slice(0, 7));
    }
    return salt;
  }
  async visitorHash(salt, ip, ua, site) {
    const bytes = new TextEncoder().encode(`${salt.value}|${ip}|${ua}|${site}`);
    return Buffer.from(await crypto.subtle.digest('SHA-256', bytes)).toString('hex').slice(0, 32);
  }
  day(date, field, by = 1) {
    this.sql.exec(`INSERT INTO t_days (date, ${field}) VALUES (?, ?) ON CONFLICT (date) DO UPDATE SET ${field} = ${field} + excluded.${field}`, date, by);
  }
  // Adds to one row of a monthly list. Past the list's cap, new names are added up as "(other)".
  item(month, kind, names, field, by = 1) {
    let [a, b = '', c = ''] = names;
    const exists = [...this.sql.exec(`SELECT 1 FROM t_items WHERE month = ? AND kind = ? AND a = ? AND b = ? AND c = ?`, month, kind, a, b, c)].length;
    if (!exists && [...this.sql.exec(`SELECT COUNT(*) AS n FROM t_items WHERE month = ? AND kind = ?`, month, kind)][0].n >= ROW_CAP[kind]) {
      [a, b, c] = [OTHER, kind === 'campaign' ? OTHER : '', kind === 'campaign' ? OTHER : ''];
    }
    this.sql.exec(`INSERT INTO t_items (month, kind, a, b, c, ${field}) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (month, kind, a, b, c) DO UPDATE SET ${field} = ${field} + excluded.${field}`, month, kind, a, b, c, by);
  }
  campaignNames(landing) { return [landing.source || '-', landing.medium || '-', landing.campaign || '-']; }

  // A page view or a click from public/stats.js. meta: { ip, ua, country, site } from the Worker; the IP and the
  // user agent are only mixed into today's hash, never stored.
  async beacon(input, meta, now = Date.now()) {
    const b = cleanBeacon(input);
    if (!b || isBot(meta.ua)) return { counted: false };
    const salt = this.today(now), date = salt.day, month = date.slice(0, 7);
    const hash = await this.visitorHash(salt, meta.ip ?? '', meta.ua ?? '', meta.site ?? '');
    const seen = [...this.sql.exec(`SELECT * FROM t_seen WHERE hash = ?`, hash)][0];
    if (seen && seen.events >= MAX_EVENTS_PER_VISITOR) return { counted: false };
    const sameVisit = seen && now - seen.last_at <= VISIT_GAP_MS;

    if (b.type === 'click') {
      this.day(date, 'clicks');
      this.item(month, 'click', [b.event, b.label], 'count');
      if (sameVisit && seen.bounce) this.day(date, 'bounces', -1);
      if (seen) this.sql.exec(`UPDATE t_seen SET last_at = ?, events = events + 1, bounce = ? WHERE hash = ?`, now, sameVisit ? 0 : seen.bounce, hash);
      return { counted: true };
    }

    this.day(date, 'views');
    this.item(month, 'page', [b.path], 'views');
    if (!seen) this.day(date, 'visitors');
    if (!sameVisit) {
      // A new visit: where it came from, on which device, from which country.
      this.day(date, 'visits');
      this.day(date, 'bounces'); // until a second page or a tracked click
      this.item(month, 'page', [b.path], 'visits');
      this.item(month, 'source', [b.landing.ref], 'visits');
      if (hasCampaign(b.landing)) this.item(month, 'campaign', this.campaignNames(b.landing), 'visits');
      const country = cleanCountry(meta.country);
      if (country) this.item(month, 'country', [country], 'visits');
      this.item(month, 'device', [b.device], 'visits');
      this.sql.exec(`INSERT INTO t_seen (hash, last_at, bounce, events, pages) VALUES (?, ?, 1, 1, ?) ON CONFLICT (hash) DO UPDATE SET last_at = excluded.last_at, bounce = 1, events = events + 1, pages = excluded.pages`, hash, now, JSON.stringify([b.path]));
      return { counted: true, visit: true };
    }
    // Another page in the same visit: no longer a bounce.
    if (seen.bounce) this.day(date, 'bounces', -1);
    const pages = (() => { try { return JSON.parse(seen.pages); } catch { return []; } })();
    if (!pages.includes(b.path) && pages.length < MAX_PAGES_PER_VISIT) { this.item(month, 'page', [b.path], 'visits'); pages.push(b.path); }
    this.sql.exec(`UPDATE t_seen SET last_at = ?, bounce = 0, events = events + 1, pages = ? WHERE hash = ?`, now, JSON.stringify(pages), hash);
    return { counted: true, visit: false };
  }

  // A new account. landing: the tab's landing page, sent with the sign-up form.
  signup(landingInput, now = Date.now()) {
    const date = this.today(now).day, month = date.slice(0, 7);
    this.day(date, 'signups');
    if (!landingInput) return { ok: true };
    const landing = cleanLanding(landingInput);
    this.item(month, 'source', [landing.ref], 'signups');
    if (hasCampaign(landing)) this.item(month, 'campaign', this.campaignNames(landing), 'signups');
    return { ok: true };
  }
  // A paid order (any payment provider), with the landing page sent at checkout. amount: in shekels.
  paid(landingInput, amount, now = Date.now()) {
    const landing = cleanLanding(landingInput), value = Math.round(Number(amount) * 100) / 100;
    if (!hasCampaign(landing) || !Number.isFinite(value) || value < 0) return { ok: true, counted: false };
    const month = this.today(now).day.slice(0, 7), names = this.campaignNames(landing);
    this.item(month, 'campaign', names, 'paying');
    this.item(month, 'campaign', names, 'revenue', value);
    return { ok: true, counted: true };
  }
  traffic() {
    return trafficBlock({ days: [...this.sql.exec(`SELECT * FROM t_days ORDER BY date`)], items: [...this.sql.exec(`SELECT * FROM t_items`)] });
  }

  // Internal only: the Worker (and the Hub, for payments) are the only callers.
  async fetch(request) {
    const url = new URL(request.url), method = request.method;
    try {
      if (url.pathname === '/beacon' && method === 'POST') { const { beacon, meta } = await request.json(); return json(200, await this.beacon(beacon, meta ?? {})); }
      if (url.pathname === '/signup' && method === 'POST') return json(200, this.signup((await request.json()).landing));
      if (url.pathname === '/paid' && method === 'POST') { const { landing, amount } = await request.json(); return json(200, this.paid(landing, amount)); }
      if (url.pathname === '/traffic' && method === 'GET') return json(200, { traffic: this.traffic() });
      throw new AppError('Route not found.', 404);
    } catch (error) { return errorResponse(error); }
  }
}
