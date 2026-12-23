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
  return async (route, body, headers = {}, method = body ? 'POST' : 'GET') => {
    const r = await worker.fetch(new Request(`https://kavpop.test${route}`, { method, headers: { cookie, ...(body ? { 'content-type': 'application/json' } : {}), ...headers }, body: body && JSON.stringify(body) }), env);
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
// All these accounts come from one address: start each test with a fresh sign-up limit.
test.beforeEach(async () => (await env.HUB.instance('hub')).object.attempts.clear());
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

const upload = async slug => (await browser()(`/api/submit/${slug}/image`, { type: 'image/png', data: PNG })).url;
const stored = image => count('images', 'name', image.slice('/uploads/'.length));
const send = (slug, image) => browser()(`/api/submit/${slug}`, { text: 'What is this?', answers: ['X'], answersHe: [''], correctIndex: 0, image });
const quizWith = image => ({ title: 't', languages: ['en'], questions: [{ id: 'q1', text: 'a', textHe: '', answers: ['1', '2'], answersHe: ['', ''], correctIndex: 0, seconds: 20, image }] });
const saveQuiz = (go, slug, quiz) => go(`/g/${slug}/api/quiz`, quiz, {}, 'PUT');
// Holds back a room's answer to one internal request until go() is called.
async function hold(slug, route) {
  const room = (await env.ROOM.instance(slug)).object, real = room.fetch.bind(room);
  let go, reached;
  const gate = new Promise(done => { go = done; }), waiting = new Promise(done => { reached = done; });
  room.fetch = async request => { if (new URL(request.url).pathname === route) { reached(); await gate; } return real(request); };
  return { go, waiting };
}

test('deleting a game takes every picture uploaded for it, and never another game\'s', async () => {
  const v = await person('v@example.com'), x = await person('x@example.com');
  const theirs = await upload(v.slug), unused = await upload(x.slug);
  assert.equal((await saveQuiz(v.go, v.slug, quizWith(theirs))).status, 200);
  // Someone names the other game's picture in a sent question and in their own quiz.
  assert.equal((await send(x.slug, theirs)).status, 201);
  assert.equal((await saveQuiz(x.go, x.slug, quizWith(theirs))).status, 200);
  assert.equal((await x.go(`/api/games/${x.slug}/delete`, {})).status, 200);
  assert.equal(stored(theirs), 1);
  assert.equal(stored(unused), 0, 'a picture that was uploaded but not used goes too');
  assert.equal((await v.go(`/api/games/${v.slug}/delete`, {})).status, 200);
  assert.equal(stored(theirs), 0);
});

test('pictures from before they were saved with their game: a shared one stays, a game\'s own goes', async () => {
  const v = await person('old1@example.com'), x = await person('old2@example.com');
  const shared = await upload(v.slug), own = await upload(x.slug);
  await saveQuiz(v.go, v.slug, quizWith(shared));
  await send(x.slug, shared); await send(x.slug, own);
  sql.exec(`UPDATE images SET slug = NULL`);
  (await env.HUB.instance('hub')).object.ctx.storage.kv.delete('pictures-v1');
  assert.equal((await x.go(`/api/games/${x.slug}/delete`, {})).status, 200);
  assert.deepEqual([stored(shared), stored(own)], [1, 0]);
});

test('games made or paid for while another game is being deleted are kept', async () => {
  const a = await person('race1@example.com'), b = await person('race2@example.com');
  const hub = (await env.HUB.instance('hub')).object, gate = await hold(a.slug, '/internal/destroy');
  const deleting = a.go(`/api/games/${a.slug}/delete`, {});
  await gate.waiting;
  const { slug: made } = await b.go('/api/games', { title: 'New', languages: ['en'] });
  await hub.grantPass(b.slug, 100, 3);
  gate.go();
  assert.equal((await deleting).status, 200);
  assert.ok(hub.game(made));
  assert.equal(hub.game(b.slug).pass.players, 100);
  assert.equal(hub.game(a.slug), undefined);
});

test('a game being made while its account is deleted does not stay behind', async () => {
  const a = await person('race3@example.com'), hub = (await env.HUB.instance('hub')).object;
  const realRoom = hub.room.bind(hub); let go, reached;
  const gate = new Promise(done => { go = done; }), waiting = new Promise(done => { reached = done; });
  hub.room = slug => ({ fetch: async (url, init) => { if (String(url).endsWith('/internal/init')) { reached(); await gate; } return realRoom(slug).fetch(url, init); } });
  const making = a.go('/api/games', { title: 'Late', languages: ['en'] });
  await waiting;
  assert.equal((await a.go('/api/account/delete', { password: 'secret-123' })).status, 200);
  go();
  assert.equal((await making).status, 401);
  hub.room = realRoom;
  assert.equal(hub.games().filter(g => g.owner === a.id).length, 0);
});

test('an account stays when one of its games cannot be deleted, so the person can try again', async () => {
  const a = await person('fail@example.com'), room = (await env.ROOM.instance(a.slug)).object, real = room.fetch.bind(room);
  room.fetch = async request => new URL(request.url).pathname === '/internal/destroy' ? new Response('{}', { status: 500 }) : real(request);
  assert.equal((await a.go('/api/account/delete', { password: 'secret-123' })).status, 502);
  assert.equal(count('users', 'id', a.id), 1);
  room.fetch = real;
  assert.equal((await a.go('/api/account/delete', { password: 'secret-123' })).status, 200);
});

test('deleting an account does not change the month\'s sign-up count', async () => {
  const a = await person('count@example.com'), hub = (await env.HUB.instance('hub')).object;
  const signups = () => hub.hubFeed(1).months.at(-1).signups;
  const before = signups();
  assert.equal((await a.go('/api/account/delete', { password: 'secret-123' })).status, 200);
  assert.equal(signups(), before);
});

test('deleting a game hangs up on its callers, counts their minutes, and a late answer does not bring it back', async () => {
  const a = await person('calls@example.com'), room = (await env.ROOM.instance(a.slug)).object;
  const realFetch = globalThis.fetch, asked = [];
  globalThis.fetch = async (url, init) => {
    if (!String(url).startsWith('https://api.telnyx.com/')) return realFetch(url, init);
    asked.push(String(url));
    // A voice prompt that Telnyx is slow to answer.
    if (!String(url).endsWith('/hangup')) await new Promise((done, fail) => init.signal.addEventListener('abort', () => fail(new Error('stopped'))));
    return new Response('{}');
  };
  try {
    room.telnyx.apiKey = 'mock';
    await saveQuiz(a.go, a.slug, quizWith(null));
    assert.equal((await a.go(`/g/${a.slug}/api/game`, { action: 'lobby' })).status, 200);
    const seconds = () => [...sql.exec(`SELECT COALESCE(SUM(seconds), 0) AS n FROM phone_usage`)][0].n, before = seconds();
    for (const n of [1, 2]) assert.equal((await room.fetch(new Request('https://room/internal/phone-adopt', { method: 'POST', body: JSON.stringify({ callId: `call-${n}`, from: `+97250000001${n}` }) }))).status, 200);
    assert.equal((await a.go(`/api/games/${a.slug}/delete`, {})).status, 200);
    assert.deepEqual([1, 2].map(n => asked.some(url => url.includes(`/call-${n}/`) && url.endsWith('/hangup'))), [true, true]);
    assert.equal(seconds() - before, 120);
    assert.deepEqual([...room.ctx.storage.kv.list()], []);
  } finally { globalThis.fetch = realFetch; }
});
