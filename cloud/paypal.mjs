// PayPal Checkout (Orders v2): create an order, send the buyer to PayPal,
// and capture it when they come back. Sandbox unless PAYPAL_ENV is "live".
import { AppError } from '../lib/store.mjs';

export function paypalReady(env) { return Boolean(env.PAYPAL_CLIENT_ID && env.PAYPAL_CLIENT_SECRET); }
export function paypalMode(env) { return env.PAYPAL_ENV === 'live' ? 'live' : 'sandbox'; }
const base = env => paypalMode(env) === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';

async function call(env, method, path, body, token) {
  const headers = token
    ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
    : { Authorization: `Basic ${btoa(`${env.PAYPAL_CLIENT_ID}:${env.PAYPAL_CLIENT_SECRET}`)}`, 'Content-Type': 'application/x-www-form-urlencoded' };
  const response = await fetch(`${base(env)}${path}`, { method, headers, body, signal: AbortSignal.timeout(15000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error('PayPal error', response.status, JSON.stringify(data).slice(0, 600));
    throw new AppError('PayPal did not accept the request. Please try again.', 502);
  }
  return data;
}
async function token(env) {
  return (await call(env, 'POST', '/v1/oauth2/token', 'grant_type=client_credentials')).access_token;
}

export async function createOrder(env, { orderId, amount, currency, description, returnUrl, cancelUrl }) {
  if (!paypalReady(env)) throw new AppError('Payments are not set up yet. Ask the site admin.', 503);
  const t = await token(env);
  const order = await call(env, 'POST', '/v2/checkout/orders', JSON.stringify({
    intent: 'CAPTURE',
    purchase_units: [{ reference_id: orderId, custom_id: orderId, description: description.slice(0, 120), amount: { currency_code: currency, value: amount.toFixed(2) } }],
    payment_source: { paypal: { experience_context: { return_url: returnUrl, cancel_url: cancelUrl, user_action: 'PAY_NOW', shipping_preference: 'NO_SHIPPING' } } }
  }), t);
  const approve = order.links?.find(l => l.rel === 'payer-action' || l.rel === 'approve')?.href;
  if (!order.id || !approve) throw new AppError('PayPal did not return a payment page.', 502);
  return { paypalId: order.id, approveUrl: approve };
}

// Returns { paid, amount, currency } after asking PayPal to take the money.
export async function captureOrder(env, paypalId) {
  const t = await token(env);
  let order;
  try { order = await call(env, 'POST', `/v2/checkout/orders/${encodeURIComponent(paypalId)}/capture`, '{}', t); }
  catch (error) {
    // Already captured (a reload of the return page): read it instead.
    order = await call(env, 'GET', `/v2/checkout/orders/${encodeURIComponent(paypalId)}`, undefined, t).catch(() => { throw error; });
  }
  const capture = order.purchase_units?.[0]?.payments?.captures?.[0];
  // PayPal's own fee figure, when it is in the same currency as the sale.
  const breakdown = capture?.seller_receivable_breakdown, sameCurrency = breakdown?.paypal_fee?.currency_code === capture?.amount?.currency_code;
  const fee = sameCurrency ? Number(breakdown.paypal_fee.value) : null;
  return { paid: order.status === 'COMPLETED' && capture?.status === 'COMPLETED', amount: Number(capture?.amount?.value), currency: capture?.amount?.currency_code, customId: order.purchase_units?.[0]?.custom_id ?? capture?.custom_id, fee: Number.isFinite(fee) ? fee : null };
}
