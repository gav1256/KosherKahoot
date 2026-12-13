// Loads a whole-site backup (downloaded from /api/admin/backup on the old site)
// into this server's data folder. Run it once, with the server stopped:
//
//   node host/restore.mjs party-quiz-backup-2026-12-13.json [--force]
//
// --force replaces games that already exist here.
import fs from 'node:fs';
import { register } from 'node:module';
register('./cf-loader.mjs', import.meta.url);
const { makeEnv } = await import('./server.mjs');
const { Storage } = await import('./runtime.mjs');

const [file, flag] = process.argv.slice(2);
if (!file) { console.error('Usage: node host/restore.mjs <backup.json> [--force]'); process.exit(2); }
const backup = JSON.parse(fs.readFileSync(file, 'utf8'));
if (backup?.format !== 'partyquiz-site-backup' || backup.version !== 1) { console.error('This is not a Party Quiz site backup.'); process.exit(2); }

const env = makeEnv();
const hub = await env.HUB.instance('hub'); // makes the tables
const store = hub.ctx.storage;
const existing = store.kv.get('games') ?? [];
if (existing.length && flag !== '--force') {
  console.error(`This server already has ${existing.length} game(s). Run again with --force to replace them with the backup.`);
  process.exit(1);
}

store.db.exec('BEGIN');
try {
  for (const table of ['submissions', 'users', 'orders', 'images']) {
    store.db.exec(`DELETE FROM ${table}`);
    for (const row of backup.hub.tables[table] ?? []) {
      const columns = Object.keys(row);
      const values = columns.map(c => table === 'images' && c === 'data' ? Buffer.from(row[c], 'base64') : row[c]);
      store.db.prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`).run(...values);
    }
  }
  store.db.exec('DELETE FROM _kv');
  for (const [key, value] of backup.hub.kv) store.kv.put(key, value);
  store.db.exec('COMMIT');
} catch (error) { store.db.exec('ROLLBACK'); throw error; }

let rooms = 0;
for (const [slug, entries] of Object.entries(backup.rooms ?? {})) {
  const room = new Storage(env.ROOM.file(slug), { name: slug, className: 'GameRoom' });
  await room.deleteAll();
  room.meta('name', slug); room.meta('class', 'GameRoom');
  for (const [key, value] of entries) room.kv.put(key, value);
  room.close();
  rooms++;
}
// Guest games still get cleaned up after a day.
if ((store.kv.get('games') ?? []).some(g => g.owner === 'guest')) store.meta('alarm', Date.now() + 3600000);

const count = name => backup.hub.tables[name]?.length ?? 0;
console.log(`Restored ${rooms} game(s), ${count('users')} account(s), ${count('submissions')} sent question(s), ${count('orders')} order(s), ${new Set((backup.hub.tables.images ?? []).map(i => i.name)).size} picture(s).`);
process.exit(0);
