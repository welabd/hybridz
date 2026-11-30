'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const config = require('./config');
const { db } = require('./db');

const PUB = path.join(config.uploadDir, 'public');
const PRIV = path.join(config.uploadDir, 'private');
fs.mkdirSync(PUB, { recursive: true });
fs.mkdirSync(PRIV, { recursive: true });

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 50 },
  fileFilter: (_req, f, cb) => (EXT[f.mimetype] ? cb(null, true) : cb(Object.assign(new Error('Utilisez une image JPG, PNG, WebP ou GIF.'), { status: 400 }))),
});

/* Check the file really is an image by its first bytes, not only by the declared type. */
const looksLikeImage = (b) =>
  (b[0] === 0xff && b[1] === 0xd8) || // jpeg
  (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) || // png
  (b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP') ||
  b.slice(0, 3).toString() === 'GIF';

/* Public files (site content, logos) are served from /uploads. */
const NOT_IMAGE = "Ce fichier n'est pas une image valide.";
function savePublic(file) {
  if (!looksLikeImage(file.buffer)) throw Object.assign(new Error(NOT_IMAGE), { status: 400 });
  const name = crypto.randomBytes(12).toString('hex') + EXT[file.mimetype];
  fs.writeFileSync(path.join(PUB, name), file.buffer);
  return '/uploads/' + name;
}

/* Private files (chat photos, client race photos, avatars) are served only through /api/files with a permission check. */
function savePrivate(file, userId, kind) {
  if (!looksLikeImage(file.buffer)) throw Object.assign(new Error(NOT_IMAGE), { status: 400 });
  const name = crypto.randomBytes(16).toString('hex') + EXT[file.mimetype];
  fs.writeFileSync(path.join(PRIV, name), file.buffer);
  db.prepare('INSERT INTO files (name, user_id, kind, mime, at) VALUES (?,?,?,?,?)').run(name, userId, kind, file.mimetype, Date.now());
  return name;
}

function removePrivate(name) {
  if (!name || !/^[a-f0-9]+\.\w+$/.test(name)) return;
  db.prepare('DELETE FROM files WHERE name = ?').run(name);
  fs.rm(path.join(PRIV, name), { force: true }, () => {});
}

function removePublic(url) {
  const m = /^\/uploads\/([a-f0-9]+\.\w+)$/.exec(url || '');
  if (m) fs.rm(path.join(PUB, m[1]), { force: true }, () => {});
}

module.exports = { upload, savePublic, savePrivate, removePrivate, removePublic, PUB, PRIV };
