'use strict';
const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const config = require('./config');
const { db, getSetting, setSetting, uid, log, notify, notifyMerge, linkByEmail, nextRegNum, chatEligible, CHAT_OK, parseTimes, leaderboard, catOf } = require('./db');
const schedule = require('./schedule');
const auth = require('./auth');
const events = require('./events');
const { mail } = require('./mailer');
const { upload, savePublic, savePrivate, removePrivate, removePublic, PRIV } = require('./uploads');
const { publicState, clientState, adminState } = require('./state');

const r = express.Router();
const EMAIL = /^\S+@\S+\.\S+$/;
const DOUBLE = /double|duo|doubles|binôme|mixte/i; // categories raced by two athletes
const str = (v, max = 500) => String(v == null ? '' : v).trim().slice(0, max);
const int = (v, d = 0) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? n : d; };
const bad = (res, msg, code = 400, extra) => res.status(code).json({ error: msg, ...(extra || {}) });
const wrap = (fn) => (req, res, next) => { try { const p = fn(req, res, next); if (p && p.catch) p.catch(next); } catch (e) { next(e); } };
const who = (req) => (req.user ? req.user.name : 'système');

/* French wording of the stored status values (the database keeps the English values). */
const FR = {
  comp: { Upcoming: 'pas encore ouvertes', Open: 'ouvertes', Full: 'complètes', Closed: 'fermées', Completed: 'terminées', Cancelled: 'annulées' },
  req: { 'New Request': 'nouvelle demande', 'Pending Confirmation': 'en attente de confirmation', Confirmed: 'confirmée', Completed: 'terminée', Cancelled: 'annulée' },
  reg: { Paid: 'Payée', Pending: 'En attente', Cancelled: 'Annulée' },
};
const frDate = (d) => (d ? new Date(d + 'T00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : 'date à venir');
const first = (n) => String(n || '').split(' ')[0];

/* ======================= Email codes ======================= */
const CODE_TTL = 15 * 60e3, CODE_TRIES = 5, RESEND_GAP = 45e3;
const codeHash = (userId, purpose, code) => crypto.createHmac('sha256', config.jwtSecret).update(`${userId}:${purpose}:${code}`).digest('hex');

function sendCode(user, purpose, force) {
  const ex = db.prepare('SELECT sent_at FROM codes WHERE user_id = ? AND purpose = ?').get(user.id, purpose);
  if (ex && !force && Date.now() - ex.sent_at < RESEND_GAP) return false; // a code was just sent
  const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
  db.prepare(`INSERT INTO codes (user_id, purpose, hash, expires, tries, sent_at) VALUES (?,?,?,?,0,?)
    ON CONFLICT(user_id, purpose) DO UPDATE SET hash = excluded.hash, expires = excluded.expires, tries = 0, sent_at = excluded.sent_at`)
    .run(user.id, purpose, codeHash(user.id, purpose, code), Date.now() + CODE_TTL, Date.now());
  if (purpose === 'verify') {
    mail(user.email, `${code} est votre code HYBRID Z`, `Bonjour ${first(user.name)},\n\nVotre code de confirmation : ${code}\n\nSaisissez-le dans l'application pour activer votre compte. Il est valable 15 minutes.\n\nSi vous n'avez pas créé de compte HYBRID Z, ignorez cet e-mail.\n\nHYBRID Z`, { code });
  } else {
    mail(user.email, `${code} : nouveau mot de passe HYBRID Z`, `Bonjour ${first(user.name)},\n\nVotre code pour choisir un nouveau mot de passe : ${code}\n\nIl est valable 15 minutes.\n\nSi vous n'avez rien demandé, ignorez cet e-mail : votre mot de passe ne change pas.\n\nHYBRID Z`, { code });
  }
  return true;
}

/* 'ok' | 'none' | 'expired' | 'locked' | 'wrong' */
function useCode(user, purpose, code) {
  const c = db.prepare('SELECT * FROM codes WHERE user_id = ? AND purpose = ?').get(user.id, purpose);
  if (!c) return 'none';
  if (c.tries >= CODE_TRIES) return 'locked';
  if (Date.now() > c.expires) return 'expired';
  const given = String(code || '').replace(/\D/g, '');
  const ok = given.length === 6 && crypto.timingSafeEqual(Buffer.from(codeHash(user.id, purpose, given)), Buffer.from(c.hash));
  if (!ok) {
    db.prepare('UPDATE codes SET tries = tries + 1 WHERE user_id = ? AND purpose = ?').run(user.id, purpose);
    return c.tries + 1 >= CODE_TRIES ? 'locked' : 'wrong';
  }
  db.prepare('DELETE FROM codes WHERE user_id = ? AND purpose = ?').run(user.id, purpose);
  return 'ok';
}
const CODE_ERR = {
  none: 'Demandez un nouveau code.',
  expired: 'Ce code a expiré. Demandez un nouveau code.',
  locked: 'Trop de codes incorrects. Demandez un nouveau code.',
  wrong: 'Code incorrect. Vérifiez les 6 chiffres reçus par e-mail.',
};

/* First verification of an account: activate it and attach earlier bookings made with the same email. */
function activate(userId, how) {
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!u || u.verified) return;
  db.prepare('UPDATE users SET verified = 1 WHERE id = ?').run(u.id);
  db.prepare("DELETE FROM codes WHERE user_id = ? AND purpose = 'verify'").run(u.id);
  linkByEmail(u.id, u.email);
  notify(u.id, 'us', 'Bienvenue chez HYBRID Z', 'Votre compte est prêt.');
  log(how === 'admin' ? 'admin' : u.name, how === 'admin' ? "a confirmé manuellement l'e-mail" : 'a confirmé son e-mail', 'clients', u.id, u.name);
  events.sync(['clients', 'regs', 'req'], 'admin');
}

/* Capacity: a competition becomes "Full" when its last place is taken, and opens again if a place is freed before the start. */
function syncFull(compId) {
  const c = db.prepare('SELECT * FROM competitions WHERE id = ?').get(compId);
  if (!c || !c.cap) return;
  const n = db.prepare("SELECT COUNT(*) n FROM registrations WHERE comp = ? AND status != 'Cancelled'").get(c.id).n;
  let next = null;
  if (c.status === 'Open' && n >= c.cap) next = 'Full';
  else if (c.status === 'Full' && n < c.cap && !schedule.started(c)) next = 'Open';
  if (!next) return;
  db.prepare('UPDATE competitions SET status = ? WHERE id = ?').run(next, c.id);
  log('HYBRID Z', next === 'Full' ? 'a marqué la compétition complète' : 'a rouvert les inscriptions (une place s’est libérée)', 'comps', c.id, c.name);
  events.sync('comps');
}

const session = (u) => ({ token: auth.sign(u), user: { id: u.id, role: u.role, name: u.name, email: u.email } });
const byEmail = (email) => db.prepare('SELECT * FROM users WHERE email = ?').get(str(email, 120).toLowerCase());

/* ======================= Auth ======================= */
r.post('/auth/register', wrap((req, res) => {
  const name = str(req.body.name, 80), email = str(req.body.email, 120).toLowerCase(), phone = str(req.body.phone, 30), pw = String(req.body.password || '');
  if (auth.limited('reg|' + req.ip, 10)) return bad(res, 'Trop de tentatives. Patientez quelques minutes.', 429);
  if (!name || !EMAIL.test(email)) return bad(res, 'Saisissez votre nom et une adresse e-mail valide.');
  if (phone.replace(/\D/g, '').length < 8) return bad(res, 'Saisissez un numéro de téléphone valide.');
  if (pw.length < 8) return bad(res, 'Choisissez un mot de passe d’au moins 8 caractères.');
  let u = byEmail(email);
  if (u && (u.role !== 'client' || u.verified)) return bad(res, 'Un compte existe déjà avec cet e-mail. Connectez-vous.', 409);
  if (u) {
    // Never confirmed: whoever proves they own the email with the code gets the account.
    db.prepare('UPDATE users SET name = ?, phone = ?, password_hash = ? WHERE id = ?').run(name, phone, auth.hash(pw), u.id);
  } else {
    const id = db.prepare('INSERT INTO users (role, name, email, phone, password_hash, created_at, verified) VALUES (?,?,?,?,?,?,0)')
      .run('client', name, email, phone, auth.hash(pw), Date.now()).lastInsertRowid;
    log(name, 'a créé son compte', 'clients', id, name);
  }
  u = byEmail(email);
  sendCode(u, 'verify', true);
  events.sync('clients', 'admin');
  res.json({ verify: true, email });
}));

r.post('/auth/verify', wrap((req, res) => {
  const email = str(req.body.email, 120).toLowerCase();
  if (auth.limited('code|' + req.ip, 30) || auth.limited('code|' + email, 10)) return bad(res, 'Trop de tentatives. Patientez quelques minutes.', 429);
  const u = byEmail(email);
  if (!u || u.role !== 'client') return bad(res, CODE_ERR.wrong);
  if (u.verified) return bad(res, 'Ce compte est déjà confirmé. Connectez-vous.', 409);
  const out = useCode(u, 'verify', req.body.code);
  if (out !== 'ok') return bad(res, CODE_ERR[out], 400, { code: out });
  activate(u.id);
  res.json(session(u));
}));

r.post('/auth/resend', wrap((req, res) => {
  const email = str(req.body.email, 120).toLowerCase();
  if (auth.limited('resend|' + req.ip, 20) || auth.limited('resend|' + email, 5)) return bad(res, 'Trop de demandes. Patientez quelques minutes.', 429);
  const u = byEmail(email);
  const purpose = req.body.purpose === 'reset' ? 'reset' : 'verify';
  if (u && (purpose === 'reset' || (u.role === 'client' && !u.verified))) sendCode(u, purpose);
  res.json({ ok: true });
}));

r.post('/auth/login', wrap((req, res) => {
  const email = str(req.body.email, 120).toLowerCase(), pw = String(req.body.password || ''), role = req.body.role === 'admin' ? 'admin' : 'client';
  if (auth.limited(req.ip + '|' + email)) return bad(res, 'Trop de tentatives. Patientez quelques minutes.', 429);
  const u = byEmail(email);
  if (!u || !auth.check(pw, u.password_hash)) return bad(res, 'E-mail ou mot de passe incorrect.', 401);
  if (u.role !== role) return bad(res, role === 'admin' ? "Ce compte n'est pas un compte administrateur." : "Utilisez l'application admin pour ce compte.", 403);
  if (u.role === 'client' && !u.verified) {
    sendCode(u, 'verify');
    return bad(res, 'Confirmez votre e-mail avec le code reçu pour activer votre compte.', 403, { verify: true, email: u.email });
  }
  res.json(session(u));
}));

/* Forgot password: always answers the same way, so nobody can test which emails have an account. */
r.post('/auth/forgot', wrap((req, res) => {
  const email = str(req.body.email, 120).toLowerCase();
  if (!EMAIL.test(email)) return bad(res, 'Saisissez une adresse e-mail valide.');
  if (auth.limited('forgot|' + req.ip, 10) || auth.limited('forgot|' + email, 5)) return bad(res, 'Trop de demandes. Patientez quelques minutes.', 429);
  const u = byEmail(email);
  const role = req.body.role === 'admin' ? 'admin' : 'client';
  if (u && u.role === role) sendCode(u, 'reset', true);
  res.json({ ok: true });
}));

r.post('/auth/reset', wrap((req, res) => {
  const email = str(req.body.email, 120).toLowerCase(), pw = String(req.body.password || '');
  const role = req.body.role === 'admin' ? 'admin' : 'client';
  if (auth.limited('code|' + req.ip, 30) || auth.limited('code|' + email, 10)) return bad(res, 'Trop de tentatives. Patientez quelques minutes.', 429);
  if (pw.length < 8) return bad(res, 'Choisissez un mot de passe d’au moins 8 caractères.');
  const u = byEmail(email);
  if (!u || u.role !== role) return bad(res, CODE_ERR.wrong);
  const out = useCode(u, 'reset', req.body.code);
  if (out !== 'ok') return bad(res, CODE_ERR[out], 400, { code: out });
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(auth.hash(pw), u.id);
  log(u.name, 'a choisi un nouveau mot de passe', u.role === 'admin' ? 'acct' : 'clients', u.id, u.name);
  if (u.role === 'client') activate(u.id); // the code proves the email, so an unconfirmed account becomes active
  res.json(session(u));
}));

/* ======================= Live events ======================= */
r.get('/events', auth.need(), (req, res) => events.attach(req, res, req.user));

/* ======================= Private files ======================= */
r.get('/files/:name', auth.optional, (req, res) => {
  const name = req.params.name;
  if (!/^[a-f0-9]+\.\w+$/.test(name)) return res.status(404).end();
  const f = db.prepare('SELECT * FROM files WHERE name = ?').get(name);
  if (!f || !req.user) return res.status(404).end();
  if (req.user.role !== 'admin') {
    if (f.user_id !== req.user.id) return res.status(404).end();
    if (f.kind === 'photo') {
      const p = db.prepare('SELECT comp FROM client_photos WHERE file = ?').get(name);
      const paid = p && db.prepare("SELECT 1 FROM registrations WHERE user_id = ? AND comp = ? AND photo = 1 AND status = 'Paid'").get(req.user.id, p.comp);
      if (!paid) return res.status(404).end();
    }
  }
  const fp = path.join(PRIV, name);
  if (!fs.existsSync(fp)) return res.status(404).end();
  res.set('Cache-Control', 'private, max-age=86400');
  if (req.query.dl) res.attachment('hybridz-' + name);
  res.type(f.mime).sendFile(fp);
});

/* ======================= Client ======================= */
/* A guest gets only the look of the app (theme, logos). Competitions, coaching and everything else need an account. */
r.get('/state', auth.optional, wrap((req, res) => {
  if (req.user && req.user.role === 'client') return res.json(clientState(req.user));
  // A login that no longer works (expired, account deleted): say so, so the app signs out cleanly.
  if (auth.tokenOf(req)) return bad(res, 'Veuillez vous reconnecter.', 401);
  res.json({ user: null, locked: true, theme: getSetting('theme', 'dark'), media: getSetting('media', {}) });
}));

r.patch('/me', auth.need(), wrap((req, res) => {
  const name = str(req.body.name, 80), phone = str(req.body.phone, 30);
  if (!name) return bad(res, 'Saisissez votre nom.');
  db.prepare('UPDATE users SET name = ?, phone = ? WHERE id = ?').run(name, phone, req.user.id);
  events.sync('clients', 'admin');
  res.json({ ok: true });
}));

r.post('/me/password', auth.need(), wrap((req, res) => {
  const u = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
  if (!auth.check(String(req.body.current || ''), u.password_hash)) return bad(res, 'Votre mot de passe actuel est incorrect.');
  if (String(req.body.next || '').length < 8) return bad(res, 'Choisissez un nouveau mot de passe d’au moins 8 caractères.');
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(auth.hash(String(req.body.next)), req.user.id);
  res.json({ ok: true });
}));

r.post('/me/avatar', auth.need('client'), upload.single('file'), wrap((req, res) => {
  if (!req.file) return bad(res, 'Choisissez une photo.');
  const old = db.prepare('SELECT avatar FROM users WHERE id = ?').get(req.user.id).avatar;
  const name = savePrivate(req.file, req.user.id, 'avatar');
  db.prepare('UPDATE users SET avatar = ? WHERE id = ?').run(name, req.user.id);
  removePrivate(old);
  events.sync('clients', 'admin'); events.sync('me', req.user.id);
  res.json({ ok: true });
}));
r.delete('/me/avatar', auth.need('client'), wrap((req, res) => {
  const old = db.prepare('SELECT avatar FROM users WHERE id = ?').get(req.user.id).avatar;
  db.prepare("UPDATE users SET avatar = '' WHERE id = ?").run(req.user.id);
  removePrivate(old);
  events.sync('clients', 'admin');
  res.json({ ok: true });
}));

r.post('/notifications/read', auth.need('client'), wrap((req, res) => {
  db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
}));

/* Reserve a place in a competition. Payment is made in person; the organizer then marks it Paid. */
r.post('/registrations', auth.need('client'), wrap((req, res) => {
  const c = db.prepare('SELECT * FROM competitions WHERE id = ? AND visible = 1').get(str(req.body.comp, 60));
  if (!c) return bad(res, "Cette compétition n'est pas disponible.");
  if (c.status === 'Open' && schedule.started(c)) { schedule.autoClose(); return bad(res, 'Les inscriptions sont fermées : la compétition a commencé.'); }
  if (c.status !== 'Open') return bad(res, `Les inscriptions sont ${FR.comp[c.status] || 'fermées'} pour cette compétition.`);
  const name = str(req.body.name, 80), email = str(req.body.email, 120), phone = str(req.body.phone, 30), cat = str(req.body.cat, 80);
  if (!name || !EMAIL.test(email) || phone.replace(/\D/g, '').length < 8) return bad(res, 'Saisissez votre nom, un e-mail valide et votre téléphone.');
  const cats = c.cats.split(',').map((x) => x.trim()).filter(Boolean);
  if (cats.length && !cats.includes(cat)) return bad(res, 'Choisissez une catégorie.');
  const partner = DOUBLE.test(cat) ? str(req.body.partner, 80) : '';
  if (DOUBLE.test(cat) && !partner) return bad(res, 'Saisissez le nom de votre partenaire pour une catégorie en double.');
  const photo = req.body.photo ? 1 : 0;
  const out = db.transaction(() => {
    const n = db.prepare("SELECT COUNT(*) n FROM registrations WHERE comp = ? AND status != 'Cancelled'").get(c.id).n;
    if (c.cap && n >= c.cap) return { error: 'Cette compétition est complète.' };
    if (db.prepare("SELECT 1 FROM registrations WHERE comp = ? AND user_id = ? AND status != 'Cancelled'").get(c.id, req.user.id))
      return { error: 'Vous avez déjà une réservation pour cette compétition. Voir Mes inscriptions.' };
    const num = nextRegNum(), id = 'HZ-' + num, total = c.price + (photo ? c.photo : 0);
    db.prepare('INSERT INTO registrations (id, num, user_id, name, phone, email, comp, cat, partner, photo, total, status, at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(id, num, req.user.id, name, phone, email, c.id, cat, partner, photo, total, 'Pending', Date.now());
    return { id, total };
  })();
  if (out.error) return bad(res, out.error, 409);
  log(name, 'a réservé', 'regs', out.id, `${name}, ${c.name}`);
  syncFull(c.id);
  notify(req.user.id, 'cd', 'Réservation reçue', `${c.name} : payez ${out.total} TND sur place pour confirmer, ${out.id}`);
  const site = getSetting('site', {});
  mail(email, `Réservation ${out.id} reçue`, `Bonjour ${first(name)},\n\nVotre réservation pour ${c.name} (${frDate(c.date)} à ${c.time}, ${c.place}) est bien reçue.\nCatégorie : ${cat}\n${partner ? `Partenaire : ${partner}\n` : ''}Total à payer sur place : ${out.total} TND\nRéférence : ${out.id}\n\nVotre place est confirmée dès que l'organisateur enregistre votre paiement.${site.address ? '\nOù payer : ' + site.address : ''}\n\nHYBRID Z`);
  events.sync(['regs', 'comps']);
  res.json({ ok: true, id: out.id, total: out.total });
}));

/* Ask for private coaching. */
r.post('/requests', auth.need('client'), wrap((req, res) => {
  const b = req.body, name = str(b.name, 80), phone = str(b.phone, 30), email = str(b.email, 120);
  if (!name || phone.replace(/\D/g, '').length < 8 || !EMAIL.test(email)) return bad(res, 'Saisissez votre nom, votre téléphone et un e-mail valide.');
  const svcName = str(b.svc, 120);
  const known = db.prepare('SELECT 1 FROM services WHERE name = ? UNION SELECT 1 FROM packages WHERE name = ?').get(svcName, svcName);
  if (!known) return bad(res, 'Choisissez un service ou une formule.');
  const id = uid('q');
  db.prepare('INSERT INTO requests (id, user_id, name, phone, email, svc, date, time, msg, status, pay, at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
    .run(id, req.user.id, name, phone, email, svcName, str(b.date, 10), str(b.time, 5), str(b.msg, 1000), 'New Request', 'Pending', Date.now());
  log(name, 'a demandé un coaching', 'req', id, `${name}, ${svcName}`);
  notify(req.user.id, 'ml', 'Demande de coaching envoyée', `${svcName}. Le coach vous répond bientôt.`);
  events.sync('req', 'admin'); events.sync('me', req.user.id);
  res.json({ ok: true, id });
}));

/* ======================= Chat (both sides) ======================= */
const chatTarget = (req) => (req.user.role === 'admin' ? int(req.params.clientId) : req.user.id);

r.post(['/chat/messages', '/chat/:clientId/messages'], auth.need(), upload.single('file'), wrap((req, res) => {
  const client = chatTarget(req);
  if (!client || !chatEligible(client)) return bad(res, 'Le chat est réservé aux clients du coaching privé.', 403);
  const text = str(req.body.text, 1000);
  if (!text && !req.file) return bad(res, 'Écrivez un message ou joignez une photo.');
  const img = req.file ? savePrivate(req.file, client, 'chat') : '';
  const sender = req.user.role === 'admin' ? 'a' : 'c';
  db.prepare('INSERT INTO messages (client_id, sender, text, img, at) VALUES (?,?,?,?,?)').run(client, sender, text, img, Date.now());
  if (sender === 'a') {
    // One notification per burst of coach messages, updated while it is unread.
    notifyMerge(client, 'cb', 'chat', 1, (n) => (n > 1 ? `${n} nouveaux messages de votre coach` : 'Nouveau message de votre coach'), text ? text.slice(0, 120) : 'Photo');
  }
  events.sync('chat', ['admin', client]);
  if (sender === 'a') events.sync('me', client);
  res.json({ ok: true });
}));

r.post(['/chat/seen', '/chat/:clientId/seen'], auth.need(), wrap((req, res) => {
  const client = chatTarget(req), other = req.user.role === 'admin' ? 'c' : 'a';
  const n = db.prepare('UPDATE messages SET seen = 1 WHERE client_id = ? AND sender = ? AND seen = 0').run(client, other).changes;
  if (req.user.role === 'client') db.prepare("UPDATE notifications SET read = 1 WHERE user_id = ? AND kind = 'chat'").run(client);
  if (n) events.sync('chat', ['admin', client]);
  res.json({ ok: true });
}));

r.post(['/chat/typing', '/chat/:clientId/typing'], auth.need(), wrap((req, res) => {
  const client = chatTarget(req);
  if (req.user.role === 'admin') events.emit('typing', { from: 'a' }, client);
  else events.emit('typing', { from: 'c', client }, 'admin');
  res.json({ ok: true });
}));

/* ======================= Admin ======================= */
const A = express.Router();
A.use(auth.need('admin'));

A.get('/state', wrap((req, res) => res.json(adminState(req.user))));

/* Generic content collections: field maps from UI names to columns. */
const COLL = {
  comps: { table: 'competitions', prefix: 'c', label: 'name', topic: 'comps',
    f: { name: ['name', 's', 120], status: ['status', 'e', ['Upcoming', 'Open', 'Full', 'Closed', 'Completed', 'Cancelled']], date: ['date', 's', 10], time: ['time', 's', 5], place: ['place', 's', 200], price: ['price', 'n'], photo: ['photo', 'n'], cap: ['cap', 'n'], cats: ['cats', 's', 400], desc: ['descr', 's', 2000], img: ['img', 'img'], on: ['visible', 'b'] } },
  svc: { table: 'services', prefix: 's', label: 'name', topic: 'svc',
    f: { name: ['name', 's', 120], desc: ['descr', 's', 2000], img: ['img', 'img'], on: ['visible', 'b'] } },
  pkg: { table: 'packages', prefix: 'p', label: 'name', topic: 'pkg',
    f: { name: ['name', 's', 120], desc: ['descr', 's', 2000], price: ['price', 'n'], sess: ['sess', 'n'], dur: ['dur', 's', 60], mode: ['mode', 'e', ['Pay in person', 'Deposit in person', 'Confirm first, then pay in person']], inc: ['inc', 's', 600], img: ['img', 'img'], on: ['visible', 'b'] } },
  tst: { table: 'testimonials', prefix: 't', label: 'name', topic: 'tst',
    f: { name: ['name', 's', 80], text: ['text', 's', 1000], stars: ['stars', 'n'], img: ['img', 'img'], on: ['visible', 'b'] } },
  faq: { table: 'faqs', prefix: 'f', label: 'q', topic: 'faq',
    f: { q: ['q', 's', 300], a: ['a', 's', 2000], on: ['visible', 'b'] } },
};
const clean = (spec, body) => {
  const out = {};
  for (const [k, [col, t, x]] of Object.entries(spec.f)) {
    if (!(k in body)) continue;
    const v = body[k];
    if (t === 's') out[col] = str(v, x);
    else if (t === 'n') out[col] = Math.max(0, int(v));
    else if (t === 'b') out[col] = v === false || v === 0 || v === 'false' ? 0 : 1;
    else if (t === 'e') { if (!x.includes(v)) throw Object.assign(new Error('Valeur invalide : ' + k), { status: 400 }); out[col] = v; }
    else if (t === 'img') { const s = str(v, 300); if (s && !/^\/(uploads|assets)\/[\w.-]+$/.test(s)) throw Object.assign(new Error('Image invalide'), { status: 400 }); out[col] = s; }
  }
  if (out.stars != null) out.stars = Math.min(5, Math.max(1, out.stars));
  return out;
};
const NAME_FIRST = "Veuillez d'abord saisir le nom";

A.post('/c/:coll', wrap((req, res) => {
  const spec = COLL[req.params.coll]; if (!spec) return bad(res, 'Collection inconnue', 404);
  const row = clean(spec, req.body);
  if (!str(row[spec.label])) return bad(res, NAME_FIRST);
  const id = uid(spec.prefix);
  row.id = id;
  row.sort = (db.prepare(`SELECT MAX(sort) m FROM ${spec.table}`).get().m || 0) + 1;
  if (spec.table === 'competitions') row.cls = ['p3', 'p2', 'p4'][row.sort % 3];
  const cols = Object.keys(row);
  db.prepare(`INSERT INTO ${spec.table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).run(...cols.map((c) => row[c]));
  log(who(req), 'a créé', req.params.coll, id, row[spec.label]);
  if (spec.table === 'competitions') schedule.autoClose(); // a date already passed closes it right away
  events.sync(spec.topic);
  res.json({ ok: true, id });
}));

A.put('/c/:coll/:id', wrap((req, res) => {
  const spec = COLL[req.params.coll]; if (!spec) return bad(res, 'Collection inconnue', 404);
  const old = db.prepare(`SELECT * FROM ${spec.table} WHERE id = ?`).get(req.params.id);
  if (!old) return bad(res, 'Introuvable', 404);
  const row = clean(spec, req.body);
  if (spec.label in row && !row[spec.label]) return bad(res, NAME_FIRST);
  const cols = Object.keys(row);
  if (cols.length) db.prepare(`UPDATE ${spec.table} SET ${cols.map((c) => c + ' = ?').join(', ')} WHERE id = ?`).run(...cols.map((c) => row[c]), req.params.id);
  if ('img' in row && row.img !== old.img) removePublic(old.img);
  log(who(req), 'a modifié', req.params.coll, req.params.id, row[spec.label] || old[spec.label]);
  if (spec.table === 'competitions') { schedule.autoClose(); syncFull(req.params.id); }
  events.sync(spec.topic);
  res.json({ ok: true });
}));

A.delete('/c/:coll/:id', wrap((req, res) => {
  const spec = COLL[req.params.coll]; if (!spec) return bad(res, 'Collection inconnue', 404);
  const old = db.prepare(`SELECT * FROM ${spec.table} WHERE id = ?`).get(req.params.id);
  if (!old) return bad(res, 'Introuvable', 404);
  if (spec.table === 'competitions' && db.prepare('SELECT 1 FROM registrations WHERE comp = ?').get(old.id))
    return bad(res, 'Cette compétition a des réservations. Masquez-la ou passez-la en Annulée au lieu de la supprimer.', 409);
  db.prepare(`DELETE FROM ${spec.table} WHERE id = ?`).run(old.id);
  removePublic(old.img);
  log(who(req), 'a supprimé', req.params.coll, old.id, old[spec.label]);
  events.sync(spec.topic);
  res.json({ ok: true });
}));

A.post('/c/:coll/reorder', wrap((req, res) => {
  const spec = COLL[req.params.coll]; if (!spec) return bad(res, 'Collection inconnue', 404);
  const ids = Array.isArray(req.body.ids) ? req.body.ids.map(String) : [];
  const st = db.prepare(`UPDATE ${spec.table} SET sort = ? WHERE id = ?`);
  db.transaction(() => ids.forEach((id, i) => st.run(i + 1, id)))();
  events.sync(spec.topic);
  res.json({ ok: true });
}));

/* Settings documents: website texts, coach profile, theme, photo/logo overrides. */
const SETTINGS = {
  site: ['heroA', 'heroB', 'sub', 'cta', 'heroImg', 'cTitle', 'phone', 'email', 'address', 'ig'],
  coach: ['name', 'title', 'bio', 'quals', 'exp', 'spec', 'ig', 'img'],
};
const MEDIA_SLOTS = ['--sp', '--hero', '--cb', '--cp', '--p3', '--p2', '--p4', '--p1', '--p5', '--ah', '--p7', '--L', '--W', '--Z'];
A.put('/settings/:key', wrap((req, res) => {
  const k = req.params.key;
  if (k === 'theme') {
    if (!['dark', 'light'].includes(req.body.value)) return bad(res, 'Thème inconnu');
    setSetting('theme', req.body.value);
  } else if (k === 'media') {
    const m = getSetting('media', {}), slot = String(req.body.slot), url = str(req.body.url, 300);
    if (!MEDIA_SLOTS.includes(slot)) return bad(res, 'Emplacement de photo inconnu');
    if (url && !/^\/uploads\/[\w.-]+$/.test(url)) return bad(res, 'Image invalide');
    if (m[slot]) removePublic(m[slot]);
    if (url) m[slot] = url; else delete m[slot];
    setSetting('media', m);
  } else if (SETTINGS[k]) {
    const cur = getSetting(k, {}), next = { ...cur };
    for (const f of SETTINGS[k]) if (f in req.body) next[f] = str(req.body[f], f === 'bio' ? 2000 : 400);
    for (const f of ['heroImg', 'img']) if (next[f] && !/^\/(uploads|assets)\/[\w.-]+$/.test(next[f])) return bad(res, 'Image invalide');
    for (const f of ['heroImg', 'img']) if (cur[f] && cur[f] !== next[f]) removePublic(cur[f]);
    if (k === 'coach' && !next.name) return bad(res, NAME_FIRST);
    setSetting(k, next);
  } else return bad(res, 'Réglage inconnu', 404);
  log(who(req), 'a modifié', k, '', k === 'coach' ? 'Profil du coach' : k === 'site' ? 'Site' : k === 'theme' ? 'Apparence' : 'Photos et logos');
  events.sync(k);
  res.json({ ok: true });
}));

/* Public image upload for content (covers, logos, coach photo). Returns a URL to save in a record. */
A.post('/upload', upload.single('file'), wrap((req, res) => {
  if (!req.file) return bad(res, 'Choisissez une image.');
  res.json({ url: savePublic(req.file) });
}));

/* Coaching requests: status changes open the private chat and inform the client. */
A.put('/requests/:id', wrap((req, res) => {
  const old = db.prepare('SELECT * FROM requests WHERE id = ?').get(req.params.id);
  if (!old) return bad(res, 'Introuvable', 404);
  const S = ['New Request', 'Pending Confirmation', 'Confirmed', 'Completed', 'Cancelled'], PAY = ['Pending', 'Paid', 'Not required'];
  const b = req.body, status = S.includes(b.status) ? b.status : old.status, pay = PAY.includes(b.pay) ? b.pay : old.pay;
  const name = str(b.name ?? old.name, 80);
  if (!name) return bad(res, NAME_FIRST);
  db.prepare('UPDATE requests SET name=?, phone=?, email=?, svc=?, date=?, time=?, msg=?, status=?, pay=?, notes=? WHERE id=?').run(
    name, str(b.phone ?? old.phone, 30), str(b.email ?? old.email, 120), str(b.svc ?? old.svc, 120), str(b.date ?? old.date, 10),
    str(b.time ?? old.time, 5), str(b.msg ?? old.msg, 1000), status, pay, str(b.notes ?? old.notes, 2000), old.id);
  let emailed = false;
  if (old.user_id) {
    const wasOpen = CHAT_OK.includes(old.status), isOpen = CHAT_OK.includes(status);
    if (isOpen && !wasOpen) {
      db.prepare('INSERT INTO messages (client_id, sender, text, at) VALUES (?,?,?,?)').run(old.user_id, 'a',
        `Votre coaching privé est maintenant ${FR.req[status]}. Vous pouvez m'écrire ici à tout moment et m'envoyer des photos.`, Date.now());
    }
    if (status !== old.status) {
      const word = FR.req[status];
      notify(old.user_id, status === 'Cancelled' ? 'bl' : 'ck', `Demande de coaching ${word}`, old.svc);
      mail(b.email ?? old.email, `Votre demande de coaching est ${word}`, `Bonjour ${first(name)},\n\nVotre demande pour ${old.svc} est maintenant : ${word}.${isOpen ? "\nVous pouvez désormais écrire à votre coach dans l'application HYBRID Z." : ''}\n\nHYBRID Z`);
      emailed = true;
    }
    if (pay !== old.pay && pay === 'Paid') notify(old.user_id, 'cd', 'Paiement du coaching reçu', old.svc);
    events.sync(['me', 'chat'], old.user_id);
  }
  log(who(req), status !== old.status ? `a passé la demande en « ${FR.req[status]} »` : pay !== old.pay && pay === 'Paid' ? 'a enregistré le paiement du coaching' : 'a modifié la demande', 'req', old.id, name);
  events.sync(['req', 'chat'], 'admin');
  res.json({ ok: true, emailed });
}));

/* Reservations: the organizer records payments made in person. */
A.post('/registrations/:id/status', wrap((req, res) => {
  const g = db.prepare('SELECT r.*, c.name AS cname FROM registrations r JOIN competitions c ON c.id = r.comp WHERE r.id = ?').get(req.params.id);
  if (!g) return bad(res, 'Introuvable', 404);
  const s = req.body.status;
  if (!['Paid', 'Pending', 'Cancelled'].includes(s)) return bad(res, 'Statut inconnu');
  db.prepare('UPDATE registrations SET status = ?, paid_at = ? WHERE id = ?').run(s, s === 'Paid' ? Date.now() : 0, g.id);
  if (g.user_id) {
    if (s === 'Paid') notify(g.user_id, 'ck', 'Paiement reçu', `Votre place pour ${g.cname} est confirmée, ${g.id}`);
    if (s === 'Cancelled') notify(g.user_id, 'bl', 'Réservation annulée', `${g.cname}, ${g.id}`);
    if (s === 'Paid' && g.photo && db.prepare('SELECT 1 FROM client_photos WHERE user_id = ? AND comp = ?').get(g.user_id, g.comp))
      notify(g.user_id, 'cm', 'Vos photos sont débloquées', 'Ouvrez votre galerie');
    events.sync(['me', 'gallery'], g.user_id);
  }
  if (s === 'Paid') mail(g.email, `Paiement reçu, ${g.id}`, `Bonjour ${first(g.name)},\n\nNous avons bien reçu ${g.total} TND pour ${g.cname}. Votre place est confirmée.\nRéférence : ${g.id}\n\nHYBRID Z`);
  log(who(req), s === 'Paid' ? 'a enregistré le paiement' : s === 'Pending' ? 'a annulé le paiement' : 'a annulé la réservation', 'regs', g.id, `${g.name}, ${g.total} TND`);
  syncFull(g.comp);
  events.sync(['regs', 'comps']);
  res.json({ ok: true });
}));

A.get('/export/registrations.csv', wrap((req, res) => {
  const comp = str(req.query.comp, 60);
  const rows = db.prepare(`SELECT r.*, c.name AS cname FROM registrations r LEFT JOIN competitions c ON c.id = r.comp ${comp ? 'WHERE r.comp = ?' : ''} ORDER BY r.at DESC`).all(...(comp ? [comp] : []));
  const q = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  const dt = (t) => (t ? new Date(t).toLocaleString('fr-FR', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
  // Semicolons: what Excel expects with French regional settings.
  const csv = [['Référence', 'Nom', 'Téléphone', 'E-mail', 'Compétition', 'Catégorie', 'Partenaire', 'Photographie', 'Total TND', 'Statut', 'Réservé le', 'Payé le']]
    .concat(rows.map((x) => [x.id, x.name, x.phone, x.email, x.cname, x.cat, x.partner, x.photo ? 'Oui' : 'Non', x.total, FR.reg[x.status] || x.status, dt(x.at), dt(x.paid_at)]))
    .map((x) => x.map(q).join(';')).join('\r\n');
  res.type('text/csv').attachment('reservations.csv').send('﻿' + csv);
}));

/* Clients */
const clientOr404 = (req, res) => { const u = db.prepare("SELECT * FROM users WHERE id = ? AND role = 'client'").get(int(req.params.id)); if (!u) bad(res, 'Introuvable', 404); return u; };

A.put('/clients/:id', wrap((req, res) => {
  const u = clientOr404(req, res); if (!u) return;
  const name = str(req.body.name, 80);
  if (!name) return bad(res, 'Saisissez le nom du client');
  const phone = str(req.body.phone, 30), notes = str(req.body.notes, 4000);
  db.transaction(() => {
    db.prepare('UPDATE users SET name = ?, phone = ?, notes = ? WHERE id = ?').run(name, phone, notes, u.id);
    db.prepare('UPDATE registrations SET name = ?, phone = ? WHERE user_id = ?').run(name, phone, u.id);
  })();
  log(who(req), 'a modifié', 'clients', u.id, name);
  events.sync(['clients', 'regs'], 'admin'); events.sync('me', u.id);
  res.json({ ok: true });
}));

/* "Confirm manually": the organizer vouches for the email (for example the client never received the code). */
A.post('/clients/:id/verify', wrap((req, res) => {
  const u = clientOr404(req, res); if (!u) return;
  if (u.verified) return res.json({ ok: true, already: true });
  activate(u.id, 'admin');
  res.json({ ok: true });
}));

/* Delete a client account (a test account, a duplicate...). Their reservations stay in the records, without the account;
   their private photos and chat are removed. */
A.delete('/clients/:id', wrap((req, res) => {
  const u = clientOr404(req, res); if (!u) return;
  const files = db.prepare('SELECT name FROM files WHERE user_id = ?').all(u.id).map((f) => f.name);
  db.prepare('DELETE FROM users WHERE id = ?').run(u.id);
  files.forEach(removePrivate);
  log(who(req), 'a supprimé le compte client', 'clients', u.id, `${u.name}, ${u.email}`);
  events.sync(['clients', 'regs', 'req', 'chat', 'cphotos'], 'admin');
  res.json({ ok: true });
}));

A.post('/clients/:id/reset-password', wrap((req, res) => {
  const u = clientOr404(req, res); if (!u) return;
  const tmp = 'HZ-' + crypto.randomBytes(4).toString('hex');
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(auth.hash(tmp), u.id);
  log(who(req), 'a réinitialisé le mot de passe', 'clients', u.id, u.name);
  res.json({ ok: true, password: tmp });
}));

A.post('/clients/:id/photos', upload.array('files', 50), wrap((req, res) => {
  const u = clientOr404(req, res); if (!u) return;
  const comp = str(req.body.comp, 60);
  const reg = db.prepare("SELECT * FROM registrations WHERE user_id = ? AND comp = ? AND photo = 1 AND status != 'Cancelled'").get(u.id, comp);
  if (!reg) return bad(res, "Ce client n'a pas pris l'option photographie pour cette compétition.");
  if (!req.files || !req.files.length) return bad(res, 'Choisissez des photos JPG, PNG ou WebP de moins de 10 Mo');
  const st = db.prepare('INSERT INTO client_photos (user_id, comp, file, at) VALUES (?,?,?,?)');
  let n = 0;
  for (const f of req.files) { try { st.run(u.id, comp, savePrivate(f, u.id, 'photo'), Date.now()); n++; } catch { /* skip invalid file */ } }
  if (n) {
    const paid = reg.status === 'Paid';
    notifyMerge(u.id, 'cm', 'photos:' + comp, n,
      (k) => (paid ? `${k} nouvelle${k > 1 ? 's' : ''} photo${k > 1 ? 's' : ''} dans votre galerie` : `${k} photo${k > 1 ? 's' : ''} prête${k > 1 ? 's' : ''}`),
      paid ? 'Ouvrez votre galerie' : 'Payez votre inscription sur place pour les débloquer');
    log(who(req), 'a livré des photos', 'cphotos', u.id, `${n} pour ${u.name}`);
    events.sync('gallery', u.id); events.sync('me', u.id); events.sync('cphotos', 'admin');
  }
  res.json({ ok: true, count: n, skipped: req.files.length - n });
}));

A.delete('/photos/:id', wrap((req, res) => {
  const p = db.prepare('SELECT * FROM client_photos WHERE id = ?').get(int(req.params.id));
  if (!p) return bad(res, 'Introuvable', 404);
  db.prepare('DELETE FROM client_photos WHERE id = ?').run(p.id);
  removePrivate(p.file);
  events.sync('gallery', p.user_id); events.sync('cphotos', 'admin');
  res.json({ ok: true });
}));

/* Activities of a challenge, and recorded times */
const HYROX = [['SkiErg', '1 000 m'], ['Sled Push', '50 m'], ['Sled Pull', '50 m'], ['Burpee Broad Jumps', '80 m'], ['Rowing', '1 000 m'], ['Farmers Carry', '200 m'], ['Sandbag Lunges', '100 m'], ['Wall Balls', '100 répétitions']];
const compOr404 = (id, res) => { const c = db.prepare('SELECT * FROM competitions WHERE id = ?').get(id); if (!c) bad(res, 'Introuvable', 404); return c; };
const resyncResults = (compId) => {
  events.sync('acts', 'admin');
  const c = db.prepare('SELECT published FROM competitions WHERE id = ?').get(compId);
  if (c && c.published) events.sync('results');
};

A.post('/comps/:id/activities', wrap((req, res) => {
  const c = compOr404(req.params.id, res); if (!c) return;
  let sort = db.prepare('SELECT MAX(sort) m FROM activities WHERE comp = ?').get(c.id).m || 0;
  const add = db.prepare('INSERT INTO activities (id, comp, name, target, type, sort) VALUES (?,?,?,?,?,?)');
  if (req.body.template === 'hyrox') {
    db.transaction(() => HYROX.forEach((x, i) => {
      add.run(uid('a'), c.id, 'KM ' + (i + 1), '1 km', 'run', ++sort);
      add.run(uid('a'), c.id, x[0], x[1], 'station', ++sort);
    }))();
    log(who(req), 'a ajouté le modèle HYROX', 'acts', c.id, c.name);
  } else {
    const name = str(req.body.name, 80);
    if (!name) return bad(res, "Saisissez le nom de l'activité");
    add.run(uid('a'), c.id, name, str(req.body.target, 60) || '-', req.body.type === 'run' ? 'run' : 'station', ++sort);
    log(who(req), 'a ajouté une activité', 'acts', c.id, `${name}, ${c.name}`);
  }
  resyncResults(c.id);
  res.json({ ok: true });
}));

A.delete('/comps/:id/activities', wrap((req, res) => {
  const c = compOr404(req.params.id, res); if (!c) return;
  db.transaction(() => { db.prepare('DELETE FROM activities WHERE comp = ?').run(c.id); db.prepare('DELETE FROM results WHERE comp = ?').run(c.id); })();
  log(who(req), 'a effacé les activités et les temps', 'acts', c.id, c.name);
  resyncResults(c.id);
  res.json({ ok: true });
}));

A.post('/comps/:id/activities/reorder', wrap((req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids.map(String) : [];
  const st = db.prepare('UPDATE activities SET sort = ? WHERE id = ? AND comp = ?');
  db.transaction(() => ids.forEach((id, i) => st.run(i + 1, id, req.params.id)))();
  resyncResults(req.params.id);
  res.json({ ok: true });
}));

A.put('/activities/:id', wrap((req, res) => {
  const a = db.prepare('SELECT * FROM activities WHERE id = ?').get(req.params.id);
  if (!a) return bad(res, 'Introuvable', 404);
  db.prepare('UPDATE activities SET name = ?, target = ?, type = ? WHERE id = ?')
    .run(str(req.body.name, 80) || a.name, str(req.body.target, 60) || '-', req.body.type === 'run' ? 'run' : 'station', a.id);
  resyncResults(a.comp);
  res.json({ ok: true });
}));

A.delete('/activities/:id', wrap((req, res) => {
  const a = db.prepare('SELECT * FROM activities WHERE id = ?').get(req.params.id);
  if (!a) return bad(res, 'Introuvable', 404);
  db.transaction(() => {
    db.prepare('DELETE FROM activities WHERE id = ?').run(a.id);
    for (const x of db.prepare('SELECT * FROM results WHERE comp = ?').all(a.comp)) {
      const t = parseTimes(x.times); delete t[a.id];
      db.prepare('UPDATE results SET times = ? WHERE comp = ? AND user_id = ?').run(JSON.stringify(t), a.comp, x.user_id);
    }
  })();
  log(who(req), 'a supprimé une activité', 'acts', a.comp, a.name);
  resyncResults(a.comp);
  res.json({ ok: true });
}));

A.put('/results/:comp/:user', wrap((req, res) => {
  const c = compOr404(req.params.comp, res); if (!c) return;
  const userId = int(req.params.user);
  const g = db.prepare("SELECT name FROM registrations WHERE comp = ? AND user_id = ? AND status != 'Cancelled'").get(c.id, userId);
  if (!g) return bad(res, "Ce client n'a pas de réservation pour ce challenge.");
  const acts = new Set(db.prepare('SELECT id FROM activities WHERE comp = ?').all(c.id).map((a) => a.id));
  const times = {};
  for (const [k, v] of Object.entries(req.body.times || {})) {
    if (!acts.has(k) || v === null || v === '') continue;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0 || n > 86400) return bad(res, 'Utilisez les minutes et les secondes, par exemple 04:52');
    times[k] = Math.round(n * 10) / 10;
  }
  const pen = Math.max(0, Number(req.body.pen) || 0);
  db.prepare(`INSERT INTO results (comp, user_id, times, pen, pen_reason, updated_at) VALUES (?,?,?,?,?,?)
    ON CONFLICT(comp, user_id) DO UPDATE SET times = excluded.times, pen = excluded.pen, pen_reason = excluded.pen_reason, updated_at = excluded.updated_at`)
    .run(c.id, userId, JSON.stringify(times), pen, str(req.body.penReason, 200), Date.now());
  log(who(req), 'a enregistré des temps', 'times', c.id, `${g.name}, ${c.name}`);
  events.sync('times', 'admin');
  if (c.published) { events.sync('results'); }
  res.json({ ok: true });
}));

A.post('/comps/:id/publish', wrap((req, res) => {
  const c = compOr404(req.params.id, res); if (!c) return;
  const on = !!req.body.published;
  db.prepare('UPDATE competitions SET published = ? WHERE id = ?').run(on ? 1 : 0, c.id);
  if (on && !c.published) {
    for (const x of db.prepare('SELECT user_id FROM results WHERE comp = ?').all(c.id)) {
      const cat = catOf(c.id, x.user_id), board = leaderboard(c.id, cat);
      const pos = board.findIndex((y) => y.uid === x.user_id) + 1;
      notify(x.user_id, 'rk', 'Vos résultats sont publiés', pos ? `${c.name} : place ${pos} sur ${board.length}${cat ? ' en ' + cat : ''}` : c.name);
    }
  }
  log(who(req), on ? 'a publié les résultats' : 'a masqué les résultats', 'pubres', c.id, c.name);
  events.sync(['results', 'comps', 'me']);
  res.json({ ok: true });
}));

/* Admin account */
A.patch('/me', wrap((req, res) => {
  const name = str(req.body.name, 80);
  if (!name) return bad(res, 'Saisissez votre nom.');
  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, req.user.id);
  res.json({ ok: true });
}));

r.use('/admin', A);

/* Errors as JSON, in French */
r.use((err, _req, res, _next) => {
  const multer = require('multer');
  let code = err.status || (err.code === 'LIMIT_FILE_SIZE' ? 413 : err instanceof multer.MulterError || err.type === 'entity.parse.failed' ? 400 : 500);
  if (err.type === 'entity.too.large') code = 413;
  if (code >= 500) console.error(err);
  const msg = code === 413 ? 'Utilisez une photo de moins de 10 Mo'
    : code >= 500 ? "Une erreur s'est produite. Réessayez."
    : err instanceof multer.MulterError ? 'Envoi refusé : 50 photos au maximum, de moins de 10 Mo chacune.'
    : err.type === 'entity.parse.failed' ? 'Requête invalide.'
    : err.message;
  res.status(code).json({ error: msg });
});

module.exports = r;
