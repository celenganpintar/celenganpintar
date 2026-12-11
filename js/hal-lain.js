/* Layar: Pinjaman, Penabung Terbanyak, Riwayat, Laporan, Pengaturan & Reset Data. */
'use strict';

/* ==================== PINJAMAN ==================== */
function formPinjaman() {
  var req = idReq();
  Lembar.buka({
    judul: 'Pinjaman Baru',
    html: '<p class="redup kecil">Kas Tersedia: <b>' + rp(Store.h().kas) + '</b>. Pinjaman mengurangi kas, saldo siswa tidak berubah.</p>' +
      '<div class="isian"><label for="pjNama">Nama peminjam</label><input id="pjNama" maxlength="60" autocomplete="off" autofocus></div>' +
      '<div class="dua"><div class="isian"><label for="pjNom">Nominal (Rp)</label><input id="pjNom" inputmode="numeric" autocomplete="off" placeholder="0"></div>' +
      '<div class="isian"><label for="pjTgl">Tanggal</label><input id="pjTgl" type="date" max="' + hariIni() + '" value="' + hariIni() + '"></div></div>' +
      '<div class="isian"><label for="pjCat">Catatan (opsional)</label><input id="pjCat" maxlength="120" autocomplete="off"></div>' +
      '<p class="galat" role="alert"></p>' + htmlTahan('Tahan untuk Simpan Pinjaman', 'utama', 'pjSimpan'),
    pasang: function (isi) {
      var gal = $('.galat', isi), btn = $('#pjSimpan', isi);
      function periksa() {
        var n = bacaNominal($('#pjNom', isi)), kas = Store.h().kas;
        var a = !navigator.onLine && !MODE_DEMO ? 'Tidak ada koneksi internet.' : n > kas ? 'Melebihi Kas Tersedia (' + rp(kas) + ').' : '';
        gal.textContent = a;
        btn.disabled = !n || !!a || $('#pjNama', isi).value.trim().length < 2;
      }
      pasangNominal($('#pjNom', isi), periksa);
      $('#pjNama', isi).addEventListener('input', periksa);
      periksa();
      pasangTahan(btn, function () {
        var p = { idReq: req, nama: $('#pjNama', isi).value, nominal: bacaNominal($('#pjNom', isi)), tanggal: $('#pjTgl', isi).value, catatan: $('#pjCat', isi).value };
        var janji;
        try { janji = Store.catat('simpanPinjaman', p).janji; } catch (e) { gal.textContent = e.message; return; }
        Lembar.tutup(function () {
          (function lembar(j) {
            App.hasilSimpan({ judul: 'Pinjaman', nilai: p.nominal, nama: p.nama, saldoLabel: 'Kas Tersedia sekarang', saldo: function () { return Store.h().kas; }, janji: j, ulang: function () { lembar(Store.tulis('simpanPinjaman', p)); } });
          })(janji);
        });
      });
    }
  });
}
function formKembali(pinjamanId) {
  var db = Store.lihat(), p = db.pinjaman.filter(function (x) { return x.id === pinjamanId; })[0];
  if (!p) return;
  var sisa = Store.h().pinjaman[p.id].sisa, req = idReq();
  Lembar.buka({
    judul: 'Catat Pengembalian',
    html: '<table class="tabel-ringkas"><tbody><tr><td>Peminjam</td><td>' + esc(p.nama) + '</td></tr><tr><td>Sisa pinjaman</td><td>' + rp(sisa) + '</td></tr></tbody></table>' +
      '<div class="dua"><div class="isian"><label for="kbNom">Nominal (Rp)</label><input id="kbNom" inputmode="numeric" autocomplete="off" placeholder="0" autofocus></div>' +
      '<div class="isian"><label for="kbTgl">Tanggal</label><input id="kbTgl" type="date" min="' + esc(p.tanggal) + '" max="' + hariIni() + '" value="' + hariIni() + '"></div></div>' +
      '<button type="button" class="tombol-kecil" id="kbLunas" style="justify-self:start">Lunasi semua (' + rp(sisa) + ')</button>' +
      '<p class="galat" role="alert"></p>' + htmlTahan('Tahan untuk Simpan', 'utama', 'kbSimpan'),
    pasang: function (isi) {
      var gal = $('.galat', isi), btn = $('#kbSimpan', isi), inp = $('#kbNom', isi);
      function periksa() {
        var n = bacaNominal(inp);
        var a = !navigator.onLine && !MODE_DEMO ? 'Tidak ada koneksi internet.' : n > sisa ? 'Melebihi sisa pinjaman.' : '';
        gal.textContent = a; btn.disabled = !n || !!a;
      }
      pasangNominal(inp, periksa); periksa();
      $('#kbLunas', isi).addEventListener('click', function () { inp.value = titikRibuan(sisa); periksa(); });
      pasangTahan(btn, function () {
        var data = { idReq: req, pinjamanId: p.id, nominal: bacaNominal(inp), tanggal: $('#kbTgl', isi).value };
        var janji;
        try { janji = Store.catat('simpanPengembalian', data).janji; } catch (e) { gal.textContent = e.message; return; }
        Lembar.tutup(function () {
          (function lembar(j) {
            App.hasilSimpan({ judul: 'Pengembalian', nilai: data.nominal, nama: p.nama, saldoLabel: 'Sisa pinjaman ' + p.nama, saldo: function () { return Store.h().pinjaman[p.id].sisa; }, janji: j, ulang: function () { lembar(Store.tulis('simpanPengembalian', data)); } });
          })(janji);
        });
      });
    }
  });
}
function lembarPinjaman(id) {
  var db = Store.lihat(), p = db.pinjaman.filter(function (x) { return x.id === id; })[0];
  if (!p) return;
  var st = Store.h().pinjaman[p.id];
  var riwayat = db.pengembalian.filter(function (k) { return k.pinjamanId === id; }).sort(urutTerbaru);
  Lembar.buka({
    judul: p.nama,
    html: '<table class="tabel-ringkas"><tbody><tr><td>Dipinjam</td><td>' + rp(p.nominal) + '</td></tr><tr><td>Dikembalikan</td><td>' + rp(st.kembali) + '</td></tr><tr><td>Sisa</td><td>' + rp(st.sisa) + '</td></tr><tr><td>Status</td><td>' + st.status + '</td></tr></tbody></table>' +
      '<div class="seksi"><h2>Riwayat pengembalian</h2></div><div class="daftar">' + (riwayat.length ? riwayat.map(function (k) {
        var batal = k.status === 'BATAL';
        return '<div class="butir' + (batal ? ' dibatalkan' : '') + '"><span class="tumbuh"><b class="uang">' + rp(k.nominal) + '</b><small>' + Logika.tglIndo(k.tanggal) + (batal ? ' · dibatalkan' : '') + '</small></span>' +
          (batal || k.tertunda ? '' : '<button type="button" class="tombol-kecil bahaya" data-batal-k="' + esc(k.id) + '">Batalkan</button>') + '</div>';
      }).join('') : '<p class="redup kecil">Belum ada pengembalian.</p>') + '</div>' +
      (st.status === 'BATAL' ? '' : '<details><summary class="tombol penuh">' + ikon('pencil') + 'Koreksi pinjaman</summary><form class="tumpuk" style="margin-top:12px" novalidate>' +
        '<div class="isian"><label for="upNama">Nama peminjam</label><input id="upNama" maxlength="60" value="' + esc(p.nama) + '"></div>' +
        '<div class="dua"><div class="isian"><label for="upNom">Nominal (Rp)</label><input id="upNom" inputmode="numeric" value="' + titikRibuan(p.nominal) + '"></div><div class="isian"><label for="upTgl">Tanggal</label><input id="upTgl" type="date" max="' + hariIni() + '" value="' + esc(p.tanggal) + '"></div></div>' +
        '<div class="isian"><label for="upCat">Catatan</label><input id="upCat" maxlength="120" value="' + esc(p.catatan) + '"></div>' +
        '<button type="submit" class="tombol utama penuh">Simpan Koreksi</button>' + htmlTahan('Tahan untuk Batalkan Pinjaman', 'bahaya', 'upBatal') + '</form></details>') +
      '<p class="galat" role="alert"></p>',
    pasang: function (isi) {
      var gal = $('.galat', isi), sibuk = false;
      function jalan(op, data, pesan) {
        if (sibuk) return;
        sibuk = true; gal.textContent = 'Menyimpan…';
        Store.tulis(op, data).then(function () { notif(pesan, 'ok'); if (isi.isConnected) Lembar.tutup(); },
          function (e) { sibuk = false; gal.textContent = e.message; gal.scrollIntoView({ block: 'nearest' }); Gerak.goyang(gal); });
      }
      $$('[data-batal-k]', isi).forEach(function (b) {
        b.addEventListener('click', function () {
          if (b.dataset.yakin) return jalan('batalPengembalian', { id: b.getAttribute('data-batal-k') }, 'Pengembalian dibatalkan.');
          b.dataset.yakin = '1'; b.textContent = 'Yakin? Ketuk lagi';
          setTimeout(function () { delete b.dataset.yakin; b.textContent = 'Batalkan'; }, 3000);
        });
      });
      var form = $('form', isi);
      if (!form) return;
      pasangNominal($('#upNom', isi));
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        jalan('ubahPinjaman', { id: p.id, nama: $('#upNama', isi).value, nominal: bacaNominal($('#upNom', isi)), tanggal: $('#upTgl', isi).value, catatan: $('#upCat', isi).value }, 'Pinjaman dikoreksi.');
      });
      pasangTahan($('#upBatal', isi), function () { jalan('batalPinjaman', { id: p.id }, 'Pinjaman dibatalkan.'); }, 900);
    }
  });
}
var PinjamIngat = { tab: 'pinjaman', saring: 'BELUM LUNAS' };
Halaman.pinjaman = {
  buat: function (el, arg, q) {
    var S = PinjamIngat;
    if (q.aksi === 'kembali') { S.tab = 'pinjaman'; S.saring = 'BELUM LUNAS'; }
    el.innerHTML = '<div class="tumpuk"><header class="kepala" style="margin:0">' + tombolKembali() + '<div class="tumbuh"><h1>Pinjaman Kas</h1><p>Pinjam &amp; pengembalian</p></div><button type="button" class="bulat lime" id="baru" aria-label="Pinjaman baru">' + ikon('plus') + '</button></header>' +
      '<section class="sorot lime" data-muncul><span class="label">Sisa Pinjaman</span><span class="besar angka" id="sisa"></span><hr><span class="label">Kas Tersedia</span><span class="sedang angka" id="kas"></span></section>' +
      '<div class="segmen" role="group" aria-label="Tampilan"><button type="button" data-tab="pinjaman">Pinjaman</button><button type="button" data-tab="pengembalian">Pengembalian</button></div>' +
      '<div class="segmen" id="saring" style="--n:3" role="group" aria-label="Saring status"><button type="button" data-saring="BELUM LUNAS">Belum Lunas</button><button type="button" data-saring="LUNAS">Lunas</button><button type="button" data-saring="">Semua</button></div>' +
      '<div class="daftar" id="hasil"></div></div>';
    function perbarui() {
      var db = Store.lihat(), h = Store.h(), wadah = $('#hasil', el);
      $('#sisa', el).innerHTML = uang(h.sisaPinjaman); $('#kas', el).innerHTML = uang(h.kas);
      $$('[data-tab]', el).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.tab === S.tab); });
      $$('[data-saring]', el).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.saring === S.saring); });
      $('#saring', el).hidden = S.tab !== 'pinjaman';
      if (S.tab === 'pengembalian') {
        var nama = {}; db.pinjaman.forEach(function (p) { nama[p.id] = p.nama; });
        var k = db.pengembalian.slice().sort(urutTerbaru);
        wadah.innerHTML = k.length ? k.map(function (x) {
          var batal = x.status === 'BATAL';
          return '<button type="button" class="butir' + (batal ? ' dibatalkan' : '') + (x.tertunda ? ' tertunda' : '') + '" data-pj="' + esc(x.pinjamanId) + '"><span class="ikon-kotak ' + (batal ? 'batal' : '') + '">' + ikon(batal ? 'ban' : 'undo-2') + '</span><span class="tumbuh"><b class="dua-baris">' + esc(nama[x.pinjamanId] || '-') + '</b><small>' + Logika.tglIndo(x.tanggal) + '</small></span><span class="kanan">' + uang(x.nominal) + (batal ? '<span class="pil bad">Batal</span>' : '') + '</span></button>';
        }).join('') : htmlKosong('Belum ada pengembalian.');
        return;
      }
      var a = db.pinjaman.filter(function (p) { var s = h.pinjaman[p.id].status; return !S.saring || s === S.saring; }).sort(urutTerbaru);
      wadah.innerHTML = a.length ? a.map(function (p) {
        var st = h.pinjaman[p.id], persen = p.nominal ? Math.min(100, Math.round(st.kembali / p.nominal * 100)) : 0;
        var pil = st.status === 'LUNAS' ? 'ok' : st.status === 'BATAL' ? 'bad' : 'warn';
        return '<article class="kartu tumpuk" style="gap:10px' + (p.tertunda ? ';border-style:dashed;border-color:var(--warn)' : '') + '" data-muncul>' +
          '<div class="baris antara" style="align-items:flex-start"><div class="tumbuh"><b class="dua-baris" style="line-height:1.3">' + esc(p.nama) + '</b><small class="redup kecil">' + Logika.tglIndo(p.tanggal) + (p.catatan ? ' · ' + esc(p.catatan) : '') + '</small></div><span class="pil ' + pil + '">' + (p.tertunda ? 'Menyimpan…' : st.status === 'BELUM LUNAS' ? 'Belum Lunas' : st.status === 'LUNAS' ? 'Lunas' : 'Batal') + '</span></div>' +
          '<div class="baris antara"><span><small class="redup kecil" style="display:block">Pinjaman</small><b>' + uang(p.nominal) + '</b></span><span style="text-align:right"><small class="redup kecil" style="display:block">Sisa</small><b style="color:var(--lime)">' + uang(st.sisa) + '</b></span></div>' +
          '<div class="maju" role="progressbar" aria-label="Sudah dikembalikan" aria-valuenow="' + persen + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + persen + '%"></i></div>' +
          (p.tertunda ? '' : '<div class="' + (st.status === 'BELUM LUNAS' ? 'dua' : 'tumpuk') + '">' + (st.status === 'BELUM LUNAS' ? '<button type="button" class="tombol utama" data-kembali-pj="' + esc(p.id) + '">Kembalikan</button>' : '') + '<button type="button" class="tombol" data-pj="' + esc(p.id) + '">Rincian</button></div>') + '</article>';
      }).join('') : htmlKosong(S.saring === 'BELUM LUNAS' ? 'Tidak ada pinjaman yang belum lunas.' : 'Belum ada pinjaman.');
      requestAnimationFrame(function () { muatkan($('#sisa', el)); });
    }
    perbarui();
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.tab) { S.tab = b.dataset.tab; perbarui(); }
      else if (b.dataset.saring !== undefined) { S.saring = b.dataset.saring; perbarui(); }
      else if (b.id === 'baru') formPinjaman();
      else if (b.dataset.kembaliPj) formKembali(b.dataset.kembaliPj);
      else if (b.dataset.pj) lembarPinjaman(b.dataset.pj);
    });
    if (q.aksi) {
      history.replaceState(null, '', '#/pinjaman');
      if (q.aksi === 'pinjam') setTimeout(formPinjaman, 0);
      else if (!Store.h().pinjamanAktif) setTimeout(function () { notif('Tidak ada pinjaman yang perlu dikembalikan.'); }, 0);
      else if (Store.h().pinjamanAktif === 1) setTimeout(function () { var h = Store.h(); formKembali(Store.lihat().pinjaman.filter(function (p) { return h.pinjaman[p.id].sisa > 0; })[0].id); }, 0);
      else setTimeout(function () { notif('Pilih pinjaman lalu tekan Kembalikan.'); }, 0);
    }
    return { perbarui: perbarui };
  }
};

/* ==================== PENABUNG TERBANYAK ==================== */
var PeringkatIngat = { kelas: 0 };
Halaman.penabung = {
  buat: function (el) {
    var S = PeringkatIngat;
    el.innerHTML = '<div class="tumpuk"><header class="kepala" style="margin:0">' + tombolKembali() + '<div class="tumbuh"><h1>Penabung Terbanyak</h1><p>Urut berdasarkan total setoran</p></div></header>' +
      htmlSaringKelas(S.kelas) + '<div id="hasil" class="tumpuk" style="gap:10px"></div></div>';
    function perbarui() {
      var a = Logika.topPenabung(Store.lihat(), S.kelas, Store.h()), wadah = $('#hasil', el);
      if (!a.length) { wadah.innerHTML = htmlKosong('Belum ada setoran' + (S.kelas ? ' di kelas ' + S.kelas : '') + '.'); return; }
      var j = a[0];
      var html = '<a class="sorot lime" href="#/siswa/' + esc(j.id) + '" data-muncul style="display:block"><div class="baris"><span class="mata" style="width:48px;height:48px">' + ikon('award') + '</span><div class="tumbuh"><span class="pil">Juara 1 · Kelas ' + j.kelas + '</span><b class="dua-baris" style="font-size:21px;line-height:1.3">' + esc(j.nama) + '</b></div></div><hr>' +
        '<span class="label">Total setoran</span><span class="besar angka">' + uang(j.totalSetor) + '</span><span class="label">Saldo saat ini: ' + uang(j.saldo) + '</span></a>';
      if (a.length > 1) html += '<div class="juara">' + a.slice(1, 3).map(function (x, i) {
        return '<a class="kartu" href="#/siswa/' + esc(x.id) + '" data-muncul><span class="no">' + (i + 2) + '</span><span class="nm dua-baris">' + esc(x.nama) + '</span><small class="redup kecil">Kelas ' + x.kelas + ' · Total setoran</small><b class="uang">' + (Privasi.sembunyi ? 'Rp ••••••' : rp(x.totalSetor)) + '</b><small class="redup kecil">Saldo: ' + uang(x.saldo) + '</small></a>';
      }).join('') + '</div>';
      if (a.length > 3) html += '<div class="seksi"><h2>Peringkat lainnya</h2><span class="redup kecil">' + a.length + ' siswa</span></div><div class="daftar" id="lain"></div>';
      wadah.innerHTML = html;
      if (a.length > 3) daftarBertahap($('#lain', wadah), a.slice(3), function (x, i) {
        return '<a class="butir" href="#/siswa/' + esc(x.id) + '" data-muncul><b class="redup" style="width:26px;text-align:center;flex:none">' + (i + 4) + '</b><span class="tumbuh"><b class="dua-baris">' + esc(x.nama) + '</b><small class="potong">Kelas ' + x.kelas + ' · Saldo ' + (Privasi.sembunyi ? '•••' : rp(x.saldo)) + '</small></span><span class="kanan">' + uang(x.totalSetor).replace('class="uang', 'class="uang masuk') + '<small>Total setoran</small></span></a>';
      }, 30);
      requestAnimationFrame(function () { muatkan($('.sorot .besar', wadah)); $$('.juara .uang', wadah).forEach(muatkan); });
    }
    perbarui();
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-kelas]');
      if (b) { S.kelas = Number(b.dataset.kelas); tekanSaring(el, b); var w = $('#lain', el); if (w) w._tampil = 0; perbarui(); Gerak.muncul(el); }
    });
    return { perbarui: perbarui };
  }
};

/* ==================== RIWAYAT & KOREKSI ==================== */
var RiwayatIngat = { jenis: '', kelas: 0, siswaId: '', dari: '', sampai: '' };
Halaman.riwayat = {
  tab: 'riwayat',
  buat: function (el) {
    var S = RiwayatIngat;
    el.innerHTML = '<div class="tumpuk" style="gap:10px"><header class="kepala" style="margin:0"><div class="tumbuh"><h1>Riwayat &amp; Koreksi</h1><p>Ketuk transaksi untuk memperbaiki</p></div><button type="button" class="bulat" id="saring" aria-label="Saring riwayat">' + ikon('sliders-horizontal') + '</button></header>' +
      '<div class="segmen" style="--n:3" role="group" aria-label="Jenis"><button type="button" data-jenis="">Semua</button><button type="button" data-jenis="SETORAN">Setoran</button><button type="button" data-jenis="PENGAMBILAN">Ambil</button></div>' +
      '<div class="chips" id="aktif"></div><p class="kecil redup" id="jumlah"></p><div class="daftar" id="hasil"></div></div>';
    function perbarui() {
      var a = Logika.riwayat(Store.lihat(), S), wadah = $('#hasil', el);
      $$('[data-jenis]', el).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.jenis === S.jenis); });
      var chip = [];
      if (S.kelas) chip.push(['kelas', 'Kelas ' + S.kelas]);
      if (S.siswaId) chip.push(['siswaId', (Store.siswa(S.siswaId) || {}).nama || 'Siswa']);
      if (S.dari) chip.push(['dari', 'Dari ' + Logika.tglIndo(S.dari)]);
      if (S.sampai) chip.push(['sampai', 'Sampai ' + Logika.tglIndo(S.sampai)]);
      $('#aktif', el).innerHTML = chip.map(function (c) { return '<button type="button" class="tombol-kecil" data-hapus="' + c[0] + '" aria-label="Hapus saringan ' + esc(c[1]) + '"><span class="potong" style="max-width:210px">' + esc(c[1]) + '</span>' + ikon('x') + '</button>'; }).join('');
      $('#aktif', el).hidden = !chip.length;
      var masuk = 0, keluar = 0;
      a.forEach(function (t) { if (t.status !== 'AKTIF') return; if (t.jenis === 'SETORAN') masuk += t.nominal; else keluar += t.nominal; });
      $('#jumlah', el).innerHTML = a.length + ' transaksi · masuk ' + uang(masuk) + ' · keluar ' + uang(keluar);
      $('#jumlah', el).querySelectorAll('.uang').forEach(function (u, i) { u.classList.add(i ? 'keluar' : 'masuk'); });
      if (!a.length) { if (wadah._pengamat) wadah._pengamat.disconnect(); wadah.innerHTML = htmlKosong('Tidak ada transaksi.'); return; }
      daftarBertahap(wadah, a, function (t, i, sebelum) {
        var grup = !sebelum || sebelum.tanggal !== t.tanggal ? '<h2 class="tgl-grup">' + (labelTanggal(t.tanggal) === Logika.tglIndo(t.tanggal) ? '' : labelTanggal(t.tanggal) + ' · ') + Logika.tglIndo(t.tanggal) + '</h2>' : '';
        return grup + barisTransaksi(t);
      }, 40);
    }
    function bukaSaring() {
      var db = Store.lihat();
      var opsiSiswa = function (k) {
        return '<option value="">Semua siswa</option>' + db.siswa.filter(function (s) { return !k || s.kelas === k; }).sort(function (a, b) { return a.nama.localeCompare(b.nama, 'id'); })
          .map(function (s) { return '<option value="' + esc(s.id) + '"' + (s.id === S.siswaId ? ' selected' : '') + '>' + esc(s.nama) + ' (' + s.kelas + ')</option>'; }).join('');
      };
      Lembar.buka({
        judul: 'Saring Riwayat',
        html: '<div class="isian"><label for="rKelas">Kelas</label><select id="rKelas"><option value="0">Semua kelas</option>' + [1, 2, 3, 4, 5, 6].map(function (k) { return '<option value="' + k + '"' + (S.kelas === k ? ' selected' : '') + '>Kelas ' + k + '</option>'; }).join('') + '</select></div>' +
          '<div class="isian"><label for="rSiswa">Siswa</label><select id="rSiswa">' + opsiSiswa(S.kelas) + '</select></div>' +
          '<div class="dua"><div class="isian"><label for="rDari">Dari tanggal</label><input type="date" id="rDari" value="' + esc(S.dari) + '"></div><div class="isian"><label for="rSampai">Sampai tanggal</label><input type="date" id="rSampai" value="' + esc(S.sampai) + '"></div></div>' +
          '<div class="dua"><button type="button" class="tombol" id="rBersih">Bersihkan</button><button type="button" class="tombol utama" id="rPakai">Terapkan</button></div>',
        pasang: function (isi) {
          $('#rKelas', isi).addEventListener('change', function () { $('#rSiswa', isi).innerHTML = opsiSiswa(Number(this.value)); });
          function pakai(kosong) {
            S.kelas = kosong ? 0 : Number($('#rKelas', isi).value);
            S.siswaId = kosong ? '' : $('#rSiswa', isi).value;
            S.dari = kosong ? '' : $('#rDari', isi).value;
            S.sampai = kosong ? '' : $('#rSampai', isi).value;
            $('#hasil', el)._tampil = 0; perbarui(); Lembar.tutup();
          }
          $('#rPakai', isi).addEventListener('click', function () { pakai(false); });
          $('#rBersih', isi).addEventListener('click', function () { pakai(true); });
        }
      });
    }
    perbarui();
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.jenis !== undefined) { S.jenis = b.dataset.jenis; $('#hasil', el)._tampil = 0; perbarui(); }
      else if (b.id === 'saring') bukaSaring();
      else if (b.dataset.hapus) { S[b.dataset.hapus] = b.dataset.hapus === 'kelas' ? 0 : ''; $('#hasil', el)._tampil = 0; perbarui(); }
    });
    return { perbarui: perbarui };
  }
};

/* ==================== LAPORAN ==================== */
var LaporanIngat = { kelas: 1, dari: '', sampai: '', cari: '' };
Halaman.laporan = {
  tab: 'laporan',
  buat: function (el) {
    var S = LaporanIngat, t = hariIni();
    if (!S.dari) { S.dari = t.slice(0, 8) + '01'; S.sampai = t; }
    el.innerHTML = '<div class="tumpuk"><header class="kepala" style="margin:0"><div class="tumbuh"><h1>Laporan Tabungan</h1><p>Rekap per kelas dan periode</p></div><span class="pil lime-pil" id="ta"></span></header>' +
      '<div class="kartu tumpuk" style="gap:10px"><div class="isian"><label for="lKelas">Kelas</label><select id="lKelas">' + [1, 2, 3, 4, 5, 6].map(function (k) { return '<option value="' + k + '">Kelas ' + k + '</option>'; }).join('') + '</select></div>' +
      '<div class="dua"><div class="isian"><label for="lDari">Dari tanggal</label><input type="date" id="lDari"></div><div class="isian"><label for="lSampai">Sampai tanggal</label><input type="date" id="lSampai"></div></div>' +
      '<div class="chips"><button type="button" class="tombol-kecil" data-p="ini">Bulan ini</button><button type="button" class="tombol-kecil" data-p="lalu">Bulan lalu</button><button type="button" class="tombol-kecil" data-p="semester">Semester ini</button></div></div>' +
      '<div class="cari">' + ikon('search') + '<input type="search" id="lCari" placeholder="Cari nama di rekap…" aria-label="Cari nama di rekap" autocomplete="off"></div>' +
      '<div id="pratinjau"></div>' +
      '<button type="button" class="tombol utama penuh" id="cetakBtn">' + ikon('printer') + 'Cetak / Simpan PDF</button></div>';
    $('#lKelas', el).value = S.kelas; $('#lCari', el).value = S.cari;
    function data() {
      try { return Logika.laporanKelas(Store.lihat(), S); } catch (e) { return { galat: e.message }; }
    }
    function empat(x, tebal) {
      var kol = [['Awal', x.awal, ''], ['Setor', x.setor, 'masuk'], ['Ambil', x.ambil, 'keluar'], ['Saldo', x.akhir, '']];
      return '<div class="angka4">' + kol.map(function (k) { return '<span><em>' + k[0] + '</em><b class="angka ' + (k[1] ? k[2] : '') + '"' + (tebal || k[0] === 'Saldo' ? ' style="font-weight:800"' : '') + '>' + polos(k[1]) + '</b></span>'; }).join('') + '</div>';
    }
    function perbarui() {
      var d = data(), w = $('#pratinjau', el);
      $('#lDari', el).value = S.dari; $('#lSampai', el).value = S.sampai;
      $('#ta', el).textContent = 'TA ' + (Store.lihat().pengaturan.TahunAjaran || '-');
      $('#cetakBtn', el).disabled = !!d.galat || !d.baris.length;
      if (d.galat) { w.innerHTML = '<p class="galat">' + esc(d.galat) + '</p>'; return; }
      var cari = S.cari.toLowerCase();
      var baris = d.baris.filter(function (b) { return !cari || b.nama.toLowerCase().indexOf(cari) > -1; });
      w.innerHTML = d.baris.length ? '<div class="rekap" data-muncul><div class="rekap-kepala"><div class="tumbuh"><b>Kelas ' + d.kelas + '</b><small class="redup kecil" style="display:block">' + Logika.tglIndo(d.dari) + ' – ' + Logika.tglIndo(d.sampai) + '</small></div><span class="pil">' + d.baris.length + ' siswa</span></div>' +
        baris.map(function (b) { return '<div class="rekap-baris"><b>' + esc(b.nama) + '</b>' + empat(b) + '</div>'; }).join('') +
        (baris.length ? '' : '<div class="rekap-baris redup">Nama tidak ditemukan.</div>') +
        '<div class="rekap-total"><b>Total Kelas ' + d.kelas + '</b>' + empat(d.total, true) + '</div></div>' : htmlKosong('Belum ada siswa di kelas ' + d.kelas + '.');
    }
    function periode(p) {
      var n = new Date(), y = n.getFullYear(), m = n.getMonth();
      if (p === 'ini') { S.dari = isoDari(new Date(y, m, 1)); S.sampai = hariIni(); }
      else if (p === 'lalu') { S.dari = isoDari(new Date(y, m - 1, 1)); S.sampai = isoDari(new Date(y, m, 0)); }
      else { S.dari = isoDari(new Date(y, m >= 6 ? 6 : 0, 1)); S.sampai = hariIni(); }
      perbarui();
    }
    function cetak() {
      var d = data(), p = Store.lihat().pengaturan;
      if (d.galat) return;
      var f = function (n) { return (n < 0 ? '-' : '') + titikRibuan(n); };
      $('#cetak').innerHTML = '<header><h1>' + esc(p.NamaSekolah) + '</h1><h2>' + esc(p.KopLaporan) + '</h2></header>' +
        '<div class="meta"><div>Kelas: <b>' + d.kelas + '</b><br>Tahun ajaran: ' + esc(p.TahunAjaran) + '</div><div style="text-align:right">Periode: <b>' + Logika.tglIndo(d.dari) + ' – ' + Logika.tglIndo(d.sampai) + '</b><br>Dicetak: ' + Logika.tglIndo(hariIni()) + '</div></div>' +
        '<table><thead><tr><th>No</th><th>Nama Siswa</th><th>Saldo Awal (Rp)</th><th>Setoran (Rp)</th><th>Pengambilan (Rp)</th><th>Saldo Akhir (Rp)</th></tr></thead><tbody>' +
        d.baris.map(function (b, i) { return '<tr><td class="no">' + (i + 1) + '</td><td class="nama">' + esc(b.nama) + '</td><td>' + f(b.awal) + '</td><td>' + f(b.setor) + '</td><td>' + f(b.ambil) + '</td><td>' + f(b.akhir) + '</td></tr>'; }).join('') +
        '<tr class="total"><td class="nama" colspan="2">Total Kelas ' + d.kelas + '</td><td>' + f(d.total.awal) + '</td><td>' + f(d.total.setor) + '</td><td>' + f(d.total.ambil) + '</td><td>' + f(d.total.akhir) + '</td></tr></tbody></table>' +
        '<div class="ttd"><p>Pengelola Tabungan,</p><p>' + esc(p.NamaPengelola) + '</p></div>';
      var judul = document.title;
      document.title = 'Laporan Kelas ' + d.kelas + ' ' + d.dari + ' sd ' + d.sampai;
      window.print();
      setTimeout(function () { document.title = judul; }, 500);
    }
    perbarui();
    $('#lKelas', el).addEventListener('change', function () { S.kelas = Number(this.value); perbarui(); });
    $('#lDari', el).addEventListener('change', function () { if (this.value) { S.dari = this.value; perbarui(); } });
    $('#lSampai', el).addEventListener('change', function () { if (this.value) { S.sampai = this.value; perbarui(); } });
    $('#lCari', el).addEventListener('input', function () { S.cari = this.value.trim(); perbarui(); });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.p) periode(b.dataset.p); else if (b.id === 'cetakBtn') cetak();
    });
    return { perbarui: perbarui };
  }
};

/* ==================== PENGATURAN ==================== */
Halaman.pengaturan = {
  buat: function (el) {
    var menu = function (id, ik, judul, ket) {
      return '<button type="button" class="butir menu-atur" data-atur="' + id + '" data-muncul><span class="ikon-kotak">' + ikon(ik) + '</span><span class="tumbuh"><b>' + judul + '</b><small data-ket="' + id + '">' + ket + '</small></span><span class="redup panah">' + ikon('chevron-right') + '</span></button>';
    };
    el.innerHTML = '<div class="tumpuk"><header class="kepala" style="margin:0">' + tombolKembali() + '<div class="tumbuh"><h1>Pengaturan</h1><p>Celengan Pintar v.2</p></div></header>' +
      '<div class="daftar">' + menu('sekolah', 'school', 'Data Sekolah', '') + menu('pin', 'lock-keyhole', 'Ganti PIN', 'PIN 6 angka pengelola') +
      menu('cadang', 'cloud-upload', 'Cadangkan Sekarang', '') + menu('segar', 'refresh-cw', 'Segarkan Data', 'Setelah mengedit langsung di Google Sheets') +
      menu('naik', 'graduation-cap', 'Kenaikan Kelas', '') + menu('hp', 'smartphone', 'Pasang di HP', 'Buka seperti aplikasi biasa') + menu('keluar', 'log-out', 'Keluar', 'Kunci aplikasi dengan PIN') + '</div>' +
      '<div class="bahaya-kotak" data-muncul><h2>' + ikon('triangle-alert') + 'Reset Data</h2><p class="kecil">Hapus transaksi, pinjaman, satu kelas, atau semua data. Cadangan otomatis dibuat sebelum reset.</p><button type="button" class="tombol bahaya penuh" data-atur="reset">' + ikon('trash-2') + 'Mulai Reset Data</button></div>' +
      '<p class="redup kecil" style="text-align:center">Versi 2.0 · ' + (MODE_DEMO ? 'Mode demo' : 'Tersambung ke Google Sheets') + '</p></div>';
    function perbarui() {
      var db = Store.lihat();
      $('[data-ket=sekolah]', el).textContent = db.pengaturan.NamaSekolah || '-';
      $('[data-ket=cadang]', el).textContent = db.cadanganTerakhir ? 'Terakhir: ' + Logika.tglIndo(db.cadanganTerakhir) + ', ' + db.cadanganTerakhir.slice(11, 16) : 'Belum ada cadangan';
      $('[data-ket=naik]', el).textContent = db.pengaturan.TerakhirNaikKelas ? 'Terakhir: ' + Logika.tglIndo(db.pengaturan.TerakhirNaikKelas) : 'Pindahkan semua siswa di akhir tahun ajaran';
    }
    perbarui();
    var sibuk = false;
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-atur]');
      if (!b) return;
      var a = b.dataset.atur;
      if (a === 'sekolah') formSekolah();
      else if (a === 'pin') formPin();
      else if (a === 'keluar') App.keluar('');
      else if (a === 'hp') App.petunjukPasang();
      else if (a === 'naik') formNaikKelas();
      else if (a === 'reset') alurReset();
      else if ((a === 'cadang' || a === 'segar') && !sibuk) {
        sibuk = true;
        var ket = $('[data-ket=' + a + ']', el), teks = ket.textContent;
        ket.textContent = a === 'cadang' ? 'Membuat cadangan di Google Drive…' : 'Mengambil data…';
        var j = a === 'cadang' ? panggil('cadangkan', {}).then(function (r) { Store.cadanganDibuat(r.waktu); notif('Cadangan dibuat: ' + r.nama, 'ok'); })
          : Store.sinkron({ segar: true }).then(function () { notif('Data diambil ulang dari server.', 'ok'); });
        j.catch(function (er) { App.galat(er); }).then(function () { sibuk = false; if (a === 'segar') ket.textContent = teks; else perbarui(); });
      }
    });
    return { perbarui: perbarui };
  }
};

function formSekolah() {
  var p = Store.lihat().pengaturan;
  var isian = [['NamaSekolah', 'Nama sekolah'], ['NamaPengelola', 'Nama pengelola'], ['KopLaporan', 'Judul kop laporan'], ['TahunAjaran', 'Tahun ajaran']];
  Lembar.buka({
    judul: 'Data Sekolah',
    html: '<form class="tumpuk">' + isian.map(function (x) { return '<div class="isian"><label for="s_' + x[0] + '">' + x[1] + '</label><input id="s_' + x[0] + '" maxlength="120" value="' + esc(p[x[0]]) + '"></div>'; }).join('') +
      '<p class="galat" role="alert"></p><button class="tombol utama penuh" type="submit">Simpan</button></form>',
    pasang: function (isi) {
      $('form', isi).addEventListener('submit', function (e) {
        e.preventDefault();
        var data = {}, btn = $('[type=submit]', isi);
        isian.forEach(function (x) { data[x[0]] = $('#s_' + x[0], isi).value; });
        btn.disabled = true;
        Store.tulis('simpanPengaturan', data).then(function () { Simpan.taruh('cp_sekolah', data.NamaSekolah); notif('Pengaturan disimpan.', 'ok'); if (isi.isConnected) Lembar.tutup(); },
          function (er) { btn.disabled = false; $('.galat', isi).textContent = er.message; });
      });
    }
  });
}
function formPin() {
  var input = function (id, label) { return '<div class="isian"><label for="' + id + '">' + label + '</label><input id="' + id + '" type="password" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="••••••"></div>'; };
  Lembar.buka({
    judul: 'Ganti PIN',
    html: '<form class="tumpuk">' + input('pLama', 'PIN sekarang') + input('pBaru', 'PIN baru (6 angka)') + input('pUlang', 'Ulangi PIN baru') + '<p class="galat" role="alert"></p><button class="tombol utama penuh" type="submit">Ganti PIN</button></form>',
    pasang: function (isi) {
      $('form', isi).addEventListener('submit', function (e) {
        e.preventDefault();
        var gal = $('.galat', isi), btn = $('[type=submit]', isi), baru = $('#pBaru', isi).value;
        if (!/^\d{6}$/.test(baru)) { gal.textContent = 'PIN baru harus 6 angka.'; return; }
        if (baru !== $('#pUlang', isi).value) { gal.textContent = 'Ulangan PIN tidak sama.'; return; }
        btn.disabled = true; gal.textContent = '';
        panggil('gantiPin', { pinLama: $('#pLama', isi).value, pinBaru: baru }).then(function (r) {
          Sesi.simpan(r.token, r.kedaluwarsa); App.jadwalKeluar(); notif('PIN berhasil diganti.', 'ok'); if (isi.isConnected) Lembar.tutup();
        }, function (er) { btn.disabled = false; gal.textContent = er.message; if (er.code === 'SESI') App.keluar(er.message); });
      });
    }
  });
}
function formNaikKelas() {
  var db = Store.lihat(), req = idReq(), naik = 0, lulus = 0;
  db.siswa.forEach(function (s) { if (s.status === 'Aktif') { if (s.kelas >= 6) lulus++; else naik++; } });
  var terakhir = db.pengaturan.TerakhirNaikKelas;
  Lembar.buka({
    judul: 'Kenaikan Kelas',
    html: '<p>Dipakai <b>sekali</b> di akhir tahun ajaran:</p><table class="tabel-ringkas"><tbody><tr><td>Kelas 1–5 naik satu tingkat</td><td>' + naik + ' siswa</td></tr><tr><td>Kelas 6 menjadi nonaktif (lulus)</td><td>' + lulus + ' siswa</td></tr></tbody></table>' +
      '<p class="redup kecil">Saldo dan riwayat tidak berubah. Siswa yang tinggal kelas bisa diubah kembali lewat menu Siswa.</p>' +
      (terakhir ? '<p class="galat">Perhatian: kenaikan kelas sudah pernah dijalankan pada ' + Logika.tglIndo(terakhir) + '.</p>' : '') +
      '<p class="galat" data-g role="alert"></p>' + htmlTahan('Tahan untuk Naikkan Kelas', 'utama', 'naikBtn'),
    pasang: function (isi) {
      var btn = $('#naikBtn', isi);
      btn.disabled = !(naik + lulus);
      pasangTahan(btn, function () {
        btn.disabled = true; $('[data-g]', isi).textContent = 'Memproses…';
        Store.tulis('naikKelas', { idReq: req }).then(function (r) { notif(r.naik + ' siswa naik kelas, ' + r.lulus + ' lulus.', 'ok'); if (isi.isConnected) Lembar.tutup(); },
          function (e) { btn.disabled = false; $('[data-g]', isi).textContent = e.message; });
      }, 1200);
    }
  });
}

/* ---------- reset data: 5 lapis konfirmasi ---------- */
function alurReset() {
  var S = { cakupan: 'transaksi', kelas: 1 }, tmr = null;
  var langkah = function (n) { return '<p class="redup kecil">Langkah ' + n + ' dari 5</p>'; };
  var batal = '<button type="button" class="tombol penuh" data-tutup>Batal</button>';
  Lembar.buka({
    judul: 'Reset Data',
    tutup: function () { clearInterval(tmr); },
    pasang: function (isi) { satu(isi); }
  });
  function satu(isi) {
    var opsi = Object.keys(Logika.CAKUPAN).map(function (k) { return '<label class="opsi"><input type="radio" name="cakupan" value="' + k + '"' + (k === S.cakupan ? ' checked' : '') + '><span>' + Logika.CAKUPAN[k] + '</span></label>'; }).join('');
    isi.innerHTML = langkah(1) + '<p><b>Pilih cakupan data yang dihapus.</b></p><div class="tumpuk" style="gap:8px">' + opsi + '</div>' +
      '<div class="isian" id="kWrap"><label for="rsKelas">Kelas</label><select id="rsKelas">' + [1, 2, 3, 4, 5, 6].map(function (k) { return '<option value="' + k + '"' + (k === S.kelas ? ' selected' : '') + '>Kelas ' + k + '</option>'; }).join('') + '</select></div>' +
      '<div class="dua">' + batal + '<button type="button" class="tombol utama" id="lanjut">Lanjut</button></div>';
    var wrap = $('#kWrap', isi); wrap.hidden = S.cakupan !== 'kelas';
    $$('input[name=cakupan]', isi).forEach(function (r) { r.addEventListener('change', function () { S.cakupan = r.value; wrap.hidden = r.value !== 'kelas'; }); });
    $('#lanjut', isi).addEventListener('click', function () { S.kelas = Number($('#rsKelas', isi).value); dua(isi); });
  }
  function dua(isi) {
    var r = Logika.rencanaReset(Store.lihat(), S).ringkas;
    isi.innerHTML = langkah(2) + '<div class="bahaya-kotak"><h2>' + ikon('triangle-alert') + 'Data berikut akan hilang</h2><table class="tabel-ringkas"><tbody><tr><td>Cakupan</td><td>' + esc(r.label) + '</td></tr><tr><td>Siswa</td><td>' + r.jumlahSiswa + '</td></tr><tr><td>Transaksi</td><td>' + r.jumlahTransaksi + '</td></tr><tr><td>Pinjaman</td><td>' + r.jumlahPinjaman + '</td></tr><tr><td>Total tabungan</td><td>' + rp(r.totalTabungan) + '</td></tr><tr><td>Sisa pinjaman</td><td>' + rp(r.sisaPinjaman) + '</td></tr></tbody></table>' +
      '<p><b>Tindakan ini tidak dapat dibatalkan.</b></p></div>' + (r.boleh ? '' : '<p class="galat">' + esc(r.alasan) + '</p>') +
      '<div class="dua">' + batal + '<button type="button" class="tombol bahaya" id="lanjut"' + (r.boleh ? '' : ' disabled') + '>Saya mengerti</button></div>';
    $('#lanjut', isi).addEventListener('click', function () { tiga(isi); });
  }
  function tiga(isi) {
    isi.innerHTML = langkah(3) + '<div class="isian"><label for="rsKata">Ketik kata RESET (huruf besar)</label><input id="rsKata" autocomplete="off" autocapitalize="characters" spellcheck="false"></div>' +
      '<div class="dua">' + batal + '<button type="button" class="tombol bahaya" id="lanjut" disabled>Lanjut</button></div>';
    var inp = $('#rsKata', isi), btn = $('#lanjut', isi);
    inp.addEventListener('input', function () { btn.disabled = inp.value !== 'RESET'; });
    btn.addEventListener('click', function () { empat(isi); });
    inp.focus();
  }
  function empat(isi) {
    isi.innerHTML = langkah(4) + '<form class="tumpuk"><div class="isian"><label for="rsPin">Masukkan ulang PIN admin</label><input id="rsPin" type="password" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="••••••"></div><p class="galat" role="alert"></p>' +
      '<div class="dua">' + batal + '<button type="submit" class="tombol bahaya">Verifikasi</button></div></form>';
    $('#rsPin', isi).focus();
    $('form', isi).addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = $('[type=submit]', isi), gal = $('.galat', isi);
      btn.disabled = true; gal.textContent = '';
      panggil('mintaReset', { cakupan: S.cakupan, kelas: S.kelas, kata: 'RESET', pin: $('#rsPin', isi).value }).then(function (r) {
        if (isi.isConnected) lima(isi, r);
      }, function (er) { btn.disabled = false; gal.textContent = er.message; if (er.code === 'SESI') App.keluar(er.message); });
    });
  }
  function lima(isi, izin) {
    isi.innerHTML = langkah(5) + '<p><b>' + esc(izin.ringkas.label) + '</b> akan dihapus. Cadangan dibuat lebih dulu.</p><p class="redup kecil">Tombol aktif setelah hitung mundur. Tekan Batal bila ragu.</p>' +
      htmlTahan('Tunggu 5…', 'bahaya', 'rsFinal') + batal + '<p class="galat" role="alert"></p>';
    var btn = $('#rsFinal', isi), label = $('b', btn), sisa = 5;
    btn.disabled = true;
    tmr = setInterval(function () {
      sisa--;
      if (sisa > 0) { label.textContent = 'Tunggu ' + sisa + '…'; return; }
      clearInterval(tmr); label.textContent = 'Tahan untuk Hapus Data'; btn.disabled = false;
    }, 1000);
    pasangTahan(btn, function () {
      btn.disabled = true; label.textContent = 'Mencadangkan & menghapus…';
      $('[data-tutup].tombol', isi).hidden = true;
      panggil('resetData', { tokenKonfirmasi: izin.tokenKonfirmasi }).then(function (r) {
        Store.pakaiPaket(r.paket);
        notif('Reset selesai. ' + r.cadangan, 'ok');
        if (isi.isConnected) Lembar.tutup();
      }, function (er) {
        $('[data-tutup].tombol', isi).hidden = false;
        label.textContent = 'Reset tidak dijalankan'; $('.galat', isi).textContent = er.message;
        if (er.code === 'JARINGAN') $('.galat', isi).textContent = 'Koneksi terputus. Buka Pengaturan → Segarkan Data untuk memastikan apakah reset sudah berjalan.';
        if (er.code === 'SESI') App.keluar(er.message);
      });
    }, 1200);
  }
}
