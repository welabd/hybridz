'use strict';
/* End-to-end API tests on a temporary database: npm test */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const os = require('os');
const fs = require('fs');
const path = require('path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hz-test-'));
process.env.NODE_ENV = 'test';
process.env.DATA_DIR = tmp;
process.env.DB_FILE = path.join(tmp, 'test.db');
process.env.UPLOAD_DIR = path.join(tmp, 'uploads');
process.env.ADMIN_EMAIL = 'admin@test.tn';
process.env.ADMIN_PASSWORD = 'admin-pass-123';
process.env.SEED_DEMO = 'true';
process.env.JWT_SECRET = 'test-secret';
process.env.SMTP_HOST = ''; // never send real email from the tests, even if .env has SMTP settings

const app = require('../server/index.js');
const { sent } = require('../server/mailer');
const { db } = require('../server/db');
let server, base, admin, wael, fresh;

const req = async (method, url, body, token, form) => {
  const h = {};
  if (token) h.Authorization = 'Bearer ' + token;
  if (body && !form) h['Content-Type'] = 'application/json';
  const r = await fetch(base + url, { method, headers: h, body: body ? (form ? body : JSON.stringify(body)) : undefined });
  const t = await r.text();
  let d; try { d = JSON.parse(t); } catch { d = t; }
  return { status: r.status, body: d };
};
const login = async (email, password, role) => (await req('POST', '/api/auth/login', { email, password, role })).body.token;
const lastCode = (email) => { const m = [...sent].reverse().find((x) => x.to === email); const c = m && m.text.match(/\b(\d{6})\b/); return c && c[1]; };
const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c63f8cfc0f01f0005000201a5d4a8b10000000049454e44ae426082', 'hex');

before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = 'http://127.0.0.1:' + server.address().port;
  admin = await login('admin@test.tn', 'admin-pass-123', 'admin');
  wael = await login('wael@demo.hybridz.tn', 'hybridz2026');
});
after(async () => {
  server.closeAllConnections?.();
  await new Promise((r) => server.close(r));
  db.close(); // Windows cannot delete an open database file
  try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* leftover temp folder is harmless */ }
});

test('guests get nothing but the look of the app', async () => {
  const r = await req('GET', '/api/state');
  assert.equal(r.status, 200);
  assert.equal(r.body.user, null);
  assert.equal(r.body.locked, true);
  for (const k of ['comps', 'svc', 'pkg', 'tst', 'faq', 'coach', 'site', 'myRegs']) assert.equal(r.body[k], undefined, `${k} must not be sent to guests`);
  assert.equal((await req('GET', '/api/admin/state')).status, 401);
  assert.equal((await fetch(base + '/api/events')).status, 401, 'live updates need an account');
});

test('a client cannot use admin endpoints or sign in to the admin app', async () => {
  assert.equal((await req('GET', '/api/admin/state', null, wael)).status, 403);
  assert.equal((await req('POST', '/api/auth/login', { email: 'wael@demo.hybridz.tn', password: 'hybridz2026', role: 'admin' })).status, 403);
});

test('sign-up: a 6-digit code by email activates the account and signs in', async () => {
  const s = await req('POST', '/api/auth/register', { name: 'New Athlete', email: 'New@Test.tn', phone: '+216 22 000 000', password: 'password123' });
  assert.equal(s.status, 200);
  assert.equal(s.body.verify, true);
  assert.equal(s.body.token, undefined, 'no session before the email is confirmed');
  const code = lastCode('new@test.tn');
  assert.match(code, /^\d{6}$/);
  const li = await req('POST', '/api/auth/login', { email: 'new@test.tn', password: 'password123' });
  assert.equal(li.status, 403);
  assert.equal(li.body.verify, true);
  const v = await req('POST', '/api/auth/verify', { email: 'new@test.tn', code });
  assert.equal(v.status, 200);
  fresh = v.body.token;
  const st = (await req('GET', '/api/state', null, fresh)).body;
  assert.equal(st.user.email, 'new@test.tn');
  assert.ok(st.comps.length >= 3, 'competitions are visible once signed in');
  assert.ok(st.notifications.some((n) => n.title === 'Bienvenue chez HYBRID Z'));
  assert.equal((await req('POST', '/api/auth/register', { name: 'X', email: 'new@test.tn', phone: '+216 22 000 000', password: 'password123' })).status, 409);
  assert.equal((await req('POST', '/api/auth/verify', { email: 'new@test.tn', code })).status, 409, 'a code works only once');
});

test('codes lock after 5 wrong tries; a new code works', async () => {
  await req('POST', '/api/auth/register', { name: 'Lock Test', email: 'lock@test.tn', phone: '+216 22 000 001', password: 'password123' });
  const good = lastCode('lock@test.tn');
  const wrong = good === '000000' ? '111111' : '000000';
  for (let i = 1; i <= 4; i++) assert.equal((await req('POST', '/api/auth/verify', { email: 'lock@test.tn', code: wrong })).body.code, 'wrong');
  assert.equal((await req('POST', '/api/auth/verify', { email: 'lock@test.tn', code: wrong })).body.code, 'locked');
  const after5 = await req('POST', '/api/auth/verify', { email: 'lock@test.tn', code: good });
  assert.equal(after5.status, 400, 'even the right code is refused once locked');
  assert.match(after5.body.error, /nouveau code/);
  sent.length = 0;
  await req('POST', '/api/auth/register', { name: 'Lock Test', email: 'lock@test.tn', phone: '+216 22 000 001', password: 'password123' });
  const next = lastCode('lock@test.tn');
  assert.equal((await req('POST', '/api/auth/verify', { email: 'lock@test.tn', code: next })).status, 200);
});

test('earlier reservations attach to an account only after its email is verified', async () => {
  db.prepare("INSERT INTO registrations (id, num, user_id, name, phone, email, comp, cat, total, status, at) VALUES ('HZ-9001', 9001, NULL, 'Old Booking', '+216 22 000 002', 'owner@test.tn', 'c4', 'HYBRID', 120, 'Pending', ?)").run(Date.now());
  await req('POST', '/api/auth/register', { name: 'Claimer', email: 'owner@test.tn', phone: '+216 22 000 002', password: 'password123' });
  assert.equal(db.prepare("SELECT user_id FROM registrations WHERE id = 'HZ-9001'").get().user_id, null, 'not attached before verification');
  const v = await req('POST', '/api/auth/verify', { email: 'owner@test.tn', code: lastCode('owner@test.tn') });
  const st = (await req('GET', '/api/state', null, v.body.token)).body;
  assert.ok(st.myRegs.some((r) => r.id === 'HZ-9001'), 'attached after verification');
});

test('forgot password: code by email, then a new password', async () => {
  const unknown = await req('POST', '/api/auth/forgot', { email: 'nobody@test.tn' });
  const known = await req('POST', '/api/auth/forgot', { email: 'new@test.tn' });
  assert.deepEqual(unknown.body, known.body, 'same answer whether the account exists or not');
  assert.equal(sent.filter((m) => m.to === 'nobody@test.tn').length, 0);
  const code = lastCode('new@test.tn');
  assert.equal((await req('POST', '/api/auth/reset', { email: 'new@test.tn', code: code === '000000' ? '111111' : '000000', password: 'brand-new-pass' })).status, 400);
  assert.equal((await req('POST', '/api/auth/reset', { email: 'new@test.tn', code, password: 'short' })).status, 400);
  const ok = await req('POST', '/api/auth/reset', { email: 'new@test.tn', code, password: 'brand-new-pass' });
  assert.equal(ok.status, 200);
  assert.ok(ok.body.token);
  assert.equal((await req('POST', '/api/auth/login', { email: 'new@test.tn', password: 'password123' })).status, 401);
  fresh = await login('new@test.tn', 'brand-new-pass');
  assert.ok(fresh);
});

test('reserve, no duplicate, admin marks paid, client is notified', async () => {
  const r = await req('POST', '/api/registrations', { comp: 'c3', name: 'New Athlete', email: 'new@test.tn', phone: '+216 22 000 000', cat: 'HYBRID', photo: true }, fresh);
  assert.equal(r.status, 200);
  assert.equal(r.body.total, 145);
  const dup = await req('POST', '/api/registrations', { comp: 'c3', name: 'New Athlete', email: 'new@test.tn', phone: '+216 22 000 000', cat: 'HYBRID' }, fresh);
  assert.equal(dup.status, 409);
  const closed = await req('POST', '/api/registrations', { comp: 'c4', name: 'New Athlete', email: 'new@test.tn', phone: '+216 22 000 000', cat: 'HYBRID' }, fresh);
  assert.equal(closed.status, 400, 'Upcoming competitions are not open yet');
  assert.match(closed.body.error, /inscriptions/i);
  assert.ok(sent.some((m) => m.to === 'new@test.tn' && m.subject.startsWith('Réservation')), 'confirmation email');

  assert.equal((await req('POST', `/api/admin/registrations/${r.body.id}/status`, { status: 'Paid' }, admin)).status, 200);
  const st = (await req('GET', '/api/state', null, fresh)).body;
  assert.equal(st.myRegs.find((x) => x.id === r.body.id).status, 'Paid');
  assert.ok(st.notifications.some((n) => n.title === 'Paiement reçu'));
});

test('chat opens only after the coaching request is accepted; photos stay private', async () => {
  const q = await req('POST', '/api/requests', { name: 'New Athlete', phone: '+216 22 000 000', email: 'new@test.tn', svc: 'Coaching mensuel' }, fresh);
  assert.equal(q.status, 200);
  assert.equal((await req('POST', '/api/chat/messages', { text: 'hi' }, fresh)).status, 403);
  await req('PUT', '/api/admin/requests/' + q.body.id, { status: 'Confirmed' }, admin);
  const st = (await req('GET', '/api/state', null, fresh)).body;
  assert.equal(st.chat.eligible, true);
  assert.equal(st.chat.msgs.length, 1, 'coach welcome message');
  const f = new FormData(); f.append('text', 'Bonjour coach'); f.append('file', new Blob([png], { type: 'image/png' }), 'a.png');
  assert.equal((await req('POST', '/api/chat/messages', f, fresh, true)).status, 200);
  const a = (await req('GET', '/api/admin/state', null, admin)).body;
  const t = a.threads.find((x) => x.name === 'New Athlete');
  assert.equal(t.msgs.length, 2);
  assert.ok(t.msgs[1].img.startsWith('/api/files/'));
  const img = t.msgs[1].img;
  assert.equal((await fetch(base + img + '?token=' + fresh)).status, 200);
  assert.equal((await fetch(base + img + '?token=' + admin)).status, 200);
  assert.equal((await fetch(base + img + '?token=' + wael)).status, 404);
  assert.equal((await fetch(base + img)).status, 404);
});

test('a burst of coach messages makes one notification, cleared when the chat is read', async () => {
  const me = (await req('GET', '/api/admin/state', null, admin)).body.clients.find((c) => c.email === 'new@test.tn');
  for (const text of ['Un', 'Deux', 'Trois']) assert.equal((await req('POST', `/api/chat/${me.id}/messages`, { text }, admin)).status, 200);
  let st = (await req('GET', '/api/state', null, fresh)).body;
  const chatNotes = st.notifications.filter((n) => n.kind === 'chat');
  assert.equal(chatNotes.length, 1);
  assert.equal(chatNotes[0].title, '3 nouveaux messages de votre coach');
  assert.equal(chatNotes[0].body, 'Trois');
  assert.equal(st.chat.unread, 4, 'the 3 messages plus the automatic welcome message');
  await req('POST', '/api/chat/seen', {}, fresh);
  st = (await req('GET', '/api/state', null, fresh)).body;
  assert.equal(st.chat.unread, 0);
  assert.ok(st.notifications.filter((n) => n.kind === 'chat').every((n) => n.read));
});

test('race photos stay locked until the photography reservation is paid', async () => {
  const st = (await req('GET', '/api/state', null, wael)).body;
  assert.equal(st.gallery.photos.length, 4, 'paid challenge #2 photos visible');
  const reg = st.myRegs.find((r) => r.comp === 'c3');
  assert.equal(reg.status, 'Pending');
  const me = (await req('GET', '/api/admin/state', null, admin)).body.clients.find((c) => c.email === 'wael@demo.hybridz.tn');
  const f = new FormData(); f.append('comp', 'c3'); f.append('files', new Blob([png], { type: 'image/png' }), 'p.png'); f.append('files', new Blob([png], { type: 'image/png' }), 'q.png');
  const up = await req('POST', `/api/admin/clients/${me.id}/photos`, f, admin, true);
  assert.equal(up.status, 200);
  assert.equal(up.body.count, 2);
  let g = (await req('GET', '/api/state', null, wael)).body.gallery;
  assert.equal(g.photos.length, 4); assert.equal(g.waiting, 2);
  await req('POST', `/api/admin/registrations/${reg.id}/status`, { status: 'Paid' }, admin);
  g = (await req('GET', '/api/state', null, wael)).body.gallery;
  assert.equal(g.photos.length, 6); assert.equal(g.waiting, 0);
  const sf = new FormData(); sf.append('comp', 'c4'); sf.append('files', new Blob([png], { type: 'image/png' }), 'p.png');
  assert.equal((await req('POST', `/api/admin/clients/${me.id}/photos`, sf, admin, true)).status, 400, 'only for clients who bought photography');
});

test('fake images are rejected', async () => {
  const f = new FormData(); f.append('file', new Blob(['<script>alert(1)</script>'], { type: 'image/png' }), 'x.png');
  const r = await req('POST', '/api/admin/upload', f, admin, true);
  assert.equal(r.status, 400);
  assert.match(r.body.error, /image/);
});

test('timing, ranking and publishing', async () => {
  const a = (await req('GET', '/api/admin/state', null, admin)).body;
  const acts = a.acts.c3, me = a.clients.find((c) => c.email === 'new@test.tn');
  const times = Object.fromEntries(acts.map((x) => [x.id, 240]));
  assert.equal((await req('PUT', `/api/admin/results/c3/${me.id}`, { times, pen: 10 }, admin)).status, 200);
  let st = (await req('GET', '/api/state', null, fresh)).body;
  assert.equal(st.results.length, 0, 'hidden until published');
  await req('POST', '/api/admin/comps/c3/publish', { published: true }, admin);
  st = (await req('GET', '/api/state', null, fresh)).body;
  assert.equal(st.results.length, 1);
  assert.equal(st.results[0].board[0].s, 240 * acts.length + 10);
  assert.ok(st.results[0].board[0].me);
  assert.equal(st.results[0].board[0].email, undefined, 'leaderboard does not leak contact details');
  assert.ok(st.notifications.some((n) => n.title === 'Vos résultats sont publiés'));

  // Rankings are per category: Wael (HYROX Individuel) is not ranked with the HYBRID athlete.
  const w = a.clients.find((c) => c.email === 'wael@demo.hybridz.tn');
  await req('PUT', `/api/admin/results/c3/${w.id}`, { times: Object.fromEntries(acts.map((x) => [x.id, 200])) }, admin);
  st = (await req('GET', '/api/state', null, fresh)).body;
  assert.equal(st.results[0].cat, 'HYBRID');
  assert.equal(st.results[0].board.length, 1, 'only the HYBRID category');
  const ws = (await req('GET', '/api/state', null, wael)).body.results.find((x) => x.id === 'c3');
  assert.equal(ws.cat, 'HYROX Individuel');
  assert.ok(ws.board.every((x) => x.n !== 'New Athlete'));
});

test('registrations close automatically at the start time, then the competition is completed', async () => {
  const { startsAt, autoClose } = require('../server/schedule');
  assert.equal(new Date(startsAt('2026-11-28', '08:00')).toISOString(), '2026-11-28T07:00:00.000Z', '08:00 in Tunis is 07:00 UTC');
  // date and time as the organizer would type them in Tunisia, `h` hours from now
  const tunis = (h) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Tunis', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(Date.now() + h * 3600e3)).map((x) => [x.type, x.value])); return [`${p.year}-${p.month}-${p.day}`, `${p.hour}:${p.minute}`]; };
  const mk = async ([date, time]) => (await req('POST', '/api/admin/c/comps', { name: 'Auto ' + date + time, status: 'Open', date, time, cats: 'HYROX Homme', price: 50 }, admin)).body.id;
  const future = await mk(tunis(120)), started = await mk(tunis(-2)), old = await mk(tunis(-72));
  const comps = Object.fromEntries((await req('GET', '/api/admin/state', null, admin)).body.comps.map((c) => [c.id, c.status]));
  assert.equal(comps[future], 'Open');
  assert.equal(comps[started], 'Closed', 'started today: registrations closed');
  assert.equal(comps[old], 'Completed', 'more than a day ago: completed');
  const late = await req('POST', '/api/registrations', { comp: started, name: 'New Athlete', email: 'new@test.tn', phone: '+216 22 000 000', cat: 'HYROX Homme' }, fresh);
  assert.equal(late.status, 400);
  assert.match(late.body.error, /fermées/);
  // the timer closes a competition whose start time passes while it is open
  db.prepare("UPDATE competitions SET status = 'Open' WHERE id = ?").run(started);
  assert.equal(autoClose(), 1);
});

test('a competition becomes Full at capacity and reopens when a place is freed', async () => {
  const day = new Date(Date.now() + 12 * 864e5).toISOString().slice(0, 10);
  const id = (await req('POST', '/api/admin/c/comps', { name: 'Petite course', status: 'Open', date: day, time: '09:00', cats: 'HYROX Homme', price: 40, cap: 1 }, admin)).body.id;
  const r = await req('POST', '/api/registrations', { comp: id, name: 'New Athlete', email: 'new@test.tn', phone: '+216 22 000 000', cat: 'HYROX Homme' }, fresh);
  assert.equal(r.status, 200);
  const status = async () => (await req('GET', '/api/admin/state', null, admin)).body.comps.find((c) => c.id === id).status;
  assert.equal(await status(), 'Full');
  const other = await req('POST', '/api/registrations', { comp: id, name: 'Wael', email: 'wael@demo.hybridz.tn', phone: '+216 98 765 432', cat: 'HYROX Homme' }, wael);
  assert.equal(other.status, 400);
  await req('POST', `/api/admin/registrations/${r.body.id}/status`, { status: 'Cancelled' }, admin);
  assert.equal(await status(), 'Open');
});

test('admin can delete a client account; old unconfirmed sign-ups are cleaned up', async () => {
  await req('POST', '/api/auth/register', { name: 'To Delete', email: 'todelete@test.tn', phone: '+216 22 000 004', password: 'password123' });
  const v = await req('POST', '/api/auth/verify', { email: 'todelete@test.tn', code: lastCode('todelete@test.tn') });
  const c = (await req('GET', '/api/admin/state', null, admin)).body.clients.find((x) => x.email === 'todelete@test.tn');
  assert.equal((await req('DELETE', '/api/admin/clients/' + c.id, null, wael)).status, 403);
  assert.equal((await req('DELETE', '/api/admin/clients/' + c.id, null, admin)).status, 200);
  assert.equal((await req('GET', '/api/state', null, v.body.token)).status, 401, 'the deleted account is signed out');

  await req('POST', '/api/auth/register', { name: 'Spam', email: 'spam@test.tn', phone: '+216 22 000 005', password: 'password123' });
  const { cleanUnverified } = require('../server/schedule');
  assert.equal(cleanUnverified(), 0, 'a fresh sign-up is kept');
  assert.equal(cleanUnverified(Date.now() + 8 * 864e5), 1, 'removed after 7 days without confirmation');
  assert.ok(!db.prepare("SELECT 1 FROM users WHERE email = 'spam@test.tn'").get());
});

test('doubles categories need the partner name', async () => {
  const day = new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10);
  const id = (await req('POST', '/api/admin/c/comps', { name: 'Doubles test', status: 'Open', date: day, time: '09:00', cats: 'HYROX Femme, HYROX Double Mixte', price: 80 }, admin)).body.id;
  const base = { comp: id, name: 'New Athlete', email: 'new@test.tn', phone: '+216 22 000 000', cat: 'HYROX Double Mixte' };
  const no = await req('POST', '/api/registrations', base, fresh);
  assert.equal(no.status, 400);
  assert.match(no.body.error, /partenaire/);
  assert.equal((await req('POST', '/api/registrations', { ...base, partner: 'Sarra Mansour' }, fresh)).status, 200);
  const g = (await req('GET', '/api/admin/state', null, admin)).body.regs.find((r) => r.comp === id);
  assert.equal(g.partner, 'Sarra Mansour');
});

test('content manager: create, hide, reorder, delete', async () => {
  const c = await req('POST', '/api/admin/c/faq', { q: 'Y a-t-il un parking ?', a: 'Oui.' }, admin);
  assert.equal(c.status, 200);
  let pub = (await req('GET', '/api/state', null, fresh)).body.faq;
  assert.ok(pub.some((x) => x.q === 'Y a-t-il un parking ?'));
  await req('PUT', '/api/admin/c/faq/' + c.body.id, { on: false }, admin);
  pub = (await req('GET', '/api/state', null, fresh)).body.faq;
  assert.ok(!pub.some((x) => x.q === 'Y a-t-il un parking ?'));
  assert.equal((await req('DELETE', '/api/admin/c/comps/c3', null, admin)).status, 409, 'cannot delete a competition with reservations');
  assert.equal((await req('DELETE', '/api/admin/c/faq/' + c.body.id, null, admin)).status, 200);
  assert.equal((await req('PUT', '/api/admin/c/comps/c3', { status: 'Nope' }, admin)).status, 400);
});

test('CSV export needs the admin, in French, filterable by competition', async () => {
  assert.equal((await fetch(base + '/api/admin/export/registrations.csv')).status, 401);
  const r = await fetch(base + '/api/admin/export/registrations.csv?token=' + admin);
  assert.equal(r.status, 200);
  const all = await r.text();
  assert.match(all, /"Référence";"Nom"/);
  const one = await (await fetch(base + '/api/admin/export/registrations.csv?comp=c5&token=' + admin)).text();
  assert.ok(one.split('\r\n').length < all.split('\r\n').length);
  assert.ok(!one.includes('Challenge #3'));
});

test('admin can confirm an email manually; demo content is in French', async () => {
  await req('POST', '/api/auth/register', { name: 'No Mail', email: 'nomail@test.tn', phone: '+216 22 000 003', password: 'password123' });
  let c = (await req('GET', '/api/admin/state', null, admin)).body.clients.find((x) => x.email === 'nomail@test.tn');
  assert.equal(c.verified, false);
  assert.equal((await req('POST', `/api/admin/clients/${c.id}/verify`, {}, wael)).status, 403);
  assert.equal((await req('POST', `/api/admin/clients/${c.id}/verify`, {}, admin)).status, 200);
  c = (await req('GET', '/api/admin/state', null, admin)).body.clients.find((x) => x.email === 'nomail@test.tn');
  assert.equal(c.verified, true);
  assert.ok(await login('nomail@test.tn', 'password123'), 'can sign in after manual confirmation');

  const st = (await req('GET', '/api/state', null, wael)).body;
  assert.ok(st.pkg.some((p) => p.name === 'Coaching mensuel'));
  assert.equal(st.site.heroA, 'Repoussez vos');
  assert.ok(st.faq.some((f) => f.q === 'Comment se passe le paiement ?'));
  assert.ok(st.comps.find((x) => x.id === 'c3').cats.includes('HYROX Individuel'));
  assert.ok(st.chat.msgs[0].t.startsWith('Bonjour Wael'));
});
