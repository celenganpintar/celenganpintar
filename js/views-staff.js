/* Tampilan petugas: Dashboard (bendahara/kepsek/wali), Setoran Kelas, Persetujuan Penarikan. */
(function () {
  'use strict';
  var CP = window.CP, html = CP.html, raw = CP.raw, $ = CP.$, $$ = CP.$$, ic = window.ic;

  /* ---------- Dashboard ---------- */
  var DP = CP.ls.getItem('cp_dper') || 'bulan';
  var PLBL = { hari: 'Hari ini', bulan: 'Bulan ini', semester: 'Semester ini' };
  var COL = ['#8EF0B5', '#F5A623', '#7ADAA0', '#2E8B5F', '#14804F', '#0B5D3E'];
  function delta(v, inv) {
    if (v === null || v === undefined) return '';
    var up = v > 0, flat = v === 0, txt = (up ? '+' : '') + String(v).replace('.', ',') + '%';
    return html`<span class="delta ${flat ? 'flat' : (up !== !!inv ? '' : 'dn')}">${raw(ic(flat ? 'minus' : up ? 'trending-up' : 'trending-down', 14))}${txt}</span>`;
  }
  function dashData() { var d = CP.D(); return d.dashboard; }
  var RQ = '', RK = '';
  CP.views.dashboard = {
    render: function () {
      var d = dashData(), p = d.periode[DP], role = CP.role(), D = CP.D(), s = CP.boot.sekolah;
      var maxT = Math.max.apply(null, d.tren.map(function (t) { return t.total; }).concat([1]));
      var komp = p.komposisi, kt = komp.reduce(function (a, k) { return a + k.total; }, 0);
      var grad = '', acc = 0;
      if (kt > 0) komp.forEach(function (k, i) { var a0 = acc / kt * 100; acc += k.total; grad += (grad ? ',' : '') + COL[i] + ' ' + a0 + '% ' + (acc / kt * 100) + '%'; });
      var wali = role === 'walikelas';
      return html`<div class="row between wrap" style="gap:10px"><div class="row wrap" style="gap:10px"><span class="pill ok" style="padding:5px 12px">TA ${s.tahun_ajaran}</span><span class="small muted">Diperbarui: ${CP.waktu(d.dibuat)}</span><button type="button" class="icon-btn" style="width:44px;height:44px" data-act="refresh" aria-label="Segarkan data">${raw(ic('refresh-cw', 18))}</button></div>
          <div class="seg" style="padding:4px" role="tablist" aria-label="Periode">${Object.keys(PLBL).map(function (k) { return html`<button type="button" role="tab" aria-selected="${DP === k}" data-act="dper" data-v="${k}" style="padding:0 16px;white-space:nowrap">${PLBL[k]}</button>`; })}</div></div>
        <div class="grid g3">
          <div class="card stat"><div class="stat-h"><span class="ibox in">${raw(ic('arrow-down', 22))}</span><span class="grow">Uang Masuk</span>${delta(p.dMasuk, false)}</div><div class="v">${CP.rp(p.masuk)}</div><div class="small muted">Dari ${CP.num(p.jmlSetor)} transaksi setoran siswa</div></div>
          <div class="card stat"><div class="stat-h"><span class="ibox out">${raw(ic('arrow-up', 22))}</span><span class="grow">Uang Keluar</span>${delta(p.dKeluar, true)}</div><div class="v">${CP.rp(p.keluar)}</div><div class="small muted">${CP.num(p.jmlTarik)} penarikan tabungan disetujui</div></div>
          <div class="hero stat"><div class="stat-h" style="color:rgba(255,255,255,.9)"><span class="ibox dark">${raw(ic('wallet', 22))}</span><span class="grow">${wali ? 'Saldo Kelas' : 'Saldo Kas'}</span><span class="delta">Aktif</span></div><div class="v">${CP.rp(d.saldoKas)}</div><div class="sub">${wali ? 'Total tabungan siswa kelas Anda' : 'Total kas tersimpan di rekening sekolah'} • ${CP.num(d.siswaAktif)} siswa aktif</div></div>
        </div>
        <div class="grid g2d" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))">
          <div class="card"><div class="card-h"><div><div class="eyebrow">Tren setoran</div><h2>Setoran per Bulan</h2></div><span class="pill ok">6 bulan terakhir</span></div>
            <div class="bars" role="img" aria-label="Grafik setoran 6 bulan terakhir">${d.tren.map(function (t, i) { var last = i === d.tren.length - 1; return html`<div class="bar ${last ? 'cur' : ''}" title="${t.label}: ${CP.rp(t.total)}">${last ? html`<em>${CP.rpS(t.total)}</em>` : ''}<i style="height:${Math.max(2, Math.round(t.total / maxT * 100))}%"></i><span>${t.label}</span></div>`; })}</div></div>
          <div class="card"><div class="card-h"><div><div class="eyebrow">Distribusi • ${PLBL[DP]}</div><h2>Komposisi Setoran per Tingkat</h2></div></div>
            <div class="donut-wrap"><div class="donut" style="background:${kt > 0 ? 'conic-gradient(' + grad + ')' : 'var(--mint-2)'}" role="img" aria-label="Komposisi setoran per tingkat kelas"><div class="donut-c"><div><b style="font-size:22px">${kt > 0 ? '100%' : '0%'}</b><div class="small muted">6 Tingkat</div></div></div></div>
              <div class="legend">${komp.slice().reverse().map(function (k, i) { var ix = 5 - i; return html`<div><i style="background:${COL[ix]}"></i>Kelas ${k.kelas}<b>${kt > 0 ? Math.round(k.total / kt * 100) : 0}%</b></div>`; })}</div></div>${kt === 0 ? html`<p class="small muted center" style="margin-top:8px">Belum ada setoran pada periode ini.</p>` : ''}</div>
        </div>
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))">
          ${role === 'bendahara' && CP.serahCount() ? html`<div class="card"><div class="row" style="gap:12px;margin-bottom:12px"><span class="ibox warn">${raw(ic('hand-coins', 22))}</span><h2 class="grow">Serah Terima Menunggu</h2><span class="pill amber">${CP.serahCount()} Penyerahan</span></div><p class="muted small">Wali kelas menyerahkan uang setoran. Hitung uangnya lalu konfirmasi di sistem.</p><a class="btn block" href="#/serah" style="margin-top:12px">Konfirmasi Sekarang${raw(ic('arrow-right', 18))}</a></div>` : ''}
          ${d.menunggu && role !== 'walikelas' ? html`<div class="card"><div class="row" style="gap:12px;margin-bottom:12px"><span class="ibox warn">${raw(ic('clipboard-list', 22))}</span><h2 class="grow">Menunggu Persetujuan</h2><span class="pill amber">${d.menunggu.jumlah} Pengajuan</span></div>
            ${d.menunggu.jumlah ? html`<p class="muted small">Ada ${d.menunggu.jumlah} pengajuan penarikan senilai ${CP.rp(d.menunggu.total)} yang menunggu keputusan.</p><div class="list" style="margin:12px 0">${d.menunggu.teratas.map(function (m) { return html`<div class="mint-box row"><span class="grow"><b class="clip" style="display:block">${m.nama} • ${m.kelas}</b><span class="small muted clip" style="display:block">${m.alasan || 'Tanpa alasan'}</span></span><b class="tnum">${CP.rp(m.nominal)}</b></div>`; })}</div>` : html`<div class="empty"><span class="ibox">${raw(ic('circle-check', 24))}</span><b>Semua sudah diproses</b><span class="small">Tidak ada pengajuan yang menunggu.</span></div>`}
            ${role === 'bendahara' ? html`<a class="btn block" href="#/persetujuan">Tinjau Sekarang${raw(ic('arrow-right', 18))}</a>` : ''}</div>` : ''}
          <div class="card"><div class="card-h"><div><div class="eyebrow">Aktivitas</div><h2>Transaksi Terbaru</h2></div><a class="link" href="#/riwayat">Lihat Semua</a></div>
            <div class="list" style="gap:0">${d.terbaru.length ? d.terbaru.map(function (t) { return html`<div class="item flat"><span class="ibox sm ${t.jenis === 'Setor' ? 'in' : 'out'}">${raw(ic(t.jenis === 'Setor' ? 'arrow-down' : 'arrow-up', 18))}</span><span class="grow"><span class="t clip" style="display:block;font-size:14px">${t.jenis === 'Setor' ? 'Setoran' : 'Penarikan'} • ${t.nama} (${t.kelas})</span><span class="s">${CP.waktu(t.tgl)}</span></span><span class="amt ${t.jenis === 'Setor' ? 'in' : 'out'}">${t.jenis === 'Setor' ? '+' : '−'}${CP.rp(t.nominal)}</span></div>`; }) : html`<div class="empty"><b>Belum ada transaksi</b></div>`}</div></div>
        </div>
        ${wali ? rekap() : ''}`;
    },
    mount: function (root) {
      var q = $('#wq', root); if (q) q.addEventListener('input', CP.debounce(function () { RQ = q.value.trim().toLowerCase(); paintRekap(); }, 120));
      var k = $('#wk', root); if (k) k.addEventListener('change', function () { RK = k.value; paintRekap(); });
    }
  };
  CP.act.dper = function (el) { DP = el.dataset.v; CP.ls.setItem('cp_dper', DP); CP.rerender(); };
  function rekap() {
    var kls = CP.boot.wali.kelas || [];
    return html`<div class="card"><div class="card-h"><div><div class="eyebrow">Rekap siswa</div><h2>Tabungan Siswa Kelas ${kls.join(', ')}</h2></div></div>
      <div class="row wrap" style="gap:10px;margin-bottom:12px"><div class="inp-wrap grow" style="min-width:180px">${raw(ic('search', 20))}<input class="inp" id="wq" type="search" placeholder="Cari nama siswa…" aria-label="Cari siswa"></div>${kls.length > 1 ? html`<select class="inp" id="wk" style="width:auto" aria-label="Kelas"><option value="">Semua kelas</option>${kls.map(function (k) { return html`<option>${k}</option>`; })}</select>` : ''}</div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Siswa</th><th>Kelas</th><th class="r">Setor bulan ini</th><th class="r">Setor semester</th><th class="r">Saldo</th><th>Setor terakhir</th></tr></thead><tbody id="rkbody">${rekapRows()}</tbody></table></div></div>`;
  }
  function rekapRows() {
    var rows = CP.boot.wali.rekap.filter(function (s) { return (!RK || s.kelas === RK) && (!RQ || s.nama.toLowerCase().indexOf(RQ) > -1); });
    if (!rows.length) return html`<tr><td colspan="6" class="center muted" style="padding:24px">Tidak ada siswa ditemukan</td></tr>`;
    return rows.map(function (s) { return html`<tr><td><b>${s.nama}</b>${s.status !== 'Aktif' ? html` <span class="pill draft">${s.status}</span>` : ''}</td><td>${s.kelas}</td><td class="r">${CP.rp(s.setorBulan)}</td><td class="r">${CP.rp(s.setorSemester)}</td><td class="r"><b>${CP.rp(s.saldo)}</b></td><td>${s.terakhir ? CP.tgl(s.terakhir) : '—'}</td></tr>`; });
  }
  function paintRekap() { var b = $('#rkbody'); if (b) b.innerHTML = CP.str(rekapRows()); }

  /* ---------- Setoran Kelas ---------- */
  var ST = { kelas: '', tanggal: '', vals: {}, reqId: '' };
  var dkey = function () { return 'cp_draft_' + CP.sess.me.id + '_' + ST.kelas + '_' + ST.tanggal; };
  function kelasOpsi() { return CP.role() === 'walikelas' ? (CP.boot.wali.kelas || []) : CP.kelasList(); }
  function loadDraft() { ST.vals = CP.jget(dkey(), {}) || {}; ST.reqId = ''; }
  function writeDraft() { if (!CP.sess || !ST.kelas || !$('#slist')) return; var v = ST.vals, e = Object.keys(v).filter(function (k) { return v[k] > 0; }); if (e.length) CP.jset(dkey(), v); else CP.ls.removeItem(dkey()); }
  var saveDraft = CP.debounce(writeDraft, 400);
  window.addEventListener('pagehide', writeDraft); document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') writeDraft(); });
  function siswaKelas() { return CP.siswaAktif(ST.kelas).sort(function (a, b) { return a.nama.localeCompare(b.nama, 'id'); }); }
  function totals() { var n = 0, t = 0; for (var k in ST.vals) if (ST.vals[k] > 0) { n++; t += ST.vals[k]; } return { n: n, t: t }; }
  function rekapInfo() { var m = {}; ((CP.boot.wali && CP.boot.wali.rekap) || []).forEach(function (r) { m[r.nis] = r.terakhir; }); return m; }

  /* pengingat uang yang masih di tangan wali kelas (belum dikonfirmasi bendahara) */
  function serahBanner(k) {
    var sr = (CP.boot.wali && CP.boot.wali.serah) || { tangan: [] }, t = sr.tangan.filter(function (x) { return x.kelas === k; })[0];
    if (!t || (t.siap.total <= 0 && t.tunggu.total <= 0)) return '';
    return html`<a class="card row" href="#/serah" style="gap:12px;text-decoration:none;color:inherit;background:var(--mint)"><span class="ibox warn">${raw(ic('hand-coins', 22))}</span><span class="grow"><b style="display:block">${t.siap.total > 0 ? CP.rp(t.siap.total) + ' belum diserahkan ke bendahara' : 'Menunggu konfirmasi bendahara'}</b><span class="small muted">${t.tunggu.total > 0 ? CP.rp(t.tunggu.total) + ' sedang menunggu konfirmasi • ' : ''}Ketuk untuk membuka Serah Terima</span></span>${raw(ic('chevron-right', 20))}</a>`;
  }
  CP.views.setoran = {
    live: true,
    render: function () {
      var opsi = kelasOpsi(), today = CP.today();
      if (!ST.tanggal) ST.tanggal = today;
      if (opsi.indexOf(ST.kelas) < 0) { ST.kelas = opsi[0] || ''; loadDraft(); }
      var sis = siswaKelas(), last = rekapInfo(), tt = totals();
      return html`<div class="row wrap" style="gap:12px"><span class="ibox" style="width:52px;height:52px">${raw(ic('graduation-cap', 26))}</span><div class="grow"><h1>${opsi.length > 1 ? html`<select class="inp" id="sk" aria-label="Pilih kelas" style="width:auto;min-height:44px;font-weight:700;font-size:20px;padding-top:0;padding-bottom:0">${opsi.map(function (k) { return html`<option ${k === ST.kelas ? 'selected' : ''}>Kelas ${k}</option>`; })}</select>` : 'Kelas ' + ST.kelas}</h1><div class="small muted">Setoran tabungan • ${sis.length} siswa aktif</div></div>
          <div class="inp-wrap" style="min-width:170px"><input class="inp" id="st" type="date" max="${today}" value="${ST.tanggal}" aria-label="Tanggal setoran" style="padding-left:14px"></div></div>
        <div class="hero" style="padding:16px 20px"><div class="row between wrap"><div><div class="lbl" style="font-size:13px">Total Setoran ${ST.tanggal === today ? 'Hari Ini' : CP.tgl(ST.tanggal)}</div><div class="big" id="stot" style="margin-top:2px">${CP.rp(tt.t)}</div></div><span class="pill" style="background:rgba(147,244,184,.95);color:#00522f" id="scnt">${raw(ic('trending-up', 14))}${tt.n} Siswa</span></div></div>
        ${CP.role() === 'walikelas' ? serahBanner(ST.kelas) : ''}
        <div class="row between wrap"><h2>Daftar Siswa</h2><span class="small muted">Ketuk nominal cepat atau isi manual</span></div>
        <div class="grid" id="slist" style="gap:12px">${sis.length ? sis.map(function (s, i) { return row(s, i, last[s.nis]); }) : html`<div class="empty card"><span class="ibox">${raw(ic('users', 24))}</span><b>Belum ada siswa aktif di kelas ini</b></div>`}</div>
        <div style="height:84px" aria-hidden="true"></div>
        <div class="savebar"><div class="sm"><div class="small muted">Ringkasan Setoran</div><b class="tnum" id="sbar">${CP.rp(tt.t)} • ${tt.n} siswa</b></div><button type="button" class="btn" data-act="ssimpan" id="sgo" ${tt.n ? '' : 'disabled'}>${raw(ic('circle-check', 20))}Simpan Setoran Kelas</button></div>`;
    },
    mount: function (root) {
      var k = $('#sk', root); if (k) k.addEventListener('change', function () { ST.kelas = k.value.replace('Kelas ', ''); loadDraft(); CP.rerender(); });
      $('#st', root).addEventListener('change', function (e) { if (!e.target.value) return; ST.tanggal = e.target.value; loadDraft(); CP.rerender(); });
      var list = $('#slist', root);
      list.addEventListener('input', function (e) {
        var inp = e.target.closest('input[data-nis]'); if (!inp) return;
        var d = CP.digits(inp.value).replace(/^0+(?=\d)/, '').slice(0, 9); inp.value = d ? CP.num(+d) : '';
        ST.vals[inp.dataset.nis] = d ? +d : 0; refresh(inp.dataset.nis); saveDraft();
      });
      list.addEventListener('click', function (e) {
        var b = e.target.closest('[data-add]'); if (!b) return;
        var nis = b.dataset.nis, v = (ST.vals[nis] || 0) + (b.dataset.add === 'x' ? -(ST.vals[nis] || 0) : +b.dataset.add);
        ST.vals[nis] = Math.min(v, 5e7); var inp = $('input[data-nis="' + nis + '"]', list); CP.setRp(inp, ST.vals[nis]); refresh(nis); saveDraft();
      });
    }
  };
  function row(s, i, last) {
    var v = ST.vals[s.nis] || 0, sudah = last && last === ST.tanggal;
    return html`<div class="card" data-r="${s.nis}"><div class="row"><span class="av" style="background:${i % 3 === 1 ? '#FFE3BC' : '#93f4b8'}">${CP.initials(s.panggilan || s.nama)}</span><div class="grow"><b class="clip" style="display:block">${s.nama}</b><span class="small muted">No. Absen ${CP.pad2(i + 1)}${sudah ? ' • sudah setor hari itu' : ''}</span></div><span class="pill ${v > 0 ? 'ok' : 'draft'}" data-pill>${v > 0 ? 'Terisi' : 'Belum'}</span></div>
      <div class="rp-inp sm" style="margin-top:12px"><b>Rp</b><input inputmode="numeric" autocomplete="off" placeholder="0" data-nis="${s.nis}" aria-label="Nominal setoran ${s.nama}" value="${v ? CP.num(v) : ''}"></div>
      <div class="row wrap" style="gap:8px;margin-top:10px">${[1000, 2000, 5000].map(function (a) { return html`<button type="button" class="chip q" data-add="${a}" data-nis="${s.nis}">+${CP.num(a)}</button>`; })}<button type="button" class="chip q" style="background:transparent;color:var(--tx2)" data-add="x" data-nis="${s.nis}" aria-label="Kosongkan nominal ${s.nama}">Hapus</button></div></div>`;
  }
  function refresh(nis) {
    var r = $('[data-r="' + nis + '"]'), v = ST.vals[nis] || 0;
    if (r) { var p = $('[data-pill]', r); p.textContent = v > 0 ? 'Terisi' : 'Belum'; p.className = 'pill ' + (v > 0 ? 'ok' : 'draft'); }
    var t = totals();
    $('#stot').textContent = CP.rp(t.t); $('#scnt').innerHTML = ic('trending-up', 14) + t.n + ' Siswa'; $('#sbar').textContent = CP.rp(t.t) + ' • ' + t.n + ' siswa'; $('#sgo').disabled = !t.n;
  }
  CP.act.ssimpan = function () {
    var tt = totals(); if (!tt.n) return;
    var items = Object.keys(ST.vals).filter(function (k) { return ST.vals[k] > 0; }).map(function (k) { return { nis: k, nominal: ST.vals[k] }; });
    var names = {}; siswaKelas().forEach(function (s) { names[s.nis] = s.panggilan || s.nama; });
    var sh = CP.sheet('Simpan setoran kelas?', html`<div class="mint-box"><dl class="kv"><dt>Kelas</dt><dd>${ST.kelas}</dd><dt>Tanggal</dt><dd>${CP.tglL(ST.tanggal)}</dd><dt>Jumlah siswa</dt><dd>${tt.n}</dd><dt>Total setoran</dt><dd class="tnum">${CP.rp(tt.t)}</dd></dl></div>
      <p class="small muted">Setelah disimpan, setoran tercatat sebagai transaksi dan kwitansi terbit otomatis. Kesalahan dapat dikoreksi bendahara.</p><div class="actions"><button type="button" class="btn sec" data-close>Periksa lagi</button><button type="button" class="btn" data-ok>Ya, simpan</button></div>`);
    $('[data-ok]', sh.el).addEventListener('click', function () {
      sh.close();
      var snap = JSON.parse(JSON.stringify(ST.vals)), kelas = ST.kelas, tgl = ST.tanggal, key = dkey();
      if (!ST.reqId) ST.reqId = CP.reqId();
      var reqId = ST.reqId;
      var res = CP.sheet('Menyimpan setoran…', html`<div class="empty"><div class="sk" style="width:56px;height:56px;border-radius:50%"></div><b>Mohon tunggu sebentar</b><span class="small">${tt.n} setoran senilai ${CP.rp(tt.t)} sedang dicatat.</span></div>`, { sticky: true, noFocus: true });
      res.root.querySelector('[data-close]').hidden = true;
      CP.write('setoranKelas', { kelas: kelas, tanggal: tgl, items: items, reqId: reqId }).then(function (d) {
        CP.ls.removeItem(key); if (ST.kelas === kelas && ST.tanggal === tgl) { ST.vals = {}; ST.reqId = ''; }
        res.root.querySelector('[data-close]').hidden = false;
        res.root.querySelector('h2').textContent = d.diulang ? 'Setoran sudah tercatat' : 'Setoran tersimpan';
        res.set(html`<div class="empty"><span class="ibox in" style="width:64px;height:64px">${raw(ic('circle-check', 32))}</span><b style="font-size:18px">${d.jumlah} siswa • ${CP.rp(d.total)}</b><span class="small">Kelas ${kelas}, ${CP.tglL(tgl)}</span></div><div class="actions"><button type="button" class="btn sec" data-close>Selesai</button><a class="btn" href="#/riwayat" data-close>Lihat transaksi</a></div>`);
        CP.bumpEpoch(); CP.refresh(true).then(function () { CP.rerender(); });
      }).catch(function (e) {
        res.root.querySelector('[data-close]').hidden = false;
        res.root.querySelector('h2').textContent = 'Setoran belum tersimpan';
        res.set(html`<div class="note err">${raw(ic('triangle-alert', 18))}<span>${CP.errMsg(e)}</span></div><p class="small muted">Data yang Anda isi masih aman di layar. Periksa koneksi, lalu coba simpan lagi — tidak akan tercatat ganda.</p><button type="button" class="btn block" data-close>Mengerti</button>`);
      });
    });
  };

  /* ---------- Persetujuan ---------- */
  var PT = { tab: 'Menunggu', q: '' };
  function pList() { return CP.boot.admin.pengajuan; }
  function minimal() { return +((CP.boot.sekolah && CP.boot.sekolah.saldo_minimal) || 0); }
  function kurang(p) { return p.nominal > p.saldo || p.saldo - p.nominal < minimal(); }
  function pCards() {
    var q = PT.q.toLowerCase(), list = pList().filter(function (p) { return p.status === PT.tab && (!q || (p.nama + ' ' + p.kelas + ' ' + p.alasan).toLowerCase().indexOf(q) > -1); });
    if (!list.length) return html`<div class="empty card" style="grid-column:1/-1"><span class="ibox">${raw(ic('circle-check', 24))}</span><b>${PT.tab === 'Menunggu' ? 'Tidak ada pengajuan menunggu' : 'Tidak ada data'}</b><span class="small">${PT.q ? 'Coba kata kunci lain.' : ''}</span></div>`;
    return list.map(function (p) {
      return html`<div class="card" data-p="${p.id}" style="display:flex;flex-direction:column;gap:12px"><div class="row"><span class="av sq" style="width:48px;height:48px">${CP.initials(p.panggilan)}</span><div class="grow" style="min-width:0"><b class="clip" style="display:block">${p.nama}</b><span class="small muted clip" style="display:block">Kelas ${p.kelas} • Wali: ${p.ortu || '—'}</span></div>${CP.statusPill(p.status)}</div>
        <div class="mint-box"><div class="row between small muted"><span>Nominal Penarikan</span><span>${CP.waktu(p.tgl)}</span></div><div style="font-size:26px;font-weight:700;letter-spacing:-.02em" class="tnum">${CP.rp(p.nominal)}</div><div class="row small" style="gap:8px;margin-top:4px">${raw(ic('file-text', 16))}<span class="clip">${p.alasan || 'Tanpa alasan'}</span></div></div>
        <div class="small">Saldo saat ini: <b class="tnum">${CP.rp(p.saldo)}</b>${p.status !== 'Menunggu' && p.oleh ? html` • oleh ${p.oleh}${p.tglProses ? ', ' + CP.waktu(p.tglProses) : ''}` : ''}</div>
        ${p.status === 'Menunggu' && kurang(p) ? html`<div class="note warn">${raw(ic('triangle-alert', 16))}<span>${p.nominal > p.saldo ? 'Saldo sekarang lebih kecil dari pengajuan.' : 'Setelah penarikan, saldo di bawah batas minimal ' + CP.rp(minimal()) + '.'} Pengajuan ini tidak dapat disetujui — tolak dan minta orang tua mengajukan ulang.</span></div>` : ''}
        ${p.status === 'Ditolak' && p.catatan ? html`<div class="note err">${raw(ic('info', 16))}<span>${p.catatan}</span></div>` : ''}
        ${p.status === 'Menunggu' ? html`<div class="actions" style="margin-top:auto"><button type="button" class="btn danger" data-act="ptolak" data-id="${p.id}">${raw(ic('x', 18))}Tolak</button><button type="button" class="btn" data-act="psetuju" data-id="${p.id}" ${kurang(p) ? 'disabled' : ''}>${raw(ic('check', 18))}Setujui</button></div>` : ''}</div>`;
    });
  }
  CP.views.persetujuan = {
    live: false,
    render: function () {
      var l = pList(), cnt = function (s) { return l.filter(function (p) { return p.status === s; }).length; };
      var tunggu = l.filter(function (p) { return p.status === 'Menunggu'; }), tt = tunggu.reduce(function (a, p) { return a + p.nominal; }, 0);
      var bln = CP.today().slice(0, 7), ok = l.filter(function (p) { return p.status === 'Disetujui' && String(p.tgl).slice(0, 7) === bln; }), okT = ok.reduce(function (a, p) { return a + p.nominal; }, 0);
      return html`<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))"><div class="hero"><div class="row between"><div><div class="eyebrow" style="color:rgba(255,255,255,.8)">Menunggu persetujuan</div><div class="big" style="margin-top:4px">${CP.rp(tt)}</div></div><span class="ibox dark">${raw(ic('wallet', 22))}</span></div><div class="row between wrap" style="margin-top:14px"><span class="pill" style="background:rgba(255,255,255,.18);color:#fff">${tunggu.length} Pengajuan Aktif</span><span class="small" style="color:rgba(255,255,255,.8)">${tunggu.length ? 'Perlu tindakan bendahara' : 'Semua sudah diproses'}</span></div></div>
        <div class="card stat"><div class="row between"><span class="muted">Disetujui bulan ini</span><span class="ibox in">${raw(ic('circle-check', 22))}</span></div><div class="v">${CP.rp(okT)}</div><div class="small muted">${ok.length} penarikan selesai</div></div></div>
        <div class="card" style="padding:12px;background:var(--mint)"><div class="row wrap" style="gap:10px"><div class="chips grow" role="tablist" aria-label="Status pengajuan">${['Menunggu', 'Disetujui', 'Ditolak'].map(function (s) { return html`<button type="button" class="chip" role="tab" data-act="ptab" data-v="${s}" aria-pressed="${PT.tab === s}" aria-selected="${PT.tab === s}">${s} (${cnt(s)})</button>`; })}</div>
          <div class="inp-wrap" style="min-width:200px;flex:1;max-width:340px">${raw(ic('search', 20))}<input class="inp" id="pq" type="search" placeholder="Cari siswa atau kelas…" value="${PT.q}" style="background:#fff" aria-label="Cari pengajuan"></div></div></div>
        <div class="cards-g" id="pgrid">${pCards()}</div>`;
    },
    mount: function (root) { var q = $('#pq', root); q.addEventListener('input', CP.debounce(function () { PT.q = q.value.trim(); $('#pgrid').innerHTML = CP.str(pCards()); }, 120)); },
    update: function () { if (!$('.scrim')) CP.rerender(); }
  };
  CP.act.ptab = function (el) { PT.tab = el.dataset.v; CP.rerender(); };
  /* Persetujuan TIDAK lagi "pura-pura berhasil": tombol menunggu jawaban server; bila ditolak sistem (mis. saldo sudah berkurang),
     pesannya tampil jelas di dalam lembar dan bendahara dapat langsung menolak pengajuan itu. */
  function byId(id) { return pList().filter(function (p) { return p.id === id; })[0]; }
  function selesaiProses(sh, msg) { sh.close(); CP.toast(msg); CP.bumpEpoch(); return CP.refresh(true).then(function () { CP.rerender(); CP.updateChrome(); }); }
  CP.act.psetuju = function (el) {
    var p = byId(el.dataset.id); if (!p) return;
    var sisa = p.saldo - p.nominal, reqId = CP.reqId();
    var sh = CP.sheet('Setujui penarikan?', html`<div class="mint-box"><dl class="kv"><dt>Siswa</dt><dd>${p.nama} (${p.kelas})</dd><dt>Nominal</dt><dd class="tnum"><b>${CP.rp(p.nominal)}</b></dd><dt>Saldo sekarang</dt><dd class="tnum">${CP.rp(p.saldo)}</dd><dt>Saldo sesudah</dt><dd class="tnum">${CP.rp(sisa)}</dd></dl></div>
      <p class="small muted">Setelah disetujui, sistem mencatat penarikan dan kwitansi. Serahkan uang tunai kepada orang tua.</p>
      <div id="pserr"></div><div class="actions"><button type="button" class="btn sec" data-close>Batal</button><button type="button" class="btn" data-go>${raw(ic('check', 18))}Ya, setujui</button></div>`);
    $('[data-go]', sh.el).addEventListener('click', function (e) {
      var btn = e.currentTarget; CP.busy(btn, true); $('#pserr', sh.el).innerHTML = '';
      CP.write('prosesPengajuan', { id: p.id, aksi: 'setujui', reqId: reqId }).then(function () { return selesaiProses(sh, 'Penarikan disetujui'); }).catch(function (er) {
        CP.busy(btn, false);
        var tolakLagi = er.code === 'SALDO' || /Tolak pengajuan|tidak terdaftar|berstatus/.test(er.message || '');
        $('#pserr', sh.el).innerHTML = CP.str(html`<div class="note err" style="margin-bottom:10px">${raw(ic('triangle-alert', 18))}<span>${CP.errMsg(er)}</span></div>${tolakLagi ? html`<button type="button" class="btn danger block" data-tolak style="margin-bottom:10px">${raw(ic('x', 18))}Tolak pengajuan ini</button>` : ''}`);
        var tb = $('[data-tolak]', sh.el); if (tb) tb.addEventListener('click', function () { sh.close(); tolakSheet(p, 'Saldo tidak mencukupi / berubah sejak diajukan. Silakan ajukan ulang dengan nominal yang sesuai.'); });
        CP.bumpEpoch(); CP.refresh(true).then(function () { /* kartu di belakang ikut memperlihatkan saldo terbaru */ if (!$('.scrim')) CP.rerender(); }).catch(function () { });
      });
    });
  };
  function tolakSheet(p, prefill) {
    var reqId = CP.reqId();
    var sh = CP.sheet('Tolak pengajuan', html`<p class="muted small">Pengajuan ${CP.rp(p.nominal)} dari ${p.nama} (${p.kelas}). Alasan akan terlihat oleh orang tua.</p><form class="form" id="tf" novalidate><div class="field"><label for="tc">Alasan penolakan (wajib)</label><textarea class="inp" id="tc" maxlength="200" placeholder="Contoh: tabungan masih dibutuhkan untuk biaya sekolah" autofocus>${prefill || ''}</textarea><span class="err" id="tce" role="alert"></span></div><button class="btn solid-danger block" type="submit">Tolak pengajuan</button></form>`);
    $('#tf', sh.el).addEventListener('submit', function (e) {
      e.preventDefault(); var c = $('#tc', sh.el).value.trim(), er = $('#tce', sh.el), btn = $('button[type=submit]', sh.el);
      if (c.length < 3) { er.textContent = 'Tulis alasan penolakan (minimal 3 huruf).'; return; }
      CP.busy(btn, true); er.textContent = '';
      CP.write('prosesPengajuan', { id: p.id, aksi: 'tolak', catatan: c, reqId: reqId }).then(function () { return selesaiProses(sh, 'Pengajuan ditolak'); }).catch(function (er2) {
        CP.busy(btn, false); er.textContent = CP.errMsg(er2);
        if (/sudah/i.test(CP.errMsg(er2))) { CP.bumpEpoch(); CP.refresh(true); }
      });
    });
  }
  CP.act.ptolak = function (el) { var p = byId(el.dataset.id); if (p) tolakSheet(p, ''); };
})();
