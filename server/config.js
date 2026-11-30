'use strict';
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

// Load .env without an extra dependency (KEY=value lines, # comments).
const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const root = path.join(__dirname, '..');
const dataDir = path.resolve(root, process.env.DATA_DIR || 'data');

// A stable secret is required in production; in development one is generated and kept in the data folder.
let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  const f = path.join(dataDir, '.jwt-secret');
  fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(48).toString('hex'), { mode: 0o600 });
  jwtSecret = fs.readFileSync(f, 'utf8').trim();
}

module.exports = {
  root,
  port: +(process.env.PORT || 3000),
  dataDir,
  dbFile: process.env.DB_FILE ? path.resolve(root, process.env.DB_FILE) : path.join(dataDir, 'hybridz.db'),
  uploadDir: path.resolve(root, process.env.UPLOAD_DIR || path.join(dataDir, 'uploads')),
  jwtSecret,
  tokenDays: +(process.env.TOKEN_DAYS || 30),
  adminEmail: process.env.ADMIN_EMAIL || 'admin@hybridz.tn',
  adminPassword: process.env.ADMIN_PASSWORD || 'ChangeMe-2026',
  adminName: process.env.ADMIN_NAME || 'Mohamed',
  seedDemo: (process.env.SEED_DEMO || 'true') !== 'false',
  // A user name without a password means "not finished yet": emails are then only logged, instead of failing.
  smtp: process.env.SMTP_HOST && !(process.env.SMTP_USER && !process.env.SMTP_PASS) ? {
    host: process.env.SMTP_HOST,
    port: +(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  } : null,
  mailFrom: process.env.MAIL_FROM || 'HYBRID Z <no-reply@hybridz.tn>',
  publicUrl: process.env.PUBLIC_URL || '',
  maxUploadMb: +(process.env.MAX_UPLOAD_MB || 10),
};
