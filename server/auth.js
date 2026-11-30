'use strict';
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const config = require('./config');
const { db } = require('./db');

const sign = (user) => jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, { expiresIn: `${config.tokenDays}d` });

const fromToken = (token) => {
  if (!token) return null;
  try {
    const p = jwt.verify(token, config.jwtSecret);
    const u = db.prepare('SELECT id, role, name, email, phone, avatar, verified FROM users WHERE id = ?').get(p.sub);
    if (!u || u.role !== p.role) return null;
    if (u.role === 'client' && !u.verified) return null; // an account works only once its email is confirmed
    return u;
  } catch { return null; }
};

const tokenOf = (req) => {
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) return h.slice(7);
  return req.query.token || null; // EventSource and <img> cannot send headers
};

const optional = (req, _res, next) => { req.user = fromToken(tokenOf(req)); next(); };
const need = (role) => (req, res, next) => {
  const u = fromToken(tokenOf(req));
  if (!u) return res.status(401).json({ error: 'Veuillez vous reconnecter.' });
  if (role && u.role !== role) return res.status(403).json({ error: "Vous n'avez pas accès à cette page." });
  req.user = u; next();
};

const hash = (pw) => bcrypt.hashSync(pw, 10);
const check = (pw, h) => bcrypt.compareSync(pw, h);

/* Small in-memory limiter: at most `max` attempts per key in 10 minutes (sign-in, sign-up, codes). */
const tries = new Map();
const limited = (key, max = 10) => {
  const now = Date.now(), win = 10 * 60e3;
  const a = (tries.get(key) || []).filter((t) => now - t < win);
  a.push(now); tries.set(key, a);
  if (tries.size > 5000) for (const [k, v] of tries) if (!v.some((t) => now - t < win)) tries.delete(k);
  return a.length > max;
};

module.exports = { sign, fromToken, optional, need, hash, check, limited, tokenOf };
