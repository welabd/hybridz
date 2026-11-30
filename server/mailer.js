'use strict';
const config = require('./config');

/* MAIL_DISABLED=true turns sending off completely (test copies of the app). */
const disabled = process.env.MAIL_DISABLED === 'true' || process.env.NODE_ENV === 'test';
let transport = null;
if (config.smtp && !disabled) {
  const nodemailer = require('nodemailer');
  transport = nodemailer.createTransport(config.smtp);
}

/* Addresses that can never receive mail: the demo athletes and reserved test domains.
   Sending to them only produces bounces, which push your real emails towards spam. */
const FAKE = /@(demo\.hybridz\.tn|test\.tn|example\.(com|org|net)|[^@]*\.(test|example|invalid|localhost))$/i;

/* Branded HTML version of an email, built from its plain text (both are sent). Simple tables and inline styles,
   no images and no links, which is what email apps display reliably and spam filters trust most. */
const escH = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function html(text, opts = {}) {
  let site = {};
  try { site = require('./db').getSetting('site', {}) || {}; } catch { /* no database (mail-test) */ }
  const paras = String(text).replace(/\n*HYBRID Z\s*$/, '').split(/\n{2,}/).map((p) => {
    if (opts.code && p.includes(opts.code)) {
      const label = p.replace(opts.code, '').replace(/\s*:\s*$/, '').trim();
      return `${label ? `<p style="margin:0 0 8px">${escH(label)}</p>` : ''}<div style="margin:0 0 18px;padding:16px;text-align:center;font:700 34px/1 'Courier New',Courier,monospace;letter-spacing:10px;color:#111;background:#f4f5f0;border:1px solid #e3e6da;border-radius:10px">${escH(opts.code)}</div>`;
    }
    // "Label : value" lines (reference, total, category...) become a small two-column table
    const out = []; let rows = [], txt = [];
    const flushT = () => { if (txt.length) out.push(`<p style="margin:0 0 16px">${txt.map(escH).join('<br>')}</p>`); txt = []; };
    const flushR = () => { if (rows.length) out.push(`<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 18px;border:1px solid #eceee6;border-radius:10px;border-collapse:separate;background:#fafbf7">${rows.map(([k, v], i) => `<tr><td style="padding:9px 14px;color:#6b6e64;font-size:13px;${i ? 'border-top:1px solid #eceee6;' : ''}white-space:nowrap">${escH(k)}</td><td style="padding:9px 14px;font-weight:700;${i ? 'border-top:1px solid #eceee6;' : ''}text-align:right">${escH(v)}</td></tr>`).join('')}</table>`); rows = []; };
    for (const line of p.split('\n')) {
      const m = /^([^:]{2,28}?) : (.{1,120})$/.exec(line);
      if (m) { flushT(); rows.push([m[1], m[2]]); } else { flushR(); txt.push(line); }
    }
    flushT(); flushR();
    return out.join('');
  }).join('');
  const contact = [site.address, site.phone, site.email].filter(Boolean).map(escH).join(' · ');
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#f1f2ee;font-family:Arial,Helvetica,sans-serif;color:#1c1d1a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f2ee"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background:#ffffff;border:1px solid #e2e4dc;border-radius:12px;overflow:hidden">
<tr><td style="background:#0a0a0a;padding:18px 26px;font:italic 800 21px Arial,Helvetica,sans-serif;letter-spacing:1px;color:#ffffff">HYBRID <span style="color:#a8ff00">Z</span></td></tr>
<tr><td style="height:3px;background:#a8ff00;line-height:3px;font-size:0">&nbsp;</td></tr>
<tr><td style="padding:28px 26px 12px;font-size:15px;line-height:1.6">${paras}</td></tr>
<tr><td style="padding:16px 26px 22px;border-top:1px solid #eceee6;font-size:12px;line-height:1.5;color:#6b6e64">HYBRID Z · HYROX, HYBRID, CROSSFIT${contact ? `<br>${contact}` : ''}<br>Vous recevez cet e-mail suite à une action sur votre compte HYBRID Z.</td></tr>
</table></td></tr></table></body></html>`;
}

/* Without SMTP the last emails are kept here (and written to the log), so development and tests can read the codes. */
const sent = [];

/* Sends an email when SMTP is configured, otherwise logs it. Never throws: email must not block a booking. */
async function mail(to, subject, text, opts) {
  if (!to || !/^\S+@\S+\.\S+$/.test(to)) return;
  if (!transport || FAKE.test(to)) {
    sent.push({ to, subject, text, html: html(text, opts), at: Date.now() });
    if (sent.length > 50) sent.shift();
    if (process.env.NODE_ENV !== 'test') console.log(`[mail:${transport ? 'skipped-demo-address' : 'not-configured'}] to=${to} subject="${subject}"`);
    return;
  }
  try {
    await transport.sendMail({ from: config.mailFrom, to, subject, text, html: html(text, opts) });
  } catch (e) {
    console.error('[mail] failed:', e.message);
  }
}

/* For `npm run mail:test`: checks the settings and sends one email, reporting the real error if any. */
async function testSend(to) {
  if (!transport) throw new Error(disabled ? 'Sending is turned off (MAIL_DISABLED=true).' : 'SMTP is not set up. Fill in SMTP_HOST, SMTP_USER and SMTP_PASS in .env.');
  await transport.verify();
  const text = "Bonjour,\n\nCet e-mail confirme que l'envoi d'e-mails de HYBRID Z fonctionne.\n\nExemple de code :\n\n123456\n\nHYBRID Z";
  return transport.sendMail({ from: config.mailFrom, to, subject: 'Test HYBRID Z', text, html: html(text, { code: '123456' }) });
}

module.exports = { mail, testSend, sent, html, configured: () => !!transport };
