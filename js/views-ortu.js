/* Tampilan orang tua: Beranda dan Tarik (ajukan penarikan, optimistic UI dengan rollback). */
(function () {
  'use strict';
  var CP = window.CP, html = CP.html, raw = CP.raw, $ = CP.$, $$ = CP.$$, ic = window.ic;
  var nowWib = function () { return new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 19).replace('T', ' '); };
  var S = function () { return CP.boot.sekolah; };
  var hidden = function () { return CP.ls.getItem('cp_hide') === '1'; };

  CP.views.beranda = {
    render: function () {
      var o = CP.boot.ortu, a = o.anak, me = CP.boot.me, hide = hidden();
      var tunggu = o.pengajuan.filter(function (p) { return p.status === 'Menunggu'; });
      var nominalT = tunggu.reduce(function (x, p) { return x + p.nominal; }, 0);
      return html`<div class="row between wrap" style="gap:12px"><div><div class="muted">${CP.sapa()},</div><h1 style="display:flex;align-items:center;gap:8px">${me.nama}<span aria-hidden="true">👋</span></h1></div>
          <div class="item" style="width:auto;min-height:0;border-radius:999px;padding:8px 18px 8px 8px"><span class="av" style="background:var(--primary);color:#fff">${CP.initials(a.panggilan)}</span><span><b style="display:block;line-height:18px">${a.panggilan}</b><span class="small muted">Kelas ${a.kelas}</span></span></div></div>
        <div class="hero"><div class="lbl">Saldo Tabungan ${a.panggilan}</div>
          <button type="button" class="hero-btn" data-act="hide" aria-pressed="${hide}" aria-label="${hide ? 'Tampilkan saldo' : 'Sembunyikan saldo'}">${raw(ic(hide ? 'eye-off' : 'eye', 22))}</button>
          <div class="big" id="saldo">${hide ? 'Rp •••••••' : CP.rp(a.saldo)}</div>
          <span class="pill" style="background:rgba(147,244,184,.95);color:#00522f;margin-top:12px;padding:6px 12px;font-size:13px">${raw(ic('trending-up', 16))}${a.masukBulan > 0 ? '+' + CP.rp(a.masukBulan) + ' bulan ini' : 'Belum ada setoran bulan ini'}</span></div>
        <div class="actions"><a class="btn" href="#/tarik" style="min-height:56px">${raw(ic('wallet', 20))}Ajukan Penarikan</a><a class="btn sec" href="#/riwayat" style="min-height:56px;border:0;box-shadow:var(--sh)">${raw(ic('receipt-text', 20))}Lihat Riwayat</a></div>
        ${tunggu.length ? html`<a class="item" href="#/tarik" style="text-decoration:none;color:inherit"><span class="ibox warn">${raw(ic('clock', 22))}</span><span class="grow"><span class="t" style="display:block">Pengajuan menunggu persetujuan</span><span class="s">${tunggu.length} pengajuan • ${CP.rp(nominalT)}</span></span>${raw(ic('chevron-right', 18))}</a>` : ''}
        ${o.peringkat ? html`<a class="item" href="#/peringkat" style="text-decoration:none;color:inherit"><span class="ibox warn">${raw(ic('trophy', 22))}</span><span class="grow"><span class="t" style="display:block">Peringkat #${o.peringkat.rank} di Kelas ${a.kelas}</span><span class="s">dari ${o.peringkat.dari} penabung • semester ini</span></span>${raw(ic('chevron-right', 18))}</a>` : ''}
        <div class="sec-h"><h2>Transaksi Terbaru</h2><a href="#/riwayat">Lihat Semua</a></div>
        <div class="list">${o.transaksi.length ? o.transaksi.slice(0, 5).map(function (t) { return CP.trxMini(t, false); }) : html`<div class="empty card"><span class="ibox">${raw(ic('piggy-bank', 24))}</span><b>Belum ada transaksi</b><span class="small">Setoran dari sekolah akan tampil di sini.</span></div>`}</div>`;
    }
  };
  CP.act.hide = function (el) {
    var h = !hidden(); CP.ls.setItem('cp_hide', h ? '1' : '0');
    $('#saldo').textContent = h ? 'Rp •••••••' : CP.rp(CP.boot.ortu.anak.saldo);
    el.setAttribute('aria-pressed', h); el.setAttribute('aria-label', h ? 'Tampilkan saldo' : 'Sembunyikan saldo'); el.innerHTML = ic(h ? 'eye-off' : 'eye', 22);
  };

  /* ---------- Tarik ---------- */
  var T = { nom: 0, alasan: '' };
  function stIcon(s) { return s === 'Disetujui' ? ['circle-check', 'in'] : s === 'Ditolak' ? ['circle-x', 'out'] : ['clock', 'warn']; }
  function pengajuanList() {
    var o = CP.boot.ortu;
    if (!o.pengajuan.length) return html`<div class="empty card"><span class="ibox">${raw(ic('wallet', 24))}</span><b>Belum ada pengajuan</b><span class="small">Pengajuan penarikan Anda akan tampil di sini.</span></div>`;
    return html`<div class="list">${o.pengajuan.map(function (p) { var i = stIcon(p.status); return html`<div class="item" style="align-items:flex-start${p._tmp ? ';opacity:.7' : ''}"><span class="ibox ${i[1]}">${raw(ic(i[0], 22))}</span><span class="grow"><span class="t clip" style="display:block">${p.alasan || 'Penarikan tabungan'}</span><span class="s" style="display:block">${CP.waktu(p.tgl)}${p._tmp ? ' • mengirim…' : ''}</span>${p.status === 'Ditolak' && p.catatan ? html`<span class="small neg" style="display:block;margin-top:4px">Alasan penolakan: ${p.catatan}</span>` : ''}</span><span style="display:flex;flex-direction:column;align-items:flex-end;gap:4px"><span class="amt">${CP.rp(p.nominal)}</span>${CP.statusPill(p.status)}</span></div>`; })}</div>`;
  }
  CP.views.tarik = {
    narrow: true, live: true,
    render: function () {
      var a = CP.boot.ortu.anak, s = S(), min = +s.tarik_min || 1000, kel = +s.tarik_kelipatan || 1000;
      var quick = [20000, 50000, 100000];
      return html`<div class="hero"><div class="lbl">${raw(ic('wallet', 18))}Saldo Tersedia</div><div class="big" id="tsaldo">${CP.rp(a.tersedia)}</div><div class="sub">Tabungan ${a.panggilan} • ${a.tersedia > 0 ? 'Siap diajukan kapan saja' : 'Belum ada saldo yang bisa ditarik'}</div><span class="hero-btn" aria-hidden="true">${raw(ic('piggy-bank', 24))}</span></div>
        <form class="card pad-lg form" id="tform" novalidate><div class="row between" style="align-items:flex-start"><div><h2>Ajukan Penarikan</h2><p class="small muted">Masukkan nominal yang ingin ditarik</p></div><span class="ibox">${raw(ic('banknote', 22))}</span></div>
          <div class="field"><label for="tnom">Nominal Penarikan</label><div class="rp-inp"><b>Rp</b><input id="tnom" inputmode="numeric" placeholder="0" autocomplete="off" value="${T.nom ? CP.num(T.nom) : ''}" aria-describedby="thint nerr"></div><span class="hint" id="thint">Minimal ${CP.rp(min)}, kelipatan ${CP.rp(kel)}</span><span class="err" id="nerr" role="alert"></span></div>
          <div class="row wrap" style="gap:8px">${quick.map(function (q) { return html`<button type="button" class="chip q" data-act="tq" data-v="${q}" ${q > a.tersedia ? 'disabled style="opacity:.45"' : ''}>${CP.rp(q)}</button>`; })}</div>
          <div class="field"><label for="talasan">Alasan Penarikan (Opsional)</label><textarea class="inp" id="talasan" maxlength="200" placeholder="Contoh: Untuk beli buku pelajaran">${T.alasan}</textarea></div>
          <button class="btn block" type="submit" style="min-height:52px" id="tgo">Kirim Pengajuan${raw(ic('send', 18))}</button></form>
        <div class="sec-h"><h2>Status Pengajuan</h2><span class="small muted" id="tcount">${CP.boot.ortu.pengajuan.length} pengajuan</span></div><div id="tlist">${pengajuanList()}</div>`;
    },
    mount: function (root) {
      var inp = $('#tnom', root), al = $('#talasan', root), er = $('#nerr', root);
      CP.rpInput(inp, function (n) { T.nom = n; er.textContent = ''; inp.removeAttribute('aria-invalid'); });
      al.addEventListener('input', function () { T.alasan = al.value; });
      $('#tform', root).addEventListener('submit', function (e) { e.preventDefault(); submit(inp, al, er); });
    },
    update: function () { var l = $('#tlist'); if (l) { l.innerHTML = CP.str(pengajuanList()); $('#tcount').textContent = CP.boot.ortu.pengajuan.length + ' pengajuan'; $('#tsaldo').textContent = CP.rp(CP.boot.ortu.anak.tersedia); } }
  };
  CP.act.tq = function (el) { var n = +el.dataset.v, inp = $('#tnom'); T.nom = n; CP.setRp(inp, n); $('#nerr').textContent = ''; inp.focus(); };
  function submit(inp, al, er) {
    var o = CP.boot.ortu, a = o.anak, s = S(), min = +s.tarik_min || 1000, kel = +s.tarik_kelipatan || 1000, n = T.nom;
    var msg = '';
    if (!n) msg = 'Isi nominal penarikan.';
    else if (n < min) msg = 'Penarikan minimal ' + CP.rp(min) + '.';
    else if (n % kel !== 0) msg = 'Nominal harus kelipatan ' + CP.rp(kel) + '.';
    else if (n > a.tersedia) msg = 'Melebihi saldo tersedia (' + CP.rp(a.tersedia) + ').';
    if (msg) { er.textContent = msg; inp.setAttribute('aria-invalid', 'true'); inp.focus(); return; }
    var alasan = al.value.trim(), reqId = CP.reqId();
    var tmp = { id: 'tmp-' + reqId, nis: a.nis, nama: a.nama, panggilan: a.panggilan, kelas: a.kelas, ortu: a.ortu, saldo: a.saldo, nominal: n, alasan: alasan, tgl: nowWib(), status: 'Menunggu', oleh: '', catatan: '', idTrx: '', _tmp: true };
    o.pengajuan.unshift(tmp); a.tersedia -= n; T = { nom: 0, alasan: '' };
    CP.rerender(); CP.toast('Pengajuan dikirim ke bendahara');
    CP.write('ajukanPenarikan', { nominal: n, alasan: alasan, reqId: reqId }).then(function () { return CP.refresh(true); }).catch(function (e) {
      var i = o.pengajuan.indexOf(tmp); if (i > -1) o.pengajuan.splice(i, 1);
      a.tersedia += n; T = { nom: n, alasan: alasan };
      CP.rerender(); CP.toast(CP.errMsg(e), 'err');
    });
  }
})();
