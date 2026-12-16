import test from 'node:test';
import assert from 'node:assert/strict';
import { formBody, stripeFee, verifyWebhook, stripeMode, stripeReady } from '../cloud/stripe.mjs';
import { monthReport, orderFee, cleanFinance, ordersCsv } from '../cloud/finance.mjs';

test('Stripe form bodies use nested keys', () => {
  const body = formBody({ mode: 'payment', line_items: [{ quantity: 1, price_data: { currency: 'ils', unit_amount: 6900 } }], skip: undefined });
  assert.equal(body.toString(), 'mode=payment&line_items%5B0%5D%5Bquantity%5D=1&line_items%5B0%5D%5Bprice_data%5D%5Bcurrency%5D=ils&line_items%5B0%5D%5Bprice_data%5D%5Bunit_amount%5D=6900');
});

test('test or live mode follows the secret key', () => {
  assert.equal(stripeReady({}), false);
  assert.equal(stripeMode({ STRIPE_SECRET_KEY: 'sk_test_x' }), 'sandbox');
  assert.equal(stripeMode({ STRIPE_SECRET_KEY: 'sk_live_x' }), 'live');
});

test('Stripe fee turns dollars back into shekels', () => {
  // ₪99 → $26.73 at 0.27; Stripe fee $1.74 with the conversion listed separately.
  assert.equal(stripeFee({ currency: 'usd', fee: 174, exchange_rate: 0.27, fee_details: [{ type: 'stripe_fee', description: 'Stripe processing fees' }, { type: 'stripe_fee', description: 'Currency conversion fee' }] }, 99, 'ILS'), 6.44);
  // Conversion inside the rate: add 1% of the sale.
  assert.equal(stripeFee({ currency: 'usd', fee: 147, exchange_rate: 0.27, fee_details: [] }, 99, 'ILS'), 6.43);
  assert.equal(stripeFee({ currency: 'ils', fee: 500 }, 99, 'ILS'), 5);
  assert.equal(stripeFee(null, 99, 'ILS'), null);
  assert.equal(stripeFee('txn_123', 99, 'ILS'), null);
});

async function sign(secret, t, body) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Buffer.from(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${body}`))).toString('hex');
}
test('webhook signatures are checked', async () => {
  const env = { STRIPE_WEBHOOK_SECRET: 'whsec_test' }, body = '{"id":"evt_1"}', now = 1_800_000_000_000, t = now / 1000;
  const good = await sign('whsec_test', t, body);
  assert.equal(await verifyWebhook(env, body, `t=${t},v1=${good}`, now), true);
  assert.equal(await verifyWebhook(env, body, `t=${t},v1=bad,v1=${good}`, now), true);
  assert.equal(await verifyWebhook(env, `${body} `, `t=${t},v1=${good}`, now), false);
  assert.equal(await verifyWebhook(env, body, `t=${t},v1=${good}`, now + 10 * 60000), false, 'too old');
  assert.equal(await verifyWebhook({}, body, `t=${t},v1=${good}`, now), false, 'no secret set');
  assert.equal(await verifyWebhook(env, body, null, now), false);
});

test('money report: Stripe orders have no extra conversion and their own fee estimate', () => {
  const s = cleanFinance({});
  assert.deepEqual(orderFee({ amount: 100, provider: 'stripe', fee: null, refunded: 0 }, s), { fee: 6.5, estimated: true });
  assert.deepEqual(orderFee({ amount: 100, provider: null, fee: null, refunded: 0 }, s), { fee: 6.19, estimated: true });
  const orders = [
    { id: 'a', kind: 'member', amount: 100, currency: 'ILS', status: 'paid', provider: 'stripe', fee: 6, refunded: 0, paid_at: 1 },
    { id: 'b', kind: 'member', amount: 100, currency: 'ILS', status: 'paid', provider: 'paypal', fee: 5, refunded: 0, paid_at: 1 }
  ];
  const r = monthReport('2026-12', { orders, expenses: [], phoneSeconds: 0 }, s);
  assert.equal(r.fees, 11);
  assert.equal(r.conversion, 3.33, '3.5% of the PayPal order after its fee only');
  const csv = ordersCsv(orders, s).split('\r\n');
  assert.match(csv[0], /payment_fee.*provider$/);
  assert.match(csv[1], /,stripe$/);
});
