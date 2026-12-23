// The private customer list for the owner's dashboard (cloud/customers.mjs, HUB.md "Customer list").
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDecipheriv, hkdfSync } from 'node:crypto';
import { DEFAULT_FINANCE, cleanFinance } from '../cloud/finance.mjs';
import { signRequest, checkRequest, sealAnswer, customerKeyReady, pageOf, customerRecord } from '../cloud/customers.mjs';

const KEY = 'test-customer-key-AAAAAAAAAAAAAAAAAAAAAAAAAAAA', TIME = '1798000000', NONCE = 'A'.repeat(24);
const TARGET = '/api/hub/v1/customers?limit=200', SIGNATURE = 'idSku0wM4ZRitJgbSUVgIy32SyFcCtTVjMnaXjGpG28';
const s = cleanFinance(DEFAULT_FINANCE);

// Opens an answer the way the dashboard does, with Node's own crypto rather than the code under test.
function open({ hub, sealed }, { time, nonce }) {
  assert.equal(hub, 1);
  const [version, iv, data] = sealed.split('.'), bytes = Buffer.from(data, 'base64url');
  assert.equal(version, 'v1');
  const decipher = createDecipheriv('aes-256-gcm', Buffer.from(hkdfSync('sha256', KEY, 'kav-hub', 'customers-seal-v1', 32)), Buffer.from(iv, 'base64url'));
  decipher.setAAD(Buffer.from(`kav-hub-customers-v1\nkavpop\n${time}\n${nonce}`));
  decipher.setAuthTag(bytes.subarray(-16));
  return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(0, -16)), decipher.final()]).toString('utf8'));
}

test('the format\'s own test values: signature and sealed answer', async () => {
  assert.equal(await signRequest(KEY, { target: TARGET, time: TIME, nonce: NONCE }), SIGNATURE);
  const body = { currency: 'ILS', customers: [], next: null };
  const answer = await sealAnswer(KEY, { time: TIME, nonce: NONCE }, body, new Uint8Array(12));
  assert.deepEqual(answer, { hub: 1, sealed: 'v1.AAAAAAAAAAAAAAAA.BoX50Rl7Z-7vb3k3Iag35K7urAJ7TwLQKrMdyP2sTEUBC4S2sIe261wvBKxCg0K4EAFrV71P1EwNLyJCIQ' });
  // A real answer has a new random iv every time.
  const [a, b] = await Promise.all([1, 2].map(() => sealAnswer(KEY, { time: TIME, nonce: NONCE }, body)));
  assert.notEqual(a.sealed.split('.')[1], b.sealed.split('.')[1]);
  assert.deepEqual(open(a, { time: TIME, nonce: NONCE }), body);
});

test('a request passes only with the right signature, time and nonce', async () => {
  const check = (change = {}, { key = KEY, target = TARGET, now = Number(TIME) * 1000 } = {}) => checkRequest(key, { target, now, headers: new Headers({ authorization: `HubHmac ${SIGNATURE}`, 'x-hub-time': TIME, 'x-hub-nonce': NONCE, ...change }) });
  assert.deepEqual(await check(), { time: TIME, nonce: NONCE });
  assert.ok(await check({}, { now: (Number(TIME) + 300) * 1000 }));
  assert.equal(await check({}, { now: (Number(TIME) + 301) * 1000 }), null);
  assert.equal(await check({}, { now: (Number(TIME) - 301) * 1000 }), null);
  assert.equal(await check({ authorization: `HubHmac ${SIGNATURE.replace('id', 'ie')}` }), null);
  assert.equal(await check({ authorization: `Bearer ${SIGNATURE}` }), null);
  assert.equal(await check({ authorization: '' }), null);
  assert.equal(await check({ 'x-hub-nonce': 'B'.repeat(24) }), null);
  assert.equal(await check({ 'x-hub-time': String(Number(TIME) + 1) }), null);
  assert.equal(await check({}, { target: '/api/hub/v1/customers?limit=100' }), null);
  assert.equal(await check({}, { key: `${KEY}x` }), null);
  // A nonce or time of the wrong form is refused even when it is signed.
  for (const [time, nonce] of [[TIME, 'short'], [TIME, 'A'.repeat(65)], [TIME, `${'A'.repeat(20)}!`], [`${TIME}000`, NONCE]]) {
    assert.equal(await check({ authorization: `HubHmac ${await signRequest(KEY, { target: TARGET, time, nonce })}`, 'x-hub-time': time, 'x-hub-nonce': nonce }), null);
  }
  assert.equal(customerKeyReady(undefined), false);
  assert.equal(customerKeyReady('k'.repeat(42)), false);
  assert.equal(customerKeyReady('k'.repeat(43)), true);
  assert.deepEqual(pageOf(new URLSearchParams('')), { limit: 200, after: '' });
  for (const bad of ['limit=0', 'limit=201', 'limit=x', 'limit=', 'after=a%20b']) assert.equal(pageOf(new URLSearchParams(bad)), null, bad);
});

test('a record adds up paid orders and refunds in shekels', () => {
  const now = Date.UTC(2026, 11, 20), at = d => Date.UTC(2026, 11, d);
  const user = { id: 'u1', email: 'dov@example.com', name: '', created_at: at(1), member_until: now + 1000 };
  const orders = [
    { kind: 'member', amount: 69, currency: 'ILS', refunded: 0, paid_at: at(5) },
    { kind: 'minutes', amount: 10, currency: 'USD', refunded: 4, refunded_at: at(9), paid_at: at(3) }
  ];
  const r = customerRecord(user, { orders, games: [{}, {}], s, now });
  assert.equal(r.name, null);
  assert.equal(r.plan, 'Membership'); assert.equal(r.status, 'active');
  assert.equal(r.orders, 2); assert.equal(r.paid_total, 69 + 10 * s.ilsPerUsd); assert.equal(r.refunded_total, Math.round(4 * s.ilsPerUsd * 100) / 100);
  assert.equal(r.first_paid_at, '2026-12-03T00:00:00.000Z'); assert.equal(r.last_paid_at, '2026-12-05T00:00:00.000Z');
  assert.equal(r.marketing_ok, null); assert.equal(r.marketing_at, null);
  assert.deepEqual(r.usage, { games: 2 });
  assert.deepEqual(r.events.map(e => [e.at.slice(8, 10), e.kind]), [['09', 'refund'], ['05', 'payment'], ['03', 'payment'], ['01', 'signup']]);
  assert.equal(r.events[1].text, 'Membership, 69 ILS');
  // Membership over: a game's live pass counts, then free.
  const later = { ...user, member_until: 1 };
  assert.equal(customerRecord(later, { games: [{ pass: { until: now + 1 } }], s, now }).plan, 'Game pass');
  assert.equal(customerRecord(later, { games: [{ hold: { until: now + 1 } }], s, now }).plan, 'Game pass');
  const phones = customerRecord(later, { orders: [{ kind: 'phones', amount: 12, currency: 'USD', paid_at: at(4) }, { kind: 'member', amount: 24, currency: 'GBP', refunded: 24, refunded_at: at(6), paid_at: at(5) }], s, now });
  const pounds = Math.round(24 * s.usdPerGbp * s.ilsPerUsd * 100) / 100;
  assert.deepEqual([phones.paid_total, phones.refunded_total], [Math.round((12 * s.ilsPerUsd + pounds) * 100) / 100, pounds]);
  assert.equal(phones.events[2].text, `Phones, ${Math.round(12 * s.ilsPerUsd * 100) / 100} ILS`);
  assert.deepEqual([customerRecord(later, { games: [{ pass: null }], s, now })].map(x => [x.plan, x.status, x.first_paid_at]), [['Free', 'free', null]]);
  const many = Array.from({ length: 30 }, (_, i) => ({ ...orders[0], paid_at: at(1) + i }));
  assert.equal(customerRecord(user, { orders: many, s, now }).events.length, 20);
});

test('the address, end to end: signed, sealed, paged, with nothing private in it', async () => {
  const { makeEnv } = await import('../host/server.mjs');
  const worker = (await import('../cloud/worker.mjs')).default;
  const env = makeEnv(fs.mkdtempSync(path.join(os.tmpdir(), 'kk-customers-')));
  delete env.HUB_CUSTOMER_KEY;
  const send = (target, headers = {}) => worker.fetch(new Request(`https://kavpop.test${target}`, { headers }), env);
  let count = 0;
  const signed = async target => {
    const time = String(Math.floor(Date.now() / 1000)), nonce = `nonce-for-tests-${++count}`;
    const response = await send(target, { authorization: `HubHmac ${await signRequest(KEY, { target, time, nonce })}`, 'x-hub-time': time, 'x-hub-nonce': nonce });
    return { response, time, nonce };
  };
  const list = async (query = '') => {
    const { response, ...asked } = await signed(`/api/hub/v1/customers${query}`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    return open(await response.json(), asked);
  };

  // No key, or a short one: off, even for a signed request.
  assert.equal((await signed(TARGET)).response.status, 404);
  env.HUB_CUSTOMER_KEY = 'short';
  assert.equal((await signed(TARGET)).response.status, 404);
  env.HUB_CUSTOMER_KEY = KEY;
  assert.equal((await send(TARGET)).status, 401);
  env.HUB_TOKEN = 'hub-token-for-tests-0123456789';
  assert.equal((await send(TARGET, { authorization: `Bearer ${env.HUB_TOKEN}` })).status, 401);
  assert.equal((await signed('/api/hub/v1/customers?limit=201')).response.status, 400);
  assert.deepEqual(await list(), { currency: 'ILS', customers: [], next: null });

  const { sql, ctx } = (await env.HUB.instance('hub')).object;
  const id = n => `u${String(n).padStart(20, '0')}`, day = Date.UTC(2026, 11, 1);
  for (let n = 1; n <= 7; n++) sql.exec(`INSERT INTO users (id, email, name, pass, created_at, is_admin, two_step_phone, two_step_codes) VALUES (?, ?, ?, 'pbkdf2$secret', ?, ?, '972501234567', '["code-hash"]')`, id(n), `person${n}@example.com`, `Person ${n}`, day + n, n === 4 ? 1 : 0);
  const order = (n, status, amount, refunded = 0) => sql.exec(`INSERT INTO orders (id, user_id, kind, slug, amount, currency, status, provider_id, created_at, paid_at, note, refunded, refunded_at, landing) VALUES (?, ?, 'member', 'secret-slug', ?, 'ILS', ?, 'cs_private', ?, ?, 'private note', ?, ?, '{"source":"google","campaign":"purim"}')`, crypto.randomUUID(), id(n), amount, status, day, day, refunded, refunded ? day + 5 : null);
  order(1, 'paid', 69); order(1, 'paid-not-given', 45); order(1, 'refunded', 99, 20);
  order(1, 'new', 500); order(1, 'sent', 500); order(4, 'paid', 69);
  ctx.storage.kv.put('games', [{ slug: 'a', owner: id(1) }, { slug: 'b', owner: id(1) }, { slug: 'c', owner: 'admin' }, { slug: 'd', owner: 'guest' }]);

  const all = await list('?limit=200');
  assert.deepEqual(all.customers.map(c => c.id), [1, 2, 3, 5, 6, 7].map(id));
  const [first] = all.customers;
  assert.deepEqual([first.name, first.email, first.orders, first.paid_total, first.refunded_total, first.usage], ['Person 1', 'person1@example.com', 3, 213, 20, { games: 2 }]);
  // Confirmed only when the code was typed; an empty value counts as not confirmed.
  sql.exec(`UPDATE users SET email_confirmed_at = ? WHERE id = ?`, day, id(2));
  assert.deepEqual((await list()).customers.map(c => c.email_confirmed), [false, true, false, false, false, false]);
  // Only the agreed fields, and none of the private values that are in the tables.
  const fields = ['id', 'name', 'email', 'email_confirmed', 'created_at', 'plan', 'status', 'orders', 'paid_total', 'refunded_total', 'first_paid_at', 'last_paid_at', 'marketing_ok', 'marketing_at', 'usage', 'events'];
  for (const c of all.customers) assert.deepEqual(Object.keys(c), fields);
  const text = JSON.stringify(all);
  for (const hidden of ['972501234567', 'person4@', 'pbkdf2', 'code-hash', 'cs_private', 'private note', 'google', 'purim', 'secret-slug']) assert.ok(!text.includes(hidden), hidden);

  // Pages: no gaps or repeats, also when an account from an earlier page is deleted on the way.
  const seen = [];
  let after = '', pages = 0;
  do {
    const page = await list(`?limit=2${after && `&after=${after}`}`);
    seen.push(...page.customers.map(c => c.id)); after = page.next;
    if (++pages === 1) sql.exec(`DELETE FROM users WHERE id = ?`, id(2));
  } while (after);
  assert.equal(pages, 3);
  assert.deepEqual(seen, [1, 2, 3, 5, 6, 7].map(id));
  // One of the owner's own accounts, marked in Admin > Accounts, is left out too.
  sql.exec(`UPDATE users SET not_customer = 1 WHERE id = ?`, id(7));
  assert.deepEqual((await list()).customers.map(c => c.id), [1, 3, 5, 6].map(id));
  sql.exec(`UPDATE users SET not_customer = 0 WHERE id = ?`, id(7));
  // The deleted account is gone from the next pull.
  assert.deepEqual((await list()).customers.map(c => c.id), [1, 3, 5, 6, 7].map(id));
});

test('the privacy page tells people about the customer records and the AI assistant, in both languages', () => {
  const page = fs.readFileSync(new URL('../public/privacy.html', import.meta.url), 'utf8');
  const [he, en] = [/<section class="card" lang="he">[\s\S]*?<\/section>/, /<section class="card" lang="en"[\s\S]*?<\/section>/].map(r => r.exec(page)[0]);
  assert.match(he, /רישומי הלקוחות הפנימיים/); assert.match(he, /Claude של חברת Anthropic/);
  for (const text of [he, en]) for (const name of ['Stripe', 'PayPal', 'Google', 'Telnyx', 'Cloudflare', 'href="/games"']) assert.ok(text.includes(name), name);
  assert.match(he, /קוד כדי לוודא/); assert.match(en, /email you a code/);
  assert.match(en, /internal customer records/); assert.match(en, /Claude, by Anthropic/);
});
