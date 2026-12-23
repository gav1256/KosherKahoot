// Confirming the email address: a code at sign-up, and for accounts made before (cloud/mail.mjs, cloud/hub.mjs).
// Cloudflare Email Sending is replaced by a list of the messages it would get.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { codeMessage, CODE_FROM } from '../cloud/mail.mjs';

const { makeEnv } = await import('../host/server.mjs');
const worker = (await import('../cloud/worker.mjs')).default;
const env = Object.assign(makeEnv(fs.mkdtempSync(path.join(os.tmpdir(), 'kk-email-'))), { MAINT_KEY: 'maint-key-for-tests' });
const hub = await env.HUB.instance('hub'), { sql } = hub.object;
const PASSWORD = 'secret-123';

const sent = [];
let fail = null;
const mail = { async send(message) { if (fail) throw Object.assign(new Error('no'), { code: fail }); sent.push(message); return { messageId: 'x' }; } };
const codeIn = message => /\n(\d{6})\n/.exec(message.text)[1];
const wrong = code => code === '000000' ? '000001' : '000000';
test.beforeEach(() => { env.CODE_MAIL = mail; fail = null; sent.length = 0; });

let ips = 0;
function browser() {
  let cookie = '';
  const ip = `10.0.0.${++ips}`; // sign-ups are limited per address
  return async (route, body, headers = {}) => {
    const r = await worker.fetch(new Request(`https://kavpop.test${route}`, { method: body ? 'POST' : 'GET', headers: { cookie, 'cf-connecting-ip': ip, ...(body ? { 'content-type': 'application/json' } : {}), ...headers }, body: body && JSON.stringify(body) }), env);
    const set = r.headers.getSetCookie().find(c => c.startsWith('kk_user='));
    if (set) cookie = set.split(';')[0];
    return { status: r.status, set, ...(await r.json().catch(() => ({}))) };
  };
}
const row = email => [...sql.exec(`SELECT * FROM users WHERE email = ?`, email)][0];
const checks = email => [...sql.exec(`SELECT * FROM email_checks WHERE email = ?`, email)];
const signup = (go, email, extra = {}) => go('/api/account/signup', { email, password: PASSWORD, name: 'Dov', ...extra });
// An account from before this feature.
async function oldAccount(email) {
  delete env.CODE_MAIL;
  const go = browser();
  assert.equal((await signup(go, email)).status, 200);
  env.CODE_MAIL = mail;
  return go;
}

test('sign-up: no account and no session until the emailed code is typed', async () => {
  const go = browser(), first = await signup(go, ' New@Example.com ', { language: 'fr' });
  assert.deepEqual([first.status, first.step, first.email, first.set], [200, 'email', 'new@example.com', undefined]);
  assert.equal(row('new@example.com'), undefined);
  assert.equal((await go('/api/me')).user, null);

  // One message, to the customer only, from the do-not-reply address.
  assert.equal(sent.length, 1);
  const [message] = sent, code = codeIn(message);
  assert.equal(message.to, 'new@example.com'); assert.equal(message.from.email, CODE_FROM);
  for (const key of ['cc', 'bcc', 'replyTo']) assert.equal(message[key], undefined);
  assert.match(message.subject, /Votre code/);
  assert.ok(!JSON.stringify(first).includes(code));

  assert.equal((await go('/api/account/signup/verify', { check: first.check, code: wrong(code) })).status, 403);
  assert.equal((await go('/api/account/signup/verify', { check: crypto.randomUUID(), code })).status, 410);
  // The check of a sign-up cannot confirm another account.
  const other = await oldAccount('other@example.com');
  assert.equal((await other('/api/account/email/confirm', { check: first.check, code })).status, 410);
  assert.equal(row('other@example.com').email_confirmed_at, null);

  const done = await go('/api/account/signup/verify', { check: first.check, code: `${code.slice(0, 3)} ${code.slice(3)}` });
  assert.equal(done.status, 200); assert.match(done.set, /^kk_user=u/);
  assert.ok(row('new@example.com').email_confirmed_at > 0); assert.equal(row('new@example.com').name, 'Dov');
  const me = await go('/api/me');
  assert.deepEqual([me.user.email, me.user.confirmEmail], ['new@example.com', false]);
  assert.equal(checks('new@example.com').length, 0);
  // Once only, and the password works.
  assert.equal((await go('/api/account/signup/verify', { check: first.check, code })).status, 410);
  assert.equal((await browser()('/api/account/signin', { email: 'new@example.com', password: PASSWORD })).status, 200);
  assert.equal((await signup(browser(), 'new@example.com')).status, 409);
});

test('five wrong codes or half an hour end a sign-up', async () => {
  const go = browser(), a = await signup(go, 'late@example.com'), code = codeIn(sent[0]);
  for (let i = 0; i < 5; i++) assert.equal((await go('/api/account/signup/verify', { check: a.check, code: wrong(code) })).status, 403);
  assert.equal((await go('/api/account/signup/verify', { check: a.check, code })).status, 429);
  const b = await signup(go, 'late@example.com'), second = codeIn(sent[1]);
  sql.exec(`UPDATE email_checks SET created_at = created_at - ? WHERE id = ?`, 31 * 60000, b.check);
  assert.equal((await go('/api/account/signup/verify', { check: b.check, code: second })).status, 410);
  assert.equal(row('late@example.com'), undefined);
  // Unfinished sign-ups do not stay: the hourly clean-up removes them after a day.
  assert.equal(checks('late@example.com').length, 2);
  sql.exec(`UPDATE email_checks SET created_at = created_at - ? WHERE email = 'late@example.com'`, 24 * 3600000);
  assert.ok(await hub.ctx.storage.getAlarm());
  await hub.object.alarm();
  assert.equal(checks('late@example.com').length, 0);
});

test('two people signing up with one address: only the code in its own form counts, and the second one is told', async () => {
  const mine = browser(), theirs = browser();
  const a = await signup(theirs, 'shared@example.com'), b = await signup(mine, 'shared@example.com');
  const [codeA, codeB] = sent.map(codeIn);
  if (codeA !== codeB) assert.equal((await theirs('/api/account/signup/verify', { check: a.check, code: codeB })).status, 403);
  assert.equal((await mine('/api/account/signup/verify', { check: b.check, code: codeB })).status, 200);
  assert.equal((await theirs('/api/account/signup/verify', { check: a.check, code: codeA })).status, 410);
});

test('sending again gives the same code, and one address gets at most 5 emails an hour and 10 a day', async () => {
  const go = browser(), a = await signup(go, 'again@example.com');
  for (let i = 0; i < 4; i++) assert.equal((await go('/api/account/email/resend', { check: a.check })).status, 200);
  assert.equal(sent.length, 5); assert.equal(new Set(sent.map(codeIn)).size, 1);
  assert.equal((await go('/api/account/email/resend', { check: a.check })).status, 429);
  assert.equal((await signup(browser(), 'again@example.com')).status, 429);
  assert.equal(sent.length, 5);
  sql.exec(`UPDATE email_checks SET created_at = created_at - ? WHERE email = 'again@example.com'`, 2 * 3600000);
  const b = await signup(browser(), 'again@example.com');
  for (let i = 0; i < 4; i++) assert.equal((await go('/api/account/email/resend', { check: b.check })).status, 200);
  sql.exec(`UPDATE email_checks SET created_at = created_at - ? WHERE email = 'again@example.com'`, 2 * 3600000);
  assert.equal((await signup(browser(), 'again@example.com')).status, 429);
  assert.equal((await go('/api/account/email/resend', { check: 'nope' })).status, 410);
});

test('our email down or not set up: sign-up still works, unconfirmed; a bad address is refused', async () => {
  for (const [i, code] of ['E_SENDER_DOMAIN_NOT_AVAILABLE', 'E_RECIPIENT_NOT_ALLOWED', 'E_DAILY_LIMIT_EXCEEDED', 'E_INTERNAL_SERVER_ERROR'].entries()) {
    fail = code;
    const go = browser(), r = await signup(go, `down${i}@example.com`);
    assert.equal(r.status, 200, code); assert.match(r.set, /^kk_user=u/);
    assert.equal(row(`down${i}@example.com`).email_confirmed_at, null);
    assert.equal((await go('/api/me')).user.confirmEmail, true);
    assert.equal((await go('/api/account/email/start', {})).status, 503);
    assert.equal(checks(`down${i}@example.com`).length, 0);
  }
  fail = 'E_RECIPIENT_SUPPRESSED';
  assert.equal((await signup(browser(), 'bad@example.com')).status, 422);
  assert.equal(row('bad@example.com'), undefined);
});

test('an existing account keeps working and can confirm its address', async () => {
  const go = await oldAccount('old@example.com');
  assert.equal((await go('/api/me')).user.confirmEmail, true);
  assert.equal((await go('/api/games', { title: 'Party', languages: ['en'] })).status, 201);
  assert.equal((await browser()('/api/account/email/start', {})).status, 401);

  const started = await go('/api/account/email/start', { language: 'he' }), code = codeIn(sent[0]);
  assert.deepEqual([started.status, started.email, sent[0].to], [200, 'old@example.com', 'old@example.com']);
  assert.match(sent[0].html, /dir="rtl"/);
  // Not someone else's session, not signed out, and not as a sign-up.
  const other = await oldAccount('old2@example.com');
  for (const who of [other, browser()]) assert.equal((await who('/api/account/email/confirm', { check: started.check, code })).status, 410);
  assert.equal((await go('/api/account/signup/verify', { check: started.check, code })).status, 410);
  assert.equal((await go('/api/account/email/confirm', { check: started.check, code: wrong(code) })).status, 403);
  assert.equal(row('old@example.com').email_confirmed_at, null);
  assert.equal((await go('/api/account/email/confirm', { check: started.check, code })).status, 200);
  assert.equal((await go('/api/me')).user.confirmEmail, false);
  assert.equal((await go('/api/account/email/start', {})).status, 409);
  assert.equal(row('old2@example.com').email_confirmed_at, null);

  const { users } = await browser()('/api/admin/users', undefined, { 'x-maint-key': env.MAINT_KEY });
  assert.deepEqual(['old@example.com', 'old2@example.com'].map(e => users.find(u => u.email === e).emailConfirmed), [true, false]);
});

test('deleting an account ends its waiting codes, and a new account starts unconfirmed', async () => {
  const go = await oldAccount('gone@example.com');
  await go('/api/account/email/start', {});
  assert.equal((await go('/api/account/delete', { password: PASSWORD })).status, 200);
  assert.equal(checks('gone@example.com').length, 0);
  await oldAccount('gone@example.com');
  assert.equal(row('gone@example.com').email_confirmed_at, null);
});

test('the message: every language, the code, and nothing a visitor typed', () => {
  for (const lang of ['he', 'en', 'yi', 'fr', '<b>', undefined]) {
    const m = codeMessage('a@example.com', '123456', lang);
    for (const part of [m.subject, m.text, m.html]) assert.ok(part.includes('123456'));
    assert.ok(m.text.includes('support@kavpop.com')); assert.ok(!m.html.includes('undefined'));
  }
  const config = fs.readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  assert.ok(config.includes(`"allowed_sender_addresses": ["${CODE_FROM}"]`));
});
