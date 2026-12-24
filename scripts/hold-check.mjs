// Paying per phone, end to end: real signed calls, a card hold, then the charge. Run against `wrangler dev` or
// host/server.mjs, never the live site. The server needs STRIPE_SECRET_KEY and STRIPE_API_BASE:
//   - a stand-in for Stripe whose checkout is already paid, or
//   - Stripe's own sandbox, with STRIPE_SANDBOX=1 here: test cards are then used, and every amount is read back from Stripe.
//   BASE=http://localhost:8787 PHONE_TO=<a number in TELNYX_PHONE_NUMBERS> TELNYX_TEST_KEY_FILE=<private key PEM> DEV_LOG=<output of wrangler dev, for the emailed sign-up code> node scripts/hold-check.mjs
import { createPrivateKey, randomUUID, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';

const BASE = process.env.BASE || 'http://localhost:8787', TO = process.env.PHONE_TO, SANDBOX = process.env.STRIPE_SANDBOX === '1';
const STRIPE = process.env.STRIPE_API_BASE || 'https://api.stripe.com', KEY = process.env.STRIPE_SECRET_KEY || '';
if (/kavpop\.com/.test(BASE)) throw new Error('Not on the live site.');
const priv = createPrivateKey(readFileSync(process.env.TELNYX_TEST_KEY_FILE));
let failures = 0;
const ok = (good, name, extra) => { console.log(`${good ? 'ok  ' : 'FAIL'} ${name}`, good ? '' : JSON.stringify(extra ?? '')); if (!good) failures++; };

let cookie = '';
const site = async (path, body, method) => {
  const r = await fetch(BASE + path, { method: method ?? (body ? 'POST' : 'GET'), redirect: 'manual', headers: { cookie, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
  for (const c of r.headers.getSetCookie()) if (c.startsWith('kk_user=')) cookie = c.split(';')[0];
  return { status: r.status, location: r.headers.get('location'), body: await r.json().catch(() => null) };
};
const stripe = async (path, form) => {
  const r = await fetch(STRIPE + path, { method: form ? 'POST' : 'GET', headers: { Authorization: `Bearer ${KEY}`, ...(form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) }, body: form && new URLSearchParams(form).toString() });
  return r.json();
};
const telnyx = async (event_type, payload) => {
  const body = JSON.stringify({ data: { id: randomUUID(), event_type, occurred_at: new Date().toISOString(), payload } }), ts = String(Math.floor(Date.now() / 1000));
  const r = await fetch(`${BASE}/api/telnyx`, { method: 'POST', headers: { 'content-type': 'application/json', 'telnyx-timestamp': ts, 'telnyx-signature-ed25519': sign(null, Buffer.from(`${ts}|${body}`), priv).toString('base64') }, body });
  return r.json().catch(() => null);
};
// One phone calls, types the game code, and hangs up (or stays on the line). Resolves to whether it got into the game.
const phoneCall = async (n, code, stay = false) => {
  const id = `v3:${randomUUID()}`;
  await telnyx('call.initiated', { call_control_id: id, direction: 'incoming', from: `+97250${String(1000000 + n)}`, to: TO, connection_id: 'c1' });
  await telnyx('call.answered', { call_control_id: id });
  const r = await telnyx('call.gather.ended', { call_control_id: id, digits: code, client_state: btoa('route') });
  if (!stay) await telnyx('call.hangup', { call_control_id: id });
  return Boolean(r?.routed);
};
// What the buyer does on Stripe's page. The stand-in's checkout is paid from the start.
const payAt = async (url, card = 'pm_card_visa') => {
  if (!SANDBOX) return {};
  const id = /cs_test_[A-Za-z0-9]+/.exec(url)?.[0], page = await stripe(`/v1/payment_pages/${id}`);
  return stripe(`/v1/payment_pages/${id}/confirm`, { payment_method: card, expected_amount: String(page.total_summary?.due ?? page.amount_total ?? '') });
};
const newGame = async () => {
  const { slug } = (await site('/api/games', { title: 'Hold check', languages: ['en'] })).body;
  await site(`/g/${slug}/api/quiz`, { title: 'Hold check', titleHe: '', questions: [{ text: 'Two plus two?', textHe: '', answers: ['3', '4'], answersHe: ['', ''], correctIndex: 1, seconds: 20 }] }, 'PUT');
  await site(`/g/${slug}/api/game`, { action: 'lobby' });
  return slug;
};
const gameOf = async slug => (await site('/api/games')).body.games.find(g => g.slug === slug);
const open = async (slug, phones, currency) => {
  const buy = await site('/api/buy', { kind: 'phones', slug, phones, currency });
  ok(buy.status === 200 && buy.body.url, `${currency}: a payment page opens for ${phones} phones`, buy);
  const paid = await payAt(buy.body.url);
  if (paid.error) ok(false, 'the test card is accepted', paid.error);
  // The page the buyer comes back to; in the sandbox its address is in the session.
  const back = SANDBOX ? (await stripe(`/v1/checkout/sessions/${/cs_test_[A-Za-z0-9]+/.exec(buy.body.url)[0]}`)).success_url : buy.body.url;
  const r = await site(new URL(back).pathname + new URL(back).search);
  ok(r.location === '/games?paid=phones', 'coming back from the payment opens the phones', r);
};

if (SANDBOX) ok((await stripe('/v1/balance')).livemode === false, 'the Stripe key is a test key');
if (failures) process.exit(1);
const email = `hold${Date.now()}@example.com`, signup = await site('/api/account/signup', { email, password: 'secret-123', name: 'Hold check' });
if (signup.body?.step === 'email') {
  let code;
  for (let i = 0; i < 20 && !code; i++) {
    await new Promise(done => setTimeout(done, 250));
    code = readFileSync(process.env.DEV_LOG, 'utf8').split(`To: ${email}\n`)[1]?.match(/Subject: (\d{6}) /)?.[1];
  }
  await site('/api/account/signup/verify', { check: signup.body.check, code });
}
const cases = [['USD', 24, 22, 13.2], ['GBP', 30, 21, 10.5], ['ILS', 60, 25, 50], ['ILS', 5, 0, 0]];
for (const [currency, phones, calls, charge] of cases) {
  const slug = await newGame();
  await open(slug, phones, currency);
  const { code } = await gameOf(slug);
  let joined = 0;
  for (let i = 0; i < calls; i++) joined += await phoneCall(i, code);
  // The first two call again and stay on the line: still the same phones.
  for (let i = 0; i < Math.min(2, calls); i++) await phoneCall(i, code, true);
  ok(joined === calls, `${calls} phones get in`, joined);
  const hold = (await gameOf(slug)).hold;
  ok(hold?.phones === calls && Math.abs(hold.amount - charge) < 0.001, `the count is ${calls} phones, ${charge} ${currency}`, hold);
  const done = await site(`/api/games/${slug}/finish-phones`, {});
  ok(done.status === 200 && Math.abs(done.body.amount - charge) < 0.001, `charged ${charge} ${currency}`, done);
  const after = await gameOf(slug), minutes = calls + Math.min(2, calls);
  ok(after.hold === null && after.phoneMinutesUsed === minutes, `the phones are closed, and all ${minutes} calls ended and counted`, after);
}
if (SANDBOX) {
  const intents = (await stripe(`/v1/payment_intents?limit=${cases.length}`)).data.reverse();
  intents.forEach((p, i) => ok(p.livemode === false && p.amount_received === Math.round(cases[i][3] * 100) && p.status === (cases[i][3] ? 'succeeded' : 'canceled'), `Stripe says the same: ${p.status}, ${p.amount_received} of ${p.amount} ${p.currency}`, p.id));
}
console.log(failures ? `${failures} FAILED` : 'ALL OK'); process.exit(failures ? 1 : 0);
