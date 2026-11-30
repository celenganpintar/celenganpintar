/* Klien API Celengan Pintar: POST text/plain (tanpa preflight CORS), dedup in-flight, batcher baca, ulang aman (reqId),
   cache SWR di memori+localStorage, sesi, polling adaptif. Semua perpindahan menu dilayani dari data lokal (CP.boot). */
(function () {
  'use strict';
  var CP = window.CP = window.CP || {};
  var SK = 'cp_sess', BK = 'cp_boot_', VK = 'cp_v1';
  var ls = (function () { try { localStorage.setItem('_t', '1'); localStorage.removeItem('_t'); return localStorage; } catch (e) { var m = {}; return { getItem: function (k) { return m[k] || null; }, setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; } }; } })();
  CP.ls = ls;
  CP.jget = function (k, d) { try { var v = ls.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  CP.jset = function (k, v) { try { ls.setItem(k, JSON.stringify(v)); } catch (e) { /* penyimpanan penuh: abaikan */ } };

  var bus = {};
  CP.on = function (ev, fn) { (bus[ev] = bus[ev] || []).push(fn); };
  CP.emit = function (ev, a) { (bus[ev] || []).slice().forEach(function (f) { try { f(a); } catch (e) { console.error(e); } }); };

  CP.sess = CP.jget(SK, null);
  if (CP.sess && (!CP.sess.token || CP.sess.exp < Date.now())) { CP.sess = null; ls.removeItem(SK); }
  CP.boot = null; CP.ver = ''; CP.online = true; CP.lastMs = 0;

  function Err(code, msg) { var e = new Error(msg); e.code = code; return e; }
  CP.Err = Err;
  function urlOk() { var u = window.GAS_URL || ''; return /^https:\/\/script\.google(usercontent)?\.com\//.test(u); }
  CP.urlOk = urlOk;

  function fetchJson(url, init, timeout) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, timeout || 30000);
    if (ctl) init.signal = ctl.signal;
    return fetch(url, init).then(function (r) { return r.json(); }).then(function (j) { clearTimeout(t); return j; }, function (e) { clearTimeout(t); throw e; });
  }
  function net(body, timeout) {
    if (!urlOk()) return Promise.reject(Err('CONFIG', 'Alamat backend belum diisi di js/config.js.'));
    return fetchJson(window.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' }, timeout).then(function (j) {
      CP.online = true; CP.emit('online', true);
      if (typeof j.ms === 'number') CP.lastMs = j.ms;
      if (!j.success) { var e = Err(j.code || 'ERROR', j.message || 'Terjadi kesalahan.'); if (e.code === 'AUTH' && CP.sess) CP.logout(true); throw e; }
      if (j.nq > 0) setTimeout(function () { CP.call('drainNotif', {}, { quiet: true }).catch(function () {}); }, 400);
      return j.data;
    }, function (e) {
      if (e && e.code) throw e;
      CP.online = false; CP.emit('online', false);
      throw Err('NET', 'Tidak bisa terhubung. Periksa koneksi internet Anda.');
    });
  }
  CP.net = net;

  /* panggilan umum. Tulis: otomatis diulang (maks 2x) dengan reqId yang sama → aman dari ganda. */
  CP.call = function (action, data, opt) {
    opt = opt || {};
    var body = { action: action, data: data || {}, token: CP.sess ? CP.sess.token : '' };
    var tries = opt.write ? 3 : 2, n = 0;
    function go() {
      return net(body, opt.timeout).catch(function (e) {
        if (e.code === 'NET' && ++n < tries) return new Promise(function (r) { setTimeout(r, 700 * n); }).then(go);
        if (e.code === 'SIBUK' && ++n < tries) return new Promise(function (r) { setTimeout(r, 900); }).then(go);
        throw e;
      });
    }
    return go();
  };
  CP.reqId = function () { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); };
  CP.write = function (action, data) { data = data || {}; if (!data.reqId) data.reqId = CP.reqId(); return CP.call(action, data, { write: true }); };

  /* baca: dedup in-flight + gabung beberapa pembacaan pada tick yang sama menjadi satu batch */
  var inflight = {}, queue = [], epoch = 0;
  CP.bumpEpoch = function () { epoch++; };
  CP.read = function (action, data) {
    var k = epoch + '|' + action + '|' + JSON.stringify(data || {});
    if (inflight[k]) return inflight[k];
    var p = new Promise(function (res, rej) { queue.push({ action: action, data: data || {}, res: res, rej: rej }); if (queue.length === 1) setTimeout(flush, 0); });
    inflight[k] = p;
    var done = function () { delete inflight[k]; };
    p.then(done, done);
    return p;
  };
  function flush() {
    var q = queue; queue = [];
    if (!q.length) return;
    if (q.length === 1) { CP.call(q[0].action, q[0].data).then(q[0].res, q[0].rej); return; }
    while (q.length) {
      var part = q.splice(0, 8);
      (function (part) {
        CP.call('batch', { calls: part.map(function (c) { return { action: c.action, data: c.data }; }) }).then(function (arr) {
          part.forEach(function (c, i) { var r = arr[i]; if (r && r.success) c.res(r.data); else c.rej(Err((r && r.code) || 'ERROR', (r && r.message) || 'Terjadi kesalahan.')); });
        }, function (e) { part.forEach(function (c) { c.rej(e); }); });
      })(part);
    }
  }

  /* SWR: tampilkan cache seketika, segarkan di belakang layar. cb(data, stale) */
  var mem = {};
  CP.swr = function (key, action, data, cb) {
    var uid = CP.sess ? CP.sess.me.id : '-';
    var ck = uid + '|' + key, ent = mem[ck] || CP.jget('cp_c_' + ck, null);
    if (ent) { mem[ck] = ent; cb(ent.d, ent.ver !== CP.ver); }
    var fresh = ent && ent.ver === CP.ver && Date.now() - ent.t < 60000;
    if (fresh) return Promise.resolve(ent.d);
    return CP.read(action, data).then(function (d) {
      var e = { d: d, ver: CP.ver, t: Date.now() };
      mem[ck] = e; if (JSON.stringify(d).length < 60000) CP.jset('cp_c_' + ck, e);
      cb(d, false); return d;
    }, function (err) { if (!ent) throw err; return ent.d; });
  };
  CP.clearCache = function () { mem = {}; try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf('cp_c_') === 0) ls.removeItem(k); }); } catch (e) { /* abaikan */ } };

  /* sesi */
  CP.login = function (peran, id, pin) {
    return net({ action: 'login', data: { peran: peran, id: id, pin: pin } }, 25000).then(function (d) {
      CP.sess = { token: d.token, exp: d.exp, me: d.me }; CP.jset(SK, CP.sess); CP.boot = null; CP.clearCache();
      return d.me;
    });
  };
  CP.setToken = function (token, exp) { CP.sess.token = token; if (exp) CP.sess.exp = exp; CP.jset(SK, CP.sess); };
  CP.logout = function (expired) {
    var id = CP.sess && CP.sess.me.id;
    CP.sess = null; CP.boot = null; CP.ver = ''; ls.removeItem(SK); if (id) ls.removeItem(BK + id); CP.clearCache();
    CP.emit('logout', !!expired);
  };

  /* boot */
  CP.loadLocalBoot = function () {
    if (!CP.sess) return false;
    var b = CP.jget(BK + CP.sess.me.id, null);
    if (b && b.v === VK && b.data) { CP.boot = b.data; CP.ver = b.data.ver || ''; return true; }
    return false;
  };
  var booting = null;
  CP.refresh = function (force) {
    if (!CP.sess) return Promise.reject(Err('AUTH', 'Belum masuk.'));
    if (booting) return force ? booting.catch(function () { }).then(function () { return CP.refresh(true); }) : booting;
    booting = CP.call('boot', {}).then(function (d) {
      var changed = !CP.boot || CP.ver !== d.ver;
      CP.boot = d; CP.ver = d.ver; CP.jset(BK + CP.sess.me.id, { v: VK, data: d });
      if (CP.sess.me.kelas === undefined && d.me) CP.sess.me = d.me;
      booting = null; CP.emit('data', changed); return d;
    }, function (e) { booting = null; throw e; });
    return booting;
  };
  CP.D = function () { var b = CP.boot; if (!b) return null; return b.ortu || b.wali || b.admin || b.kepsek || null; };
  CP.role = function () { return CP.sess ? CP.sess.me.role : ''; };

  /* polling adaptif: 20 dtk saat aktif, 60 dtk saat diam, berhenti saat tab tersembunyi */
  var lastAct = Date.now(), timer = null;
  ['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(function (ev) { window.addEventListener(ev, function () { lastAct = Date.now(); }, { passive: true, capture: true }); });
  function tick() {
    timer = null;
    if (!CP.sess) return;
    if (document.visibilityState === 'visible') {
      CP.call('sync', {}, { quiet: true }).then(function (s) {
        if (s.ver !== CP.ver || (CP.boot && s.hari !== CP.boot.hari)) return CP.refresh();
        if (typeof s.menunggu === 'number') CP.emit('menunggu', s.menunggu);
        if (typeof s.serah === 'number') CP.emit('serah', s.serah);
      }).catch(function () {});
    }
    schedule();
  }
  function schedule() { if (timer || !CP.sess) return; timer = setTimeout(tick, Date.now() - lastAct < 120000 ? 20000 : 60000); }
  CP.startPoll = schedule;
  CP.stopPoll = function () { if (timer) clearTimeout(timer); timer = null; };
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && CP.sess) { CP.stopPoll(); tick(); }
  });
  window.addEventListener('online', function () { if (CP.sess) { CP.stopPoll(); tick(); } });
  window.addEventListener('offline', function () { CP.online = false; CP.emit('online', false); });
})();
