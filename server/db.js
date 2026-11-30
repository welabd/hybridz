'use strict';
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const config = require('./config');

fs.mkdirSync(path.dirname(config.dbFile), { recursive: true });
const db = new Database(config.dbFile);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role TEXT NOT NULL CHECK (role IN ('client','admin')),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  phone TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  avatar TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS competitions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Upcoming',
  date TEXT NOT NULL DEFAULT '',
  time TEXT NOT NULL DEFAULT '08:00',
  place TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL DEFAULT 0,
  photo INTEGER NOT NULL DEFAULT 0,
  cap INTEGER NOT NULL DEFAULT 0,
  cats TEXT NOT NULL DEFAULT '',
  descr TEXT NOT NULL DEFAULT '',
  img TEXT NOT NULL DEFAULT '',
  cls TEXT NOT NULL DEFAULT 'p3',
  visible INTEGER NOT NULL DEFAULT 1,
  published INTEGER NOT NULL DEFAULT 0,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS registrations (
  id TEXT PRIMARY KEY,
  num INTEGER NOT NULL UNIQUE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  comp TEXT NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  cat TEXT NOT NULL DEFAULT '',
  photo INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Pending',
  at INTEGER NOT NULL,
  paid_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS services (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, descr TEXT NOT NULL DEFAULT '', img TEXT NOT NULL DEFAULT '',
  visible INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS packages (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, descr TEXT NOT NULL DEFAULT '', price INTEGER NOT NULL DEFAULT 0,
  sess INTEGER NOT NULL DEFAULT 0, dur TEXT NOT NULL DEFAULT '', mode TEXT NOT NULL DEFAULT 'Pay in person',
  inc TEXT NOT NULL DEFAULT '', img TEXT NOT NULL DEFAULT '', visible INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS testimonials (
  id TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', text TEXT NOT NULL DEFAULT '', stars INTEGER NOT NULL DEFAULT 5,
  img TEXT NOT NULL DEFAULT '', visible INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS faqs (
  id TEXT PRIMARY KEY, q TEXT NOT NULL DEFAULT '', a TEXT NOT NULL DEFAULT '',
  visible INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS requests (
  id TEXT PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '',
  svc TEXT NOT NULL DEFAULT '', date TEXT NOT NULL DEFAULT '', time TEXT NOT NULL DEFAULT '',
  msg TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'New Request', pay TEXT NOT NULL DEFAULT 'Pending',
  notes TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender TEXT NOT NULL CHECK (sender IN ('a','c')),
  text TEXT NOT NULL DEFAULT '',
  img TEXT NOT NULL DEFAULT '',
  at INTEGER NOT NULL,
  seen INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS messages_client ON messages(client_id, at);

CREATE TABLE IF NOT EXISTS files (
  name TEXT PRIMARY KEY,
  user_id INTEGER,
  kind TEXT NOT NULL,
  mime TEXT NOT NULL,
  at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS client_photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  comp TEXT NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  file TEXT NOT NULL,
  at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS activities (
  id TEXT PRIMARY KEY,
  comp TEXT NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  name TEXT NOT NULL, target TEXT NOT NULL DEFAULT '-', type TEXT NOT NULL DEFAULT 'run',
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS results (
  comp TEXT NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  times TEXT NOT NULL DEFAULT '{}',
  pen REAL NOT NULL DEFAULT 0,
  pen_reason TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (comp, user_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  icon TEXT NOT NULL DEFAULT 'bl', title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '',
  at INTEGER NOT NULL, read INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS notifications_user ON notifications(user_id, at);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL, who TEXT NOT NULL, action TEXT NOT NULL,
  entity TEXT NOT NULL, entity_id TEXT NOT NULL DEFAULT '', label TEXT NOT NULL DEFAULT ''
);

/* One-time email codes: account verification and password reset. Only a hash of the code is stored. */
CREATE TABLE IF NOT EXISTS codes (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('verify','reset')),
  hash TEXT NOT NULL,
  expires INTEGER NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  sent_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, purpose)
);
`);

/* ---------- migrations for databases created by an earlier version ---------- */
const cols = (t) => db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name);
const addCol = (t, c, def) => { if (!cols(t).includes(c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`); };
addCol('users', 'verified', 'INTEGER NOT NULL DEFAULT 1'); // accounts that existed before email verification stay usable
addCol('notifications', 'kind', "TEXT NOT NULL DEFAULT ''");
addCol('notifications', 'n', 'INTEGER NOT NULL DEFAULT 1');
addCol('registrations', 'partner', "TEXT NOT NULL DEFAULT ''"); // partner's name for doubles categories

/* ---------- helpers ---------- */
const getSetting = (key, dflt) => {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  if (!row) return dflt;
  try { return JSON.parse(row.value); } catch { return dflt; }
};
const setSetting = (key, value) =>
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, JSON.stringify(value));

const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const log = (who, action, entity, entityId, label) =>
  db.prepare('INSERT INTO audit_log (at, who, action, entity, entity_id, label) VALUES (?,?,?,?,?,?)')
    .run(Date.now(), who, action, entity, String(entityId || ''), String(label || '').slice(0, 200));

const notify = (userId, icon, title, body) => {
  if (!userId) return;
  db.prepare('INSERT INTO notifications (user_id, icon, title, body, at) VALUES (?,?,?,?,?)')
    .run(userId, icon, title, body || '', Date.now());
};

/* One notification per burst: while the previous one of the same kind is unread, update it instead of adding another. */
const notifyMerge = (userId, icon, kind, add, titleFor, body, windowMs = 12 * 3600e3) => {
  if (!userId) return;
  const now = Date.now();
  const ex = db.prepare('SELECT id, n FROM notifications WHERE user_id = ? AND kind = ? AND read = 0 AND at > ? ORDER BY at DESC LIMIT 1').get(userId, kind, now - windowMs);
  if (ex) db.prepare('UPDATE notifications SET n = ?, icon = ?, title = ?, body = ?, at = ? WHERE id = ?').run(ex.n + add, icon, titleFor(ex.n + add), body || '', now, ex.id);
  else db.prepare('INSERT INTO notifications (user_id, icon, title, body, at, kind, n) VALUES (?,?,?,?,?,?,?)').run(userId, icon, titleFor(add), body || '', now, kind, add);
};

/* Attach reservations and coaching requests made with this email before the account was verified. */
const linkByEmail = (userId, email) => {
  db.prepare('UPDATE registrations SET user_id = ? WHERE user_id IS NULL AND lower(email) = lower(?)').run(userId, email);
  db.prepare('UPDATE requests SET user_id = ? WHERE user_id IS NULL AND lower(email) = lower(?)').run(userId, email);
};

const nextRegNum = () => (db.prepare('SELECT MAX(num) AS n FROM registrations').get().n || 1000) + 1;

const CHAT_OK = ['Pending Confirmation', 'Confirmed', 'Completed'];
const chatEligible = (userId) =>
  !!db.prepare(`SELECT 1 FROM requests WHERE user_id = ? AND status IN (${CHAT_OK.map(() => '?').join(',')}) LIMIT 1`)
    .get(userId, ...CHAT_OK);

const parseTimes = (s) => { try { return JSON.parse(s) || {}; } catch { return {}; } };

/* Leaderboard of a competition: only athletes with a time for every activity. Each entry carries its category;
   pass a category to rank only within it (men, women, doubles... are ranked separately). */
const leaderboard = (compId, cat) => {
  const acts = db.prepare('SELECT id FROM activities WHERE comp = ?').all(compId);
  if (!acts.length) return [];
  const rows = db.prepare(`
    SELECT r.user_id, r.times, r.pen, u.name, g.cat, g.partner FROM results r
    JOIN users u ON u.id = r.user_id
    JOIN registrations g ON g.comp = r.comp AND g.user_id = r.user_id AND g.status != 'Cancelled'
    WHERE r.comp = ?
  `).all(compId);
  const out = [];
  for (const r of rows) {
    if (cat != null && r.cat !== cat) continue;
    const t = parseTimes(r.times);
    if (!acts.every((a) => t[a.id] != null)) continue;
    out.push({ uid: r.user_id, n: r.partner ? `${r.name} & ${r.partner}` : r.name, cat: r.cat, s: acts.reduce((q, a) => q + t[a.id], 0) + (r.pen || 0) });
  }
  return out.sort((a, b) => a.s - b.s);
};
const catOf = (compId, userId) => (db.prepare("SELECT cat FROM registrations WHERE comp = ? AND user_id = ? AND status != 'Cancelled'").get(compId, userId) || {}).cat;

module.exports = { db, getSetting, setSetting, uid, log, notify, notifyMerge, linkByEmail, nextRegNum, chatEligible, CHAT_OK, parseTimes, leaderboard, catOf };
