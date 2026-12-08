// Cloudflare entry point: pages, host sign-in, and routing to the games.
//   /                      choose your game (list of games)
//   /admin                 submissions waiting for approval (password)
//   /g/<game>/             host controls (password)
//   /g/<game>/board        projector board (password)
//   /g/<game>/join         players on their phones
//   /g/<game>/submit       send a question for this game
//   /api/telnyx            phone calls (signed Telnyx webhooks)
import { AppError, requireThat } from '../lib/store.mjs';
import { json, readJson, errorResponse, storeImage } from './common.mjs';
export { GameRoom } from './room.mjs';
export { Hub } from './hub.mjs';

const COOKIE = 'kk_admin';
const SESSION_SECONDS = 30 * 24 * 3600;
let cachedSecret;

const hubOf = env => env.HUB.get(env.HUB.idFromName('hub'));
const roomOf = (env, slug) => env.ROOM.get(env.ROOM.idFromName(slug));

async function secret(env) {
  if (env.SESSION_SECRET) return env.SESSION_SECRET;
  if (!cachedSecret) cachedSecret = (await (await hubOf(env).fetch('https://hub/secret')).json()).secret;
  return cachedSecret;
}
async function hmac(env, text) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(await secret(env)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Buffer.from(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text))).toString('base64url');
}
async function isAdmin(request, env) {
  // Maintenance access for Claude (a long random Worker secret, MAINT_KEY), sent as a header.
  const key = request.headers.get('x-maint-key');
  if (env.MAINT_KEY && key) {
    const a = new TextEncoder().encode(key), b = new TextEncoder().encode(env.MAINT_KEY);
    return a.length === b.length && crypto.subtle.timingSafeEqual(a, b);
  }
  const value = request.headers.get('cookie')?.split(';').map(v => v.trim()).find(v => v.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  const [expires, signature] = value?.split('.') ?? [];
  if (!/^\d{10,13}$/.test(expires ?? '') || Number(expires) < Date.now() || !signature) return false;
  const expected = await hmac(env, `admin.${expires}`);
  return expected.length === signature.length && crypto.subtle.timingSafeEqual(new TextEncoder().encode(expected), new TextEncoder().encode(signature));
}
function cookie(value, maxAge, secure) {
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}
function secureHeaders(response, { page = false } = {}) {
  const r = new Response(response.body, response);
  if (r.status === 101) return response;
  r.headers.set('X-Content-Type-Options', 'nosniff');
  r.headers.set('Referrer-Policy', 'no-referrer');
  if (!r.headers.has('Cache-Control')) r.headers.set('Cache-Control', 'no-store');
  if (page || (r.headers.get('content-type') ?? '').startsWith('text/html')) {
    r.headers.set('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  }
  return r;
}
function asset(request, env, file) {
  const url = new URL(request.url); url.pathname = `/${file}`; url.search = '';
  return env.ASSETS.fetch(new Request(url, { headers: request.headers }));
}
function redirect(location) { return new Response(null, { status: 302, headers: { Location: location } }); }
async function gameExists(env, slug) { return (await hubOf(env).fetch(`https://hub/games/${slug}`)).ok; }

async function handle(request, env) {
  const url = new URL(request.url), path = url.pathname, method = request.method, origin = url.origin;
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  // Cookie-signed host actions must come from our own pages.
  if (!['GET', 'HEAD'].includes(method) && path !== '/api/telnyx') {
    const from = request.headers.get('origin');
    requireThat(!from || from === origin, 'Origin is not allowed.', 403);
    requireThat(!['cross-site', 'same-site'].includes(request.headers.get('sec-fetch-site')), 'Cross-site requests are not allowed.', 403);
  }
  await hubOf(env).fetch('https://hub/ensure-default', { method: 'POST', body: JSON.stringify({ origin }) });

  if (path === '/' || path === '/games') return asset(request, env, 'games.html');
  if (path === '/admin' || path === '/admin/') {
    if (!(await isAdmin(request, env))) return redirect(`/login?next=${encodeURIComponent('/admin')}`);
    return asset(request, env, 'admin.html');
  }
  if (path === '/login') return asset(request, env, 'login.html');

  if (path === '/api/login' && method === 'POST') {
    const input = await readJson(request, 2048);
    const response = await hubOf(env).fetch('https://hub/login', { method: 'POST', body: JSON.stringify({ password: input.password, ip }) });
    if (!response.ok) return response;
    const expires = Date.now() + SESSION_SECONDS * 1000;
    return json(200, { ok: true }, { 'Set-Cookie': cookie(`${expires}.${await hmac(env, `admin.${expires}`)}`, SESSION_SECONDS, url.protocol === 'https:') });
  }
  if (path === '/api/logout' && method === 'POST') return json(200, { ok: true }, { 'Set-Cookie': cookie('', 0, url.protocol === 'https:') });
  if (path === '/api/admin/telnyx-check' && method === 'GET') {
    // Diagnostics: what Telnyx answers for the configured number and game application (no secrets returned).
    requireThat(await isAdmin(request, env), 'Sign in first.', 401);
    const get = async resource => { try { const r = await fetch(`https://api.telnyx.com/v2/${resource}`, { headers: { Authorization: `Bearer ${env.TELNYX_API_KEY}` } }); const body = await r.json().catch(() => ({})); return { status: r.status, errors: body.errors, data: body.data && { phone_number: body.data.phone_number, connection_id: body.data.connection_id, application_name: body.data.application_name, webhook_event_url: body.data.webhook_event_url, webhook_api_version: body.data.webhook_api_version, active: body.data.active } }; } catch (error) { return { error: String(error) }; } };
    return json(200, { number: await get(`phone_numbers/${encodeURIComponent(env.TELNYX_PHONE_NUMBER_ID)}`), app: await get(`call_control_applications/${encodeURIComponent(env.TELNYX_GAME_CONNECTION_ID)}`), restoreId: env.TELNYX_RESTORE_CONNECTION_ID, gameId: env.TELNYX_GAME_CONNECTION_ID, phone: env.TELNYX_PHONE_NUMBER });
  }
  if (path === '/api/me') return json(200, { admin: await isAdmin(request, env) });
  if (path === '/api/games' && method === 'GET') {
    const { games } = await (await hubOf(env).fetch('https://hub/games')).json();
    const admin = await isAdmin(request, env);
    return json(200, { admin, games: games.map(g => ({ slug: g.slug, title: g.title, titleHe: g.titleHe, questionCount: g.questionCount, phase: g.phase, players: g.players, gamesPlayed: g.gamesPlayed, phone: g.phone, ...(admin ? { pending: g.pending, samples: g.samples } : {}) })) });
  }
  if (path === '/api/admin/games' && method === 'POST') {
    requireThat(await isAdmin(request, env), 'Sign in first.', 401);
    const input = await readJson(request, 4096);
    return hubOf(env).fetch('https://hub/games', { method: 'POST', body: JSON.stringify({ slug: input.slug, title: input.title, titleHe: input.titleHe, origin }) });
  }
  let match;
  if ((match = /^\/api\/admin\/games\/([a-z0-9-]+)\/remove-samples$/.exec(path)) && method === 'POST') {
    requireThat(await isAdmin(request, env), 'Sign in first.', 401);
    return hubOf(env).fetch(`https://hub/games/${match[1]}/remove-samples`, { method: 'POST' });
  }
  if ((match = /^\/api\/admin\/games\/([a-z0-9-]+)$/.exec(path)) && method === 'PATCH') {
    requireThat(await isAdmin(request, env), 'Sign in first.', 401);
    return hubOf(env).fetch(`https://hub/games/${match[1]}`, { method: 'PATCH', body: JSON.stringify(await readJson(request, 4096)) });
  }
  if (path === '/api/admin/submissions' && method === 'GET') {
    requireThat(await isAdmin(request, env), 'Sign in first.', 401);
    return hubOf(env).fetch(`https://hub/submissions${url.search}`);
  }
  if ((match = /^\/api\/admin\/submissions\/([a-f0-9-]+)\/(approve|reject|delete|save|update|unapprove)$/.exec(path)) && method === 'POST') {
    requireThat(await isAdmin(request, env), 'Sign in first.', 401);
    const body = request.headers.get('content-type')?.startsWith('application/json') ? await readJson(request, 64 * 1024) : {};
    return hubOf(env).fetch(`https://hub/submissions/${match[1]}/${match[2]}`, { method: 'POST', body: JSON.stringify(body) });
  }
  if ((match = /^\/api\/submit\/([a-z0-9-]+)$/.exec(path)) && method === 'POST') {
    const input = await readJson(request, 32 * 1024);
    return hubOf(env).fetch(`https://hub/submit/${match[1]}`, { method: 'POST', body: JSON.stringify({ input, ip }) });
  }
  if ((match = /^\/api\/submit\/([a-z0-9-]+)\/image$/.exec(path)) && method === 'POST') {
    // Pictures for submitted questions: anyone with the link, limited per hour.
    const check = await hubOf(env).fetch(`https://hub/submit-image-ok/${match[1]}`, { method: 'POST', body: JSON.stringify({ ip }) });
    if (!check.ok) return check;
    return json(201, await storeImage(env, await readJson(request, 12 * 1024 * 1024)));
  }
  if ((match = /^\/(?:uploads|play-image)\/([a-f0-9-]+\.(?:png|jpg|webp|gif))$/.exec(path)) && method === 'GET') {
    return hubOf(env).fetch(`https://hub/images/${match[1]}`);
  }
  if (path === '/api/telnyx' && method === 'POST') {
    const forward = new Request('https://room/api/telnyx', { method: 'POST', headers: request.headers, body: request.body });
    return roomOf(env, env.PHONE_GAME || 'rosenthal').fetch(forward);
  }

  if ((match = /^\/g\/([a-z0-9-]+)(\/.*)?$/.exec(path))) {
    const slug = match[1], rest = match[2] ?? '';
    if (!rest) return redirect(`/g/${slug}/`);
    const admin = await isAdmin(request, env);
    if (!rest.startsWith('/api/')) {
      if (!(await gameExists(env, slug))) return asset(request, env, 'games.html');
      if (rest === '/' || rest === '/board' || rest === '/board/') {
        if (!admin) return redirect(`/login?next=${encodeURIComponent(path)}`);
        return asset(request, env, 'index.html');
      }
      if (rest === '/join' || rest === '/join/') return asset(request, env, 'player.html');
      if (rest === '/submit' || rest === '/submit/') return asset(request, env, 'submit.html');
      throw new AppError('Page not found.', 404);
    }
    if (rest === '/api/upload' && method === 'POST') {
      requireThat(admin, 'Sign in as the host first.', 401);
      return json(201, await storeImage(env, await readJson(request, 12 * 1024 * 1024)));
    }
    const forwardUrl = new URL(`https://room${rest}`); forwardUrl.search = url.search;
    const headers = new Headers(request.headers);
    headers.set('x-kk-admin', admin ? '1' : '0');
    headers.set('x-kk-origin', origin);
    const init = { method, headers };
    if (!['GET', 'HEAD'].includes(method)) init.body = request.body;
    return roomOf(env, slug).fetch(new Request(forwardUrl, init));
  }
  return env.ASSETS.fetch(request);
}

export default {
  async fetch(request, env) {
    // Never trust these from outside; only this Worker sets them for a game.
    if (request.headers.has('x-kk-admin') || request.headers.has('x-kk-origin')) {
      const headers = new Headers(request.headers); headers.delete('x-kk-admin'); headers.delete('x-kk-origin');
      request = new Request(request, { headers });
    }
    try { return secureHeaders(await handle(request, env)); }
    catch (error) { return secureHeaders(errorResponse(error)); }
  }
};
