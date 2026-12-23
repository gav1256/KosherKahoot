// Prices, paying per phone and membership in the visitor's currency, through the whole
// online server with a stand-in for Stripe.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHmac } from 'node:crypto';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

async function site(t) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kavpop-currency-'));
  t.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));
  // Checkout sessions and payment intents share one record: { amount, currency, order, manual, status, received }.
  const sales = new Map(), asked = [];
  const intent = (id, s) => ({ id: `pi_${id}`, status: s.status, amount_received: s.received ?? 0, latest_charge: { balance_transaction: s.received ? { currency: 'usd', fee: 117, exchange_rate: s.currency === 'usd' ? null : 1.25, fee_details: [{ description: 'conversion' }] } : null } });
  const stripe = http.createServer(async (request, response) => {
    let raw = ''; for await (const chunk of request) raw += chunk;
    const reply = (data, status = 200) => { response.writeHead(status, { 'content-type': 'application/json' }); response.end(JSON.stringify(data)); };
    const form = new URLSearchParams(raw), url = new URL(request.url, 'http://stripe'), action = /payment_intents\/pi_(\d+)(?:\/(capture|cancel))?/.exec(url.pathname);
    if (action) {
      const s = sales.get(action[1]);
      asked.push([action[2] ?? 'read', Number(form.get('amount_to_capture'))]);
      if (stripe.down) return reply({ error: { code: 'api_error' } }, 500);
      if (action[2] && s.status !== 'requires_capture') return reply({ error: { code: 'payment_intent_unexpected_state' } }, 400);
      if (action[2] === 'capture') { s.status = 'succeeded'; s.received = Number(form.get('amount_to_capture')); }
      if (action[2] === 'cancel') s.status = 'canceled';
      return reply(intent(action[1], s));
    }
    if (request.method === 'POST') {
      const id = String(sales.size + 1), manual = form.get('payment_intent_data[capture_method]') === 'manual';
      const amount = Number(form.get('line_items[0][price_data][unit_amount]'));
      sales.set(id, { currency: form.get('line_items[0][price_data][currency]'), amount, order: form.get('client_reference_id'), manual, status: manual ? 'requires_capture' : 'succeeded', received: manual ? 0 : amount });
      return reply({ id: `cs_${id}`, url: `https://stripe.test/${id}` });
    }
    const id = /sessions\/cs_(\d+)/.exec(url.pathname)[1], s = sales.get(id);
    reply({ status: 'complete', payment_status: s.manual ? 'unpaid' : 'paid', currency: s.currency, amount_total: s.amount, client_reference_id: s.order, payment_intent: intent(id, s) });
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
  const get = async p => (await call(p)).json();
  assert.equal((await call('/api/account/signup', { body: { email: 'buyer@example.com', password: 'secret-123', name: 'Dov' } })).status, 200);
  const newGame = async () => (await (await call('/api/games', { body: { title: 'Party' } })).json()).slug;
  const room = async slug => (await env.ROOM.instance(slug)).object;
  // Players as the phone line and the join page would add them.
  const join = async (slug, identities) => { const r = await room(slug); r.store.transact(d => { for (const identity of identities) d.game.players.push({ id: identity, identity, name: identity, score: 0, connected: true }); }); r.countPhones(); };
  const callers = (from, n) => Array.from({ length: n }, (_, i) => `phone:${from + i}`);
  const web = n => Array.from({ length: n }, (_, i) => `web:${i}`);
  const hub = await env.HUB.instance('hub');
  const orders = () => [...hub.object.sql.exec(`SELECT * FROM orders ORDER BY created_at, rowid`)];
  const open = async (slug, phones, currency) => {
    const response = await call('/api/buy', { body: { kind: 'phones', slug, phones, currency } });
    assert.equal(response.status, 200, await response.clone().text());
    return (await call(`/pay/return?order=${orders().at(-1).id}`)).headers.get('location');
  };
  return { env, worker, call, get, newGame, join, callers, web, hub: hub.object, hubCall: hub, orders, open, sales, asked, stripe };
}

test('visitors see and pay in the currency of their country', async t => {
  const s = await site(t);
  const prices = async (p, country) => { const { pricing } = await (await s.call(p, { country })).json(); return [pricing.currency, pricing.phone.each, pricing.phone.min]; };
  assert.deepEqual(await prices('/api/pricing', 'IL'), ['ILS', 2, 25]);
  assert.deepEqual(await prices('/api/pricing', 'US'), ['USD', 0.6, 8]);
  assert.deepEqual(await prices('/api/pricing', 'GB'), ['GBP', 0.5, 6]);
  assert.deepEqual(await prices('/api/pricing?currency=ILS', 'US'), ['ILS', 2, 25]);
  assert.deepEqual(await prices('/api/pricing?currency=EUR', 'US'), ['USD', 0.6, 8]);

  const buy = currency => s.call('/api/buy', { body: { kind: 'member', currency } });
  assert.equal((await buy('EUR')).status, 400);
  for (const currency of ['USD', 'GBP']) {
    assert.equal((await buy(currency)).status, 200);
    assert.equal((await s.call(`/pay/return?order=${s.orders().at(-1).id}`)).headers.get('location'), '/games?paid=member');
  }
  assert.deepEqual([...s.sales.values()].map(x => [x.currency, x.amount]), [['usd', 3000], ['gbp', 2400]]);
  const month = new Date().toISOString().slice(0, 7);
  const money = await (await s.hubCall.handle(new Request(`https://hub/money?month=${month}`, { headers: { 'x-kk-who': '{"admin":true}' } }))).json();
  assert.deepEqual(money.orders.map(o => [o.currency, o.amount, o.fee]).sort(), [['GBP', 24, 0.94], ['USD', 30, 1.17]]);
  assert.equal(money.report.gross, Math.round((30 * 3.7 + 24 * 1.28 * 3.7) * 100) / 100);
});

test('paying per phone: held first, then charged for the phones that joined', async t => {
  const s = await site(t), slug = await s.newGame();
  assert.equal((await s.get('/api/games')).games[0].under, 20);
  assert.equal(await s.open(slug, 40, 'USD'), '/games?paid=phones');
  assert.deepEqual([s.sales.get('1').amount, s.sales.get('1').manual], [2400, true]);
  let g = (await s.get('/api/games')).games[0];
  assert.deepEqual([g.plan, g.callers, g.phoneMinutes, g.hold.phones, g.hold.amount, g.hold.paymentId], ['phones', 40, 800, 0, 0, undefined]);
  // Coming back to the page twice changes nothing; a second hold is refused.
  assert.equal((await s.call(`/pay/return?order=${s.orders()[0].id}`)).headers.get('location'), '/games?paid=phones');
  assert.equal((await s.call('/api/buy', { body: { kind: 'phones', slug, phones: 60, currency: 'USD' } })).status, 409);

  // 15 phones, then a new round with 5 of them again and 5 others: 20 different phones.
  await s.join(slug, [...s.web(10), ...s.callers(0, 15)]);
  await s.join(slug, s.callers(10, 10));
  g = (await s.get('/api/games')).games[0];
  assert.deepEqual([g.hold.phones, g.hold.amount, g.hold.free], [20, 12, false]);

  // Stripe is down: the phones close, and the retry asks for the same amount.
  s.stripe.down = true;
  assert.equal((await s.call(`/api/games/${slug}/finish-phones`, { body: {} })).status, 502);
  assert.equal((await s.get('/api/games')).games[0].hold.settling, true);
  s.stripe.down = false;
  await s.hub.settleDueHolds();
  assert.deepEqual(s.asked, [['capture', 1200], ['capture', 1200]]);
  const order = s.orders()[0];
  assert.deepEqual([order.status, order.amount, order.players, order.fee], ['paid', 12, 20, 1.17]);
  g = (await s.get('/api/games')).games[0];
  assert.deepEqual([g.hold, g.plan, g.lastCharge.amount], [null, 'promo', 12]);
  assert.equal((await s.call(`/api/games/${slug}/finish-phones`, { body: {} })).status, 409);
});

test('paying per phone: nothing is charged for a small game, no phones, or a lost game', async t => {
  const s = await site(t), small = await s.newGame();
  await s.open(small, 30, 'ILS');
  await s.join(small, [...s.web(9), ...s.callers(0, 10)]);
  assert.deepEqual(await (await s.call(`/api/games/${small}/finish-phones`, { body: {} })).json(), { ok: true, phones: 10, amount: 0, currency: 'ILS' });
  const quiet = await s.newGame();
  await s.open(quiet, 30, 'ILS');
  await s.join(quiet, s.web(60));
  assert.equal((await (await s.call(`/api/games/${quiet}/finish-phones`, { body: {} })).json()).amount, 0);
  // Deleting a game charges for its phones first.
  const gone = await s.newGame();
  await s.open(gone, 30, 'ILS');
  await s.join(gone, [...s.web(20), ...s.callers(0, 5)]);
  assert.equal((await s.call(`/api/games/${gone}/delete`, { body: {} })).status, 200);
  assert.deepEqual(s.orders().map(o => [o.status, o.amount]), [['released', 60], ['released', 60], ['paid', 25]]);
  assert.deepEqual(s.asked, [['cancel', 0], ['cancel', 0], ['capture', 2500]]);
});

test('paying per phone: charged by itself 12 hours after the last call, or when the days are over', async t => {
  const s = await site(t), used = await s.newGame(), unused = await s.newGame(), hour = 3600000;
  await s.open(used, 50, 'GBP');
  await s.open(unused, 50, 'GBP');
  await s.join(used, [...s.web(20), ...s.callers(0, 30)]);
  await s.hub.settleDueHolds(Date.now() + 11 * hour);
  assert.equal(s.asked.length, 0);
  await s.hub.settleDueHolds(Date.now() + 13 * hour);
  assert.deepEqual(s.asked, [['capture', 1500]]);
  await s.hub.settleDueHolds(Date.now() + 73 * hour);
  assert.deepEqual(s.asked.at(-1), ['cancel', 0]);
  // A hold that Stripe already let go is recorded, not charged.
  await s.open(used, 50, 'GBP');
  await s.join(used, [...s.web(20), ...s.callers(100, 30)]);
  s.sales.get('3').status = 'canceled';
  await s.call(`/api/games/${used}/finish-phones`, { body: {} });
  assert.equal(s.orders().at(-1).status, 'hold-lost');
});

test('deleting an account settles its card holds first, and lets a late one go', async t => {
  const s = await site(t), first = await s.newGame(), second = await s.newGame();
  await s.open(second, 30, 'USD');
  await s.join(second, [...s.web(20), ...s.callers(0, 20)]);
  // A checkout page still open when the account goes.
  assert.equal((await s.call('/api/buy', { body: { kind: 'phones', slug: first, phones: 30, currency: 'USD' } })).status, 200);
  const late = s.orders().at(-1).id, remove = () => s.call('/api/account/delete', { body: { password: 'secret-123' } });

  // Stripe is down: nothing is deleted.
  s.stripe.down = true;
  assert.equal((await remove()).status, 502);
  assert.equal((await s.get('/api/games')).games.length, 2);
  s.stripe.down = false;
  assert.equal((await remove()).status, 200);
  assert.deepEqual([s.orders()[0].status, s.orders()[0].amount], ['paid', 12]);

  const sale = [...s.sales.values()].at(-1);
  assert.equal(sale.order, late);
  await s.hub.markHeld(late, { amount: sale.amount / 100, currency: 'USD', paymentId: 'pi_2' });
  assert.equal(sale.status, 'canceled');
  assert.equal(s.orders().find(o => o.id === late).status, 'released');
});

test('the card is held but the site could not open the phones: Stripe is asked to tell us again', async t => {
  const s = await site(t), slug = await s.newGame();
  s.env.STRIPE_WEBHOOK_SECRET = 'whsec_stand-in';
  assert.equal((await s.call('/api/buy', { body: { kind: 'phones', slug, phones: 20, currency: 'GBP' } })).status, 200);
  const order = s.orders()[0], raw = JSON.stringify({ type: 'checkout.session.completed', data: { object: { id: order.provider_id, client_reference_id: order.id } } });
  const time = Math.floor(Date.now() / 1000), signature = createHmac('sha256', 'whsec_stand-in').update(`${time}.${raw}`).digest('hex');
  const webhook = () => s.worker.fetch(new Request('https://kavpop.test/api/stripe', { method: 'POST', body: raw, headers: { 'stripe-signature': `t=${time},v1=${signature}` } }), s.env);
  const markHeld = s.hub.markHeld;
  s.hub.markHeld = async () => { throw new Error('busy'); };
  assert.ok((await webhook()).status >= 500);
  s.hub.markHeld = markHeld;
  // Told twice at once, and the buyer comes back at the same moment: one hold.
  const answers = await Promise.all([webhook(), webhook(), s.call(`/pay/return?order=${order.id}`)]);
  assert.deepEqual(answers.map(r => r.status), [200, 200, 302]);
  assert.deepEqual([s.orders()[0].status, (await s.get('/api/games')).games[0].hold.held], ['held', 10]);
  assert.equal(s.asked.length, 0);
});

test('pressing "close and pay" twice at once charges once', async t => {
  const s = await site(t), slug = await s.newGame();
  await s.open(slug, 30, 'GBP');
  await s.join(slug, [...s.web(10), ...s.callers(0, 20)]);
  const finish = () => s.call(`/api/games/${slug}/finish-phones`, { body: {} });
  assert.deepEqual((await Promise.all([finish(), finish(), finish()])).map(r => r.status).sort(), [200, 409, 409]);
  assert.deepEqual([s.asked, s.orders()[0].amount], [[['capture', 1000]], 10]);
});
