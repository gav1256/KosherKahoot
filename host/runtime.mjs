// The small part of the Cloudflare Workers platform that cloud/*.mjs uses,
// rebuilt on plain Node so the same code runs on a VPS:
//   - Durable Objects: one instance per name, each with its own SQLite file
//     (ctx.storage.kv, ctx.storage.sql, alarms), and websockets (acceptWebSocket)
//   - the static files binding (env.ASSETS)
//   - Request/Response details that differ between Workers and Node
import { DatabaseSync } from 'node:sqlite';
import { serialize, deserialize } from 'node:v8';
import { createHash, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// ---------- Workers-only globals ----------
if (!crypto.subtle.timingSafeEqual) {
  crypto.subtle.timingSafeEqual = (a, b) => a.byteLength === b.byteLength && timingSafeEqual(Buffer.from(a.buffer ?? a, a.byteOffset ?? 0, a.byteLength), Buffer.from(b.buffer ?? b, b.byteOffset ?? 0, b.byteLength));
}

// Node wants `duplex: 'half'` whenever a request body is a stream; Workers do not.
const NativeRequest = globalThis.Request;
class HostRequest extends NativeRequest {
  constructor(input, init) {
    super(input, init && init.duplex === undefined ? { ...init, duplex: 'half' } : init);
  }
}
globalThis.Request = HostRequest;

// Workers answer a websocket upgrade with `new Response(null, { status: 101, webSocket })`.
// Node's Response refuses status 101, so keep it on the side.
const NativeResponse = globalThis.Response;
class HostResponse extends NativeResponse {
  constructor(body, init) {
    if (init?.status === 101) {
      super(null, { ...init, status: 200, webSocket: undefined });
      this.upgradeSocket = init.webSocket ?? null;
    } else super(body, init);
  }
  get status() { return this.upgradeSocket ? 101 : super.status; }
  get webSocket() { return this.upgradeSocket ?? null; }
}
globalThis.Response = HostResponse;

// The server end of a websocket inside a Durable Object. The real socket (from
// the `ws` package) is attached once the HTTP upgrade finishes.
export class HostSocket {
  constructor() { this.readyState = 0; this.queue = []; this.real = null; this.attachment = null; this.onGone = null; }
  send(data) {
    if (this.readyState > 1) throw new Error('WebSocket is closed.');
    if (this.real) this.real.send(data); else this.queue.push(data);
  }
  close(code = 1000, reason = '') {
    if (this.readyState > 1) return;
    this.readyState = 2;
    if (this.real) { try { this.real.close(code, reason); } catch { this.real.terminate(); } }
    else this.gone();
  }
  gone() { if (this.readyState !== 3) { this.readyState = 3; this.onGone?.(); } }
  serializeAttachment(value) { this.attachment = value === undefined ? null : structuredClone(value); }
  deserializeAttachment() { return this.attachment === null ? null : structuredClone(this.attachment); }
  accept() {}
  attach(real) {
    this.real = real;
    if (this.readyState === 2) { real.close(1000); return; }
    this.readyState = 1;
    for (const data of this.queue.splice(0)) real.send(data);
  }
}
globalThis.WebSocketPair = class WebSocketPair {
  constructor() { const server = new HostSocket(); this[0] = { server }; this[1] = server; }
};

// ---------- storage ----------
const safeName = name => /^[a-z0-9-]{1,64}$/.test(name) ? name : `h-${createHash('sha256').update(name).digest('hex').slice(0, 40)}`;

class SqlCursor {
  constructor(rows) { this.rows = rows; this.rowsRead = rows.length; this.rowsWritten = 0; }
  [Symbol.iterator]() { return this.rows[Symbol.iterator](); }
  toArray() { return this.rows; }
  one() {
    if (this.rows.length !== 1) throw new Error(`Expected exactly one row, got ${this.rows.length}.`);
    return this.rows[0];
  }
  raw() { return this.rows.map(r => Object.values(r))[Symbol.iterator](); }
  get columnNames() { return this.rows[0] ? Object.keys(this.rows[0]) : []; }
}

export class Storage {
  constructor(file, { name, className } = {}) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    this.file = file;
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;');
    this.statements = new Map();
    this.setup();
    if (name) this.meta('name', name);
    if (className) this.meta('class', className);
    this.alarmTimer = null;
    this.onAlarm = null;
    const self = this;
    this.kv = {
      get: key => { const row = self.prepare('SELECT value FROM _kv WHERE key = ?').get(key); return row ? deserialize(row.value) : undefined; },
      put: (key, value) => { self.prepare('INSERT OR REPLACE INTO _kv (key, value) VALUES (?, ?)').run(key, serialize(value)); },
      delete: key => self.prepare('DELETE FROM _kv WHERE key = ?').run(key).changes > 0,
      list: ({ prefix = '', start, end, limit, reverse } = {}) => {
        let rows = self.prepare(`SELECT key, value FROM _kv WHERE substr(key, 1, ?) = ? ORDER BY key ${reverse ? 'DESC' : 'ASC'}`).all(prefix.length, prefix);
        if (start !== undefined) rows = rows.filter(r => r.key >= start);
        if (end !== undefined) rows = rows.filter(r => r.key < end);
        if (limit !== undefined) rows = rows.slice(0, limit);
        return rows.map(r => [r.key, deserialize(r.value)])[Symbol.iterator]();
      }
    };
    this.sql = {
      exec: (query, ...bindings) => new SqlCursor(self.prepare(query).all(...bindings)),
      get databaseSize() { return fs.statSync(file).size; }
    };
  }
  setup() {
    this.db.exec('CREATE TABLE IF NOT EXISTS _kv (key TEXT PRIMARY KEY, value BLOB NOT NULL); CREATE TABLE IF NOT EXISTS _meta (key TEXT PRIMARY KEY, value TEXT)');
  }
  prepare(query) {
    let statement = this.statements.get(query);
    if (!statement) { statement = this.db.prepare(query); this.statements.set(query, statement); }
    return statement;
  }
  meta(key, value) {
    if (value === undefined) return this.prepare('SELECT value FROM _meta WHERE key = ?').get(key)?.value ?? null;
    if (value === null) this.prepare('DELETE FROM _meta WHERE key = ?').run(key);
    else this.prepare('INSERT OR REPLACE INTO _meta (key, value) VALUES (?, ?)').run(key, String(value));
  }

  // ----- alarms: one per object, kept in the file so they survive a restart -----
  async getAlarm() { const at = this.meta('alarm'); return at === null ? null : Number(at); }
  async setAlarm(time) {
    const at = Math.round(time instanceof Date ? time.getTime() : Number(time));
    this.meta('alarm', at);
    this.armAlarm(at);
  }
  async deleteAlarm() { this.meta('alarm', null); clearTimeout(this.alarmTimer); this.alarmTimer = null; }
  armAlarm(at) {
    clearTimeout(this.alarmTimer);
    const wait = Math.max(0, at - Date.now());
    // setTimeout can't wait longer than ~24 days: check again later.
    this.alarmTimer = setTimeout(() => wait > 2 ** 31 - 1000 ? this.armAlarm(at) : this.fireAlarm(at), Math.min(wait, 2 ** 31 - 1000));
    this.alarmTimer.unref?.();
  }
  async fireAlarm(at, tries = 0) {
    this.alarmTimer = null;
    if (Number(this.meta('alarm')) !== at) return;
    this.meta('alarm', null);
    try { await this.onAlarm?.(); }
    catch (error) {
      console.error('alarm failed:', error?.stack || error);
      // Like Cloudflare: retry a few times unless a new alarm was set meanwhile.
      if (tries < 5 && this.meta('alarm') === null) { this.meta('alarm', Date.now() + 2000 * 2 ** tries); setTimeout(() => this.fireAlarm(Number(this.meta('alarm')), tries + 1), 2000 * 2 ** tries).unref?.(); }
    }
  }
  resumeAlarm() { const at = this.meta('alarm'); if (at !== null) this.armAlarm(Number(at)); }

  async deleteAll() {
    await this.deleteAlarm();
    const tables = this.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all();
    this.statements.clear();
    for (const { name } of tables) this.db.exec(`DROP TABLE IF EXISTS "${name.replaceAll('"', '""')}"`);
    this.setup();
  }
  // A consistent copy of the file while it is in use (for backups).
  backupTo(target) { fs.mkdirSync(path.dirname(target), { recursive: true }); this.db.exec(`VACUUM INTO '${target.replaceAll("'", "''")}'`); }
  close() { clearTimeout(this.alarmTimer); this.db.close(); }
}

// ---------- Durable Object namespaces ----------
export class Namespace {
  constructor(Class, { dataDir, env }) {
    this.Class = Class; this.dir = path.join(dataDir, Class.name); this.env = env; this.instances = new Map();
  }
  idFromName(name) { return { name: String(name), toString() { return this.name; } }; }
  get(id) {
    const ns = this;
    return { id, fetch: (input, init) => ns.instance(id.name).then(o => o.handle(new Request(input, init))) };
  }
  file(name) { return path.join(this.dir, `${safeName(name)}.sqlite`); }
  async instance(name) {
    let entry = this.instances.get(name);
    if (!entry) {
      entry = this.create(name);
      this.instances.set(name, entry);
      entry.catch(() => this.instances.delete(name));
    }
    return entry;
  }
  async create(name) {
    const storage = new Storage(this.file(name), { name, className: this.Class.name });
    const sockets = new Set();
    const ctx = {
      id: this.idFromName(name),
      storage,
      acceptWebSocket(ws) { sockets.add(ws); ws.onGone = () => sockets.delete(ws); },
      getWebSockets() { return [...sockets].filter(ws => ws.readyState <= 1); },
      waitUntil(promise) { Promise.resolve(promise).catch(error => console.error(error)); },
      blockConcurrencyWhile: fn => fn()
    };
    const object = new this.Class(ctx, this.env);
    storage.onAlarm = () => object.alarm?.();
    storage.resumeAlarm();
    return {
      object, ctx, sockets,
      handle: request => object.fetch(request)
    };
  }
  // After a restart, wake every object that still has an alarm waiting (game timers, guest clean-up).
  async resumeAll() {
    if (!fs.existsSync(this.dir)) return;
    for (const file of fs.readdirSync(this.dir).filter(f => f.endsWith('.sqlite'))) {
      const db = new DatabaseSync(path.join(this.dir, file), { readOnly: true });
      let name = null, alarm = null;
      try {
        name = db.prepare("SELECT value FROM _meta WHERE key = 'name'").get()?.value ?? null;
        alarm = db.prepare("SELECT value FROM _meta WHERE key = 'alarm'").get()?.value ?? null;
      } catch { /* not ours */ } finally { db.close(); }
      if (name !== null && alarm !== null) await this.instance(name);
    }
  }
  async names() {
    if (!fs.existsSync(this.dir)) return [];
    const names = [];
    for (const file of fs.readdirSync(this.dir).filter(f => f.endsWith('.sqlite'))) {
      const db = new DatabaseSync(path.join(this.dir, file), { readOnly: true });
      try { const n = db.prepare("SELECT value FROM _meta WHERE key = 'name'").get()?.value; if (n) names.push(n); } catch { /* skip */ } finally { db.close(); }
    }
    return names;
  }
}

// ---------- static files (env.ASSETS) ----------
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8'
};
export function assets(root) {
  root = path.resolve(root);
  return {
    async fetch(input, init) {
      const request = input instanceof NativeRequest && !init ? input : new Request(input, init);
      let pathname;
      try { pathname = decodeURIComponent(new URL(request.url).pathname); } catch { return new Response(null, { status: 404 }); }
      if (pathname.endsWith('/')) pathname += 'index.html';
      const file = path.resolve(root, `.${pathname}`);
      if (!file.startsWith(root + path.sep) || pathname.includes('\0')) return new Response(null, { status: 404 });
      let stat;
      try { stat = fs.statSync(file); } catch { return new Response(null, { status: 404 }); }
      if (!stat.isFile()) return new Response(null, { status: 404 });
      const etag = `"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
      const headers = { 'Content-Type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream', ETag: etag, 'Cache-Control': 'public, max-age=0, must-revalidate' };
      if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
      if (request.method === 'HEAD') return new Response(null, { headers: { ...headers, 'Content-Length': String(stat.size) } });
      return new Response(fs.readFileSync(file), { headers });
    }
  };
}
