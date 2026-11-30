/* Kerangka aplikasi: router berbasis hash, shell (topbar + navigasi), login, verifikasi kwitansi publik, profil. */
(function () {
  'use strict';
  var CP = window.CP, html = CP.html, raw = CP.raw, $ = CP.$, $$ = CP.$$, ic = window.ic;
  CP.views = {}; CP.act = {};
  var APPV = '1.1.0';

  var NAV = {
    orangtua: [['beranda', 'Beranda', 'house'], ['riwayat', 'Riwayat', 'receipt-text'], ['tarik', 'Tarik', 'wallet'], ['peringkat', 'Peringkat', 'chart-column'], ['profil', 'Profil', 'user']],
    walikelas: [['setoran', 'Setoran', 'banknote'], ['serah', 'Serah Terima', 'hand-coins'], ['dashboard', 'Rekap', 'layout-dashboard'], ['riwayat', 'Riwayat', 'receipt-text'], ['peringkat', 'Peringkat', 'chart-column'], ['profil', 'Profil', 'user']],
    bendahara: [['dashboard', 'Dashboard', 'layout-dashboard'], ['setoran', 'Setoran', 'banknote'], ['persetujuan', 'Persetujuan', 'circle-check'], ['serah', 'Serah Terima', 'hand-coins'], ['siswa', 'Siswa', 'graduation-cap'], ['riwayat', 'Transaksi', 'receipt-text'], ['kas', 'Pencocokan Kas', 'scale'], ['laporan', 'Laporan', 'chart-no-axes-column'], ['peringkat', 'Peringkat', 'trophy'], ['kenaikan', 'Kenaikan Kelas', 'trending-up'], ['log', 'Log Audit', 'history'], ['pengaturan', 'Pengaturan', 'settings'], ['profil', 'Profil', 'user']],
    kepsek: [['dashboard', 'Dashboard', 'layout-dashboard'], ['riwayat', 'Transaksi', 'receipt-text'], ['serah', 'Serah Terima', 'hand-coins'], ['laporan', 'Laporan', 'chart-no-axes-column'], ['peringkat', 'Peringkat', 'trophy'], ['siswa', 'Siswa', 'graduation-cap'], ['kas', 'Pencocokan Kas', 'scale'], ['log', 'Log Audit', 'history'], ['profil', 'Profil', 'user']]
  };
  /* peran backend → kunci navigasi */
  function roleKey() { var r = CP.role(); return r === 'orangtua' ? 'orangtua' : r === 'walikelas' ? 'walikelas' : r === 'kepsek' ? 'kepsek' : r === 'bendahara' ? 'bendahara' : ''; }
  CP.nav = function () { return NAV[roleKey()] || []; };
  var HOME = { orangtua: 'beranda', walikelas: 'setoran', bendahara: 'dashboard', kepsek: 'dashboard' };

  CP.pendingCount = function () {
    var b = CP.boot; if (!b || !b.admin) return 0;
    return b.admin.pengajuan.filter(function (p) { return p.status === 'Menunggu'; }).length;
  };

  function parseHash() {
    var h = location.hash.replace(/^#\/?/, ''), q = '', i = h.indexOf('?');
    if (i > -1) { q = h.slice(i + 1); h = h.slice(0, i); }
    var params = {}; q.split('&').forEach(function (kv) { if (!kv) return; var p = kv.split('='); params[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || '').replace(/\+/g, ' ')); });
    var seg = h.split('/'); return { name: seg[0] || '', arg: seg[1] || '', params: params };
  }
  CP.go = function (path, replace) {
    var t = '#/' + path;
    if (location.hash === t) { route(); return; }
    if (replace) location.replace(t); else location.hash = t;
  };
  CP.route = function () { return parseHash(); };

  var cur = null, shellOn = false, firstShow = true;

  /* ---------------- shell ---------------- */
  function buildShell() {
    var rk = roleKey(), items = CP.nav(), me = CP.sess.me;
    var many = items.length > 5;
    var nav = items.map(function (n, i) {
      return html`<a class="nav-i ${many && i >= 4 ? 'm-hide' : ''}" href="#/${n[0]}" data-nav="${n[0]}">${raw(ic(n[2], 22))}<span>${n[1]}</span>${n[0] === 'persetujuan' ? raw('<b class="cnt" data-cnt hidden></b>') : n[0] === 'serah' ? raw('<b class="cnt" data-cnt2 hidden></b>') : ''}</a>`;
    });
    var more = many ? html`<button type="button" class="nav-i d-hide" data-act="more" aria-haspopup="dialog">${raw(ic('ellipsis', 22))}<span>Lainnya</span></button>` : '';
    var app = $('#app');
    app.innerHTML = CP.str(html`<div class="shell">
      <nav class="nav" aria-label="Menu utama"><div class="nav-brand"><span class="logo">${raw(ic('piggy-bank', 24))}</span><span>Celengan Pintar</span></div>${nav}${more}<div class="nav-foot"><div id="nfoot"></div>v${APPV}</div></nav>
      <div class="col">
        <div id="offline" class="offline" hidden>${raw(ic('wifi-off', 16))}<span>Anda sedang offline. Data terakhir tetap ditampilkan.</span></div>
        <header class="topbar" id="topbar"><div class="brand"><span class="logo">${raw(ic('piggy-bank', 22))}</span><div class="brand-t"><b>Celengan Pintar</b><span id="ptitle"></span></div></div>
          <span id="tbact"></span>
          <button type="button" class="icon-btn dark" data-act="profil" aria-label="Profil saya: ${me.nama || ''}">${raw(ic('user', 20))}</button></header>
        <main class="main" id="main" tabindex="-1" aria-live="off"></main>
      </div></div>`);
    shellOn = true;
    updateChrome();
  }
  function updateChrome() {
    var b = CP.boot, foot = $('#nfoot');
    if (foot && b) foot.textContent = (b.sekolah.nama_sekolah || '') + ' · TA ' + (b.sekolah.tahun_ajaran || '');
    var n = CP.pendingCount();
    $$('[data-cnt]').forEach(function (c) { c.textContent = n > 99 ? '99+' : n; c.hidden = !n; });
    var n2 = CP.serahCount ? (roleKey() === 'bendahara' ? CP.serahCount() : 0) : 0;
    $$('[data-cnt2]').forEach(function (c) { c.textContent = n2 > 99 ? '99+' : n2; c.hidden = !n2; });
    var act = $('#tbact');
    if (act) {
      if (roleKey() === 'bendahara') act.innerHTML = CP.str(html`<button type="button" class="icon-btn" data-act="gopers" aria-label="Pengajuan menunggu: ${n}">${raw(ic('bell', 20))}${n ? raw('<span class="badge-dot">' + (n > 99 ? '99+' : n) + '</span>') : ''}</button>`);
      else act.innerHTML = '';
    }
  }
  CP.updateChrome = updateChrome;
  function markNav(name) {
    $$('.nav-i[data-nav]').forEach(function (a) { if (a.dataset.nav === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  }

  /* ---------------- router ---------------- */
  function route() {
    var r = parseHash();
    if (r.name === 'verifikasi') { shellOn = false; CP.views.verifikasi.show(r); return; }
    if (!CP.sess) { shellOn = false; CP.views.login.show(); return; }
    if (!shellOn) buildShell();
    var allowed = CP.nav().map(function (n) { return n[0]; });
    var name = r.name;
    if (allowed.indexOf(name) < 0 && name !== 'profil') { CP.go(HOME[roleKey()] || 'profil', true); return; }
    var v = CP.views[name];
    if (!v) { CP.go(HOME[roleKey()], true); return; }
    cur = { name: name, v: v, r: r };
    markNav(name);
    var label = (CP.nav().filter(function (n) { return n[0] === name; })[0] || [0, 'Profil'])[1];
    $('#ptitle').textContent = label; document.title = label + ' · Celengan Pintar';
    var main = $('#main');
    if (!CP.boot) { main.className = 'main'; main.innerHTML = skeleton(); return; }
    renderView(true);
    if (!firstShow) { main.focus({ preventScroll: true }); window.scrollTo(0, 0); }
    firstShow = false;
  }
  function skeleton() {
    return '<div class="grid"><div class="sk" style="height:160px"></div><div class="sk" style="height:64px"></div><div class="sk" style="height:64px"></div><div class="sk" style="height:64px"></div></div>';
  }
  function renderView(full) {
    if (!cur || !CP.boot) return;
    var main = $('#main'), v = cur.v;
    main.className = 'main' + (v.narrow ? ' narrow' : '');
    var sc = window.scrollY;
    main.innerHTML = '<div class="view">' + CP.str(v.render(cur.r)) + '</div>';
    if (v.mount) v.mount(main, cur.r);
    if (!full) window.scrollTo(0, sc);
  }
  CP.rerender = function () { renderView(false); };
  window.addEventListener('hashchange', route);

  /* data baru dari server → perbarui tampilan jika aman (tidak sedang mengetik / membuka sheet) */
  CP.on('data', function () {
    if (!CP.sess) return;
    if (!shellOn) { route(); return; }
    updateChrome();
    if (!cur) { route(); return; }
    var typing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && document.activeElement.closest('#main');
    if (typing && !cur.v.live) return;
    if (document.querySelector('.scrim') && !cur.v.live) return;
    if (cur.v.update) cur.v.update(); else renderView(false);
  });
  CP.on('menunggu', function (n) { updateChrome(); });
  CP.on('serah', function (n) { updateChrome(); });
  CP.on('online', function (on) { var o = $('#offline'); if (o) o.hidden = on; });
  CP.on('logout', function (expired) {
    shellOn = false; cur = null; firstShow = true; CP.closeSheets();
    if (expired) { CP.views.login.flash = 'Sesi berakhir. Silakan masuk lagi.'; }
    if (location.hash !== '#/masuk') location.hash = '#/masuk'; else route();
  });

  /* ---------------- aksi global (delegasi) ---------------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var fn = CP.act[el.dataset.act];
    if (fn) { if (el.tagName === 'A' && el.getAttribute('href') === '#') e.preventDefault(); fn(el, e); }
  });
  window.addEventListener('scroll', function () { var t = $('#topbar'); if (t) t.classList.toggle('scrolled', window.scrollY > 4); }, { passive: true });
  CP.act.profil = function () { CP.go('profil'); };
  CP.act.gopers = function () { CP.go('persetujuan'); };
  CP.act.more = function () {
    var items = CP.nav().slice(4);
    var sh = CP.sheet('Menu lainnya', html`<div class="list">${items.map(function (n) { return html`<a class="item" href="#/${n[0]}" data-close style="text-decoration:none;color:inherit"><span class="ibox sm">${raw(ic(n[2], 20))}</span><span class="t grow">${n[1]}</span>${raw(ic('chevron-right', 18))}</a>`; })}</div>`, { noFocus: true });
  };
  CP.act.keluar = function () {
    CP.confirm({ title: 'Keluar dari aplikasi?', body: 'Anda perlu memasukkan PIN lagi saat membuka aplikasi.', yes: 'Keluar' }).then(function (y) { if (y) CP.logout(); });
  };

  /* lib malas: qrcode & xlsx dimuat hanya saat dibutuhkan */
  var libs = { qrcode: 'js/vendor/qrcode.js', xlsx: 'js/vendor/xlsx.mini.min.js' }, libP = {};
  CP.lib = function (n) {
    if (libP[n]) return libP[n];
    libP[n] = new Promise(function (res, rej) { var s = document.createElement('script'); s.src = libs[n]; s.onload = res; s.onerror = function () { delete libP[n]; rej(new Error('Gagal memuat komponen.')); }; document.head.appendChild(s); });
    return libP[n];
  };

  /* ---------------- login ---------------- */
  function pinBoxes(id, label) {
    var b = ''; for (var i = 0; i < 6; i++) b += '<input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="1" autocomplete="off" aria-label="' + label + ' digit ke-' + (i + 1) + '" data-pin="' + i + '">';
    return '<div class="pin" id="' + id + '" role="group" aria-label="' + label + '">' + b + '</div>';
  }
  CP.pinBoxes = pinBoxes;
  CP.pinWire = function (root, onEnter) {
    var ins = $$('input[data-pin]', root);
    ins.forEach(function (inp, i) {
      inp.addEventListener('input', function () {
        var d = CP.digits(inp.value); inp.value = d.slice(-1); root.removeAttribute('data-bad');
        if (d && i < ins.length - 1) ins[i + 1].focus();
      });
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Backspace' && !inp.value && i > 0) { ins[i - 1].focus(); ins[i - 1].value = ''; e.preventDefault(); }
        else if (e.key === 'ArrowLeft' && i > 0) ins[i - 1].focus();
        else if (e.key === 'ArrowRight' && i < ins.length - 1) ins[i + 1].focus();
        else if (e.key === 'Enter' && onEnter) onEnter();
      });
      inp.addEventListener('paste', function (e) {
        var t = (e.clipboardData || window.clipboardData).getData('text'), d = CP.digits(t).slice(0, 6);
        if (!d) return; e.preventDefault();
        ins.forEach(function (x, k) { x.value = d[k] || ''; }); ins[Math.min(d.length, 5)].focus();
      });
      inp.addEventListener('focus', function () { inp.select(); });
    });
    return {
      val: function () { return ins.map(function (x) { return x.value; }).join(''); },
      clear: function () { ins.forEach(function (x) { x.value = ''; }); ins[0].focus(); },
      bad: function () { root.setAttribute('data-bad', '1'); },
      toggle: function () { root.classList.toggle('show'); return root.classList.contains('show'); }
    };
  };

  CP.views.login = {
    flash: '',
    show: function () {
      document.title = 'Masuk · Celengan Pintar';
      var self = this, mode = 'ortu';
      var app = $('#app');
      app.innerHTML = CP.str(html`<div class="auth"><form class="auth-card" id="lf" novalidate>
        <div class="auth-logo">${raw(ic('piggy-bank', 40))}<span class="star">${raw(ic('sparkles', 14))}</span></div>
        <h1>Celengan Pintar</h1><p class="tag">Tabungan Sekolah Digital • Aman &amp; Transparan</p>
        <div class="seg" role="tablist" aria-label="Jenis akun"><button type="button" role="tab" aria-selected="true" data-m="ortu">${raw(ic('users-round', 18))}Orang Tua</button><button type="button" role="tab" aria-selected="false" data-m="petugas">${raw(ic('id-card', 18))}Petugas</button></div>
        <div class="field"><label for="lid" id="llab">Nomor Induk Siswa (NIS)</label><div class="inp-wrap">${raw(ic('graduation-cap', 20))}<input class="inp" id="lid" autocomplete="username" autocapitalize="none" spellcheck="false" inputmode="text" placeholder="Contoh: 20240105"></div></div>
        <div class="field"><div class="row between"><label class="lab" id="plab">PIN Keamanan (4–6 Digit)</label><button type="button" class="link" id="lshow" style="gap:6px">${raw(ic('eye', 18))}<span>Lihat</span></button></div>${raw(pinBoxes('lpin', 'PIN'))}</div>
        <div class="err note err" id="lerr" role="alert" hidden></div>
        ${self.flash ? html`<div class="note warn" role="status">${raw(ic('info', 18))}<span>${self.flash}</span></div>` : ''}
        ${!CP.urlOk() ? html`<div class="note warn">${raw(ic('triangle-alert', 18))}<span>Alamat backend belum diisi. Buka <b>js/config.js</b> lalu isi <b>GAS_URL</b> dengan URL Web App (berakhiran /exec).</span></div>` : ''}
        <button class="btn block" type="submit" id="lgo"><span>Masuk</span>${raw(ic('arrow-right', 18))}</button>
        <p class="small muted center" style="display:flex;gap:8px;justify-content:center;align-items:flex-start">${raw(ic('info', 16))}<span id="lhelp">Hubungi bendahara sekolah jika lupa PIN</span></p>
      </form></div>`);
      self.flash = '';
      var pin = CP.pinWire($('#lpin'), submit), idEl = $('#lid'), err = $('#lerr');
      $$('[data-m]').forEach(function (b) { b.addEventListener('click', function () {
        mode = b.dataset.m; $$('[data-m]').forEach(function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
        $('#llab').textContent = mode === 'ortu' ? 'Nomor Induk Siswa (NIS)' : 'Username Petugas';
        idEl.placeholder = mode === 'ortu' ? 'Contoh: 20240105' : 'Contoh: bendahara'; idEl.value = ''; err.hidden = true; idEl.focus();
      }); });
      $('#lshow').addEventListener('click', function () { var on = pin.toggle(); $('#lshow').innerHTML = ic(on ? 'eye-off' : 'eye', 18) + '<span>' + (on ? 'Sembunyi' : 'Lihat') + '</span>'; });
      $('#lf').addEventListener('submit', function (e) { e.preventDefault(); submit(); });
      var busy = false;
      function submit() {
        if (busy) return;
        var id = idEl.value.trim(), p = pin.val();
        err.hidden = true; idEl.removeAttribute('aria-invalid');
        if (!id) { err.textContent = mode === 'ortu' ? 'Isi NIS anak Anda.' : 'Isi username petugas.'; err.hidden = false; idEl.setAttribute('aria-invalid', 'true'); idEl.focus(); return; }
        if (p.length < 4) { err.textContent = 'PIN terdiri dari 4–6 angka.'; err.hidden = false; pin.bad(); return; }
        busy = true; var btn = $('#lgo'); CP.busy(btn, true);
        CP.login(mode, id, p).then(function (me) {
          CP.loadLocalBoot();
          CP.go(HOME[roleKey()], true); route();
          CP.refresh().then(function () { CP.startPoll(); }).catch(function (e) { CP.toast(CP.errMsg(e), 'err'); });
          CP.startPoll();
        }).catch(function (e) {
          busy = false; CP.busy(btn, false);
          err.textContent = CP.errMsg(e); err.hidden = false; pin.bad(); pin.clear();
        });
      }
    }
  };

  /* ---------------- verifikasi kwitansi (publik) ---------------- */
  CP.views.verifikasi = {
    show: function (r) {
      document.title = 'Verifikasi Kwitansi · Celengan Pintar';
      var app = $('#app');
      app.innerHTML = '<div class="auth"><div class="auth-card" id="vbox"><div class="sk" style="height:60px"></div><div class="sk" style="height:120px"></div></div></div>';
      var no = r.params.no || '', sig = r.params.sig || '';
      function out(h) { $('#vbox').innerHTML = CP.str(h); }
      if (!CP.urlOk()) { out(html`<div class="note err">${raw(ic('triangle-alert', 18))}<span>Alamat backend belum diisi.</span></div>`); return; }
      fetch(window.GAS_URL + '?action=verifikasi&no=' + encodeURIComponent(no) + '&sig=' + encodeURIComponent(sig)).then(function (x) { return x.json(); }).then(function (j) {
        var d = j.data || {};
        if (!d.valid) { out(html`<div class="auth-logo" style="background:var(--danger-bg);color:#991B1B">${raw(ic('circle-x', 40))}</div><h1 style="color:#991B1B">Kwitansi tidak valid</h1><p class="muted center">Nomor atau tanda tangan digital tidak cocok dengan data sekolah. Jangan percaya kwitansi ini sebelum dikonfirmasi ke bendahara.</p><a class="btn sec block" href="#/masuk">Ke halaman masuk</a>`); return; }
        out(html`<div class="auth-logo">${raw(ic('shield-check', 40))}</div><h1>Kwitansi asli</h1><p class="tag" style="margin-top:-6px">Terverifikasi oleh sistem ${d.sekolah}</p>
          <div class="mint-box"><dl class="kv"><dt>Nomor</dt><dd class="tnum">${d.no}</dd><dt>Tanggal</dt><dd>${CP.tgl(d.tgl)} ${CP.jam(d.tgl)}</dd><dt>Jenis</dt><dd>${d.jenis === 'Setor' ? 'Setoran tabungan' : 'Penarikan tabungan'}</dd><dt>Siswa</dt><dd>${d.siswa} (${d.kelas})</dd><dt>Nominal</dt><dd class="tnum">${CP.rp(d.nominal)}</dd></dl></div>
          <a class="btn sec block" href="#/masuk">Ke halaman masuk</a>`);
      }).catch(function () { out(html`<div class="note err">${raw(ic('wifi-off', 18))}<span>Tidak dapat memeriksa kwitansi. Periksa koneksi internet lalu muat ulang halaman.</span></div>`); });
    }
  };

  /* ---------------- profil ---------------- */
  var installEvt = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvt = e; });
  CP.views.profil = {
    narrow: true,
    render: function () {
      var me = CP.boot.me, b = CP.boot, o = b.ortu;
      var peran = { orangtua: 'Orang Tua', walikelas: 'Wali Kelas', bendahara: 'Bendahara', kepsek: 'Kepala Sekolah' }[me.role] || me.role;
      return html`<div class="card pad-lg"><div class="row" style="gap:16px"><span class="av" style="width:64px;height:64px;font-size:22px">${CP.initials(me.nama)}</span><div class="grow"><h1 class="clip">${me.nama}</h1><div class="muted">${peran}${me.kelas && me.kelas.length ? ' • Kelas ' + [].concat(me.kelas).join(', ') : ''}</div></div></div>
        ${o ? html`<hr class="sep" style="margin:16px 0"><dl class="kv"><dt>Nama siswa</dt><dd>${o.anak.nama}</dd><dt>NIS</dt><dd>${o.anak.nis}</dd><dt>Kelas</dt><dd>${o.anak.kelas}</dd></dl>` : ''}
        <hr class="sep" style="margin:16px 0"><dl class="kv"><dt>Sekolah</dt><dd>${b.sekolah.nama_sekolah}</dd><dt>Tahun ajaran</dt><dd>${b.sekolah.tahun_ajaran}</dd></dl></div>
        <div class="list">
          <button type="button" class="item" data-act="gantipin"><span class="ibox sm">${raw(ic('key-round', 20))}</span><span class="grow"><span class="t">Ganti PIN</span><span class="s" style="display:block">Gunakan 4–6 angka yang mudah diingat, jangan dibagikan</span></span>${raw(ic('chevron-right', 18))}</button>
          <button type="button" class="item" data-act="pasang" id="btnpasang" ${installEvt ? '' : 'hidden'}><span class="ibox sm">${raw(ic('download', 20))}</span><span class="grow"><span class="t">Pasang di layar utama</span><span class="s" style="display:block">Buka lebih cepat seperti aplikasi</span></span>${raw(ic('chevron-right', 18))}</button>
          <button type="button" class="item" data-act="refresh"><span class="ibox sm">${raw(ic('refresh-cw', 20))}</span><span class="grow"><span class="t">Segarkan data</span><span class="s" style="display:block">Terakhir diperbarui ${CP.jam(b.dibuat)}</span></span></button>
          <button type="button" class="item" data-act="keluar"><span class="ibox sm out">${raw(ic('log-out', 20))}</span><span class="t grow">Keluar</span></button>
        </div><p class="small muted center">Celengan Pintar v${APPV}${CP.lastMs ? ' • respons server ' + CP.lastMs + ' ms' : ''}</p>`;
    }
  };
  CP.act.pasang = function () { if (installEvt) { installEvt.prompt(); installEvt = null; } };
  CP.act.refresh = function (el) {
    CP.busy(el, true); CP.bumpEpoch(); CP.clearCache();
    CP.refresh().then(function () { CP.busy(el, false); CP.toast('Data diperbarui'); CP.rerender(); }).catch(function (e) { CP.busy(el, false); CP.toast(CP.errMsg(e), 'err'); });
  };
  CP.act.gantipin = function () {
    var sh = CP.sheet('Ganti PIN', html`<form class="form" id="pf" novalidate>
      <div class="field"><label for="p0">PIN lama</label><input class="inp" id="p0" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password" autofocus></div>
      <div class="field"><label for="p1">PIN baru (4–6 angka)</label><input class="inp" id="p1" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"></div>
      <div class="field"><label for="p2">Ulangi PIN baru</label><input class="inp" id="p2" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"><span class="err" id="pe" role="alert"></span></div>
      <button class="btn block" type="submit">Simpan PIN</button></form>`);
    var f = $('#pf', sh.el), pe = $('#pe', sh.el);
    $$('input', f).forEach(function (i) { i.addEventListener('input', function () { i.value = CP.digits(i.value); pe.textContent = ''; }); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var a = $('#p0', f).value, b = $('#p1', f).value, c = $('#p2', f).value;
      if (a.length < 4) { pe.textContent = 'Isi PIN lama.'; return; }
      if (!/^\d{4,6}$/.test(b)) { pe.textContent = 'PIN baru harus 4–6 angka.'; return; }
      if (b !== c) { pe.textContent = 'Pengulangan PIN baru tidak sama.'; return; }
      var btn = $('button[type=submit]', f); CP.busy(btn, true);
      CP.write('gantiPin', { pinLama: a, pinBaru: b }).then(function (d) { CP.setToken(d.token, d.exp); sh.close(); CP.toast('PIN berhasil diganti'); }).catch(function (er) { CP.busy(btn, false); pe.textContent = CP.errMsg(er); });
    });
  };

  /* ---------------- mulai ---------------- */
  function start() {
    if (CP.sess) {
      CP.loadLocalBoot();
      if (!location.hash || location.hash === '#/masuk') location.replace('#/' + HOME[roleKey()]);
      route();
      CP.refresh().then(function () { CP.startPoll(); }).catch(function (e) { if (e.code !== 'AUTH') CP.toast(CP.errMsg(e), 'err'); });
      CP.startPoll();
    } else route();
    if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') { try { navigator.serviceWorker.register('sw.js').catch(function () {}); } catch (e) { /* abaikan */ } }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
