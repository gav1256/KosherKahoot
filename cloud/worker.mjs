// Cloudflare entry point: pages, sign-in, payments and routing to the games.
//   /                      home, in the language of the visitor's country (/he, /en, /yi, /fr: in that one): enter a game code, play as a guest, sign in, your games
//   /j/<code>              join link with a game code
//   /login                 sign in, create an account, or the site password
//   /games                 your games (make, rename, delete, buy a pass)
//   /plans                 prices: membership and one-time game passes
//   /admin                 questions people sent (owners); accounts, prices, phone line (site admin)
//   /g/<game>/             host controls (owner, guest who made it, or site admin)
//   /g/<game>/board        projector board (same people)
//   /g/<game>/join         players on their phones
//   /g/<game>/submit       send a question for this game
//   /api/telnyx            the shared phone number (signed Telnyx webhooks)
//   /api/stripe            Stripe payment webhooks (signed)
//   /api/stats             page-view and click beacons for the cookieless site statistics (cloud/stats.mjs)
import { AppError, requireThat } from '../lib/store.mjs';
import { json, readJson, errorResponse, storeImage, languageFor } from './common.mjs';
import { customerKeyReady, checkRequest, sealAnswer } from './customers.mjs';
import { signValue, readSigned, readCookie, cookie, sameText, hmac } from './auth.mjs';
import { createOrder, captureOrder, paypalReady, paypalMode } from './paypal.mjs';
import { createCheckout, readCheckout, stripeReady, stripeMode, verifyWebhook } from './stripe.mjs';
import { BASE_CURRENCY, currenciesOf, currencyFor, pricingIn } from './plans.mjs';
import { reportText, mimeMessage, previousMonth } from './finance.mjs';
export { GameRoom } from './room.mjs';
export { Hub } from './hub.mjs';
export { PhoneLine } from './phone.mjs';
export { Stats } from './stats.mjs';

const ADMIN = 'kk_admin', USER = 'kk_user', GUEST = 'kk_guest';
const SESSION_SECONDS = 30 * 24 * 3600, NO_CODE_SECONDS = 12 * 3600, GUEST_SECONDS = 2 * 24 * 3600;
let cachedSecret, defaultReady = false;

const hubOf = env => env.HUB.get(env.HUB.idFromName('hub'));
const roomOf = (env, slug) => env.ROOM.get(env.ROOM.idFromName(slug));
const phoneOf = env => env.PHONE.get(env.PHONE.idFromName('line'));
const statsOf = env => env.STATS.get(env.STATS.idFromName('stats'));
// Site statistics must never get in the way of the page or the purchase they count.
async function countStat(env, path, body) {
  try { if (env.STATS) await statsOf(env).fetch(`https://stats${path}`, { method: 'POST', body: JSON.stringify(body) }); }
  catch (error) { console.error('stats', error?.message || error); }
}
// A new account counts for the campaign that brought the visit (the tab's landing page, from public/stats.js).
const countSignup = (env, input) => countStat(env, '/signup', { landing: input.landing && typeof input.landing === 'object' ? input.landing : null });
function hub(env, path, who, init = {}) {
  const headers = new Headers(init.headers);
  headers.set('x-kk-who', JSON.stringify(who ?? {}));
  if (init.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
  return hubOf(env).fetch(`https://hub${path}`, { ...init, headers });
}

async function secret(env) {
  if (env.SESSION_SECRET) return env.SESSION_SECRET;
  if (!cachedSecret) cachedSecret = (await (await hubOf(env).fetch('https://hub/secret')).json()).secret;
  return cachedSecret;
}
async function adminCookieOk(request, env) {
  // Maintenance access for Claude (a long random Worker secret, MAINT_KEY), sent as a header.
  const key = request.headers.get('x-maint-key');
  if (env.MAINT_KEY && key) return sameText(key, env.MAINT_KEY);
  // The site-password cookie: <expires>.<signature>, given after both sign-in steps.
  const [expires, signature] = readCookie(request, ADMIN)?.split('.') ?? [];
  if (!/^\d{10,13}$/.test(expires ?? '') || Number(expires) < Date.now() || !signature) return false;
  return sameText(await adminSignature(env, (await (await hubOf(env).fetch('https://hub/admin-version')).json()).version, expires), signature);
}
// The version goes up when the admin's second step is set up again, which ends every older admin session.
// "admin2": cookies from before two-step sign-in ("admin.") no longer count.
const adminSignature = async (env, version, expires) => hmac(await secret(env), `admin2.${version}.${expires}`);
// Account cookies: turning on two-step sign-in raises sessionVersion, which ends the account's other sessions.
const userPurpose = user => user.sessionVersion ? `user.${user.sessionVersion}` : 'user';
async function userCookie(env, user, secure) {
  return { 'Set-Cookie': cookie(USER, await signValue(await secret(env), userPurpose(user), user.id, SESSION_SECONDS), SESSION_SECONDS, secure) };
}
// Who is asking: { admin, uid, guest } (any of them can be missing).
async function whoIs(request, env) {
  const s = await secret(env);
  const who = {};
  if (await adminCookieOk(request, env)) who.admin = true;
  const userValue = readCookie(request, USER), uid = /^(u[a-f0-9]{20})\./.exec(userValue ?? '')?.[1];
  if (uid) {
    const response = await hub(env, `/users/${uid}`), user = response.ok ? (await response.json()).user : null;
    if (user && await readSigned(s, userPurpose(user), userValue) === uid) {
      who.uid = uid; who.email = user.email;
      // Admin rights need a second step here too.
      if (user.isAdmin && user.twoStep) who.admin = true;
    }
  }
  const guest = await readSigned(s, 'guest', readCookie(request, GUEST));
  if (guest) who.guest = guest;
  return who;
}
function secureHeaders(response) {
  if (response.status === 101) return response;
  const r = new Response(response.body, response);
  r.headers.set('X-Content-Type-Options', 'nosniff');
  r.headers.set('Referrer-Policy', 'no-referrer');
  if (!r.headers.has('Cache-Control')) r.headers.set('Cache-Control', 'no-store');
  if ((r.headers.get('content-type') ?? '').startsWith('text/html')) {
    r.headers.set('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  }
  return r;
}
// One of the site's pages, marked with the language of the visitor's country (public/lang.js uses it until they
// choose one). home: the plain address, whose page is only that country's default.
async function asset(request, env, file, home = false) {
  const url = new URL(request.url); url.pathname = `/${file}`; url.search = '';
  // The same file differs by country, so the file's own version tag can't say "not changed".
  const sent = new Headers(request.headers); for (const h of ['if-none-match', 'if-modified-since', 'range']) sent.delete(h);
  const response = await env.ASSETS.fetch(new Request(url, { headers: sent }));
  if (!response.ok) return response;
  const headers = new Headers(response.headers); for (const h of ['etag', 'last-modified', 'content-length']) headers.delete(h);
  headers.set('Cache-Control', 'private, no-cache');
  const mark = `data-default-lang="${languageFor(request.headers.get('cf-ipcountry'))}"${home ? ' data-home-auto' : ''}`;
  return new Response((await response.text()).replace('<html ', `<html ${mark} `), { headers });
}
function redirect(location, headers = {}) { return new Response(null, { status: 302, headers: { Location: location, ...headers } }); }
// The signed-in person, for the site's own pages. confirmEmail: offer to confirm the address (My games).
const publicUser = (env, user) => user && { email: user.email, name: user.name, memberUntil: user.memberUntil, member: user.memberUntil > Date.now(), confirmEmail: Boolean(env.CODE_MAIL) && !user.emailConfirmed };
const isSecure = url => url.protocol === 'https:';

// Ways to pay: Stripe (cards, Apple Pay, Google Pay) first, PayPal next. A way in test
// mode is only offered to the site admin, so nobody gets a plan for test money.
// PAYMENT_PROVIDERS ("stripe,paypal") can switch one off or change the order.
const PAYERS = {
  stripe: { ready: stripeReady, mode: stripeMode },
  paypal: { ready: paypalReady, mode: paypalMode }
};
function payWays(env, who) {
  const order = String(env.PAYMENT_PROVIDERS || 'stripe,paypal').split(',').map(x => x.trim()).filter(x => PAYERS[x]);
  return order.filter(id => PAYERS[id].ready(env)).map(id => ({ id, mode: PAYERS[id].mode(env) })).filter(w => w.mode === 'live' || who?.admin);
}
// What /api/me reports: the ways this visitor may pay, and "live"/"sandbox" for the first.
function paymentsInfo(env, who) {
  const pay = payWays(env, who);
  return { payments: pay[0]?.mode ?? null, pay };
}
// The card is held for phones: opens them (cloud/hub.mjs, markHeld).
async function openPhones(env, orderId, result) {
  const response = await hub(env, `/orders/${orderId}/held`, {}, { method: 'POST', body: JSON.stringify({ amount: result.amount, currency: result.currency, paymentId: result.paymentId }) });
  requireThat(response.ok, 'The phones could not be opened yet. Refresh this page in a moment.', 502);
  return (await response.json()).ok;
}
// Gives what was bought once a payment provider says the money is in.
async function settle(env, orderId, result, providerId) {
  const marked = await hub(env, `/orders/${orderId}/paid`, {}, { method: 'POST', body: JSON.stringify({ amount: result.amount, currency: result.currency, providerId, fee: result.fee }) });
  const outcome = await marked.json().catch(() => ({}));
  return marked.ok && !outcome.needsAdmin;
}

async function handle(request, env) {
  const url = new URL(request.url), path = url.pathname, method = request.method, origin = url.origin;
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  // Cookie-signed actions must come from our own pages.
  if (!['GET', 'HEAD'].includes(method) && path !== '/api/telnyx' && path !== '/api/stripe') {
    const from = request.headers.get('origin');
    requireThat(!from || from === origin, 'Origin is not allowed.', 403);
    requireThat(!['cross-site', 'same-site'].includes(request.headers.get('sec-fetch-site')), 'Cross-site requests are not allowed.', 403);
  }
  if (path === '/api/telnyx' && method === 'POST') {
    // Every call reaches the shared phone line first; it routes by game code.
    return phoneOf(env).fetch(new Request('https://phone/telnyx', { method: 'POST', headers: request.headers, body: request.body }));
  }
  if (path === '/api/stripe' && method === 'POST') {
    // Stripe says a Checkout payment finished. This covers buyers who close the tab
    // before coming back. Only the session id is used: its details are read from Stripe.
    const raw = await request.text();
    requireThat(raw.length < 256 * 1024, 'Too big.', 413);
    if (!(await verifyWebhook(env, raw, request.headers.get('stripe-signature')))) return json(400, { error: 'Bad signature.' });
    const event = JSON.parse(raw);
    if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) return json(200, { ignored: true });
    const sessionId = event.data?.object?.id, orderId = event.data?.object?.client_reference_id ?? '';
    if (!/^[a-f0-9-]{36}$/.test(orderId) || typeof sessionId !== 'string') return json(200, { ignored: true });
    const { order } = await (await hub(env, `/orders/${orderId}`)).json().catch(() => ({}));
    if (!order || order.provider !== 'stripe' || order.provider_id !== sessionId) return json(200, { ignored: true });
    if (['paid', 'paid-not-given', 'held', 'released', 'hold-lost'].includes(order.status)) return json(200, { ok: true });
    const result = await readCheckout(env, sessionId);
    if (order.kind === 'phones' && result.held && result.customId === orderId) return json(200, { ok: await openPhones(env, orderId, result) });
    if (!result.paid || result.customId !== orderId) return json(200, { paid: false });
    await settle(env, orderId, result, sessionId);
    return json(200, { ok: true });
  }
  if (path === '/api/stats' && method === 'POST') {
    // One page view or click from public/stats.js (navigator.sendBeacon, same origin, text/plain). The IP and the
    // user agent only go into today's visitor hash (cloud/stats.mjs) and are not stored. The site owner's own
    // visits (signed in with the site password) are not counted.
    const raw = await request.text();
    if (raw.length <= 2048 && !readCookie(request, ADMIN) && !request.headers.get('x-maint-key')) {
      let beacon = null;
      try { beacon = JSON.parse(raw); } catch { /* not a beacon */ }
      if (beacon) await countStat(env, '/beacon', { beacon, meta: { ip, ua: request.headers.get('user-agent') ?? '', country: request.headers.get('cf-ipcountry') ?? '', site: url.host } });
    }
    return new Response(null, { status: 204 });
  }
  if (!defaultReady) { await hubOf(env).fetch('https://hub/ensure-default', { method: 'POST', body: JSON.stringify({ origin }) }); defaultReady = true; }
  let match;

  // ----- pages -----
  if (path === '/' || path === '/home') return asset(request, env, languageFor(request.headers.get('cf-ipcountry')) === 'he' ? 'home.html' : 'home-en.html', true);
  // The home page in each language (one address each, the same from every country, for search engines).
  if ((match = path.match(/^\/(he|en|yi|fr)(\/?)$/))) return match[2] ? new Response(null, { status: 301, headers: { Location: `/${match[1]}${url.search}` } }) : asset(request, env, match[1] === 'he' ? 'home.html' : `home-${match[1]}.html`);
  if (path === '/games' || path === '/games/') return asset(request, env, 'games.html');
  if (path === '/plans' || path === '/plans/') return asset(request, env, 'plans.html');
  if (path === '/login') return asset(request, env, 'login.html');
  if (path === '/terms' || path === '/terms/') return asset(request, env, 'terms.html');
  if (path === '/suggest' || path === '/suggest/') return asset(request, env, 'suggest.html');
  if (path === '/privacy' || path === '/privacy/') return asset(request, env, 'privacy.html');
  if (path === '/admin' || path === '/admin/') {
    const who = await whoIs(request, env);
    if (!who.admin && !who.uid && !who.guest) return redirect(`/login?next=${encodeURIComponent('/admin')}`);
    return asset(request, env, 'admin.html');
  }
  if ((match = /^\/j\/(\d{4,8})\/?$/.exec(path))) {
    const response = await hub(env, `/codes/${match[1]}?ip=${encodeURIComponent(ip)}`);
    if (!response.ok) return redirect(`/?code=${match[1]}&missing=1`);
    return redirect(`/g/${(await response.json()).slug}/join`);
  }
  if (path === '/pay/return' && method === 'GET') {
    // Back from Stripe or PayPal: check (PayPal: take) the money, then give what was bought.
    const orderId = url.searchParams.get('order') ?? '';
    requireThat(/^[a-f0-9-]{36}$/.test(orderId), 'Unknown order.', 404);
    const who = await whoIs(request, env);
    const { order } = await (await hub(env, `/orders/${orderId}`)).json();
    requireThat(order && order.user_id === who.uid, 'Sign in with the account that paid, then open this page again.', 403);
    if (order.kind === 'phones') {
      if (order.status === 'sent') {
        const result = await readCheckout(env, order.provider_id);
        // Charged in full instead of held (someone captured it in Stripe): written down for the admin, no phones.
        if (result.paid && result.customId === orderId) { await settle(env, orderId, result, order.provider_id); return redirect('/plans?paid=pending'); }
        if (!result.held || result.customId !== orderId) return redirect('/plans?paid=0');
        if (!(await openPhones(env, orderId, result))) return redirect('/plans?paid=0');
      }
      return redirect(order.status === 'paid-not-given' ? '/plans?paid=pending' : '/games?paid=phones');
    }
    if (order.status !== 'paid') {
      requireThat(order.provider_id, 'This order was not sent for payment.', 409);
      const stripe = order.provider === 'stripe';
      const result = stripe ? await readCheckout(env, order.provider_id) : await captureOrder(env, order.provider_id);
      if (result.customId !== orderId || result.unpaid) return redirect('/plans?paid=0');
      // Not final yet (PayPal review, a slow bank payment): don't tell them they weren't charged.
      if (!result.paid) return redirect('/plans?paid=pending');
      if (!(await settle(env, orderId, result, order.provider_id))) return redirect('/plans?paid=pending');
    } else if (order.status === 'paid-not-given') return redirect('/plans?paid=pending');
    return redirect(order.kind === 'minutes' ? '/games?paid=minutes' : order.kind === 'pass' ? `/games?paid=${encodeURIComponent(order.slug)}` : '/games?paid=member');
  }
  if (path === '/pay/cancel') return redirect('/plans?paid=0');

  // ----- sign-in -----
  if (path === '/api/login' && method === 'POST') {
    // The site password (admin).
    const input = await readJson(request, 2048);
    const response = await hubOf(env).fetch('https://hub/login', { method: 'POST', body: JSON.stringify({ password: input.password, code: input.code, ip }) });
    if (!response.ok) return response;
    // { step: 'code' } or { step: 'setup', secret, qr }: the password was right, now the authenticator code.
    const result = await response.json();
    if (!result.ok) return json(200, result);
    const seconds = result.temporary ? NO_CODE_SECONDS : SESSION_SECONDS, expires = Date.now() + seconds * 1000;
    return json(200, { ok: true, codes: result.codes }, { 'Set-Cookie': cookie(ADMIN, `${expires}.${await adminSignature(env, result.version, expires)}`, seconds, isSecure(url)) });
  }
  if ((path === '/api/account/signup' || path === '/api/account/signin') && method === 'POST') {
    const input = await readJson(request, 4096);
    const response = await hub(env, path.endsWith('signup') ? '/users/signup' : '/users/signin', {}, { method: 'POST', body: JSON.stringify({ email: input.email, password: input.password, name: input.name, language: input.language, ip }) });
    if (!response.ok) return response;
    const { user, check } = await response.json();
    // Two-step sign-in: no session yet, the visitor calls and types the code (/api/account/verify).
    if (check?.numbers) return json(200, { step: 'call', check: check.id, numbers: check.numbers });
    // A sign-up: no account yet, the visitor types the code sent to the address (/api/account/signup/verify).
    if (check) return json(200, { step: 'email', check: check.id, email: check.email });
    if (path.endsWith('signup')) await countSignup(env, input);
    return json(200, { ok: true, user: { email: user.email, name: user.name } }, await userCookie(env, user, isSecure(url)));
  }
  // The code emailed at sign-up: the account is made now.
  if (path === '/api/account/signup/verify' && method === 'POST') {
    const input = await readJson(request, 4096);
    const response = await hub(env, '/users/signup/verify', {}, { method: 'POST', body: JSON.stringify({ check: input.check, code: input.code }) });
    if (!response.ok) return response;
    const { user } = await response.json();
    await countSignup(env, input);
    return json(200, { ok: true, user: { email: user.email, name: user.name } }, await userCookie(env, user, isSecure(url)));
  }
  // The same code again, for a sign-up or an existing account.
  if (path === '/api/account/email/resend' && method === 'POST') return hub(env, '/email/resend', {}, { method: 'POST', body: JSON.stringify({ check: (await readJson(request, 1024)).check, ip }) });
  // An existing account confirms its address: start sends the code, confirm checks it.
  if ((match = /^\/api\/account\/email\/(start|confirm)$/.exec(path)) && method === 'POST') return hub(env, `/email/${match[1]}`, await whoIs(request, env), { method: 'POST', body: JSON.stringify(await readJson(request, 1024)) });
  if (path === '/api/account/verify' && method === 'POST') {
    const input = await readJson(request, 1024);
    const response = await hub(env, '/users/verify', {}, { method: 'POST', body: JSON.stringify({ check: input.check, code: input.code }) });
    if (!response.ok) return response;
    const { user } = await response.json();
    return json(200, { ok: true, user: { email: user.email, name: user.name } }, await userCookie(env, user, isSecure(url)));
  }
  // The account's own two-step settings: status, start (password and phone), confirm (the code heard), off.
  if (path === '/api/account/two-step' && method === 'GET') return hub(env, '/two-step', await whoIs(request, env));
  if ((match = /^\/api\/account\/two-step\/(start|confirm|off)$/.exec(path)) && method === 'POST') {
    const response = await hub(env, `/two-step/${match[1]}`, await whoIs(request, env), { method: 'POST', body: JSON.stringify(await readJson(request, 2048)) });
    if (match[1] !== 'confirm' || !response.ok) return response;
    const { codes, user } = await response.json();
    return json(200, { ok: true, codes }, await userCookie(env, user, isSecure(url)));
  }
  // Deletes the signed-in account and its games for good; asks for the password again.
  if (path === '/api/account/delete' && method === 'POST') {
    const response = await hub(env, '/account/delete', await whoIs(request, env), { method: 'POST', body: JSON.stringify(await readJson(request, 1024)) });
    return response.ok ? json(200, { ok: true }, { 'Set-Cookie': cookie(USER, '', 0, isSecure(url)) }) : response;
  }
  if (path === '/api/logout' && method === 'POST') {
    const headers = new Headers({ 'Content-Type': 'application/json' });
    for (const name of [ADMIN, USER]) headers.append('Set-Cookie', cookie(name, '', 0, isSecure(url)));
    return new Response(JSON.stringify({ ok: true }), { headers });
  }
  if (path === '/api/me') {
    const who = await whoIs(request, env);
    let user = null;
    if (who.uid) user = (await (await hub(env, `/users/${who.uid}`)).json()).user;
    // A guest whose game was already cleaned up starts fresh.
    if (who.guest && !(await hub(env, `/games/${who.guest}/access`, who).then(r => r.ok ? r.json() : {}).then(a => a.host).catch(() => false))) {
      delete who.guest;
      return new Response(JSON.stringify({ admin: Boolean(who.admin), guest: null, user: publicUser(env, user), ...paymentsInfo(env, who) }), { headers: { 'Content-Type': 'application/json', 'Set-Cookie': cookie(GUEST, '', 0, isSecure(url)) } });
    }
    return json(200, { admin: Boolean(who.admin), guest: who.guest ?? null, user: publicUser(env, user), ...paymentsInfo(env, who) });
  }
  if (path === '/api/guest' && method === 'POST') {
    // Play without an account: a temporary game that lasts a day.
    const input = await readJson(request, 2048);
    const response = await hub(env, '/games', {}, { method: 'POST', body: JSON.stringify({ title: String(input.title ?? '').trim() || 'Guest game', titleHe: String(input.titleHe ?? '').trim() || 'משחק אורח', origin, ip }) });
    if (!response.ok) return response;
    const { slug } = await response.json();
    return json(201, { slug }, { 'Set-Cookie': cookie(GUEST, await signValue(await secret(env), 'guest', slug, GUEST_SECONDS), GUEST_SECONDS, isSecure(url)) });
  }
  if ((match = /^\/api\/code\/(\d{4,8})$/.exec(path)) && method === 'GET') {
    const response = await hub(env, `/codes/${match[1]}?ip=${encodeURIComponent(ip)}`);
    if (!response.ok) return response;
    return json(200, { slug: (await response.json()).slug });
  }

  // ----- games -----
  if (path === '/api/games' && method === 'GET') {
    const who = await whoIs(request, env);
    const { games } = await (await hub(env, '/games', who)).json();
    return json(200, { admin: Boolean(who.admin), signedIn: Boolean(who.uid), games });
  }
  if (path === '/api/games' && method === 'POST') {
    const who = await whoIs(request, env);
    requireThat(who.uid || who.admin, 'Sign in first.', 401);
    const input = await readJson(request, 4096);
    return hub(env, '/games', who, { method: 'POST', body: JSON.stringify({ title: input.title, titleHe: input.titleHe, theme: input.theme, languages: input.languages, origin }) });
  }
  if ((match = /^\/api\/games\/([a-z0-9-]+)$/.exec(path)) && method === 'GET') return hub(env, `/games/${match[1]}`);
  if ((match = /^\/api\/games\/([a-z0-9-]+)$/.exec(path)) && method === 'PATCH') {
    return hub(env, `/games/${match[1]}`, await whoIs(request, env), { method: 'PATCH', body: JSON.stringify(await readJson(request, 4096)) });
  }
  if ((match = /^\/api\/games\/([a-z0-9-]+)\/delete$/.exec(path)) && method === 'POST') return hub(env, `/games/${match[1]}/delete`, await whoIs(request, env), { method: 'POST' });

  // ----- prices and paying -----
  if ((match = /^\/api\/games\/([a-z0-9-]+)\/finish-phones$/.exec(path)) && method === 'POST') return hub(env, `/games/${match[1]}/finish-phones`, await whoIs(request, env), { method: 'POST' });
  if (path === '/api/pricing' && method === 'GET') {
    // In the currency asked for (the prices page's switch), else the one of the visitor's country.
    const { pricing } = await (await hub(env, '/pricing')).json(), currencies = currenciesOf(pricing);
    const currency = [url.searchParams.get('currency'), currencyFor(request.headers.get('cf-ipcountry'))].find(c => currencies.includes(c)) ?? BASE_CURRENCY;
    return json(200, { pricing: pricingIn(pricing, currency), currencies });
  }
  if (path === '/api/buy' && method === 'POST') {
    const who = await whoIs(request, env);
    requireThat(who.uid, 'Make an account or sign in first.', 401);
    const input = await readJson(request, 2048), phones = input.kind === 'phones';
    // Only Stripe can hold an amount and charge part of it later.
    const ways = payWays(env, who).filter(w => !phones || w.id === 'stripe');
    requireThat(ways.length, payWays(env, { admin: true }).length ? 'Payments are in test mode. Only the site admin can try them for now.' : 'Payments are not set up yet. Ask the site admin.', payWays(env, { admin: true }).length ? 403 : 503);
    const way = input.provider === undefined ? ways[0] : ways.find(w => w.id === input.provider);
    requireThat(way, 'This way to pay is not available.', 400);
    const created = await hub(env, '/orders', who, { method: 'POST', body: JSON.stringify({ kind: input.kind, slug: input.slug, phones: input.phones, currency: input.currency, landing: input.landing }) });
    if (!created.ok) return created;
    const order = await created.json();
    const urls = { returnUrl: `${origin}/pay/return?order=${order.id}`, cancelUrl: `${origin}/pay/cancel?order=${order.id}` };
    if (way.id === 'stripe') {
      const pay = await createCheckout(env, { orderId: order.id, amount: order.amount, currency: order.currency, description: order.description, email: order.email, hold: order.hold, ...urls });
      await hub(env, `/orders/${order.id}/provider`, who, { method: 'POST', body: JSON.stringify({ providerId: pay.sessionId, provider: 'stripe' }) });
      return json(200, { url: pay.url });
    }
    const pay = await createOrder(env, { orderId: order.id, amount: order.amount, currency: order.currency, description: order.description, ...urls });
    await hub(env, `/orders/${order.id}/provider`, who, { method: 'POST', body: JSON.stringify({ providerId: pay.paypalId, provider: 'paypal' }) });
    return json(200, { url: pay.approveUrl });
  }

  // ----- site admin -----
  if (path.startsWith('/api/admin/')) {
    const who = await whoIs(request, env);
    if (path === '/api/admin/submissions' && method === 'GET') { requireThat(who.admin || who.uid || who.guest, 'Sign in first.', 401); return hub(env, `/submissions${url.search}`, who); }
    if ((match = /^\/api\/admin\/submissions\/([a-f0-9-]+)\/(approve|reject|delete|save|update|unapprove)$/.exec(path)) && method === 'POST') {
      const body = request.headers.get('content-type')?.startsWith('application/json') ? await readJson(request, 64 * 1024) : {};
      return hub(env, `/submissions/${match[1]}/${match[2]}`, who, { method: 'POST', body: JSON.stringify(body) });
    }
    if ((match = /^\/api\/admin\/games\/([a-z0-9-]+)\/remove-samples$/.exec(path)) && method === 'POST') return hub(env, `/games/${match[1]}/remove-samples`, who, { method: 'POST' });
    requireThat(who.admin, 'Sign in with the site password first.', 401);
    if (path === '/api/admin/two-step' && method === 'GET') return hub(env, '/admin-two-step', who);
    if (path === '/api/admin/two-step' && method === 'POST') return hub(env, '/admin-two-step', who, { method: 'POST', body: JSON.stringify(await readJson(request, 1024)) });
    if (path === '/api/admin/games' && method === 'POST') {
      const input = await readJson(request, 4096);
      return hub(env, '/games', { admin: true }, { method: 'POST', body: JSON.stringify({ slug: input.slug, title: input.title, titleHe: input.titleHe, origin }) });
    }
    if ((match = /^\/api\/admin\/games\/([a-z0-9-]+)$/.exec(path)) && method === 'PATCH') return hub(env, `/games/${match[1]}`, who, { method: 'PATCH', body: JSON.stringify(await readJson(request, 4096)) });
    if ((match = /^\/api\/admin\/games\/([a-z0-9-]+)\/pass$/.exec(path)) && method === 'POST') return hub(env, `/games/${match[1]}/pass`, who, { method: 'POST', body: JSON.stringify(await readJson(request, 2048)) });
    if ((match = /^\/api\/admin\/games\/([a-z0-9-]+)\/minutes$/.exec(path)) && method === 'POST') return hub(env, `/games/${match[1]}/minutes`, who, { method: 'POST', body: JSON.stringify(await readJson(request, 2048)) });
    if (path === '/api/admin/backup' && method === 'GET') {
      const response = await hub(env, '/backup', who);
      if (!response.ok) return response;
      return new Response(response.body, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Content-Disposition': `attachment; filename="party-quiz-backup-${new Date().toISOString().slice(0, 10)}.jsonl"` } });
    }
    if (path === '/api/admin/users' && method === 'GET') return hub(env, '/users', who);
    if ((match = /^\/api\/admin\/users\/(u[a-f0-9]{20})$/.exec(path)) && method === 'POST') return hub(env, `/users/${match[1]}`, who, { method: 'POST', body: JSON.stringify(await readJson(request, 2048)) });
    if ((match = /^\/api\/admin\/users\/(u[a-f0-9]{20})\/delete$/.exec(path)) && method === 'POST') return hub(env, `/users/${match[1]}/delete`, who, { method: 'POST' });
    if (path === '/api/admin/pricing' && method === 'GET') return hub(env, '/pricing', who);
    if (path === '/api/admin/pricing' && method === 'PUT') return hub(env, '/pricing', who, { method: 'PUT', body: JSON.stringify(await readJson(request, 8192)) });
    if (path === '/api/admin/orders' && method === 'GET') return hub(env, '/orders', who);
    if ((match = /^\/api\/admin\/orders\/([a-f0-9-]{36})\/refund$/.exec(path)) && method === 'POST') return hub(env, `/orders/${match[1]}/refund`, who, { method: 'POST', body: JSON.stringify(await readJson(request, 1024)) });
    if (path === '/api/admin/money' && method === 'GET') return hub(env, `/money?month=${encodeURIComponent(url.searchParams.get('month') ?? '')}`, who);
    if (path === '/api/admin/money/csv' && method === 'GET') return hub(env, `/money/csv?month=${encodeURIComponent(url.searchParams.get('month') ?? '')}`, who);
    if (path === '/api/admin/money/settings' && method === 'PUT') return hub(env, '/money/settings', who, { method: 'PUT', body: JSON.stringify(await readJson(request, 8192)) });
    if (path === '/api/admin/money/expenses' && method === 'POST') return hub(env, '/money/expenses', who, { method: 'POST', body: JSON.stringify(await readJson(request, 2048)) });
    if ((match = /^\/api\/admin\/money\/expenses\/([a-f0-9-]{36})\/delete$/.exec(path)) && method === 'POST') return hub(env, `/money/expenses/${match[1]}/delete`, who, { method: 'POST' });
    if (['/api/admin/money/tax', '/api/admin/money/tax.csv', '/api/admin/money/tax.pdf'].includes(path) && method === 'GET') return hub(env, `${path.slice(10)}?year=${encodeURIComponent(url.searchParams.get('year') ?? '')}`, who);
    if (path === '/api/admin/money/business' && method === 'PUT') return hub(env, '/money/business', who, { method: 'PUT', body: JSON.stringify(await readJson(request, 8192)) });
    if (path === '/api/admin/money/year-rate' && method === 'PUT') return hub(env, '/money/year-rate', who, { method: 'PUT', body: JSON.stringify(await readJson(request, 1024)) });
    if (path === '/api/admin/money/entries' && method === 'POST') return hub(env, '/money/entries', who, { method: 'POST', body: JSON.stringify(await readJson(request, 2048)) });
    if (path === '/api/admin/money/send-report' && method === 'POST') {
      requireThat(who.admin, 'Admin only.', 403);
      const { month } = await readJson(request, 1024);
      return json(200, await sendReport(env, month, origin));
    }
    if (path === '/api/admin/phone-line' && method === 'GET') return phoneOf(env).fetch(`https://phone/line?origin=${encodeURIComponent(origin)}`);
    if (path === '/api/admin/phone-line' && method === 'POST') {
      const input = await readJson(request, 1024);
      requireThat(['online', 'pc'].includes(input.target), 'Choose online or pc.');
      return phoneOf(env).fetch('https://phone/line', { method: 'POST', body: JSON.stringify({ target: input.target, origin }) });
    }
    if (path === '/api/admin/telnyx-check' && method === 'GET') {
      const get = async resource => { try { const r = await fetch(`https://api.telnyx.com/v2/${resource}`, { headers: { Authorization: `Bearer ${env.TELNYX_API_KEY}` } }); const body = await r.json().catch(() => ({})); return { status: r.status, errors: body.errors, data: body.data && { phone_number: body.data.phone_number, connection_id: body.data.connection_id, application_name: body.data.application_name, webhook_event_url: body.data.webhook_event_url, webhook_api_version: body.data.webhook_api_version, active: body.data.active } }; } catch (error) { return { error: String(error) }; } };
      return json(200, { number: await get(`phone_numbers/${encodeURIComponent(env.TELNYX_PHONE_NUMBER_ID)}`), app: await get(`call_control_applications/${encodeURIComponent(env.TELNYX_GAME_CONNECTION_ID)}`), restoreId: env.TELNYX_RESTORE_CONNECTION_ID, gameId: env.TELNYX_GAME_CONNECTION_ID, phone: env.TELNYX_PHONE_NUMBER });
    }
    throw new AppError('Route not found.', 404);
  }

  // ----- the business dashboard hub (HUB.md) -----
  // KavPop!'s own monthly figures and the notes users sent, for the owner's dashboard. Read only, and only with the
  // HUB_TOKEN secret as a bearer token; with no HUB_TOKEN set the feed is off.
  if (path === '/api/hub/v1' && method === 'GET') {
    requireThat(env.HUB_TOKEN, 'The hub feed is off.', 404);
    const given = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1] ?? '';
    requireThat(given && sameText(given, env.HUB_TOKEN), 'Not allowed.', 401);
    const feed = await hubOf(env).fetch(`https://hub/hub-feed?months=${encodeURIComponent(url.searchParams.get('months') ?? '24')}`);
    if (!feed.ok || !env.STATS) return feed;
    // The optional "traffic" block: website figures, counts only. If it cannot be read the hub keeps what it had.
    const body = await feed.json();
    try { body.traffic = (await (await statsOf(env).fetch('https://stats/traffic')).json()).traffic; } catch (error) { console.error('stats', error?.message || error); }
    return json(200, body);
  }
  // The private customer list, one record per account (HUB.md, "Customer list"). It has its own key: requests are
  // signed with HUB_CUSTOMER_KEY and the answer is encrypted with it. With no key set the address is off. Nothing
  // about the request or the answer is logged here.
  if (path === '/api/hub/v1/customers' && method === 'GET') {
    const key = env.HUB_CUSTOMER_KEY;
    requireThat(customerKeyReady(key), 'Page not found.', 404);
    const asked = await checkRequest(key, { target: request.url.slice(origin.length), headers: request.headers });
    requireThat(asked, 'Not allowed.', 401);
    const page = await hubOf(env).fetch(`https://hub/hub-customers${url.search}`);
    if (!page.ok) return page;
    return json(200, await sealAnswer(key, asked, await page.json()), { 'Cache-Control': 'no-store' });
  }
  // A suggestion, bug report or question from anyone on the site.
  if (path === '/api/feedback' && method === 'POST') {
    const input = await readJson(request, 8 * 1024);
    return hubOf(env).fetch('https://hub/feedback', { method: 'POST', body: JSON.stringify({ input, ip }) });
  }

  // ----- question submissions and pictures -----
  if ((match = /^\/api\/submit\/([a-z0-9-]+)$/.exec(path)) && method === 'POST') {
    const input = await readJson(request, 32 * 1024);
    return hubOf(env).fetch(`https://hub/submit/${match[1]}`, { method: 'POST', body: JSON.stringify({ input, ip }) });
  }
  if ((match = /^\/api\/submit\/([a-z0-9-]+)\/image$/.exec(path)) && method === 'POST') {
    const check = await hubOf(env).fetch(`https://hub/submit-image-ok/${match[1]}`, { method: 'POST', body: JSON.stringify({ ip }) });
    if (!check.ok) return check;
    return json(201, await storeImage(env, await readJson(request, 12 * 1024 * 1024), match[1]));
  }
  if ((match = /^\/(?:uploads|play-image)\/([a-f0-9-]+\.(?:png|jpg|webp|gif))$/.exec(path)) && method === 'GET') {
    return hubOf(env).fetch(`https://hub/images/${match[1]}`);
  }

  // ----- one game -----
  if ((match = /^\/g\/([a-z0-9-]+)(\/.*)?$/.exec(path))) {
    const slug = match[1], rest = match[2] ?? '';
    if (!rest) return redirect(`/g/${slug}/`);
    // Players' requests skip the sign-in checks (they never need host rights), so a big
    // game does not send every phone's poll through the shared Hub.
    const playerApi = /^\/api\/web\/(join|state|answer|animal)$/.test(rest) || (rest === '/api/ws' && url.searchParams.get('view') === 'player');
    if (playerApi) {
      const headers = new Headers(request.headers); headers.set('x-kk-admin', '0'); headers.set('x-kk-origin', origin);
      const forwardUrl = new URL(`https://room${rest}`); forwardUrl.search = url.search;
      return roomOf(env, slug).fetch(new Request(forwardUrl, { method, headers, ...(['GET', 'HEAD'].includes(method) ? {} : { body: request.body }) }));
    }
    const who = await whoIs(request, env);
    const access = await hub(env, `/games/${slug}/access`, who);
    if (!rest.startsWith('/api/')) {
      if (!access.ok) return redirect('/?missing=1');
      if (rest === '/join' || rest === '/join/') return asset(request, env, 'player.html');
      if (rest === '/submit' || rest === '/submit/') return asset(request, env, 'submit.html');
      if (rest === '/' || rest === '/board' || rest === '/board/') {
        if (!(await access.json()).host) return redirect(`/login?next=${encodeURIComponent(path)}`);
        return asset(request, env, 'index.html');
      }
      throw new AppError('Page not found.', 404);
    }
    requireThat(access.ok, 'This game does not exist.', 404);
    const host = (await access.json()).host;
    if ((rest === '/api/upload' || rest === '/api/quiz/file') && method === 'POST') {
      requireThat(host, 'Sign in as the host first.', 401);
      const check = await hub(env, '/upload-ok', who, { method: 'POST', body: JSON.stringify({ ip }) });
      if (!check.ok) return check;
    }
    if (rest === '/api/upload' && method === 'POST') {
      return json(201, await storeImage(env, await readJson(request, 12 * 1024 * 1024), slug));
    }
    const forwardUrl = new URL(`https://room${rest}`); forwardUrl.search = url.search;
    const headers = new Headers(request.headers);
    headers.set('x-kk-admin', host ? '1' : '0');
    headers.set('x-kk-origin', origin);
    const init = { method, headers };
    if (!['GET', 'HEAD'].includes(method)) init.body = request.body;
    return roomOf(env, slug).fetch(new Request(forwardUrl, init));
  }
  return env.ASSETS.fetch(request);
}

// The monthly revenue email: Cloudflare Email Routing sends it to REPORT_EMAIL_TO,
// which must be a verified destination address of the kavpop.com zone.
async function sendReport(env, month, site = 'https://kavpop.com') {
  requireThat(env.REPORT_MAIL && env.REPORT_EMAIL_TO, 'The report email is not set up yet (REPORT_MAIL binding and REPORT_EMAIL_TO).', 503);
  month = /^\d{4}-\d{2}$/.test(month ?? '') ? month : previousMonth();
  const { report } = await (await hubOf(env).fetch(`https://hub/money/report?month=${month}`)).json();
  const from = env.REPORT_EMAIL_FROM || 'reports@kavpop.com';
  const { subject, text, html } = reportText(report, site);
  const { EmailMessage } = await import('cloudflare:email');
  await env.REPORT_MAIL.send(new EmailMessage(from, env.REPORT_EMAIL_TO, mimeMessage({ from, to: env.REPORT_EMAIL_TO, subject, text, html })));
  return { ok: true, month };
}

export default {
  // Cron (wrangler.jsonc): 1st of each month, last month's report.
  async scheduled(event, env, ctx) {
    const { settings } = await (await hubOf(env).fetch(`https://hub/money/report?month=${previousMonth()}`)).json();
    if (settings.reportEmail) ctx.waitUntil(sendReport(env, previousMonth(event.scheduledTime)));
  },
  async fetch(request, env) {
    // Never trust these from outside; only this Worker sets them for a game.
    if (['x-kk-admin', 'x-kk-origin', 'x-kk-who'].some(h => request.headers.has(h))) {
      const headers = new Headers(request.headers); headers.delete('x-kk-admin'); headers.delete('x-kk-origin'); headers.delete('x-kk-who');
      request = new Request(request, { headers });
    }
    try { return secureHeaders(await handle(request, env)); }
    catch (error) { return secureHeaders(errorResponse(error)); }
  }
};
