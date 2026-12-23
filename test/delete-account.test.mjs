// Deleting an account: by its owner (with the password) and by the site admin.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const { makeEnv } = await import('../host/server.mjs');
const worker = (await import('../cloud/worker.mjs')).default;
const env = Object.assign(makeEnv(fs.mkdtempSync(path.join(os.tmpdir(), 'kk-delete-'))), { MAINT_KEY: 'maint-key-for-tests' });
const ADMIN = { 'x-maint-key': env.MAINT_KEY };
const { sql } = (await env.HUB.instance('hub')).object;
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function browser() {
  let cookie = '';
  return async (route, body, headers = {}) => {
    const r = await worker.fetch(new Request(`https://kavpop.test${route}`, { method: body ? 'POST' : 'GET', headers: { cookie, ...(body ? { 'content-type': 'application/json' } : {}), ...headers }, body: body && JSON.stringify(body) }), env);
    const set = r.headers.getSetCookie().find(c => c.startsWith('kk_user='));
    if (set) cookie = set.split(';')[0];
    return { status: r.status, set, ...(await r.json().catch(() => ({}))) };
  };
}
async function person(email) {
  const go = browser();
  assert.equal((await go('/api/account/signup', { email, password: 'secret-123', name: 'Dov' })).status, 200);
  const { slug } = await go('/api/games', { title: 'Party', languages: ['en'] });
  return { go, slug, id: [...sql.exec(`SELECT id FROM users WHERE email = ?`, email)][0].id };
}
const count = (table, column, value) => [...sql.exec(`SELECT COUNT(*) AS n FROM ${table} WHERE ${column} = ?`, value)][0].n;

test('a person deletes their own account: games, questions and pictures go, others stay, the order stays without a name', async () => {
  const a = await person('a@example.com'), b = await person('b@example.com');
  const picture = async slug => (await browser()(`/api/submit/${slug}/image`, { type: 'image/png', data: PNG })).url;
  const [pa, pb] = [await picture(a.slug), await picture(b.slug)];
  for (const [slug, image] of [[a.slug, pa], [b.slug, pb]]) assert.equal((await browser()(`/api/submit/${slug}`, { author: 'Guest', text: 'What is this?', answers: ['X'], answersHe: [''], correctIndex: 0, image })).status, 201);
  sql.exec(`INSERT INTO orders (id, user_id, kind, amount, currency, status, created_at, paid_at, provider_id) VALUES (?, ?, 'member', 69, 'ILS', 'paid', 1, ?, 'cs_1')`, crypto.randomUUID(), a.id, Date.now());

  // Not without signing in, nor with a wrong password, nor from another site.
  assert.equal((await browser()('/api/account/delete', { password: 'secret-123' })).status, 401);
  assert.equal((await a.go('/api/account/delete', { password: 'wrong-pass' })).status, 403);
  assert.equal((await a.go('/api/account/delete', {})).status, 403);
  assert.equal((await a.go('/api/account/delete', { password: 'secret-123' }, { origin: 'https://evil.example' })).status, 403);
  assert.equal(count('users', 'id', a.id), 1);

  const done = await a.go('/api/account/delete', { password: 'secret-123' });
  assert.equal(done.status, 200);
  assert.match(done.set, /^kk_user=; .*Max-Age=0/);
  assert.equal(count('users', 'id', a.id), 0);
  assert.equal(count('submissions', 'slug', a.slug), 0);
  assert.equal(count('images', 'name', pa.slice('/uploads/'.length)), 0);
  assert.equal((await browser()(`/api/games/${a.slug}`)).status, 404);
  assert.equal((await browser()('/api/account/signin', { email: 'a@example.com', password: 'secret-123' })).status, 403);
  // The other account keeps everything.
  assert.equal((await b.go('/api/me')).user.email, 'b@example.com');
  assert.equal(count('submissions', 'slug', b.slug), 1);
  assert.equal(count('images', 'name', pb.slice('/uploads/'.length)), 1);
  // The payment stays in the admin's orders, with no email address.
  const { orders } = await browser()('/api/admin/orders', undefined, ADMIN);
  assert.deepEqual(orders.map(o => [o.amount, o.status, o.email]), [[69, 'paid', null]]);
  // The address can be used again, for a new empty account.
  const again = await person('a@example.com');
  assert.notEqual(again.id, a.id);
});

test('an old session ends with the account, and wrong passwords are limited', async () => {
  const c = await person('c@example.com');
  for (let i = 0; i < 10; i++) assert.equal((await c.go('/api/account/delete', { password: `wrong-${i}` })).status, 403);
  assert.equal((await c.go('/api/account/delete', { password: 'secret-123' })).status, 429);
  assert.equal((await browser()(`/api/admin/users/${c.id}/delete`, {}, ADMIN)).status, 200);
  assert.equal((await c.go('/api/me')).user, null);
  assert.equal((await c.go('/api/account/delete', { password: 'secret-123' })).status, 401);
});

test('only the admin deletes someone else, and admin accounts are kept', async () => {
  const d = await person('d@example.com'), e = await person('e@example.com');
  assert.equal((await browser()(`/api/admin/users/${d.id}/delete`, {})).status, 401);
  assert.equal((await e.go(`/api/admin/users/${d.id}/delete`, {})).status, 401);
  assert.equal((await browser()(`/api/admin/users/${d.id}`, { isAdmin: true }, ADMIN)).status, 200);
  assert.equal((await browser()(`/api/admin/users/${d.id}/delete`, {}, ADMIN)).status, 409);
  assert.equal((await d.go('/api/account/delete', { password: 'secret-123' })).status, 409);
  assert.equal(count('users', 'id', d.id), 1);
  assert.equal((await browser()(`/api/admin/users/u${'0'.repeat(20)}/delete`, {}, ADMIN)).status, 404);
  // Admin > Accounts > My own account: not a customer.
  assert.equal((await browser()(`/api/admin/users/${e.id}`, { notCustomer: true }, ADMIN)).status, 200);
  const { users } = await browser()('/api/admin/users', undefined, ADMIN);
  assert.equal(users.find(u => u.id === e.id).notCustomer, true);
  assert.equal(users.find(u => u.id === d.id).notCustomer, false);
});

test('a payment that arrives after the account is gone is kept for the admin, not lost', async () => {
  const f = await person('f@example.com'), id = crypto.randomUUID();
  sql.exec(`INSERT INTO orders (id, user_id, kind, amount, currency, status, created_at, provider) VALUES (?, ?, 'member', 69, 'ILS', 'sent', ?, 'stripe')`, id, f.id, Date.now());
  assert.equal((await f.go('/api/account/delete', { password: 'secret-123' })).status, 200);
  await (await env.HUB.instance('hub')).handle(new Request(`https://hub/orders/${id}/paid`, { method: 'POST', body: JSON.stringify({ amount: 69, currency: 'ILS', providerId: 'cs_2' }) }));
  assert.equal([...sql.exec(`SELECT status FROM orders WHERE id = ?`, id)][0].status, 'paid-not-given');
});
