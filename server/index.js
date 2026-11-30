'use strict';
const path = require('path');
const express = require('express');
const config = require('./config');
const { db } = require('./db');
const { ensureAdmin, seedDemo } = require('./seed');
const api = require('./api');
const { PUB } = require('./uploads');

ensureAdmin();
if (config.seedDemo && !db.prepare('SELECT 1 FROM competitions LIMIT 1').get()) {
  seedDemo();
  console.log('Demo data loaded. Set SEED_DEMO=false to start with an empty database.');
}
const converted = require('./demo-fr').run();
if (converted) console.log(`Demo texts converted to French: ${converted}`);
require('./schedule').start(); // closes registrations automatically at each competition's start time

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'X-Frame-Options': 'SAMEORIGIN',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  next();
});

app.use(express.json({ limit: '200kb' }));
app.get('/healthz', (_req, res) => res.json({ ok: true }));
app.use('/api', api);

const pub = path.join(config.root, 'public');
// App code is always revalidated (cheap with ETags), so a phone never keeps running an old version after an update.
const fresh = { etag: true, lastModified: true, setHeaders: (res) => res.set('Cache-Control', 'no-cache') };
const noCache = (res) => res.set('Cache-Control', 'no-cache');
app.use('/uploads', express.static(PUB, { maxAge: '30d', immutable: true }));
app.use('/assets', express.static(path.join(pub, 'assets'), { maxAge: '7d' }));
app.use('/shared', express.static(path.join(pub, 'shared'), fresh));
app.use('/admin', express.static(path.join(pub, 'admin'), fresh));
app.use('/', express.static(path.join(pub, 'client'), fresh));
app.get('/demo', (_req, res) => { noCache(res); res.sendFile(path.join(pub, 'demo.html')); });
app.get('/admin/*', (_req, res) => { noCache(res); res.sendFile(path.join(pub, 'admin', 'index.html')); });
app.use((req, res) => {
  if (req.path.startsWith('/api')) return res.status(404).json({ error: 'Introuvable' });
  noCache(res); res.sendFile(path.join(pub, 'client', 'index.html'));
});

if (require.main === module) {
  app.listen(config.port, () => {
    console.log(`HYBRID Z running on http://localhost:${config.port}`);
    console.log(`  Client app: http://localhost:${config.port}/`);
    console.log(`  Admin app:  http://localhost:${config.port}/admin/`);
    console.log(`  Side by side demo: http://localhost:${config.port}/demo`);
  });
}

module.exports = app;
