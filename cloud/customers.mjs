// The private customer list for the owner's dashboard: GET /api/hub/v1/customers (HUB.md, "Customer list").
// The pure parts: checking the signed request, one customer's record, and sealing the answer. The rows come from
// cloud/hub.mjs (customerPage) and the address is in cloud/worker.mjs.
//
// Never in a record: phone numbers (two_step_phone, callers), passwords and codes, provider ids, order notes, and
// where someone came from (orders.landing): the privacy page promises totals only.
import { PROGRAM } from './hubfeed.mjs';
import { PRODUCT_NAMES, productKey, toIls } from './finance.mjs';

export const PAGE_LIMIT = 200;
const MIN_KEY = 43, CLOCK_SECONDS = 300, MAX_EVENTS = 20;
const enc = new TextEncoder();
const b64 = bytes => Buffer.from(bytes).toString('base64url');
const round = n => Math.round(n * 100) / 100;
const iso = t => Number(t) > 0 ? new Date(Number(t)).toISOString() : null;

// With no key, or one too short to be a real one, the address is off.
export const customerKeyReady = key => typeof key === 'string' && key.length >= MIN_KEY;

// Two separate keys from HUB_CUSTOMER_KEY: one checks requests, the other seals answers.
async function deriveKey(key, info, algorithm, usage) {
  const base = await crypto.subtle.importKey('raw', enc.encode(key), 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('kav-hub'), info: enc.encode(info) }, base, 256);
  return crypto.subtle.importKey('raw', bits, algorithm, false, [usage]);
}
const HMAC = { name: 'HMAC', hash: 'SHA-256' };
const authKey = (key, usage) => deriveKey(key, 'customers-auth-v1', HMAC, usage);
const signedText = ({ target, time, nonce }) => enc.encode(`GET\n${target}\n${time}\n${nonce}`);

// target: the path and query exactly as received.
export async function signRequest(key, request) {
  return b64(await crypto.subtle.sign('HMAC', await authKey(key, 'sign'), signedText(request)));
}
// Returns { time, nonce } for a request signed with the key in the last 5 minutes, else null.
export async function checkRequest(key, { target, headers, now = Date.now() }) {
  const time = headers.get('x-hub-time') ?? '', nonce = headers.get('x-hub-nonce') ?? '';
  const signature = /^HubHmac ([A-Za-z0-9_-]{43})$/.exec(headers.get('authorization') ?? '')?.[1];
  if (!/^\d{10}$/.test(time) || Math.abs(now / 1000 - Number(time)) > CLOCK_SECONDS) return null;
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(nonce) || !signature) return null;
  // verify() compares in constant time.
  const ok = await crypto.subtle.verify('HMAC', await authKey(key, 'verify'), Buffer.from(signature, 'base64url'), signedText({ target, time, nonce }));
  return ok ? { time, nonce } : null;
}

// iv is given only by the tests; every real answer gets a new random one.
export async function sealAnswer(key, { time, nonce }, body, iv = crypto.getRandomValues(new Uint8Array(12))) {
  const sealKey = await deriveKey(key, 'customers-seal-v1', 'AES-GCM', 'encrypt');
  const additionalData = enc.encode(`kav-hub-customers-v1\n${PROGRAM.id}\n${time}\n${nonce}`);
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData, tagLength: 128 }, sealKey, enc.encode(JSON.stringify(body)));
  return { hub: 1, sealed: `v1.${b64(iv)}.${b64(new Uint8Array(sealed))}` };
}

// The page asked for, or null when limit or after is not valid.
export function pageOf(params) {
  const limit = params.get('limit') ?? String(PAGE_LIMIT), after = params.get('after') ?? '';
  if (!/^\d{1,3}$/.test(limit) || Number(limit) < 1 || Number(limit) > PAGE_LIMIT) return null;
  return /^[A-Za-z0-9_-]{0,80}$/.test(after) ? { limit: Number(limit), after } : null;
}

// One customer. user: { id, email, email_confirmed_at, name, created_at, member_until }; orders: their paid orders (status paid,
// paid-not-given or refunded); games: the games they own; s: the money page's settings, for its currency rates.
export function customerRecord(user, { orders = [], games = [], s, now = Date.now() }) {
  const paid = orders.map(o => ({ ...o, ils: round(toIls(Number(o.amount) || 0, o.currency, s)), back: round(toIls(Number(o.refunded) || 0, o.currency, s)) }));
  const sum = key => round(paid.reduce((total, o) => total + o[key], 0));
  const paidAt = paid.map(o => Number(o.paid_at)).filter(t => t > 0).sort((a, b) => a - b);
  const plan = user.member_until > now ? 'Membership' : games.some(g => g.pass?.until > now || g.hold?.until > now) ? 'Game pass' : 'Free';
  const product = o => PRODUCT_NAMES[productKey(o)] ?? 'Order';
  const events = [
    { at: user.created_at, kind: 'signup', text: 'Account created' },
    ...paid.map(o => ({ at: o.paid_at, kind: 'payment', text: `${product(o)}, ${o.ils} ILS` })),
    ...paid.filter(o => o.back > 0).map(o => ({ at: o.refunded_at, kind: 'refund', text: `${product(o)}, ${o.back} ILS back` }))
  ].filter(e => Number(e.at) > 0).sort((a, b) => b.at - a.at).slice(0, MAX_EVENTS).map(e => ({ ...e, at: iso(e.at) }));
  return {
    id: user.id, name: user.name || null, email: user.email, email_confirmed: Boolean(user.email_confirmed_at), created_at: iso(user.created_at),
    // No renews_at: nothing renews by itself here, a membership or pass just ends.
    plan, status: plan === 'Free' ? 'free' : 'active',
    orders: paid.length, paid_total: sum('ils'), refunded_total: sum('back'), first_paid_at: iso(paidAt[0]), last_paid_at: iso(paidAt.at(-1)),
    // Nobody was asked about marketing.
    marketing_ok: null, marketing_at: null,
    usage: { games: games.length },
    events
  };
}
