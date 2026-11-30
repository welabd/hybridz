'use strict';
/*
 * Backup of everything the app stores:  npm run backup
 * - a consistent copy of the database (safe while the app is running),
 * - the uploaded photos, copied only when new or changed.
 * Keeps the last BACKUP_KEEP database copies (default 14). Folder: BACKUP_DIR (default ./backups).
 * Run it every day with cron (Linux) or the Task Scheduler (Windows): see GO-LIVE.md.
 */
const fs = require('fs');
const path = require('path');
const config = require('./config');
const Database = require('better-sqlite3');

const dir = path.resolve(config.root, process.env.BACKUP_DIR || 'backups');
const keep = +(process.env.BACKUP_KEEP || 14);

function copyNew(from, to) {
  if (!fs.existsSync(from)) return 0;
  fs.mkdirSync(to, { recursive: true });
  let n = 0;
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) { n += copyNew(a, b); continue; }
    const sa = fs.statSync(a);
    if (fs.existsSync(b) && fs.statSync(b).size === sa.size) continue;
    fs.copyFileSync(a, b); n++;
  }
  return n;
}

(async () => {
  if (!fs.existsSync(config.dbFile)) { console.error('No database found at ' + config.dbFile); process.exit(1); }
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const target = path.join(dir, `hybridz-${stamp}.db`);
  const db = new Database(config.dbFile, { readonly: true, fileMustExist: true });
  await db.backup(target);
  db.close();
  const photos = copyNew(config.uploadDir, path.join(dir, 'uploads'));
  const old = fs.readdirSync(dir).filter((f) => /^hybridz-.*\.db$/.test(f)).sort().reverse().slice(keep);
  old.forEach((f) => fs.rmSync(path.join(dir, f), { force: true }));
  console.log(`Backup done: ${target}`);
  console.log(`Photos copied: ${photos} new or changed, in ${path.join(dir, 'uploads')}`);
  if (old.length) console.log(`Removed ${old.length} old database copies (keeping ${keep}).`);
})().catch((e) => { console.error('Backup failed:', e.message); process.exit(1); });
