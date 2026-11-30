/* Tampilan admin: Siswa (+impor Excel/CSV, PIN), Pencocokan Kas, Laporan, Kenaikan Kelas, Log Audit, Pengaturan & Pengguna. */
(function () {
  'use strict';
  var CP = window.CP, html = CP.html, raw = CP.raw, $ = CP.$, $$ = CP.$$, ic = window.ic;
  var isB = function () { return CP.role() === 'bendahara'; };
  function errBox(e) { return html`<div class="note err">${raw(ic('triangle-alert', 18))}<span>${CP.errMsg(e)}</span></div>`; }

  /* ---------- cetak daftar PIN ---------- */
  function pinSlips(list) {
    var sk = CP.boot.sekolah, url = location.href.split('#')[0];
    return html`<h1>${sk.nama_sekolah} — Akses Celengan Pintar</h1><p>Daftar PIN orang tua. Simpan kertas ini dengan aman; PIN dapat diganti setelah masuk.</p><table><thead><tr><th>Kelas</th><th>Nama siswa</th><th>NIS (username)</th><th>PIN</th></tr></thead><tbody>${list.map(function (x) { return html`<tr><td>${x.kelas}</td><td>${x.nama}</td><td>${x.nis}</td><td style="font-family:monospace;font-size:14px"><b>${x.pin}</b></td></tr>`; })}</tbody></table><p style="margin-top:10px">Alamat aplikasi: ${url}</p>`;
  }
  function pinResult(list, title) {
    var sh = CP.sheet(title || 'PIN baru dibuat', html`<div class="note warn">${raw(ic('info', 18))}<span>PIN hanya tampil <b>sekali</b> ini. Cetak atau simpan sekarang, lalu bagikan ke orang tua.</span></div>
      <div class="tbl-wrap" style="max-height:38vh;overflow:auto"><table class="tbl" style="min-width:380px"><thead><tr><th>Kelas</th><th>Siswa</th><th>NIS</th><th>PIN</th></tr></thead><tbody>${list.map(function (x) { return html`<tr><td>${x.kelas}</td><td>${x.nama}</td><td>${x.nis}</td><td class="tnum"><b>${x.pin}</b></td></tr>`; })}</tbody></table></div>
      <div class="actions"><button type="button" class="btn sec" data-csv>${raw(ic('download', 18))}Unduh CSV</button><button type="button" class="btn" data-pr>${raw(ic('printer', 18))}Cetak / PDF</button></div>`);
    sh.el.addEventListener('click', function (e) {
      if (e.target.closest('[data-pr]')) CP.print(pinSlips(list));
      else if (e.target.closest('[data-csv]')) CP.download('daftar-pin.csv', CP.csv([['Kelas', 'Nama', 'NIS', 'PIN']].concat(list.map(function (x) { return [x.kelas, x.nama, x.nis, x.pin]; }))), 'text/csv;charset=utf-8');
    });
  }

  /* ---------- Siswa ---------- */
  var SQ = { q: '', kelas: '', status: 'Aktif', limit: 60 };
  function siswaFiltered() {
    var q = SQ.q.toLowerCase();
    return CP.D().siswa.filter(function (s) { return (!SQ.status || s.status === SQ.status) && (!SQ.kelas || s.kelas === SQ.kelas) && (!q || (s.nama + ' ' + s.nis + ' ' + s.ortu).toLowerCase().indexOf(q) > -1); })
      .sort(function (a, b) { return a.kelas < b.kelas ? -1 : a.kelas > b.kelas ? 1 : a.nama.localeCompare(b.nama, 'id'); });
  }
  function siswaList() {
    var all = siswaFiltered(), list = all.slice(0, SQ.limit);
    if (!all.length) return html`<div class="empty card"><span class="ibox">${raw(ic('graduation-cap', 24))}</span><b>Siswa tidak ditemukan</b><span class="small">${isB() ? 'Tambahkan siswa atau impor dari Excel.' : 'Coba ubah pencarian.'}</span></div>`;
    return html`<div class="list">${list.map(function (s) { return html`<button type="button" class="item" data-act="sdet" data-nis="${s.nis}"><span class="av">${CP.initials(s.panggilan || s.nama)}</span><span class="grow"><b class="clip" style="display:block">${s.nama}</b><span class="small muted clip" style="display:block">${s.nis} • Kelas ${s.kelas}${s.ortu ? ' • ' + s.ortu : ''}</span></span><span style="text-align:right"><b class="tnum" style="display:block">${CP.rp(s.saldo)}</b>${s.status !== 'Aktif' ? CP.statusPill(s.status) : html`<span class="small ${s.pin ? 'muted' : 'neg'}">${s.pin ? 'PIN aktif' : 'Belum ada PIN'}</span>`}</span></button>`; })}</div>${all.length > list.length ? html`<button type="button" class="btn sec block" data-act="smore" style="margin-top:12px">Tampilkan lebih banyak (${all.length - list.length} lagi)</button>` : ''}<p class="small muted center" style="margin-top:8px">${all.length} siswa</p>`;
  }
  CP.views.siswa = {
    render: function () {
      var kls = []; var seen = {}; CP.D().siswa.forEach(function (s) { if (!seen[s.kelas]) { seen[s.kelas] = 1; kls.push(s.kelas); } }); kls.sort();
      return html`<div class="row between wrap" style="gap:10px"><h1 class="grow">Siswa</h1>${isB() ? html`<div class="row wrap" style="gap:8px"><button type="button" class="btn sm sec" data-act="simpor">${raw(ic('upload', 18))}Impor</button><button type="button" class="btn sm sec" data-act="spin">${raw(ic('key-round', 18))}PIN Massal</button><button type="button" class="btn sm sec" data-act="sdaftarpin">${raw(ic('eye', 18))}Lihat PIN</button><button type="button" class="btn sm" data-act="sbaru">${raw(ic('plus', 18))}Siswa</button></div>` : ''}</div>
        <div class="row wrap" style="gap:10px"><div class="inp-wrap grow" style="min-width:200px">${raw(ic('search', 20))}<input class="inp" id="sq" type="search" placeholder="Cari nama, NIS, atau orang tua…" value="${SQ.q}" aria-label="Cari siswa"></div>
          <select class="inp" id="sk" style="width:auto;min-width:120px" aria-label="Filter kelas"><option value="">Semua kelas</option>${kls.map(function (k) { return html`<option ${SQ.kelas === k ? 'selected' : ''}>${k}</option>`; })}</select></div>
        <div class="chips" role="group" aria-label="Filter status">${[['Aktif', 'Aktif'], ['', 'Semua'], ['Lulus', 'Lulus'], ['Pindah', 'Pindah']].map(function (c) { return html`<button type="button" class="chip" data-act="sst" data-v="${c[0]}" aria-pressed="${SQ.status === c[0]}">${c[1]}</button>`; })}</div>
        <div id="slist2">${siswaList()}</div>`;
    },
    mount: function (root) {
      var q = $('#sq', root); q.addEventListener('input', CP.debounce(function () { SQ.q = q.value.trim(); SQ.limit = 60; $('#slist2').innerHTML = CP.str(siswaList()); }, 140));
      $('#sk', root).addEventListener('change', function (e) { SQ.kelas = e.target.value; SQ.limit = 60; $('#slist2').innerHTML = CP.str(siswaList()); });
    }
  };
  CP.act.sst = function (el) { SQ.status = el.dataset.v; SQ.limit = 60; CP.rerender(); };
  CP.act.smore = function () { SQ.limit += 120; $('#slist2').innerHTML = CP.str(siswaList()); };
  CP.act.sdet = function (el) {
    var s = CP.D().siswa.filter(function (x) { return x.nis === el.dataset.nis; })[0]; if (!s) return;
    var sh = CP.sheet(s.nama, html`<dl class="kv"><dt>NIS</dt><dd>${s.nis}</dd><dt>Kelas</dt><dd>${s.kelas}</dd><dt>Panggilan</dt><dd>${s.panggilan || '—'}</dd><dt>Orang tua</dt><dd>${s.ortu || '—'}</dd><dt>Saldo</dt><dd class="tnum">${CP.rp(s.saldo)}</dd><dt>Status</dt><dd>${s.status}</dd><dt>PIN orang tua</dt><dd id="spinbox">${pinBaris(s)}</dd></dl>
      ${isB() ? html`<div class="actions"><button type="button" class="btn sec" data-e>${raw(ic('pencil', 18))}Ubah data</button><button type="button" class="btn sec" data-p>${raw(ic('key-round', 18))}${s.pin ? 'Reset PIN' : 'Buat PIN'}</button></div>
      <div class="field"><label for="sstat">Ubah status siswa</label><div class="row" style="gap:8px"><select class="inp" id="sstat">${['Aktif', 'Lulus', 'Pindah'].map(function (x) { return html`<option ${s.status === x ? 'selected' : ''}>${x}</option>`; })}</select><button type="button" class="btn sec" data-s style="flex:none">Simpan</button></div><span class="hint">Status Pindah memerlukan saldo Rp 0.</span><span class="err" id="serr" role="alert"></span></div>
      <div class="field" style="border-top:1px solid var(--line);padding-top:12px"><button type="button" class="btn danger block" data-h>${raw(ic('trash-2', 18))}Hapus siswa</button><span class="hint">Saldo harus Rp 0. Siswa yang sudah punya riwayat diarsipkan (riwayat keuangan tetap utuh); yang belum dihapus permanen.</span></div>` : ''}`, { noFocus: true });
    sh.el.addEventListener('click', function (e) {
      if (e.target.closest('[data-lihatpin]')) { lihatPin(s, sh, e.target.closest('[data-lihatpin]')); return; }
      if (e.target.closest('[data-h]')) { sh.close(); hapusSiswa(s); return; }
      if (e.target.closest('[data-e]')) { sh.close(); formSiswa(s); }
      else if (e.target.closest('[data-p]')) {
        CP.confirm({ title: (s.pin ? 'Reset PIN' : 'Buat PIN') + ' ' + s.nama + '?', body: s.pin ? 'PIN lama tidak berlaku lagi dan sesi orang tua akan berakhir.' : 'PIN baru akan dibuat acak.', yes: 'Lanjut' }).then(function (y) {
          if (!y) return; sh.close();
          CP.write('siswaResetPin', { nis: s.nis }).then(function (d) { CP.bumpEpoch(); CP.refresh(true); pinResult([d], 'PIN ' + s.nama); }).catch(function (er) { CP.toast(CP.errMsg(er), 'err'); });
        });
      } else if (e.target.closest('[data-s]')) {
        var st = $('#sstat', sh.el).value, btn = e.target.closest('[data-s]'); if (st === s.status) return;
        CP.busy(btn, true);
        CP.write('siswaStatus', { nis: s.nis, status: st }).then(function () { sh.close(); CP.toast('Status diperbarui'); CP.bumpEpoch(); return CP.refresh(true); }).catch(function (er) { CP.busy(btn, false); $('#serr', sh.el).textContent = CP.errMsg(er); });
      }
    });
  };
  CP.act.sbaru = function () { formSiswa(null); };

  /* ---------- PIN terlihat (khusus bendahara; tiap pembukaan dicatat di Log Audit) ---------- */
  function pinBaris(s) {
    if (!isB()) return s.pin ? 'Sudah dibuat' : 'Belum dibuat';
    if (s.pinLihat === 'ada') return html`<button type="button" class="btn sm sec" data-lihatpin style="min-height:36px">${raw(ic('eye', 16))}Lihat PIN</button>`;
    if (s.pinLihat === 'diganti') return html`<span class="muted small">Sudah diganti orang tua — tidak dapat dilihat. Reset bila lupa.</span>`;
    if (s.pinLihat === 'belum') return html`<span class="muted small">Dibuat sebelum fitur ini. Reset PIN sekali agar bisa dilihat.</span>`;
    return 'Belum dibuat';
  }
  function lihatPin(s, sh, btn) {
    CP.busy(btn, true);
    CP.call('pinLihat', { nis: s.nis }).then(function (d) {
      var box = $('#spinbox', sh.el); if (!box) return;
      if (!d.pin) { box.innerHTML = CP.str(html`<span class="muted small">PIN tidak tersedia. Reset PIN bila perlu.</span>`); return; }
      var t;
      function tutup() { clearTimeout(t); var b = $('#spinbox', sh.el); if (b) b.innerHTML = CP.str(pinBaris(s)); }
      box.innerHTML = CP.str(html`<span class="row" style="gap:8px;justify-content:flex-end;flex-wrap:wrap"><b class="tnum" style="font-family:ui-monospace,Menlo,monospace;font-size:22px;letter-spacing:.12em">${d.pin}</b><button type="button" class="btn sm sec" data-cp style="min-height:36px" aria-label="Salin PIN">${raw(ic('copy', 16))}Salin</button><button type="button" class="btn sm sec" data-hide style="min-height:36px" aria-label="Sembunyikan PIN">${raw(ic('eye-off', 16))}</button></span><span class="small muted" style="display:block;text-align:right">Tersembunyi otomatis dalam 30 dtk</span>`);
      t = setTimeout(tutup, 30000);
      $('[data-hide]', box).addEventListener('click', function (e) { e.stopPropagation(); tutup(); });
      $('[data-cp]', box).addEventListener('click', function (e) {
        e.stopPropagation();
        var done = function () { CP.toast('PIN disalin'); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(d.pin).then(done, function () { CP.toast('Tidak bisa menyalin. Catat manual.', 'err'); }); else CP.toast('Tidak bisa menyalin. Catat manual.', 'err');
      });
    }).catch(function (er) { CP.busy(btn, false); CP.toast(CP.errMsg(er), 'err'); });
  }
  CP.act.sdaftarpin = function () {
    var kls = CP.kelasList(), sh = CP.sheet('Lihat PIN orang tua', html`<div class="note warn">${raw(ic('lock', 18))}<span>Daftar ini berisi PIN. Jangan dibagikan sembarangan. Setiap pembukaan dicatat di Log Audit. PIN yang sudah diganti orang tua tidak bisa dilihat.</span></div>
      <div class="field"><label for="pdk">Kelas</label><select class="inp" id="pdk">${kls.map(function (k) { return html`<option>${k}</option>`; })}<option value="">Semua kelas</option></select></div>
      <div id="pdbox"><button type="button" class="btn block" data-go>${raw(ic('eye', 18))}Tampilkan PIN</button></div>`);
    $('[data-go]', sh.el).addEventListener('click', function (e) {
      var btn = e.currentTarget, k = $('#pdk', sh.el).value; CP.busy(btn, true);
      CP.call('pinDaftar', { kelas: k }).then(function (d) {
        var ada = d.daftar.filter(function (x) { return x.pin; });
        $('#pdbox', sh.el).innerHTML = CP.str(html`<div class="tbl-wrap" style="max-height:40vh;overflow:auto"><table class="tbl" style="min-width:420px"><thead><tr><th>Kelas</th><th>Siswa</th><th>NIS</th><th>PIN</th></tr></thead><tbody>${d.daftar.map(function (x) { return html`<tr><td>${x.kelas}</td><td>${x.nama}</td><td>${x.nis}</td><td class="tnum">${x.pin ? html`<b style="letter-spacing:.1em">${x.pin}</b>` : html`<span class="small muted">${x.status === 'diganti' ? 'diganti ortu' : x.status === 'kosong' ? 'belum dibuat' : 'perlu reset'}</span>`}</td></tr>`; })}</tbody></table></div>
          <p class="small muted">${ada.length} dari ${d.daftar.length} siswa PIN-nya dapat dilihat.</p>
          <div class="actions"><button type="button" class="btn sec" data-csv ${ada.length ? '' : 'disabled'}>${raw(ic('download', 18))}Unduh CSV</button><button type="button" class="btn" data-pr ${ada.length ? '' : 'disabled'}>${raw(ic('printer', 18))}Cetak / PDF</button></div>`);
        $('#pdbox [data-pr]', sh.el).addEventListener('click', function () { CP.print(pinSlips(ada)); });
        $('#pdbox [data-csv]', sh.el).addEventListener('click', function () { CP.download('daftar-pin.csv', CP.csv([['Kelas', 'Nama', 'NIS', 'PIN']].concat(ada.map(function (x) { return [x.kelas, x.nama, x.nis, x.pin]; }))), 'text/csv;charset=utf-8'); });
      }).catch(function (er) { CP.busy(btn, false); CP.toast(CP.errMsg(er), 'err'); });
    });
  };

  /* ---------- Hapus siswa ---------- */
  function hapusSiswa(s) {
    var reqId = CP.reqId();
    var sh = CP.sheet('Hapus siswa?', html`<div class="mint-box"><dl class="kv"><dt>Siswa</dt><dd>${s.nama}</dd><dt>NIS / Kelas</dt><dd>${s.nis} • ${s.kelas}</dd><dt>Saldo</dt><dd class="tnum ${s.saldo ? 'neg' : ''}">${CP.rp(s.saldo)}</dd></dl></div>
      ${s.saldo ? html`<div class="note err">${raw(ic('triangle-alert', 18))}<span>Saldo masih ${CP.rp(s.saldo)}. Selesaikan dulu lewat penarikan (menu Transaksi) sebelum menghapus.</span></div>` : html`<div class="note warn">${raw(ic('triangle-alert', 18))}<span>Orang tua tidak bisa masuk lagi. Siswa yang sudah punya riwayat transaksi <b>diarsipkan</b> (laporan lama tetap benar); siswa tanpa riwayat <b>dihapus permanen</b>. Pengajuan yang menunggu otomatis ditolak.</span></div>`}
      <form class="form" id="hf" novalidate><div class="field"><label for="hk">Ketik <b>HAPUS</b> untuk konfirmasi</label><input class="inp" id="hk" autocomplete="off" autocapitalize="characters" placeholder="HAPUS"></div><span class="err" id="he" role="alert"></span>
      <div class="actions"><button type="button" class="btn sec" data-close>Batal</button><button type="submit" class="btn solid-danger" ${s.saldo ? 'disabled' : ''}>${raw(ic('trash-2', 18))}Hapus siswa</button></div></form>`);
    $('#hf', sh.el).addEventListener('submit', function (e) {
      e.preventDefault(); var er = $('#he', sh.el);
      if ($('#hk', sh.el).value.trim().toUpperCase() !== 'HAPUS') { er.textContent = 'Ketik persis: HAPUS'; return; }
      var btn = $('button[type=submit]', sh.el); CP.busy(btn, true); er.textContent = '';
      CP.write('siswaHapus', { nis: s.nis, reqId: reqId }).then(function (d) {
        sh.close(); CP.toast(d.mode === 'arsip' ? s.nama + ' diarsipkan' + (d.pengajuanDitolak ? ' • ' + d.pengajuanDitolak + ' pengajuan ditolak' : '') : s.nama + ' dihapus permanen');
        CP.bumpEpoch(); CP.clearCache(); return CP.refresh(true).then(function () { CP.rerender(); });
      }).catch(function (e2) { CP.busy(btn, false); er.textContent = CP.errMsg(e2); });
    });
  }
  function formSiswa(s) {
    var edit = !!s;
    var sh = CP.sheet(edit ? 'Ubah data siswa' : 'Tambah siswa', html`<form class="form" id="sf" novalidate>
      <div class="field"><label for="f1">NIS</label><input class="inp" id="f1" maxlength="20" value="${edit ? s.nis : ''}" ${edit ? 'disabled' : 'autofocus'} autocomplete="off"><span class="hint">3–20 huruf/angka. NIS menjadi username orang tua.</span></div>
      <div class="field"><label for="f2">Nama lengkap</label><input class="inp" id="f2" maxlength="80" value="${edit ? s.nama : ''}" ${edit ? 'autofocus' : ''} autocomplete="off"></div>
      <div class="grid g2"><div class="field"><label for="f3">Nama panggilan</label><input class="inp" id="f3" maxlength="30" value="${edit ? s.panggilan : ''}" autocomplete="off"></div><div class="field"><label for="f4">Kelas</label><input class="inp" id="f4" maxlength="3" placeholder="3A" value="${edit ? s.kelas : ''}" autocomplete="off" style="text-transform:uppercase"></div></div>
      <div class="field"><label for="f5">Nama orang tua/wali</label><input class="inp" id="f5" maxlength="80" value="${edit ? s.ortu : ''}" autocomplete="off"></div>
      ${edit ? '' : html`<label class="row" style="gap:10px;min-height:44px"><input type="checkbox" id="f6" checked style="width:20px;height:20px;accent-color:var(--primary)"><span>Buat PIN orang tua otomatis</span></label>`}
      <span class="err" id="fe" role="alert"></span><button class="btn block" type="submit">${edit ? 'Simpan perubahan' : 'Tambah siswa'}</button></form>`);
    var f = $('#sf', sh.el);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var er = $('#fe', f), d = { baru: !edit, nis: edit ? s.nis : $('#f1', f).value.trim(), nama: $('#f2', f).value.trim(), panggilan: $('#f3', f).value.trim(), kelas: $('#f4', f).value.trim().toUpperCase(), ortu: $('#f5', f).value.trim() };
      if (!/^[A-Za-z0-9]{3,20}$/.test(d.nis)) { er.textContent = 'NIS harus 3–20 huruf atau angka.'; return; }
      if (d.nama.length < 2) { er.textContent = 'Isi nama siswa.'; return; }
      if (!/^[1-6][A-Z]{0,2}$/.test(d.kelas)) { er.textContent = 'Kelas diawali angka 1–6, contoh 3A.'; return; }
      if (!edit) d.buatPin = $('#f6', f).checked;
      var btn = $('button[type=submit]', f); CP.busy(btn, true);
      CP.write('siswaSimpan', d).then(function (r) { sh.close(); CP.toast(edit ? 'Data siswa diperbarui' : 'Siswa ditambahkan'); CP.bumpEpoch(); CP.refresh(true); if (r.pin) pinResult([{ nis: r.siswa.nis, nama: r.siswa.nama, kelas: r.siswa.kelas, pin: r.pin }], 'PIN ' + r.siswa.nama); }).catch(function (e2) { CP.busy(btn, false); er.textContent = CP.errMsg(e2); });
    });
  }

  /* PIN massal */
  CP.act.spin = function () {
    var kls = CP.kelasList(), sh = CP.sheet('Buat PIN massal', html`<p class="muted small">Membuat PIN acak untuk siswa aktif yang <b>belum punya PIN</b>. PIN yang sudah ada tidak diubah.</p><div class="field"><label for="pmk">Kelas</label><select class="inp" id="pmk"><option value="*">Semua kelas</option>${kls.map(function (k) { return html`<option>${k}</option>`; })}</select></div><span class="err" id="pme" role="alert"></span><button type="button" class="btn block" data-go>Buat PIN</button>`);
    $('[data-go]', sh.el).addEventListener('click', function (e) {
      var v = $('#pmk', sh.el).value, list = v === '*' ? kls : [v], btn = e.currentTarget, all = [];
      CP.busy(btn, true);
      list.reduce(function (p, k) { return p.then(function () { return CP.write('pinMassal', { kelas: k }).then(function (d) { all = all.concat(d.daftar); }); }); }, Promise.resolve()).then(function () {
        CP.bumpEpoch(); CP.refresh(true); sh.close();
        if (!all.length) CP.toast('Semua siswa di kelas ini sudah punya PIN'); else pinResult(all, 'PIN baru dibuat (' + all.length + ' siswa)');
      }).catch(function (er) { CP.busy(btn, false); $('#pme', sh.el).textContent = CP.errMsg(er) + (all.length ? ' (' + all.length + ' PIN sudah dibuat sebelum berhenti — jalankan lagi untuk melanjutkan)' : ''); if (all.length) CP.refresh(true); });
    });
  };

  /* Impor Excel/CSV */
  var SYN = { nis: ['nis', 'nomor induk', 'nomor induk siswa', 'no induk'], nama: ['nama', 'nama siswa', 'siswa'], kelas: ['kelas', 'rombel'], ortu: ['ortu', 'orang tua', 'nama orang tua', 'orangtua', 'wali', 'nama wali', 'nama ortu'], panggilan: ['panggilan', 'nama panggilan'] };
  function pemetaan(rows) {
    if (!rows.length) return [];
    var h = rows[0].map(function (x) { return String(x == null ? '' : x).trim().toLowerCase(); }), idx = {};
    Object.keys(SYN).forEach(function (k) { for (var i = 0; i < h.length; i++) if (SYN[k].indexOf(h[i]) > -1) { idx[k] = i; break; } });
    if (idx.nis === undefined || idx.nama === undefined || idx.kelas === undefined) throw new Error('Kolom wajib tidak ditemukan. Baris pertama harus berisi judul kolom: NIS, Nama, Kelas (opsional: Nama Orang Tua, Panggilan).');
    var out = [];
    for (var r = 1; r < rows.length; r++) {
      var row = rows[r], g = function (k) { return idx[k] === undefined ? '' : String(row[idx[k]] == null ? '' : row[idx[k]]).trim(); };
      if (!g('nis') && !g('nama') && !g('kelas')) continue;
      out.push({ nis: g('nis'), nama: g('nama'), kelas: g('kelas').toUpperCase(), ortu: g('ortu'), panggilan: g('panggilan') });
    }
    return out;
  }
  function parseTeks(t) {
    t = String(t || '').replace(/^﻿/, '');
    var first = t.split(/\r?\n/)[0] || '', sep = first.indexOf('\t') > -1 ? '\t' : (first.split(';').length > first.split(',').length ? ';' : ',');
    var rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === sep) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += c;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
  }
  CP.act.simpor = function () {
    var data = null;
    var sh = CP.sheet('Impor siswa dari Excel / CSV', html`<div class="note">${raw(ic('info', 18))}<span>Siapkan kolom: <b>NIS, Nama, Kelas</b> (opsional: <b>Nama Orang Tua, Panggilan</b>). Impor aman diulang: NIS yang sama hanya diperbarui, tidak dobel. Maksimal 400 baris per impor.</span></div>
      <button type="button" class="btn sec block" data-tpl>${raw(ic('download', 18))}Unduh contoh berkas (CSV)</button>
      <div class="field"><label for="ifile">Pilih berkas .xlsx / .xls / .csv</label><input class="inp" id="ifile" type="file" accept=".xlsx,.xls,.csv,text/csv" style="padding:10px 14px;min-height:56px"></div>
      <div class="field"><label for="itxt">…atau tempel data dari Excel (termasuk baris judul)</label><textarea class="inp" id="itxt" placeholder="NIS&#9;Nama&#9;Kelas&#9;Nama Orang Tua"></textarea></div>
      <button type="button" class="btn block" data-scan>Periksa data</button><div id="ires"></div>`, { noFocus: true });
    var res = $('#ires', sh.el);
    sh.el.addEventListener('click', function (e) {
      if (e.target.closest('[data-tpl]')) CP.download('contoh-impor-siswa.csv', CP.csv([['NIS', 'Nama', 'Kelas', 'Nama Orang Tua', 'Panggilan'], ['20240101', 'Alya Putri Rahma', '3A', 'Ibu Sari', 'Alya'], ['20240102', 'Bima Sakti', '3A', 'Bapak Hendra', 'Bima']]), 'text/csv;charset=utf-8');
      if (e.target.closest('[data-scan]')) scan(e.target.closest('[data-scan]'));
      if (e.target.closest('[data-run]')) run(e.target.closest('[data-run]'));
    });
    function baca() {
      var f = $('#ifile', sh.el).files[0], tx = $('#itxt', sh.el).value;
      if (f) {
        if (f.size > 4e6) return Promise.reject(new Error('Berkas terlalu besar (maks 4 MB).'));
        if (/\.csv$|\.txt$/i.test(f.name)) return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(parseTeks(r.result)); }; r.onerror = function () { no(new Error('Gagal membaca berkas.')); }; r.readAsText(f); });
        return CP.lib('xlsx').then(function () { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { try { var wb = window.XLSX.read(new Uint8Array(r.result), { type: 'array' }); var ws = wb.Sheets[wb.SheetNames[0]]; ok(window.XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' })); } catch (er) { no(new Error('Berkas Excel tidak dapat dibaca.')); } }; r.onerror = function () { no(new Error('Gagal membaca berkas.')); }; r.readAsArrayBuffer(f); }); });
      }
      if (tx.trim()) return Promise.resolve(parseTeks(tx));
      return Promise.reject(new Error('Pilih berkas atau tempel data terlebih dahulu.'));
    }
    function scan(btn) {
      CP.busy(btn, true); res.innerHTML = '';
      baca().then(function (rows) { data = pemetaan(rows); if (!data.length) throw new Error('Tidak ada baris data.'); if (data.length > 400) throw new Error('Maksimal 400 baris per impor (terbaca ' + data.length + ').'); return CP.call('siswaImpor', { rows: data, dryRun: true }); }).then(function (d) {
        CP.busy(btn, false);
        res.innerHTML = CP.str(html`<div class="grid g2" style="margin-top:6px"><div class="mint-box"><div class="small muted">Siswa baru</div><b style="font-size:22px">${d.tambah}</b></div><div class="mint-box"><div class="small muted">Diperbarui</div><b style="font-size:22px">${d.ubah}</b></div><div class="mint-box"><div class="small muted">Tidak berubah</div><b style="font-size:22px">${d.lewati}</b></div><div class="mint-box" style="${d.jumlahGalat ? 'background:var(--danger-bg)' : ''}"><div class="small muted">Bermasalah</div><b style="font-size:22px">${d.jumlahGalat}</b></div></div>
          ${d.jumlahGalat ? html`<div class="note err">${raw(ic('triangle-alert', 18))}<div><b>Baris bermasalah (tidak diimpor):</b><ul style="margin:6px 0 0;padding-left:18px">${d.galat.slice(0, 8).map(function (g) { return html`<li>Baris ${g.baris}${g.nis ? ' (' + g.nis + ')' : ''}: ${g.pesan}</li>`; })}</ul>${d.jumlahGalat > 8 ? html`<span class="small">…dan ${d.jumlahGalat - 8} lainnya</span>` : ''}</div></div>` : ''}
          ${d.tambah + d.ubah ? html`<label class="row" style="gap:10px;min-height:44px"><input type="checkbox" id="ipin" checked style="width:20px;height:20px;accent-color:var(--primary)"><span>Buat PIN otomatis untuk siswa baru</span></label><button type="button" class="btn block" data-run>Impor ${d.tambah + d.ubah} siswa sekarang</button>` : html`<p class="muted center small">Tidak ada perubahan yang perlu diimpor.</p>`}`);
      }).catch(function (er) { CP.busy(btn, false); res.innerHTML = CP.str(errBox(er)); });
    }
    function run(btn) {
      CP.busy(btn, true);
      CP.write('siswaImpor', { rows: data, dryRun: false, buatPin: !!$('#ipin', sh.el).checked }).then(function (d) {
        sh.close(); CP.toast('Impor selesai: ' + d.tambah + ' baru, ' + d.ubah + ' diperbarui'); CP.bumpEpoch(); CP.refresh(true);
        if (d.pin && d.pin.length) pinResult(d.pin, 'PIN siswa baru (' + d.pin.length + ')');
        if (d.pinTertunda) CP.toast(d.pinTertunda + ' siswa belum dibuatkan PIN — gunakan PIN Massal', 'err');
      }).catch(function (er) { CP.busy(btn, false); res.insertAdjacentHTML('beforeend', CP.str(errBox(er))); });
    }
  };

  /* ---------- Pencocokan Kas ---------- */
  var KR = '';
  CP.views.kas = {
    narrow: true,
    update: function () { var r = $('#kriw'); if (r) r.innerHTML = CP.str(kasRiwayat(CP.D().kas.riwayat)); var h = $('#kasaldo'); if (h) h.textContent = CP.rp(CP.D().kas.seharusnya); var a = $('#kasis'); if (a) a.textContent = CP.rp(CP.D().kas.saldoSistem); var w = $('#kawali'); if (w) w.textContent = '− ' + CP.rp(CP.D().kas.diWali); },
    render: function () {
      var d = CP.D(), k = d.kas, b = isB();
      return html`<div class="hero"><div class="lbl">${raw(ic('scale', 18))}Uang yang seharusnya ada di bendahara</div><div class="big" id="kasaldo">${CP.rp(k.seharusnya)}</div><div class="sub">Saldo seluruh siswa dikurangi setoran yang masih di tangan wali kelas. Bandingkan dengan uang fisik.</div></div>
        <div class="card"><dl class="kv"><dt>Saldo seluruh siswa</dt><dd class="tnum" id="kasis">${CP.rp(k.saldoSistem)}</dd><dt>Masih di tangan wali kelas</dt><dd class="tnum" id="kawali">− ${CP.rp(k.diWali)}</dd><dt>Seharusnya di bendahara</dt><dd class="tnum"><b>${CP.rp(k.seharusnya)}</b></dd></dl>${k.diWali ? html`<a class="link small" href="#/serah" style="display:inline-block;margin-top:8px">Lihat serah terima wali kelas →</a>` : ''}</div>
        ${b ? html`<form class="card pad-lg form" id="kf" novalidate><h2>Cek uang fisik</h2><div class="field"><label for="kfis">Uang fisik yang dihitung (di tangan bendahara)</label><div class="rp-inp"><b>Rp</b><input id="kfis" inputmode="numeric" placeholder="0" autocomplete="off"></div></div><div class="field"><label for="kcat">Catatan (opsional)</label><input class="inp" id="kcat" maxlength="200" placeholder="Contoh: dihitung bersama wali kelas"></div><span class="err" id="ke" role="alert"></span><div id="kres">${raw(KR)}</div><button class="btn block" type="submit">Bandingkan & catat</button></form>` : ''}
        <div class="sec-h"><h2>Riwayat Pencocokan</h2><span class="small muted">${k.riwayat.length} terakhir</span></div><div id="kriw">${kasRiwayat(k.riwayat)}</div>
        ${b ? html`<div class="card"><h2>Periksa saldo siswa</h2><p class="small muted" style="margin:4px 0 12px">Mencocokkan saldo tiap siswa dengan buku besar transaksi untuk memastikan tidak ada selisih.</p><div id="vres"></div><button type="button" class="btn sec block" data-act="kvalid">${raw(ic('shield-check', 18))}Periksa sekarang</button></div>` : ''}`;
    },
    mount: function (root) {
      var f = $('#kf', root); if (!f) return;
      CP.rpInput($('#kfis', f));
      f.addEventListener('submit', function (e) {
        e.preventDefault(); var er = $('#ke', f), fis = CP.rpVal($('#kfis', f));
        if (!$('#kfis', f).value) { er.textContent = 'Isi jumlah uang fisik (boleh 0).'; return; }
        var btn = $('button[type=submit]', f); CP.busy(btn, true); er.textContent = '';
        CP.write('kasCek', { uangFisik: fis, catatan: $('#kcat', f).value.trim() }).then(function (d) {
          CP.busy(btn, false); var b = d.baris, tone = d.status === 'Sesuai' ? 'ok' : 'err';
          KR = CP.str(html`<div class="note ${d.status === 'Sesuai' ? '' : 'warn'}">${raw(ic(d.status === 'Sesuai' ? 'circle-check' : 'triangle-alert', 20))}<div><b>${d.status === 'Sesuai' ? 'Kas sesuai' : d.status === 'Kurang' ? 'Uang fisik kurang ' + CP.rp(-b.selisih) : 'Uang fisik lebih ' + CP.rp(b.selisih)}</b><div class="small">Seharusnya ${CP.rp(b.sistem)} • Fisik ${CP.rp(b.fisik)}${d.diWali ? ' • di wali kelas ' + CP.rp(d.diWali) : ''}</div></div></div>`); $('#kres', f).innerHTML = KR;
          CP.bumpEpoch(); CP.refresh(true).then(function () { var r = $('#kriw'); if (r) r.innerHTML = CP.str(kasRiwayat(CP.D().kas.riwayat)); });
        }).catch(function (e2) { CP.busy(btn, false); er.textContent = CP.errMsg(e2); });
      });
    }
  };
  function kasRiwayat(r) {
    if (!r.length) return html`<div class="empty card"><b>Belum ada pencocokan kas</b></div>`;
    return html`<div class="list">${r.map(function (x) { var s = x.selisih; return html`<div class="item" style="align-items:flex-start"><span class="ibox ${s === 0 ? 'in' : 'warn'}">${raw(ic(s === 0 ? 'circle-check' : 'triangle-alert', 22))}</span><span class="grow"><b style="display:block">${CP.waktu(x.tgl)}</b><span class="small muted" style="display:block">Seharusnya ${CP.rp(x.sistem)} • Fisik ${CP.rp(x.fisik)}</span>${x.catatan ? html`<span class="small" style="display:block">${x.catatan}</span>` : ''}</span><span style="text-align:right">${CP.statusPill(s === 0 ? 'Sesuai' : s < 0 ? 'Kurang' : 'Lebih')}${s !== 0 ? html`<b class="tnum small" style="display:block;margin-top:4px">${s > 0 ? '+' : '−'}${CP.rp(Math.abs(s))}</b>` : ''}</span></div>`; })}</div>`;
  }
  CP.act.kvalid = function (el) {
    CP.busy(el, true);
    CP.read('validasiSaldo', {}).then(function (d) {
      CP.busy(el, false);
      var box = $('#vres');
      if (!d.selisih.length) { box.innerHTML = CP.str(html`<div class="note" style="margin-bottom:12px">${raw(ic('circle-check', 20))}<span>Semua saldo cocok dengan buku besar (${CP.num(d.jumlahSiswa)} siswa, ${CP.num(d.jumlahTransaksi)} transaksi). Total ${CP.rp(d.kasSiswa)}.</span></div>`); return; }
      box.innerHTML = CP.str(html`<div class="note err" style="margin-bottom:12px">${raw(ic('triangle-alert', 20))}<div><b>${d.selisih.length} siswa berselisih</b><ul style="margin:6px 0 0;padding-left:18px">${d.selisih.slice(0, 6).map(function (x) { return html`<li>${x.nama} (${x.kelas}): sheet ${CP.rp(x.saldoSheet)} • buku besar ${CP.rp(x.saldoBukuBesar)}</li>`; })}</ul></div></div><button type="button" class="btn danger block" data-act="kfix" style="margin-bottom:12px">Perbaiki dari buku besar</button>`);
    }).catch(function (e) { CP.busy(el, false); CP.toast(CP.errMsg(e), 'err'); });
  };
  CP.act.kfix = function (el) {
    CP.confirm({ title: 'Perbaiki saldo?', body: 'Saldo siswa yang berselisih akan disamakan dengan buku besar transaksi.', yes: 'Perbaiki' }).then(function (y) {
      if (!y) return; CP.busy(el, true);
      CP.write('validasiSaldo', { perbaiki: true }).then(function (d) { CP.toast(d.diperbaiki + ' saldo diperbaiki'); CP.bumpEpoch(); CP.refresh(true); $('#vres').innerHTML = ''; }).catch(function (e) { CP.busy(el, false); CP.toast(CP.errMsg(e), 'err'); });
    });
  };

  /* ---------- Laporan ---------- */
  var L = { dari: '', sampai: '', kelas: '', jenis: '', items: [], page: 1, lagi: false, data: null, seq: 0 };
  function lInit() { if (!L.dari) { L.dari = CP.monthStart(CP.today()); L.sampai = CP.today(); } }
  function lArgs(page, size) { return { dari: L.dari, sampai: L.sampai, kelas: L.kelas, jenis: L.jenis, page: page || 1, size: size || 50 }; }
  function lKelasOpsi() { return CP.role() === 'walikelas' ? CP.boot.wali.kelas : CP.kelasList(); }
  CP.views.laporan = {
    render: function () {
      lInit(); var today = CP.today(), smt = CP.boot.sekolah.tanggal_awal_semester, kls = lKelasOpsi();
      var rng = [['hari', 'Hari ini', today, today], ['pekan', 'Pekan ini', CP.weekStart(today), today], ['bulan', 'Bulan ini', CP.monthStart(today), today], ['smt', 'Semester ini', smt <= today ? smt : CP.monthStart(today), today]];
      return html`<div class="row between wrap" style="gap:10px"><h1 class="grow">Laporan</h1><div class="row wrap" style="gap:8px"><button type="button" class="btn sm sec" data-act="lxls" id="bxls">${raw(ic('download', 18))}Excel</button><button type="button" class="btn sm" data-act="lprint" id="bprn">${raw(ic('printer', 18))}Cetak / PDF</button></div></div>
        <div class="card form"><div class="chips" role="group" aria-label="Rentang cepat">${rng.map(function (r) { return html`<button type="button" class="chip q" data-act="lrng" data-a="${r[2]}" data-b="${r[3]}" aria-pressed="${L.dari === r[2] && L.sampai === r[3]}">${r[1]}</button>`; })}</div>
          <div class="grid g2"><div class="field"><label for="ld">Dari tanggal</label><input class="inp" type="date" id="ld" value="${L.dari}" max="${today}"></div><div class="field"><label for="ls">Sampai tanggal</label><input class="inp" type="date" id="ls" value="${L.sampai}" max="${today}"></div></div>
          <div class="grid g2">${kls.length > 1 || CP.role() !== 'walikelas' ? html`<div class="field"><label for="lk">Kelas</label><select class="inp" id="lk"><option value="">${CP.role() === 'walikelas' ? 'Semua kelas saya' : 'Semua kelas'}</option>${kls.map(function (k) { return html`<option ${L.kelas === k ? 'selected' : ''}>${k}</option>`; })}</select></div>` : ''}<div class="field"><label for="lj">Jenis</label><select class="inp" id="lj"><option value="">Semua</option><option value="Setor" ${L.jenis === 'Setor' ? 'selected' : ''}>Setoran</option><option value="Tarik" ${L.jenis === 'Tarik' ? 'selected' : ''}>Penarikan</option></select></div></div></div>
        <div id="lbody" class="grid"><div class="sk" style="height:110px"></div><div class="sk" style="height:200px"></div></div>`;
    },
    mount: function (root) {
      var ch = CP.debounce(function () { L.dari = $('#ld').value || L.dari; L.sampai = $('#ls').value || L.sampai; var k = $('#lk'); L.kelas = k ? k.value : ''; L.jenis = $('#lj').value; $$('[data-act=lrng]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.a === L.dari && b.dataset.b === L.sampai); }); lLoad(); }, 250);
      ['ld', 'ls', 'lk', 'lj'].forEach(function (id) { var e = $('#' + id, root); if (e) e.addEventListener('change', ch); });
      lLoad();
    },
    update: function () { }
  };
  CP.act.lrng = function (el) { L.dari = el.dataset.a; L.sampai = el.dataset.b; $('#ld').value = L.dari; $('#ls').value = L.sampai; $$('[data-act=lrng]').forEach(function (b) { b.setAttribute('aria-pressed', b === el); }); lLoad(); };
  function lLoad() {
    var mine = ++L.seq; if (L.dari > L.sampai) { $('#lbody').innerHTML = CP.str(html`<div class="note err">${raw(ic('triangle-alert', 18))}<span>Tanggal awal tidak boleh setelah tanggal akhir.</span></div>`); return; }
    CP.swr('lap|' + JSON.stringify(lArgs()), 'laporan', lArgs(), function (d) { if (mine !== L.seq) return; L.data = d; L.items = d.items; L.page = 1; L.lagi = d.lagi; lPaint(); }).catch(function (e) { if (mine === L.seq) $('#lbody').innerHTML = CP.str(errBox(e)); });
  }
  function lPaint() {
    var d = L.data, r = d.ringkasan, b = $('#lbody'); if (!b) return;
    b.innerHTML = CP.str(html`<div class="grid g2" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))"><div class="card stat"><span class="small muted">Uang masuk</span><b class="v pos" style="font-size:22px">${CP.rp(r.masuk)}</b><span class="small muted">${CP.num(r.jmlSetor)} setoran</span></div><div class="card stat"><span class="small muted">Uang keluar</span><b class="v neg" style="font-size:22px">${CP.rp(r.keluar)}</b><span class="small muted">${CP.num(r.jmlTarik)} penarikan</span></div><div class="card stat"><span class="small muted">Selisih</span><b class="v" style="font-size:22px">${CP.rp(r.selisih)}</b><span class="small muted">masuk − keluar</span></div><div class="card stat"><span class="small muted">Transaksi</span><b class="v" style="font-size:22px">${CP.num(d.total)}</b><span class="small muted">${CP.tgl(L.dari)} – ${CP.tgl(L.sampai)}</span></div></div>
      ${d.rekapKelas.length ? html`<div class="card"><h2 style="margin-bottom:10px">Rekap per Kelas</h2><div class="tbl-wrap"><table class="tbl" style="min-width:420px"><thead><tr><th>Kelas</th><th class="r">Masuk</th><th class="r">Keluar</th><th class="r">Selisih</th><th class="r">Transaksi</th></tr></thead><tbody>${d.rekapKelas.map(function (k) { return html`<tr><td><b>${k.kelas}</b></td><td class="r">${CP.rp(k.masuk)}</td><td class="r">${CP.rp(k.keluar)}</td><td class="r">${CP.rp(k.selisih)}</td><td class="r">${CP.num(k.jml)}</td></tr>`; })}</tbody></table></div></div>` : ''}
      <div class="card"><h2 style="margin-bottom:10px">Daftar Transaksi</h2>${L.items.length ? html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Tanggal</th><th>Kwitansi</th><th>Siswa</th><th>Kelas</th><th>Jenis</th><th class="r">Nominal</th><th class="r">Saldo</th></tr></thead><tbody>${L.items.map(function (t) { return html`<tr><td style="white-space:nowrap">${CP.tgl(t.tgl)}<span class="small muted" style="display:block">${CP.jam(t.tgl)}</span></td><td class="small tnum">${t.kw}</td><td>${t.nama}</td><td>${t.kelas}</td><td>${t.jenis === 'Setor' ? html`<span class="pill ok">Setor</span>` : html`<span class="pill no">Tarik</span>`}</td><td class="r ${t.jenis === 'Setor' ? 'pos' : 'neg'}"><b>${t.jenis === 'Setor' ? '+' : '−'}${CP.rp(t.nominal)}</b></td><td class="r">${CP.rp(t.saldo)}</td></tr>`; })}</tbody></table></div>${L.lagi ? html`<button type="button" class="btn sec block" data-act="lmore" style="margin-top:12px">Muat lebih banyak (${CP.num(d.total - L.items.length)} lagi)</button>` : ''}` : html`<div class="empty"><span class="ibox">${raw(ic('receipt-text', 24))}</span><b>Tidak ada transaksi pada rentang ini</b></div>`}</div>`);
  }
  CP.act.lmore = function (el) {
    CP.busy(el, true);
    CP.read('laporan', lArgs(L.page + 1)).then(function (d) { L.page++; L.items = L.items.concat(d.items); L.lagi = d.lagi; lPaint(); }).catch(function (e) { CP.busy(el, false); CP.toast(CP.errMsg(e), 'err'); });
  };
  CP.act.lxls = function (el) {
    CP.busy(el, true);
    CP.call('laporanEkspor', { dari: L.dari, sampai: L.sampai, kelas: L.kelas, jenis: L.jenis }, { timeout: 90000 }).then(function (d) {
      CP.busy(el, false);
      if (d.base64) { CP.download(d.nama, CP.b64blob(d.base64, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')); CP.toast('Excel diunduh (' + CP.num(d.baris) + ' baris)'); }
      else { CP.sheet('Laporan Excel siap', html`<p>Berkas terlalu besar untuk diunduh langsung. Buka dari Google Drive:</p><a class="btn block" href="${d.url}" target="_blank" rel="noopener">Buka di Google Drive</a>`); }
    }).catch(function (e) { CP.busy(el, false); CP.toast(CP.errMsg(e), 'err'); });
  };
  CP.act.lprint = function (el) {
    CP.busy(el, true);
    var items = L.items.slice(), p = L.page, lagi = L.lagi;
    function more() {
      if (!lagi || items.length >= 2000) return Promise.resolve();
      p++; return CP.read('laporan', lArgs(p, 500)).then(function (d) { items = items.concat(d.items); lagi = d.lagi; return more(); });
    }
    /* halaman pertama berukuran 50 → ambil ulang dengan ukuran 500 agar tidak ada yang terlewat */
    CP.read('laporan', lArgs(1, 500)).then(function (d) { items = d.items; lagi = d.lagi; p = 1; return more(); }).then(function () {
      CP.busy(el, false); var d = L.data, r = d.ringkasan, sk = CP.boot.sekolah;
      CP.print(html`<h1>${sk.nama_sekolah}</h1><p><b>Laporan Tabungan Siswa</b> • TA ${sk.tahun_ajaran}<br>Periode ${CP.tglL(L.dari)} s.d. ${CP.tglL(L.sampai)}${L.kelas ? ' • Kelas ' + L.kelas : ''}${L.jenis ? ' • ' + (L.jenis === 'Setor' ? 'Setoran' : 'Penarikan') : ''}<br>Dicetak ${CP.tglL(CP.today())} oleh ${CP.boot.me.nama}</p>
        <table><tr><th>Uang masuk</th><th>Uang keluar</th><th>Selisih</th><th>Jumlah transaksi</th></tr><tr><td>${CP.rp(r.masuk)}</td><td>${CP.rp(r.keluar)}</td><td>${CP.rp(r.selisih)}</td><td>${CP.num(d.total)}</td></tr></table>
        <h3 style="margin:12px 0 0">Rekap per kelas</h3><table><tr><th>Kelas</th><th class="r">Masuk</th><th class="r">Keluar</th><th class="r">Selisih</th></tr>${d.rekapKelas.map(function (k) { return html`<tr><td>${k.kelas}</td><td class="r">${CP.rp(k.masuk)}</td><td class="r">${CP.rp(k.keluar)}</td><td class="r">${CP.rp(k.selisih)}</td></tr>`; })}</table>
        <h3 style="margin:12px 0 0">Daftar transaksi${items.length < d.total ? ' (' + CP.num(items.length) + ' dari ' + CP.num(d.total) + ' terbaru)' : ''}</h3><table><tr><th>Tanggal</th><th>Kwitansi</th><th>Siswa</th><th>Kelas</th><th>Jenis</th><th class="r">Nominal</th></tr>${items.map(function (t) { return html`<tr><td>${CP.tgl(t.tgl)} ${CP.jam(t.tgl)}</td><td>${t.kw}</td><td>${t.nama}</td><td>${t.kelas}</td><td>${t.jenis}</td><td class="r">${CP.rp(t.nominal)}</td></tr>`; })}</table>`);
    }).catch(function (e) { CP.busy(el, false); CP.toast(CP.errMsg(e), 'err'); });
  };

  /* ---------- Kenaikan Kelas ---------- */
  var KN = { data: null, err: '' };
  CP.views.kenaikan = {
    narrow: true,
    render: function () { return html`<h1>Kenaikan Kelas</h1><div id="kbody"><div class="sk" style="height:180px"></div></div>`; },
    mount: function () { kLoad(); },
    update: function () { }
  };
  function kLoad() {
    CP.call('kenaikanKelas', {}).then(function (d) { KN.data = d; kPaint(); }).catch(function (e) { $('#kbody').innerHTML = CP.str(errBox(e)); });
  }
  function kPaint() {
    var d = KN.data, r = d.rencana, box = $('#kbody'); if (!box) return;
    var baru = d.terakhir && CP.addDays(d.terakhir, 60) > CP.today(), tertahan = d.serahBelumSelesai || 0;
    box.innerHTML = CP.str(html`<div class="note warn">${raw(ic('triangle-alert', 20))}<span>Lakukan <b>sekali setahun</b>, setelah tahun ajaran berakhir. Riwayat transaksi dan saldo tetap utuh; hanya kelas dan tahun ajaran yang berubah. ${d.terakhir ? 'Terakhir dijalankan: ' + CP.tgl(d.terakhir) + '.' : ''}</span></div>
      <div class="card"><h2 style="margin-bottom:10px">Rencana perpindahan</h2>${r.perKelas.length ? html`<div class="tbl-wrap"><table class="tbl" style="min-width:300px"><thead><tr><th>Dari kelas</th><th>Menjadi</th><th class="r">Siswa</th></tr></thead><tbody>${r.perKelas.map(function (x) { return html`<tr><td><b>${x.dari}</b></td><td>${x.ke === 'Lulus' ? html`<span class="pill proc">Lulus</span>` : x.ke}</td><td class="r">${x.jumlah}</td></tr>`; })}</tbody></table></div>` : html`<div class="empty"><b>Tidak ada siswa aktif</b></div>`}
        <dl class="kv" style="margin-top:12px"><dt>Siswa lulus (kelas 6)</dt><dd>${r.lulus}</dd>${r.lulusDenganSaldo ? html`<dt>Lulus masih bersaldo</dt><dd class="neg">${r.lulusDenganSaldo} siswa • ${CP.rp(r.saldoLulus)}</dd>` : ''}${r.tidakDiproses ? html`<dt>Kelas tak dikenali</dt><dd>${r.tidakDiproses}</dd>` : ''}</dl>
        ${r.lulusDenganSaldo ? html`<div class="note err" style="margin-top:12px">${raw(ic('info', 18))}<span>Ada siswa lulus yang masih punya saldo. Selesaikan penarikan saldo mereka agar kas tidak tertahan.</span></div>` : ''}
        ${r.kelasPenuh && r.kelasPenuh.length ? html`<div class="note err" style="margin-top:12px">${raw(ic('triangle-alert', 18))}<span>Kelas tujuan melebihi batas siswa: ${r.kelasPenuh.join(', ')}. Ubah batas di Pengaturan atau pindahkan siswa dulu.</span></div>` : ''}</div>
      ${tertahan ? html`<div class="note err">${raw(ic('hand-coins', 18))}<span>Masih ada setoran wali kelas <b>${CP.rp(tertahan)}</b> yang belum diserahkan/dikonfirmasi. Selesaikan di menu <a class="link" href="#/serah">Serah Terima</a> dulu agar uang tidak tertukar kelas.</span></div>` : ''}
      <form class="card form" id="kform" novalidate><h2>Jalankan kenaikan kelas</h2><div class="field"><label for="kkonf">Ketik <b>NAIK KELAS</b> untuk konfirmasi</label><input class="inp" id="kkonf" autocomplete="off" autocapitalize="characters" placeholder="NAIK KELAS"></div>
        ${baru ? html`<label class="row" style="gap:10px;min-height:44px"><input type="checkbox" id="kpaksa" style="width:20px;height:20px;accent-color:var(--primary)"><span>Saya yakin mengulang (baru dijalankan ${CP.tgl(d.terakhir)})</span></label>` : ''}
        <span class="err" id="ke" role="alert"></span><button type="submit" class="btn solid-danger block" ${tertahan ? 'disabled' : ''}>${raw(ic('trending-up', 18))}Naikkan kelas sekarang</button></form>`);
    $('#kform').addEventListener('submit', function (e) {
      e.preventDefault(); var er = $('#ke');
      if ($('#kkonf').value.trim() !== 'NAIK KELAS') { er.textContent = 'Ketik persis: NAIK KELAS'; return; }
      var btn = $('button[type=submit]', e.target); CP.busy(btn, true);
      CP.write('kenaikanKelas', { dryRun: false, konfirmasi: 'NAIK KELAS', paksa: !!($('#kpaksa') && $('#kpaksa').checked) }).then(function (d) {
        CP.bumpEpoch(); CP.clearCache(); CP.refresh(true);
        $('#kbody').innerHTML = CP.str(html`<div class="card empty"><span class="ibox in" style="width:64px;height:64px">${raw(ic('circle-check', 32))}</span><b style="font-size:18px">Kenaikan kelas selesai</b><span>Tahun ajaran sekarang <b>${d.taBaru}</b>.</span><span class="small">${d.ingat}</span><a class="btn" href="#/pengaturan">Buka Pengaturan</a></div>`);
      }).catch(function (e2) { CP.busy(btn, false); er.textContent = CP.errMsg(e2); });
    });
  }

  /* ---------- Log Audit ---------- */
  var LG = { items: [], page: 1, lagi: false, q: '' };
  var AKSI = { KOREKSI_TRX: 'Koreksi transaksi', SETORAN_KELAS: 'Setoran kelas', TRX_MANUAL: 'Transaksi manual', AJUKAN_TARIK: 'Pengajuan penarikan', SETUJUI_TARIK: 'Persetujuan penarikan', TOLAK_TARIK: 'Penolakan penarikan', TAMBAH_SISWA: 'Tambah siswa', UBAH_SISWA: 'Ubah siswa', IMPOR_SISWA: 'Impor siswa', PENCOCOKAN_KAS: 'Pencocokan kas', NAIK_KELAS: 'Kenaikan kelas', CADANGAN_MANUAL: 'Cadangan manual', EDIT_TRX: 'Ubah nominal transaksi', HAPUS_SISWA: 'Hapus siswa', LIHAT_PIN: 'Lihat PIN siswa', LIHAT_DAFTAR_PIN: 'Lihat daftar PIN', SERAH_AJUKAN: 'Serahkan setoran wali', SERAH_BATAL: 'Batalkan penyerahan', SERAH_TERIMA: 'Konfirmasi serah terima', SERAH_KEMBALIKAN: 'Kembalikan penyerahan' };
  function logRows() {
    var q = LG.q.toLowerCase(), l = LG.items.filter(function (x) { return !q || (x.aksi + ' ' + x.oleh + ' ' + x.sesudah + ' ' + (AKSI[x.aksi] || '')).toLowerCase().indexOf(q) > -1; });
    if (!l.length) return html`<div class="empty card"><b>Tidak ada catatan</b></div>`;
    return html`<div class="list">${l.map(function (x) { return html`<div class="item" style="align-items:flex-start"><span class="ibox sm">${raw(ic('history', 18))}</span><span class="grow" style="min-width:0"><b style="display:block">${AKSI[x.aksi] || x.aksi}</b><span class="small muted" style="display:block">${CP.tgl(x.waktu)} ${CP.jam(x.waktu)} • ${x.oleh}</span>${x.sesudah ? html`<span class="small" style="display:block;overflow-wrap:anywhere;margin-top:2px">${String(x.sesudah).slice(0, 160)}</span>` : ''}</span></div>`; })}</div>`;
  }
  CP.views.log = {
    narrow: true,
    render: function () { return html`<h1>Log Audit</h1><div class="inp-wrap">${raw(ic('search', 20))}<input class="inp" id="gq" type="search" placeholder="Cari aksi atau pengguna…" aria-label="Cari log" value="${LG.q}"></div><div id="glist"><div class="sk" style="height:200px"></div></div><button type="button" class="btn sec block" id="gmore" data-act="gmore" hidden>Muat catatan lebih lama</button>`; },
    mount: function (root) {
      var q = $('#gq', root); q.addEventListener('input', CP.debounce(function () { LG.q = q.value.trim(); $('#glist').innerHTML = CP.str(logRows()); }, 140));
      CP.read('logPerubahan', { size: 40, page: 1 }).then(function (d) { LG.items = d.items; LG.page = 1; LG.lagi = d.lagi; $('#glist').innerHTML = CP.str(logRows()); $('#gmore').hidden = !d.lagi; }).catch(function (e) { $('#glist').innerHTML = CP.str(errBox(e)); });
    },
    update: function () { }
  };
  CP.act.gmore = function (el) {
    CP.busy(el, true);
    CP.read('logPerubahan', { size: 40, page: LG.page + 1 }).then(function (d) { LG.page++; LG.items = LG.items.concat(d.items); LG.lagi = d.lagi; CP.busy(el, false); $('#glist').innerHTML = CP.str(logRows()); el.hidden = !d.lagi; }).catch(function (e) { CP.busy(el, false); CP.toast(CP.errMsg(e), 'err'); });
  };

  /* ---------- Pengaturan, Pengguna, Sistem ---------- */
  var PG = { tab: 'umum' };
  var TIPE_INPUT = { angka: 'numeric', tanggal: 'text' };
  CP.views.pengaturan = {
    narrow: true,
    render: function () {
      return html`<h1>Pengaturan</h1><div class="seg" role="tablist" aria-label="Bagian pengaturan">${[['umum', 'Umum'], ['pengguna', 'Pengguna'], ['sistem', 'Sistem']].map(function (t) { return html`<button type="button" role="tab" aria-selected="${PG.tab === t[0]}" data-act="ptab2" data-v="${t[0]}">${t[1]}</button>`; })}</div>${PG.tab === 'umum' ? umum() : PG.tab === 'pengguna' ? pengguna() : sistem()}`;
    },
    mount: function (root) {
      var f = $('#setf', root); if (!f) return;
      f.addEventListener('submit', function (e) {
        e.preventDefault(); var peng = CP.D().pengaturan, nilai = {}, er = $('#sete', f);
        $$('[data-key]', f).forEach(function (i) { var k = i.dataset.key; if (String(i.value).trim() !== String(peng[k].nilai == null ? '' : peng[k].nilai)) nilai[k] = i.value.trim(); });
        if (!Object.keys(nilai).length) { CP.toast('Tidak ada perubahan'); return; }
        var btn = $('button[type=submit]', f); CP.busy(btn, true); er.textContent = '';
        CP.write('pengaturanSimpan', { nilai: nilai }).then(function () { CP.busy(btn, false); CP.toast('Pengaturan disimpan'); CP.bumpEpoch(); CP.clearCache(); return CP.refresh(true); }).catch(function (e2) { CP.busy(btn, false); er.textContent = CP.errMsg(e2); });
      });
    },
    update: function () { if (!$('.scrim') && !(document.activeElement && document.activeElement.closest('#setf'))) CP.rerender(); }
  };
  CP.act.ptab2 = function (el) { PG.tab = el.dataset.v; CP.rerender(); };
  function umum() {
    var p = CP.D().pengaturan, keys = Object.keys(p).filter(function (k) { return p[k].edit; });
    return html`<form class="card pad-lg form" id="setf" novalidate>${keys.map(function (k) {
      var v = p[k]; return html`<div class="field"><label for="s_${k}">${v.ket}</label><input class="inp" id="s_${k}" data-key="${k}" value="${v.nilai == null ? '' : v.nilai}" ${TIPE_INPUT[v.tipe] ? 'inputmode="' + TIPE_INPUT[v.tipe] + '"' : ''} autocomplete="off" ${v.tipe === 'tanggal' ? 'placeholder="yyyy-mm-dd"' : ''}></div>`;
    })}<span class="err" id="sete" role="alert"></span><button class="btn block" type="submit">Simpan pengaturan</button></form>
      <div class="note">${raw(ic('info', 18))}<span>Setelah kenaikan kelas, perbarui <b>tanggal awal semester</b> agar rekap semester akurat.</span></div>`;
  }
  function pengguna() {
    var u = CP.D().pengguna;
    return html`<div class="row between"><h2>Akun Petugas</h2><button type="button" class="btn sm" data-act="ubaru">${raw(ic('plus', 18))}Tambah</button></div><div class="list">${u.map(function (x) { return html`<button type="button" class="item" data-act="uedit" data-u="${x.username}"><span class="av">${CP.initials(x.nama)}</span><span class="grow"><b class="clip" style="display:block">${x.nama}</b><span class="small muted clip" style="display:block">${x.username} • ${x.peran}${x.kelas ? ' • Kelas ' + x.kelas : ''}</span></span>${CP.statusPill(x.status)}</button>`; })}</div><p class="small muted">Orang tua masuk memakai NIS dan PIN dari menu Siswa.</p>`;
  }
  function sistem() {
    return html`<div class="card pad-lg form"><h2>Cadangan data</h2><p class="small muted">Salinan seluruh database tersimpan di Google Drive (folder Celengan Pintar/Backup). Cadangan otomatis berjalan setiap hari; 30 terakhir disimpan.</p><button type="button" class="btn sec block" data-act="cadang">${raw(ic('copy', 18))}Cadangkan sekarang</button><div id="cres"></div></div>
      <div class="card pad-lg"><h2>Informasi</h2><dl class="kv" style="margin-top:10px"><dt>Versi aplikasi</dt><dd>${CP.boot.v}</dd><dt>Respons server terakhir</dt><dd>${CP.lastMs ? CP.lastMs + ' ms' : '—'}</dd><dt>Data diperbarui</dt><dd>${CP.waktu(CP.boot.dibuat)}</dd></dl></div>`;
  }
  CP.act.cadang = function (el) {
    CP.busy(el, true);
    CP.write('backupSekarang', {}).then(function (d) { CP.busy(el, false); $('#cres').innerHTML = CP.str(html`<div class="note" style="margin-top:12px">${raw(ic('circle-check', 18))}<span>Cadangan dibuat: <b>${d.nama}</b>. ${d.url ? html`<a href="${d.url}" target="_blank" rel="noopener">Buka di Drive</a>` : ''}</span></div>`); }).catch(function (e) { CP.busy(el, false); CP.toast(CP.errMsg(e), 'err'); });
  };
  CP.act.ubaru = function () { formPengguna(null); };
  CP.act.uedit = function (el) { var u = CP.D().pengguna.filter(function (x) { return x.username === el.dataset.u; })[0]; if (u) formPengguna(u); };
  function formPengguna(u) {
    var edit = !!u;
    var sh = CP.sheet(edit ? 'Ubah akun petugas' : 'Tambah akun petugas', html`<form class="form" id="uf" novalidate>
      <div class="field"><label for="u1">Username</label><input class="inp" id="u1" maxlength="20" value="${edit ? u.username : ''}" ${edit ? 'disabled' : 'autofocus'} autocapitalize="none" autocomplete="off"><span class="hint">Huruf kecil/angka, 3–20 karakter. Contoh: wali.3a</span></div>
      <div class="field"><label for="u2">Nama lengkap</label><input class="inp" id="u2" maxlength="80" value="${edit ? u.nama : ''}" autocomplete="off"></div>
      <div class="field"><label for="u3">Peran</label><select class="inp" id="u3">${['Wali Kelas', 'Bendahara', 'Kepala Sekolah'].map(function (p) { return html`<option ${edit && u.peran === p ? 'selected' : ''}>${p}</option>`; })}</select></div>
      <div class="field" id="ukw"><label for="u4">Kelas yang diampu</label><input class="inp" id="u4" maxlength="20" placeholder="3A atau 3A,3B" value="${edit ? u.kelas : ''}" autocomplete="off" style="text-transform:uppercase"></div>
      ${edit ? html`<div class="field"><label for="u5">Status</label><select class="inp" id="u5"><option ${u.status === 'Aktif' ? 'selected' : ''}>Aktif</option><option ${u.status === 'Nonaktif' ? 'selected' : ''}>Nonaktif</option></select></div>` : html`<p class="small muted">PIN awal dibuat otomatis dan ditampilkan sekali.</p>`}
      <span class="err" id="ue" role="alert"></span><button class="btn block" type="submit">${edit ? 'Simpan perubahan' : 'Buat akun'}</button>${edit ? html`<button type="button" class="btn sec block" data-rp>${raw(ic('key-round', 18))}Reset PIN</button>` : ''}</form>`);
    var f = $('#uf', sh.el), tog = function () { $('#ukw', f).hidden = $('#u3', f).value !== 'Wali Kelas'; }; $('#u3', f).addEventListener('change', tog); tog();
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var er = $('#ue', f);
      var d = { baru: !edit, username: edit ? u.username : $('#u1', f).value.trim().toLowerCase(), nama: $('#u2', f).value.trim(), peran: $('#u3', f).value, kelas: $('#u3', f).value === 'Wali Kelas' ? $('#u4', f).value.trim().toUpperCase() : '', status: edit ? $('#u5', f).value : 'Aktif' };
      var btn = $('button[type=submit]', f); CP.busy(btn, true);
      CP.write('penggunaSimpan', d).then(function (r) {
        sh.close(); CP.toast(edit ? 'Akun diperbarui' : 'Akun dibuat'); CP.bumpEpoch(); CP.refresh(true);
        if (r.pin) CP.sheet('PIN akun ' + d.username, html`<div class="note warn">${raw(ic('info', 18))}<span>PIN hanya tampil sekali. Berikan kepada ${d.nama} dan sarankan menggantinya setelah masuk.</span></div><div class="kw-amt tnum" style="letter-spacing:.2em">${r.pin}</div><p class="small muted center">Username: <b>${d.username}</b></p>`);
      }).catch(function (e2) { CP.busy(btn, false); er.textContent = CP.errMsg(e2); });
    });
    var rp = $('[data-rp]', f); if (rp) rp.addEventListener('click', function () {
      CP.confirm({ title: 'Reset PIN ' + u.username + '?', body: 'PIN lama tidak berlaku dan sesi akun ini berakhir.', yes: 'Reset PIN' }).then(function (y) {
        if (!y) return; sh.close();
        CP.write('penggunaResetPin', { username: u.username }).then(function (r) { CP.bumpEpoch(); CP.refresh(true); CP.sheet('PIN baru ' + u.username, html`<div class="note warn">${raw(ic('info', 18))}<span>PIN hanya tampil sekali.</span></div><div class="kw-amt tnum" style="letter-spacing:.2em">${r.pin}</div>`); }).catch(function (e) { CP.toast(CP.errMsg(e), 'err'); });
      });
    });
  }
})();
