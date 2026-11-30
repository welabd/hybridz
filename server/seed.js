'use strict';
/* Admin account and demo content (the same content as the prototype, plus one finished challenge with published results). */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('./config');
const { db, setSetting, uid, nextRegNum } = require('./db');
const { hash } = require('./auth');

const DAY = 864e5;
const DEMO_PASSWORD = 'hybridz2026';

function ensureAdmin() {
  if (db.prepare("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1").get()) return;
  if (process.env.NODE_ENV === 'production' && !process.env.ADMIN_PASSWORD) {
    console.error('Set ADMIN_PASSWORD (and ADMIN_EMAIL) before the first start in production.');
    process.exit(1);
  }
  db.prepare('INSERT INTO users (role, name, email, phone, password_hash, created_at) VALUES (?,?,?,?,?,?)')
    .run('admin', config.adminName, config.adminEmail.toLowerCase(), '', hash(config.adminPassword), Date.now());
  console.log(`Admin account created: ${config.adminEmail}`);
  if (!process.env.ADMIN_PASSWORD) console.log(`  Default password: ${config.adminPassword}  (set ADMIN_PASSWORD in .env, or change it in the admin app)`);
}

function seedDemo() {
  const n = Date.now(), pw = hash(DEMO_PASSWORD);
  const user = (name, email, phone) => {
    const ex = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (ex) return ex.id;
    return db.prepare('INSERT INTO users (role, name, email, phone, password_hash, created_at) VALUES (?,?,?,?,?,?)')
      .run('client', name, email, phone, pw, n - 120 * DAY).lastInsertRowid;
  };
  const addReg = (uidv, name, phone, email, comp, cat, photo, total, status, at, paidAt) => {
    const num = nextRegNum();
    db.prepare('INSERT INTO registrations (id, num, user_id, name, phone, email, comp, cat, photo, total, status, at, paid_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run('HZ-' + num, num, uidv, name, phone, email, comp, cat, photo ? 1 : 0, total, status, at, paidAt);
  };

  // Dates relative to today, so the demo always has a finished challenge, an open one and upcoming ones.
  const dd = (days) => { const d = new Date(n + days * DAY); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  db.transaction(() => {
    /* Competitions */
    const C = db.prepare('INSERT INTO competitions (id, name, status, date, time, place, price, photo, cap, cats, descr, cls, visible, published, sort) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
    C.run('c2', 'HYBRID Z Challenge #2', 'Completed', dd(-45), '08:00', 'Tunis Arena', 110, 25, 300, 'HYROX Individual, HYBRID', 'Our autumn edition. Results are published.', 'p1', 1, 1, 0);
    C.run('c3', 'HYBRID Z Challenge #3', 'Open', dd(24), '08:00', 'Tunis Arena', 120, 25, 500, 'HYROX Individual, HYROX Doubles, HYBRID, CROSSFIT', 'The ultimate challenge for all athletes. Push your limits in an exceptional atmosphere.', 'p3', 1, 0, 1);
    C.run('c4', 'HYBRID Z Challenge #4', 'Upcoming', dd(80), '08:00', 'Sousse', 120, 25, 400, 'HYROX Individual, HYBRID', 'Our winter edition on the coast.', 'p2', 1, 0, 2);
    C.run('c5', 'HYBRID Z Challenge #5', 'Upcoming', dd(130), '08:00', 'Hammamet', 130, 25, 400, 'HYROX Individual, CROSSFIT', 'The spring finale in Hammamet.', 'p4', 1, 0, 3);
    const CI = { c3: 120, c4: 120, c5: 130 };

    /* Demo athlete you can sign in with */
    const wael = user('Wael Abdelkefi', 'wael@demo.hybridz.tn', '+216 98 765 432');

    /* 24 reservations, like the prototype */
    const FN = 'Amira|Karim|Sarra|Rami|Nour|Hedi|Yasmine|Wael|Ines|Omar|Lina|Sami'.split('|'), LN = 'Trabelsi|Jebali|Mansour|Gharbi|Khelifi|Saidi|Dridi|Ben Ali'.split('|');
    const athletes = [];
    for (let i = 0; i < 24; i++) {
      const c = ['c3', 'c4', 'c5'][i % 3], ph = i % 3 === 0, at = n - (i * 3.5 + 1) * DAY, pd = i % 4 !== 1;
      const name = FN[i % 12] + ' ' + LN[(i * 5) % 8], email = `athlete${i}@demo.hybridz.tn`, phone = '+216 20 000 ' + (100 + i);
      const id = user(name, email, phone);
      athletes.push({ id, name, email, phone });
      addReg(id, name, phone, email, c, i % 2 ? 'HYBRID' : 'HYROX Individual', ph, CI[c] + (ph ? 25 : 0), pd ? 'Paid' : 'Pending', at, pd ? at + DAY : 0);
    }
    addReg(wael, 'Wael Abdelkefi', '+216 98 765 432', 'wael@demo.hybridz.tn', 'c3', 'HYROX Individual', true, 145, 'Pending', n - 2 * DAY, 0);

    /* Finished challenge #2 with times */
    const A = db.prepare('INSERT INTO activities (id, comp, name, target, type, sort) VALUES (?,?,?,?,?,?)');
    const ST = [['SkiErg', '1,000 m'], ['Sled Push', '50 m'], ['Sled Pull', '50 m'], ['Burpee Broad Jumps', '80 m'], ['Rowing', '1,000 m'], ['Farmers Carry', '200 m'], ['Sandbag Lunges', '100 m'], ['Wall Balls', '100 reps']];
    const acts = []; let s = 0;
    ST.forEach((x, i) => { const r = uid('a'), t = uid('a'); A.run(r, 'c2', 'KM ' + (i + 1), '1 km', 'run', ++s); A.run(t, 'c2', x[0], x[1], 'station', ++s); acts.push([r, 'run', i], [t, 'st', i]); });
    const RUN = [292, 301, 303, 310, 306, 318, 325, 312], STA = [235, 142, 214, 305, 252, 118, 272, 360];
    const field = [[wael, 'Wael Abdelkefi', 1]].concat(athletes.slice(0, 9).map((a, i) => [a.id, a.name, [0.96, 1.02, 1.05, 0.98, 1.08, 1.11, 1.04, 1.15, 0.99][i]]));
    const R = db.prepare('INSERT INTO results (comp, user_id, times, pen, updated_at) VALUES (?,?,?,?,?)');
    field.forEach(([id, name, f], k) => {
      const a = athletes.find((x) => x.id === id) || { email: 'wael@demo.hybridz.tn', phone: '+216 98 765 432' };
      const at = n - 70 * DAY + k * 3600e3;
      addReg(id, name, a.phone, a.email, 'c2', k % 3 ? 'HYBRID' : 'HYROX Individual', id === wael, 110 + (id === wael ? 25 : 0), 'Paid', at, at + DAY);
      const t = {};
      acts.forEach(([aid, type, i]) => { t[aid] = Math.round((type === 'run' ? RUN[i] : STA[i]) * f * (1 + ((i * 7 + k * 3) % 5 - 2) / 100)); });
      R.run('c2', id, JSON.stringify(t), id === wael ? 0 : (k === 4 ? 30 : 0), n);
    });
    /* Challenge #3 uses the HYROX format too */
    ST.forEach((x, i) => { A.run(uid('a'), 'c3', 'KM ' + (i + 1), '1 km', 'run', 2 * i + 1); A.run(uid('a'), 'c3', x[0], x[1], 'station', 2 * i + 2); });

    /* Race photos already delivered to Wael for challenge #2 (copies of the demo pictures) */
    const PRIV = path.join(config.uploadDir, 'private');
    fs.mkdirSync(PRIV, { recursive: true });
    for (const p of ['p1', 'p3', 'p4', 'p2']) {
      const name = crypto.randomBytes(16).toString('hex') + '.jpg';
      fs.copyFileSync(path.join(config.root, 'public', 'assets', p + '.jpg'), path.join(PRIV, name));
      db.prepare('INSERT INTO files (name, user_id, kind, mime, at) VALUES (?,?,?,?,?)').run(name, wael, 'photo', 'image/jpeg', n);
      db.prepare('INSERT INTO client_photos (user_id, comp, file, at) VALUES (?,?,?,?)').run(wael, 'c2', name, n);
    }

    /* Coaching content */
    const SV = db.prepare('INSERT INTO services (id, name, descr, sort) VALUES (?,?,?,?)');
    'Personal Training|Strength & Conditioning|HYROX Preparation|HYBRID Training|CROSSFIT Preparation|Weight Loss & Body Transformation|Performance Improvement|Custom Training Programs'
      .split('|').forEach((x, i) => SV.run('s' + i, x, 'A plan built around your level, your schedule and your goal.', i));
    const PK = db.prepare('INSERT INTO packages (id, name, descr, price, sess, dur, mode, inc, sort) VALUES (?,?,?,?,?,?,?,?,?)');
    [['Individual Coaching', 'One-to-one sessions tailored to your goals.', 90, 1, 'Per session', 'Pay in person', 'Technique review, Personal plan'],
      ['Monthly Coaching', 'A full month of structured training and follow-up.', 320, 12, '30 days', 'Deposit in person', '12 sessions, Weekly check-in, Nutrition guidance'],
      ['Premium Coaching', 'Our complete performance program with priority support.', 550, 24, '60 days', 'Pay in person', '24 sessions, Race preparation, Direct coach access'],
      ['Online Coaching', 'Remote programming and weekly video feedback.', 180, 0, 'Monthly', 'Confirm first, then pay in person', 'Custom program, Video feedback, Chat support']]
      .forEach((a, i) => PK.run('p' + i, ...a, i));
    const TS = db.prepare('INSERT INTO testimonials (id, name, text, stars, sort) VALUES (?,?,?,?,?)');
    TS.run('t0', 'Amira T.', 'The plan was clear and I finished my first HYROX stronger than I expected.', 5, 0);
    TS.run('t1', 'Karim J.', 'Mohamed adjusts everything to my week. My pace improved in two months.', 5, 1);
    const FQ = db.prepare('INSERT INTO faqs (id, q, a, sort) VALUES (?,?,?,?)');
    FQ.run('f0', 'How does payment work?', 'You reserve online and pay in person. Your booking is confirmed once the coach records your payment.', 0);
    FQ.run('f1', 'Do I need experience?', 'No. Every program is built for your current level.', 1);
    FQ.run('f2', 'Can I train online?', 'Yes. Online coaching includes weekly video feedback.', 2);

    setSetting('coach', { name: 'Mohamed', title: 'Head coach, HYBRID Z', bio: 'I help athletes train smarter for HYROX, hybrid and CrossFit competitions, from first race to podium.', quals: 'Certified strength and conditioning coach', exp: '8+ years of coaching', spec: 'HYROX, Strength, Conditioning', ig: '', img: '' });
    setSetting('site', { heroA: 'Push your', heroB: 'limits.', sub: 'HYROX • HYBRID • CROSSFIT', cta: 'Explore competitions', cTitle: 'Your goals. Your plan. Your performance.', phone: '+216 98 000 000', email: 'contact@hybridz.tn', address: 'Tunis Arena, Tunis', ig: '', heroImg: '' });
    setSetting('theme', 'dark');
    setSetting('media', {});

    /* Coaching requests and private chats */
    const sami = user('Sami Ouertani', 'sami@demo.hybridz.tn', '+216 22 111 222'), lina = user('Lina Chebbi', 'lina@demo.hybridz.tn', '+216 55 333 444');
    const RQ = db.prepare('INSERT INTO requests (id, user_id, name, phone, email, svc, date, time, msg, status, pay, at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
    RQ.run('q0', sami, 'Sami Ouertani', '+216 22 111 222', 'sami@demo.hybridz.tn', 'HYROX Preparation', dd(3), '18:00', 'I want to prepare for the March race.', 'Confirmed', 'Pending', n);
    RQ.run('q1', lina, 'Lina Chebbi', '+216 55 333 444', 'lina@demo.hybridz.tn', 'Monthly Coaching', dd(7), '17:30', '', 'Pending Confirmation', 'Pending', n - DAY);
    RQ.run('q2', wael, 'Wael Abdelkefi', '+216 98 765 432', 'wael@demo.hybridz.tn', 'Monthly Coaching', '', '', '', 'Confirmed', 'Pending', n - 3 * DAY);
    const M = db.prepare('INSERT INTO messages (client_id, sender, text, at, seen) VALUES (?,?,?,?,?)');
    M.run(wael, 'a', 'Hi Wael, welcome to HYBRID Z coaching. Tell me your goal and I will build your plan.', n - 300 * 6e4, 0);
    M.run(sami, 'c', 'Hello coach, I want to prepare for the March HYROX. Do you have a slot this week?', n - 120 * 6e4, 1);
    M.run(sami, 'a', 'Hi Sami. Yes, Thursday at 18:00 works. Please send a photo of your current routine.', n - 90 * 6e4, 1);
    M.run(lina, 'c', 'Is the monthly package payable in two parts?', n - 1500 * 6e4, 0);

    const LG = db.prepare('INSERT INTO audit_log (at, who, action, entity, entity_id, label) VALUES (?,?,?,?,?,?)');
    for (const g of db.prepare("SELECT r.*, c.name AS cname FROM registrations r JOIN competitions c ON c.id = r.comp WHERE r.comp != 'c2' ORDER BY r.at DESC LIMIT 6").all().reverse()) {
      LG.run(g.at, g.name, 'reserved', 'regs', g.id, `${g.name}, ${g.cname}`);
      if (g.paid_at && g.paid_at < n) LG.run(g.paid_at, config.adminName, 'recorded payment', 'regs', g.id, `${g.name}, ${g.total} TND`);
    }
    LG.run(n - 30 * DAY, config.adminName, 'published results', 'pubres', 'c2', 'HYBRID Z Challenge #2');
    LG.run(n - 29 * DAY, config.adminName, 'delivered photos', 'cphotos', String(wael), '4 for Wael Abdelkefi');
    const NT = db.prepare('INSERT INTO notifications (user_id, icon, title, body, at) VALUES (?,?,?,?,?)');
    NT.run(wael, 'rk', 'Your results are published', 'HYBRID Z Challenge #2', n - 30 * DAY);
    NT.run(wael, 'cd', 'Reservation received', 'HYBRID Z Challenge #3: pay 145 TND in person to confirm', n - 2 * DAY);
  })();
  require('./demo-fr').run(true); // the demo content is shown in French
}

function reset() {
  for (const t of ['notifications', 'messages', 'client_photos', 'files', 'results', 'activities', 'registrations', 'requests', 'services', 'packages', 'testimonials', 'faqs', 'competitions', 'audit_log', 'settings']) db.prepare(`DELETE FROM ${t}`).run();
  db.prepare("DELETE FROM users WHERE role = 'client'").run();
  const PRIV = path.join(config.uploadDir, 'private');
  if (fs.existsSync(PRIV)) for (const f of fs.readdirSync(PRIV)) fs.rmSync(path.join(PRIV, f), { force: true });
}

if (require.main === module) {
  if (process.argv.includes('--reset')) { reset(); console.log('Database cleared.'); }
  ensureAdmin();
  if (db.prepare('SELECT 1 FROM competitions LIMIT 1').get()) console.log('Data already present. Use npm run seed:reset to start over with demo data.');
  else { seedDemo(); console.log(`Demo data loaded. Demo client: wael@demo.hybridz.tn / ${DEMO_PASSWORD}`); }
}

module.exports = { ensureAdmin, seedDemo, reset, DEMO_PASSWORD };
