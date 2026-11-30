/* HYBRID Z client app (athletes), en français */
(() => {
'use strict';
const api = window.HZAPI;
const LOC = api.LOC;
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const P = (n) => String(n).padStart(2, '0');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fd = (d) => (d ? new Date(d + 'T00:00').toLocaleDateString(LOC, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Date à venir');
const TF = (s) => { if (s == null || isNaN(s)) return ''; const t = Math.round(s * 10) / 10, h = (t / 3600) | 0, m = ((t % 3600) / 60) | 0, x = t % 60; return (h ? h + ':' + P(m) : P(m)) + ':' + (x < 10 ? '0' : '') + (Number.isInteger(x) ? x : x.toFixed(1).replace('.', ',')); };
const DAY = 864e5;
const pl = (n, one, many) => (n > 1 ? many : one);
const reduced = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

/* French wording of the status values stored by the server */
const ST = {
  comp: { Upcoming: 'À venir', Open: 'Ouvert', Full: 'Complet', Closed: 'Fermé', Completed: 'Terminé', Cancelled: 'Annulé' },
  reg: { Paid: 'Payée', Pending: 'En attente de paiement', Cancelled: 'Annulée' },
  req: { 'New Request': 'Nouvelle demande', 'Pending Confirmation': 'À confirmer', Confirmed: 'Confirmée', Completed: 'Terminée', Cancelled: 'Annulée' },
  pay: { Pending: 'paiement en attente', Paid: 'payé', 'Not required': 'paiement non requis' },
  mode: { 'Pay in person': 'Paiement sur place', 'Deposit in person': 'Acompte sur place', 'Confirm first, then pay in person': "Confirmation d'abord, puis paiement sur place" },
};
const st = (k, v) => ST[k][v] || v;
const DOUBLE = /double|duo|doubles|binôme|mixte/i; // categories raced by two athletes: ask for the partner's name

const I = { tr: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3', rk: 'M4 20h16M6 20v-7h4v7M10 20V8h4v12M14 20v-9h4v9', cm: 'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 1 0 .01 0z', ca: 'M3 6h18v15H3zM8 3v4M16 3v4M3 10h18', pn: 'M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12zM12 6.5a2.5 2.5 0 1 0 .01 0z', us: 'M12 4a4 4 0 1 0 .01 0zM4 21a8 8 0 0 1 16 0', ml: 'M3 5h18v14H3zM3 7l9 6 9-6', ph: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z', lk: 'M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3', ck: 'M5 12.5l4.5 4.5L19 7.5', bl: 'M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0', hm: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', gr: 'M12 9a3 3 0 1 0 .01 0zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2', cd: 'M2 5h20v14H2zM2 10h20', ar: 'M5 12h14M13 6l6 6-6 6', bk: 'M15 5l-7 7 7 7', bt: 'M13 2L5 14h6l-1 8 8-12h-6z', ch: 'M9 5l7 7-7 7', tm: 'M12 5a8 8 0 1 0 .01 0zM12 9v4l2.5 2M9 2h6', dl: 'M12 4v11M7 11l5 5 5-5M5 20h14', gp: 'M9 4.5a3.5 3.5 0 1 0 .01 0zM2 20a7 7 0 0 1 14 0M16 4.5a3.5 3.5 0 0 1 0 7M22 20a7 7 0 0 0-4-6.3', ba: 'M4 20V4M4 20h16M8 16v-5M13 16V8M18 16v-3', sd: 'M3 11l18-8-8 18-2-8z', cb: 'M4 5h16v11H9l-5 4z', lo: 'M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H4', x: 'M6 6l12 12M18 6L6 18' };
const ico = () => $$('[data-i]').forEach((e) => { if (e.dataset.d !== e.dataset.i) { e.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[e.dataset.i] || ''}"/></svg>`; e.dataset.d = e.dataset.i; } });
let tmo; const toast = (m) => { const t = $('#ts'); t.textContent = m; t.classList.add('on'); clearTimeout(tmo); tmo = setTimeout(() => t.classList.remove('on'), 3200); };
const hd = (title, back) => `<div class="hd"><button class="ic" data-g="${back}" aria-label="Retour"><i data-i="bk"></i></button><b class="sp c" style="font-size:17px">${title}</b><span style="width:44px"></span></div>`;
const H17 = (t, m) => `<b style="display:block;font-size:17px;margin:${m || '26px 0 12px'}">${t}</b>`;
const bg = (u) => (u ? `background-image:url('${esc(api.file(u))}');` : '');

/* ---------------- state ---------------- */
let S = null, cur = null, pending = null, F = {}, RC = null, gt = 0, regStep = 1;
const me = () => S && S.user;
const comps = () => (S && S.comps ? S.comps : []);
const CP = () => comps().find((c) => c.id === cur) || nextComp();
const nextComp = () => {
  const today = new Date().toISOString().slice(0, 10);
  const a = comps().filter((c) => c.status !== 'Completed' && c.status !== 'Cancelled').sort((x, y) => ((x.date || '9') > (y.date || '9') ? 1 : -1));
  return a.find((c) => !c.date || c.date >= today) || a[0] || comps()[0];
};
const myReg = (cid) => me() && S.myRegs.find((r) => r.comp === cid && r.status !== 'Cancelled');

async function load() {
  try { S = await api.get('/state'); } catch (e) { toast(e.message); return false; }
  applyLook();
  return true;
}
function applyLook() {
  document.documentElement.dataset.theme = S.theme || 'dark';
  const r = document.documentElement.style, m = S.media || {};
  ['--sp', '--hero', '--cb', '--cp', '--p3', '--p2', '--p4', '--p1', '--p5', '--L', '--W'].forEach((k) => (m[k] ? r.setProperty(k, `url("${m[k]}")`) : r.removeProperty(k)));
  if (S.site && S.site.heroImg) r.setProperty('--hero', `url("${S.site.heroImg}")`);
  if (S.coach && S.coach.img) r.setProperty('--cp', `url("${S.coach.img}")`);
  me() && me().avatar ? r.setProperty('--p6', `url("${api.file(me().avatar)}")`) : r.removeProperty('--p6');
  $('meta[name=theme-color]').content = S.theme === 'light' ? '#ffffff' : '#050505';
}

/* ---------------- navigation ---------------- */
/* A guest sees only the welcome screen and the sign-in screens; everything else needs an account. */
const OPEN = { wel: 1, auth: 1 };
const TAB = { home: 0, dash: 0, comp: 1, reg: 1, coach: 2, chat: 2, res: 3, gal: 4, pro: 5, not: 5, myr: 5, set: 5 };
const R = {};
function go(id, opts) {
  if (!OPEN[id] && !me()) { if (id !== 'wel') pending = id; id = 'auth'; if (authMode === 'code' || authMode === 'reset') authMode = 'in'; }
  if (id === 'chat' && !S.chat.eligible) { toast('Le chat est réservé aux clients du coaching privé. Envoyez d’abord une demande.'); id = 'coach'; }
  if (id === 'reg') { regStep = 1; F = {}; }
  if (R[id]) R[id](opts);
  $$('.scr').forEach((e) => e.classList.toggle('on', e.id === id));
  const t = me() ? TAB[id] : undefined;
  $('.tb').classList.toggle('on', t !== undefined && id !== 'chat');
  $('.app').classList.toggle('chat', id === 'chat');
  $$('.tb button').forEach((b, i) => b.classList.toggle('on', i === t));
  if (id !== 'chat') $('#' + id).scrollTop = 0;
  ico();
  try { history.replaceState(null, '', id === 'wel' ? '/' : '#' + id); } catch (e) { /* ignore */ }
}
const active = () => ($$('.scr.on')[0] || {}).id;

$('.tb').innerHTML = [['hm', 'Accueil', 'home'], ['tr', 'Défis', 'comp'], ['bt', 'Coaching', 'coach'], ['rk', 'Résultats', 'res'], ['cm', 'Galerie', 'gal'], ['us', 'Profil', 'pro']]
  .map((a) => `<button data-g="${a[2]}"><i data-i="${a[0]}"></i>${a[1]}</button>`).join('');
const unreadNotes = () => (me() ? S.notifications.filter((x) => !x.read).length : 0);
const badges = () => {
  const b = $('.tb button:nth-child(3)'); if (b) b.dataset.u = me() ? S.chat.unread : 0;
  const p = $('.tb button:nth-child(6)'); if (p) p.dataset.u = unreadNotes();
  $$('[data-g=not]').forEach((x) => x.classList.toggle('dotn', unreadNotes() > 0));
  try { if (navigator.setAppBadge) { const n = me() ? S.chat.unread + unreadNotes() : 0; n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } } catch (e) { /* not supported */ }
};

function welcome() {
  const b = $('#wbt'), s = $('#wsi');
  if (me()) { b.textContent = 'Mon tableau de bord'; b.dataset.g = 'dash'; delete b.dataset.am; s.hidden = true; }
  else { b.textContent = 'Créer un compte'; b.dataset.g = 'auth'; b.dataset.am = 'up'; s.hidden = false; s.textContent = 'J’ai déjà un compte'; s.dataset.g = 'auth'; s.dataset.am = 'in'; }
}

/* ---------------- countdown ---------------- */
const begun = (c) => !!(c && c.date && Date.now() >= new Date(c.date + 'T' + (c.time || '08:00')).getTime());
const cdn = (c) => { if (!c || !c.date) return [0, 0, 0, 0]; const d = (Math.max(0, new Date(c.date + 'T' + (c.time || '08:00')).getTime() - Date.now()) / 1000) | 0; return [(d / 86400) | 0, ((d % 86400) / 3600) | 0, ((d % 3600) / 60) | 0, d % 60]; };
setInterval(() => {
  if (!me()) return;
  const w = $('#cdw'); if (w && $('#comp').classList.contains('on')) { const c = CP(), a = cdn(c); w.innerHTML = begun(c) ? '<div style="grid-column:1/-1"><b class="k" style="font-size:20px">C’est parti</b><span class="s m">La compétition a commencé</span></div>' : ['Jours', 'Heures', 'Min', 'Sec'].map((t, i) => `<div><b class="k">${P(a[i])}</b><span class="s m">${t}</span></div>`).join(''); }
  const l = $('#cdl'), n = nextComp(); if (l && n) { const a = cdn(n); l.textContent = !n.date ? 'Date à venir' : begun(n) ? 'La compétition a commencé' : `Début dans ${a[0]} j ${P(a[1])} h ${P(a[2])} min`; }
  const rs = $('#rsd'); if (rs) { const left = Math.ceil((resendAt - Date.now()) / 1000); rs.disabled = left > 0; rs.textContent = left > 0 ? `Renvoyer le code (${left} s)` : 'Renvoyer le code'; }
}, 1000);

/* ---------------- sign-in, sign-up, email code, forgot password ---------------- */
let authMode = 'in', authEmail = '', resendAt = 0;
const fl = (id, l, t, v, ac, extra) => `<label class="cd" style="display:block;padding:9px 14px;margin-bottom:8px"><div class="m s">${l}</div><input class="fi" id="${id}" type="${t}" value="${esc(v || '')}" ${ac ? `autocomplete="${ac}"` : ''} ${extra || ''}></label>`;
const codeField = (id) => `<label class="cd" style="display:block;padding:9px 14px;margin-bottom:8px"><div class="m s">Code à 6 chiffres</div><input class="fi code" id="${id}" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" placeholder="••••••"></label>`;
R.auth = () => {
  const up = authMode === 'up', inn = authMode === 'in';
  const logo = '<div class="c" style="margin:6px 0 22px"><div class="lgo" style="width:56%;margin:0 auto" role="img" aria-label="HYBRID Z"></div></div>';
  const tabs = `<div class="r" style="margin-bottom:16px"><button class="tg ${inn ? 'on' : ''} sp c" data-am="in" style="padding:11px">Se connecter</button><button class="tg ${up ? 'on' : ''} sp c" data-am="up" style="padding:11px">Créer un compte</button></div>`;
  let body = '', title = 'Connexion';
  if (inn || up) {
    title = inn ? 'Connexion' : 'Créer un compte';
    body = `${logo}${tabs}<form id="af" novalidate>
    ${up ? fl('a-name', 'Nom complet', 'text', '', 'name') + fl('a-phone', 'Téléphone', 'tel', '', 'tel') : ''}
    ${fl('a-email', 'Adresse e-mail', 'email', authEmail, 'email')}${fl('a-pw', 'Mot de passe' + (up ? ', 8 caractères minimum' : ''), 'password', '', up ? 'new-password' : 'current-password')}
    <button class="bt" type="submit" style="margin-top:8px">${inn ? 'Se connecter' : 'Créer mon compte'} <i data-i="ar"></i></button></form>
    ${inn ? '<button class="l s b c" data-am="forgot" style="width:100%;margin-top:16px">Mot de passe oublié ?</button>' : '<p class="m s c" style="margin-top:14px">Nous vous envoyons un code à 6 chiffres par e-mail pour activer votre compte. Vos réservations, résultats, photos et votre chat avec le coach sont liés à ce compte.</p>'}`;
  } else if (authMode === 'code') {
    title = 'Confirmez votre e-mail';
    body = `${logo}<p class="m" style="margin-bottom:14px">Saisissez le code à 6 chiffres envoyé à <b class="tx">${esc(authEmail)}</b>. Il est valable 15 minutes.</p>
    <form id="af" novalidate>${codeField('a-code')}<button class="bt" type="submit" style="margin-top:8px">Activer mon compte <i data-i="ar"></i></button></form>
    <button class="l s b c" id="rsd" data-rs="verify" style="width:100%;margin-top:16px">Renvoyer le code</button>
    <p class="m s c" style="margin-top:12px">Rien reçu ? Regardez dans vos spams ou courrier indésirable.</p>
    <button class="m s c" data-am="up" style="width:100%;margin-top:12px">Changer d’adresse e-mail</button>`;
  } else if (authMode === 'forgot') {
    title = 'Mot de passe oublié';
    body = `${logo}<p class="m" style="margin-bottom:14px">Saisissez l’e-mail de votre compte. Nous vous envoyons un code pour choisir un nouveau mot de passe.</p>
    <form id="af" novalidate>${fl('a-email', 'Adresse e-mail', 'email', authEmail, 'email')}<button class="bt" type="submit" style="margin-top:8px">Recevoir un code <i data-i="ar"></i></button></form>
    <button class="m s c" data-am="in" style="width:100%;margin-top:16px">Retour à la connexion</button>`;
  } else if (authMode === 'reset') {
    title = 'Nouveau mot de passe';
    body = `${logo}<p class="m" style="margin-bottom:14px">Si un compte existe pour <b class="tx">${esc(authEmail)}</b>, un code à 6 chiffres vient d’y être envoyé.</p>
    <form id="af" novalidate>${codeField('a-code')}${fl('a-pw', 'Nouveau mot de passe, 8 caractères minimum', 'password', '', 'new-password')}<button class="bt" type="submit" style="margin-top:8px">Enregistrer et me connecter <i data-i="ar"></i></button></form>
    <button class="l s b c" id="rsd" data-rs="reset" style="width:100%;margin-top:16px">Renvoyer le code</button>
    <p class="m s c" style="margin-top:12px">Rien reçu ? Regardez dans vos spams ou courrier indésirable.</p>
    <button class="m s c" data-am="in" style="width:100%;margin-top:12px">Retour à la connexion</button>`;
  }
  $('#auth').innerHTML = hd(title, inn || up ? 'wel' : 'auth') + body;
  if (!(inn || up)) $('#auth .hd [data-g]').dataset.am = 'in';
  setTimeout(() => { const f = $('#a-code') || (up ? $('#a-name') : $('#a-email')); if (f && !('ontouchstart' in window)) f.focus(); }, 50);
};
const setAuth = (mode) => { authMode = mode; R.auth(); ico(); $('#auth').scrollTop = 0; };
async function signedIn(out, msg) {
  api.setToken(out.token); api.live();
  await load();
  primeCounters();
  toast(msg);
  welcome();
  const t = pending && !OPEN[pending] ? pending : 'dash'; pending = null; go(t);
}
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'af') return;
  e.preventDefault();
  const v = (i) => ($('#a-' + i) ? $('#a-' + i).value.trim() : ''), btn = e.target.querySelector('button[type=submit]');
  btn.disabled = true;
  try {
    if (authMode === 'in') {
      authEmail = v('email');
      try {
        const out = await api.post('/auth/login', { email: authEmail, password: $('#a-pw').value });
        await signedIn(out, `Bon retour, ${out.user.name.split(' ')[0]}`);
      } catch (err) {
        if (err.data && err.data.verify) { authEmail = err.data.email || authEmail; resendAt = Date.now() + 45000; setAuth('code'); }
        toast(err.message);
      }
    } else if (authMode === 'up') {
      const out = await api.post('/auth/register', { name: v('name'), phone: v('phone'), email: v('email'), password: $('#a-pw').value });
      authEmail = out.email; resendAt = Date.now() + 45000;
      setAuth('code'); toast('Code envoyé. Vérifiez votre boîte e-mail.');
    } else if (authMode === 'code') {
      if (!/^\d{6}$/.test(v('code'))) { toast('Saisissez les 6 chiffres du code'); return; }
      const out = await api.post('/auth/verify', { email: authEmail, code: v('code') });
      await signedIn(out, 'Votre compte est activé. Bienvenue !');
    } else if (authMode === 'forgot') {
      authEmail = v('email');
      await api.post('/auth/forgot', { email: authEmail });
      resendAt = Date.now() + 45000;
      setAuth('reset');
    } else if (authMode === 'reset') {
      if (!/^\d{6}$/.test(v('code'))) { toast('Saisissez les 6 chiffres du code'); return; }
      const out = await api.post('/auth/reset', { email: authEmail, code: v('code'), password: $('#a-pw').value });
      await signedIn(out, 'Mot de passe modifié. Vous êtes connecté.');
    }
  } catch (err) { toast(err.message); if ($('#a-code') && err.data && err.data.code === 'wrong') $('#a-code').select(); } finally { btn.disabled = false; }
});
window.addEventListener('hz:signedout', async () => { await load(); welcome(); toast('Veuillez vous reconnecter'); authMode = 'in'; go('auth'); });
async function signOut() { api.setToken(null); api.stop(); await load(); welcome(); go('wel'); toast('Vous êtes déconnecté'); }

/* ---------------- home ---------------- */
R.home = () => {
  const s = S.site, list = comps().filter((c) => c.status !== 'Completed').sort((a, b) => ((a.date || '9') > (b.date || '9') ? 1 : -1));
  $('#home').innerHTML = `<div class="hd"><i class="wm" role="img" aria-label="HYBRID Z"></i><span class="sp"></span><button class="ic" data-g="not" aria-label="Notifications"><i data-i="bl"></i></button></div>
  <div class="ph p2 f" style="height:250px;margin:0 -18px;display:flex;align-items:flex-end;padding:0 18px 18px"><div><div class="k" style="font-size:38px">${esc(s.heroA)}<br><span class="l" style="font-size:56px;text-shadow:0 0 24px rgba(168,255,0,.45)">${esc(s.heroB)}</span></div><div class="s b" style="letter-spacing:.16em;margin-top:10px">${esc(s.sub)}</div></div></div>
  <div class="mq" aria-hidden="true"><div>${'<span>HYROX</span><span>HYBRID</span><span>CrossFit</span><span>Entraîner</span><span>Performer</span><span>Évoluer</span>'.repeat(4)}</div></div>
  <button class="bt o" data-c="" style="margin:6px 0 18px">${esc(s.cta)} <i data-i="ar"></i></button>
  <div class="g g3">${[['tr', 'Compétitions', 'comp'], ['rk', 'Classements', 'res'], ['bt', 'Coaching', 'coach']].map((a) => `<button class="cd c" data-g="${a[2]}"><span class="ic" style="margin:0 auto 8px"><i data-i="${a[0]}"></i></span><span class="s">${a[1]}</span></button>`).join('')}</div>
  ${coachCard()}
  <div class="r" style="margin:24px 0 12px"><b class="sp" style="font-size:17px">Prochaines compétitions</b></div>
  <div class="g">${list.map((c) => `<button class="cd r" data-c="${c.id}"><div class="ph ${c.cls || 'p3'}" style="width:82px;height:82px;border-radius:12px;${bg(c.img)}"></div><div class="sp"><b>${esc(c.name)}</b><div class="m s r" style="margin-top:6px"><i class="l" data-i="ca"></i>${fd(c.date)}</div><div class="m s r"><i class="l" data-i="pn"></i>${esc(c.place)}</div></div><span class="tg ${c.status === 'Open' ? 'ok' : ''}">${esc(st('comp', c.status))}</span></button>`).join('') || '<p class="m c">Aucune compétition publiée pour le moment.</p>'}</div>
  ${s.phone || s.email ? `<p class="m s c" style="margin-top:22px">${esc(s.address)}${s.address ? '<br>' : ''}${esc(s.phone)}${s.phone && s.email ? ', ' : ''}${esc(s.email)}${s.ig ? `<br><a class="l b" href="${esc(s.ig)}" target="_blank" rel="noopener">Instagram</a>` : ''}</p>` : ''}`;
  badges();
};

/* Coach card: shown on the home and dashboard screens once the private chat is open. */
function coachCard(m) {
  if (!me()) return '';
  if (S.chat.eligible) {
    const u = S.chat.unread, l = S.chat.msgs[S.chat.msgs.length - 1];
    const line = u ? `${u} ${pl(u, 'nouveau message', 'nouveaux messages')}` : l ? `${l.from === 'a' ? 'Coach : ' : 'Vous : '}${l.t ? esc(l.t.slice(0, 60)) : 'Photo'}` : 'Chat privé, photos comprises';
    return `<button class="cd gl r" data-g="chat" style="margin:${m || '14px 0 0'}"><span class="ic" style="${u ? 'background:var(--li);color:#050505;border-color:var(--li)' : ''}"><i data-i="cb"></i></span><div class="sp" style="min-width:0"><b>Écrire à votre coach</b><div class="${u ? 'l b' : 'm'} s" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${line}</div></div>${u ? `<span class="tg on">${u}</span>` : ''}<i class="m" data-i="ch"></i></button>`;
  }
  const q = S.myReqs.find((r) => r.status === 'New Request');
  return q ? `<div class="cd r" style="margin:${m || '14px 0 0'}"><span class="ic"><i data-i="cb"></i></span><div class="sp"><b>Demande de coaching envoyée</b><div class="m s">Le chat avec votre coach s’ouvre dès que votre demande est acceptée.</div></div></div>` : '';
}

/* ---------------- competition ---------------- */
R.comp = () => {
  const c = CP();
  if (!c) { $('#comp').innerHTML = `${hd('Compétitions', 'home')}<p class="m c" style="padding:120px 0">Aucune compétition publiée pour le moment.</p>`; return; }
  cur = c.id;
  const n = c.reserved || 0, open = c.status === 'Open', mine = myReg(c.id), others = comps().filter((x) => x.id !== c.id && x.status !== 'Completed');
  let cta;
  if (mine) cta = `<div class="cd gl" style="margin:16px 0 8px"><div class="r"><div class="sp"><div class="m s">Vous êtes inscrit, ${esc(mine.cat)}</div><b class="l" style="font-size:18px">${esc(mine.id)}</b></div><span class="tg ${mine.status === 'Paid' ? 'ok' : 'w'}">${st('reg', mine.status)}</span></div>${mine.status === 'Pending' ? `<p class="s" style="margin-top:8px;color:#fbbf24">Payez ${mine.total} TND sur place pour confirmer votre place.</p>` : ''}</div>`;
  else {
    const full = c.cap && n >= c.cap;
    const label = open ? (full ? 'Compétition complète' : 'Réserver ma place') : c.status === 'Upcoming' ? 'Inscriptions bientôt ouvertes' : c.status === 'Full' ? 'Compétition complète' : c.status === 'Cancelled' ? 'Compétition annulée' : 'Inscriptions fermées';
    cta = `<button class="bt" data-g="reg" style="margin:16px 0 8px" ${open && !full ? '' : 'disabled'}>${label} <i data-i="ar"></i></button><p class="m s c">Paiement sur place. Votre place est confirmée dès que l’organisateur enregistre votre paiement.</p>`;
  }
  $('#comp').innerHTML = `<div class="ph ${c.cls || 'p3'} f" style="height:270px;margin:0 -18px;${bg(c.img)}"><button class="ic" data-g="home" aria-label="Retour" style="position:absolute;top:16px;left:16px;background:#000a"><i data-i="bk"></i></button></div>
  <div style="margin-top:-44px;position:relative;z-index:3"><h1 class="k" style="font-size:32px">${esc(c.name)}</h1>
  <div class="r m s" style="margin:14px 0 12px;flex-wrap:wrap"><i class="l" data-i="ca"></i>${fd(c.date)}, ${esc(c.time)}<i class="l" data-i="pn" style="margin-left:8px"></i>${esc(c.place)}</div>
  <div class="r" style="margin-bottom:12px;flex-wrap:wrap">${c.cats.split(',').filter((t) => t.trim()).map((t) => `<span class="tg">${esc(t.trim())}</span>`).join('')}</div>
  ${c.date && c.status !== 'Completed' ? '<div id="cdw" role="timer" aria-label="Temps restant avant le départ"></div>' : ''}
  <p class="m" style="margin-bottom:14px">${esc(c.desc)}</p>
  <div class="cd"><div class="r"><span class="ic"><i data-i="gp"></i></span><div><div class="m s">Places restantes</div><b>${c.cap ? Math.max(0, c.cap - n) + ' / ' + c.cap : 'Illimitées'}</b></div><span class="sp"></span><span class="tg ${open ? 'ok' : ''}">${esc(st('comp', c.status))}</span></div>${c.cap ? `<div class="bar"><i style="width:${Math.min(100, (n / c.cap) * 100)}%"></i></div>` : ''}<hr><div class="r s m"><span class="sp">Inscription</span><b class="tx">${c.price} TND</b></div><div class="r s m" style="margin-top:6px"><span class="sp">Option photographie</span><b class="tx">+${c.photo} TND</b></div></div>
  ${cta}${c.published && S.results.some((r) => r.id === c.id) ? `<button class="bt o" data-rc="${c.id}" style="margin-top:10px">Voir les résultats <i data-i="ar"></i></button>` : ''}
  ${others.length ? H17('Autres compétitions') + others.map((x) => `<button class="cd r" data-c="${x.id}" style="margin-bottom:8px"><div class="ph ${x.cls || 'p3'}" style="width:60px;height:60px;border-radius:12px;${bg(x.img)}"></div><div class="sp"><b>${esc(x.name)}</b><div class="m s">${fd(x.date)}, ${esc(x.place)}</div></div><i class="m" data-i="ch"></i></button>`).join('') : ''}</div>`;
};

/* ---------------- registration ---------------- */
R.reg = () => {
  const c = CP();
  if (!c) return;
  const u = me() || {};
  const steps = `<div class="r" id="stp" style="margin:6px 0 22px;align-items:flex-start">${['Infos', 'Réserver', 'Terminé'].map((t, i) => `${i ? `<span class="ln ${i < regStep ? 'on' : ''}"></span>` : ''}<div class="c" style="width:72px"><span class="sd ${i < regStep ? 'on' : ''}">${i + 1 < regStep ? '<i data-i="ck"></i>' : i + 1}</span><div class="s ${i + 1 === regStep ? '' : 'm'}" style="margin-top:6px">${t}</div></div>`).join('')}</div>`;
  let body = '';
  if (regStep === 1) {
    body = `<b style="font-size:17px">Vos informations</b><div class="g" style="margin:14px 0">${[['us', 'Nom complet', 'name', u.name, 'name'], ['ml', 'Adresse e-mail', 'email', u.email, 'email'], ['ph', 'Téléphone', 'phone', u.phone, 'tel']].map((a) => `<label class="cd r" style="padding:9px 14px"><i class="m" data-i="${a[0]}"></i><div class="sp"><div class="m s">${a[1]}</div><input class="fi" id="f-${a[2]}" value="${esc(F[a[2]] != null ? F[a[2]] : a[3] || '')}" autocomplete="${a[4]}"></div></label>`).join('')}<label class="cd r" style="padding:9px 14px"><i class="m" data-i="tr"></i><div class="sp"><div class="m s">Catégorie</div><select class="fi" id="f-cat">${c.cats.split(',').filter((t) => t.trim()).map((t) => `<option ${F.cat === t.trim() ? 'selected' : ''}>${esc(t.trim())}</option>`).join('')}</select></div></label><label class="cd r" id="f-pl" style="padding:9px 14px" ${DOUBLE.test(F.cat || (c.cats.split(',')[0] || '')) ? '' : 'hidden'}><i class="m" data-i="gp"></i><div class="sp"><div class="m s">Nom de votre partenaire</div><input class="fi" id="f-partner" value="${esc(F.partner || '')}" autocomplete="off"></div></label></div>
    <b>Formule</b><div class="g" style="grid-template-columns:1fr 1fr;margin:10px 0 14px"><label class="cd pk"><input type="radio" name="pk" value="0" ${F.photo ? '' : 'checked'}><b>Challenge seul</b><span class="m s">Inscription à la course</span><b class="l">${c.price} TND</b></label><label class="cd pk"><input type="radio" name="pk" value="1" ${F.photo ? 'checked' : ''}><b>Challenge + photos</b><span class="m s">Galerie privée</span><b class="l">${c.price + c.photo} TND</b></label></div>
    <button class="bt" data-s="2">Continuer <i data-i="ar"></i></button><div class="r c s m" style="justify-content:center;margin-top:12px"><i data-i="lk"></i>Vos données ne sont partagées qu’avec l’organisateur</div>`;
  } else if (regStep === 2) {
    const t = c.price + (F.photo ? c.photo : 0), s = S.site;
    body = `<div class="cd r"><div class="ph ${c.cls || 'p3'}" style="width:70px;height:70px;border-radius:12px;${bg(c.img)}"></div><div class="sp"><b>${esc(c.name)}</b><div class="m s">${fd(c.date)}, ${esc(F.cat)}${F.partner ? `, avec ${esc(F.partner)}` : ''}</div></div></div>
    <div class="cd" style="margin:10px 0"><div class="r"><span class="m sp">Inscription</span><b>${c.price} TND</b></div><div class="r" style="margin-top:6px"><span class="m sp">Photographie</span><b>${F.photo ? c.photo + ' TND' : 'Non incluse'}</b></div><hr><div class="r"><b class="sp">Total à payer sur place</b><b class="l" style="font-size:18px">${t} TND</b></div></div>
    <div class="cd gl r" style="align-items:flex-start"><span class="ic"><i data-i="cd"></i></span><div><b>Paiement en espèces</b><p class="m s" style="margin-top:4px">Il n’y a pas de paiement en ligne. Votre réservation reste <b style="color:#fbbf24">en attente</b> jusqu’à votre paiement sur place. L’organisateur la marque ensuite <b class="l">payée</b>.</p><p class="s" style="margin-top:8px">${esc(s.address)}${s.address ? '<br>' : ''}${esc(s.phone)}</p></div></div>
    <button class="bt" data-s="3" style="margin-top:16px">Confirmer la réservation <i data-i="ar"></i></button><button class="m s c" data-s="1" style="width:100%;margin-top:12px">Retour</button>`;
  } else {
    body = `<div class="c" id="s3"><div class="ic gl" style="width:84px;height:84px;border-radius:50%;margin:20px auto"><svg viewBox="0 0 24 24" style="width:44px;height:44px"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div><h2 class="k" style="font-size:30px">Réservation reçue</h2><p class="m" style="margin:10px 0 18px">Payez ${F.total} TND sur place pour confirmer votre place. Nous vous avons aussi envoyé un e-mail.</p><div class="cd" style="text-align:left"><div class="r"><div class="sp"><div class="m s">Référence</div><b class="l" style="font-size:18px">${esc(F.ref)}</b></div><span class="tg w">En attente de paiement</span></div></div><button class="bt" data-g="myr" style="margin:18px 0 10px">Voir mes inscriptions <i data-i="ar"></i></button></div>`;
  }
  $('#reg').innerHTML = hd('Inscription', 'comp') + steps + body;
  ico();
};
async function step(n) {
  const c = CP();
  if (n === 2 && regStep === 1) {
    F = { name: $('#f-name').value.trim(), email: $('#f-email').value.trim(), phone: $('#f-phone').value.trim(), cat: $('#f-cat').value, photo: +$('input[name=pk]:checked').value > 0 };
    F.partner = DOUBLE.test(F.cat) ? $('#f-partner').value.trim() : '';
    if (!F.name || !/^\S+@\S+\.\S+$/.test(F.email) || F.phone.replace(/\D/g, '').length < 8) { toast('Saisissez votre nom, un e-mail valide et votre téléphone'); return; }
    if (DOUBLE.test(F.cat) && !F.partner) { toast('Saisissez le nom de votre partenaire'); $('#f-partner').focus(); return; }
  }
  if (n === 3) {
    try {
      const out = await api.post('/registrations', { comp: c.id, ...F });
      F.ref = out.id; F.total = out.total;
      await load();
    } catch (e) { toast(e.message); return; }
  }
  regStep = n; R.reg(); $('#reg').scrollTop = 0;
}

/* ---------------- my registrations ---------------- */
const stc = (s) => (s === 'Paid' ? 'ok' : s === 'Pending' ? 'w' : '');
R.myr = () => {
  const cs = comps();
  $('#myr').innerHTML = hd('Mes inscriptions', 'pro') + (S.myRegs.length ? S.myRegs.map((r) => {
    const c = cs.find((x) => x.id === r.comp) || { name: 'Compétition' };
    return `<div class="cd" style="margin-bottom:10px"><div class="r"><b class="sp">${esc(c.name)}</b><span class="tg ${stc(r.status)}">${st('reg', r.status)}</span></div><div class="m s" style="margin:6px 0">${c.date ? fd(c.date) + ', ' : ''}${esc(r.cat)}${r.partner ? ` avec ${esc(r.partner)}` : ''}${r.photo ? ', avec photographie' : ''}</div><hr><div class="r s"><span class="m sp">${esc(r.id)}</span><b>${r.total} TND</b></div>${r.status === 'Pending' ? '<p class="s" style="margin-top:8px;color:#fbbf24">Payez sur place pour confirmer votre place.</p>' : ''}</div>`;
  }).join('') : '<div class="cd c m" style="padding:30px">Aucune réservation pour le moment. Réservez votre première compétition.<button class="bt" data-c="" style="margin-top:14px;height:48px">Voir les compétitions</button></div>')
  + (S.myReqs.length ? H17('Demandes de coaching') + S.myReqs.map((q) => `<div class="cd" style="margin-bottom:10px"><div class="r"><b class="sp">${esc(q.svc)}</b><span class="tg ${/Confirmed|Completed/.test(q.status) ? 'ok' : q.status === 'Cancelled' ? '' : 'w'}">${esc(st('req', q.status))}</span></div><div class="m s" style="margin-top:6px">${q.date ? fd(q.date) + (q.time ? ', ' + esc(q.time) : '') + ', ' : ''}${esc(st('pay', q.pay))}</div></div>`).join('') : '');
};

/* ---------------- dashboard ---------------- */
const stats = () => {
  const res = S.results || [];
  const totals = res.map((r) => ({ r, tot: r.acts.filter((a) => r.mine[a.id] != null).reduce((q, a) => q + r.mine[a.id], 0) + (r.mine.pen || 0), pos: r.board.findIndex((x) => x.me) + 1 }));
  const ranks = totals.filter((x) => x.pos).map((x) => x.pos);
  const full = totals.filter((x) => x.pos);
  const y = new Date().getFullYear();
  return {
    best: ranks.length ? Math.min(...ranks) : null,
    pb: full.length ? Math.min(...full.map((x) => x.tot)) : null,
    year: S.myRegs.filter((r) => r.status !== 'Cancelled' && new Date(r.at).getFullYear() === y).length,
    races: S.myRegs.filter((r) => r.status !== 'Cancelled').length,
    series: full.slice().reverse().map((x) => x.tot),
    podium: ranks.some((p) => p <= 3),
  };
};
R.dash = () => {
  const u = me(), n = nextComp(), sx = stats();
  let prog = '<p class="m s" style="padding:16px 0">Votre progression apparaît ici après deux résultats publiés.</p>', tag = '';
  if (sx.series.length >= 2) {
    const d = sx.series, mx = Math.max(...d), mn = Math.min(...d), pt = d.map((v, i) => [(i * 300) / (d.length - 1), 15 + ((v - mn) / (mx - mn || 1)) * 70]), ln = 'M' + pt.map((p) => p.join(',')).join('L');
    const g = Math.round(((d[0] - d[d.length - 1]) / d[0]) * 100);
    tag = `<span class="tg ${g >= 0 ? 'on' : 'w'}">${g >= 0 ? '+' : ''}${g} %</span>`;
    prog = `<svg viewBox="0 0 300 100" style="width:100%;height:110px" aria-label="Temps total par course, plus bas c’est mieux"><path d="${ln}L300,100L0,100Z" fill="rgba(168,255,0,.13)" stroke="none"/><path d="${ln}" fill="none" stroke="#a8ff00" stroke-width="2.5" stroke-linejoin="round" style="filter:drop-shadow(0 0 6px #a8ff00)"/><circle cx="300" cy="${pt[pt.length - 1][1]}" r="4.5" fill="#a8ff00" stroke="none"/></svg><div class="m s">Temps total par course. Plus la courbe est haute, plus vous êtes rapide.</div>`;
  }
  const last = (S.results || [])[0];
  let lr = '<div class="r"><b class="sp">Dernier résultat</b></div><p class="m s" style="margin-top:8px">Vos résultats apparaissent ici dès que l’organisateur les publie.</p>';
  if (last) {
    const t = last.mine, vs = last.acts.filter((x) => t[x.id] != null), vals = vs.map((x) => t[x.id]), mx = Math.max(...vals), mn = Math.min(...vals), tot = vals.reduce((a, b) => a + b, 0) + (t.pen || 0);
    lr = `<div class="r"><span class="m s sp">Dernier résultat, ${esc(last.name)}</span><button class="l s b" data-rc="${last.id}">Détails</button></div><div class="bars" style="height:64px;margin:12px 0">${vs.map((x) => `<i class="${t[x.id] === mn ? 'h' : ''}" style="height:${Math.max(8, (t[x.id] / mx) * 100)}%" title="${esc(x.name)} ${TF(t[x.id])}"></i>`).join('')}</div><div class="r" style="justify-content:space-between"><span class="m">Total <b class="k" style="color:var(--lt)">${TF(tot)}</b></span><span class="m">${vs.length} activités</span></div>`;
  }
  const pend = S.myRegs.filter((r) => r.status === 'Pending').length;
  $('#dash').innerHTML = `<div class="hd"><i class="wm" role="img" aria-label="HYBRID Z"></i><span class="sp"></span><button class="ic" data-g="not" aria-label="Notifications"><i data-i="bl"></i></button><button class="ph p6 av" data-g="pro" aria-label="Mon profil"></button></div>
  <h1 style="font-size:24px">Bonjour, ${esc(u.name.split(' ')[0])}</h1><div class="m" style="margin-bottom:16px">Prêt à performer ?</div>
  ${n ? `<button class="cd gl r" data-c="${n.id}"><div class="ph ${n.cls || 'p3'}" style="width:76px;height:76px;border-radius:12px;${bg(n.img)}"></div><div class="sp"><b class="l s">Prochaine compétition</b><div class="b">${esc(n.name)}</div><div class="m s">${fd(n.date)}, ${esc(n.place)}</div><div class="l s b" id="cdl" style="margin-top:2px"></div></div><i class="l" data-i="ar"></i></button>` : ''}
  ${coachCard('10px 0 0')}
  <div class="g g3" style="margin:12px 0"><div class="cd c"><i class="l" data-i="tr"></i><b style="display:block">${sx.best ? '#' + sx.best : '--'}</b><span class="m s">Meilleur rang</span></div><div class="cd c"><i class="l" data-i="bt"></i><b style="display:block">${sx.pb ? TF(sx.pb) : '--'}</b><span class="m s">Record</span></div><div class="cd c"><i class="l" data-i="ca"></i><b style="display:block">${sx.year}</b><span class="m s">Cette année</span></div></div>
  <div class="r"><b class="sp">Votre progression</b>${tag}</div><div class="cd" style="margin:10px 0">${prog}</div>
  <div class="cd" style="margin-bottom:10px">${lr}</div>
  <button class="cd r" data-g="gal"><div class="ph p4" style="width:80px;height:60px;border-radius:12px"></div><div class="sp"><b>${S.gallery.photos.length ? S.gallery.photos.length + ' photos de course' : 'Photos de course'}</b><div class="m s">Revivez votre performance</div></div><i data-i="ar"></i></button>
  <button class="cd r" data-g="myr" style="margin-top:10px"><span class="ic"><i data-i="ca"></i></span><div class="sp"><b>Mes inscriptions</b><div class="m s">${pend ? `${pend} en attente de paiement` : 'Tout est à jour'}</div></div><i data-i="ar"></i></button>`;
  badges();
};

/* ---------------- results ---------------- */
R.res = () => {
  const mine = S.results || [];
  let h = hd('Mes résultats', 'dash');
  if (!mine.length) {
    h += `<div class="cd c" style="padding:30px 18px"><div class="ic" style="margin:0 auto 12px"><i data-i="tm"></i></div><b>Vos résultats ne sont pas encore publiés</b><p class="m s" style="margin-top:8px">L’organisateur enregistre votre temps pour chaque activité. Ils apparaissent ici une fois publiés.</p></div>`;
    $('#res').innerHTML = h; return;
  }
  const c = mine.find((x) => x.id === RC) || mine[0]; RC = c.id;
  const a = c.acts, t = c.mine, vs = a.filter((x) => t[x.id] != null), run = vs.filter((x) => x.type === 'run'), ex = vs.filter((x) => x.type !== 'run');
  const sm = (l) => l.reduce((q, x) => q + t[x.id], 0), tot = sm(vs) + (t.pen || 0), L = c.board, pos = L.findIndex((x) => x.me) + 1;
  const km = (x) => { const m = String(x.target).replace(/[\s  ,]/g, '').match(/([\d.]+)(km|m)(?![a-z])/i); return m ? (/^km$/i.test(m[2]) ? +m[1] : +m[1] / 1000) : 0; };
  const dist = run.reduce((q, x) => q + km(x), 0), fs = (l) => (l.length ? l.reduce((p, x) => (t[x.id] < t[p.id] ? x : p)) : null), sl = (l) => (l.length ? l.reduce((p, x) => (t[x.id] > t[p.id] ? x : p)) : null);
  const pv = mine.find((x) => x.date < c.date), pt = pv && pv.mine, ptot = pt ? pv.acts.filter((x) => pt[x.id] != null).reduce((q, x) => q + pt[x.id], 0) + (pt.pen || 0) : 0;
  const old = (n) => { const y = pv && pv.acts.find((z) => z.name.toLowerCase() === n.toLowerCase()); return y && pt[y.id] != null ? pt[y.id] : null; };
  const best = (n) => Math.min(...mine.map((m) => { const y = m.acts.find((z) => z.name.toLowerCase() === n.toLowerCase()); return y && m.mine[y.id] != null ? m.mine[y.id] : Infinity; }));
  const dl = (d) => `<span class="s ${d <= 0 ? 'l' : ''}" style="${d > 0 ? 'color:#fbbf24' : ''}">${d <= 0 ? '-' : '+'}${TF(Math.abs(d))}</span>`;
  const tile = (n, v) => `<div class="cd" style="padding:12px"><div class="m s">${n}</div><b class="k" style="font-size:19px;display:block;margin-top:6px">${v}</b></div>`;
  const tl = (n, x) => (x ? `<div class="cd" style="padding:12px"><div class="m s">${n}</div><b class="k" style="font-size:19px;display:block;margin:6px 0 2px">${TF(t[x.id])}</b><div class="m s">${esc(x.name)}</div></div>` : '');
  const mx = Math.max(1, ...vs.map((x) => t[x.id])); let el = 0;
  const rows = a.map((x, i) => {
    const v = t[x.id];
    if (v == null) return `<div class="r" style="padding:12px 0;border-top:1px solid var(--bd)"><span class="k m" style="width:24px">${i + 1}</span><div class="sp"><b>${esc(x.name)}</b><div class="m s">${esc(x.target)}</div></div><b class="m">Non chronométré</b></div>`;
    el += v; const g = x.type === 'run' ? run : ex, f = fs(g), w = sl(g), o = old(x.name);
    return `<div style="padding:12px 0;border-top:1px solid var(--bd)"><div class="r"><span class="k m" style="width:24px">${i + 1}</span><div class="sp" style="min-width:0"><b>${esc(x.name)}</b><div class="m s">${esc(x.target)}, ${x.type === 'run' ? 'Course' : 'Exercice'}${x.type === 'run' && km(x) ? `, allure ${TF(v / km(x))} /km` : ''}</div></div><div style="text-align:right"><b class="${f.id === x.id && g.length > 1 ? 'l' : ''}" style="font-size:16px">${TF(v)}</b><div class="m s">Cumul ${TF(el)}</div></div></div><div class="bar" style="margin-top:8px"><i style="width:${(v / mx) * 100}%;${w.id === x.id && g.length > 1 ? 'background:#fff' : ''}"></i></div><div class="r s" style="margin-top:6px;flex-wrap:wrap">${f.id === x.id && g.length > 1 ? `<span class="tg on">${x.type === 'run' ? 'Course la plus rapide' : 'Exercice le plus rapide'}</span>` : ''}${mine.length > 1 && v === best(x.name) ? '<span class="tg ok">Record personnel</span>' : ''}${o != null ? dl(v - o) + ` <span class="m">vs ${esc(pv.name)}</span>` : ''}</div></div>`;
  }).join('');
  h += `${mine.length > 1 ? `<div class="r" style="margin-bottom:14px;flex-wrap:wrap">${mine.map((x) => `<button class="tg ${x.id === c.id ? 'on' : ''}" data-rc="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : ''}
  <div class="cd gl"><div class="r"><span class="m s sp">${esc(c.name)}, ${fd(c.date)}${c.cat ? `, ${esc(c.cat)}` : ''}</span>${pos ? `<span class="tg on">Place ${pos} sur ${L.length}</span>` : `<span class="tg w">${vs.length} sur ${a.length} chronométrées</span>`}</div><div class="k l c" style="font-size:48px;margin:16px 0 8px;text-shadow:0 0 24px rgba(168,255,0,.4)">${TF(tot)}</div>${t.pen ? `<p class="m s c">Dont ${TF(t.pen)} de pénalité</p>` : ''}${pv && ptot ? `<div class="c" style="margin-top:8px"><span class="tg ${tot <= ptot ? 'on' : 'w'}">${tot <= ptot ? '-' : '+'}${TF(Math.abs(tot - ptot))} vs ${esc(pv.name)}</span></div>` : ''}</div>
  ${run.length && ex.length ? `<div class="cd r" style="margin-top:12px;gap:18px"><div class="dn" style="--p:${Math.round((sm(run) / (sm(run) + sm(ex))) * 100)}"><b class="k">${TF(sm(vs))}</b></div><div class="sp g" style="gap:12px"><div class="r"><i class="dot" style="background:var(--li)"></i><span class="m sp">Course</span><b>${TF(sm(run))}</b></div><div class="r"><i class="dot" style="background:#e9e9e9"></i><span class="m sp">Ateliers</span><b>${TF(sm(ex))}</b></div></div></div>` : ''}
  ${H17('Profil de course', '22px 0 4px')}<div class="rpb">${vs.map((x) => `<i class="${x.type === 'run' ? '' : 's'}" style="flex:${t[x.id]}" title="${esc(x.name)} ${TF(t[x.id])}"></i>`).join('')}</div><div class="r m s" style="margin-top:8px;gap:14px"><span class="r" style="gap:6px"><i class="dot" style="background:#dcdcdc"></i>Course</span><span class="r" style="gap:6px"><i class="dot" style="background:var(--li)"></i>Exercice</span></div>
  ${H17('Résumé', '22px 0 10px')}<div class="g" style="grid-template-columns:1fr 1fr;gap:8px">${tile('Kilomètres courus', dist ? String(+dist.toFixed(2)).replace('.', ',') + ' km' : run.length + ' courses')}${tile('Temps de course', run.length ? TF(sm(run)) : '--')}${tile('Temps d’exercices', ex.length ? TF(sm(ex)) : '--')}${tile('Allure moyenne', dist ? TF(sm(run) / dist) + ' /km' : '--')}${tl('Course la plus rapide', fs(run))}${tl('Course la plus lente', sl(run))}${tl('Exercice le plus rapide', fs(ex))}${tl('Exercice le plus lent', sl(ex))}</div>
  ${H17('Chaque activité, dans l’ordre', '22px 0 4px')}<div class="m s" style="margin-bottom:4px">Votre temps sur chaque activité et le temps cumulé.</div>${rows}`;
  if (L.length) {
    const ini = (n) => esc(n.split(' ').map((w) => w[0]).join('').slice(0, 2));
    const pd = (x, k) => (x ? `<div class="pd f${k}"><div class="a ${x.me ? 'p6' : ''}" style="${x.me ? '' : 'display:grid;place-items:center;font-weight:800;background:#151515'}">${x.me ? '' : ini(x.n)}</div><b class="s">${esc(x.me ? 'Vous' : x.n.split(' ')[0] + ' ' + (x.n.split(' ')[1] || '').charAt(0) + '.')}</b><span class="m s">${TF(x.s)}</span><div class="k">${k}</div></div>` : '<div></div>');
    h += `${H17(c.cat ? `Classement ${esc(c.cat)}` : 'Classement', '24px 0 16px')}${L.length >= 3 ? `<div class="pod">${pd(L[1], 2)}${pd(L[0], 1)}${pd(L[2], 3)}</div>` : ''}${L.slice(L.length >= 3 ? 3 : 0, 10).map((x, i) => `<div class="cd r" style="margin-top:8px;padding:11px 14px;${x.me ? 'border-color:var(--li)' : ''}"><span class="k m" style="width:24px">${i + (L.length >= 3 ? 4 : 1)}</span><b class="sp" style="font-weight:600">${esc(x.n)}${x.me ? ' (vous)' : ''}</b><b>${TF(x.s)}</b></div>`).join('')}${pos > 10 ? `<div class="cd r" style="margin-top:8px;padding:11px 14px;border-color:var(--li)"><span class="k m" style="width:24px">${pos}</span><b class="sp">Vous</b><b>${TF(tot)}</b></div>` : ''}`;
  }
  $('#res').innerHTML = h;
};

/* ---------------- gallery ---------------- */
R.gal = () => {
  const g = S.gallery || { bought: false, paid: false, photos: [], waiting: 0 }, n = g.photos.length;
  let b;
  if (gt) b = `<div class="g g3" style="gap:8px">${[1, 2, 3, 4, 5, 1, 3, 5, 2].map((k, i) => `<div class="ph p${k}" data-hl style="height:104px;border-radius:10px;cursor:zoom-in;background-size:${150 + (i % 3) * 30}%;background-position:${(i * 37) % 100}% ${(i * 23) % 100}%"></div>`).join('')}</div>`;
  else if (!g.bought) b = `<div class="cd c" style="padding:26px 18px"><div class="ic" style="margin:0 auto 12px"><i data-i="lk"></i></div><b>Photographie non incluse</b><p class="m s" style="margin:8px 0 14px">Ajoutez l’option photographie lors de votre inscription à une compétition pour recevoir ici vos photos de course personnelles.</p><button class="bt" data-c="" style="height:48px">Voir les compétitions</button></div>`;
  else if (!n && g.waiting) b = `<div class="cd gl c" style="padding:22px 18px;margin-bottom:12px"><div class="ic" style="margin:0 auto 12px"><i data-i="lk"></i></div><b>${g.waiting} ${pl(g.waiting, 'photo est prête', 'photos sont prêtes')}</b><p class="m s" style="margin-top:8px">Payez votre inscription sur place. Votre galerie se débloque dès que l’organisateur la marque comme payée.</p></div><div class="g g3" style="gap:8px">${[1, 2, 3, 4, 5, 1].map((k) => `<div class="ph p${k}" style="height:96px;border-radius:10px;filter:blur(12px);opacity:.55;pointer-events:none"></div>`).join('')}</div>`;
  else if (!n) b = `<div class="cd c" style="padding:26px 18px"><div class="ic" style="margin:0 auto 12px"><i data-i="cm"></i></div><b>Vos photos sont en préparation</b><p class="m s" style="margin-top:8px">${g.paid ? 'Nous vous prévenons dès que vos photos de course sont publiées.' : 'Payez votre inscription sur place. Vos photos apparaissent ici dès qu’elle est marquée payée.'}</p></div>`;
  else {
    const byComp = {}; g.photos.forEach((p) => (byComp[p.comp] = byComp[p.comp] || []).push(p));
    let k = 0;
    b = Object.entries(byComp).map(([cid, ps]) => `<div class="m s b" style="margin:4px 0 8px">${esc((comps().find((c) => c.id === cid) || {}).name || 'Compétition')}</div><div class="g g3" style="gap:8px;margin-bottom:14px">${ps.map((p) => { k++; return `<div style="position:relative"><img data-v src="${esc(api.file(p.img))}" alt="Votre photo de course ${k}" loading="lazy" style="width:100%;height:104px;object-fit:cover;border-radius:10px;display:block;cursor:zoom-in"><a href="${esc(api.file(p.img))}&dl=1" download="hybridz-photo-${k}.jpg" class="ic" aria-label="Télécharger la photo ${k}" style="position:absolute;right:6px;bottom:6px;width:32px;height:32px;border-radius:50%;background:#000a"><i data-i="dl"></i></a></div>`; }).join('')}</div>`).join('') + `<button class="bt" data-dla style="margin-top:4px">Télécharger toutes les photos <i data-i="dl"></i></button>${g.waiting ? `<p class="m s c" style="margin-top:10px">${g.waiting} ${pl(g.waiting, 'autre photo se débloque', 'autres photos se débloquent')} dès que le paiement de cette compétition est enregistré.</p>` : ''}`;
  }
  $('#gal').innerHTML = `${hd('Ma galerie', 'dash')}<div class="r" style="margin-bottom:14px"><button class="tg ${gt ? '' : 'on'} sp c" data-gt="0" style="padding:11px">Mes photos</button><button class="tg ${gt ? 'on' : ''} sp c" data-gt="1" style="padding:11px">Moments forts</button></div>${b}`;
};

/* ---------------- profile & settings ---------------- */
R.pro = () => {
  const u = me(), sx = stats(), nn = unreadNotes();
  $('#pro').innerHTML = `<div class="hd"><button class="ic" data-g="home" aria-label="Retour"><i data-i="bk"></i></button><b class="sp c" style="font-size:17px">Mon profil</b><button class="ic" data-g="set" aria-label="Réglages"><i data-i="gr"></i></button></div>
  <div class="c"><div style="position:relative;width:92px;margin:6px auto 12px"><div class="ph p6 av" style="width:92px;height:92px;margin:0"></div><button class="ic" data-ava aria-label="Changer la photo de profil" style="position:absolute;right:-8px;bottom:-4px;width:36px;height:36px;border-radius:50%;background:var(--li);color:#050505;border-color:var(--li)"><i data-i="cm"></i></button></div>
  <b style="font-size:20px">${esc(u.name)}</b><div class="m s">${esc(u.email)}</div><span class="tg l" style="margin-top:10px;border-color:#3d5c00">Participant</span>${u.avatar ? '<div><button class="l s b" data-avr style="margin-top:8px">Retirer la photo</button></div>' : ''}</div>
  <div class="cd r c" style="margin:18px 0;padding:12px 0"><div class="sp"><b>${sx.races}</b><div class="m s">Compétitions</div></div><div class="sp"><b>${sx.best ? '#' + sx.best : '--'}</b><div class="m s">Meilleur rang</div></div><div class="sp"><b class="l">${sx.pb ? TF(sx.pb) : '--'}</b><div class="m s">Record</div></div></div>
  ${sx.races || sx.podium || S.gallery.bought ? `${H17('Badges', '0 0 14px')}<div class="g g3" style="margin-bottom:20px">${[sx.podium && ['tr', 'Sur le podium'], sx.races && ['bt', sx.races + ' ' + pl(sx.races, 'course', 'courses')], S.gallery.bought && ['cm', 'Pack photos'], S.results.length && ['rk', 'Athlète classé']].filter(Boolean).slice(0, 3).map((a) => `<div class="bdg"><span><i data-i="${a[0]}"></i></span><div class="s">${a[1]}</div></div>`).join('')}</div>` : ''}
  ${[['us', 'Mon tableau de bord', 'dash'], ['ca', 'Mes inscriptions', 'myr'], ['ba', 'Historique de performance', 'res'], ['bl', 'Notifications', 'not', nn], ['gr', 'Réglages', 'set']].map((a) => `<button class="cd r" data-g="${a[2]}" style="margin-bottom:8px;padding:12px 14px"><i class="l" data-i="${a[0]}"></i><b class="sp" style="font-weight:600">${a[1]}</b>${a[3] ? `<span class="tg on">${a[3]}</span>` : ''}<i class="m" data-i="ch"></i></button>`).join('')}
  <button class="cd r" data-so style="margin-bottom:8px;padding:12px 14px"><i class="m" data-i="lo"></i><b class="sp" style="font-weight:600">Se déconnecter</b></button>`;
};
R.set = () => {
  const u = me();
  $('#set').innerHTML = `${hd('Réglages', 'pro')}${H17('Vos informations', '6px 0 12px')}${fl('u-name', 'Nom complet', 'text', u.name, 'name')}${fl('u-phone', 'Téléphone', 'tel', u.phone, 'tel')}<label class="cd" style="display:block;padding:9px 14px;margin-bottom:8px;opacity:.7"><div class="m s">E-mail, utilisé pour vous connecter</div><input class="fi" value="${esc(u.email)}" disabled></label><button class="bt" data-us style="margin-top:6px">Enregistrer</button>
  ${H17('Mot de passe')}${fl('u-cur', 'Mot de passe actuel', 'password', '', 'current-password')}${fl('u-new', 'Nouveau mot de passe, 8 caractères minimum', 'password', '', 'new-password')}<button class="bt o" data-up style="height:48px">Changer le mot de passe</button>
  ${H17('Apparence')}<p class="m s">L’organisateur choisit les couleurs de l’application. Thème actuel : ${S.theme === 'light' ? 'blanc' : 'noir'}.</p>
  ${H17('Installer l’application')}<p class="m s">Sur iPhone : bouton Partager, puis « Sur l’écran d’accueil ». Sur Android : menu ⋮, puis « Installer l’application » ou « Ajouter à l’écran d’accueil ».</p>
  <button class="cd r" data-so style="margin-top:22px;padding:12px 14px"><i class="m" data-i="lo"></i><b class="sp" style="font-weight:600">Se déconnecter</b></button>`;
};

/* ---------------- notifications ---------------- */
const NOTE_GO = { chat: 'chat', cb: 'chat', rk: 'res', cm: 'gal', cd: 'myr', ck: 'myr', ml: 'myr' };
R.not = () => {
  const l = S.notifications || [];
  $('#not').innerHTML = hd('Notifications', 'pro') + (l.length ? l.map((a) => { const g = NOTE_GO[a.kind] || NOTE_GO[a.icon]; return `<${g ? `button data-g="${g}"` : 'div'} class="cd r" style="margin-bottom:8px;${a.read ? '' : 'border-color:#3d5c00'}"><span class="ic" style="border-radius:50%"><i data-i="${esc(a.icon)}"></i></span><div class="sp" style="min-width:0"><b>${esc(a.title)}</b><div class="m s" style="overflow-wrap:anywhere">${esc(a.body)}</div></div><span class="m s" style="white-space:nowrap">${ago(a.at)}</span></${g ? 'button' : 'div'}>`; }).join('') : '<p class="m c" style="padding:40px 0">Aucune notification pour le moment.</p>');
  if (l.some((x) => !x.read)) api.post('/notifications/read').then(() => { l.forEach((x) => (x.read = 1)); prevNotes = 0; badges(); }).catch(() => {});
};
const ago = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? 'à l’instant' : s < 3600 ? `il y a ${(s / 60) | 0} min` : s < 86400 ? `il y a ${(s / 3600) | 0} h` : s < 86400 * 30 ? `il y a ${(s / 86400) | 0} j` : new Date(t).toLocaleDateString(LOC, { day: 'numeric', month: 'short' }); };

/* ---------------- coaching ---------------- */
R.coach = () => {
  const s = S.site, c = S.coach, sv = S.svc, pk = S.pkg, ts = S.tst, fq = S.faq, u = me();
  const chatCard = S.chat.eligible ? coachCard('20px 0 0')
    : `<div class="cd r" style="margin-top:20px"><span class="ic"><i data-i="lk"></i></span><div class="sp"><b>Chat privé avec votre coach</b><div class="m s">${esc(S.chat.gate)}</div></div></div>`;
  $('#coach').innerHTML = `<div class="ph p5 f" style="height:310px;margin:0 -18px;display:flex;align-items:flex-end;padding:0 18px 22px"><div><div class="k" style="font-size:33px">${esc(s.cTitle).replace(/\. /g, '.<br>')}</div><p class="m" style="margin:12px 0 14px;font-size:13px">Un coaching privé construit pour vous, de la première séance au jour de la course.</p><button class="bt o" data-j="" style="width:auto;padding:0 22px;height:46px">Commencer mon coaching <i data-i="ar"></i></button></div></div>
  ${chatCard}${H17('Services de coaching')}<div class="g" style="grid-template-columns:1fr 1fr">${sv.map((x) => `<button class="cd" data-j="${esc(x.name)}" style="padding:12px"><div class="ph p1" style="height:70px;border-radius:12px;margin-bottom:10px;background-position:50% ${(x.name.length * 7) % 90}%;${bg(x.img)}"></div><b class="s">${esc(x.name)}</b></button>`).join('')}</div>
  ${H17('Votre coach')}<div class="cd r" style="align-items:flex-start"><div class="ph" id="cpp" style="width:88px;height:104px;border-radius:16px;flex:none"></div><div class="sp"><b style="font-size:17px">${esc(c.name)}</b><div class="l s">${esc(c.title)}</div><p class="m s" style="margin:6px 0">${esc(c.bio)}</p><p class="s">${[c.quals, c.exp].filter(Boolean).map(esc).join('. ')}${c.quals || c.exp ? '.' : ''}</p><p class="m s">${esc(c.spec)}</p>${c.ig ? `<a class="l s b" href="${esc(c.ig)}" target="_blank" rel="noopener">Instagram</a>` : ''}</div></div>
  ${H17('Formules de coaching')}${pk.map((x) => `<div class="cd gl" style="margin-bottom:12px">${x.img ? `<div class="ph" style="height:110px;border-radius:14px;margin-bottom:12px;${bg(x.img)}"></div>` : ''}<div class="r"><b class="sp" style="font-size:16px">${esc(x.name)}</b><b class="k l" style="font-size:24px">${x.price} TND</b></div><p class="m s" style="margin:6px 0 10px">${esc(x.desc)}</p><div class="r s" style="flex-wrap:wrap;margin-bottom:10px"><span class="tg">${x.sess ? x.sess + ' ' + pl(x.sess, 'séance', 'séances') : 'En ligne'}</span>${x.dur ? `<span class="tg">${esc(x.dur)}</span>` : ''}</div>${x.inc.split(',').filter((i) => i.trim()).map((i) => `<div class="r s" style="margin-bottom:4px"><i class="l" data-i="ck"></i>${esc(i.trim())}</div>`).join('')}<p class="s" style="margin:10px 0;color:#fbbf24">${esc(st('mode', x.mode))}</p><button class="bt" data-j="${esc(x.name)}" style="height:48px">Demander cette formule</button></div>`).join('')}
  ${ts.length ? H17('Ce que disent nos clients') + `<div class="hs">${ts.map((x) => `<div class="cd">${x.img ? `<div class="ph" style="width:44px;height:44px;border-radius:50%;margin-bottom:8px;${bg(x.img)}"></div>` : ''}<div class="l" aria-label="${x.stars} sur 5">${'★'.repeat(Math.max(0, Math.min(5, x.stars)))}</div><p class="s" style="margin:8px 0">${esc(x.text)}</p><b class="s">${esc(x.name)}</b></div>`).join('')}</div>` : ''}
  ${fq.length ? H17('Questions fréquentes') + fq.map((x) => `<details><summary>${esc(x.q)}</summary><p class="m s" style="margin-top:8px">${esc(x.a)}</p></details>`).join('') : ''}
  <b id="cft" style="display:block;font-size:17px;margin:26px 0 12px">Demander un coaching privé</b>
  <div id="cf">${fl('q-name', 'Nom complet', 'text', u.name, 'name')}${fl('q-phone', 'Téléphone', 'tel', u.phone, 'tel')}${fl('q-email', 'Adresse e-mail', 'email', u.email, 'email')}<label class="cd" style="display:block;padding:9px 14px;margin-bottom:8px"><div class="m s">Service ou formule</div><select class="fi" id="q-svc">${[...sv.map((x) => x.name), ...pk.map((x) => x.name)].map((x) => `<option>${esc(x)}</option>`).join('')}</select></label><div class="g" style="grid-template-columns:1fr 1fr;gap:8px">${fl('q-date', 'Date souhaitée', 'date', '')}${fl('q-time', 'Heure souhaitée', 'time', '')}</div>${fl('q-msg', 'Message', 'text', '')}<button class="bt" id="qs" style="margin-top:6px">Envoyer la demande <i data-i="ar"></i></button><p class="m s c" style="margin-top:10px">Contact : ${esc(s.phone)}${s.phone && s.email ? ', ' : ''}${esc(s.email)}</p></div>`;
  $('#cpp').style.backgroundImage = 'var(--cp,var(--p5))';
  badges();
};
async function sendRequest() {
  const v = (i) => $('#q-' + i).value.trim();
  const r = { name: v('name'), phone: v('phone'), email: v('email'), svc: v('svc'), date: v('date'), time: v('time'), msg: v('msg') };
  if (!r.name || r.phone.replace(/\D/g, '').length < 8 || !/^\S+@\S+\.\S+$/.test(r.email)) { toast('Saisissez votre nom, votre téléphone et un e-mail valide'); return; }
  $('#qs').disabled = true;
  try { await api.post('/requests', r); } catch (e) { toast(e.message); $('#qs').disabled = false; return; }
  await load();
  const p = S.pkg.find((x) => x.name === r.svc);
  $('#cf').innerHTML = `<div class="cd gl c" style="padding:26px 18px"><div class="ic" style="margin:0 auto 12px"><i data-i="ck"></i></div><b style="font-size:17px">Demande envoyée</b><p class="m s" style="margin-top:8px">${esc(S.coach.name)} vous répond bientôt.${p ? ` Prix : ${p.price} TND. ${esc(st('mode', p.mode))}.` : ''} Le paiement se fait sur place une fois que le coach a confirmé. Le chat privé avec votre coach s’ouvre dès que votre demande est acceptée.</p></div>`;
  ico();
}

/* ---------------- chat ---------------- */
let pend = '', lt = 0, adminOnline = false, shown = -1;
const hmv = (ms) => new Date(ms).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' });
const dyl = (ms) => { const d = new Date(ms), n = new Date(); return d.toDateString() === n.toDateString() ? 'Aujourd’hui' : d.toDateString() === new Date(n - DAY).toDateString() ? 'Hier' : d.toLocaleDateString(LOC, { day: 'numeric', month: 'short' }); };
const bub = (msgs) => { let h = '', ld = ''; msgs.forEach((m) => { const d = dyl(m.at); if (d !== ld) { h += `<div class="dy">${d}</div>`; ld = d; } const mine = m.from === 'c'; h += `<div class="mg${mine ? ' me' : ''}"><div class="bb">${m.img ? `<img src="${esc(api.file(m.img))}" alt="Photo dans le chat" data-v>` : ''}${esc(m.t)}</div><div class="mt">${hmv(m.at)}${mine ? `<span class="${m.seen ? 'sn' : ''}" title="${m.seen ? 'Vu' : 'Envoyé'}"> ✓✓</span>` : ''}</div></div>`; }); return h || '<p class="m c" style="margin:auto">Aucun message pour le moment. Dites bonjour !</p>'; };
/* Keep the newest message in view, including after photos finish loading. */
const toBottom = (el) => {
  const go2 = () => { el.scrollTop = el.scrollHeight; };
  go2(); requestAnimationFrame(go2);
  el.querySelectorAll('img').forEach((i) => { if (!i.complete) i.addEventListener('load', go2, { once: true }); });
};
R.chat = () => {
  if (!$('#cm')) {
    $('#chat').innerHTML = `<div class="hd" style="padding:14px 16px;border-bottom:1px solid var(--bd)"><button class="ic" data-g="coach" aria-label="Retour"><i data-i="bk"></i></button><div class="ph av" id="cav" style="width:44px;height:44px"></div><div class="sp"><b id="cnm">Coach</b><div class="m s"><span class="sdot" id="sd"></span><span id="cst">Répond en quelques heures</span></div></div></div><div class="msgs" id="cm" aria-live="polite"></div><div class="s l" id="ty" hidden style="padding:0 18px 6px">Votre coach écrit…</div><div class="pvw" id="pvw" hidden></div><div class="cmp"><button class="ic" data-ph aria-label="Joindre une photo"><i data-i="cm"></i></button><textarea id="cin" rows="1" placeholder="Écrire un message" aria-label="Message" maxlength="1000"></textarea><button class="ic snd" data-send aria-label="Envoyer le message"><i data-i="sd"></i></button></div>`;
    shown = -1;
  }
  $('#cnm').textContent = S.coach.name || 'Coach';
  $('#cav').style.backgroundImage = 'var(--cp,var(--p5))';
  const el = $('#cm'), near = el.scrollHeight - el.scrollTop - el.clientHeight < 120, keep = el.scrollTop;
  el.innerHTML = bub(S.chat.msgs);
  if (shown < 0 || S.chat.msgs.length !== shown || near) toBottom(el); else el.scrollTop = keep;
  shown = S.chat.msgs.length;
  stat();
  if (S.chat.unread || S.notifications.some((n) => n.kind === 'chat' && !n.read)) api.post('/chat/seen').then(() => { S.chat.unread = 0; S.notifications.forEach((n) => { if (n.kind === 'chat') n.read = 1; }); prevUnread = 0; badges(); }).catch(() => {});
};
const stat = () => { const d = $('#sd'), s = $('#cst'); if (d) d.className = 'sdot' + (adminOnline ? ' on' : ''); if (s) s.textContent = adminOnline ? 'En ligne' : 'Répond en quelques heures'; };
const pv = () => { const p = $('#pvw'); p.hidden = !pend; p.innerHTML = pend ? `<img src="${pend}" alt="Photo à envoyer"><span class="m s sp">Photo prête à envoyer</span><button class="m s" data-px2>Retirer</button>` : ''; };
async function sendMsg() {
  const i = $('#cin'), v = i.value.trim().slice(0, 1000);
  if (!v && !pend) return;
  const img = pend; i.value = ''; i.style.height = 'auto'; pend = ''; pv();
  try { await api.upload('/chat/messages', api.form({ text: v }, img ? [['file', img]] : [])); await load(); R.chat(); toBottom($('#cm')); }
  catch (e) { toast(e.message); i.value = v; pend = img; pv(); }
}

/* ---------------- image picking ---------------- */
function pick(cb, max, asp, circle) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.style.display = 'none'; document.body.appendChild(i);
  i.onchange = () => {
    const f = i.files[0]; i.remove(); if (!f) return;
    if (!/^image\//.test(f.type) || f.size > 10e6) { toast('Utilisez une photo de moins de 10 Mo'); return; }
    const r = new FileReader(); r.onerror = () => toast('Échec de l’envoi. Réessayez.');
    r.onload = () => { const m = new Image(); m.onerror = () => toast('Cette image ne peut pas être lue'); m.onload = () => {
      if (asp != null) window.HZC(m, { asp, max, circle }).then((x) => x && cb(x));
      else { const k = Math.min(1, max / Math.max(m.width, m.height)), c = document.createElement('canvas'); c.width = Math.max(1, (m.width * k) | 0); c.height = Math.max(1, (m.height * k) | 0); c.getContext('2d').drawImage(m, 0, 0, c.width, c.height); cb(c.toDataURL('image/jpeg', 0.82)); }
    }; m.src = r.result; };
    r.readAsDataURL(f);
  };
  i.click();
}

/* ---------------- lightbox ---------------- */
function lightbox(src, bgClass) {
  const o = document.createElement('div'); o.className = 'lbx'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Photo');
  o.style.cssText = 'display:grid;place-items:center;cursor:zoom-out';
  o.innerHTML = src ? `<img src="${esc(src)}" alt="Photo" style="max-width:100%;max-height:100%">` : `<div class="ph ${bgClass}" style="position:absolute;inset:0;background-size:contain;background-repeat:no-repeat"></div>`;
  const close = () => { o.remove(); document.removeEventListener('keydown', k); };
  const k = (e) => e.key === 'Escape' && close();
  o.onclick = close; document.addEventListener('keydown', k);
  $('.app').appendChild(o);
}

/* ---------------- events ---------------- */
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button,[data-v],[data-hl],a[download]');
  if (!b) return;
  const d = b.dataset;
  if (b.matches('img[data-v]')) return lightbox(b.src);
  if (d.hl !== undefined) return lightbox(null, [...b.classList].find((c) => /^p\d$/.test(c)));
  if (d.g) {
    if (d.am && d.g === 'auth') authMode = d.am;
    if (d.g === 'auth' && active() !== 'auth' && active() !== 'wel') pending = pending || active();
    return go(d.g);
  }
  if (d.am) return setAuth(d.am);
  if (d.rs) {
    if (Date.now() < resendAt) return;
    resendAt = Date.now() + 45000;
    try { await api.post('/auth/resend', { email: authEmail, purpose: d.rs }); toast('Nouveau code envoyé'); } catch (er) { toast(er.message); }
    return;
  }
  if (d.c !== undefined) { cur = d.c || (nextComp() || {}).id; return go('comp'); }
  if (d.s) return step(+d.s);
  if (d.rc) { RC = d.rc; return go('res'); }
  if (d.gt !== undefined) { gt = +d.gt; R.gal(); return ico(); }
  if (d.dla !== undefined) { S.gallery.photos.forEach((p, i) => setTimeout(() => { const a = document.createElement('a'); a.href = api.file(p.img) + '&dl=1'; a.download = `hybridz-photo-${i + 1}.jpg`; document.body.appendChild(a); a.click(); a.remove(); }, i * 400)); return; }
  if (d.j !== undefined) {
    if (active() !== 'coach') go('coach');
    if (d.j && $('#q-svc')) $('#q-svc').value = d.j;
    return $('#cft').scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' });
  }
  if (b.id === 'qs') return sendRequest();
  if (d.ava !== undefined) return pick(async (x) => { try { await api.upload('/me/avatar', api.form({}, [['file', x, 'avatar.jpg']])); await load(); R.pro(); ico(); toast('Photo de profil mise à jour'); } catch (er) { toast(er.message); } }, 500, 1, true);
  if (d.avr !== undefined) { try { await api.del('/me/avatar'); await load(); R.pro(); ico(); toast('Photo de profil retirée'); } catch (er) { toast(er.message); } return; }
  if (d.so !== undefined) return signOut();
  if (d.us !== undefined) { try { await api.patch('/me', { name: $('#u-name').value, phone: $('#u-phone').value }); await load(); toast('Informations enregistrées'); } catch (er) { toast(er.message); } return; }
  if (d.up !== undefined) { try { await api.post('/me/password', { current: $('#u-cur').value, next: $('#u-new').value }); $('#u-cur').value = $('#u-new').value = ''; toast('Mot de passe modifié'); } catch (er) { toast(er.message); } return; }
  if (d.ph !== undefined) return pick((x) => { pend = x; pv(); }, 1100);
  if (d.send !== undefined) return sendMsg();
  if (d.px2 !== undefined) { pend = ''; pv(); }
});
document.addEventListener('change', (e) => {
  if (e.target.name === 'pk') F.photo = e.target.value === '1';
  if (e.target.id === 'f-cat') { const p = $('#f-pl'); p.hidden = !DOUBLE.test(e.target.value); if (!p.hidden) $('#f-partner').focus(); }
});
document.addEventListener('input', (e) => {
  if (e.target.classList.contains('code')) { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); if (e.target.value.length === 6 && authMode === 'code') e.target.form.requestSubmit(); return; }
  if (e.target.id !== 'cin') return;
  const i = e.target; i.style.height = 'auto'; i.style.height = Math.min(120, i.scrollHeight) + 'px';
  if (Date.now() - lt > 1500) { lt = Date.now(); api.post('/chat/typing').catch(() => {}); }
});
document.addEventListener('keydown', (e) => { if (e.target.id === 'cin' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMsg(); } });

/* Live updates: reload data and refresh what is on screen without disturbing forms being filled in. */
let syncT, prevUnread = 0, prevNotes = 0;
const primeCounters = () => { prevUnread = me() ? S.chat.unread : 0; prevNotes = unreadNotes(); };
api.on('sync', () => {
  if (!me()) return;
  clearTimeout(syncT);
  syncT = setTimeout(async () => {
    if (!(await load()) || !me()) return;
    const a = active(), u = S.chat.unread, nn = unreadNotes();
    if (a === 'chat') R.chat();
    else if (u > prevUnread) toast('Nouveau message de votre coach');
    else if (nn > prevNotes) { const x = S.notifications.find((n) => !n.read); if (x) toast(x.title); }
    prevUnread = u; prevNotes = nn;
    const typing = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (!typing && ['home', 'comp', 'dash', 'res', 'gal', 'pro', 'myr', 'not'].includes(a)) { R[a](); ico(); }
    if (a === 'coach' && !typing && !($('#q-msg') && $('#q-msg').value)) { R.coach(); ico(); }
    badges();
  }, 250);
});
api.on('typing', (d) => { if (d.from === 'a' && active() === 'chat') { const t = $('#ty'); t.hidden = false; clearTimeout(window.tt2); window.tt2 = setTimeout(() => (t.hidden = true), 3200); } });
api.on('presence', (d) => { adminOnline = !!d.adminOnline; stat(); });

/* ---------------- start ---------------- */
(async () => {
  ico();
  if (api.token) $('.app').classList.add('boot'); // checking the saved login: hide the sign-in buttons meanwhile
  await load();
  welcome();
  if (!S) { $('.app').classList.remove('boot'); return; }
  primeCounters();
  if (me()) api.live();
  const h = location.hash.slice(1);
  if (h && R[h] && h !== 'reg' && h !== 'auth') go(h);
  else if (me() && !h) go('dash');
  badges();
  $('.app').classList.remove('boot');
})();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
})();
