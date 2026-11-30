/* HYBRID Z admin app (organizer and coach), en français. Phone: bottom bar + "Plus". PC: sidebar, side panel, two-pane chat. */
(() => {
'use strict';
const api = window.HZAPI;
const LOC = api.LOC;
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const P = (n) => String(n).padStart(2, '0');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fd = (d) => (d ? new Date(d + 'T00:00').toLocaleDateString(LOC, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Date à venir');
const fdt = (t) => new Date(t).toLocaleString(LOC, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fds = (t) => new Date(t).toLocaleDateString(LOC, { day: 'numeric', month: 'short' });
const TF = (s) => { if (s == null || isNaN(s)) return ''; const t = Math.round(s * 10) / 10, h = (t / 3600) | 0, m = ((t % 3600) / 60) | 0, x = t % 60; return (h ? h + ':' + P(m) : P(m)) + ':' + (x < 10 ? '0' : '') + (Number.isInteger(x) ? x : x.toFixed(1)); };
const PA = (v) => { v = String(v).trim().replace(',', '.'); if (!v) return null; const a = v.split(':').map(Number); if (a.some((x) => isNaN(x) || x < 0) || a.length > 3) return null; return a.length === 3 ? a[0] * 3600 + a[1] * 60 + a[2] : a.length === 2 ? a[0] * 60 + a[1] : a[0]; };
const DAY = 864e5;
const num = (n) => Number(n).toLocaleString(LOC);
const pl = (n, one, many) => (n > 1 ? many : one);
const ini = (n) => esc(String(n || '?').split(' ').map((w) => w[0]).join('').slice(0, 2));
const ago = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? 'à l’instant' : s < 3600 ? `il y a ${(s / 60) | 0} min` : s < 86400 ? `il y a ${(s / 3600) | 0} h` : s < 86400 * 30 ? `il y a ${(s / 86400) | 0} j` : fds(t); };
const desk = () => matchMedia('(min-width:1024px)').matches;

/* French wording of the status values stored by the server (the database keeps the English values) */
const L = {
  reg: { Paid: 'Payée', Pending: 'En attente', Cancelled: 'Annulée', All: 'Toutes' },
  comp: { Upcoming: 'À venir', Open: 'Ouvert', Full: 'Complet', Closed: 'Fermé', Completed: 'Terminé', Cancelled: 'Annulé' },
  req: { 'New Request': 'Nouvelle demande', 'Pending Confirmation': 'À confirmer', Confirmed: 'Confirmée', Completed: 'Terminée', Cancelled: 'Refusée ou annulée' },
  pay: { Pending: 'En attente', Paid: 'Payé', 'Not required': 'Non requis' },
  mode: { 'Pay in person': 'Paiement sur place', 'Deposit in person': 'Acompte sur place', 'Confirm first, then pay in person': "Confirmation d'abord, puis paiement sur place" },
};
const lb = (k, v) => (L[k] && L[k][v]) || v;
/* Ready-made categories, one tap each in the competition editor */
const HX = ['HYROX Homme', 'HYROX Femme', 'HYROX Double Homme', 'HYROX Double Femme', 'HYROX Double Mixte', 'HYBRID', 'CROSSFIT'];
const catsOf = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
const payTxt = (p) => (p === 'Paid' ? 'Payé' : 'Paiement ' + lb('pay', p).toLowerCase());

const I = { tr: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3', rk: 'M4 20h16M6 20v-7h4v7M10 20V8h4v12M14 20v-9h4v9', cm: 'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 1 0 .01 0z', ca: 'M3 6h18v15H3zM8 3v4M16 3v4M3 10h18', pn: 'M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12zM12 6.5a2.5 2.5 0 1 0 .01 0z', ml: 'M3 5h18v14H3zM3 7l9 6 9-6', ck: 'M5 12.5l4.5 4.5L19 7.5', hm: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', gr: 'M12 9a3 3 0 1 0 .01 0zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2', cd: 'M2 5h20v14H2zM2 10h20', bk: 'M15 5l-7 7 7 7', bt: 'M13 2L5 14h6l-1 8 8-12h-6z', tm: 'M12 5a8 8 0 1 0 .01 0zM12 9v4l2.5 2M9 2h6', dl: 'M12 4v11M7 11l5 5 5-5M5 20h14', gp: 'M9 4.5a3.5 3.5 0 1 0 .01 0zM2 20a7 7 0 0 1 14 0M16 4.5a3.5 3.5 0 0 1 0 7M22 20a7 7 0 0 0-4-6.3', ba: 'M4 20V4M4 20h16M8 16v-5M13 16V8M18 16v-3', sr: 'M11 4a7 7 0 1 0 .01 0zM20 20l-4-4', mn: 'M12 3a9 9 0 1 0 .01 0zM14.5 9c-.5-1-4.5-1-4.5 1.2 0 2.6 4.5 1.6 4.5 4.1 0 2-4 2.2-4.8.7M12 6.5V8M12 16v1.5', us: 'M12 4a4 4 0 1 0 .01 0zM4 21a8 8 0 0 1 16 0', sd: 'M3 11l18-8-8 18-2-8z', cb: 'M4 5h16v11H9l-5 4z', ar: 'M5 12h14M13 6l6 6-6 6', ch: 'M9 5l7 7-7 7', lo: 'M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H4', bl: 'M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0', mr: 'M5 12h.01M12 12h.01M19 12h.01', up: 'M12 20V8M7 13l5-5 5 5M5 4h14', lk: 'M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3', ky: 'M15 7a4 4 0 1 0-3.9 5L4 19v2h3v-2h2v-2h2l1.1-1.1A4 4 0 0 0 15 7z' };
const ico = () => $$('[data-i]').forEach((e) => { if (e.dataset.d !== e.dataset.i) { e.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[e.dataset.i] || ''}"/></svg>`; e.dataset.d = e.dataset.i; } });
let tmo; const toast = (m) => { const t = $('#ts'); t.textContent = m; t.classList.add('on'); clearTimeout(tmo); tmo = setTimeout(() => t.classList.remove('on'), 3200); };
const hd = (t, back, right) => `<div class="hd"><button class="ic bk" data-nav="${back || 'd'}" aria-label="Retour"><i data-i="bk"></i></button><b class="sp c" style="font-size:17px">${t}</b>${right || '<span style="width:44px"></span>'}</div>`;
const X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const tgs = (s) => (s === 'Paid' ? 'ok' : s === 'Pending' ? 'w' : 'er');
const run = async (fn, okMsg) => { try { const r = await fn(); if (okMsg) toast(okMsg); await load(); return r || true; } catch (e) { toast(e.message); return false; } };
const avatar = (c, size) => `<span class="ic" style="border-radius:50%;${size ? `width:${size}px;height:${size}px;` : ''}${c && c.avatar ? `background:url('${esc(api.file(c.avatar))}') center/cover` : ''}">${c && c.avatar ? '' : ini(c ? c.name : '?')}</span>`;

/* ---------------- state ---------------- */
let S = null, online = new Set();
const cname = (id) => (S.comps.find((c) => c.id === id) || {}).name || 'Compétition';
const client = (id) => S.clients.find((c) => c.id === id);
const elig = (id) => S.chatIds.includes(id);
const unread = () => (S ? S.threads.reduce((n, t) => n + t.msgs.filter((m) => m.from === 'c' && !m.seen).length, 0) : 0);
const counts = () => (S ? { pay: S.regs.filter((r) => r.status === 'Pending').length, req: S.req.filter((r) => r.status === 'New Request').length, msg: unread(), unv: S.clients.filter((c) => !c.verified).length } : {});

async function load() {
  try { S = await api.get('/admin/state'); } catch (e) { if (api.token) toast(e.message); return false; }
  applyLook();
  return true;
}
function applyLook() {
  document.documentElement.dataset.theme = S.theme || 'dark';
  const r = document.documentElement.style;
  ['--sp', '--hero', '--cb', '--cp', '--p3', '--p2', '--p4', '--p1', '--p5', '--ah', '--p7', '--L', '--W', '--Z'].forEach((k) => (S.media[k] ? r.setProperty(k, `url("${S.media[k]}")`) : r.removeProperty(k)));
}

/* ---------------- menu ---------------- */
const NAV = [
  { g: '', items: [['d', 'hm', 'Tableau de bord']] },
  { g: 'Challenges', items: [['p', 'gp', 'Réservations', 'pay'], ['rp', 'cm', 'Photos de course'], ['ev', 'tm', 'Résultats et chronos'], ['cms:comps', 'tr', 'Compétitions']] },
  { g: 'Coaching', items: [['cc', 'bt', 'Clients coaching', 'req'], ['msg', 'cb', 'Messages', 'msg'], ['cms:pkg', 'ml', 'Formules et coach']] },
  { g: 'Personnes', items: [['cl', 'us', 'Tous les clients', 'unv']] },
  { g: 'Réglages', items: [['cms:site', 'gr', 'Site et apparence'], ['log', 'ba', 'Journal d’activité'], ['cms:acct', 'ky', 'Compte']] },
];
const BAR = [['d', 'hm', 'Accueil'], ['p', 'gp', 'Réservations', 'pay'], ['rp', 'cm', 'Photos'], ['cc', 'bt', 'Coaching', 'req'], ['msg', 'cb', 'Messages', 'msg'], ['more', 'mr', 'Plus']];
const GRP = { comps: { t: 'Compétitions', k: ['comps'] }, pkg: { t: 'Formules et coach', k: ['pkg', 'svc', 'coach', 'tst', 'faq'] }, site: { t: 'Site et apparence', k: ['site', 'media', 'theme'] }, acct: { t: 'Compte', k: ['acct'] } };
const grpOf = (k) => Object.keys(GRP).find((g) => GRP[g].k.includes(k)) || 'comps';
const curNav = () => { const a = active(); return a === 'cms' ? 'cms:' + grpOf(ck) : a === 'thr' ? 'msg' : a; };

$('#nv').innerHTML = BAR.map((a) => `<button data-nav="${a[0]}" ${a[3] ? `data-b="${a[3]}"` : ''}><i data-i="${a[1]}"></i>${a[2]}</button>`).join('');
function sidebar() {
  $('#sb').innerHTML = `<div class="sbh"><i class="zm" role="img" aria-label="HYBRID Z"></i><div><i class="wm" style="display:block"></i><div class="l s b" style="margin-top:6px;letter-spacing:.16em">ADMIN</div></div></div>
  <nav aria-label="Menu principal">${NAV.map((s) => `${s.g ? `<div class="sbg">${s.g}</div>` : ''}${s.items.map((a) => `<button class="sbi" data-nav="${a[0]}"><i data-i="${a[1]}"></i><span class="sp">${a[2]}</span>${a[3] ? `<span class="nb" data-b="${a[3]}"></span>` : ''}</button>`).join('')}`).join('')}</nav>
  <div class="sbf"><div class="r">${S ? `<div class="ph p7 av" style="width:36px;height:36px"></div><div class="sp" style="min-width:0"><b class="s" style="display:block">${esc(S.admin.name)}</b><span class="m s">Administrateur</span></div>` : ''}<button class="ic" data-so aria-label="Se déconnecter" title="Se déconnecter"><i data-i="lo"></i></button></div></div>`;
}
function openMore() {
  $('#sheet').hidden = false; CL = null;
  $('#sheet').innerHTML = `<div role="dialog" aria-modal="true" aria-label="Tout le menu"><div class="r" style="margin-bottom:10px"><b class="sp" style="font-size:18px">Menu</b><button class="ic" data-cl aria-label="Fermer">${X}</button></div>
  ${NAV.map((s) => `${s.g ? `<div class="sbg">${s.g}</div>` : ''}${s.items.map((a) => `<button class="sbi" data-nav="${a[0]}"><i data-i="${a[1]}"></i><span class="sp">${a[2]}</span>${a[3] ? `<span class="nb" data-b="${a[3]}"></span>` : ''}</button>`).join('')}`).join('')}
  <button class="sbi" data-so style="margin-top:12px"><i data-i="lo"></i><span class="sp">Se déconnecter</span></button></div>`;
  badges(); ico();
}
const badges = () => {
  const c = counts(), cur = curNav();
  $$('[data-b]').forEach((e) => { const n = c[e.dataset.b] || 0; if (e.classList.contains('nb')) { e.textContent = n || ''; e.hidden = !n; } else e.dataset.u = n; });
  const more = $('#nv [data-nav=more]'); if (more) more.dataset.u = c.unv || 0;
  $$('#nv [data-nav], .sbi[data-nav]').forEach((b) => b.classList.toggle('on', b.dataset.nav === cur || (b.dataset.nav === 'more' && !BAR.some((x) => x[0] === cur))));
  document.title = (c.pay + c.req + c.msg ? `(${c.pay + c.req + c.msg}) ` : '') + 'HYBRID Z Admin';
};

/* ---------------- navigation ---------------- */
const R = {};
function go(id) {
  if (!S && id !== 'login') id = 'login';
  if (id === 't') { ET = 'tim'; id = 'ev'; }
  if (R[id]) R[id]();
  const two = desk() && (id === 'thr' || id === 'msg');
  if (two && id === 'msg') R.thr();
  if (two && id === 'thr') { if ($('#mq')) inbox(); else R.msg(); }
  $$('.scr').forEach((e) => e.classList.toggle('on', e.id === id || (two && (e.id === 'msg' || e.id === 'thr'))));
  const app = $('.app');
  app.classList.toggle('two', two);
  app.classList.toggle('in', id !== 'login');
  $('#nv').hidden = id === 'login';
  $('#sb').hidden = id === 'login';
  app.classList.toggle('chat', id === 'thr' && !desk());
  if (id !== 'thr') { const e = $('#' + id); if (e) e.scrollTop = 0; }
  badges(); ico();
}
function nav(key) {
  $('#sheet').hidden = true; CL = null;
  if (key === 'more') return openMore();
  if (key.startsWith('cms:')) { ck = GRP[key.slice(4)].k[0]; return go('cms'); }
  go(key);
}
const active = () => ($$('.scr.on')[0] || {}).id;
const threadOpen = () => $('#thr').classList.contains('on') && !!ACTV;
let wasDesk = desk();
addEventListener('resize', () => { if (desk() !== wasDesk) { wasDesk = desk(); if (S) go(threadOpen() ? 'thr' : active()); } });

/* ---------------- login and forgotten password ---------------- */
let lgMode = 'in', lgEmail = '';
R.login = () => {
  const head = `<div class="c" style="margin-bottom:26px"><i class="zm" style="width:120px;height:110px;margin:0 auto" role="img" aria-label="HYBRID Z"></i><i class="wm" style="width:160px;height:16px;margin:14px auto 0;display:block"></i><div class="l s b" style="margin-top:10px;letter-spacing:.2em">ADMIN</div></div>`;
  let body;
  if (lgMode === 'forgot') body = `<p class="m" style="margin-bottom:14px">Saisissez l’e-mail du compte administrateur. Nous y envoyons un code pour choisir un nouveau mot de passe.</p><form id="lf" novalidate><label class="fl"><span>E-mail</span><input id="l-e" type="email" autocomplete="username" value="${esc(lgEmail)}" required></label><button class="bt" type="submit">Recevoir un code <i data-i="ar"></i></button></form><button class="m s c" data-lm="in" style="width:100%;margin-top:16px">Retour à la connexion</button>`;
  else if (lgMode === 'reset') body = `<p class="m" style="margin-bottom:14px">Si ce compte existe, un code à 6 chiffres vient d’être envoyé à <b>${esc(lgEmail)}</b>.</p><form id="lf" novalidate><label class="fl"><span>Code à 6 chiffres</span><input id="l-c" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label><label class="fl"><span>Nouveau mot de passe, 8 caractères minimum</span><input id="l-p" type="password" autocomplete="new-password"></label><button class="bt" type="submit">Enregistrer et me connecter <i data-i="ar"></i></button></form><button class="m s c" data-lm="in" style="width:100%;margin-top:16px">Retour à la connexion</button>`;
  else body = `<form id="lf" novalidate><label class="fl"><span>E-mail</span><input id="l-e" type="email" autocomplete="username" value="${esc(lgEmail)}" required></label><label class="fl"><span>Mot de passe</span><input id="l-p" type="password" autocomplete="current-password" required></label><button class="bt" type="submit">Se connecter <i data-i="ar"></i></button></form><button class="l s b c" data-lm="forgot" style="width:100%;margin-top:16px">Mot de passe oublié ?</button><p class="m s c" style="margin-top:16px">Seul l’organisateur se connecte ici. Les athlètes utilisent l’application client.</p>`;
  $('#login').innerHTML = `<div class="lg">${head}${body}</div>`;
};
async function enter(o, msg) {
  api.setToken(o.token); api.live();
  if (await load()) { snap(); sidebar(); go('d'); if (msg) toast(msg); }
}
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'lf') return;
  e.preventDefault();
  const b = e.target.querySelector('button'); b.disabled = true;
  try {
    if (lgMode === 'in') { lgEmail = $('#l-e').value.trim(); await enter(await api.post('/auth/login', { email: lgEmail, password: $('#l-p').value, role: 'admin' })); }
    else if (lgMode === 'forgot') { lgEmail = $('#l-e').value.trim(); await api.post('/auth/forgot', { email: lgEmail, role: 'admin' }); lgMode = 'reset'; R.login(); ico(); }
    else await enter(await api.post('/auth/reset', { email: lgEmail, code: $('#l-c').value.trim(), password: $('#l-p').value, role: 'admin' }), 'Mot de passe modifié');
  } catch (er) { toast(er.message); } finally { b.disabled = false; }
});
window.addEventListener('hz:signedout', () => { S = null; lgMode = 'in'; R.login(); go('login'); toast('Veuillez vous reconnecter'); });
function signOut() { api.setToken(null); api.stop(); S = null; ACTV = null; lgMode = 'in'; R.login(); go('login'); toast('Vous êtes déconnecté'); }

/* ---------------- dashboard ---------------- */
let rvk = '7D';
R.d = () => {
  const rs = S.regs, pe = rs.filter((r) => r.status === 'Pending'), rv = rs.filter((r) => r.status === 'Paid').reduce((a, r) => a + r.total, 0), c = counts();
  const u = S.comps.filter((x) => x.on && (x.status === 'Open' || x.status === 'Upcoming')).sort((a, b) => ((a.date || '9') > (b.date || '9') ? 1 : -1))[0];
  const first = S.admin.name.split(' ')[0];
  const kp = [['gp', rs.filter((r) => r.status !== 'Cancelled').length, '', 'Réservations', 'data-nav="p"'], ['cd', pe.length, '', 'Paiements en attente', 'data-f="Pending"', 1], ['mn', rv, ' TND', 'Revenus encaissés', 'data-nav="p"'], ['bt', c.req, '', 'Demandes de coaching', 'data-nav="cc"']];
  $('#d').innerHTML = `<div class="hd dh"><div><i class="zm" role="img" aria-label="HYBRID Z"></i><i class="wm"></i></div><span class="sp"></span><span style="width:1px;height:46px;background:var(--li)"></span><div class="ph p7 av"><i class="od"></i></div><div><b>${esc(S.admin.name)}</b><div class="l s">Administrateur</div></div></div>
  <div class="ph p5 h" style="height:190px;margin:0 -18px;background-position:right center;display:flex;align-items:center;padding:0 18px"><div><div style="font-size:26px;font-weight:600">Bon retour,</div><div class="k l" style="font-size:50px;margin:6px 0 10px;text-shadow:0 0 26px rgba(168,255,0,.5)">${esc(first)}</div><div class="s" style="max-width:230px">Voici ce qui se passe chez HYBRID Z aujourd’hui.</div></div></div>
  <div class="g kp" id="kp" style="margin:14px 0">${kp.map((a) => `<button class="cd" ${a[4]} style="padding:14px"><span class="ic" style="width:38px;height:38px;border-radius:11px;${a[5] ? 'color:#fbbf24' : ''}"><i data-i="${a[0]}"></i></span><b class="k" data-n="${a[1]}" data-s="${a[2]}" style="display:block;font-size:${a[2] ? 21 : 28}px;margin-top:14px;${a[5] ? 'color:#fbbf24' : ''}">${num(a[1])}${a[2]}</b><div class="m s" style="margin-top:4px">${a[3]}</div></button>`).join('')}</div>
  <div class="dg">
  <div class="cd"><div class="r"><b class="sp" style="font-size:17px">En attente de paiement</b><button class="l s b" data-f="Pending">Tout voir</button></div>${pe.slice(0, 5).map((r) => `<div class="r" style="padding:10px 0;border-top:1px solid var(--bd)"><div class="sp" style="min-width:0"><b>${esc(r.name)}</b><div class="m s">${esc(r.id)}, ${esc(cname(r.comp))}, ${r.total} TND</div></div><button class="bt" data-pd="${r.id}" style="width:auto;height:40px;padding:0 14px;font-size:13px">Marquer payé</button></div>`).join('') || '<p class="m s" style="margin-top:10px">Tout est payé.</p>'}</div>
  <div class="cd"><div class="r"><b class="sp" style="font-size:17px">Revenus</b><div class="seg" id="sgm">${['7D', '30D', '90D'].map((k) => `<button class="${k === rvk ? 'on' : ''}" data-rv="${k}">${k.replace('D', ' j')}</button>`).join('')}</div></div><div class="r" style="margin-top:12px"><b class="k l" id="rvt" style="font-size:30px;text-shadow:0 0 22px rgba(168,255,0,.4)"></b><span class="tg ok" id="rvd"></span></div><svg id="rvc" viewBox="0 0 340 130" style="width:100%;height:auto;margin-top:8px;display:block" role="img" aria-label="Revenus encaissés dans le temps"></svg><div class="r m s" style="justify-content:space-between"><span id="rv1"></span><span>Aujourd’hui</span></div></div>
  ${c.req || c.msg ? `<button class="cd gl r" data-nav="${c.req ? 'cc' : 'msg'}"><span class="ic"><i data-i="${c.req ? 'bt' : 'cb'}"></i></span><div class="sp"><b>${c.req ? `${c.req} ${pl(c.req, 'nouvelle demande', 'nouvelles demandes')} de coaching` : ''}${c.req && c.msg ? ', ' : ''}${c.msg ? `${c.msg} ${pl(c.msg, 'message non lu', 'messages non lus')}` : ''}</b><div class="m s">Acceptez les demandes et répondez à vos clients.</div></div><span class="m"><i data-i="ch"></i></span></button>` : ''}
  ${u ? `<div class="cd gl"><div class="r"><i class="l" data-i="ca"></i><b class="sp" style="font-size:16px">Prochaine compétition</b><button class="l s b" data-nav="cms:comps">Modifier</button></div><hr><div class="r"><div style="width:104px;height:80px;border-radius:12px;flex:none;border:1px solid var(--bd);background:${u.img ? `url('${esc(u.img)}') center/cover` : '#000 var(--Z) center/62% no-repeat'}"></div><div class="sp g s" style="gap:8px"><b style="font-size:14px">${esc(u.name)}</b><div class="r"><i class="l" data-i="ca"></i>${fd(u.date)}, ${esc(u.time)}</div><div class="r"><i class="l" data-i="pn"></i>${esc(u.place)}</div></div></div><div class="r" style="justify-content:center;margin-top:12px;padding:9px;border:1px solid var(--li);border-radius:14px"><span class="s">Inscriptions</span><b class="l" style="font-size:18px">${esc(lb('comp', u.status)).toUpperCase()}</b></div></div>` : ''}
  <button class="cd gl r" data-nav="rp"><span class="ic"><i data-i="cm"></i></span><div class="sp"><b>Livrer des photos aux clients</b><div class="m s">Choisissez la compétition et le client, puis déposez ses photos. Elles apparaissent dans sa galerie dès que son inscription est payée.</div></div><span class="m"><i data-i="ch"></i></span></button>
  </div>
  <div class="r" style="margin:22px 0 12px"><i class="l" data-i="bt"></i><b style="font-size:17px">Actions rapides</b></div>
  <div class="g qa" id="qa">${[['gp', 'Réservations', 'p'], ['cd', 'Paiements', 'p', 'Pending'], ['cm', 'Photos de course', 'rp'], ['tm', 'Résultats et chronos', 'ev'], ['tr', 'Compétitions', 'cms:comps'], ['bt', 'Clients coaching', 'cc'], ['cb', 'Messages', 'msg'], ['ml', 'Formules et coach', 'cms:pkg'], ['us', 'Tous les clients', 'cl'], ['gr', 'Site et apparence', 'cms:site'], ['ba', 'Journal', 'log'], ['ky', 'Compte', 'cms:acct']].map((a) => `<button class="cd c" ${a[3] ? `data-f="${a[3]}"` : `data-nav="${a[2]}"`} style="padding:12px 4px"><span class="l" style="display:block"><i data-i="${a[0]}"></i></span><span class="s" style="display:block;margin-top:6px;line-height:1.25">${a[1]}</span></button>`).join('')}</div>
  <div class="r" style="margin:22px 0 10px"><b class="sp" style="font-size:17px">Activité récente</b><button class="l s b" data-nav="log">Tout voir</button></div><div id="ac" class="cd" style="padding:2px 14px">${logRows(S.log.slice(0, 6))}</div>`;
  rev(rvk); cnt();
};
const LI = { regs: 'cd', req: 'bt', comps: 'tr', times: 'tm', pubres: 'rk', cphotos: 'cm', clients: 'us', acts: 'tm', site: 'gr', coach: 'us', theme: 'gr', media: 'cm', pkg: 'ml', svc: 'ml', faq: 'ml', tst: 'ml', acct: 'ky' };
const logRows = (l) => l.map((a, i) => `<div class="r" style="padding:12px 0;${i ? 'border-top:1px solid var(--bd)' : ''}"><span class="l"><i data-i="${LI[a.k] || 'ck'}"></i></span><div class="sp" style="min-width:0"><b>${esc(a.who)} ${esc(a.a)}</b><div class="m s">${esc(a.n)}</div></div><span class="m s" style="white-space:nowrap">${ago(a.t)}</span></div>`).join('') || '<p class="m s" style="padding:10px 0">Aucune activité pour le moment.</p>';
R.log = () => { $('#log').innerHTML = hd('Journal d’activité') + '<p class="m s" style="margin-bottom:8px">Chaque modification faite dans l’admin, et chaque réservation ou demande d’un client.</p><div class="cd" style="padding:2px 14px">' + logRows(S.log) + '</div>'; };
const cnt = () => $$('#kp [data-n]').forEach((e) => { const n = +e.dataset.n, s = e.dataset.s || '', t0 = performance.now(), f = (t) => { const k = Math.min(1, (t - t0) / 900); e.textContent = num(Math.round(n * (1 - (1 - k) ** 3))) + s; if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); });
function rev(k) {
  rvk = k;
  const n = { '7D': [7, 7], '30D': [30, 10], '90D': [90, 12] }[k], bs = (n[0] / n[1]) * DAY, v = Array(n[1]).fill(0), now = Date.now();
  S.regs.forEach((r) => { if (r.status === 'Paid' && r.paidAt) { const i = n[1] - 1 - Math.floor((now - r.paidAt) / bs); if (i >= 0 && i < n[1]) v[i] += r.total; } });
  const d = v, mx = Math.max(1, ...d) * 1.12, p = d.map((x, i) => [(i * 340) / (d.length - 1), 120 - (x / mx) * 105]);
  let c = `M${p[0]}`; for (let i = 1; i < p.length; i++) { const m = (p[i - 1][0] + p[i][0]) / 2; c += `C${m},${p[i - 1][1]} ${m},${p[i][1]} ${p[i]}`; }
  $('#rvc').innerHTML = `<defs><linearGradient id="rg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8ff00" stop-opacity=".32"/><stop offset="1" stop-color="#a8ff00" stop-opacity="0"/></linearGradient></defs>${[25, 60, 95].map((y) => `<line x1="0" x2="340" y1="${y}" y2="${y}" stroke="#262626" stroke-dasharray="3 5"/>`).join('')}<path d="${c}L340,130L0,130Z" fill="url(#rg)" stroke="none"/><path d="${c}" pathLength="1" fill="none" stroke="#a8ff00" stroke-width="2.6" stroke-linecap="round" style="stroke-dasharray:1;stroke-dashoffset:1;animation:dr 1s ease forwards;filter:drop-shadow(0 0 6px #a8ff00)"/><circle cx="${p[p.length - 1][0]}" cy="${p[p.length - 1][1]}" r="5" fill="#050505" stroke="#a8ff00" stroke-width="2.5"/>`;
  $('#rvt').textContent = num(d.reduce((a, b) => a + b, 0)) + ' TND';
  const days = v.filter((x) => x > 0).length;
  $('#rvd').textContent = `${days} ${pl(days, 'jour de paiement', 'jours de paiement')}`;
  $('#rv1').textContent = { '7D': 'Il y a 7 jours', '30D': 'Il y a 30 jours', '90D': 'Il y a 90 jours' }[k];
  $$('#sgm button').forEach((b) => b.classList.toggle('on', b.dataset.rv === k));
}

/* ---------------- content (competitions, packages and coach, website and look, account) ---------------- */
const SC = {
  comps: { t: 'Compétitions', a: 'Nouvelle compétition', e: 'Modifier la compétition', df: () => ({ name: 'Nouvelle compétition', status: 'Upcoming', date: '', time: '08:00', place: '', price: 100, photo: 25, cap: 200, cats: HX.slice(0, 5).join(', '), desc: '', img: '', on: true }), ti: (r) => r.name, su: (r) => { const n = S.regs.filter((g) => g.comp === r.id && g.status !== 'Cancelled').length; return `${r.date ? fd(r.date) + (r.time ? ' à ' + r.time : '') : 'Sans date'}, ${r.place || 'Sans lieu'}, ${n}${r.cap ? ' / ' + r.cap : ''} ${pl(n, 'inscrit', 'inscrits')}`; }, st: (r) => r.status, sl: (r) => lb('comp', r.status), f: [['name', 'Nom de la compétition'], ['status', 'Statut', 's', Object.keys(L.comp), L.comp], ['date', 'Date', 'date'], ['time', 'Heure de départ. Les inscriptions se ferment automatiquement à ce moment-là.', 'time'], ['place', 'Lieu et adresse'], ['price', 'Prix de l’inscription (TND)', 'n'], ['photo', 'Option photographie (TND)', 'n'], ['cap', 'Nombre de places (0 pour illimité)', 'n'], ['cats', 'Catégories. Touchez pour ajouter ou retirer, ou écrivez-les séparées par des virgules.', 'cats'], ['desc', 'Description', 'a'], ['img', 'Image de couverture', 'i']] },
  pkg: { t: 'Formules', a: 'Nouvelle formule', e: 'Modifier la formule', df: () => ({ name: 'Nouvelle formule', desc: '', price: 100, sess: 1, dur: '', mode: 'Pay in person', inc: '', img: '', on: true }), ti: (r) => r.name, su: (r) => `${r.price} TND, ${r.sess ? r.sess + ' ' + pl(r.sess, 'séance', 'séances') : 'en ligne'}`, st: (r) => r.mode, sl: (r) => lb('mode', r.mode), f: [['name', 'Nom de la formule'], ['desc', 'Description', 'a'], ['price', 'Prix (TND)', 'n'], ['sess', 'Nombre de séances (0 pour en ligne)', 'n'], ['dur', 'Durée'], ['mode', 'Paiement', 's', Object.keys(L.mode), L.mode], ['inc', 'Inclus, séparé par des virgules'], ['img', 'Image de couverture', 'i']] },
  svc: { t: 'Services', a: 'Nouveau service', e: 'Modifier le service', df: () => ({ name: 'Nouveau service', desc: '', img: '', on: true }), ti: (r) => r.name, su: (r) => r.desc, f: [['name', 'Nom du service'], ['desc', 'Description', 'a'], ['img', 'Photo', 'i']] },
  coach: { t: 'Coach', one: 1, f: [['name', 'Nom du coach'], ['title', 'Titre'], ['bio', 'Biographie', 'a'], ['quals', 'Diplômes'], ['exp', 'Expérience'], ['spec', 'Spécialités'], ['ig', 'Lien Instagram'], ['img', 'Photo du coach', 'i']] },
  tst: { t: 'Témoignages', a: 'Nouveau témoignage', e: 'Modifier le témoignage', df: () => ({ name: '', text: '', stars: 5, img: '', on: true }), ti: (r) => r.name, su: (r) => r.text, f: [['name', 'Nom du client'], ['text', 'Avis', 'a'], ['stars', 'Note (1 à 5)', 'n'], ['img', 'Photo (uniquement avec son accord)', 'i']] },
  faq: { t: 'FAQ', a: 'Nouvelle question', e: 'Modifier la question', df: () => ({ q: '', a: '', on: true }), ti: (r) => r.q, su: (r) => r.a, f: [['q', 'Question'], ['a', 'Réponse', 'a']] },
  site: { t: 'Site', one: 1, f: [['heroA', 'Titre de l’accueil, ligne 1'], ['heroB', 'Titre de l’accueil, ligne 2'], ['sub', 'Sous-titre de l’accueil'], ['cta', 'Texte du bouton principal'], ['heroImg', 'Image de fond de l’accueil', 'i'], ['cTitle', 'Titre de la page coaching'], ['phone', 'Téléphone de contact'], ['email', 'E-mail de contact'], ['address', 'Adresse, affichée là où les clients paient'], ['ig', 'Lien Instagram']] },
  media: { t: 'Photos et logos', px: () => vMedia(), f: [] },
  theme: { t: 'Apparence', px: () => vTheme(), f: [] },
  acct: { t: 'Compte', px: () => vAcct(), f: [] },
  req: { t: 'Demande de coaching', no: 1, e: 'Demande de coaching', ti: (r) => r.name, f: [['name', 'Nom du client'], ['phone', 'Téléphone'], ['email', 'E-mail'], ['svc', 'Service ou formule demandé'], ['date', 'Date souhaitée', 'date'], ['time', 'Heure souhaitée', 'time'], ['msg', 'Message du client', 'a'], ['status', 'Statut de la demande', 's', Object.keys(L.req), L.req], ['pay', 'Paiement', 's', Object.keys(L.pay), L.pay], ['notes', 'Notes internes, jamais montrées au client', 'a']] },
};
let ck = 'comps', ed = null;
const tc = (s) => (/Open|Confirmed|Completed|Paid/.test(s) ? 'ok' : /Cancel|Full|Closed/.test(s) ? 'er' : 'w');
const dk = (k) => (SC[k].one ? S[k] : S[k] || []);
const fm = (k, r) => SC[k].f.map(([p, l, t, o, names]) => {
  const v = r[p] == null ? '' : r[p], i = 'x-' + p;
  if (t === 'a') return `<label class="fl"><span>${l}</span><textarea id="${i}">${esc(v)}</textarea></label>`;
  if (t === 'cats') return `<label class="fl"><span>${l}</span><input id="${i}" value="${esc(v)}"></label><div class="r" id="hx" style="flex-wrap:wrap;gap:6px;margin:-4px 0 14px">${hxChips(v)}</div>`;
  if (t === 's') return `<label class="fl"><span>${l}</span><select id="${i}">${o.map((x) => `<option value="${esc(x)}" ${x === v ? 'selected' : ''}>${esc(names ? names[x] || x : x)}</option>`).join('')}</select></label>`;
  if (t === 'i') return `<div class="fl"><span>${l}</span><div class="ph" style="height:130px;border-radius:14px;${v ? `background-image:url('${esc(v)}')` : ''}"></div><div class="r"><button class="bt o" data-img="${p}" style="height:44px;flex:1">${v ? 'Remplacer l’image' : 'Ajouter une image'}</button>${v ? `<button class="bt o" data-rm="${p}" style="height:44px;flex:1">Retirer</button>` : ''}</div></div>`;
  return `<label class="fl"><span>${l}</span><input id="${i}" type="${t === 'n' ? 'number' : t || 'text'}" ${t === 'n' ? 'min="0"' : ''} value="${esc(v)}"></label>`;
}).join('');
const hxChips = (v) => { const cur = catsOf(v); return HX.map((x) => `<button type="button" class="tg ${cur.includes(x) ? 'on' : ''}" data-cat="${esc(x)}" aria-pressed="${cur.includes(x)}">${cur.includes(x) ? '✓' : '+'} ${esc(x)}</button>`).join(''); };
const cap = () => SC[ed.k].f.forEach(([p, , t]) => { if (t !== 'i') { const e = $('#x-' + p); if (e) ed.r[p] = t === 'n' ? +e.value : e.value; } });
const contact = (r) => `<a class="bt o" style="height:42px;flex:1" href="tel:${esc(r.phone)}">Appeler</a><a class="bt o" style="height:42px;flex:1" href="mailto:${esc(r.email)}">E-mail</a><a class="bt o" style="height:42px;flex:1" target="_blank" rel="noopener" href="https://wa.me/${String(r.phone).replace(/\D/g, '')}">WhatsApp</a>`;
function view() {
  const s = SC[ed.k], b = '<button class="bt" data-sv>Enregistrer</button>';
  if (ed.inline) { $('#cml').innerHTML = `<div class="cd form">${fm(ed.k, ed.r)}${b}</div>`; ico(); return; }
  $('#sheet').hidden = false;
  const extra = ed.k === 'req' ? `<div class="r" style="margin:4px 0 14px;flex-wrap:wrap">${contact(ed.r)}${CHATOK(ed.r) ? `<button class="bt" data-ch="${ed.r.userId}" style="height:42px;flex:1">Chat</button>` : ''}</div>${CHATOK(ed.r) ? '' : '<p class="m s" style="margin:-6px 0 14px">Le chat privé s’ouvre quand la demande est acceptée (À confirmer ou Confirmée).</p>'}` : '';
  $('#sheet').innerHTML = `<div role="dialog" aria-modal="true"><div class="r" style="margin-bottom:16px"><b class="sp" style="font-size:18px">${ed.id ? s.e : s.a}</b><button class="ic" data-cl aria-label="Fermer">${X}</button></div>${fm(ed.k, ed.r)}${extra}${b}${ed.id && !s.no ? '<button class="bt o" data-dl style="margin-top:10px;color:#f87171;border-color:#5a2222;box-shadow:none">Supprimer</button>' : ''}</div>`;
  ico();
}
const CHATOK = (r) => r.userId && /^(Pending Confirmation|Confirmed|Completed)$/.test(r.status) && elig(r.userId);
function edit(k, id) { ed = { k, id, r: id ? { ...dk(k).find((x) => x.id === id) } : SC[k].df() }; view(); }
R.cms = () => {
  const g = grpOf(ck), s = SC[ck], d = dk(ck);
  $('#cmt').innerHTML = hd(GRP[g].t);
  $('#cmh').innerHTML = GRP[g].k.length > 1 ? GRP[g].k.map((x) => `<button class="tg ${x === ck ? 'on' : ''}" data-k="${x}">${SC[x].t}</button>`).join('') : '';
  if (s.px) { $('#cma').innerHTML = ''; s.px(); return; }
  if (s.one) { ed = { k: ck, id: null, inline: 1, r: { ...d } }; $('#cma').innerHTML = ''; view(); return; }
  $('#cma').innerHTML = s.a ? `<button class="bt" data-a style="margin-bottom:12px">+ ${s.a}</button>` : '';
  $('#cml').innerHTML = d.length ? d.map((r, i) => `<div class="cd r" style="margin-bottom:8px;padding:10px 12px"><div class="ph" style="width:52px;height:52px;border-radius:10px;flex:none;${r.img ? `background-image:url('${esc(r.img)}')` : ''}"></div><button class="sp" data-e="${esc(r.id)}" style="min-width:0"><b>${esc(s.ti(r))}</b><div class="m s" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.su(r))}</div></button>${s.st ? `<span class="tg ${tc(s.st(r))}">${esc(s.sl(r))}</span>` : ''}<button class="sw ${r.on !== false ? 'on' : ''}" data-tg="${esc(r.id)}" aria-label="Visible pour les clients" title="Visible pour les clients" aria-pressed="${r.on !== false}"></button><span class="g" style="gap:0"><button data-up="${i}" aria-label="Monter" class="m">▲</button><button data-dn="${i}" aria-label="Descendre" class="m">▼</button></span></div>`).join('') : '<p class="m c" style="padding:30px 0">Rien pour le moment. Ajoutez le premier élément.</p>';
};
async function save() {
  cap();
  const k = ed.k, s = SC[k], r = ed.r;
  if (!String((r.name != null ? r.name : r.q) || '').trim()) { toast('Veuillez d’abord saisir le nom'); return; }
  let msg = 'Enregistré. L’application client est à jour.';
  const ok = await run(async () => {
    if (k === 'site' || k === 'coach') await api.put('/admin/settings/' + k, r);
    else if (k === 'req') { const o = await api.put('/admin/requests/' + r.id, r); if (o.emailed) msg = `Enregistré. E-mail envoyé au client : ${lb('req', r.status)}`; }
    else if (ed.id) await api.put(`/admin/c/${k}/${ed.id}`, r);
    else await api.post(`/admin/c/${k}`, r);
  });
  if (!ok) return;
  toast(msg);
  if (!s.one) $('#sheet').hidden = true;
  refresh();
}
async function rm() {
  if (!confirm('Supprimer cet élément ? Cette action est définitive.')) return;
  if (await run(() => api.del(`/admin/c/${ed.k}/${ed.id}`), 'Supprimé')) { $('#sheet').hidden = true; R.cms(); ico(); }
}
function uploadImg(p) {
  const A = { coach: 0.75, svc: 2, tst: 1, pkg: 1.78, comps: 1.78, site: 1.78 };
  pick(async (x) => {
    cap();
    try { const o = await api.upload('/admin/upload', api.form({}, [['file', x, 'image.jpg']])); ed.r[p] = o.url; view(); toast('Image prête. Enregistrez pour la publier.'); }
    catch (e) { toast(e.message); }
  }, 1400, false, A[ed.k] || 1.78);
}

/* Photos and logos used in both apps */
const SL = [['--sp', 'Photo de l’écran d’accueil', '--p1'], ['--hero', 'Grande photo de l’accueil', '--p2'], ['--cb', 'Grande photo du coaching', '--p5'], ['--cp', 'Portrait du coach', '--p5'], ['--p3', 'Photo de compétition 1', '--p3'], ['--p2', 'Photo de compétition 2', '--p2'], ['--p4', 'Photo de compétition 3', '--p4'], ['--p1', 'Photo de galerie 1', '--p1'], ['--p5', 'Photo de galerie 2', '--p5'], ['--ah', 'Photo d’accueil de l’admin', '--p5'], ['--p7', 'Photo de profil de l’admin', '--p7'], ['--L', 'Logo complet', '--L'], ['--W', 'Logo, nom seul', '--W'], ['--Z', 'Logo, symbole Z', '--Z']];
const SLA = { '--sp': 5 / 6, '--hero': 16 / 9, '--cb': 4 / 3, '--cp': 3 / 4, '--p3': 4 / 3, '--p2': 4 / 3, '--p4': 4 / 3, '--p1': 1, '--p5': 1, '--ah': 2, '--p7': 1, '--L': 0, '--W': 0, '--Z': 0 };
const LG = (v) => /^--[LWZ]$/.test(v);
function vMedia() {
  const m = S.media;
  $('#cml').innerHTML = `<p class="m s" style="margin-bottom:12px">Remplacez n’importe quelle photo ou logo des applications. Le changement s’applique partout où la photo apparaît, pour tout le monde.</p><div class="g mg2">${SL.map((s) => `<div class="cd" style="padding:10px"><div style="height:92px;border-radius:12px;background:#111 var(${s[0]},var(${s[2]})) center/${LG(s[0]) ? 'contain' : 'cover'} no-repeat"></div><b class="s" style="display:block;margin:8px 0 6px">${s[1]}</b><div class="r"><button class="bt o" data-mu="${s[0]}" style="height:38px;flex:1;font-size:12px">Remplacer</button>${m[s[0]] ? `<button class="m s" data-mr="${s[0]}">Rétablir</button>` : ''}</div></div>`).join('')}</div>`;
}
function vTheme() {
  const t = S.theme;
  $('#cml').innerHTML = `<p class="m s" style="margin-bottom:12px">Choisissez l’apparence des deux applications.</p><div class="g" style="grid-template-columns:1fr 1fr;max-width:640px">${[['dark', 'Thème noir', '#050505', '#fff', 'Fond noir, texte blanc'], ['light', 'Thème blanc', '#fff', '#0a0a0a', 'Fond blanc, texte noir']].map((a) => `<button class="cd" data-th="${a[0]}" style="padding:14px;${t === a[0] ? 'border-color:var(--li);box-shadow:0 0 22px rgba(168,255,0,.25)' : ''}"><div style="height:84px;border-radius:12px;background:${a[2]};color:${a[3]};border:1px solid #444;display:grid;place-items:center"><b class="k" style="font-size:22px">Hybrid <span style="color:#a8ff00">Z</span></b></div><b style="display:block;margin-top:10px">${a[1]}</b><span class="m s">${a[4]}</span></button>`).join('')}</div>`;
}
function vAcct() {
  $('#cml').innerHTML = `<div class="cd form"><label class="fl"><span>Votre nom, visible par les clients dans le chat</span><input id="ac-n" value="${esc(S.admin.name)}"></label><label class="fl"><span>E-mail, utilisé pour vous connecter</span><input value="${esc(S.admin.email)}" disabled></label><button class="bt" data-an>Enregistrer le nom</button>
  <b style="display:block;font-size:17px;margin:24px 0 12px">Changer le mot de passe</b><label class="fl"><span>Mot de passe actuel</span><input id="ac-c" type="password" autocomplete="current-password"></label><label class="fl"><span>Nouveau mot de passe, 8 caractères minimum</span><input id="ac-p" type="password" autocomplete="new-password"></label><button class="bt o" data-ap style="height:48px">Changer le mot de passe</button>
  <b style="display:block;font-size:17px;margin:24px 0 12px">Données</b><button class="bt o" data-csv style="height:48px">Exporter toutes les réservations (Excel)</button>
  <button class="cd r" data-so style="margin-top:22px;padding:12px 14px"><i class="m" data-i="lo"></i><b class="sp" style="font-weight:600">Se déconnecter</b></button></div>`;
}

/* ---------------- Challenges: reservations ---------------- */
let fs = 'All', pcomp = 'All';
R.p = () => {
  if (!$('#q')) $('#p').innerHTML = `${hd('Réservations', 'd', '<button class="ic" data-csv aria-label="Exporter en Excel" title="Exporter en Excel"><i data-i="dl"></i></button>')}<div class="flt"><label class="fl" style="margin:0"><span>Compétition</span><select id="pcs"></select></label><label class="cd r srch"><i class="m" data-i="sr"></i><input id="q" class="sp" placeholder="Nom, référence ou catégorie" aria-label="Rechercher une réservation" style="width:100%"></label></div><div class="r" id="fl" style="margin:12px 0;flex-wrap:wrap"></div><div id="ptot"></div><div id="pt"></div>`;
  $('#pcs').innerHTML = `<option value="All">Toutes les compétitions</option>${S.comps.map((c) => `<option value="${esc(c.id)}" ${c.id === pcomp ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}`;
  if (pcomp !== 'All' && !S.comps.find((c) => c.id === pcomp)) pcomp = 'All';
  $('#pcs').value = pcomp;
  $('#fl').innerHTML = ['All', 'Pending', 'Paid', 'Cancelled'].map((t) => `<button class="tg ${t === fs ? 'on' : ''}" data-f="${t}">${{ All: 'Toutes', Pending: 'En attente', Paid: 'Payées', Cancelled: 'Annulées' }[t]}</button>`).join('');
  pl2();
};
function pl2() {
  const q = $('#q').value.toLowerCase(), inComp = S.regs.filter((r) => pcomp === 'All' || r.comp === pcomp);
  const a = inComp.filter((r) => (fs === 'All' || r.status === fs) && (r.name + r.id + r.cat + r.email + r.phone).toLowerCase().includes(q));
  const live = inComp.filter((r) => r.status !== 'Cancelled'), paid = live.filter((r) => r.status === 'Paid'), pend = live.filter((r) => r.status === 'Pending');
  const sum = (l) => num(l.reduce((s, r) => s + r.total, 0));
  const box = (v, l, x) => `<div class="cd c" style="padding:12px 4px"><b class="k" style="font-size:22px;${x || ''}">${v}</b><div class="m s">${l}</div></div>`;
  $('#ptot').innerHTML = `<div class="g tots">${box(live.length, 'Réservées')}${box(paid.length, 'Payées', 'color:var(--lt)')}${box(pend.length, 'En attente', 'color:#fbbf24')}${box(sum(paid) + ' TND', 'Encaissé', 'color:var(--lt)')}${box(sum(pend) + ' TND', 'À encaisser', 'color:#fbbf24')}</div>`;
  $('#pt').innerHTML = a.length ? `<p class="m s" style="margin:12px 0 8px">${a.length} ${pl(a.length, 'réservation', 'réservations')}</p><div class="rows"><div class="rwh"><span>Client</span><span>Compétition et catégorie</span><span>Référence</span><span>Statut</span><span>Actions</span></div>` + a.slice(0, 300).map((r) => `<div class="cd rw"><div class="r c1">${avatar(client(r.userId) || { name: r.name })}<div class="sp" style="min-width:0"><b>${esc(r.name)}</b><div class="m s">${esc(r.phone)}</div></div></div><div class="c2"><b class="s">${esc(cname(r.comp))}</b><div class="m s">${esc(r.cat)}${r.partner ? ` avec ${esc(r.partner)}` : ''}${r.photo ? ', avec photos' : ''}</div></div><div class="c3 m s">${esc(r.id)}<br>${fds(r.at)}</div><div class="c4"><span class="tg ${tgs(r.status)}">${lb('reg', r.status)}</span><div class="s b" style="margin-top:4px">${r.total} TND</div></div><div class="c5">${r.status === 'Pending' ? `<button class="bt" data-pd="${r.id}" style="height:40px;font-size:13px">Marquer payé</button><button class="m s" data-px="${r.id}">Annuler</button>` : r.status === 'Paid' ? `<button class="m s" data-pu="${r.id}">Annuler le paiement</button>` : ''}</div></div>`).join('') + '</div>' : '<p class="m c" style="padding:30px 0">Aucune réservation ne correspond. Videz la recherche ou choisissez un autre filtre.</p>';
  ico();
}
async function pay(id, s) {
  const r = S.regs.find((x) => x.id === id);
  if (!r) return;
  if (s === 'Cancelled' && !confirm(`Annuler la réservation de ${r.name} ?`)) return;
  if (s === 'Pending' && !confirm(`Annuler le paiement de ${r.name} ? La réservation repasse en attente.`)) return;
  await run(() => api.post(`/admin/registrations/${id}/status`, { status: s }), s === 'Paid' ? `Paiement enregistré pour ${r.name}` : s === 'Pending' ? 'Repassée en attente' : 'Réservation annulée');
  refresh();
}
const csv = () => { const a = document.createElement('a'); a.href = '/api/admin/export/registrations.csv?token=' + encodeURIComponent(api.token) + (active() === 'p' && pcomp !== 'All' ? '&comp=' + encodeURIComponent(pcomp) : ''); a.download = 'reservations.csv'; document.body.appendChild(a); a.click(); a.remove(); toast('Réservations exportées'); };

/* ---------------- Challenges: race photos ---------------- */
let RPC = null, RPU = null, busy = false;
const buyersOf = (cid) => S.regs.filter((r) => r.comp === cid && r.photo && r.status !== 'Cancelled' && r.userId);
const photosOf = (uid, cid) => S.cphotos.filter((p) => p.client === uid && (!cid || p.comp === cid));
R.rp = () => {
  const withB = S.comps.filter((c) => buyersOf(c.id).length);
  if (!RPC || !S.comps.find((c) => c.id === RPC)) RPC = (withB.find((c) => c.status === 'Completed') || withB[0] || S.comps[0] || {}).id;
  if (!$('#rpq')) $('#rp').innerHTML = `${hd('Photos de course')}<p class="m s" style="margin-bottom:12px">Choisissez une compétition, puis un client qui a pris l’option photographie, et déposez ses photos. Elles apparaissent dans sa galerie dès que son inscription est payée.</p><div class="flt"><label class="fl" style="margin:0"><span>Compétition</span><select id="rpc"></select></label><label class="cd r srch"><i class="m" data-i="sr"></i><input id="rpq" class="sp" placeholder="Rechercher un client" aria-label="Rechercher un client" style="width:100%"></label></div><div id="rps" style="margin:12px 0"></div><div id="rpl"></div>`;
  $('#rpc').innerHTML = S.comps.map((c) => { const n = buyersOf(c.id).length; return `<option value="${esc(c.id)}" ${c.id === RPC ? 'selected' : ''}>${esc(c.name)} (${n} ${pl(n, 'acheteur', 'acheteurs')})</option>`; }).join('');
  rpl();
};
function rpl() {
  if (!RPC) { $('#rpl').innerHTML = '<p class="m c" style="padding:30px 0">Aucune compétition pour le moment.</p>'; $('#rps').innerHTML = ''; return; }
  const q = ($('#rpq').value || '').toLowerCase(), b = buyersOf(RPC), paid = b.filter((r) => r.status === 'Paid').length, ph = S.cphotos.filter((p) => p.comp === RPC).length;
  const box = (v, l, x) => `<div class="cd c" style="padding:12px 4px"><b class="k" style="font-size:22px;${x || ''}">${v}</b><div class="m s">${l}</div></div>`;
  $('#rps').innerHTML = `<div class="g" style="grid-template-columns:repeat(3,1fr);gap:8px;max-width:640px">${box(b.length, pl(b.length, 'Acheteur', 'Acheteurs'))}${box(paid, pl(paid, 'Payé', 'Payés'), 'color:var(--lt)')}${box(ph, 'Photos livrées')}</div>`;
  const list = b.filter((r) => (r.name + r.email).toLowerCase().includes(q)).sort((x, y) => photosOf(x.userId, RPC).length - photosOf(y.userId, RPC).length || x.name.localeCompare(y.name));
  $('#rpl').innerHTML = list.length ? `<div class="rows cards">${list.map((r) => { const n = photosOf(r.userId, RPC).length; return `<button class="cd r" data-rpu="${r.userId}" style="padding:12px 14px">${avatar(client(r.userId) || r)}<div class="sp" style="min-width:0"><b>${esc(r.name)}</b><div class="m s">${esc(r.cat)}, ${n ? `${n} ${pl(n, 'photo livrée', 'photos livrées')}` : 'aucune photo livrée'}</div></div><span class="tg ${r.status === 'Paid' ? 'ok' : 'w'}">${r.status === 'Paid' ? 'Payé' : 'Paiement en attente'}</span><i class="m" data-i="ch"></i></button>`; }).join('')}</div>` : `<p class="m c" style="padding:30px 0">${b.length ? 'Aucun client ne correspond à la recherche.' : 'Aucun client n’a pris l’option photographie pour cette compétition.'}</p>`;
  ico();
}
function openPhotos(uid) {
  RPU = uid; CL = null;
  const r = buyersOf(RPC).find((x) => x.userId === uid); if (!r) return;
  const ph = photosOf(uid, RPC);
  $('#sheet').hidden = false;
  $('#sheet').innerHTML = `<div role="dialog" aria-modal="true" aria-label="Photos du client"><div class="r" style="margin-bottom:14px">${avatar(client(uid) || r, 48)}<div class="sp" style="min-width:0"><b style="font-size:17px">${esc(r.name)}</b><div class="m s">${esc(cname(RPC))}, ${esc(r.id)}</div></div><button class="ic" data-cl aria-label="Fermer">${X}</button></div>
  ${r.status === 'Paid' ? '<div class="cd r" style="margin-bottom:12px;padding:12px 14px"><i class="l" data-i="ck"></i><span class="sp s">Payé : le client voit ses photos dès leur envoi.</span></div>' : `<div class="cd r" style="margin-bottom:12px;padding:12px 14px;border-color:#5a4410"><i data-i="lk" style="color:#fbbf24"></i><span class="sp s">Paiement en attente : les photos restent verrouillées pour le client jusqu’au paiement.</span></div><button class="bt" data-pd="${r.id}" style="height:44px;margin-bottom:12px">Marquer payé (${r.total} TND)</button>`}
  <label class="dz" id="dz"><input type="file" id="dzi" multiple accept="image/*" hidden><span class="ic" style="margin:0 auto 10px"><i data-i="up"></i></span><b>Déposez les photos ici</b><span class="m s">ou cliquez pour les choisir. Plusieurs à la fois, sans recadrage.</span></label>
  <div id="dzp" hidden style="margin-top:12px"><div class="r s"><span class="sp" id="dzt"></span><b id="dzn"></b></div><div class="bar"><i id="dzb" style="width:0"></i></div></div>
  <div class="r" style="margin:18px 0 10px"><b class="sp" style="font-size:16px">Photos livrées (${ph.length})</b></div>
  ${ph.length ? `<div class="g" style="grid-template-columns:repeat(3,1fr);gap:8px">${ph.map((p) => `<div style="position:relative"><img src="${esc(api.file(p.img))}" alt="Photo livrée" data-v loading="lazy" style="width:100%;height:96px;object-fit:cover;border-radius:10px;display:block;cursor:zoom-in"><button class="ic" data-cpd="${p.id}" aria-label="Supprimer la photo" style="position:absolute;top:4px;right:4px;width:28px;height:28px;border-radius:50%;background:#000a"><svg viewBox="0 0 24 24" style="width:14px;height:14px"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`).join('')}</div>` : '<p class="m s">Aucune photo livrée pour cette compétition.</p>'}</div>`;
  ico();
}
/* Shrink very large camera photos before sending (keeps them sharp, uploads much faster). */
const shrink = async (f, max = 2400) => {
  let img;
  try { img = await createImageBitmap(f); } catch (e) { img = await new Promise((res, rej) => { const u = URL.createObjectURL(f), m = new Image(); m.onload = () => { res(m); URL.revokeObjectURL(u); }; m.onerror = () => { rej(e); URL.revokeObjectURL(u); }; m.src = u; }); }
  const w = img.width, h = img.height, k = Math.min(1, max / Math.max(w, h));
  if (k === 1 && f.size < 3e6 && /jpe?g|png|webp/.test(f.type)) return f;
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob((b) => res(b), 'image/jpeg', 0.88));
};
async function deliver(uid, comp, files) {
  if (busy) return;
  files = [...files].filter((f) => /^image\//.test(f.type));
  if (!files.length) { toast('Choisissez des photos (JPG, PNG ou WebP)'); return; }
  busy = true;
  const bar = $('#dzp'), t = $('#dzt'), n = $('#dzn'), fill = $('#dzb');
  bar.hidden = false; $('#dz').classList.add('busy');
  let sent = 0, failed = 0, done = 0;
  const total = files.length, BATCH = 6;
  const show = (frac) => { const p = Math.min(100, Math.round(((done + frac) / total) * 100)); fill.style.width = p + '%'; n.textContent = p + ' %'; t.textContent = `Envoi des photos : ${Math.min(total, done + 1)} sur ${total}`; };
  try {
    for (let i = 0; i < files.length; i += BATCH) {
      const part = files.slice(i, i + BATCH), blobs = [];
      t.textContent = `Préparation des photos ${i + 1} à ${i + part.length}…`;
      for (const f of part) { try { blobs.push(await shrink(f)); } catch (e) { failed++; } }
      if (blobs.length) {
        const fd2 = api.form({ comp }, blobs.map((b, k) => ['files', b, `photo-${i + k + 1}.jpg`]));
        try {
          const o = await api.uploadProgress(`/admin/clients/${uid}/photos`, fd2, (x) => show(x * part.length));
          sent += o.count; failed += o.skipped || 0;
        } catch (e) { failed += blobs.length; toast(e.message); }
      }
      done += part.length; show(0);
    }
  } finally {
    busy = false;
    fill.style.width = '100%';
    t.textContent = `${sent} ${pl(sent, 'photo envoyée', 'photos envoyées')}${failed ? `, ${failed} ${pl(failed, 'ignorée', 'ignorées')} (format illisible ou trop lourd)` : ''}`;
    toast(sent ? `${sent} ${pl(sent, 'photo livrée', 'photos livrées')} au client` : 'Aucune photo envoyée');
    await load();
    if (RPU === uid && !$('#sheet').hidden && $('#dz')) openPhotos(uid);
    else if (CL === uid && !$('#sheet').hidden) openClient(uid);
    refresh();
  }
}

/* ---------------- Coaching clients ---------------- */
let ccf = 'todo';
const CCF = { todo: ['À traiter', (r) => r.status === 'New Request'], live: ['En cours', (r) => /^(Pending Confirmation|Confirmed)$/.test(r.status)], done: ['Terminées', (r) => r.status === 'Completed'], off: ['Refusées', (r) => r.status === 'Cancelled'], all: ['Toutes', () => true] };
R.cc = () => {
  if (!$('#ccq')) $('#cc').innerHTML = `${hd('Clients coaching')}<p class="m s" style="margin-bottom:12px">Les demandes de coaching privé. Acceptez une demande pour ouvrir le chat avec le client, puis enregistrez son paiement fait sur place.</p><label class="cd r srch" style="padding:10px 14px"><i class="m" data-i="sr"></i><input id="ccq" class="sp" placeholder="Rechercher un client ou une formule" aria-label="Rechercher" style="width:100%"></label><div class="r" id="ccfl" style="margin:12px 0;flex-wrap:wrap"></div><div id="ccl"></div>`;
  ccList();
};
function ccList() {
  const q = ($('#ccq').value || '').toLowerCase();
  $('#ccfl').innerHTML = Object.entries(CCF).map(([k, [t, f]]) => { const n = S.req.filter(f).length; return `<button class="tg ${k === ccf ? 'on' : ''}" data-ccf="${k}">${t}${k !== 'all' && n ? ` (${n})` : ''}</button>`; }).join('');
  const a = S.req.filter(CCF[ccf][1]).filter((r) => (r.name + r.svc + r.email + r.phone).toLowerCase().includes(q));
  $('#ccl').innerHTML = a.length ? `<div class="rows cards2">${a.map((r) => {
    const c = client(r.userId), u = r.userId && S.threads.find((t) => t.id === r.userId), un = u ? u.msgs.filter((m) => m.from === 'c' && !m.seen).length : 0;
    let act = '';
    if (r.status === 'New Request' || r.status === 'Pending Confirmation') act = `<button class="bt" data-rqs="${r.id}|Confirmed" style="height:42px;flex:1">Accepter</button><button class="bt o" data-rqs="${r.id}|Cancelled" style="height:42px;flex:1;color:#f87171;border-color:#5a2222;box-shadow:none">Refuser</button>`;
    else if (r.status === 'Confirmed') act = `${r.pay === 'Pending' ? `<button class="bt" data-rqp="${r.id}" style="height:42px;flex:1">Marquer payé</button>` : ''}<button class="bt o" data-rqs="${r.id}|Completed" style="height:42px;flex:1">Marquer terminé</button>`;
    else if (r.status === 'Completed') act = r.pay === 'Pending' ? `<button class="bt" data-rqp="${r.id}" style="height:42px;flex:1">Marquer payé</button>` : '';
    else if (r.status === 'Cancelled') act = `<button class="bt o" data-rqs="${r.id}|Confirmed" style="height:42px;flex:1">Accepter quand même</button>`;
    const chat = CHATOK(r) ? `<button class="bt o" data-ch="${r.userId}" style="height:42px;flex:1">Chat${un ? ` (${un})` : ''}</button>` : '';
    return `<div class="cd" style="padding:14px"><div class="r" style="align-items:flex-start">${avatar(c || r)}<div class="sp" style="min-width:0"><b>${esc(r.name)}${c && online.has(c.id) ? ' <span class="sdot on" title="En ligne"></span>' : ''}</b><div class="l s b">${esc(r.svc)}</div><div class="m s">Demandé ${ago(r.at)}${r.date ? `, souhaité le ${fd(r.date)}${r.time ? ' à ' + esc(r.time) : ''}` : ''}</div></div><div class="c" style="flex:none"><span class="tg ${tc(r.status)}">${lb('req', r.status)}</span><div class="s ${r.pay === 'Paid' ? 'l' : 'm'}" style="margin-top:4px">${payTxt(r.pay)}</div></div></div>
    ${r.msg ? `<p class="s" style="margin:10px 0 0;padding:10px 12px;border-radius:12px;background:rgba(127,127,127,.08)">« ${esc(r.msg)} »</p>` : ''}
    <div class="r" style="margin-top:12px;flex-wrap:wrap">${act}${chat}</div>
    <div class="r s" style="margin-top:10px;gap:16px;flex-wrap:wrap"><a class="l b" href="tel:${esc(r.phone)}">Appeler</a><a class="l b" target="_blank" rel="noopener" href="https://wa.me/${String(r.phone).replace(/\D/g, '')}">WhatsApp</a><a class="l b" href="mailto:${esc(r.email)}">E-mail</a><span class="sp"></span><button class="m b" data-rq="${esc(r.id)}">Modifier, notes</button></div></div>`;
  }).join('')}</div>` : `<p class="m c" style="padding:30px 0">${ccf === 'todo' ? 'Aucune nouvelle demande. Tout est traité.' : 'Aucune demande dans cette liste.'}</p>`;
  ico();
}
async function reqSet(id, body, msg) {
  const r = S.req.find((x) => x.id === id); if (!r) return;
  if (body.status === 'Cancelled' && !confirm(`Refuser la demande de ${r.name} ? Le client est prévenu par e-mail.`)) return;
  await run(() => api.put('/admin/requests/' + id, body), msg);
  refresh();
}

/* ---------------- People: all clients ---------------- */
let cfl = 'All', CL = null;
const regsOf = (id) => S.regs.filter((r) => r.userId === id);
const buyer = (id) => regsOf(id).some((r) => r.photo && r.status !== 'Cancelled');
const racer = (id) => regsOf(id).some((r) => r.status !== 'Cancelled');
const coached = (id) => S.req.some((r) => r.userId === id);
const CFL = { All: ['Tous', () => true], Challenges: ['Challenges', racer], Coaching: ['Coaching', coached], 'Photo buyers': ['Acheteurs de photos', buyer], Unverified: ['Non confirmés', (id) => !client(id).verified] };
R.cl = () => {
  if (!$('#cq')) $('#cl').innerHTML = `${hd('Tous les clients')}<label class="cd r srch" style="padding:10px 14px"><i class="m" data-i="sr"></i><input id="cq" class="sp" placeholder="Nom, e-mail ou téléphone" aria-label="Rechercher un client" style="width:100%"></label><div class="r" id="cf" style="margin:12px 0;flex-wrap:wrap"></div><div id="cll"></div>`;
  cls();
};
function cls() {
  const q = ($('#cq').value || '').toLowerCase();
  if (!CFL[cfl]) cfl = 'All';
  $('#cf').innerHTML = Object.entries(CFL).map(([k, [t, f]]) => { const n = S.clients.filter((c) => f(c.id)).length; return `<button class="tg ${k === cfl ? 'on' : ''}" data-cfl="${k}">${t} (${n})</button>`; }).join('');
  const a = S.clients.filter((c) => CFL[cfl][1](c.id) && (c.name + c.email + c.phone).toLowerCase().includes(q));
  $('#cll').innerHTML = a.length ? `<div class="rows cards">${a.slice(0, 300).map((c) => { const n = S.cphotos.filter((p) => p.client === c.id).length, rg = regsOf(c.id).filter((r) => r.status !== 'Cancelled').length; return `<button class="cd r" data-cr="${c.id}" style="padding:12px 14px">${avatar(c)}<div class="sp" style="min-width:0"><b>${esc(c.name)}${online.has(c.id) ? ' <span class="sdot on" title="En ligne"></span>' : ''}</b><div class="m s" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.email)}</div><div class="r s" style="gap:6px;margin-top:6px;flex-wrap:wrap">${c.verified ? '' : '<span class="tg w">Non confirmé</span>'}${rg ? `<span class="tg">${rg} ${pl(rg, 'challenge', 'challenges')}</span>` : ''}${coached(c.id) ? '<span class="tg">Coaching</span>' : ''}${buyer(c.id) ? `<span class="tg ok">Photos${n ? ' : ' + n : ''}</span>` : ''}</div></div><i class="m" data-i="ch"></i></button>`; }).join('')}</div>` : '<p class="m c" style="padding:30px 0">Aucun client ne correspond. Videz la recherche ou choisissez un autre filtre.</p>';
  ico();
}
function openClient(id) {
  const c = client(id); if (!c) return; CL = id; RPU = null;
  const rg = regsOf(id), pr = rg.filter((r) => r.photo && r.status !== 'Cancelled'), rq = S.req.filter((r) => r.userId === id);
  $('#sheet').hidden = false;
  $('#sheet').innerHTML = `<div role="dialog" aria-modal="true" aria-label="Fiche client"><div class="r" style="margin-bottom:14px"><b class="sp" style="font-size:18px">Fiche client</b><button class="ic" data-cl aria-label="Fermer">${X}</button></div>
  <div class="r" style="margin-bottom:16px;align-items:flex-start">${avatar(c, 64)}<div class="sp"><b style="font-size:17px">${esc(c.name)}</b><div class="m s">${esc(c.email)}</div><div class="m s" style="margin-top:4px">Client depuis ${new Date(c.since).toLocaleDateString(LOC, { month: 'long', year: 'numeric' })}. Seul le client peut changer sa photo de profil.</div></div></div>
  ${c.verified ? '' : `<div class="cd" style="margin-bottom:14px;padding:12px 14px;border-color:#5a4410"><b style="color:#fbbf24">E-mail non confirmé</b><p class="m s" style="margin:4px 0 10px">Ce client n’a pas encore saisi le code reçu par e-mail : il ne peut pas se connecter. Si vous connaissez cette personne, vous pouvez confirmer son compte vous-même.</p><button class="bt" data-cv="${c.id}" style="height:42px">Confirmer manuellement</button></div>`}
  <div class="r" style="margin-bottom:14px;flex-wrap:wrap">${contact(c)}</div>
  <label class="fl"><span>Nom complet</span><input id="c-name" value="${esc(c.name)}"></label><label class="fl"><span>Téléphone</span><input id="c-phone" value="${esc(c.phone)}"></label><label class="fl"><span>Notes internes, jamais montrées au client</span><textarea id="c-notes">${esc(c.notes)}</textarea></label><button class="bt" data-cs>Enregistrer le client</button>
  <b style="display:block;font-size:17px;margin:22px 0 10px">Réservations</b>${rg.map((r) => `<div class="cd" style="margin-bottom:8px;padding:12px 14px"><div class="r"><b class="sp">${esc(cname(r.comp))}</b><span class="tg ${tgs(r.status)}">${lb('reg', r.status)}</span></div><div class="m s" style="margin:6px 0">${esc(r.id)}, ${esc(r.cat)}${r.partner ? ` avec ${esc(r.partner)}` : ''}, ${r.total} TND${r.photo ? ', photographie incluse' : ''}</div>${r.status === 'Pending' ? `<button class="bt" data-pd="${r.id}" style="height:42px">Marquer payé</button>` : ''}</div>`).join('') || '<p class="m s">Aucune réservation.</p>'}
  ${rq.length ? `<b style="display:block;font-size:17px;margin:22px 0 10px">Demandes de coaching</b>${rq.map((r) => `<button class="cd r" data-rq="${esc(r.id)}" style="margin-bottom:8px;padding:12px 14px"><div class="sp"><b>${esc(r.svc)}</b><div class="m s">${payTxt(r.pay)}</div></div><span class="tg ${tc(r.status)}">${lb('req', r.status)}</span></button>`).join('')}` : ''}
  <b style="display:block;font-size:17px;margin:22px 0 10px">Photographie</b>${pr.length ? pr.map((r) => { const n = photosOf(id, r.comp).length; return `<button class="cd r" data-rpo="${esc(r.comp)}|${id}" style="margin-bottom:8px;padding:12px 14px"><span class="ic"><i data-i="cm"></i></span><div class="sp"><b>${esc(cname(r.comp))}</b><div class="m s">${n} ${pl(n, 'photo livrée', 'photos livrées')}${r.status === 'Paid' ? '' : ', paiement en attente'}</div></div><span class="l s b">Livrer</span></button>`; }).join('') : '<p class="m s">Ce client n’a pas pris l’option photographie.</p>'}
  ${elig(id) ? `<button class="bt o" data-ch="${id}" style="margin-top:14px">Ouvrir le chat privé</button>` : ''}
  <div class="r" style="margin-top:18px;justify-content:center;gap:22px;flex-wrap:wrap"><button class="m s" data-rp>Créer un mot de passe temporaire</button><button class="s" data-cdel="${c.id}" style="color:#f87171">Supprimer le compte</button></div></div>`;
  ico();
}

/* ---------------- Challenges: results and timing ---------------- */
let EC = null, ET = 'tim', EK = null, AID = null;
const RES = (c) => S.regs.filter((r) => r.comp === c && r.status !== 'Cancelled');
const ACT = (c) => S.acts[c] || [];
R.ev = () => {
  const cs = S.comps;
  if (!EC || !cs.find((c) => c.id === EC)) EC = ((cs.filter((c) => c.status === 'Open')[0]) || cs[0] || {}).id;
  $('#ev').innerHTML = `${hd('Résultats et chronos')}<label class="fl" style="max-width:520px"><span>Compétition</span><select id="evc">${cs.map((c) => `<option value="${esc(c.id)}" ${c.id === EC ? 'selected' : ''}>${esc(c.name)}, ${fd(c.date)}</option>`).join('')}</select></label><div class="r" id="evt" style="margin-bottom:14px;flex-wrap:wrap">${[['tim', 'Chronos et classement'], ['act', 'Activités'], ['res', 'Statistiques']].map((a) => `<button class="tg ${a[0] === ET ? 'on' : ''}" data-et="${a[0]}">${a[1]}</button>`).join('')}</div><div id="evb"></div>`;
  ({ res: vres, act: vact, tim: vtim })[ET]();
};
function vres() {
  const c = S.comps.find((x) => x.id === EC);
  if (!c) { $('#evb').innerHTML = '<p class="m c" style="padding:30px 0">Aucune compétition. Créez-en une dans Compétitions.</p>'; return; }
  const rs = RES(EC).sort((a, b) => b.at - a.at), pd = rs.filter((r) => r.status === 'Paid').length, d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const days = [...Array(14)].map((_, i) => { const s = d0.getTime() - (13 - i) * DAY; return rs.filter((r) => r.at >= s && r.at < s + DAY).length; }), mx = Math.max(1, ...days);
  const box = (v, l, x) => `<div class="cd c" style="padding:12px 4px"><b class="k" style="font-size:22px;${x || ''}">${v}</b><div class="m s">${l}</div></div>`;
  const cats = {}; rs.forEach((r) => (cats[r.cat] = (cats[r.cat] || 0) + 1));
  $('#evb').innerHTML = `<div class="g" style="grid-template-columns:repeat(4,1fr);gap:8px">${box(rs.length, 'Réservées')}${box(pd, 'Payées', 'color:var(--lt)')}${box(rs.length - pd, 'En attente', 'color:#fbbf24')}${box(c.cap ? Math.max(0, c.cap - rs.length) : '∞', 'Places restantes')}</div>
  <div class="dg" style="margin-top:12px"><div class="cd"><div class="r"><b class="sp" style="font-size:17px">Dates des réservations</b><span class="m s">14 derniers jours</span></div><div class="bars" style="height:90px;margin-top:14px">${days.map((n, i) => `<i class="${i === 13 ? 'hi' : ''}" style="height:${Math.max(4, (n / mx) * 100)}%" title="${n} ${pl(n, 'réservation', 'réservations')}"></i>`).join('')}</div></div>
  ${Object.keys(cats).length ? `<div class="cd"><b style="font-size:15px">Par catégorie</b>${Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<div class="r s" style="margin-top:8px"><span class="m sp">${esc(k)}</span><b>${n}</b></div><div class="bar" style="margin-top:4px"><i style="width:${(n / rs.length) * 100}%"></i></div>`).join('')}</div>` : ''}</div>
  <button class="bt o" data-pcomp="${esc(EC)}" style="margin-top:14px;max-width:420px">Voir les réservations de cette compétition</button>`;
  ico();
}
function vact() {
  const a = ACT(EC);
  $('#evb').innerHTML = `<div class="cd" style="max-width:720px"><b style="font-size:15px">Ajouter une activité</b><div class="g" style="grid-template-columns:1fr 1fr;gap:8px;margin-top:10px"><label class="fl" style="margin:0"><span>Nom</span><input id="an" placeholder="Tractions"></label><label class="fl" style="margin:0"><span>Objectif</span><input id="at" placeholder="50 répétitions ou 1 km"></label></div><label class="fl" style="margin:10px 0"><span>Type</span><select id="ay"><option value="run">Course</option><option value="station">Atelier ou exercice</option></select></label><button class="bt" data-aa>Ajouter l’activité</button><div class="r" style="margin-top:10px"><button class="bt o" data-ah style="height:44px;flex:1;font-size:13px">Ajouter le modèle HYROX</button><button class="bt o" data-ac style="height:44px;flex:1;font-size:13px;color:#f87171;border-color:#5a2222;box-shadow:none">Tout effacer</button></div></div>
  <b style="display:block;font-size:17px;margin:20px 0 10px">Activités de cette compétition (${a.length})</b>${a.map((x, i) => `<div class="cd r" style="margin-bottom:8px;padding:10px 12px;max-width:720px"><span class="k m" style="width:26px;font-size:16px">${i + 1}</span><button class="sp" data-ae="${esc(x.id)}" style="min-width:0"><b>${esc(x.name)}</b><div class="m s">${esc(x.target)}, ${x.type === 'run' ? 'Course' : 'Atelier'}</div></button><span class="g" style="gap:0"><button data-au="${i}" aria-label="Monter" class="m">▲</button><button data-ad="${i}" aria-label="Descendre" class="m">▼</button></span></div>`).join('') || '<p class="m c" style="padding:20px 0">Aucune activité. Ajoutez la première ci-dessus.</p>'}`;
  ico();
}
function aEdit(id) {
  const x = ACT(EC).find((y) => y.id === id); if (!x) return; AID = id; CL = null;
  $('#sheet').hidden = false;
  $('#sheet').innerHTML = `<div role="dialog" aria-modal="true"><div class="r" style="margin-bottom:14px"><b class="sp" style="font-size:18px">Modifier l’activité</b><button class="ic" data-cl aria-label="Fermer">${X}</button></div><label class="fl"><span>Nom</span><input id="e-n" value="${esc(x.name)}"></label><label class="fl"><span>Objectif (distance ou répétitions)</span><input id="e-t" value="${esc(x.target)}"></label><label class="fl"><span>Type</span><select id="e-y"><option value="run" ${x.type === 'run' ? 'selected' : ''}>Course</option><option value="station" ${x.type !== 'run' ? 'selected' : ''}>Atelier ou exercice</option></select></label><button class="bt" data-es>Enregistrer l’activité</button><button class="bt o" data-ex style="margin-top:10px;color:#f87171;border-color:#5a2222;box-shadow:none">Supprimer l’activité</button></div>`;
}
function vtim() {
  const rs = RES(EC).filter((r) => r.userId), a = ACT(EC), c = S.comps.find((x) => x.id === EC);
  if (!c) { $('#evb').innerHTML = '<p class="m c" style="padding:30px 0">Aucune compétition. Créez-en une dans Compétitions.</p>'; return; }
  if (!a.length) { $('#evb').innerHTML = '<p class="m c" style="padding:30px 0">Ajoutez d’abord les activités de cette compétition, dans l’onglet Activités.</p>'; return; }
  if (!rs.length) { $('#evb').innerHTML = '<p class="m c" style="padding:30px 0">Aucun client n’a encore réservé cette compétition.</p>'; return; }
  if (!rs.find((r) => r.userId === EK)) EK = rs[0].userId;
  const t = ((S.times[EC] || {})[EK]) || {}, bx = (i, l) => `<div class="cd c" style="padding:12px 4px"><span class="m s">${l}</span><b class="k" id="${i}" style="display:block;font-size:19px;margin-top:6px"></b></div>`;
  const done = (uid) => { const x = (S.times[EC] || {})[uid]; return x && a.every((y) => x[y.id] != null); };
  $('#evb').innerHTML = `<div class="tim"><div><label class="fl"><span>Athlète</span><select id="ek">${rs.map((r) => `<option value="${r.userId}" ${r.userId === EK ? 'selected' : ''}>${done(r.userId) ? '✓ ' : ''}${esc(r.name)}, ${esc(r.cat)}</option>`).join('')}</select></label>
  <div class="g" style="grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px">${bx('tt1', 'Total')}${bx('tr1', 'Course')}${bx('ts1', 'Ateliers')}</div>
  <div class="cd" style="margin-bottom:12px"><div class="r"><b class="sp" style="font-size:15px">Profil de course</b><span class="r m s"><i class="dot" style="background:#dcdcdc"></i>Course<i class="dot" style="background:var(--li);margin-left:8px"></i>Atelier</span></div><div class="rpb" id="rpb"></div></div>
  ${a.map((x) => `<label class="cd r" style="margin-bottom:8px;padding:10px 12px"><div class="sp" style="min-width:0"><b>${esc(x.name)}</b><div class="m s">${esc(x.target)}, ${x.type === 'run' ? 'Course' : 'Atelier'}</div></div><input class="ti" data-a="${esc(x.id)}" value="${t[x.id] == null ? '' : TF(t[x.id])}" placeholder="mm:ss" inputmode="decimal" aria-label="Temps pour ${esc(x.name)}" style="width:104px"></label>`).join('')}
  <div class="g" style="grid-template-columns:1fr 1.4fr;gap:8px;margin-top:6px"><label class="fl" style="margin:0"><span>Pénalité, mm:ss</span><input id="pen" class="ti" value="${t.pen ? TF(t.pen) : ''}" placeholder="00:00" inputmode="decimal"></label><label class="fl" style="margin:0"><span>Motif</span><input id="penr" value="${esc(t.penReason || '')}" placeholder="Facultatif"></label></div>
  <button class="bt" data-ts style="margin-top:12px">Enregistrer les temps</button></div>
  <div><div class="cd r"><div class="sp"><b>Publier les résultats aux clients</b><div class="m s">Une fois publiés, les clients voient leurs temps et leur classement, et reçoivent une notification.</div></div><button class="sw ${c.published ? 'on' : ''}" data-tp aria-label="Publier les résultats" aria-pressed="${c.published}"></button></div>
  <b style="display:block;font-size:17px;margin:20px 0 10px">Classement</b><div id="rk"></div><p class="m s c" style="margin-top:12px">Chaque modification est enregistrée dans le journal d’activité.</p></div></div>`;
  ttl(); rank();
}
function ttl() {
  const a = ACT(EC); let t = 0, r = 0, s = 0, n = 0; const prof = [];
  $$('.ti[data-a]').forEach((i) => { const v = PA(i.value), x = a.find((y) => y.id === i.dataset.a); if (v != null) { t += v; n++; x && x.type === 'run' ? (r += v) : (s += v); prof.push([x, v]); } });
  const p = PA($('#pen').value) || 0;
  $('#tt1').textContent = n ? TF(t + p) : '--'; $('#tr1').textContent = n ? TF(r) : '--'; $('#ts1').textContent = n ? TF(s) : '--';
  $('#rpb').innerHTML = prof.map(([x, v]) => `<i class="${x && x.type === 'run' ? '' : 's'}" style="flex:${v}" title="${esc(x ? x.name : '')} ${TF(v)}"></i>`).join('');
}
/* One ranking per category: men, women, doubles... are never ranked against each other. */
function rank() {
  const a = ACT(EC), tm = S.times[EC] || {}, Lb = [], c = S.comps.find((x) => x.id === EC) || { cats: '' };
  RES(EC).forEach((r) => { const t = tm[r.userId]; if (!t || !a.length || !a.every((x) => t[x.id] != null)) return; Lb.push({ n: r.partner ? `${r.name} & ${r.partner}` : r.name, k: r.userId, cat: r.cat, s: a.reduce((q, x) => q + t[x.id], 0) + (t.pen || 0) }); });
  Lb.sort((x, y) => x.s - y.s);
  const order = [...new Set([...catsOf(c.cats), ...Lb.map((x) => x.cat)])].filter((k) => Lb.some((x) => x.cat === k));
  $('#rk').innerHTML = Lb.length ? order.map((k) => `<div class="m s b" style="margin:${order.length > 1 ? '14px' : '0'} 0 8px;letter-spacing:.04em">${esc(k)}</div>${Lb.filter((x) => x.cat === k).map((x, i) => `<button class="cd r" data-ek="${x.k}" style="margin-bottom:8px;padding:12px 14px"><span class="k ${i ? 'm' : 'l'}" style="width:26px">${i + 1}</span><b class="sp">${esc(x.n)}</b><b>${TF(x.s)}</b></button>`).join('')}`).join('') : '<p class="m c" style="padding:16px 0">Aucun résultat complet. Un athlète apparaît ici dès que chaque activité a un temps.</p>';
}
async function saveTimes() {
  const o = {}; let bad = 0;
  $$('.ti[data-a]').forEach((i) => { const v = i.value.trim(); if (!v) return; const p = PA(v); p == null ? bad++ : (o[i.dataset.a] = p); });
  if (bad) { toast('Utilisez les minutes et les secondes, par exemple 04:52'); return; }
  const pn = $('#pen').value.trim(); let pen = 0;
  if (pn) { pen = PA(pn); if (pen == null) { toast('La pénalité doit ressembler à 00:30'); return; } }
  if (await run(() => api.put(`/admin/results/${EC}/${EK}`, { times: o, pen, penReason: $('#penr').value }), 'Temps enregistrés')) { vtim(); ico(); }
}

/* ---------------- Coaching: messages (two panes on PC) ---------------- */
let ACTV = null, pend = '', lt = 0, shown = -1;
const hmv = (ms) => new Date(ms).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' });
const dyl = (ms) => { const d = new Date(ms), n = new Date(); return d.toDateString() === n.toDateString() ? 'Aujourd’hui' : d.toDateString() === new Date(n - DAY).toDateString() ? 'Hier' : fds(ms); };
const bub = (msgs) => { let h = '', ld = ''; msgs.forEach((m) => { const d = dyl(m.at); if (d !== ld) { h += `<div class="dy">${d}</div>`; ld = d; } const mine = m.from === 'a'; h += `<div class="mg${mine ? ' me' : ''}"><div class="bb">${m.img ? `<img src="${esc(api.file(m.img))}" alt="Photo dans le chat" data-v>` : ''}${esc(m.t)}</div><div class="mt">${hmv(m.at)}${mine ? `<span class="${m.seen ? 'sn' : ''}" title="${m.seen ? 'Vu' : 'Envoyé'}"> ✓✓</span>` : ''}</div></div>`; }); return h || '<p class="m c" style="margin:auto">Aucun message pour le moment. Dites bonjour !</p>'; };
const toBottom = (el) => { const f = () => { el.scrollTop = el.scrollHeight; }; f(); requestAnimationFrame(f); el.querySelectorAll('img').forEach((i) => { if (!i.complete) i.addEventListener('load', f, { once: true }); }); };
R.msg = () => {
  if (!$('#mq')) $('#msg').innerHTML = `<div class="hd"><button class="ic bk" data-nav="d" aria-label="Retour"><i data-i="bk"></i></button><b class="sp" style="font-size:20px">Messages</b><span class="tg">Coaching privé</span></div><label class="cd r srch" style="padding:10px 14px;margin-bottom:12px"><i class="m" data-i="sr"></i><input id="mq" class="sp" placeholder="Rechercher une conversation" aria-label="Rechercher une conversation" style="width:100%"></label><div id="ml2"></div>`;
  inbox();
};
function inbox() {
  if (!$('#mq')) return;
  const q = ($('#mq').value || '').toLowerCase();
  $('#ml2').innerHTML = S.threads.filter((t) => t.name.toLowerCase().includes(q)).sort((x, y) => y.last - x.last).map((t) => { const u = t.msgs.filter((m) => m.from === 'c' && !m.seen).length, l = t.msgs[t.msgs.length - 1] || {}; return `<button class="cd r ${t.id === ACTV && desk() ? 'sel' : ''}" data-t="${t.id}" style="margin-bottom:8px;padding:12px 14px">${avatar(t)}<div class="sp" style="min-width:0"><b>${esc(t.name)}${online.has(t.id) ? ' <span class="sdot on" title="En ligne"></span>' : ''}</b><div class="m s" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${l.from === 'a' ? 'Vous : ' : ''}${l.img && !l.t ? 'Photo' : esc(l.t || 'Aucun message')}</div></div><div class="c"><div class="m s">${l.at ? (Date.now() - l.at < DAY ? hmv(l.at) : fds(l.at)) : ''}</div>${u ? `<span class="tg on">${u}</span>` : ''}</div></button>`; }).join('') || '<p class="m c" style="padding:30px 0">Aucun client de coaching privé pour le moment. Acceptez une demande de coaching pour ouvrir un chat.</p>';
  badges(); ico();
}
R.thr = () => {
  const t = S.threads.find((x) => x.id === ACTV);
  if (!t) { $('#thr').innerHTML = `<div class="c m" style="margin:auto;padding:30px">${S.threads.length ? 'Choisissez une conversation à gauche.' : 'Aucune conversation pour le moment.'}</div>`; return; }
  if (!$('#tmsg')) { $('#thr').innerHTML = `<div class="hd" style="padding:14px 16px;border-bottom:1px solid var(--bd)"><button class="ic bk" data-nav="msg" aria-label="Retour"><i data-i="bk"></i></button><button class="ic" id="tav" style="border-radius:50%" aria-label="Ouvrir la fiche client"></button><div class="sp"><b id="tn"></b><div class="m s"><span class="sdot" id="sd"></span><span id="cst">Hors ligne</span></div></div></div><div class="msgs" id="tmsg" aria-live="polite"></div><div class="s l" id="ty" hidden style="padding:0 18px 6px">Le client écrit…</div><div class="qr" id="qr">${['Réservation confirmée. À bientôt !', 'Envoyez-moi une photo de votre objectif, s’il vous plaît.', 'Paiement reçu. Merci !', 'Pouvons-nous déplacer votre séance ?'].map((x) => `<button data-qr="${esc(x)}">${esc(x.split(/[.!?]/)[0])}</button>`).join('')}</div><div class="pvw" id="pvw" hidden></div><div class="cmp"><button class="ic" data-ph aria-label="Joindre une photo"><i data-i="cm"></i></button><textarea id="cin" rows="1" placeholder="Écrire un message" aria-label="Message" maxlength="1000"></textarea><button class="ic snd" data-send aria-label="Envoyer le message"><i data-i="sd"></i></button></div>`; shown = -1; }
  $('#tn').textContent = t.name;
  $('#tav').innerHTML = t.avatar ? '' : ini(t.name); $('#tav').style.background = t.avatar ? `url('${api.file(t.avatar)}') center/cover` : ''; $('#tav').dataset.cr = t.id;
  const el = $('#tmsg'), near = el.scrollHeight - el.scrollTop - el.clientHeight < 120, keep = el.scrollTop;
  el.innerHTML = bub(t.msgs);
  if (shown !== t.id * 100000 + t.msgs.length || near) toBottom(el); else el.scrollTop = keep;
  shown = t.id * 100000 + t.msgs.length;
  stat();
  if (t.msgs.some((m) => m.from === 'c' && !m.seen)) api.post(`/chat/${t.id}/seen`).then(() => { t.msgs.forEach((m) => { if (m.from === 'c') m.seen = 1; }); prevUnread = unread(); badges(); if (desk()) inbox(); }).catch(() => {});
};
const stat = () => { const on = online.has(ACTV), d = $('#sd'), s = $('#cst'); if (d) d.className = 'sdot' + (on ? ' on' : ''); if (s) s.textContent = on ? 'En ligne' : 'Hors ligne'; };
const pv = () => { const p = $('#pvw'); p.hidden = !pend; p.innerHTML = pend ? `<img src="${pend}" alt="Photo à envoyer"><span class="m s sp">Photo prête à envoyer</span><button class="m s" data-px2>Retirer</button>` : ''; };
async function sendMsg() {
  const i = $('#cin'), v = i.value.trim().slice(0, 1000);
  if ((!v && !pend) || !ACTV) return;
  const img = pend; i.value = ''; i.style.height = 'auto'; pend = ''; pv();
  try { await api.upload(`/chat/${ACTV}/messages`, api.form({ text: v }, img ? [['file', img]] : [])); await load(); R.thr(); if (desk()) inbox(); }
  catch (e) { toast(e.message); i.value = v; pend = img; pv(); }
}
function openThread(id) { if (!elig(id)) { toast('Acceptez d’abord la demande pour ouvrir le chat'); return; } if (ACTV !== id) $('#thr').innerHTML = ''; ACTV = id; $('#sheet').hidden = true; CL = null; go('thr'); }

/* ---------------- image picking ---------------- */
function pick(cb, max, png, asp, circle) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.style.display = 'none'; document.body.appendChild(i);
  i.onchange = () => {
    const f = i.files[0]; i.remove(); if (!f) return;
    if (!/^image\//.test(f.type) || f.size > 10e6) { toast('Utilisez une photo de moins de 10 Mo'); return; }
    const r = new FileReader(); r.onerror = () => toast('Échec de l’envoi. Réessayez.');
    r.onload = () => { const m = new Image(); m.onerror = () => toast('Cette image ne peut pas être lue'); m.onload = () => {
      if (asp != null) window.HZC(m, { asp, max, png, circle }).then((x) => x && cb(x));
      else { const k = Math.min(1, max / Math.max(m.width, m.height)), c = document.createElement('canvas'); c.width = Math.max(1, (m.width * k) | 0); c.height = Math.max(1, (m.height * k) | 0); c.getContext('2d').drawImage(m, 0, 0, c.width, c.height); cb(png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.85)); }
    }; m.src = r.result; };
    r.readAsDataURL(f);
  };
  i.click();
}

/* ---------------- events ---------------- */
function refresh() {
  const a = active();
  if (a === 'd') R.d();
  if (a === 'p') R.p();
  if (a === 'rp') R.rp();
  if (a === 'cc') ccList();
  if (a === 'cl') cls();
  if (a === 'ev') R.ev();
  if (a === 'msg') inbox();
  if (threadOpen()) R.thr();
  if (a === 'log') R.log();
  if (a === 'cms' && !(ed && ed.inline) && $('#sheet').hidden) R.cms();
  const typing = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if (!$('#sheet').hidden && !typing) {
    if (CL && $('#c-name')) openClient(CL);
    else if (RPU && $('#dz') && !busy) openPhotos(RPU);
  }
  badges(); ico();
}
document.addEventListener('click', async (e) => {
  const img = e.target.closest('img[data-v]');
  if (img) { const o = document.createElement('div'); o.className = 'lbx'; o.style.cssText = 'display:grid;place-items:center;cursor:zoom-out'; o.innerHTML = `<img src="${esc(img.src)}" alt="Photo" style="max-width:100%;max-height:100%">`; o.onclick = () => o.remove(); $('.app').appendChild(o); return; }
  const t = e.target.closest('button'), d = t && t.dataset;
  if (!d) return;
  if (d.nav) { if (d.nav === 'cl') cfl = d.cf || 'All'; return nav(d.nav); }
  if (d.lm) { lgMode = d.lm; R.login(); return ico(); }
  if (d.k) { ck = d.k; R.cms(); return ico(); }
  if (d.f) { fs = d.f; pcomp = 'All'; $('#sheet').hidden = true; if (active() !== 'p') go('p'); else R.p(); return; }
  if (d.pcomp) { pcomp = d.pcomp; fs = 'All'; return go('p'); }
  if (d.rv) return rev(d.rv);
  if (d.a !== undefined) return edit(ck);
  if (d.e) return edit(ck, d.e);
  if (d.tg) { const r = dk(ck).find((x) => x.id === d.tg); if (await run(() => api.put(`/admin/c/${ck}/${r.id}`, { on: r.on === false }), r.on === false ? 'Visible pour les clients' : 'Masqué pour les clients')) { R.cms(); ico(); } return; }
  if (d.up !== undefined || d.dn !== undefined) {
    const a = dk(ck).map((x) => x.id), i = +(d.up !== undefined ? d.up : d.dn), j = i + (d.up !== undefined ? -1 : 1);
    if (!a[j]) return; [a[i], a[j]] = [a[j], a[i]];
    if (await run(() => api.post(`/admin/c/${ck}/reorder`, { ids: a }))) { R.cms(); ico(); }
    return;
  }
  if (d.sv !== undefined) return save();
  if (d.dl !== undefined) return rm();
  if (d.cl !== undefined) { $('#sheet').hidden = true; CL = null; RPU = null; return; }
  if (d.img) return uploadImg(d.img);
  if (d.rm) { cap(); ed.r[d.rm] = ''; view(); return; }
  if (d.cat) {
    const inp = $('#x-cats'), cur = catsOf(inp.value), i = cur.indexOf(d.cat);
    i >= 0 ? cur.splice(i, 1) : cur.push(d.cat);
    inp.value = cur.join(', '); $('#hx').innerHTML = hxChips(inp.value);
    return;
  }
  if (d.pd) { await pay(d.pd, 'Paid'); return; }
  if (d.pu) return pay(d.pu, 'Pending');
  if (d.px) return pay(d.px, 'Cancelled');
  if (d.csv !== undefined) return csv();
  if (d.mu) return pick(async (x) => { try { const o = await api.upload('/admin/upload', api.form({}, [['file', x, LG(d.mu) ? 'logo.png' : 'photo.jpg']])); await run(() => api.put('/admin/settings/media', { slot: d.mu, url: o.url }), 'Photo mise à jour dans les deux applications'); vMedia(); } catch (er) { toast(er.message); } }, LG(d.mu) ? 900 : 1400, LG(d.mu), SLA[d.mu], d.mu === '--p7');
  if (d.mr) { if (await run(() => api.put('/admin/settings/media', { slot: d.mr, url: '' }), 'Photo d’origine rétablie')) vMedia(); return; }
  if (d.th) { if (await run(() => api.put('/admin/settings/theme', { value: d.th }), 'Thème appliqué aux deux applications')) vTheme(); return; }
  if (d.an !== undefined) { if (await run(() => api.patch('/admin/me', { name: $('#ac-n').value }), 'Nom enregistré')) { vAcct(); sidebar(); badges(); ico(); } return; }
  if (d.ap !== undefined) { try { await api.post('/me/password', { current: $('#ac-c').value, next: $('#ac-p').value }); $('#ac-c').value = $('#ac-p').value = ''; toast('Mot de passe modifié'); } catch (er) { toast(er.message); } return; }
  if (d.so !== undefined) { $('#sheet').hidden = true; return signOut(); }
  if (d.cr) return openClient(+d.cr);
  if (d.cfl) { cfl = d.cfl; return cls(); }
  if (d.cv) { const c = client(+d.cv); if (!confirm(`Confirmer le compte de ${c.name} sans le code e-mail ? Le client pourra se connecter tout de suite.`)) return; if (await run(() => api.post(`/admin/clients/${c.id}/verify`), 'Compte confirmé')) openClient(c.id); return; }
  if (d.cdel) {
    const c = client(+d.cdel), n = regsOf(c.id).length;
    if (!confirm(`Supprimer le compte de ${c.name} (${c.email}) ?\n\nSes photos privées et son chat sont effacés. ${n ? `Ses ${n} réservation${n > 1 ? 's restent' : ' reste'} dans vos listes, sans compte.` : ''} Cette action est définitive.`)) return;
    if (await run(() => api.del('/admin/clients/' + c.id), 'Compte supprimé')) { $('#sheet').hidden = true; CL = null; refresh(); }
    return;
  }
  if (d.cs !== undefined) { if (await run(() => api.put(`/admin/clients/${CL}`, { name: $('#c-name').value, phone: $('#c-phone').value, notes: $('#c-notes').value }), 'Client enregistré')) { openClient(CL); refresh(); } return; }
  if (d.rp !== undefined) { const c = client(CL); if (!confirm(`Créer un mot de passe temporaire pour ${c.name} ? Son mot de passe actuel ne marchera plus.`)) return; try { const o = await api.post(`/admin/clients/${CL}/reset-password`); prompt(`Donnez ce mot de passe temporaire à ${c.name}. Il pourra le changer dans Réglages.`, o.password); } catch (er) { toast(er.message); } return; }
  if (d.rpo) { const [cid, uid] = d.rpo.split('|'); RPC = cid; go('rp'); return openPhotos(+uid); }
  if (d.rpu) return openPhotos(+d.rpu);
  if (d.cpd) { if (confirm('Supprimer cette photo de la galerie du client ?') && (await run(() => api.del('/admin/photos/' + d.cpd), 'Photo supprimée'))) { if (RPU) openPhotos(RPU); else if (CL) openClient(CL); } return; }
  if (d.ccf) { ccf = d.ccf; return ccList(); }
  if (d.rqs) { const [id, s] = d.rqs.split('|'); return reqSet(id, { status: s }, s === 'Confirmed' ? 'Demande acceptée. Le chat est ouvert.' : s === 'Cancelled' ? 'Demande refusée' : 'Coaching marqué terminé'); }
  if (d.rqp) return reqSet(d.rqp, { pay: 'Paid' }, 'Paiement du coaching enregistré');
  if (d.rq) { const r = S.req.find((x) => x.id === d.rq); CL = null; RPU = null; ed = { k: 'req', id: r.id, r: { ...r } }; return view(); }
  if (d.ch) return openThread(+d.ch);
  if (d.t) return openThread(+d.t);
  if (d.et) { ET = d.et; return R.ev(), ico(); }
  if (d.aa !== undefined) { const n = $('#an').value.trim(); if (!n) { toast('Saisissez le nom de l’activité'); return; } if (await run(() => api.post(`/admin/comps/${EC}/activities`, { name: n, target: $('#at').value.trim(), type: $('#ay').value }), 'Activité ajoutée')) vact(); return; }
  if (d.ah !== undefined) { if (await run(() => api.post(`/admin/comps/${EC}/activities`, { template: 'hyrox' }), 'Activités HYROX ajoutées')) vact(); return; }
  if (d.ac !== undefined) { if (confirm('Effacer toutes les activités et les temps enregistrés de cette compétition ?') && (await run(() => api.del(`/admin/comps/${EC}/activities`), 'Activités effacées'))) vact(); return; }
  if (d.au !== undefined || d.ad !== undefined) {
    const a = ACT(EC).map((x) => x.id), i = +(d.au !== undefined ? d.au : d.ad), j = i + (d.au !== undefined ? -1 : 1);
    if (!a[j]) return; [a[i], a[j]] = [a[j], a[i]];
    if (await run(() => api.post(`/admin/comps/${EC}/activities/reorder`, { ids: a }))) vact();
    return;
  }
  if (d.ae) return aEdit(d.ae);
  if (d.es !== undefined) { if (await run(() => api.put('/admin/activities/' + AID, { name: $('#e-n').value, target: $('#e-t').value, type: $('#e-y').value }), 'Activité enregistrée')) { $('#sheet').hidden = true; vact(); } return; }
  if (d.ex !== undefined) { if (confirm('Supprimer cette activité et ses temps enregistrés ?') && (await run(() => api.del('/admin/activities/' + AID), 'Activité supprimée'))) { $('#sheet').hidden = true; vact(); } return; }
  if (d.ts !== undefined) return saveTimes();
  if (d.tp !== undefined) { const c = S.comps.find((x) => x.id === EC); if (await run(() => api.post(`/admin/comps/${EC}/publish`, { published: !c.published }), c.published ? 'Résultats masqués pour les clients' : 'Résultats publiés aux clients')) vtim(); return; }
  if (d.ek) { EK = +d.ek; ET = 'tim'; R.ev(); return ico(); }
  if (d.ph !== undefined) return pick((x) => { pend = x; pv(); }, 1100, false);
  if (d.send !== undefined) return sendMsg();
  if (d.px2 !== undefined) { pend = ''; pv(); return; }
  if (d.qr) { $('#cin').value = d.qr; $('#cin').focus(); }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'evc') { EC = t.value; R.ev(); ico(); }
  else if (t.id === 'ek') { EK = +t.value; vtim(); }
  else if (t.id === 'pcs') { pcomp = t.value; pl2(); }
  else if (t.id === 'rpc') { RPC = t.value; rpl(); }
  else if (t.id === 'dzi') { if (RPU) deliver(RPU, RPC, t.files); t.value = ''; }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'q') pl2(); else if (t.id === 'cq') cls(); else if (t.id === 'mq') inbox(); else if (t.id === 'rpq') rpl(); else if (t.id === 'ccq') ccList();
  else if (t.classList && t.classList.contains('ti')) ttl();
  else if (t.id === 'cin') { t.style.height = 'auto'; t.style.height = Math.min(120, t.scrollHeight) + 'px'; if (Date.now() - lt > 1500 && ACTV) { lt = Date.now(); api.post(`/chat/${ACTV}/typing`).catch(() => {}); } }
});
/* Drag and drop of race photos onto the drop zone */
['dragenter', 'dragover'].forEach((ev) => document.addEventListener(ev, (e) => { const z = e.target.closest && e.target.closest('#dz'); if (z) { e.preventDefault(); z.classList.add('over'); } }));
document.addEventListener('dragleave', (e) => { const z = e.target.closest && e.target.closest('#dz'); if (z) z.classList.remove('over'); });
document.addEventListener('drop', (e) => { const z = e.target.closest && e.target.closest('#dz'); if (!z) return; e.preventDefault(); z.classList.remove('over'); if (RPU) deliver(RPU, RPC, e.dataTransfer.files); });
document.addEventListener('keydown', (e) => {
  if (e.target.id === 'cin' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMsg(); }
  if (e.key === 'Escape' && !$('#sheet').hidden && !document.querySelector('.crp')) { $('#sheet').hidden = true; CL = null; RPU = null; }
});
$('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') { $('#sheet').hidden = true; CL = null; RPU = null; } });

/* Live updates */
let syncT, prevUnread = 0, prevReq = 0, prevRegs = 0;
api.on('sync', () => {
  if (!S) return;
  clearTimeout(syncT);
  syncT = setTimeout(async () => {
    if (!(await load())) return;
    const u = unread(), rq = S.req.filter((r) => r.status === 'New Request').length, rg = S.regs.length;
    if (!threadOpen() && u > prevUnread) toast('Nouveau message d’un client');
    else if (rq > prevReq) toast('Nouvelle demande de coaching');
    else if (rg > prevRegs) toast('Nouvelle réservation : ' + S.regs[0].name);
    prevUnread = u; prevReq = rq; prevRegs = rg;
    const typing = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && document.activeElement.id !== 'cin';
    if (!typing) refresh(); else badges();
  }, 250);
});
api.on('typing', (d) => { if (d.from === 'c' && d.client === ACTV && threadOpen()) { const t = $('#ty'); t.hidden = false; clearTimeout(window.tt2); window.tt2 = setTimeout(() => (t.hidden = true), 3200); } });
api.on('presence', (d) => { online = new Set(d.clients || []); stat(); });

function snap() { prevUnread = unread(); prevReq = S.req.filter((r) => r.status === 'New Request').length; prevRegs = S.regs.length; }

/* Start */
(async () => {
  sidebar(); R.login(); ico();
  if (api.token) $('.app').classList.add('boot'); // checking the saved login: show a spinner, not the sign-in form
  if (api.token && (await load())) {
    snap(); sidebar(); api.live(); go('d');
  }
  $('.app').classList.remove('boot');
})();
})();
