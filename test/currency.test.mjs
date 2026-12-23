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
  const call = async (p, { body, country, method = body ? 'POST' : 'GET' } = {}) => {
    const response = await worker.fetch(new Request(`https://kavpop.test${p}`, { method, redirect: 'manual', body: body && JSON.stringify(body), headers: { cookie, 'content-type': 'application/json', ...(country ? { 'cf-ipcountry': country } : {}) } }), env);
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

// ----- who counts as a phone, and what is free -----
// Calls as the shared phone line hands them over, and their hang-ups.
const phones = s => {
  const room = async slug => (await s.env.ROOM.instance(slug)).object;
  return {
    room,
    adopt: async (slug, callId, from) => (await room(slug)).fetch(new Request('https://room/internal/phone-adopt', { method: 'POST', body: JSON.stringify({ callId, from }) })),
    // As if each call had run this long.
    age: async (slug, minutes) => (await room(slug)).store.transact(d => { for (const id of Object.keys(d.cloud.meter ?? {})) d.cloud.meter[id] = Date.now() - minutes * 60000 + 1000; }),
    hangUp: async (slug, callId) => {
      const r = await room(slug);
      r.store.transact(d => { const c = d.calls[callId], p = d.game.players.find(x => x.id === c.playerId); c.state = 'ended'; c.providerEnded = true; if (p?.currentCall === callId) { p.connected = false; p.currentCall = null; } });
      await r.settle();
    },
    finish: async slug => (await s.call(`/api/games/${slug}/finish-phones`, { body: {} })).json(),
    game: async slug => (await s.get('/api/games')).games.find(g => g.slug === slug),
    number: i => `+97253000${String(1000 + i)}`,
    member: (minutes, until = Date.now() + 1e9) => s.hub.sql.exec('UPDATE users SET member_until = ?, phone_seconds = ?', until, minutes * 60),
    offer: until => s.hub.ctx.storage.kv.put('pricing', { ...s.hub.pricing(), promo: { ...s.hub.pricing().promo, until } }),
    freeUsed: () => [[...s.hub.sql.exec('SELECT promo_day_seconds AS n FROM users')][0].n / 60, s.hub.promoUsed() / 60]
  };
};

test('closing the phones hangs up, and a new hold does not count the callers of the last one', async t => {
  const s = await site(t), p = phones(s), slug = await s.newGame();
  p.offer('');
  await s.open(slug, 60, 'ILS');
  for (let i = 0; i < 22; i++) assert.equal((await p.adopt(slug, `a${i}`, p.number(i))).status, 200);
  await p.age(slug, 5);
  assert.deepEqual(await p.finish(slug), { ok: true, phones: 22, amount: 44, currency: 'ILS' });
  const r = await p.room(slug);
  assert.deepEqual([r.isPhoneGame, Object.keys(r.cloud.meter), r.store.data.commands.filter(c => c.action === 'hangup').length], [false, [], 22]);
  assert.equal(s.hub.game(slug).phoneUsedSeconds, 22 * 300, 'the minutes were reported');
  // Telnyx still tells how those calls ended; calls the game never had are refused.
  const { generateKeyPairSync, sign } = await import('node:crypto');
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  r.telnyx.publicKey = publicKey.export({ type: 'spki', format: 'pem' });
  const webhook = callId => {
    const raw = JSON.stringify({ data: { id: `end-${callId}`, event_type: 'call.hangup', payload: { call_control_id: callId } } }), time = String(Math.floor(Date.now() / 1000));
    return r.fetch(new Request('https://room/api/telnyx', { method: 'POST', body: raw, headers: { 'telnyx-timestamp': time, 'telnyx-signature-ed25519': sign(null, Buffer.from(`${time}|${raw}`), privateKey).toString('base64') } }));
  };
  assert.deepEqual([(await webhook('a0')).status, (await webhook('nobody')).status], [200, 404]);
  assert.equal(r.store.data.calls.a0.providerEnded, true);

  await s.open(slug, 60, 'ILS');
  assert.equal((await p.game(slug)).hold.phones, 0);
  // One of them calls again: one phone.
  await p.adopt(slug, 'again', p.number(3));
  assert.equal((await p.game(slug)).hold.phones, 1);
  await p.finish(slug);
  await s.open(slug, 60, 'ILS');
  await s.hub.settleDueHolds(Date.now() + 80 * 3600000);
  assert.deepEqual(s.asked.at(-1), ['cancel', 0], 'nobody called: nothing is charged');
});

test('a hidden number that calls again and again is one phone', async t => {
  const s = await site(t), p = phones(s), slug = await s.newGame();
  await s.open(slug, 30, 'ILS');
  for (let i = 0; i < 5; i++) await p.adopt(slug, `n${i}`, p.number(i));
  for (let i = 0; i < 40; i++) { assert.equal((await (await p.adopt(slug, `h${i}`, 'anonymous')).json()).joined, true); await p.hangUp(slug, `h${i}`); }
  let { hold } = await p.game(slug);
  assert.deepEqual([hold.phones, hold.free, hold.amount], [6, true, 0]);
  // Three hidden numbers on the line together are three phones.
  for (const id of ['x', 'y', 'z']) await p.adopt(slug, id, 'anonymous');
  ({ hold } = await p.game(slug));
  assert.equal(hold.phones, 8);

  // Those who left do not fill the game either: by phone or on the web, others still get in and get a character.
  const r = await p.room(slug), full = r.store.data.game.players.length;
  r.store.transact(d => { Object.assign(d.game, { id: 'g1', phase: 'lobby', quiz: d.quiz }); d.game.characterCount = full; });
  assert.equal((await (await p.adopt(slug, 'late', p.number(50))).json()).joined, true);
  r.web.join({ name: 'Rivka' });
  const { players } = r.store.data.game;
  assert.equal(players.length, full);
  assert.deepEqual(['x', 'y', 'z', 'n0', 'late'].map(id => players.some(x => x.currentCall === id)), Array(5).fill(true));
  // Full of people who are still here: nobody else gets in.
  r.store.transact(d => { d.game.players = d.game.players.filter(x => x.connected); d.game.characterCount = d.game.players.length; });
  assert.throws(() => r.web.join({ name: 'Too late' }), /full/);
});

test('small games: free as promised when the phones opened, within the free minutes', async t => {
  const s = await site(t), p = phones(s), slug = await s.newGame();
  await s.open(slug, 30, 'ILS');
  for (let i = 0; i < 12; i++) await p.adopt(slug, `a${i}`, p.number(i));
  await p.age(slug, 10);
  p.offer('2020-01-01');
  assert.deepEqual(await p.finish(slug), { ok: true, phones: 12, amount: 0, currency: 'ILS' });
  assert.deepEqual(p.freeUsed(), [120, 120], 'its calls came off the free minutes');

  // Opened after the offer ended: paid, and the free minutes are left alone.
  await s.open(slug, 30, 'ILS');
  await p.adopt(slug, 'b', p.number(1));
  assert.equal((await p.finish(slug)).amount, 25);
  p.offer('2099-01-01');

  // Past the day's 600 minutes the game is paid, and the minutes it took go back.
  await s.open(slug, 30, 'ILS');
  for (let i = 0; i < 15; i++) await p.adopt(slug, `c${i}`, p.number(i));
  await p.age(slug, 35);
  assert.equal((await p.finish(slug)).amount, 30);
  assert.deepEqual(p.freeUsed(), [120, 120]);

  // No free minutes left this month: not offered as free, and not free.
  s.hub.ctx.storage.kv.put(`promoUsed:${new Date().toISOString().slice(0, 7)}`, 15000 * 60);
  await s.open(slug, 30, 'ILS');
  await p.adopt(slug, 'd', p.number(1));
  assert.deepEqual([(await p.game(slug)).hold.free, (await p.finish(slug)).amount], [false, 25]);
});

test('members do not pay again for the callers they already have', async t => {
  const s = await site(t), p = phones(s), slug = await s.newGame();
  p.offer('');
  p.member(1000);
  assert.equal((await p.game(slug)).included, 50);
  assert.equal((await s.call('/api/buy', { body: { kind: 'phones', slug, phones: 50, currency: 'ILS' } })).status, 409);
  (await p.room(slug)).store.transact(d => { d.game.characterCount = 200; });
  // 100 phones: only 50 are held and paid for.
  const call = async (from, n) => { for (let i = 0; i < n; i++) await p.adopt(slug, `${from}-${i}`, p.number(i)); };
  await s.open(slug, 100, 'ILS');
  assert.equal((await p.game(slug)).hold.held, 79);
  await call('a', 45);
  assert.deepEqual([(await p.game(slug)).hold.included, (await p.finish(slug)).amount], [45, 0]);
  await s.open(slug, 100, 'ILS');
  await call('b', 70);
  // The membership's minutes go first (1,000 - 45 left, 70 calls of 10 minutes), and it stays paid when they run out.
  await p.age(slug, 10);
  assert.equal((await p.finish(slug)).amount, 40);
  assert.equal([...s.hub.sql.exec('SELECT phone_seconds AS n FROM users')][0].n, (1000 - 45 - 700) * 60);

  // Phones first, then a membership: its callers are covered, and go on when the hold ends.
  p.member(0, 0);
  await s.open(slug, 30, 'ILS');
  p.member(1000);
  await s.hub.pushEntitlement(s.hub.game(slug));
  await call('c', 25);
  assert.equal((await p.finish(slug)).amount, 0);
  assert.equal(Object.keys((await p.room(slug)).cloud.meter).length, 25);
  // Out of minutes: phones can be opened for any number of callers.
  p.member(0);
  assert.equal(await s.open(slug, 30, 'ILS'), '/games?paid=phones');
  assert.equal((await p.game(slug)).hold.held, 60);
});

test('a hold the games list forgot is found again; one whose game is gone is let go', async t => {
  const s = await site(t), p = phones(s), kept = await s.newGame(), gone = await s.newGame();
  for (const slug of [kept, gone]) await s.open(slug, 60, 'ILS');
  for (let i = 0; i < 30; i++) await p.adopt(kept, `a${i}`, p.number(i));
  s.hub.saveGames(s.hub.games().filter(g => g.slug !== gone).map(({ hold, ...g }) => g));
  await s.hub.settleDueHolds();
  assert.deepEqual([(await p.game(kept)).hold.phones, s.orders().map(o => o.status)], [30, ['held', 'released']]);
  await s.hub.settleDueHolds(Date.now() + 13 * 3600000);
  assert.deepEqual([s.asked, s.orders()[0].status], [[['cancel', 0], ['capture', 6000]], 'paid']);
});

test('the payment number and the phone list stay on the server; a hold paid in full never gives a pass', async t => {
  const s = await site(t), p = phones(s), slug = await s.newGame();
  await s.open(slug, 30, 'ILS');
  await p.adopt(slug, 'a', p.number(1));
  const patch = await s.call(`/api/games/${slug}`, { method: 'PATCH', body: { title: 'New' } });
  assert.equal(patch.status, 200);
  const shown = await patch.text() + JSON.stringify(await s.get('/api/games')) + JSON.stringify(await s.get(`/g/${slug}/api/export`));
  assert.ok(!shown.includes('pi_1') && !shown.includes('"phones":{'), shown);

  const other = await s.newGame();
  await s.call('/api/buy', { body: { kind: 'phones', slug: other, phones: 30, currency: 'ILS' } });
  Object.assign([...s.sales.values()].at(-1), { manual: false, status: 'succeeded', received: 6000 });
  assert.equal((await s.call(`/pay/return?order=${s.orders().at(-1).id}`)).headers.get('location'), '/plans?paid=pending');
  assert.deepEqual([s.orders().at(-1).status, s.hub.game(other).pass], ['paid-not-given', undefined]);
});
