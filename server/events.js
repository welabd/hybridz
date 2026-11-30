'use strict';
/*
 * Server-Sent Events hub. Replaces the prototype's localStorage "storage" events and BroadcastChannel:
 * - sync:     tells apps which data changed so they reload it
 * - typing:   chat typing indicator
 * - presence: whether the coach / each client is online
 */
const conns = new Set(); // { res, role, userId }

const send = (res, event, data) => { try { res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); } catch { /* closed */ } };

const presence = () => {
  const adminOnline = [...conns].some((c) => c.role === 'admin');
  const clients = [...new Set([...conns].filter((c) => c.role === 'client').map((c) => c.userId))];
  for (const c of conns) send(c.res, 'presence', c.role === 'admin' ? { adminOnline, clients } : { adminOnline });
};

function attach(req, res, user) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 3000\n\n');
  const conn = { res, role: user ? user.role : 'guest', userId: user ? user.id : null };
  conns.add(conn);
  presence();
  // A real event (not a comment) so the apps can notice a silent, dead connection and reconnect.
  const ping = setInterval(() => send(res, 'ping', { t: Date.now() }), 25000);
  send(res, 'hello', { t: Date.now() });
  req.on('close', () => { clearInterval(ping); conns.delete(conn); presence(); });
}

/* audience: 'all' | 'admin' | userId (number) | array of those */
function emit(event, data, audience = 'all') {
  const list = Array.isArray(audience) ? audience : [audience];
  for (const c of conns) {
    const hit = list.some((a) => a === 'all' || (a === 'admin' && c.role === 'admin') || (typeof a === 'number' && c.userId === a && c.role === 'client'));
    if (hit) send(c.res, event, data);
  }
}

const sync = (topics, audience = 'all') => emit('sync', { topics: [].concat(topics) }, audience);

module.exports = { attach, emit, sync };
