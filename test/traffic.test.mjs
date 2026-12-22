// Cookieless site statistics (cloud/traffic.mjs, cloud/stats.mjs, public/stats.js) and the hub feed's
// "traffic" block (Kav Hub docs/HUB.md, "Website figures").
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cleanPath, cleanHost, cleanBeacon, cleanLanding, isBot, trafficBlock, keepFromDay } from '../cloud/traffic.mjs';

const CHROME = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const FIREFOX = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0';

test('beacon values are cleaned: no query strings, no addresses, no numbers that could name a person', () => {
  assert.equal(cleanPath('/plans?utm_source=x#top'), '/plans');
  assert.equal(cleanPath('/g/rosenthal/join'), '/g/*/join');
  assert.equal(cleanPath('/j/123456'), '/j/#');
  assert.equal(cleanPath('//evil.com/x'), '');
  assert.equal(cleanPath('https://kavpop.com/'), '');
  assert.equal(cleanPath('/me@example.com'), '');
  assert.equal(cleanHost('www.Google.com'), 'google.com');
  assert.equal(cleanHost('https://l.facebook.com/x?y'), 'l.facebook.com');
  assert.equal(cleanHost('not a host'), '');
  assert.deepEqual(cleanLanding({ r: 'www.google.com', s: 'Google', m: 'CPC', c: 'Purim-Quiz' }), { ref: 'google.com', source: 'google', medium: 'cpc', campaign: 'purim-quiz' });
  assert.equal(cleanLanding({ s: 'dov@example.com', c: '0501234567' }).source, '');
  assert.equal(cleanLanding({ c: '0501234567' }).campaign, '');
  assert.equal(cleanBeacon({ t: 'view', p: '/', d: 'phone' }).device, 'desktop');
  assert.equal(cleanBeacon({ t: 'view', p: 'nope' }), null);
  assert.equal(cleanBeacon({ t: 'other', p: '/' }), null);
  assert.deepEqual(cleanBeacon({ t: 'click', p: '/', e: 'Start_Game', lb: 'Hero' }), { type: 'click', path: '/', event: 'start_game', label: 'hero' });
  assert.ok(isBot('Googlebot/2.1 (+http://www.google.com/bot.html)'));
  assert.ok(isBot('Mozilla/5.0 (compatible; bingbot/2.0)'));
  assert.ok(isBot('Mozilla/5.0 HeadlessChrome/120.0 Safari/537.36'));
  assert.ok(isBot('WhatsApp/2.23.20.0'));
  assert.ok(isBot(''));
  assert.ok(!isBot(CHROME) && !isBot(FIREFOX));
  assert.equal(keepFromDay(Date.parse('2026-12-17T12:00:00Z')), '2025-11-13');
});

test('the traffic block has HUB.md field names and keeps the top rows per month', () => {
  const items = [];
  for (let i = 0; i < 60; i++) items.push({ month: '2026-12', kind: 'page', a: `/p${i}`, b: '', c: '', views: i, visits: 1, count: 0, signups: 0, paying: 0, revenue: 0 });
  items.push({ month: '2026-12', kind: 'campaign', a: 'google', b: 'cpc', c: 'purim', views: 0, visits: 3, count: 0, signups: 1, paying: 1, revenue: 69.004 });
  items.push({ month: '2026-11', kind: 'source', a: '', b: '', c: '', views: 0, visits: 7, count: 0, signups: 2, paying: 0, revenue: 0 });
  const block = trafficBlock({ days: [{ date: '2026-12-02', views: 2, visitors: 1, visits: 1, bounces: 0, clicks: 0, signups: 0 }, { date: '2026-12-01', views: 3, visitors: 2, visits: 2, bounces: 1, clicks: 1, signups: 1 }], items });
  assert.deepEqual(Object.keys(block), ['days', 'pages', 'sources', 'campaigns', 'clicks', 'countries', 'devices']);
  assert.equal(block.days[0].date, '2026-12-01');
  assert.equal(block.pages.length, 50);
  assert.equal(block.pages[0].path, '/p59');
  assert.deepEqual(block.campaigns[0], { month: '2026-12', source: 'google', medium: 'cpc', campaign: 'purim', visits: 3, signups: 1, paying_customers: 1, revenue: 69 });
  assert.deepEqual(block.sources[0], { month: '2026-11', source: '', visits: 7, signups: 2 });
});

test('stats.js sends a page view and data-track clicks, and keeps the landing page for the tab only', async () => {
  const sent = [], session = new Map(), listeners = {};
  const ctx = {
    location: { pathname: '/plans', search: '?utm_source=Google&utm_medium=cpc&utm_campaign=purim&gclid=abc', hostname: 'kavpop.com' },
    document: { referrer: 'https://www.google.com/', addEventListener: (type, fn) => { listeners[type] = fn; } },
    navigator: { userAgent: CHROME, webdriver: false, sendBeacon: (url, data) => { sent.push([url, JSON.parse(data)]); return true; } },
    sessionStorage: { getItem: k => session.get(k) ?? null, setItem: (k, v) => session.set(k, v) },
    screen: { width: 412, height: 915 },
    matchMedia: () => ({ matches: true }),
    URL, URLSearchParams, JSON,
    Element: class {}
  };
  ctx.window = ctx;
  const { runInNewContext } = await import('node:vm');
  runInNewContext(fs.readFileSync(new URL('../public/stats.js', import.meta.url), 'utf8'), ctx);
  assert.deepEqual(sent[0], ['/api/stats', { t: 'view', p: '/plans', d: 'mobile', l: { r: 'www.google.com', s: 'Google', m: 'cpc', c: 'purim' } }]);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.KavStats.landing())), { r: 'www.google.com', s: 'Google', m: 'cpc', c: 'purim' });
  assert.equal([...session.keys()].length, 1);
  // A click on a marked button.
  const button = Object.assign(new ctx.Element(), { dataset: { track: 'buy', trackLabel: 'member' } });
  button.closest = () => button;
  listeners.click({ target: button });
  assert.deepEqual(sent[1], ['/api/stats', { t: 'click', p: '/plans', e: 'buy', lb: 'member' }]);
  // The next page of the same tab, inside the site (no referrer, no utm): the landing page stays.
  ctx.location = { pathname: '/games', search: '', hostname: 'kavpop.com' };
  ctx.document.referrer = '';
  runInNewContext(fs.readFileSync(new URL('../public/stats.js', import.meta.url), 'utf8'), ctx);
  assert.deepEqual(sent.at(-1)[1].l, { r: 'www.google.com', s: 'Google', m: 'cpc', c: 'purim' });
  // Robots and automated browsers send nothing.
  const before = sent.length;
  ctx.navigator.webdriver = true;
  runInNewContext(fs.readFileSync(new URL('../public/stats.js', import.meta.url), 'utf8'), ctx);
  assert.equal(sent.length, before);
});

test('public pages load stats.js; host, board and admin pages do not', () => {
  const read = f => fs.readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');
  for (const f of ['home.html', 'home-en.html', 'home-yi.html', 'home-fr.html', 'games.html', 'plans.html', 'suggest.html', 'login.html', 'player.html', 'submit.html', 'privacy.html', 'terms.html', 'blog/index.html', 'blog/phone-quiz.html']) {
    assert.match(read(f), /<script src="\/stats\.js" defer><\/script>/, f);
  }
  for (const f of ['index.html', 'admin.html']) assert.doesNotMatch(read(f), /stats\.js/, f);
  assert.match(read('privacy.html'), /without cookies/);
  for (const [file, mark] of [['home.js', 'data-track="join_game"'], ['home.js', 'data-track="start_game"'], ['plans.js', 'data-track="buy"'], ['games.js', "track('buy'"], ['suggest.js', 'data-track="suggest"'], ['player.js', "dataset.track = 'join_game'"]]) assert.ok(read(file).includes(mark), `${file}: ${mark}`);
});

test('the server counts visits, bounces, sources, campaigns, sign-ups and paid orders without keeping IPs', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kk-stats-'));
  const { makeEnv } = await import('../host/server.mjs');
  const worker = (await import('../cloud/worker.mjs')).default;
  const env = makeEnv(dataDir);
  env.HUB_TOKEN = 'hub-token-for-tests-0123456789';
  const call = (p, { method = 'GET', body, headers = {} } = {}) => worker.fetch(new Request(`https://kavpop.test${p}`, { method, body, headers }), env);
  const beacon = (data, ip, ua = CHROME, extra = {}) => call('/api/stats', { method: 'POST', body: JSON.stringify(data), headers: { 'content-type': 'text/plain;charset=UTF-8', 'cf-connecting-ip': ip, 'user-agent': ua, 'cf-ipcountry': 'IL', ...extra } });
  const ad = { r: 'www.google.com', s: 'google', m: 'cpc', c: 'purim-quiz' };

  // Visitor A: from a Google ad, two pages and a click (not a bounce).
  assert.equal((await beacon({ t: 'view', p: '/', d: 'mobile', l: ad }, '203.0.113.7')).status, 204);
  await beacon({ t: 'view', p: '/plans', d: 'mobile', l: ad }, '203.0.113.7');
  await beacon({ t: 'click', p: '/plans', e: 'buy', lb: 'member' }, '203.0.113.7');
  // Visitor B: direct, one page (a bounce).
  await beacon({ t: 'view', p: '/g/somegame/join?x=1', d: 'desktop', l: { r: '' } }, '198.51.100.9', FIREFOX);
  // Not counted: a robot, the site owner, junk.
  await beacon({ t: 'view', p: '/', d: 'desktop', l: {} }, '192.0.2.1', 'Googlebot/2.1 (+http://www.google.com/bot.html)');
  await beacon({ t: 'view', p: '/', d: 'desktop', l: {} }, '192.0.2.2', FIREFOX, { cookie: 'kk_admin=1.x' });
  assert.equal((await call('/api/stats', { method: 'POST', body: 'not json', headers: { 'cf-connecting-ip': '192.0.2.3', 'user-agent': CHROME } })).status, 204);
  // Another site may not send beacons.
  assert.equal((await beacon({ t: 'view', p: '/', d: 'desktop', l: {} }, '192.0.2.4', CHROME, { origin: 'https://evil.example' })).status, 403);

  // A sign-up from the ad's tab, then a paid order from it.
  const signup = await call('/api/account/signup', { method: 'POST', body: JSON.stringify({ email: 'ad-buyer@example.com', password: 'secret-123', name: 'Dov', landing: ad }), headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.7' } });
  assert.equal(signup.status, 200);
  const hub = await env.HUB.instance('hub');
  const uid = [...hub.object.sql.exec(`SELECT id FROM users WHERE email = 'ad-buyer@example.com'`)][0].id;
  const orderId = crypto.randomUUID();
  hub.object.sql.exec(`INSERT INTO orders (id, user_id, kind, amount, currency, status, created_at, provider, landing) VALUES (?, ?, 'member', 69, 'ILS', 'sent', ?, 'stripe', ?)`, orderId, uid, Date.now(), JSON.stringify(cleanLanding(ad)));
  const paid = await hub.handle(new Request(`https://hub/orders/${orderId}/paid`, { method: 'POST', body: JSON.stringify({ amount: 69, currency: 'ILS', providerId: 'cs_test_1', fee: 4.83 }) }));
  assert.equal((await paid.json()).ok, true);
  // Paying again (return page and webhook together) does not count twice.
  await hub.handle(new Request(`https://hub/orders/${orderId}/paid`, { method: 'POST', body: JSON.stringify({ amount: 69, currency: 'ILS', providerId: 'cs_test_1', fee: 4.83 }) }));

  // The hub feed now has the traffic block.
  assert.equal((await call('/api/hub/v1')).status, 401);
  const feed = await (await call('/api/hub/v1', { headers: { authorization: `Bearer ${env.HUB_TOKEN}` } })).json();
  assert.equal(feed.hub, 1);
  const t = feed.traffic, today = new Date().toISOString().slice(0, 10), month = today.slice(0, 7);
  assert.deepEqual(t.days, [{ date: today, views: 3, visitors: 2, visits: 2, bounces: 1, clicks: 1, signups: 1 }]);
  assert.deepEqual(t.pages.find(p => p.path === '/'), { month, path: '/', views: 1, visits: 1 });
  assert.ok(t.pages.some(p => p.path === '/g/*/join'));
  assert.deepEqual(t.sources.find(s => s.source === 'google.com'), { month, source: 'google.com', visits: 1, signups: 1 });
  assert.deepEqual(t.sources.find(s => s.source === ''), { month, source: '', visits: 1, signups: 0 });
  assert.deepEqual(t.campaigns, [{ month, source: 'google', medium: 'cpc', campaign: 'purim-quiz', visits: 1, signups: 1, paying_customers: 1, revenue: 69 }]);
  assert.deepEqual(t.clicks, [{ month, event: 'buy', label: 'member', count: 1 }]);
  assert.deepEqual(t.countries, [{ month, country: 'IL', visits: 2 }]);
  assert.deepEqual(t.devices.map(d => d.device).sort(), ['desktop', 'mobile']);

  // Nothing that names a visitor is stored: no IP address, no user agent.
  const stats = await env.STATS.instance('stats');
  const stored = JSON.stringify([...stats.object.sql.exec(`SELECT * FROM t_days`), ...stats.object.sql.exec(`SELECT * FROM t_items`), ...stats.object.sql.exec(`SELECT * FROM t_seen`)]);
  for (const secret of ['203.0.113.7', '198.51.100.9', 'Pixel 8', 'Firefox']) assert.ok(!stored.includes(secret), secret);
});

test('visits split after 30 minutes, a new day forgets every visitor, and old rows go after 400 days', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kk-stats2-'));
  const { makeEnv } = await import('../host/server.mjs');
  const env = makeEnv(dataDir);
  const { object: stats } = await env.STATS.instance('stats');
  const meta = { ip: '203.0.113.50', ua: CHROME, country: 'US', site: 'kavpop.com' };
  const view = (p, now) => stats.beacon({ t: 'view', p, d: 'desktop', l: {} }, meta, now);
  const t0 = Date.parse('2026-12-10T08:00:00Z');
  assert.equal((await view('/', t0)).visit, true);
  assert.equal((await view('/plans', t0 + 10 * 60000)).visit, false);
  assert.equal((await view('/', t0 + 45 * 60000)).visit, true); // 35 minutes later: a new visit, a bounce
  const day = () => [...stats.sql.exec(`SELECT * FROM t_days WHERE date = '2026-12-10'`)][0];
  assert.deepEqual({ ...day() }, { date: '2026-12-10', views: 3, visitors: 1, visits: 2, bounces: 1, clicks: 0, signups: 0 });
  const saltBefore = stats.ctx.storage.kv.get('salt').value;
  await view('/', Date.parse('2026-12-11T00:05:00Z'));
  assert.notEqual(stats.ctx.storage.kv.get('salt').value, saltBefore);
  assert.equal([...stats.sql.exec(`SELECT COUNT(*) AS n FROM t_seen`)][0].n, 1);
  assert.equal([...stats.sql.exec(`SELECT visitors FROM t_days WHERE date = '2026-12-11'`)][0].visitors, 1);
  // 400 days on, the first days are gone.
  await view('/', Date.parse('2028-02-20T10:00:00Z'));
  assert.equal([...stats.sql.exec(`SELECT COUNT(*) AS n FROM t_days WHERE date < '2027-01-01'`)][0].n, 0);
  assert.equal([...stats.sql.exec(`SELECT COUNT(*) AS n FROM t_items WHERE month < '2027-01'`)][0].n, 0);
  // Made-up paths cannot fill the store: past the cap they add up as "(other)".
  for (let i = 0; i < 520; i++) stats.item('2028-02', 'page', [`/x${i}`], 'views');
  assert.ok([...stats.sql.exec(`SELECT COUNT(*) AS n FROM t_items WHERE month = '2028-02' AND kind = 'page'`)][0].n <= 501);
});
