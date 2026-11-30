/* Serah Terima Setoran: wali kelas menyerahkan uang kelasnya ke bendahara, bendahara menghitung lalu MENGONFIRMASI di sistem.
   Wali: uang di tangan + tombol Serahkan/Batalkan. Bendahara: antrean konfirmasi (terima / terima dengan selisih / kembalikan).
   Kepala sekolah: pantau saja. Semua aksi menunggu jawaban server (tanpa tampilan "pura-pura berhasil"). */
(function () {
  'use strict';
  var CP = window.CP, html = CP.html, raw = CP.raw, $ = CP.$, $$ = CP.$$, ic = window.ic;
  var isB = function () { return CP.role() === 'bendahara'; };
  var isW = function () { return CP.role() === 'walikelas'; };

  function S() { var d = CP.D(); return (d && d.serah) || { tangan: [], daftar: [] }; }
  CP.serahCount = function () { var d = CP.D(); return d && d.serah ? d.serah.daftar.filter(function (b) { return b.status === 'Menunggu Konfirmasi'; }).length : 0; };
  function menunggu() { return S().daftar.filter(function (b) { return b.status === 'Menunggu Konfirmasi'; }); }
  function selesai() { return S().daftar.filter(function (b) { return b.status !== 'Menunggu Konfirmasi'; }); }
  function tanganKelas(k) { return S().tangan.filter(function (x) { return x.kelas === k; })[0] || { kelas: k, siap: { total: 0, jumlah: 0 }, tunggu: { total: 0, jumlah: 0 } }; }
  function sum(f) { return S().tangan.reduce(function (a, x) { return a + f(x); }, 0); }

  function errNote(e) { return html`<div class="note err">${raw(ic('triangle-alert', 18))}<span>${CP.errMsg(e)}</span></div>`; }

  /* ---------- rincian transaksi ---------- */
  function rincian(args, judul) {
    var sh = CP.sheet(judul, html`<div id="srb"><div class="sk" style="height:56px"></div><div class="sk" style="height:56px;margin-top:8px"></div></div><div class="actions"><button type="button" class="btn sec" data-close>Tutup</button></div>`, { noFocus: true });
    CP.read('serahRincian', args).then(function (d) {
      var box = $('#srb', sh.el); if (!box) return;
      if (!d.items.length) { box.innerHTML = CP.str(html`<div class="empty"><b>Tidak ada transaksi</b></div>`); return; }
      box.innerHTML = CP.str(html`<div class="mint-box row between"><span>${d.items.length} transaksi • Kelas ${d.kelas}</span><b class="tnum">${CP.rp(d.total)}</b></div>
        <div class="list" style="max-height:46vh;overflow:auto;margin-top:10px">${d.items.map(function (t) { var m = t.jenis === 'Setor'; return html`<div class="item flat"><span class="grow"><b class="clip" style="display:block">${t.nama}</b><span class="small muted">${CP.waktu(t.tgl)}${t.koreksi ? ' • koreksi' : ''}${t.balik ? ' • dibatalkan' : ''}</span></span><span class="amt ${m ? 'in' : 'out'} tnum">${m ? '+' : '−'}${CP.rp(t.nominal)}</span></div>`; })}</div>`);
    }).catch(function (e) { var box = $('#srb', sh.el); if (box) box.innerHTML = CP.str(errNote(e)); });
  }

  /* ---------- kartu ---------- */
  function statusInfo(b) {
    if (b.status === 'Dikonfirmasi') return html`<span class="small ${b.selisih ? 'neg' : 'muted'}">Diterima ${CP.rp(b.diterima)}${b.selisih ? ' • selisih ' + (b.selisih > 0 ? '+' : '−') + CP.rp(Math.abs(b.selisih)) : ''}</span>`;
    return '';
  }
  function riwayatItem(b) {
    return html`<div class="item" style="align-items:flex-start"><span class="ibox sm ${b.status === 'Dikonfirmasi' ? 'in' : 'warn'}">${raw(ic(b.status === 'Dikonfirmasi' ? 'circle-check' : b.status === 'Dikembalikan' ? 'undo-2' : 'x', 18))}</span>
      <span class="grow" style="min-width:0"><b style="display:block">Kelas ${b.kelas} • ${CP.rp(b.total)}</b><span class="small muted" style="display:block">${b.id} • ${CP.waktu(b.tgl)} • ${b.jumlah} transaksi${isW() ? '' : ' • ' + b.waliNama}</span>${statusInfo(b)}${b.catatan ? html`<span class="small" style="display:block;overflow-wrap:anywhere">${b.catatan}</span>` : ''}${b.oleh && b.status !== 'Menunggu Konfirmasi' ? html`<span class="small muted" style="display:block">Diproses ${CP.waktu(b.tglProses)} oleh ${b.oleh}</span>` : ''}</span>
      <span style="text-align:right;display:flex;flex-direction:column;gap:6px;align-items:flex-end">${CP.statusPill(b.status)}<button type="button" class="btn sm sec" data-act="srin" data-id="${b.id}" style="min-height:36px">Rincian</button></span></div>`;
  }
  function riwayatBox() {
    var l = selesai();
    return html`<div class="sec-h"><h2>Riwayat Serah Terima</h2><span class="small muted">${l.length} terakhir</span></div>${l.length ? html`<div class="list">${l.map(riwayatItem)}</div>` : html`<div class="empty card"><span class="ibox">${raw(ic('hand-coins', 24))}</span><b>Belum ada riwayat</b><span class="small">Penyerahan yang sudah diproses muncul di sini.</span></div>`}`;
  }

  /* ---------- tampilan wali ---------- */
  function waliKartu(k) {
    var t = tanganKelas(k), tunggu = menunggu().filter(function (b) { return b.kelas === k; })[0];
    return html`<div class="card" style="display:flex;flex-direction:column;gap:12px"><div class="row between"><div class="row" style="gap:10px"><span class="ibox">${raw(ic('graduation-cap', 22))}</span><h2>Kelas ${k}</h2></div>${tunggu ? CP.statusPill('Menunggu Konfirmasi') : t.siap.total > 0 ? html`<span class="pill amber">Belum diserahkan</span>` : html`<span class="pill ok">Beres</span>`}</div>
      ${tunggu ? html`<div class="mint-box"><div class="row between small muted"><span>Menunggu konfirmasi bendahara</span><span>${CP.waktu(tunggu.tgl)}</span></div><div style="font-size:24px;font-weight:700" class="tnum">${CP.rp(tunggu.total)}</div><div class="small muted">${tunggu.id} • ${tunggu.jumlah} transaksi${tunggu.catatan ? ' • ' + tunggu.catatan : ''}</div></div>
        <div class="actions"><button type="button" class="btn sec" data-act="srin" data-id="${tunggu.id}">Rincian</button><button type="button" class="btn danger" data-act="sbatal" data-id="${tunggu.id}">${raw(ic('x', 18))}Batalkan</button></div>
        <p class="small muted">Uang tetap berstatus di tangan Anda sampai bendahara menekan Konfirmasi. Jika ada setoran yang salah, batalkan dulu penyerahan ini, perbaiki, lalu serahkan lagi.</p>` : ''}
      ${t.siap.total > 0 ? html`<div class="mint-box"><div class="row between small muted"><span>Belum diserahkan</span><span>${t.siap.jumlah} transaksi</span></div><div style="font-size:24px;font-weight:700" class="tnum">${CP.rp(t.siap.total)}</div></div>
        <div class="actions"><button type="button" class="btn sec" data-act="sbelum" data-k="${k}">Rincian</button>${tunggu ? html`<button type="button" class="btn" disabled title="Tunggu konfirmasi penyerahan sebelumnya">${raw(ic('hand-coins', 18))}Serahkan</button>` : html`<button type="button" class="btn" data-act="sajukan" data-k="${k}">${raw(ic('hand-coins', 18))}Serahkan ke Bendahara</button>`}</div>` : (!tunggu ? html`<div class="empty"><b>Tidak ada uang di tangan Anda</b><span class="small">Setoran baru akan muncul di sini setelah dicatat.</span></div>` : '')}</div>`;
  }
  function waliView() {
    var kelas = CP.boot.wali.kelas || [], siap = sum(function (x) { return x.siap.total; }), tunggu = sum(function (x) { return x.tunggu.total; });
    return html`      <div class="hero"><div class="lbl">${raw(ic('hand-coins', 18))}Uang di tangan Anda</div><div class="big">${CP.rp(siap + tunggu)}</div><div class="sub">${siap ? CP.rp(siap) + ' belum diserahkan' : 'Semua sudah diserahkan'}${tunggu ? ' • ' + CP.rp(tunggu) + ' menunggu konfirmasi' : ''}</div></div>
      <div class="note">${raw(ic('info', 18))}<span>Setelah menyerahkan uang tunai ke bendahara, tekan <b>Serahkan ke Bendahara</b>. Bendahara akan menghitung dan mengonfirmasi penerimaannya di sistem.</span></div>
      <div class="cards-g w">${kelas.map(waliKartu)}</div>${riwayatBox()}`;
  }

  /* ---------- tampilan bendahara / kepsek ---------- */
  function antrean(b) {
    return html`<div class="card" data-sid="${b.id}" style="display:flex;flex-direction:column;gap:12px"><div class="row"><span class="av sq" style="width:48px;height:48px">${b.kelas}</span><div class="grow" style="min-width:0"><b class="clip" style="display:block">${b.waliNama || b.wali}</b><span class="small muted clip" style="display:block">Kelas ${b.kelas} • ${b.id}</span></div></div>
      <div class="mint-box"><div class="row between small muted"><span>Total dicatat wali</span><span>${CP.waktu(b.tgl)}</span></div><div style="font-size:26px;font-weight:700;letter-spacing:-.02em" class="tnum">${CP.rp(b.total)}</div><div class="small muted">${b.jumlah} transaksi${b.catatan ? ' • ' + b.catatan : ''}</div></div>
      <div class="actions" style="margin-top:auto;grid-template-columns:auto 1fr"><button type="button" class="btn sec" data-act="srin" data-id="${b.id}">Rincian</button>${isB() ? html`<button type="button" class="btn" data-act="sproses" data-id="${b.id}">${raw(ic('clipboard-check', 18))}Hitung & Konfirmasi</button>` : ''}</div></div>`;
  }
  function staffView() {
    var m = menunggu(), tm = m.reduce(function (a, b) { return a + b.total; }, 0), tangan = S().tangan.filter(function (x) { return x.siap.total > 0; }), ts = tangan.reduce(function (a, x) { return a + x.siap.total; }, 0);
    return html`      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))"><div class="hero"><div class="lbl">${raw(ic('clipboard-check', 18))}Menunggu konfirmasi</div><div class="big">${CP.rp(tm)}</div><div class="sub">${m.length ? m.length + ' penyerahan perlu dihitung & dikonfirmasi' : 'Tidak ada yang menunggu'}</div></div>
        <div class="card stat"><div class="row between"><span class="muted">Masih di tangan wali kelas</span><span class="ibox warn">${raw(ic('hand-coins', 22))}</span></div><div class="v">${CP.rp(ts)}</div><div class="small muted">${tangan.length ? tangan.map(function (x) { return 'Kelas ' + x.kelas + ' ' + CP.rpS(x.siap.total); }).join(' • ') : 'Semua setoran sudah diserahkan'}</div></div></div>
      ${m.length ? html`<div class="sec-h"><h2>Perlu Konfirmasi</h2><span class="small muted">${m.length} penyerahan</span></div><div class="cards-g w">${m.map(antrean)}</div>` : html`<div class="empty card"><span class="ibox">${raw(ic('circle-check', 24))}</span><b>Tidak ada penyerahan menunggu</b><span class="small">Wali kelas yang menyerahkan setoran akan muncul di sini.</span></div>`}
      ${riwayatBox()}`;
  }

  CP.views.serah = {
    live: false,
    render: function () { return isW() ? waliView() : staffView(); },
    update: function () { if (!$('.scrim')) CP.rerender(); }
  };

  /* ---------- aksi ---------- */
  function byId(id) { return S().daftar.filter(function (b) { return b.id === id; })[0]; }
  function segarkan() { CP.bumpEpoch(); return CP.refresh(true).then(function () { CP.rerender(); CP.updateChrome(); }); }
  CP.act.srin = function (el) { var b = byId(el.dataset.id); rincian({ id: el.dataset.id }, 'Rincian ' + (b ? 'kelas ' + b.kelas + ' • ' : '') + el.dataset.id); };
  CP.act.sbelum = function (el) { rincian({ kelas: el.dataset.k, belum: true }, 'Belum diserahkan • kelas ' + el.dataset.k); };

  CP.act.sajukan = function (el) {
    var k = el.dataset.k, t = tanganKelas(k);
    var sh = CP.sheet('Serahkan ke bendahara?', html`<div class="mint-box"><dl class="kv"><dt>Kelas</dt><dd>${k}</dd><dt>Jumlah transaksi</dt><dd>${t.siap.jumlah}</dd><dt>Total uang</dt><dd class="tnum"><b>${CP.rp(t.siap.total)}</b></dd></dl></div>
      <div class="note warn">${raw(ic('triangle-alert', 18))}<span>Pastikan uang tunai <b>${CP.rp(t.siap.total)}</b> sudah/siap diserahkan. Setelah ini setoran tidak bisa diubah sampai bendahara memproses.</span></div>
      <form class="form" id="saf" novalidate><div class="field"><label for="sacat">Catatan untuk bendahara (opsional)</label><input class="inp" id="sacat" maxlength="200" placeholder="Contoh: setoran minggu ke-2"></div><span class="err" id="saerr" role="alert"></span>
      <div class="actions"><button type="button" class="btn sec" data-close>Periksa lagi</button><button type="submit" class="btn">${raw(ic('hand-coins', 18))}Ya, serahkan</button></div></form>`);
    var reqId = CP.reqId();
    $('#saf', sh.el).addEventListener('submit', function (e) {
      e.preventDefault(); var btn = $('button[type=submit]', sh.el); CP.busy(btn, true); $('#saerr', sh.el).textContent = '';
      CP.write('serahAjukan', { kelas: k, catatan: $('#sacat', sh.el).value.trim(), reqId: reqId }).then(function (d) {
        sh.close(); CP.toast('Diserahkan. Menunggu konfirmasi bendahara'); return segarkan();
      }).catch(function (er) { CP.busy(btn, false); $('#saerr', sh.el).textContent = CP.errMsg(er); });
    });
  };

  CP.act.sbatal = function (el) {
    var id = el.dataset.id, b = byId(id); if (!b) return;
    CP.confirm({ title: 'Batalkan penyerahan?', body: 'Setoran ' + CP.rp(b.total) + ' (kelas ' + b.kelas + ') kembali berstatus belum diserahkan. Anda dapat memperbaiki setoran yang salah lalu menyerahkannya lagi.', yes: 'Ya, batalkan', danger: true }).then(function (y) {
      if (!y) return; CP.busy(el, true);
      CP.write('serahBatal', { id: id }).then(function () { CP.toast('Penyerahan dibatalkan'); return segarkan(); }).catch(function (er) { CP.busy(el, false); CP.toast(CP.errMsg(er), 'err'); if (/sudah/i.test(CP.errMsg(er))) segarkan(); });
    });
  };

  CP.act.sproses = function (el) {
    var id = el.dataset.id, b = byId(id); if (!b) return;
    var sh = CP.sheet('Hitung & konfirmasi', html`<div class="mint-box"><dl class="kv"><dt>Kelas</dt><dd>${b.kelas} • ${b.waliNama || b.wali}</dd><dt>Nomor</dt><dd>${b.id}</dd><dt>Dicatat wali</dt><dd class="tnum"><b>${CP.rp(b.total)}</b> (${b.jumlah} transaksi)</dd></dl></div>
      <form class="form" id="spf" novalidate><div class="field"><label for="sdit">Uang yang benar-benar diterima</label><div class="rp-inp"><b>Rp</b><input id="sdit" inputmode="numeric" autocomplete="off" value="${CP.num(b.total)}"></div><span class="hint" id="ssel">Sesuai dengan catatan wali.</span></div>
      <div class="field"><label for="spc">Catatan <span class="muted small" id="spcw">(wajib bila ada selisih atau dikembalikan)</span></label><input class="inp" id="spc" maxlength="200" placeholder="Contoh: uang kurang Rp 1.000, wali akan melengkapi"></div>
      <span class="err" id="sperr" role="alert"></span>
      <div class="actions"><button type="button" class="btn danger" data-kembali>${raw(ic('undo-2', 18))}Kembalikan</button><button type="submit" class="btn">${raw(ic('check', 18))}Konfirmasi terima</button></div>
      <p class="small muted">Konfirmasi hanya setelah uang dihitung dan sudah ada di tangan Anda. “Kembalikan” membuat setoran kembali ke wali untuk diperiksa ulang.</p></form>`);
    var reqId = CP.reqId(), f = $('#spf', sh.el), inp = $('#sdit', f);
    CP.rpInput(inp, function (n) {
      var s = n - b.total, el2 = $('#ssel', f);
      el2.textContent = s === 0 ? 'Sesuai dengan catatan wali.' : (s < 0 ? 'Kurang ' : 'Lebih ') + CP.rp(Math.abs(s)) + ' dari catatan wali.'; el2.className = 'hint' + (s ? ' neg' : '');
    });
    function kirim(aksi, btn) {
      var cat = $('#spc', f).value.trim(), dit = CP.rpVal(inp), er = $('#sperr', f); er.textContent = '';
      if (aksi === 'terima') {
        if (!inp.value) { er.textContent = 'Isi uang yang diterima (boleh 0).'; return; }
        if (dit !== b.total && cat.length < 3) { er.textContent = 'Ada selisih. Tulis catatan penyebabnya (minimal 3 huruf).'; $('#spc', f).focus(); return; }
      } else if (cat.length < 3) { er.textContent = 'Tulis alasan pengembalian pada kolom catatan (minimal 3 huruf).'; $('#spc', f).focus(); return; }
      CP.busy(btn, true); $$('button', f).forEach(function (x) { x.disabled = true; });
      CP.write('serahProses', { id: id, aksi: aksi, diterima: dit, catatan: cat, reqId: reqId + aksi }).then(function () {
        sh.close(); CP.toast(aksi === 'terima' ? 'Penerimaan dikonfirmasi' : 'Dikembalikan ke wali kelas'); return segarkan();
      }).catch(function (e2) { CP.busy(btn, false); $$('button', f).forEach(function (x) { x.disabled = false; }); er.textContent = CP.errMsg(e2); if (/sudah/i.test(CP.errMsg(e2))) segarkan(); });
    }
    f.addEventListener('submit', function (e) { e.preventDefault(); kirim('terima', $('button[type=submit]', f)); });
    $('[data-kembali]', f).addEventListener('click', function (e) { kirim('kembalikan', e.currentTarget); });
  };
})();
