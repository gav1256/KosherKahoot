// Nightly copy of every game and the site data (run by kosherkahoot-backup.timer).
//   node host/backup.mjs            -> <DATA_DIR>/../backups/<date>/..., keeps the last 14 days
// To restore: stop the service, copy a day's folders back into DATA_DIR, start it.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.resolve(root, process.env.DATA_DIR || 'host-data');
const BACKUP_DIR = path.resolve(root, process.env.BACKUP_DIR || path.join(DATA_DIR, '..', 'backups'));
const KEEP = Number(process.env.BACKUP_DAYS || 14);

const day = new Date().toISOString().slice(0, 10);
let copied = 0;
for (const group of fs.existsSync(DATA_DIR) ? fs.readdirSync(DATA_DIR) : []) {
  const dir = path.join(DATA_DIR, group);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.sqlite'))) {
    const target = path.join(BACKUP_DIR, day, group, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.rmSync(target, { force: true });
    const db = new DatabaseSync(path.join(dir, file));
    try { db.exec(`VACUUM INTO '${target.replaceAll("'", "''")}'`); copied++; } finally { db.close(); }
  }
}
const days = fs.existsSync(BACKUP_DIR) ? fs.readdirSync(BACKUP_DIR).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort() : [];
for (const old of days.slice(0, Math.max(0, days.length - KEEP))) fs.rmSync(path.join(BACKUP_DIR, old), { recursive: true, force: true });
console.log(`Backed up ${copied} file(s) to ${path.join(BACKUP_DIR, day)}`);
