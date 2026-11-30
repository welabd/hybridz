'use strict';
/*
 * One-time French conversion of the demo content and of texts the server wrote in English before.
 * Only exact, known English texts are replaced, so anything typed in the admin app is never touched.
 * Runs at start-up and after the demo content is loaded; a setting records that it has run.
 */
const { db, getSetting, setSetting } = require('./db');

const VERSION = 1;

const COMPS_DESC = {
  'Our 2025 edition. Results are published.': 'Notre édition 2025. Les résultats sont publiés.',
  'Our autumn edition. Results are published.': "Notre édition d'automne. Les résultats sont publiés.",
  'The ultimate challenge for all athletes. Push your limits in an exceptional atmosphere.': 'Le défi ultime pour tous les athlètes. Repoussez vos limites dans une ambiance exceptionnelle.',
  'Our winter edition on the coast.': "Notre édition d'hiver au bord de la mer.",
  'The spring finale in Hammamet.': 'La grande finale du printemps à Hammamet.',
};
const CATS = { 'HYROX Individual': 'HYROX Individuel', 'HYROX Doubles': 'HYROX Duo' };
const SERVICES = {
  'Personal Training': 'Entraînement personnel',
  'Strength & Conditioning': 'Force et conditionnement',
  'HYROX Preparation': 'Préparation HYROX',
  'HYBRID Training': 'Entraînement HYBRID',
  'CROSSFIT Preparation': 'Préparation CROSSFIT',
  'Weight Loss & Body Transformation': 'Perte de poids et transformation physique',
  'Performance Improvement': 'Amélioration des performances',
  'Custom Training Programs': "Programmes d'entraînement sur mesure",
};
const SERVICE_DESC = { 'A plan built around your level, your schedule and your goal.': 'Un plan construit selon votre niveau, votre emploi du temps et votre objectif.' };
const PACKAGES = {
  'Individual Coaching': 'Coaching individuel',
  'Monthly Coaching': 'Coaching mensuel',
  'Premium Coaching': 'Coaching premium',
  'Online Coaching': 'Coaching en ligne',
};
const PACKAGE_DESC = {
  'One-to-one sessions tailored to your goals.': 'Des séances individuelles adaptées à vos objectifs.',
  'A full month of structured training and follow-up.': "Un mois complet d'entraînement structuré et de suivi.",
  'Our complete performance program with priority support.': 'Notre programme de performance complet, avec un suivi prioritaire.',
  'Remote programming and weekly video feedback.': 'Une programmation à distance et des retours vidéo chaque semaine.',
};
const PACKAGE_DUR = { 'Per session': 'Par séance', '30 days': '30 jours', '60 days': '60 jours', Monthly: 'Mensuel' };
const PACKAGE_INC = {
  'Technique review, Personal plan': 'Analyse technique, Plan personnel',
  '12 sessions, Weekly check-in, Nutrition guidance': '12 séances, Suivi hebdomadaire, Conseils nutrition',
  '24 sessions, Race preparation, Direct coach access': '24 séances, Préparation à la course, Accès direct au coach',
  'Custom program, Video feedback, Chat support': 'Programme sur mesure, Retours vidéo, Suivi par chat',
};
const TESTIMONIALS = {
  'The plan was clear and I finished my first HYROX stronger than I expected.': "Le plan était clair et j'ai terminé mon premier HYROX plus fort que prévu.",
  'Mohamed adjusts everything to my week. My pace improved in two months.': 'Mohamed adapte tout à ma semaine. Mon allure a progressé en deux mois.',
};
const FAQ_Q = {
  'How does payment work?': 'Comment se passe le paiement ?',
  'Do I need experience?': "Faut-il de l'expérience ?",
  'Can I train online?': "Puis-je m'entraîner en ligne ?",
  'Is there parking?': 'Y a-t-il un parking ?',
};
const FAQ_A = {
  'You reserve online and pay in person. Your booking is confirmed once the coach records your payment.': 'Vous réservez en ligne et vous payez sur place. Votre réservation est confirmée dès que le coach enregistre votre paiement.',
  'No. Every program is built for your current level.': 'Non. Chaque programme est construit pour votre niveau actuel.',
  'Yes. Online coaching includes weekly video feedback.': 'Oui. Le coaching en ligne comprend des retours vidéo chaque semaine.',
};
const COACH = {
  title: { 'Head coach, HYBRID Z': 'Coach principal, HYBRID Z' },
  bio: { 'I help athletes train smarter for HYROX, hybrid and CrossFit competitions, from first race to podium.': "J'aide les athlètes à s'entraîner plus intelligemment pour les compétitions HYROX, hybrid et CrossFit, de la première course jusqu'au podium." },
  quals: { 'Certified strength and conditioning coach': 'Coach certifié en force et conditionnement' },
  exp: { '8+ years of coaching': "Plus de 8 ans d'expérience en coaching" },
  spec: { 'HYROX, Strength, Conditioning': 'HYROX, Force, Conditionnement' },
};
const SITE = {
  heroA: { 'Push your': 'Repoussez vos' },
  heroB: { 'limits.': 'limites.' },
  cta: { 'Explore competitions': 'Voir les compétitions' },
  cTitle: { 'Your goals. Your plan. Your performance.': 'Vos objectifs. Votre plan. Votre performance.' },
};
const MESSAGES = {
  'Hi Wael, welcome to HYBRID Z coaching. Tell me your goal and I will build your plan.': 'Bonjour Wael, bienvenue dans le coaching HYBRID Z. Dites-moi votre objectif et je construis votre plan.',
  'Hello coach, I want to prepare for the March HYROX. Do you have a slot this week?': 'Bonjour coach, je veux me préparer pour le HYROX de mars. Avez-vous un créneau cette semaine ?',
  'Hi Sami. Yes, Thursday at 18:00 works. Please send a photo of your current routine.': "Bonjour Sami. Oui, jeudi à 18 h, c'est possible. Envoyez-moi une photo de votre programme actuel.",
  'Is the monthly package payable in two parts?': 'La formule mensuelle peut-elle se payer en deux fois ?',
};
const REQUEST_MSG = { 'I want to prepare for the March race.': 'Je veux me préparer pour la course de mars.' };
const ACT_TARGET = { '1,000 m': '1 000 m', '100 reps': '100 répétitions' };
const NOTE_TITLES = {
  'Welcome to HYBRID Z': 'Bienvenue chez HYBRID Z',
  'Your account is ready.': 'Votre compte est prêt.',
  'Reservation received': 'Réservation reçue',
  'Payment received': 'Paiement reçu',
  'Reservation cancelled': 'Réservation annulée',
  'Your photos are unlocked': 'Vos photos sont débloquées',
  'New photos available': 'Nouvelles photos disponibles',
  'Your photos are ready': 'Vos photos sont prêtes',
  'Your results are published': 'Vos résultats sont publiés',
  'Coaching request sent': 'Demande de coaching envoyée',
  'Coaching payment received': 'Paiement du coaching reçu',
  'Open your gallery': 'Ouvrez votre galerie',
  'Pay your registration in person to unlock them': 'Payez votre inscription sur place pour les débloquer',
};
const NOTE_BODIES = { 'HYBRID Z Challenge #3: pay 145 TND in person to confirm': 'HYBRID Z Challenge #3 : payez 145 TND sur place pour confirmer' };
const LOG_ACTIONS = {
  'signed up': 'a créé son compte',
  reserved: 'a réservé',
  'requested coaching': 'a demandé un coaching',
  created: 'a créé',
  updated: 'a modifié',
  deleted: 'a supprimé',
  'recorded payment': 'a enregistré le paiement',
  'undid payment': 'a annulé le paiement',
  cancelled: 'a annulé la réservation',
  'reset password': 'a réinitialisé le mot de passe',
  'delivered photos': 'a livré des photos',
  'added HYROX template': 'a ajouté le modèle HYROX',
  'added activity': 'a ajouté une activité',
  'cleared activities and times': 'a effacé les activités et les temps',
  'deleted activity': 'a supprimé une activité',
  'saved times': 'a enregistré des temps',
  'published results': 'a publié les résultats',
  'hid results': 'a masqué les résultats',
  'set New Request': 'a passé la demande en « nouvelle demande »',
  'set Pending Confirmation': 'a passé la demande en « en attente de confirmation »',
  'set Confirmed': 'a passé la demande en « confirmée »',
  'set Completed': 'a passé la demande en « terminée »',
  'set Cancelled': 'a passé la demande en « annulée »',
};

const swap = (table, col, map, where = '') => {
  const st = db.prepare(`UPDATE ${table} SET ${col} = ? WHERE ${col} = ?${where}`);
  let n = 0;
  for (const [en, fr] of Object.entries(map)) n += st.run(fr, en).changes;
  return n;
};
const swapSetting = (key, fields) => {
  const cur = getSetting(key, null);
  if (!cur) return 0;
  let n = 0;
  for (const [f, map] of Object.entries(fields)) if (map[cur[f]]) { cur[f] = map[cur[f]]; n++; }
  if (n) setSetting(key, cur);
  return n;
};

function run(force) {
  if (!force && getSetting('demoFr', 0) >= VERSION) return 0;
  let n = 0;
  db.transaction(() => {
    n += swap('competitions', 'descr', COMPS_DESC);
    for (const c of db.prepare('SELECT id, cats FROM competitions').all()) {
      const next = c.cats.split(',').map((x) => CATS[x.trim()] || x.trim()).join(', ');
      if (next !== c.cats.split(',').map((x) => x.trim()).join(', ')) { db.prepare('UPDATE competitions SET cats = ? WHERE id = ?').run(next, c.id); n++; }
    }
    n += swap('registrations', 'cat', CATS);
    n += swap('services', 'name', SERVICES) + swap('services', 'descr', SERVICE_DESC);
    n += swap('packages', 'name', PACKAGES) + swap('packages', 'descr', PACKAGE_DESC) + swap('packages', 'dur', PACKAGE_DUR) + swap('packages', 'inc', PACKAGE_INC);
    n += swap('requests', 'svc', { ...SERVICES, ...PACKAGES }) + swap('requests', 'msg', REQUEST_MSG);
    n += swap('testimonials', 'text', TESTIMONIALS);
    n += swap('faqs', 'q', FAQ_Q) + swap('faqs', 'a', FAQ_A);
    n += swap('messages', 'text', MESSAGES);
    n += swap('activities', 'target', ACT_TARGET);
    n += swap('notifications', 'title', NOTE_TITLES) + swap('notifications', 'body', { ...NOTE_TITLES, ...NOTE_BODIES });
    n += swap('audit_log', 'action', LOG_ACTIONS);
    n += swap('audit_log', 'label', { 'Coach profile': 'Profil du coach', Website: 'Site' });
    for (const l of db.prepare("SELECT id, label FROM audit_log WHERE action = 'a livré des photos' AND label LIKE '% for %'").all()) {
      db.prepare('UPDATE audit_log SET label = ? WHERE id = ?').run(l.label.replace(/^(\d+) for /, '$1 pour '), l.id); n++;
    }
    n += swapSetting('coach', COACH) + swapSetting('site', SITE);
    setSetting('demoFr', VERSION);
  })();
  return n;
}

module.exports = { run };
