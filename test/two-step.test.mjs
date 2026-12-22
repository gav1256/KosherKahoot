// Two-step sign-in, end to end on the Node host: the admin's authenticator code, and accounts that
// call the phone line and hear a code. Telnyx is replaced by a list of the commands it would get.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { generateKeyPairSync, sign, randomUUID } from 'node:crypto';

const keys = generateKeyPairSync('ed25519');
Object.assign(process.env, {
  ADMIN_PASSWORD: 'right horse battery', MAINT_KEY: 'maint', TELNYX_API_KEY: 'mock', PHONE_DISPLAY: 'live',
  TELNYX_PUBLIC_KEY: keys.publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64'), TELNYX_PHONE_NUMBERS: 'IL:+97239707202,US:+18455528767'
});
const spoken = [], realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (!String(url).startsWith('https://api.telnyx.com/')) return realFetch(url, init);
  spoken.push({ url: String(url), ...JSON.parse(init.body) });
  return new Response('{}');
};
const { start } = await import('../host/server.mjs');
const { totp, totpStep, savedPhone, callerDigits, base32, fromBase32 } = await import('../cloud/twostep.mjs');

const { server, env, url } = await start({ port: 0, dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'kk-two-step-')) });
test.after(() => server.close());

function browser() {
  const jar = new Map();
  return async (route, body, headers = {}) => {
    const r = await fetch(url + route, { method: body ? 'POST' : 'GET', redirect: 'manual', headers: { cookie: [...jar].map(c => c.join('=')).join('; '), ...(body ? { 'content-type': 'application/json' } : {}), ...headers }, body: body && JSON.stringify(body) });
    for (const c of r.headers.getSetCookie()) { const [, name, value] = /^([^=]+)=([^;]*)/.exec(c); if (value) jar.set(name, value); else jar.delete(name); }
    const text = await r.text(); let data; try { data = JSON.parse(text); } catch { data = {}; }
    return { status: r.status, cookies: r.headers.getSetCookie().length, ...data };
  };
}
async function webhook(event_type, callId, payload = {}) {
  const raw = Buffer.from(JSON.stringify({ data: { id: randomUUID(), event_type, occurred_at: new Date().toISOString(), payload: { call_control_id: callId, ...payload } } }));
  const timestamp = String(Math.floor(Date.now() / 1000));
  const r = await fetch(`${url}/api/telnyx`, { method: 'POST', headers: { 'telnyx-timestamp': timestamp, 'telnyx-signature-ed25519': sign(null, Buffer.concat([Buffer.from(`${timestamp}|`), raw]), keys.privateKey).toString('base64') }, body: raw });
  assert.equal(r.status, 200);
  return r.json();
}
// Calls the line and returns [what was said, the call id].
async function call(from, extra = {}) {
  const id = randomUUID();
  await webhook('call.initiated', id, { direction: 'incoming', from, to: '+97239707202', ...extra });
  await webhook('call.answered', id);
  return [spoken.findLast(c => c.url.includes(id) && c.payload).payload, id];
}
const codeIn = text => /code is: ([\d, ]+)\./.exec(text)?.[1].replace(/\D/g, '');
const now = () => Math.floor(Date.now() / 30000);

test('codes and numbers: RFC 6238 values, a used step is refused, phone numbers in one form', async () => {
  const secret = base32(new TextEncoder().encode('12345678901234567890'));
  assert.deepEqual([...fromBase32(secret)], [...new TextEncoder().encode('12345678901234567890')]);
  assert.equal(await totp(secret, Math.floor(59 / 30)), '287082');
  assert.equal(await totp(secret, Math.floor(1111111109 / 30)), '081804');
  assert.equal(await totpStep(secret, '287082', 0, 59000), 1);
  assert.equal(await totpStep(secret, '287082', 1, 59000), null);
  assert.equal(await totpStep(secret, '287082', 0, 200000), null);
  for (const [dial, typed] of [['972', '050-123-4567'], ['972', '501234567'], ['', '+972 50 123 4567'], ['1', '00972501234567'], ['', '+972 (0)50 1234567']]) assert.equal(savedPhone(dial, typed), '972501234567');
  assert.equal(savedPhone('1', '(202) 555-0123'), '12025550123'); assert.equal(savedPhone('1', '1 202 555 0123'), '12025550123');
  assert.throws(() => savedPhone('', '0501234567')); assert.throws(() => savedPhone('972', 'hello'));
  assert.equal(callerDigits({ from: '+972501234567' }), '972501234567');
  assert.equal(callerDigits({ from: '0501234567' }, '+97239707202'), '972501234567');
  for (const p of [{ from: 'anonymous' }, { from: '' }, { from: 'sip:972501234567@x' }, { from: '+12025550123', shaken_stir_attestation: 'C' }, { from: '+12025550123', shaken_stir_attestation: 'A', shaken_stir_validated: false }]) assert.equal(callerDigits(p), null);
});

test('admin: the password alone is never enough; set-up, code, replay, backup codes, reset', async () => {
  const password = process.env.ADMIN_PASSWORD, a = browser();
  assert.equal((await a('/api/login', { password: 'wrong' })).status, 403);
  const setup = await a('/api/login', { password });
  assert.equal(setup.step, 'setup'); assert.equal(setup.cookies, 0); assert.match(setup.qr, /<svg/);
  assert.equal((await a('/api/admin/users')).status, 401);
  assert.equal((await a('/api/login', { password })).secret, setup.secret, 'a refresh keeps the key that was scanned');
  assert.equal((await a('/api/login', { password, code: '12345' })).status, 403);
  const first = await totp(setup.secret, now());
  const done = await a('/api/login', { password, code: first });
  assert.equal(done.codes.length, 10); assert.equal((await a('/api/admin/users')).status, 200);

  const b = browser(), asked = await b('/api/login', { password });
  assert.equal(asked.step, 'code'); assert.equal(asked.secret, undefined); assert.equal(asked.cookies, 0);
  assert.equal((await b('/api/login', { password, code: first })).status, 403, 'a code works once');
  assert.equal((await b('/api/login', { password: 'wrong', code: done.codes[0] })).status, 403);
  assert.equal((await b('/api/login', { password, code: done.codes[0].toLowerCase() })).ok, true);
  assert.equal((await browser()('/api/login', { password, code: done.codes[0] })).status, 403, 'a backup code works once');

  assert.equal((await a('/api/admin/two-step')).codesLeft, 9);
  assert.equal((await a('/api/admin/two-step', { action: 'reset' })).status, 403, 'a reset needs a code');
  const fresh = await a('/api/admin/two-step', { action: 'codes', code: done.codes[1] });
  assert.equal(fresh.codes.length, 10);
  assert.equal((await browser()('/api/login', { password, code: done.codes[2] })).status, 403, 'old backup codes stop working');
  assert.equal((await a('/api/admin/two-step', { action: 'reset', code: fresh.codes[0] })).ok, true);
  for (const x of [a, b]) assert.equal((await x('/api/admin/users')).status, 401, 'a reset signs out every admin session');
  assert.equal((await a('/api/login', { password })).step, 'setup');
});

test('admin: old one-step cookies are refused, wrong codes lock, and ADMIN_2FA_OFF is the way back in', async () => {
  const password = process.env.ADMIN_PASSWORD, a = browser();
  const { hmac } = await import('../cloud/auth.mjs'), expires = Date.now() + 1e6;
  const { secret } = await (await env.HUB.get(env.HUB.idFromName('hub')).fetch('https://hub/secret')).json();
  assert.equal((await fetch(`${url}/api/admin/users`, { headers: { cookie: `kk_admin=${expires}.${await hmac(secret, `admin.${expires}`)}` } })).status, 401);
  const setup = await a('/api/login', { password });
  await a('/api/login', { password, code: await totp(setup.secret, now()) });
  let last; for (let i = 0; i < 11; i++) last = await a('/api/login', { password, code: 'AAAAA-AAAAA' });
  assert.equal(last.status, 429);
  const c = browser();
  env.ADMIN_2FA_OFF = '1';
  try {
    assert.equal((await c('/api/login', { password: 'wrong' })).status, 403);
    assert.equal((await c('/api/login', { password })).ok, true);
    assert.equal((await c('/api/admin/two-step', { action: 'reset' })).ok, true);
  } finally { delete env.ADMIN_2FA_OFF; }
  assert.equal((await c('/api/admin/users')).status, 401);
  assert.equal((await c('/api/login', { password })).step, 'setup');
});

test('accounts: optional; call from the saved phone, hear the code, type it', async () => {
  const email = 'dana@example.com', password = 'secret-pass', phone = '+972501234567';
  const a = browser(), other = browser();
  await a('/api/account/signup', { email, password });
  assert.equal((await other('/api/account/signin', { email, password })).ok, true, 'without it, the password is enough');
  assert.equal((await browser()('/api/account/two-step')).status, 401);
  assert.equal((await a('/api/account/two-step')).on, false);
  assert.equal((await a('/api/account/two-step/start', { password: 'nope', dial: '972', phone: '0501234567' })).status, 403);
  const setup = await a('/api/account/two-step/start', { password, dial: '972', phone: '0501234567' });
  assert.deepEqual(setup.numbers.map(n => n.country), ['IL', 'US']);
  assert.equal((await a('/api/account/two-step/confirm', { check: setup.id, code: '000000' })).status, 403, 'nobody called yet');
  assert.equal(codeIn((await call('+972500000000'))[0]), undefined, 'another phone hears no code');
  const setupCode = codeIn((await call(phone))[0]);
  assert.match(setupCode, /^\d{6}$/);
  assert.equal((await other('/api/account/two-step/confirm', { check: setup.id, code: setupCode.replace(/./, d => (Number(d) + 1) % 10) })).status, 403);
  const on = await a('/api/account/two-step/confirm', { check: setup.id, code: setupCode });
  assert.equal(on.codes.length, 10);
  assert.equal((await a('/api/me')).user.email, email, 'this browser stays signed in');
  assert.equal((await other('/api/me')).user, null, 'other browsers are signed out');

  assert.equal(codeIn((await call(phone))[0]), undefined, 'no sign-in waiting: a normal game call');
  const wait = await other('/api/account/signin', { email, password });
  assert.equal(wait.step, 'call'); assert.equal(wait.cookies, 0); assert.doesNotMatch(JSON.stringify(wait), /4567/, 'the saved phone is not given away');
  assert.equal((await other('/api/me')).user, null);
  const code = codeIn((await call(phone))[0]);
  assert.equal(codeIn((await call(phone))[0]), code, 'calling again repeats the same code');
  assert.equal((await other('/api/account/verify', { check: wait.check, code: `${code.slice(0, 3)} ${code.slice(3)}` })).ok, true);
  assert.equal((await other('/api/me')).user.email, email);
  assert.equal((await browser()('/api/account/verify', { check: wait.check, code })).status, 410, 'a code works once');

  const lost = browser(), w2 = await lost('/api/account/signin', { email, password });
  assert.equal((await lost('/api/account/verify', { check: w2.check, code: on.codes[0] })).ok, true, 'a backup code works without the phone');
  const guess = browser(), w3 = await guess('/api/account/signin', { email, password });
  const right = codeIn((await call(phone))[0]);
  for (let i = 0; i < 5; i++) assert.equal((await guess('/api/account/verify', { check: w3.check, code: '1' })).status, 403);
  assert.equal((await guess('/api/account/verify', { check: w3.check, code: right })).status, 429, 'five wrong codes close the check');

  assert.equal((await a('/api/account/two-step/off', { password: 'nope' })).status, 403);
  assert.equal((await a('/api/account/two-step/off', { password })).on, false);
  assert.equal((await browser()('/api/account/signin', { email, password })).ok, true);
});

test('admin rights on an account need its two-step sign-in, and the site admin can turn it off for someone', async () => {
  const a = browser(), H = { 'x-maint-key': 'maint' }, m = browser();
  await a('/api/account/signup', { email: 'boss@example.com', password: 'secret-pass' });
  const { users } = await m('/api/admin/users', undefined, H), id = users.find(u => u.email === 'boss@example.com').id;
  await m(`/api/admin/users/${id}`, { isAdmin: true }, H);
  assert.equal((await a('/api/me')).admin, false);
  const s = await a('/api/account/two-step/start', { password: 'secret-pass', dial: '1', phone: '2025550123' });
  await a('/api/account/two-step/confirm', { check: s.id, code: codeIn((await call('+12025550123'))[0]) });
  assert.equal((await a('/api/me')).admin, true);
  await m(`/api/admin/users/${id}`, { twoStep: false }, H);
  assert.equal((await a('/api/me')).admin, false);
  assert.equal((await browser()('/api/account/signin', { email: 'boss@example.com', password: 'secret-pass' })).ok, true);
});

test('game calls still work, also for someone who is signing in', async () => {
  const H = { 'x-maint-key': 'maint' }, m = browser(), a = browser();
  await m('/api/admin/games', { slug: 'calls', title: 'Calls' }, H);
  await fetch(`${url}/g/calls/api/quiz`, { method: 'PUT', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ title: 'T', questions: [{ text: 'Q', answers: ['a', 'b'], correctIndex: 0 }] }) });
  await m('/g/calls/api/game', { action: 'lobby' }, H);
  const code = (await m('/api/games', undefined, H)).games.find(g => g.slug === 'calls').code;
  const [plain, id] = await call('+12025550188');
  assert.match(plain, /Welcome to KavPop! Enter the game code/); assert.doesNotMatch(plain, /sign-in/);
  assert.equal((await webhook('call.gather.ended', id, { digits: code })).routed, true);

  await a('/api/account/signup', { email: 'both@example.com', password: 'secret-pass' });
  await a('/api/account/two-step/start', { password: 'secret-pass', dial: '1', phone: '2025550199' });
  const [both, id2] = await call('+12025550199');
  assert.ok(codeIn(both)); assert.match(both, /Enter the game code/);
  assert.equal((await webhook('call.gather.ended', id2, { digits: code })).routed, true);
  // Pressing nothing after hearing the sign-in code just ends the call.
  const [, id3] = await call('+12025550199');
  await webhook('call.gather.ended', id3, { digits: '' });
  assert.match(spoken.findLast(c => c.url.includes(id3)).payload, /Goodbye/);
});
