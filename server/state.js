'use strict';
/* Builds the data each app needs, using the field names the UI works with. */
const { db, getSetting, parseTimes, leaderboard, chatEligible } = require('./db');

const fileUrl = (name) => (name ? '/api/files/' + name : '');

const comp = (r) => ({
  id: r.id, name: r.name, status: r.status, date: r.date, time: r.time, place: r.place, price: r.price,
  photo: r.photo, cap: r.cap, cats: r.cats, desc: r.descr, img: r.img, cls: r.cls, on: !!r.visible, published: !!r.published,
});
const reg = (r) => ({
  id: r.id, userId: r.user_id, name: r.name, phone: r.phone, email: r.email, comp: r.comp, cat: r.cat, partner: r.partner || '',
  photo: !!r.photo, total: r.total, status: r.status, at: r.at, paidAt: r.paid_at,
});
const svc = (r) => ({ id: r.id, name: r.name, desc: r.descr, img: r.img, on: !!r.visible });
const pkg = (r) => ({ id: r.id, name: r.name, desc: r.descr, price: r.price, sess: r.sess, dur: r.dur, mode: r.mode, inc: r.inc, img: r.img, on: !!r.visible });
const tst = (r) => ({ id: r.id, name: r.name, text: r.text, stars: r.stars, img: r.img, on: !!r.visible });
const faq = (r) => ({ id: r.id, q: r.q, a: r.a, on: !!r.visible });
const req = (r) => ({ id: r.id, userId: r.user_id, name: r.name, phone: r.phone, email: r.email, svc: r.svc, date: r.date, time: r.time, msg: r.msg, status: r.status, pay: r.pay, notes: r.notes, at: r.at });
const msg = (m) => ({ id: m.id, from: m.sender, t: m.text, img: fileUrl(m.img), at: m.at, seen: m.seen });
const act = (a) => ({ id: a.id, name: a.name, target: a.target, type: a.type });

const DEFAULT_SITE = { heroA: 'Repoussez vos', heroB: 'limites.', sub: 'HYROX • HYBRID • CROSSFIT', cta: 'Voir les compétitions', cTitle: 'Vos objectifs. Votre plan. Votre performance.', phone: '', email: '', address: '', ig: '', heroImg: '', coachImg: '' };
const DEFAULT_COACH = { name: 'Coach', title: '', bio: '', quals: '', exp: '', spec: '', ig: '', img: '' };

function publicState() {
  const comps = db.prepare('SELECT * FROM competitions WHERE visible = 1 ORDER BY sort, date').all().map(comp);
  const counts = Object.fromEntries(db.prepare("SELECT comp, COUNT(*) n FROM registrations WHERE status != 'Cancelled' GROUP BY comp").all().map((r) => [r.comp, r.n]));
  comps.forEach((c) => { c.reserved = counts[c.id] || 0; });
  return {
    site: { ...DEFAULT_SITE, ...getSetting('site', {}) },
    coach: { ...DEFAULT_COACH, ...getSetting('coach', {}) },
    theme: getSetting('theme', 'dark'),
    media: getSetting('media', {}),
    comps,
    svc: db.prepare('SELECT * FROM services WHERE visible = 1 ORDER BY sort').all().map(svc),
    pkg: db.prepare('SELECT * FROM packages WHERE visible = 1 ORDER BY sort').all().map(pkg),
    tst: db.prepare('SELECT * FROM testimonials WHERE visible = 1 ORDER BY sort').all().map(tst),
    faq: db.prepare('SELECT * FROM faqs WHERE visible = 1 ORDER BY sort').all().map(faq),
  };
}

function chatGate(userId) {
  const q = db.prepare('SELECT status FROM requests WHERE user_id = ? ORDER BY at DESC').all(userId);
  if (!q.length) return 'Demandez un coaching privé pour débloquer le chat';
  if (q.some((r) => r.status === 'New Request')) return 'Il s’ouvre dès que votre demande est acceptée';
  return 'Votre dernière demande a été annulée. Envoyez une nouvelle demande.';
}

function clientState(user) {
  const s = publicState();
  const id = user.id;
  const u = db.prepare('SELECT id, name, email, phone, avatar, created_at FROM users WHERE id = ?').get(id);
  const myRegs = db.prepare('SELECT * FROM registrations WHERE user_id = ? ORDER BY at DESC').all(id).map(reg);
  const myReqs = db.prepare('SELECT * FROM requests WHERE user_id = ? ORDER BY at DESC').all(id).map(req);

  // Photos are visible per competition once the photography add-on of that competition is paid.
  const paidComps = new Set(myRegs.filter((r) => r.photo && r.status === 'Paid').map((r) => r.comp));
  const allPhotos = db.prepare('SELECT * FROM client_photos WHERE user_id = ? ORDER BY at').all(id);
  const photos = allPhotos.filter((p) => paidComps.has(p.comp)).map((p) => ({ id: p.id, comp: p.comp, img: fileUrl(p.file), at: p.at }));
  const bought = myRegs.some((r) => r.photo && r.status !== 'Cancelled');

  // Results: every published competition where this athlete has at least one time.
  const res = db.prepare(`SELECT c.*, r.times, r.pen FROM results r JOIN competitions c ON c.id = r.comp
    WHERE r.user_id = ? AND c.published = 1 ORDER BY c.date DESC`).all(id);
  const results = [];
  for (const r of res) {
    const times = parseTimes(r.times);
    if (!Object.keys(times).length) continue;
    const acts = db.prepare('SELECT * FROM activities WHERE comp = ? ORDER BY sort').all(r.id).map(act);
    // Ranked within the athlete's own category (men, women, doubles... are separate rankings).
    const cat = (myRegs.find((g) => g.comp === r.id && g.status !== 'Cancelled') || {}).cat;
    const board = leaderboard(r.id, cat).map((x) => ({ n: x.n, s: x.s, me: x.uid === id }));
    results.push({ id: r.id, name: r.name, date: r.date, cat: cat || '', acts, mine: { ...times, pen: r.pen || 0 }, board });
  }

  const eligible = chatEligible(id);
  const msgs = eligible ? db.prepare('SELECT * FROM messages WHERE client_id = ? ORDER BY at, id').all(id).map(msg) : [];
  return {
    ...s,
    user: { id: u.id, name: u.name, email: u.email, phone: u.phone, avatar: fileUrl(u.avatar), since: u.created_at },
    myRegs, myReqs,
    gallery: { bought, paid: paidComps.size > 0, waiting: allPhotos.length - photos.length, photos },
    results,
    notifications: db.prepare('SELECT id, icon, title, body, at, read, kind FROM notifications WHERE user_id = ? ORDER BY at DESC LIMIT 50').all(id),
    chat: { eligible, gate: eligible ? '' : chatGate(id), msgs, unread: msgs.filter((m) => m.from === 'a' && !m.seen).length },
  };
}

function adminState(user) {
  const comps = db.prepare('SELECT * FROM competitions ORDER BY sort, date').all().map(comp);
  const acts = {};
  for (const a of db.prepare('SELECT * FROM activities ORDER BY sort').all()) (acts[a.comp] = acts[a.comp] || []).push(act(a));
  const times = {};
  for (const r of db.prepare('SELECT * FROM results').all()) {
    (times[r.comp] = times[r.comp] || {})[r.user_id] = { ...parseTimes(r.times), ...(r.pen ? { pen: r.pen } : {}), penReason: r.pen_reason };
  }
  const users = db.prepare("SELECT id, name, email, phone, avatar, notes, created_at, verified FROM users WHERE role = 'client' ORDER BY name").all()
    .map((u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, avatar: fileUrl(u.avatar), notes: u.notes, since: u.created_at, verified: !!u.verified }));
  const elig = new Set(db.prepare(`SELECT DISTINCT user_id FROM requests WHERE status IN ('Pending Confirmation','Confirmed','Completed')`).all().map((r) => r.user_id));
  const threads = [];
  for (const u of users) {
    if (!elig.has(u.id)) continue;
    const msgs = db.prepare('SELECT * FROM messages WHERE client_id = ? ORDER BY at, id').all(u.id).map(msg);
    threads.push({ id: u.id, name: u.name, avatar: u.avatar, last: msgs.length ? msgs[msgs.length - 1].at : 0, msgs });
  }
  return {
    admin: { id: user.id, name: user.name, email: user.email },
    site: { ...DEFAULT_SITE, ...getSetting('site', {}) },
    coach: { ...DEFAULT_COACH, ...getSetting('coach', {}) },
    theme: getSetting('theme', 'dark'),
    media: getSetting('media', {}),
    comps,
    regs: db.prepare('SELECT * FROM registrations ORDER BY at DESC').all().map(reg),
    svc: db.prepare('SELECT * FROM services ORDER BY sort').all().map(svc),
    pkg: db.prepare('SELECT * FROM packages ORDER BY sort').all().map(pkg),
    tst: db.prepare('SELECT * FROM testimonials ORDER BY sort').all().map(tst),
    faq: db.prepare('SELECT * FROM faqs ORDER BY sort').all().map(faq),
    req: db.prepare('SELECT * FROM requests ORDER BY at DESC').all().map(req),
    clients: users,
    chatIds: [...elig],
    threads,
    cphotos: db.prepare('SELECT * FROM client_photos ORDER BY at').all().map((p) => ({ id: p.id, client: p.user_id, comp: p.comp, img: fileUrl(p.file), at: p.at })),
    acts, times,
    log: db.prepare('SELECT * FROM audit_log ORDER BY at DESC LIMIT 300').all().map((l) => ({ t: l.at, who: l.who, a: l.action, k: l.entity, id: l.entity_id, n: l.label })),
  };
}

module.exports = { publicState, clientState, adminState, fileUrl, comp, reg, req };
