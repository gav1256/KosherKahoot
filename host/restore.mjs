// Loads a whole-site backup (downloaded from /api/admin/backup on the old site)
// into this server's data folder. Run it once, with the server stopped:
//
//   node host/restore.mjs party-quiz-backup-2026-12-13.jsonl [--force]
//
// --force replaces games that already exist here.
import fs from 'node:fs';
import readline from 'node:readline';
import { register } from 'node:module';
register('./cf-loader.mjs', import.meta.url);
const { makeEnv } = await import('./server.mjs');
const { Storage } = await import('./runtime.mjs');

const [file, flag] = process.argv.slice(2);
if (!file) { console.error('Usage: node host/restore.mjs <backup.jsonl> [--force]'); process.exit(2); }
const fail = (message, code = 2) => { console.error(message); process.exit(code); };

// The backup is one JSON record per line (version 3; version 2 has no 'room-more'). Older version 1 files are one
// JSON object on a single line; both are read the same way below.
async function* lines() {
  const rl = readline.createInterface({ input: fs.createReadStream(file, 'utf8'), crlfDelay: Infinity });
  for await (const line of rl) if (line.trim()) yield JSON.parse(line);
}
async function* records() {
  let first = true;
  for await (const record of lines()) {
    if (first) {
      first = false;
      if (record?.format !== 'partyquiz-site-backup') fail('This is not a Party Quiz site backup.');
      if (record.version === 1) {
        for (const [key, value] of record.hub.kv) yield { type: 'kv', key, value };
        for (const [table, rows] of Object.entries(record.hub.tables ?? {})) for (const row of rows) yield { type: 'row', table, row };
        for (const [slug, kv] of Object.entries(record.rooms ?? {})) yield { type: 'room', slug, kv };
        yield { type: 'end', legacy: true };
        return;
      }
      if (![2, 3].includes(record.version)) fail('This backup was made by a newer version. Update this server first.');
      continue;
    }
    yield record;
  }
  if (first) fail('The backup file is empty.');
}

// First pass: check the file is whole before touching anything.
const games = new Set(), rooms = new Set(), counts = {};
let end = null;
for await (const r of records()) {
  if (end) fail('The backup file has data after its end. It may be damaged.');
  if (r.type === 'kv' && r.key === 'games') for (const g of r.value ?? []) games.add(g.slug);
  else if (r.type === 'row') counts[r.table] = (counts[r.table] ?? 0) + 1;
  else if (r.type === 'room') rooms.add(r.slug);
  else if (r.type === 'end') end = r;
}
if (!end) fail('The backup file is cut short (its last line is missing). Download it again.');
const missing = [...games].filter(slug => !rooms.has(slug));
if (missing.length) fail(`The backup is missing ${missing.length} game(s): ${missing.join(', ')}. Download it again.`);
if (!end.legacy) {
  for (const [table, n] of Object.entries(end.rows ?? {})) if ((counts[table] ?? 0) !== n) fail(`The backup is missing rows of ${table}. Download it again.`);
}

const env = makeEnv();
const hub = await env.HUB.instance('hub'); // makes the tables
const store = hub.ctx.storage;
const existing = store.kv.get('games') ?? [];
if (existing.length && flag !== '--force') fail(`This server already has ${existing.length} game(s). Run again with --force to replace them with the backup.`, 1);

const TABLES = ['submissions', 'users', 'orders', 'images', 'expenses', 'phone_usage'];
const pictures = new Set();
let restoredRooms = 0;
store.db.exec('BEGIN');
try {
  for (const table of TABLES) store.db.exec(`DELETE FROM ${table}`);
  store.db.exec('DELETE FROM _kv');
  for await (const r of records()) {
    if (r.type === 'kv') store.kv.put(r.key, r.value);
    else if (r.type === 'row') {
      if (!TABLES.includes(r.table)) continue;
      const columns = Object.keys(r.row);
      const values = columns.map(c => r.table === 'images' && c === 'data' ? Buffer.from(r.row[c], 'base64') : r.row[c]);
      store.db.prepare(`INSERT INTO ${r.table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`).run(...values);
      if (r.table === 'images') pictures.add(r.row.name);
    } else if (r.type === 'room') {
      const room = new Storage(env.ROOM.file(r.slug), { name: r.slug, className: 'GameRoom' });
      await room.deleteAll();
      room.meta('name', r.slug); room.meta('class', 'GameRoom');
      for (const [key, value] of r.kv) room.kv.put(key, value);
      room.close();
      restoredRooms++;
    } else if (r.type === 'room-more') {
      const room = new Storage(env.ROOM.file(r.slug));
      for (const [key, value] of r.kv) room.kv.put(key, value);
      room.close();
    }
  }
  store.db.exec('COMMIT');
} catch (error) { store.db.exec('ROLLBACK'); throw error; }

// Guest games still get cleaned up after a day.
if ((store.kv.get('games') ?? []).some(g => g.owner === 'guest')) store.meta('alarm', Date.now() + 3600000);

console.log(`Restored ${restoredRooms} game(s), ${counts.users ?? 0} account(s), ${counts.submissions ?? 0} sent question(s), ${counts.orders ?? 0} order(s), ${pictures.size} picture(s).`);
process.exit(0);
