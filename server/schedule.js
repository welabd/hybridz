'use strict';
/*
 * Automatic closing of competitions, checked every 30 seconds:
 * - at the competition's date and start time, registrations close (status "Closed", shown as "Fermé");
 * - 24 hours later, the competition becomes "Completed" ("Terminé").
 * Times are read in the organizer's time zone (TIMEZONE, default Africa/Tunis), whatever the server's own clock zone.
 */
const { db, log } = require('./db');
const events = require('./events');

const TZ = process.env.TIMEZONE || 'Africa/Tunis';
const DAY = 864e5;

/* "2026-11-28" + "08:00" in the organizer's time zone, as a timestamp. */
function startsAt(date, time) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '');
  if (!m) return null;
  const [h, mi] = (/^\d{1,2}:\d{2}$/.test(time || '') ? time : '00:00').split(':').map(Number);
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], h, mi);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    .formatToParts(new Date(guess)).map((x) => [x.type, x.value]));
  const shown = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute);
  return guess - (shown - guess);
}

const started = (c, now = Date.now()) => { const t = startsAt(c.date, c.time); return t != null && now >= t; };

function autoClose(now = Date.now()) {
  const rows = db.prepare("SELECT id, name, date, time, status FROM competitions WHERE status IN ('Upcoming','Open','Full','Closed') AND date != ''").all();
  let changed = 0;
  for (const c of rows) {
    const t = startsAt(c.date, c.time);
    if (t == null) continue;
    const next = now >= t + DAY ? 'Completed' : now >= t ? 'Closed' : c.status;
    if (next === c.status) continue;
    db.prepare('UPDATE competitions SET status = ? WHERE id = ?').run(next, c.id);
    log('HYBRID Z', next === 'Closed' ? 'a fermé automatiquement les inscriptions' : 'a passé automatiquement la compétition en terminée', 'comps', c.id, c.name);
    changed++;
  }
  if (changed) events.sync(['comps', 'regs']);
  return changed;
}

/* Sign-ups that never typed their email code within 7 days (spam, typos) are removed, if nothing is attached to them. */
function cleanUnverified(now = Date.now()) {
  const old = db.prepare(`SELECT id, name, email FROM users u WHERE role = 'client' AND verified = 0 AND created_at < ?
    AND NOT EXISTS (SELECT 1 FROM registrations WHERE user_id = u.id) AND NOT EXISTS (SELECT 1 FROM requests WHERE user_id = u.id)`).all(now - 7 * DAY);
  for (const u of old) db.prepare('DELETE FROM users WHERE id = ?').run(u.id);
  if (old.length) {
    log('HYBRID Z', `a supprimé ${old.length} inscription${old.length > 1 ? 's' : ''} jamais confirmée${old.length > 1 ? 's' : ''} (plus de 7 jours)`, 'clients', '', old.map((u) => u.email).join(', '));
    events.sync('clients', 'admin');
  }
  return old.length;
}

function start() {
  const tick = () => { try { autoClose(); } catch (e) { console.error('[auto-close]', e.message); } };
  const clean = () => { try { cleanUnverified(); } catch (e) { console.error('[clean]', e.message); } };
  tick(); clean();
  setInterval(tick, 30000).unref();
  setInterval(clean, 3600e3).unref();
}

module.exports = { startsAt, started, autoClose, cleanUnverified, start };
