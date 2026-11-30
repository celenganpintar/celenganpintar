/* Tampilan bersama: riwayat/transaksi (+kwitansi, koreksi, catat manual) dan peringkat. */
(function () {
  'use strict';
  var CP = window.CP, html = CP.html, raw = CP.raw, $ = CP.$, $$ = CP.$$, ic = window.ic;

  CP.kelasList = function () {
    var b = CP.boot, d = CP.D(); if (!d) return [];
    if (d.anak) return [d.anak.kelas];
    var seen = {}, out = [];
    (d.siswa || []).forEach(function (s) { if (s.status === 'Aktif' && !seen[s.kelas]) { seen[s.kelas] = 1; out.push(s.kelas); } });
    return out.sort();
  };
  CP.siswaAktif = function (kelas) { var d = CP.D(); return ((d && d.siswa) || []).filter(function (s) { return s.status === 'Aktif' && (!kelas || s.kelas === kelas); }); };

  /* ---------- baris transaksi ---------- */
  function judulTrx(t) { return /^KOREKSI/i.test(t.ket || '') ? 'Koreksi Transaksi' : t.jenis === 'Setor' ? 'Setoran Tabungan' : 'Penarikan Dana'; }
  CP.trxRow = function (t, staff) {
    var masuk = t.jenis === 'Setor';
    var sub = staff ? t.nama + ' (' + t.kelas + ')' : (t.ket && !/^Setoran kelas/.test(t.ket) ? t.ket : (t.sumber || ''));
    return html`<button type="button" class="item" data-act="kw" data-id="${t.id}"><span class="ibox ${masuk ? 'in' : 'out'}">${raw(ic(masuk ? 'arrow-down' : 'arrow-up', 22))}</span>
      <span class="grow"><span class="t clip" style="display:block">${judulTrx(t)}</span><span class="s clip" style="display:block">${sub}${sub ? ' • ' : ''}${CP.jam(t.tgl)}</span></span>
      <span style="display:flex;flex-direction:column;align-items:flex-end;gap:4px"><span class="amt ${masuk ? 'in' : 'out'}">${masuk ? '+' : '−'}${CP.rp(t.nominal)}</span><span class="pill ${masuk ? 'ok' : 'ok'}">${masuk ? 'Tercatat' : 'Disetujui'}</span></span></button>`;
  };
  CP.trxMini = function (t, staff) {
    var masuk = t.jenis === 'Setor';
    return html`<button type="button" class="item" data-act="kw" data-id="${t.id}"><span class="ibox ${masuk ? 'in' : 'out'}">${raw(ic(masuk ? 'arrow-down' : 'arrow-up', 22))}</span>
      <span class="grow"><span class="t clip" style="display:block">${judulTrx(t)}${staff ? ' • ' + t.nama + ' (' + t.kelas + ')' : ''}</span><span class="s" style="display:block">${CP.waktu(t.tgl)}</span></span>
      <span class="amt ${masuk ? 'in' : 'out'}">${masuk ? '+' : '−'}${CP.rp(t.nominal)}</span></button>`;
  };

  /* ---------- kwitansi ---------- */
  var allTrx = function () {
    var d = CP.D() || {}, a = (d.transaksi || []).concat((d.dashboard && d.dashboard.terbaru) || []);
    return a.concat(R.items || []);
  };
  function findTrx(id) { var a = allTrx(); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function verifUrl(d) { return location.href.split('#')[0] + '#/verifikasi?no=' + encodeURIComponent(d.no) + '&sig=' + encodeURIComponent(d.sig); }
  function kwBody(t, d) {
    var sk = CP.boot.sekolah, masuk = t.jenis === 'Setor';
    return html`<div class="kw"><div class="kw-h"><b>${sk.nama_sekolah}</b><span class="small muted">Kwitansi ${masuk ? 'Setoran' : 'Penarikan'} Tabungan Siswa</span><div class="kw-no muted" style="margin-top:4px">${t.kw || (d && d.no) || ''}</div></div>
      <div class="kw-amt ${masuk ? 'pos' : 'neg'}">${masuk ? '+' : '−'}${CP.rp(t.nominal)}</div>
      <dl class="kv"><dt>Tanggal</dt><dd>${CP.tglL(t.tgl)}, ${CP.jam(t.tgl)}</dd><dt>Siswa</dt><dd>${d ? d.siswa.nama : t.nama}</dd><dt>NIS</dt><dd>${t.nis}</dd><dt>Kelas</dt><dd>${t.kelas}</dd><dt>Jenis</dt><dd>${masuk ? 'Setoran' : 'Penarikan'}</dd><dt>Saldo sesudah</dt><dd class="tnum">${CP.rp(t.saldo)}</dd><dt>Dicatat oleh</dt><dd>${t.oleh}</dd>${t.ket ? html`<dt>Keterangan</dt><dd>${t.ket}</dd>` : ''}</dl>
      <div class="kw-qr" id="kwqr">${d ? html`<span class="small muted">Memuat kode QR…</span>` : html`<div class="sk" style="width:96px;height:96px"></div>`}</div>
      <p class="small muted center">Pindai QR untuk memastikan kwitansi ini asli.</p></div>`;
  }
  CP.openKwitansi = function (t) {
    var d = null, qrSvg = '';
    var staffKoreksi = CP.role() === 'bendahara' && !/^KOREKSI/i.test(t.ket || '');
    var sh = CP.sheet('Kwitansi', html`<div id="kwbox">${kwBody(t, null)}</div><div class="actions"><button type="button" class="btn" data-pr disabled>${raw(ic('printer', 18))}Cetak / PDF</button>${staffKoreksi ? html`<button type="button" class="btn danger" data-kor>${raw(ic('undo-2', 18))}Koreksi</button>` : html`<button type="button" class="btn sec" data-close>Tutup</button>`}</div>`, { noFocus: true });
    function fill() {
      var box = $('#kwbox', sh.el); if (!box) return;
      box.innerHTML = CP.str(kwBody(t, d));
      var q = $('#kwqr', sh.el); if (q) q.innerHTML = qrSvg || '<span class="small muted">QR tidak tersedia</span>';
      $('[data-pr]', sh.el).disabled = false;
    }
    Promise.all([CP.read('kwitansi', { id: t.id }), CP.lib('qrcode').catch(function () { })]).then(function (r) {
      d = r[0]; qrSvg = CP.qr(verifUrl(d)); fill();
    }).catch(function (e) { $('[data-pr]', sh.el).disabled = false; var q = $('#kwqr', sh.el); if (q) q.innerHTML = '<span class="small neg">' + CP.esc(CP.errMsg(e)) + '</span>'; });
    sh.el.addEventListener('click', function (e) {
      if (e.target.closest('[data-pr]')) {
        var masuk = t.jenis === 'Setor', sk = CP.boot.sekolah;
        CP.print(html`<div class="kw-print"><div style="text-align:center"><b style="font-size:15px">${sk.nama_sekolah}</b><br>Kwitansi ${masuk ? 'Setoran' : 'Penarikan'} Tabungan Siswa<br><span style="font-family:monospace">${t.kw}</span></div><div class="amt">${masuk ? '+' : '−'}${CP.rp(t.nominal)}</div>
          <table><tr><td>Tanggal</td><td>${CP.tglL(t.tgl)}, ${CP.jam(t.tgl)}</td></tr><tr><td>Siswa</td><td>${d ? d.siswa.nama : t.nama}</td></tr><tr><td>NIS / Kelas</td><td>${t.nis} / ${t.kelas}</td></tr><tr><td>Saldo sesudah</td><td>${CP.rp(t.saldo)}</td></tr><tr><td>Dicatat oleh</td><td>${t.oleh}</td></tr>${t.ket ? html`<tr><td>Keterangan</td><td>${t.ket}</td></tr>` : ''}</table>
          <div style="display:flex;justify-content:center;margin-top:10px"><div style="width:110px;height:110px">${raw(qrSvg)}</div></div><p style="text-align:center;font-size:10px;margin:6px 0 0">Pindai QR untuk memverifikasi keaslian kwitansi</p></div>`);
      } else if (e.target.closest('[data-kor]')) { sh.close(); koreksi(t); }
    });
  };
  CP.act.kw = function (el) { var t = findTrx(el.dataset.id); if (t) CP.openKwitansi(t); };

  function koreksi(t) {
    var sh = CP.sheet('Koreksi transaksi', html`<div class="note warn">${raw(ic('triangle-alert', 18))}<span>Transaksi asli tidak dihapus. Sistem membuat transaksi pembalik sebesar <b>${CP.rp(t.nominal)}</b> (${t.jenis === 'Setor' ? 'penarikan' : 'setoran'}) untuk ${t.nama} (${t.kelas}).</span></div>
      <form class="form" id="kf" novalidate><div class="field"><label for="kal">Alasan koreksi (wajib)</label><textarea class="inp" id="kal" maxlength="200" placeholder="Contoh: salah input nominal" autofocus></textarea><span class="err" id="kae" role="alert"></span></div><button class="btn solid-danger block" type="submit">Buat transaksi koreksi</button></form>`);
    $('#kf', sh.el).addEventListener('submit', function (e) {
      e.preventDefault();
      var a = $('#kal', sh.el).value.trim(); if (a.length < 3) { $('#kae', sh.el).textContent = 'Tulis alasan koreksi (minimal 3 huruf).'; return; }
      var btn = $('button[type=submit]', sh.el); CP.busy(btn, true);
      CP.write('koreksi', { id: t.id, alasan: a }).then(function () { sh.close(); CP.toast('Koreksi dicatat'); R.items = null; CP.bumpEpoch(); return CP.refresh(true); }).catch(function (er) { CP.busy(btn, false); $('#kae', sh.el).textContent = CP.errMsg(er); });
    });
  }

  /* ---------- Riwayat / Transaksi ---------- */
  var R = { jenis: '', q: '', kelas: '', page: 1, items: null, lagi: false, total: 0, loading: false, seq: 0, search: false };
  var staff = function () { return CP.role() !== 'orangtua'; };

  function localList() {
    var d = CP.D(), src = (d && d.transaksi) || [];
    var q = R.q.toLowerCase();
    return src.filter(function (t) { return (!R.jenis || t.jenis === R.jenis) && (!R.kelas || t.kelas === R.kelas) && (!q || (t.nama + ' ' + t.ket + ' ' + t.kw + ' ' + t.nis).toLowerCase().indexOf(q) > -1); });
  }
  function paint() {
    var box = $('#rlist'); if (!box) return;
    var items = R.items || localList();
    if (!items.length) { box.innerHTML = CP.str(html`<div class="empty"><span class="ibox">${raw(ic('receipt-text', 24))}</span><b>Belum ada transaksi</b><span class="small">${R.jenis || R.q || R.kelas ? 'Coba ubah filter pencarian.' : 'Transaksi akan muncul di sini.'}</span></div>`); $('#rmore').hidden = true; return; }
    var groups = [], idx = {};
    items.forEach(function (t) { var k = String(t.tgl).slice(0, 10); if (idx[k] === undefined) { idx[k] = groups.length; groups.push({ k: k, a: [] }); } groups[idx[k]].a.push(t); });
    box.innerHTML = CP.str(html`${groups.map(function (g) { return html`<div class="day-h" style="margin-top:6px"><span>${CP.hariLabel(g.k)}</span><span>${g.a.length} transaksi</span></div><div class="list">${g.a.map(function (t) { return CP.trxRow(t, staff()); })}</div>`; })}`);
    $('#rmore').hidden = !(R.items && R.lagi);
    var tot = $('#rtotal'); if (tot && R.items) tot.textContent = CP.num(R.total) + ' transaksi';
  }
  function load(more) {
    var mine = ++R.seq, page = more ? R.page + 1 : 1;
    var args = { jenis: R.jenis, q: R.q, kelas: R.kelas, size: 40, page: page };
    if (more) {
      R.loading = true; CP.busy($('#rmore'), true);
      CP.read('riwayat', args).then(function (d) { if (mine !== R.seq) return; R.items = (R.items || []).concat(d.items); R.page = page; R.lagi = d.lagi; R.total = d.total; R.loading = false; CP.busy($('#rmore'), false); paint(); }).catch(function (e) { R.loading = false; CP.busy($('#rmore'), false); CP.toast(CP.errMsg(e), 'err'); });
      return;
    }
    var key = 'riw|' + R.jenis + '|' + R.q + '|' + R.kelas;
    CP.swr(key, 'riwayat', args, function (d) { if (mine !== R.seq) return; R.items = d.items; R.page = 1; R.lagi = d.lagi; R.total = d.total; paint(); }).catch(function (e) { if (mine === R.seq) CP.toast(CP.errMsg(e), 'err'); });
  }
  var reload = CP.debounce(function () { load(false); }, 280);

  CP.views.riwayat = {
    live: false,
    render: function () {
      var st = staff(), kls = CP.kelasList(), b = CP.role() === 'bendahara';
      if (!st) R.kelas = '';
      return html`<div class="row between wrap"><h1 class="grow">${st ? 'Transaksi' : 'Riwayat'}</h1>${b ? html`<button type="button" class="btn sm" data-act="trxbaru">${raw(ic('plus', 18))}Catat Transaksi</button>` : ''}</div>
        <div class="row" style="gap:10px"><div class="chips grow" role="group" aria-label="Filter jenis">${[['', 'Semua'], ['Setor', 'Setor'], ['Tarik', 'Tarik']].map(function (c) { return html`<button type="button" class="chip" data-act="rjenis" data-v="${c[0]}" aria-pressed="${R.jenis === c[0]}">${c[1]}</button>`; })}</div>
          ${st ? '' : html`<button type="button" class="icon-btn" data-act="rsearch" aria-label="Cari transaksi" aria-expanded="${R.search}">${raw(ic('search', 20))}</button>`}</div>
        ${st || R.search ? html`<div class="row wrap" style="gap:10px"><div class="inp-wrap grow" style="min-width:200px">${raw(ic('search', 20))}<input class="inp" id="rq" type="search" placeholder="${st ? 'Cari nama, NIS, atau keterangan…' : 'Cari transaksi…'}" value="${R.q}" aria-label="Cari transaksi"></div>
          ${st && kls.length > 1 ? html`<select class="inp" id="rk" aria-label="Filter kelas" style="width:auto;min-width:130px"><option value="">Semua kelas</option>${kls.map(function (k) { return html`<option ${R.kelas === k ? 'selected' : ''}>${k}</option>`; })}</select>` : ''}</div>` : ''}
        <div class="note">${raw(ic('receipt-text', 20))}<span>Ketuk transaksi untuk melihat kwitansi & mencetak PDF.</span></div>
        <div id="rlist" class="grid" style="gap:10px"></div>
        <button type="button" class="btn sec block" id="rmore" data-act="rmore" hidden>Muat lebih banyak</button><p class="small muted center" id="rtotal"></p>`;
    },
    mount: function (root) {
      var q = $('#rq', root); if (q) q.addEventListener('input', function () { R.q = q.value.trim(); R.items = null; paint(); reload(); });
      var k = $('#rk', root); if (k) k.addEventListener('change', function () { R.kelas = k.value; R.items = null; paint(); load(false); });
      paint(); load(false);
    },
    update: function () { if (!R.items) paint(); else { R.items = null; paint(); load(false); } }
  };
  CP.act.rjenis = function (el) { R.jenis = el.dataset.v; R.items = null; $$('[data-act=rjenis]').forEach(function (b) { b.setAttribute('aria-pressed', b === el); }); paint(); load(false); };
  CP.act.rsearch = function () { R.search = !R.search; CP.rerender(); var q = $('#rq'); if (q) q.focus(); };
  CP.act.rmore = function () { if (!R.loading) load(true); };

  CP.act.trxbaru = function () {
    var aktif = CP.siswaAktif();
    var sh = CP.sheet('Catat transaksi manual', html`<form class="form" id="tf" novalidate>
      <div class="field"><label for="tn">Siswa</label><input class="inp" id="tn" list="tnl" placeholder="Ketik nama atau NIS…" autocomplete="off" autofocus><datalist id="tnl">${aktif.map(function (s) { return html`<option value="${s.nis} — ${s.nama} (${s.kelas})"></option>`; })}</datalist><span class="hint" id="tinfo"></span></div>
      <div class="seg" role="tablist" aria-label="Jenis"><button type="button" role="tab" aria-selected="true" data-j="Setor">${raw(ic('arrow-down', 18))}Setor</button><button type="button" role="tab" aria-selected="false" data-j="Tarik">${raw(ic('arrow-up', 18))}Tarik</button></div>
      <div class="field"><label for="tnom">Nominal</label><div class="rp-inp"><b>Rp</b><input id="tnom" inputmode="numeric" placeholder="0" autocomplete="off"></div></div>
      <div class="field"><label for="tk">Keterangan (opsional)</label><input class="inp" id="tk" maxlength="200" placeholder="Contoh: setoran susulan"></div>
      <span class="err" id="te" role="alert"></span><button class="btn block" type="submit">Simpan transaksi</button></form>`);
    var f = $('#tf', sh.el), jenis = 'Setor', nis = '';
    CP.rpInput($('#tnom', f));
    function parse() { var m = $('#tn', f).value.match(/^([A-Za-z0-9]{3,20})\s*(—|-|$)/); var s = m && aktif.filter(function (x) { return x.nis === m[1]; })[0]; nis = s ? s.nis : ''; $('#tinfo', f).textContent = s ? 'Saldo saat ini ' + CP.rp(s.saldo) : ''; return s; }
    $('#tn', f).addEventListener('input', parse);
    $$('[data-j]', f).forEach(function (b) { b.addEventListener('click', function () { jenis = b.dataset.j; $$('[data-j]', f).forEach(function (x) { x.setAttribute('aria-selected', x === b); }); }); });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var s = parse(), n = CP.rpVal($('#tnom', f)), er = $('#te', f);
      if (!s) { er.textContent = 'Pilih siswa dari daftar.'; return; }
      if (!n) { er.textContent = 'Isi nominal lebih dari 0.'; return; }
      if (jenis === 'Tarik' && n > s.saldo) { er.textContent = 'Saldo siswa tidak cukup (' + CP.rp(s.saldo) + ').'; return; }
      var btn = $('button[type=submit]', f); CP.busy(btn, true);
      CP.write('trxManual', { nis: nis, jenis: jenis, nominal: n, ket: $('#tk', f).value.trim() }).then(function (d) { sh.close(); CP.toast('Transaksi tersimpan'); R.items = null; CP.bumpEpoch(); CP.refresh(true); }).catch(function (er2) { CP.busy(btn, false); er.textContent = CP.errMsg(er2); });
    });
  };

  /* ---------- Peringkat ---------- */
  var P = { scope: 'kelas', kelas: '', periode: 'pekan' };
  var PER = [['pekan', 'Pekan Ini'], ['bulan', 'Bulan Ini'], ['semester', 'Semester Ini'], ['semua', 'Sepanjang Waktu']];
  function trenIc(t) { return t === 'naik' ? html`<span class="pos" title="Naik" aria-label="Naik">${raw(ic('trending-up', 20))}</span>` : t === 'turun' ? html`<span class="neg" title="Turun" aria-label="Turun">${raw(ic('trending-down', 20))}</span>` : t === 'baru' ? html`<span class="pill amber">Baru</span>` : html`<span class="muted" title="Tetap" aria-label="Tetap">${raw(ic('minus', 20))}</span>`; }
  function podium(items) {
    var top = items.slice(0, 3); if (!top.length) return '';
    var by = [top[1], top[0], top[2]], cls = ['p2', 'p1', 'p3'], nm = [2, 1, 3];
    return html`<div class="card"><div class="card-h"><h2 style="display:flex;align-items:center;gap:8px">${raw(ic('trophy', 20))}Juara Menabung</h2><span class="pill ok">Top 3</span></div>
      <div class="podium">${by.map(function (x, i) { return x ? html`<div class="pod ${cls[i]}">${nm[i] === 1 ? html`<span class="crown">${raw(ic('crown', 22))}</span>` : ''}<span class="av">${CP.initials(x.nama)}</span><span class="rk-badge">${raw(ic('medal', 12))}#${x.rank}</span><span class="nm clip">${x.nama}${x.kamu ? html`<span class="kamu">Kamu</span>` : ''}</span><div class="step">${x.rank}</div></div>` : html`<div></div>`; })}</div></div>`;
  }
  function paintPeringkat(d) {
    var box = $('#pbox'); if (!box) return;
    if (!d.items.length) { box.innerHTML = CP.str(html`<div class="empty card"><span class="ibox">${raw(ic('trophy', 24))}</span><b>Belum ada setoran pada periode ini</b><span class="small">Peringkat muncul setelah ada yang menabung.</span></div>`); return; }
    var rest = d.items.slice(3), sayaDiluar = rest.filter(function (x) { return x.kamu; })[0];
    box.innerHTML = CP.str(html`${podium(d.items)}
      ${rest.length ? html`<div class="sec-h"><h2>Peringkat Lainnya</h2><span class="small muted">${d.jumlah} penabung</span></div><div class="list">${rest.map(function (x) { return html`<div class="item" style="min-height:56px;${x.kamu ? 'outline:2px solid var(--primary)' : ''}"><span class="rk">#${x.rank}</span><span class="av sq">${CP.initials(x.nama)}</span><span class="grow clip sb">${x.nama}${x.kamu ? html`<span class="kamu">Kamu</span>` : ''}${d.scope === 'sekolah' ? html`<span class="small muted" style="display:block;font-weight:400">Kelas ${x.kelas}</span>` : ''}</span>${trenIc(x.tren)}</div>`; })}</div>` : ''}
      <p class="small muted center">Peringkat berdasarkan frekuensi dan konsistensi menabung. Nominal tidak ditampilkan demi privasi.</p>`);
  }
  CP.views.peringkat = {
    narrow: true,
    render: function () {
      var role = CP.role(), kls = CP.kelasList();
      if (role === 'orangtua') P.kelas = kls[0] || '';
      else if (P.kelas && kls.indexOf(P.kelas) < 0) P.kelas = '';
      if (!P.kelas && role !== 'orangtua') P.kelas = kls[0] || '';
      if (role === 'bendahara' || role === 'kepsek') { /* bebas */ }
      var own = role === 'orangtua' || role === 'walikelas';
      return html`<div class="seg" role="tablist" aria-label="Cakupan peringkat"><button type="button" role="tab" aria-selected="${P.scope === 'kelas'}" data-act="pscope" data-v="kelas">${raw(ic('users-round', 18))}${own ? 'Kelas Saya' : 'Per Kelas'}</button><button type="button" role="tab" aria-selected="${P.scope === 'sekolah'}" data-act="pscope" data-v="sekolah">${raw(ic('school', 18))}Seluruh Sekolah</button></div>
        <div class="row between wrap" style="gap:10px">${P.scope === 'kelas' && role !== 'orangtua' && kls.length > 1 ? html`<select class="inp" id="pk" aria-label="Pilih kelas" style="width:auto;min-width:130px;background-color:#fff;box-shadow:var(--sh)">${kls.map(function (k) { return html`<option ${P.kelas === k ? 'selected' : ''}>${k}</option>`; })}</select>` : html`<span class="pill ok" style="min-height:32px">${P.scope === 'kelas' ? 'Kelas ' + P.kelas : 'Semua kelas'}</span>`}
          <label class="sr" for="pp">Periode</label><select class="inp" id="pp" style="width:auto;min-width:150px;background-color:#fff;box-shadow:var(--sh)">${PER.map(function (p) { return html`<option value="${p[0]}" ${P.periode === p[0] ? 'selected' : ''}>${p[1]}</option>`; })}</select></div>
        <div id="pbox" class="grid"><div class="sk" style="height:240px"></div><div class="sk" style="height:56px"></div><div class="sk" style="height:56px"></div></div>`;
    },
    mount: function (root) {
      var pk = $('#pk', root), pp = $('#pp', root);
      if (pk) pk.addEventListener('change', function () { P.kelas = pk.value; loadP(); });
      pp.addEventListener('change', function () { P.periode = pp.value; loadP(); });
      loadP();
    },
    update: function () { loadP(); }
  };
  var pseq = 0;
  function loadP() {
    var mine = ++pseq, role = CP.role();
    var args = function (scope) { return { scope: scope, kelas: scope === 'kelas' ? P.kelas : '', periode: P.periode }; };
    var key = function (scope) { return 'prk|' + scope + '|' + (scope === 'kelas' ? P.kelas : '') + '|' + P.periode; };
    CP.swr(key(P.scope), 'peringkat', args(P.scope), function (d) { if (mine === pseq) paintPeringkat(d); }).catch(function (e) { var b = $('#pbox'); if (b && mine === pseq) b.innerHTML = CP.str(html`<div class="note err">${raw(ic('triangle-alert', 18))}<span>${CP.errMsg(e)}</span></div>`); });
    var other = P.scope === 'kelas' ? 'sekolah' : 'kelas';
    if (!(other === 'kelas' && !P.kelas)) CP.swr(key(other), 'peringkat', args(other), function () { }).catch(function () { });
  }
  CP.act.pscope = function (el) { P.scope = el.dataset.v; CP.rerender(); };
})();
