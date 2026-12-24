// Stripe Checkout: make a Checkout Session, send the buyer to Stripe's page,
// and read the session back when they return (or when Stripe's webhook says
// the payment went through). Test mode while the key starts with sk_test_.
import { AppError } from '../lib/store.mjs';

export function stripeReady(env) { return Boolean(env.STRIPE_SECRET_KEY); }
export function stripeMode(env) { return String(env.STRIPE_SECRET_KEY ?? '').startsWith('sk_live_') ? 'live' : 'sandbox'; }

// Stripe takes form-encoded bodies with nested keys: a[b][c]=v.
export function formBody(value, prefix = '', out = new URLSearchParams()) {
  for (const [key, item] of Object.entries(value)) {
    if (item === undefined || item === null) continue;
    const name = prefix ? `${prefix}[${key}]` : key;
    if (typeof item === 'object') formBody(item, name, out);
    else out.append(name, String(item));
  }
  return out;
}

async function call(env, method, path, body, idempotencyKey) {
  const headers = { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'Stripe-Version': '2024-06-20' };
  if (body) headers['Content-Type'] = 'application/x-www-form-urlencoded';
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  // STRIPE_API_BASE is only for local tests against a stand-in server.
  const response = await fetch(`${env.STRIPE_API_BASE || 'https://api.stripe.com'}${path}`, { method, headers, body: body ? formBody(body).toString() : undefined, signal: AbortSignal.timeout(15000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error('Stripe error', response.status, JSON.stringify(data?.error ?? data).slice(0, 600));
    const error = new AppError('The card payment did not go through. Please try again.', 502);
    error.stripeCode = data?.error?.code;
    throw error;
  }
  return data;
}

// Currencies Stripe counts in whole units (no cents). ILS and USD use cents.
const ZERO_DECIMAL = new Set(['BIF', 'CLP', 'DJF', 'GNF', 'JPY', 'KMF', 'KRW', 'MGA', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF']);
const minor = (amount, currency) => ZERO_DECIMAL.has(currency) ? Math.round(amount) : Math.round(amount * 100);
const major = (value, currency) => ZERO_DECIMAL.has(currency.toUpperCase()) ? value : value / 100;

export async function createCheckout(env, { orderId, amount, currency, description, email, returnUrl, cancelUrl, hold = false }) {
  if (!stripeReady(env)) throw new AppError('Card payments are not set up yet. Ask the site admin.', 503);
  const session = await call(env, 'POST', '/v1/checkout/sessions', {
    mode: 'payment',
    client_reference_id: orderId,
    // Buyers pay in the currency they chose here; without this Stripe may offer another one at 2 to 4% more.
    adaptive_pricing: { enabled: false },
    customer_email: email || undefined,
    submit_type: hold ? 'book' : 'pay',
    // A hold can only be placed on a card (Apple Pay and Google Pay are cards too).
    ...(hold ? { payment_method_types: ['card'] } : {}),
    line_items: [{ quantity: 1, price_data: { currency: currency.toLowerCase(), unit_amount: minor(amount, currency), product_data: { name: description.slice(0, 250) } } }],
    metadata: { order_id: orderId },
    payment_intent_data: { ...(hold ? { capture_method: 'manual' } : {}), metadata: { order_id: orderId }, description: description.slice(0, 250) },
    success_url: returnUrl,
    cancel_url: cancelUrl
  }, `kavpop-${orderId}`);
  if (!session.id || !session.url) throw new AppError('Stripe did not return a payment page.', 502);
  return { sessionId: session.id, url: session.url };
}

// What Stripe kept, in the sale's currency. Stripe pays out in dollars: its fee is in
// dollars, so turn it back with the payment's exchange rate. When the conversion fee
// is not listed separately it is inside the rate instead: add it as an estimate (1%).
export function stripeFee(bt, saleAmount, saleCurrency, conversionPercent = 1) {
  if (!bt || typeof bt !== 'object' || !Number.isFinite(bt.fee)) return null;
  const sameCurrency = String(bt.currency).toUpperCase() === saleCurrency;
  if (sameCurrency) return Math.round(major(bt.fee, bt.currency) * 100) / 100;
  if (!(bt.exchange_rate > 0)) return null;
  let fee = major(bt.fee, bt.currency) / bt.exchange_rate;
  const fxListed = (bt.fee_details ?? []).some(d => /conversion|fx/i.test(`${d.description ?? ''} ${d.type ?? ''}`));
  if (!fxListed) fee += saleAmount * conversionPercent / 100;
  return Math.round(fee * 100) / 100;
}

// Returns { paid, held, amount, currency, customId, paymentId, fee } for a Checkout Session.
export async function readCheckout(env, sessionId) {
  const s = await call(env, 'GET', `/v1/checkout/sessions/${encodeURIComponent(sessionId)}?expand[]=payment_intent.latest_charge.balance_transaction`);
  const currency = String(s.currency ?? '').toUpperCase();
  const amount = Number.isFinite(s.amount_total) ? major(s.amount_total, currency) : NaN;
  const bt = s.payment_intent?.latest_charge?.balance_transaction;
  const intent = typeof s.payment_intent === 'object' ? s.payment_intent : null;
  return {
    // The card is held (createCheckout with hold); nothing is charged yet.
    held: s.status === 'complete' && intent?.status === 'requires_capture',
    paid: s.status === 'complete' && s.payment_status === 'paid',
    // Still open or expired: the buyer left the page without paying.
    unpaid: s.status === 'open' || s.status === 'expired',
    amount, currency,
    customId: s.client_reference_id ?? s.metadata?.order_id ?? null,
    paymentId: typeof s.payment_intent === 'object' ? s.payment_intent?.id : s.payment_intent,
    fee: stripeFee(bt, amount, currency)
  };
}

// After the game: charge `amount` of the hold and let the rest go, or release it all (0).
// Safe to repeat: a hold can be captured or cancelled only once. No idempotency key, because Stripe would then answer
// a retry with the first attempt's error for a day. Returns { charged, fee }; charged 0 means nothing was taken.
export async function finishHold(env, { paymentId, orderId, amount, currency }) {
  const path = `/v1/payment_intents/${encodeURIComponent(paymentId)}`, expand = 'expand[]=latest_charge.balance_transaction';
  let intent;
  try {
    intent = amount > 0
      ? await call(env, 'POST', `${path}/capture?${expand}`, { amount_to_capture: minor(amount, currency) })
      : await call(env, 'POST', `${path}/cancel`, { cancellation_reason: 'abandoned' });
  } catch (error) {
    // Already charged or released (an answer lost on the way, or done in Stripe itself).
    if (error.stripeCode !== 'payment_intent_unexpected_state') throw error;
    intent = await call(env, 'GET', `${path}?${expand}`);
  }
  if (intent.status === 'canceled') return { charged: 0, fee: null };
  if (intent.status !== 'succeeded') throw new AppError('The card could not be charged yet.', 502);
  const charged = major(intent.amount_received, currency);
  return { charged, fee: stripeFee(intent.latest_charge?.balance_transaction, charged, currency) };
}

// Checks the Stripe-Signature header of a webhook (HMAC-SHA256 of "t.body").
export async function verifyWebhook(env, rawBody, header, now = Date.now(), toleranceSeconds = 300) {
  if (!env.STRIPE_WEBHOOK_SECRET || !header) return false;
  let timestamp = null; const signatures = [];
  for (const piece of header.split(',')) {
    const [key, value] = piece.split('=', 2);
    if (key === 't') timestamp = Number(value);
    else if (key === 'v1' && value) signatures.push(value);
  }
  if (!Number.isFinite(timestamp) || !signatures.length) return false;
  if (Math.abs(now / 1000 - timestamp) > toleranceSeconds) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.STRIPE_WEBHOOK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${rawBody}`)));
  const expected = [...mac].map(b => b.toString(16).padStart(2, '0')).join('');
  return signatures.some(sig => sig.length === expected.length && timingSafeEqual(sig, expected));
}
function timingSafeEqual(a, b) {
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
