/* HYBRID Z shared front-end helpers: API calls, sign-in token, live updates, files. */
(function () {
  const APP = document.documentElement.dataset.app || 'client';
  const TK = 'hz:token:' + APP;
  let token = null;
  try { token = localStorage.getItem(TK); } catch (e) { /* private mode */ }

  const setToken = (t) => { token = t; try { t ? localStorage.setItem(TK, t) : localStorage.removeItem(TK); } catch (e) { /* ignore */ } };
  const NET = 'Pas de connexion. Vérifiez votre internet et réessayez.';
  const ERR = "Une erreur s'est produite. Réessayez.";

  async function call(method, url, body, isForm) {
    const h = {};
    if (token) h.Authorization = 'Bearer ' + token;
    if (body && !isForm) h['Content-Type'] = 'application/json';
    let res;
    try {
      res = await fetch('/api' + url, { method, headers: h, body: body ? (isForm ? body : JSON.stringify(body)) : undefined, cache: 'no-store' });
    } catch (e) {
      throw new Error(NET);
    }
    let data = null;
    try { data = await res.json(); } catch (e) { /* not json */ }
    if (res.status === 401 && token) { setToken(null); stop(); window.dispatchEvent(new Event('hz:signedout')); }
    if (!res.ok) throw Object.assign(new Error((data && data.error) || ERR), { status: res.status, data: data || {} });
    return data;
  }

  /* Upload with a progress callback (fraction 0..1), for many photos at once. */
  function uploadProgress(url, fd, onProgress) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open('POST', '/api' + url);
      if (token) x.setRequestHeader('Authorization', 'Bearer ' + token);
      x.upload.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total); };
      x.onerror = () => reject(new Error(NET));
      x.onload = () => {
        let d = null; try { d = JSON.parse(x.responseText); } catch (e) { /* not json */ }
        if (x.status === 401 && token) { setToken(null); stop(); window.dispatchEvent(new Event('hz:signedout')); }
        x.status >= 200 && x.status < 300 ? resolve(d) : reject(new Error((d && d.error) || ERR));
      };
      x.send(fd);
    });
  }

  /* Private images need the token because <img> cannot send headers. */
  const file = (u) => (!u ? '' : u.startsWith('/api/files/') && token ? u + '?token=' + encodeURIComponent(token) : u);

  const dataUrlToBlob = (d) => {
    const [h, b] = d.split(','), mime = h.match(/:(.*?);/)[1], bin = atob(b), a = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return new Blob([a], { type: mime });
  };
  const form = (fields, files) => {
    const f = new FormData();
    Object.entries(fields || {}).forEach(([k, v]) => v != null && f.append(k, v));
    (files || []).forEach(([k, d, name]) => f.append(k, typeof d === 'string' ? dataUrlToBlob(d) : d, name || 'photo.jpg'));
    return f;
  };

  /*
   * Live updates from the server (Server-Sent Events), built to survive real phones:
   * - reconnects by itself when the connection drops, with a growing delay;
   * - a watchdog notices a silent dead connection (the server sends a ping every 25 s);
   * - after any reconnection, after sleep, or when the app comes back to the screen,
   *   it asks the app to reload its data, so nothing sent in the meantime is missed.
   */
  let es = null, last = 0, wait = 1000, timer = null, hiddenAt = 0, wanted = false;
  const handlers = { sync: [], typing: [], presence: [], status: [] };
  const fire = (k, d) => handlers[k].forEach((fn) => { try { fn(d); } catch (e) { console.error(e); } });
  const catchUp = () => fire('sync', { topics: ['*'], catchup: true });

  function stop() {
    wanted = false;
    clearTimeout(timer);
    if (es) { es.close(); es = null; }
  }
  function connect() {
    clearTimeout(timer);
    if (es) { es.close(); es = null; }
    if (!wanted || !token || !window.EventSource) return;
    const me = new EventSource('/api/events?token=' + encodeURIComponent(token));
    es = me; last = Date.now();
    let first = true;
    const seen = () => { last = Date.now(); };
    me.addEventListener('hello', () => {
      seen(); wait = 1000; fire('status', { online: true });
      if (!first || connect.again) catchUp(); // reconnected: reload what may have changed meanwhile
      first = false; connect.again = true;
    });
    me.addEventListener('ping', seen);
    ['sync', 'typing', 'presence'].forEach((k) => me.addEventListener(k, (e) => {
      seen();
      let d = {}; try { d = JSON.parse(e.data); } catch (x) { /* ignore */ }
      fire(k, d);
    }));
    me.onerror = () => {
      if (es !== me) return;
      fire('status', { online: false });
      if (me.readyState === 2) { // closed for good (server restarted, token refused...): retry ourselves
        es = null; me.close();
        timer = setTimeout(connect, wait); wait = Math.min(wait * 2, 30000);
      }
    };
  }
  function live() { wanted = !!token; connect.again = false; connect(); }

  setInterval(() => {
    if (wanted && token && document.visibilityState === 'visible' && (!es || Date.now() - last > 70000)) connect();
  }, 15000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
    if (!wanted || !token) return;
    if (!es || es.readyState === 2 || Date.now() - last > 40000) connect(); // the hello event triggers the catch-up
    else if (hiddenAt && Date.now() - hiddenAt > 15000) catchUp();
  });
  window.addEventListener('online', () => { if (wanted && token) { wait = 1000; connect(); } });
  window.addEventListener('pageshow', (e) => { if (e.persisted && wanted && token) connect(); });

  const on = (ev, fn) => handlers[ev].push(fn);

  window.HZAPI = {
    get token() { return token; }, setToken, file, form, live, stop, on, uploadProgress,
    LOC: 'fr-FR',
    get: (u) => call('GET', u),
    post: (u, b) => call('POST', u, b || {}),
    put: (u, b) => call('PUT', u, b || {}),
    patch: (u, b) => call('PATCH', u, b || {}),
    del: (u) => call('DELETE', u),
    upload: (u, fd) => call('POST', u, fd, true),
  };
})();
