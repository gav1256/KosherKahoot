import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Store, AppError, requireThat } from './lib/store.mjs';
import { Game } from './lib/game.mjs';
import { Telnyx } from './lib/telnyx.mjs';
import { acquireDataLock } from './lib/ownership.mjs';
import { Event } from './lib/event.mjs';
import { WebPlayers, bearerToken } from './lib/web.mjs';
import { qrSvg } from './scripts/qr.mjs';
import { startTunnel } from './scripts/tunnel.mjs';
import { createTranslator } from './lib/translation.mjs';
import { createPaidAccess } from './lib/paid-access.mjs';
import { exportQuiz, importQuiz, quizFilename } from './lib/quiz-file.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml' };
export function isLocalRequest(req) {
  const address = req.socket.remoteAddress;
  if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address)) return false;
  if (Object.keys(req.headers).some(h => h === 'forwarded' || h.startsWith('x-forwarded-') || h === 'x-real-ip')) return false;
  return typeof req.headers.host === 'string' && /^(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/.test(req.headers.host);
}
function publicOrigin(req, web) {
  if (isLocalRequest(req)) return `http://${req.headers.host}`;
  const configured = web.share().url;
  const publicUrl = configured ? new URL(configured) : null;
  requireThat(publicUrl && typeof req.headers.host === 'string' && req.headers.host.toLowerCase() === publicUrl.host, 'This public join address is not configured.', 403);
  return publicUrl.origin;
}
function publicMutation(req, origin) {
  requireThat(req.headers.origin === origin, 'Origin is not allowed.', 403);
  requireThat(!req.headers['sec-fetch-site'] || ['same-origin', 'none'].includes(req.headers['sec-fetch-site']), 'Cross-site requests are not allowed.', 403);
}
function json(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers }); res.end(JSON.stringify(body));
}
async function body(req, limit) {
  if (Number(req.headers['content-length']) > limit) { req.resume(); throw new AppError('Request is too large.', 413); }
  const chunks = []; let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new AppError('Request is too large.', 413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
async function readJson(req, limit = 1024 * 1024) {
  requireThat(req.headers['content-type']?.split(';')[0].trim() === 'application/json', 'Use application/json.', 415);
  const raw = await body(req, limit);
  let value;
  try { value = JSON.parse(raw.toString('utf8')); } catch { throw new AppError('Invalid JSON.'); }
  requireThat(value && typeof value === 'object' && !Array.isArray(value), 'A JSON object is required.'); return value;
}
function serveFile(res, base, filename) {
  let resolved;
  try { resolved = fs.realpathSync(path.join(base, filename)); } catch { throw new AppError('File not found.', 404); }
  const canonicalBase = fs.realpathSync(base);
  requireThat(resolved.startsWith(`${canonicalBase}${path.sep}`) && fs.statSync(resolved).isFile(), 'File not found.', 404);
  const bytes = fs.readFileSync(resolved);
  res.writeHead(200, { 'Content-Type': mime[path.extname(resolved)] ?? 'application/octet-stream', 'Content-Length': bytes.length }); res.end(bytes);
}
function upload(store, input) {
  requireThat(['idle', 'finished'].includes(store.data.game.phase), 'Finish the current game before adding images.', 409);
  const extensions = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
  const ext = Object.hasOwn(extensions, input.type) ? extensions[input.type] : null;
  requireThat(ext && typeof input.data === 'string' && input.data.length > 0 && input.data.length <= Math.ceil(8 * 1024 * 1024 / 3) * 4 && input.data.length % 4 === 0 && /^[A-Za-z0-9+/]*={0,2}$/.test(input.data), 'Choose a PNG, JPEG, WebP or GIF image up to 8 MB.');
  const bytes = Buffer.from(input.data, 'base64');
  requireThat(bytes.length > 0 && bytes.length <= 8 * 1024 * 1024, 'Image is too large.', 413);
  const matches = ext === 'png' ? bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) : ext === 'jpg' ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 : ext === 'webp' ? bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP' : /^GIF8[79]a$/.test(bytes.toString('ascii', 0, 6));
  requireThat(matches, 'Image contents do not match the selected type.');
  const filename = `${randomUUID()}.${ext}`, target = path.join(store.directory, 'uploads', filename);
  let fd;
  try { fd = fs.openSync(target, 'wx', 0o600); fs.writeFileSync(fd, bytes); fs.fsyncSync(fd); }
  catch { try { fs.unlinkSync(target); } catch {} throw new AppError('Could not save the image.', 500); }
  finally { if (fd !== undefined) fs.closeSync(fd); }
  return { url: `/uploads/${filename}` };
}
const defaultDataDir = path.join(root, 'data');
export function createApp({ dataDir = defaultDataDir, quizDir = dataDir === defaultDataDir ? path.join(root, 'Quiz Questions') : undefined, publicDir = path.join(root, 'public'), env = process.env, now = Date.now, fetchImpl = globalThis.fetch, timer = true, commandTimeoutMs } = {}) {
  const releaseLock = acquireDataLock(dataDir);
  let store, game, web;
  try { store = new Store(dataDir, quizDir); game = new Game(store, { now }); web = new WebPlayers(store, game, { now, defaultOrigin: env.PUBLIC_GUEST_ORIGIN }); }
  catch (error) { releaseLock(); throw error; }
  const demoEnabled = env.DEMO_MODE !== 'false';
  const phoneNumber = env.TELNYX_PHONE_NUMBER ?? '';
  const translate = createTranslator({ credentialsPath: env.GOOGLE_TRANSLATION_CREDENTIALS || path.join(root, '.tools', 'google-translation.json'), fetchImpl, now });
  const paidPasswordRequired = env.PAID_FEATURES_LOCK_REQUIRED === 'true';
  const paid = createPaidAccess(env.PAID_FEATURES_PASSWORD_HASH, now, paidPasswordRequired);
  let fatal = null;
  const event = new Event(store, { env, fetchImpl, now, timeoutMs: commandTimeoutMs, onDisable: id => { telnyx.endManagedCalls(id); background(); } });
  const telnyx = new Telnyx(store, game, { apiKey: env.TELNYX_API_KEY ?? '', publicKey: env.TELNYX_PUBLIC_KEY ?? '', phoneNumber, fetchImpl, now, timeoutMs: commandTimeoutMs, event });
  void event.ready.catch(() => { fatal = 'Event routing state could not be saved. Check the data folder and phone number assignment.'; });
  const advance = () => { event.tick(); game.tick(); telnyx.announce(); };
  const background = () => { void telnyx.drain().catch(() => { fatal = 'Phone command state could not be saved. Restart after checking disk space.'; }); };
  const server = http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    try {
      requireThat(req.url?.startsWith('/') && !req.url.startsWith('//'), 'Invalid request URL.');
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname === '/api/telnyx' && req.method === 'POST') {
        requireThat(!fatal, fatal, 503);
        const raw = await body(req, 256 * 1024);
        const result = telnyx.receive(raw, req.headers);
        advance(); json(res, 200, result); background(); return;
      }
      const playerFiles = ['/join', '/join/', '/player.js', '/player.css', '/characters.js', '/characters.css'];
      const publicRoute = [...playerFiles, '/api/web/join', '/api/web/state', '/api/web/answer', '/api/web/animal'].includes(url.pathname) || url.pathname.startsWith('/play-image/');
      if (publicRoute) {
        requireThat(!fatal, fatal, 503);
        const origin = publicOrigin(req, web);
        requireThat(!url.searchParams.has('token') && !url.searchParams.has('resumeToken'), 'Player tokens belong only in the authorization header.', 400);
        web.limit('public', 60000);
        if (req.method === 'POST') publicMutation(req, origin);
        advance();
        if (req.method === 'GET' && playerFiles.includes(url.pathname)) {
          serveFile(res, publicDir, url.pathname.startsWith('/join') ? 'player.html' : url.pathname.slice(1));
        } else if (req.method === 'POST' && url.pathname === '/api/web/join') {
          json(res, 201, web.join(await readJson(req, 4096)));
        } else if (req.method === 'GET' && url.pathname === '/api/web/state') {
          json(res, 200, web.state(bearerToken(req.headers.authorization)));
        } else if (req.method === 'POST' && url.pathname === '/api/web/answer') {
          const token = bearerToken(req.headers.authorization), input = await readJson(req, 4096);
          web.answer(token, input); json(res, 200, { ok: true });
        } else if (req.method === 'POST' && url.pathname === '/api/web/animal') {
          const token = bearerToken(req.headers.authorization), input = await readJson(req, 4096);
          web.animal(token, input); json(res, 200, { ok: true });
        } else if (req.method === 'GET' && url.pathname.startsWith('/play-image/')) {
          const filename = web.currentImage(url.pathname.slice('/play-image/'.length), url.searchParams.get('game'), url.searchParams.get('q'));
          serveFile(res, store.uploadDirectory(filename), filename);
        } else throw new AppError('Route not found.', 404);
        background(); return;
      }
      requireThat(isLocalRequest(req), 'This page is available only on the host computer.', 403);
      requireThat(!fatal, fatal, 503);
      if (!['GET', 'HEAD'].includes(req.method)) {
        requireThat(!req.headers['sec-fetch-site'] || ['same-origin', 'none'].includes(req.headers['sec-fetch-site']), 'Cross-site requests are not allowed.', 403);
        requireThat(!req.headers.origin || req.headers.origin === `http://${req.headers.host}`, 'Origin is not allowed.', 403);
      }
      advance();
      if (req.method === 'GET' && url.pathname === '/api/state') {
        const state = { ...game.state({ phoneNumber }, telnyx.status(demoEnabled)), share: web.share(), paid: paid.status(req) };
        if (url.searchParams.get('view') === 'host') for (const player of state.game.players) {
          const hostName = telnyx.hostName(player.id); if (hostName !== undefined) player.hostName = hostName;
        }
        json(res, 200, state);
      }
      else if (req.method === 'GET' && url.pathname === '/api/export') json(res, 200, store.data, { 'Content-Disposition': 'attachment; filename="partyline-backup.json"' });
      else if (req.method === 'PUT' && url.pathname === '/api/quiz') json(res, 200, { quiz: game.saveQuiz(await readJson(req)) });
      else if (req.method === 'GET' && url.pathname === '/api/quiz/file') {
        const lines = await exportQuiz(store);
        res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Content-Disposition': `attachment; filename="${quizFilename}"` });
        await pipeline(Readable.from(lines), res);
      }
      else if (req.method === 'POST' && url.pathname === '/api/quiz/file') {
        requireThat(['idle', 'finished'].includes(store.data.game.phase), 'Finish the current game before editing the quiz.', 409);
        requireThat(req.headers['content-type'] === 'application/x-ndjson', 'Choose a Rosenthal Channukah quiz file.');
        json(res, 200, { quiz: await importQuiz(req, store, game, upload) });
      }
      else if (req.method === 'POST' && url.pathname === '/api/quiz/translate') {
        paid.require(req);
        requireThat(['idle', 'finished'].includes(store.data.game.phase), 'Finish the current game before editing the quiz.', 409);
        json(res, 200, { suggestions: await translate(await readJson(req, 24 * 1024)) });
      }
      else if (req.method === 'POST' && url.pathname === '/api/paid-access') {
        const input = await readJson(req, 2048);
        requireThat(['unlock', 'lock'].includes(input.action), 'Unknown paid access action.');
        const cookie = input.action === 'lock' ? paid.lock() : paid.unlock(input.password);
        res.setHeader('Set-Cookie', cookie);
        json(res, 200, { configured: Boolean(env.PAID_FEATURES_PASSWORD_HASH), unlocked: input.action === 'unlock' || (!paidPasswordRequired && !env.PAID_FEATURES_PASSWORD_HASH) });
      }
      else if (req.method === 'POST' && url.pathname === '/api/upload') json(res, 201, upload(store, await readJson(req, 12 * 1024 * 1024)));
      else if (req.method === 'POST' && url.pathname === '/api/share') json(res, 200, { share: web.setShare((await readJson(req, 4096)).publicUrl) });
      else if (req.method === 'POST' && url.pathname === '/api/settings') { const input = await readJson(req, 4096); json(res, 200, { settings: input.auto ? game.configureAuto(input.auto) : game.configureAnimalSeconds(input.animalChoiceSeconds) }); }
      else if (req.method === 'GET' && url.pathname === '/api/share/qr') {
        const share = web.share(); requireThat(share.configured, 'Set the public join URL before creating a QR code.', 409);
        res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' }); res.end(qrSvg(share.url));
      }
      else if (req.method === 'POST' && url.pathname === '/api/event') {
        const input = await readJson(req);
        requireThat(['activate', 'restore'].includes(input.action), 'Unknown event action.');
        if (input.action === 'activate') paid.require(req);
        const status = input.action === 'activate' ? event.activate(input) : event.restore();
        json(res, 202, { event: status });
      }
      else if (req.method === 'POST' && url.pathname === '/api/game') { const input = await readJson(req); game.action(input.action, input.joinCode); advance(); json(res, 200, { ok: true }); }
      else if (req.method === 'POST' && url.pathname === '/api/player') { const input = await readJson(req); game.rename(input.id, input.name); json(res, 200, { ok: true }); }
      else if (req.method === 'POST' && ['/api/demo/join', '/api/demo/answer', '/api/demo/disconnect', '/api/demo/animal'].includes(url.pathname)) {
        requireThat(demoEnabled, 'Demo players are disabled.', 403);
        const input = await readJson(req);
        if (url.pathname.endsWith('/join')) json(res, 201, { playerId: game.demoJoin(input.name) });
        else if (url.pathname.endsWith('/animal')) {
          requireThat(store.data.game.players.some(p => p.id === input.playerId && p.identity.startsWith('demo:')), 'Demo player not found.', 404);
          game.chooseAnimal(input.playerId, input.avatar, input.gameId); json(res, 200, { ok: true });
        } else if (url.pathname.endsWith('/answer')) {
          requireThat(store.data.game.players.some(p => p.id === input.playerId && p.identity.startsWith('demo:')), 'Demo player not found.', 404);
          game.answer(input.playerId, input.answer); json(res, 200, { ok: true });
        } else { game.disconnect(input.playerId); json(res, 200, { ok: true }); }
      } else if (req.method === 'GET' && url.pathname.startsWith('/uploads/')) {
        const filename = url.pathname.slice('/uploads/'.length);
        requireThat(/^[a-f0-9-]+\.(png|jpg|webp|gif)$/.test(filename), 'File not found.', 404);
        serveFile(res, store.uploadDirectory(filename), filename);
      } else if (req.method === 'GET' && !url.pathname.startsWith('/api/')) {
        const filename = ['/', '/board', '/board/'].includes(url.pathname) ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
        requireThat(filename && !filename.includes('..') && !filename.includes('\\') && !filename.includes('\0'), 'File not found.', 404);
        serveFile(res, publicDir, filename);
      } else throw new AppError('Route not found.', 404);
      background();
    } catch (error) {
      if (!res.headersSent) json(res, error instanceof AppError ? error.status : 500, { error: error instanceof AppError ? error.message : 'The server could not complete this request.' });
      else res.end();
    }
  });
  server.requestTimeout = 15000; server.headersTimeout = 10000;
  const interval = timer ? setInterval(() => { try { advance(); background(); } catch { fatal = 'Game data could not be saved. Check disk space and restart.'; } }, 100) : null;
  interval?.unref();
  let closing;
  const close = () => closing ??= (async () => {
    if (interval) clearInterval(interval);
    try { await event.close(); }
    finally {
      try {
        let timeout;
        try { await Promise.race([telnyx.drain(), new Promise(resolve => { timeout = setTimeout(resolve, 5000); })]); }
        finally { clearTimeout(timeout); await telnyx.close(); }
      } finally {
        try { if (server.listening) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
        finally { releaseLock(); }
      }
    }
  })();
  server.on('error', () => { void close().catch(() => {}); });
  return { server, store, game, telnyx, event, web, ready: event.ready, close };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const port = Number(process.env.PORT ?? 3000);
    requireThat(Number.isInteger(port) && port >= 1 && port <= 65535, 'PORT must be 1–65535.');
    const app = createApp();
    let tunnel;
    let closing = false;
    app.server.on('error', () => { console.error('PartyLine could not listen. Check whether PORT is already in use.'); process.exitCode = 1; });
    app.server.listen(port, '127.0.0.1', () => {
      const url = `http://127.0.0.1:${port}`;
      console.log(`Rosenthal Channukah is ready at ${url}`);
      if (process.argv.includes('--start-tunnel')) {
        void startTunnel({phoneOnly:true, requireNamed:true}).then(connection => {
          tunnel = connection;
          if (closing) tunnel?.close();
          else void tunnel?.done.then(code => { if (code && !closing) console.error('The public guest tunnel stopped. Local quiz editing is still available.'); });
        }).catch(() => console.error('Could not start the public guest tunnel. Check the tunnel port and settings.'));
      }
      if (process.platform === 'win32' && process.argv.includes('--open-browser')) {
        const browser = spawn('cmd.exe', ['/d', '/c', 'start', '""', url], { stdio: 'ignore', windowsHide: true });
        browser.on('error', () => console.log(`Open ${url} in your browser.`));
        browser.unref();
      }
    });
    const shutdown = () => {
      if (closing) return;
      closing = true;
      void app.close().then(() => { process.exitCode = 0; }).catch(() => {
        console.error('Phone routing needs attention. Verify the original number assignment in Telnyx.');
        process.exitCode = 1;
      }).finally(() => tunnel?.close());
    };
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, shutdown);
  } catch (error) { console.error(error instanceof AppError ? error.message : 'PartyLine could not start. Check the data folder.'); process.exitCode = 1; }
}
