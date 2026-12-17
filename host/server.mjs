// Runs the online version (cloud/worker.mjs and its Durable Objects) on an
// ordinary server with Node, e.g. an Oracle Cloud VM behind a Cloudflare Tunnel.
//
//   node --env-file-if-exists=.env host/server.mjs
//
// Settings (environment variables, see deploy/oracle/kosherkahoot.env.example):
//   PORT (8787), HOST (127.0.0.1), DATA_DIR (./host-data)
//   ADMIN_PASSWORD, PHONE_GAME, SESSION_SECRET, MAINT_KEY,
//   TELNYX_*, PAYPAL_*, GOOGLE_TRANSLATE_API_KEY  (same names as the Worker's)
import { register } from 'node:module';
import http from 'node:http';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

register('./cf-loader.mjs', import.meta.url);
const { Namespace, assets } = await import('./runtime.mjs');
const { translationBinding } = await import('./translate.mjs');
const worker = await import('../cloud/worker.mjs');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '127.0.0.1';
const DATA_DIR = path.resolve(root, process.env.DATA_DIR || 'host-data');

export function makeEnv(dataDir = DATA_DIR) {
  const env = { ...process.env };
  env.PHONE_GAME ??= 'rosenthal';
  env.ASSETS = assets(path.join(root, 'public'));
  const ai = translationBinding(env);
  if (ai) env.AI = ai;
  env.ROOM = new Namespace(worker.GameRoom, { dataDir, env });
  env.HUB = new Namespace(worker.Hub, { dataDir, env });
  env.PHONE = new Namespace(worker.PhoneLine, { dataDir, env });
  env.STATS = new Namespace(worker.Stats, { dataDir, env });
  return env;
}

// The address people used. Behind Cloudflare Tunnel the Host header is the public
// name and X-Forwarded-Proto says https; we only listen on this machine, so only
// cloudflared (or someone on the machine) can set them.
function publicUrl(req) {
  const proto = String(req.headers['x-forwarded-proto'] ?? '').split(',')[0].trim() === 'https' ? 'https' : 'http';
  const host = /^[a-z0-9.-]+(:\d+)?$/i.test(req.headers.host ?? '') ? req.headers.host : `localhost:${PORT}`;
  return `${proto}://${host}${req.url}`;
}
function toRequest(req) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (name.startsWith(':')) continue;
    if (Array.isArray(value)) for (const v of value) headers.append(name, v); else if (value !== undefined) headers.set(name, value);
  }
  if (!headers.has('cf-connecting-ip')) headers.set('cf-connecting-ip', req.socket.remoteAddress ?? 'local');
  const hasBody = !['GET', 'HEAD'].includes(req.method);
  return new Request(publicUrl(req), { method: req.method, headers, body: hasBody ? Readable.toWeb(req) : undefined });
}
async function send(res, response) {
  const headers = {};
  for (const [name, value] of response.headers) if (name !== 'set-cookie') headers[name] = value;
  const cookies = response.headers.getSetCookie();
  if (cookies.length) headers['set-cookie'] = cookies;
  res.writeHead(response.status, headers);
  if (!response.body || res.req.method === 'HEAD') { res.end(); return; }
  for await (const chunk of response.body) if (!res.write(chunk)) await new Promise(r => res.once('drain', r));
  res.end();
}

export async function start({ port = PORT, host = HOST, dataDir = DATA_DIR } = {}) {
  const env = makeEnv(dataDir);
  const app = worker.default;
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });

  const server = http.createServer(async (req, res) => {
    try { await send(res, await app.fetch(toRequest(req), env)); }
    catch (error) {
      console.error(error?.stack || error);
      if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'The server could not complete this request.' }));
    }
  });
  server.on('upgrade', async (req, socket, head) => {
    socket.on('error', () => {});
    let response;
    try { response = await app.fetch(toRequest(req), env); } catch (error) { console.error(error?.stack || error); }
    const inner = response?.status === 101 ? response.webSocket?.server : null;
    if (!inner) {
      const status = response?.status ?? 500;
      socket.end(`HTTP/1.1 ${status} ${http.STATUS_CODES[status] ?? 'Error'}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
      return;
    }
    // Find which Durable Object accepted this socket, to deliver its messages.
    const findOwner = () => Promise.all([...env.ROOM.instances.values(), ...env.HUB.instances.values(), ...env.PHONE.instances.values()])
      .then(entries => entries.find(e => e.sockets.has(inner)));
    // The game already counts this socket. If the phone drops before the handshake
    // finishes, tell the game it left, or it would stay in the game forever.
    let attached = false;
    socket.once('close', () => {
      if (attached) return;
      attached = true;
      findOwner().then(entry => {
        inner.gone();
        if (entry) Promise.resolve(entry.object.webSocketClose?.(inner, 1006, '', false)).catch(() => {});
      }).catch(() => inner.gone());
    });
    wss.handleUpgrade(req, socket, head, real => {
      if (attached) { real.terminate(); return; }
      attached = true;
      findOwner().then(entry => {
        if (!entry) { inner.gone(); real.close(1011); return; }
        if (real.readyState >= 2) { // it closed while we were looking
          inner.gone();
          Promise.resolve(entry.object.webSocketClose?.(inner, 1006, '', false)).catch(() => {});
          return;
        }
        inner.attach(real);
        let alive = true;
        real.on('pong', () => { alive = true; });
        const ping = setInterval(() => { if (!alive) return real.terminate(); alive = false; try { real.ping(); } catch { /* closing */ } }, 30000);
        real.on('message', (data, binary) => {
          Promise.resolve(entry.object.webSocketMessage?.(inner, binary ? data : data.toString())).catch(error => console.error(error?.stack || error));
        });
        real.on('close', (code, reason) => {
          clearInterval(ping);
          inner.gone();
          Promise.resolve(entry.object.webSocketClose?.(inner, code, reason.toString(), true)).catch(() => {});
        });
        real.on('error', error => { Promise.resolve(entry.object.webSocketError?.(inner, error)).catch(() => {}); });
      });
    });
  });

  for (const ns of [env.HUB, env.ROOM, env.PHONE]) await ns.resumeAll();
  await new Promise(resolve => server.listen(port, host, resolve));
  return { server, env, url: `http://${host === '0.0.0.0' ? 'localhost' : host}:${server.address().port}` };
}

const WEAK_PASSWORDS = new Set(['1212', '1234', '0000', 'password', 'admin']);

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const password = String(process.env.ADMIN_PASSWORD || '');
  if (password.length < 10 || WEAK_PASSWORDS.has(password)) {
    console.error('ADMIN_PASSWORD is missing or too easy to guess. Set a password of at least 10 characters in the settings file (e.g. /etc/kosherkahoot.env) and start again.');
    process.exit(1);
  }
  const { url, env } = await start();
  console.log(`KavPop! is running at ${url}  (data: ${DATA_DIR})`);
  console.log(`Translation: ${env.AI ? env.AI.kind : 'not set up'} · Phone: ${env.TELNYX_API_KEY ? 'set up' : 'not set up'} · Payments: ${env.PAYPAL_CLIENT_ID ? (env.PAYPAL_ENV === 'live' ? 'PayPal live' : 'PayPal sandbox') : 'not set up'}`);
  const stop = () => { console.log('Stopping.'); process.exit(0); };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}
