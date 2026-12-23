// Prices and checkout in the visitor's currency, through the whole online server
// with a stand-in for Stripe.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

test('visitors see and pay in the currency of their country', async t => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kavpop-currency-'));
  t.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));
  const sessions = new Map();
  const stripe = http.createServer(async (request, response) => {
    let raw = ''; for await (const chunk of request) raw += chunk;
    const reply = data => { response.setHeader('content-type', 'application/json'); response.end(JSON.stringify(data)); };
    if (request.method === 'POST') {
      const form = new URLSearchParams(raw), id = `cs_${sessions.size + 1}`;
      sessions.set(id, { currency: form.get('line_items[0][price_data][currency]'), amount: Number(form.get('line_items[0][price_data][unit_amount]')), order: form.get('client_reference_id') });
      return reply({ id, url: `https://stripe.test/${id}` });
    }
    const s = sessions.get(/sessions\/(cs_\d+)/.exec(request.url)[1]);
    reply({ status: 'complete', payment_status: 'paid', currency: s.currency, amount_total: s.amount, client_reference_id: s.order, payment_intent: { id: 'pi_1', latest_charge: { balance_transaction: { currency: 'usd', fee: 117, exchange_rate: s.currency === 'usd' ? null : 1.25, fee_details: [{ description: 'conversion' }] } } } });
  });
  await new Promise(resolve => stripe.listen(0, '127.0.0.1', resolve));
  t.after(() => stripe.close());

  const { makeEnv } = await import('../host/server.mjs');
  const worker = (await import('../cloud/worker.mjs')).default;
  const env = makeEnv(dataDir);
  env.STRIPE_SECRET_KEY = 'sk_live_stand-in';
  env.STRIPE_API_BASE = `http://127.0.0.1:${stripe.address().port}`;
  let cookie = '';
  const call = async (p, { body, country } = {}) => {
    const response = await worker.fetch(new Request(`https://kavpop.test${p}`, { method: body ? 'POST' : 'GET', redirect: 'manual', body: body && JSON.stringify(body), headers: { cookie, 'content-type': 'application/json', ...(country ? { 'cf-ipcountry': country } : {}) } }), env);
    if (response.headers.get('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
    return response;
  };
  const prices = async (p, country) => { const { pricing } = await (await call(p, { country })).json(); return [pricing.currency, pricing.passes[1].price]; };
  assert.deepEqual(await prices('/api/pricing', 'IL'), ['ILS', 99]);
  assert.deepEqual(await prices('/api/pricing', 'US'), ['USD', 30]);
  assert.deepEqual(await prices('/api/pricing', 'GB'), ['GBP', 24]);
  assert.deepEqual(await prices('/api/pricing?currency=ILS', 'US'), ['ILS', 99]);
  assert.deepEqual(await prices('/api/pricing?currency=EUR', 'US'), ['USD', 30]);

  assert.equal((await call('/api/account/signup', { body: { email: 'us-buyer@example.com', password: 'secret-123', name: 'Dov' } })).status, 200);
  const { slug } = await (await call('/api/games', { body: { title: 'Party' } })).json();
  const buy = currency => call('/api/buy', { body: { kind: 'pass', slug, passId: 'p100', currency } });
  assert.equal((await buy('EUR')).status, 400);
  assert.equal((await buy('USD')).status, 200);
  assert.equal((await buy('GBP')).status, 200);
  assert.deepEqual([...sessions.values()].map(s => [s.currency, s.amount]), [['usd', 3000], ['gbp', 2400]]);
  for (const s of sessions.values()) assert.equal((await call(`/pay/return?order=${s.order}`)).headers.get('location'), `/games?paid=${slug}`);
  const { games } = await (await call('/api/games')).json();
  assert.deepEqual([games[0].players, games[0].callers, games[0].plan], [200, 100, 'pass']);

  const hub = await env.HUB.instance('hub');
  const month = new Date().toISOString().slice(0, 7);
  const money = await (await hub.handle(new Request(`https://hub/money?month=${month}`, { headers: { 'x-kk-who': '{"admin":true}' } }))).json();
  assert.deepEqual(money.orders.map(o => [o.currency, o.amount, o.fee]).sort(), [['GBP', 24, 0.94], ['USD', 30, 1.17]]);
  assert.equal(money.report.gross, Math.round((30 * 3.7 + 24 * 1.28 * 3.7) * 100) / 100);
});
