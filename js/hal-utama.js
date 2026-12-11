/* Layar: Login PIN, Beranda, Setoran/Pengambilan. */
'use strict';
var App = window.App || (window.App = {});
var Halaman = {};

/* ---------- potongan yang dipakai banyak layar ---------- */
function barisTransaksi(t, opsi) {
  opsi = opsi || {};
  var s = Store.siswa(t.siswaId) || { nama: '(siswa dihapus)', kelas: '-' };
  var batal = t.status === 'BATAL', masuk = t.jenis === 'SETORAN';
  var judul = opsi.tanpaNama ? (masuk ? 'Setoran' : 'Pengambilan') : s.nama;
  var ket = (opsi.tanpaNama ? '' : 'Kelas ' + s.kelas + ' · ') + waktuSingkat(t) + (t.catatan ? ' · ' + t.catatan : '');
  return '<button type="button" class="butir' + (batal ? ' dibatalkan' : '') + (t.tertunda ? ' tertunda' : '') + '" data-trx="' + esc(t.id) + '" data-muncul>' +
    '<span class="ikon-kotak ' + (batal ? 'batal' : masuk ? '' : 'keluar') + '">' + ikon(batal ? 'ban' : masuk ? 'arrow-down-left' : 'arrow-up-right') + '</span>' +
    '<span class="tumbuh"><b class="dua-baris">' + esc(judul) + '</b><small class="potong">' + esc(ket) + '</small></span>' +
    '<span class="kanan">' + uang(t.nominal, batal ? '' : masuk ? '+ ' : '- ').replace('class="uang', 'class="uang ' + (batal ? '' : masuk ? 'masuk' : 'keluar')) +
    (batal ? '<span class="pil bad">Batal</span>' : t.tertunda ? '<span class="pil warn">Menyimpan…</span>' : '') + '</span></button>';
}
function htmlKosong(pesan, tambahan) { return '<div class="kosong">' + ikon('piggy-bank') + '<p>' + esc(pesan) + '</p>' + (tambahan || '') + '</div>'; }
function htmlSaringKelas(aktif) {
  var h = '<div class="saring-kelas" role="group" aria-label="Pilih kelas">';
  for (var k = 0; k <= 6; k++) h += '<button type="button" class="chip" data-kelas="' + k + '" aria-pressed="' + (Number(aktif) === k) + '"' + (k ? ' aria-label="Kelas ' + k + '"' : '') + '>' + (k || 'Semua') + '</button>';
  return h + '</div>';
}
function tekanSaring(wadah, tombol) { $$('[data-kelas]', wadah).forEach(function (b) { b.setAttribute('aria-pressed', b === tombol); }); }
function tombolKembali() { return '<button type="button" class="bulat" data-kembali aria-label="Kembali">' + ikon('arrow-left') + '</button>'; }
function urutTerbaru(a, b) { return a.tanggal !== b.tanggal ? (a.tanggal < b.tanggal ? 1 : -1) : a.input !== b.input ? (a.input < b.input ? 1 : -1) : (a.id < b.id ? 1 : -1); }
function siswaTerakhir(n) {
  var t = Store.lihat().transaksi.filter(function (x) { return x.status === 'AKTIF'; }).sort(urutTerbaru);
  var ada = {}, out = [];
  for (var i = 0; i < t.length && out.length < n; i++) {
    var s = Store.siswa(t[i].siswaId);
    if (s && s.status === 'Aktif' && !ada[s.id]) { ada[s.id] = 1; out.push(s); }
  }
  return out;
}

/* ==================== LOGIN ==================== */
Halaman.login = {
  buat: function (el, arg, q) {
    var pin = '', sibuk = false;
    var sekolah = Simpan.ambil('cp_sekolah') || '';
    var tuts = '';
    [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(function (n) { tuts += '<button type="button" data-n="' + n + '">' + n + '</button>'; });
    tuts += '<span></span><button type="button" data-n="0">0</button><button type="button" data-n="hapus" aria-label="Hapus">' + ikon('delete') + '</button>';
    el.innerHTML = '<div class="login">' +
      '<div class="logo">' + ikon('piggy-bank') + '</div>' +
      '<div><h1>Celengan Pintar</h1><p class="redup">Masukkan PIN Pengelola</p></div>' +
      '<div class="titik" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
      '<p class="pin-status" role="status">' + esc(App.pesanKeluar || '') + '</p>' +
      '<div class="pin-tuts">' + tuts + '</div>' +
      (MODE_DEMO ? '<p class="demo-info"><b>Mode demo</b> (belum tersambung ke Google Sheets). PIN: <b>123456</b></p>' : '') +
      '<p class="redup kecil">Versi 2.0' + (sekolah ? ' · ' + esc(sekolah) : '') + '</p></div>';
    App.pesanKeluar = '';
    var titik = $$('.titik i', el), status = $('.pin-status', el);
    function gambar() { titik.forEach(function (t, i) { t.classList.toggle('isi-penuh', i < pin.length); }); }
    function pesan(t, info) { status.textContent = t; status.classList.toggle('info', !!info); }
    function tekan(n) {
      if (sibuk) return;
      if (n === 'hapus') pin = pin.slice(0, -1);
      else if (pin.length < 6) { pin += n; if (pin.length === 1) pesan(''); }
      gambar();
      if (pin.length === 6) masuk();
    }
    function masuk() {
      sibuk = true; pesan('Memeriksa…', true);
      panggil('login', { pin: pin }).then(function (r) {
        Sesi.simpan(r.token, r.kedaluwarsa);
        Store.pakaiPaket(r.paket);
        App.sesudahMasuk();
      }).catch(function (e) {
        sibuk = false; pin = ''; gambar(); pesan(e.message); Gerak.goyang($('.titik', el));
      });
    }
    el.addEventListener('click', function (e) { var b = e.target.closest('[data-n]'); if (b) tekan(b.getAttribute('data-n')); });
    function papan(e) { if (/^\d$/.test(e.key)) tekan(e.key); else if (e.key === 'Backspace') tekan('hapus'); }
    document.addEventListener('keydown', papan);
    return { lepas: function () { document.removeEventListener('keydown', papan); } };
  }
};

/* ==================== BERANDA ==================== */
Halaman.beranda = {
  tab: 'beranda',
  buat: function (el) {
    var kelas = [1, 2, 3, 4, 5, 6].map(function (k) { return '<a href="#/siswa?kelas=' + k + '">Kelas ' + k + '</a>'; }).join('');
    var aksi = [['setor?mode=setor', 'arrow-down-left', 'Setor'], ['setor?mode=ambil', 'arrow-up-right', 'Ambil'], ['pinjaman?aksi=pinjam', 'hand-coins', 'Pinjam'], ['pinjaman?aksi=kembali', 'undo-2', 'Kembali']]
      .map(function (a) { return '<a href="#/' + a[0] + '">' + '<i>' + ikon(a[1]) + '</i>' + a[2] + '</a>'; }).join('');
    var menu = [['penabung', 'award', 'Penabung Terbanyak'], ['pinjaman', 'wallet', 'Daftar Pinjaman'], ['laporan', 'printer', 'Cetak Laporan'], ['pengaturan', 'settings', 'Pengaturan']]
      .map(function (a) { return '<a href="#/' + a[0] + '"><i>' + ikon(a[1]) + '</i><span>' + a[2] + '</span></a>'; }).join('');
    el.innerHTML = '<div class="tumpuk">' +
      '<header class="kepala" style="margin:0"><span class="avatar" id="av"></span><div class="tumbuh"><p class="potong" id="halo"></p><h1 class="potong">Celengan Pintar</h1></div>' +
      '<button type="button" class="bulat" id="segar" aria-label="Segarkan data">' + ikon('refresh-cw') + '</button>' +
      '<a class="bulat" href="#/pengaturan" aria-label="Pengaturan">' + ikon('settings') + '</a></header>' +
      '<div id="pasang"></div>' +
      '<section class="sorot lime" data-muncul><div class="baris antara"><span class="label">Total Tabungan</span><button type="button" class="mata" id="mata"></button></div>' +
      '<span class="besar angka" id="total"></span><hr><div class="duo">' +
      '<div><span class="label">Kas Tersedia</span><span class="sedang angka" id="kas"></span><span class="pil" id="ketKas"></span></div>' +
      '<div><span class="label">Sisa Pinjaman</span><span class="sedang angka" id="pinj"></span><span class="pil" id="ketPinj"></span></div></div></section>' +
      '<div class="aksi" data-muncul>' + aksi + '</div>' +
      '<div class="kelas-kisi" data-muncul>' + kelas + '</div>' +
      '<div id="terakhir"></div>' +
      '<div class="kisi" data-muncul>' + menu + '</div>' +
      '<div class="seksi"><h2>Transaksi Terbaru</h2><a href="#/riwayat">Lihat semua</a></div>' +
      '<div class="daftar" id="trx"></div></div>';
    var lama = { total: null, kas: null, pinj: null };

    function angkaKe(id, kunci, nilai) {
      var e = $('#' + id, el);
      Gerak.hitungNaik(e, lama[kunci] === null ? nilai : lama[kunci], nilai);
      lama[kunci] = nilai;
    }
    function perbarui() {
      var db = Store.lihat(), h = Store.h(), p = db.pengaturan;
      var nama = p.NamaPengelola || 'Pengelola';
      $('#av', el).textContent = inisial(nama);
      $('#halo', el).textContent = 'Halo, ' + nama;
      angkaKe('total', 'total', h.totalTabungan); angkaKe('kas', 'kas', h.kas); angkaKe('pinj', 'pinj', h.sisaPinjaman);
      var bln = hariIni().slice(0, 7), setorBln = 0;
      db.transaksi.forEach(function (t) { if (t.status === 'AKTIF' && t.jenis === 'SETORAN' && t.tanggal.slice(0, 7) === bln) setorBln += t.nominal; });
      $('#ketKas', el).innerHTML = ikon('arrow-down-left') + (Privasi.sembunyi ? '•••' : '+' + ringkasJuta(setorBln)) + ' bln ini';
      $('#ketPinj', el).innerHTML = ikon('clock') + h.pinjamanAktif + ' belum lunas';
      $('#mata', el).innerHTML = ikon(Privasi.sembunyi ? 'eye-off' : 'eye');
      $('#mata', el).setAttribute('aria-label', Privasi.sembunyi ? 'Tampilkan nominal' : 'Sembunyikan nominal');
      var akhir = siswaTerakhir(8);
      $('#terakhir', el).innerHTML = akhir.length ? '<div class="geser" data-lenis-prevent-touch>' + akhir.map(function (s) {
        return '<a class="teman" href="#/setor?mode=setor&siswa=' + esc(s.id) + '" aria-label="Setor untuk ' + esc(s.nama) + '"><span class="avatar">' + esc(inisial(s.nama)) + '</span><span class="potong">' + esc(s.nama.split(' ')[0]) + ' · ' + s.kelas + '</span></a>';
      }).join('') + '</div>' : '';
      var terbaru = db.transaksi.slice().sort(urutTerbaru).slice(0, 8);
      $('#trx', el).innerHTML = terbaru.length ? terbaru.map(function (t) { return barisTransaksi(t); }).join('')
        : htmlKosong('Belum ada transaksi.', '<a class="tombol utama" href="' + (db.siswa.length ? '#/setor' : '#/siswa?tambah=1') + '">' + (db.siswa.length ? 'Catat setoran pertama' : 'Tambah siswa dulu') + '</a>');
      requestAnimationFrame(function () { muatkan($('#total', el)); muatkan($('#kas', el)); muatkan($('#pinj', el)); });
    }
    perbarui();
    App.gambarPasang($('#pasang', el));

    el.addEventListener('click', function (e) {
      if (e.target.closest('#mata')) { Privasi.sembunyi = !Privasi.sembunyi; Simpan.taruh('cp_sembunyi', Privasi.sembunyi); perbarui(); return; }
      var seg = e.target.closest('#segar');
      if (seg) {
        seg.classList.add('putar');
        Store.sinkron().then(function (berubah) { notif(berubah ? 'Data diperbarui' : 'Data sudah terbaru', 'ok'); }, function (er) { App.galat(er); }).then(function () { seg.classList.remove('putar'); });
      }
    });
    return { perbarui: perbarui };
  }
};
function ringkasJuta(n) { return n >= 1e6 ? (Math.round(n / 1e5) / 10 + '').replace('.', ',') + ' jt' : n >= 1000 ? Math.round(n / 1000) + ' rb' : String(n); }

/* ==================== SETORAN & PENGAMBILAN ==================== */
var SetorIngat = { kelas: 0 };
Halaman.setor = {
  tab: 'setor',
  buat: function (el, arg, q) {
    var S = { mode: q.mode === 'ambil' ? 'PENGAMBILAN' : 'SETORAN', siswaId: q.siswa || '', nominal: 0, tanggal: hariIni(), catatan: '', cari: '', kelas: q.kelas ? Number(q.kelas) : SetorIngat.kelas };
    var tuts = [1, 2, 3, 4, 5, 6, 7, 8, 9, '000', 0].map(function (n) { return '<button type="button" data-n="' + n + '">' + n + '</button>'; }).join('') +
      '<button type="button" data-n="hapus" aria-label="Hapus angka">' + ikon('delete') + '</button>';
    el.innerHTML = '<div class="tumpuk" style="gap:10px">' +
      '<div class="segmen" role="group" aria-label="Jenis transaksi"><button type="button" data-mode="SETORAN">Setoran</button><button type="button" data-mode="PENGAMBILAN">Pengambilan</button></div>' +
      '<div id="pilih" class="tumpuk" style="gap:10px">' + htmlSaringKelas(S.kelas) +
        '<div class="cari">' + ikon('search') + '<input type="search" id="cari" placeholder="Cari nama siswa…" aria-label="Cari nama siswa" autocomplete="off" enterkeyhint="search"></div>' +
        '<div class="daftar" id="hasil"></div></div>' +
      '<div id="form" class="tumpuk form-setor">' +
        '<div class="sorot lime siswa-pilih"><span class="avatar" id="fAv"></span><div class="tumbuh"><b class="dua-baris" id="fNama" style="font-size:15.5px;line-height:1.25"></b><span class="label" id="fKet" style="display:block"></span></div><button type="button" class="ganti" id="ganti">Ganti</button></div>' +
        '<div class="nominal angka" id="nom" aria-live="polite"></div>' +
        '<div class="baris baris-opsi">' +
          '<button type="button" class="tombol-kecil" id="tglBtn">' + ikon('calendar-days') + '<span></span></button>' +
          '<input type="date" id="tgl" class="sr" max="' + hariIni() + '" aria-label="Tanggal transaksi" tabindex="-1">' +
          '<button type="button" class="tombol-kecil" id="catBtn">' + ikon('pencil') + 'Catatan</button>' +
          '<button type="button" class="tombol-kecil" id="semua">' + ikon('coins') + 'Ambil Semua</button></div>' +
        '<div class="isian" id="catWrap" hidden><input type="text" id="cat" maxlength="120" placeholder="Catatan (opsional)" aria-label="Catatan"></div>' +
        '<div class="cepat">' + [2000, 5000, 10000, 20000, 50000].map(function (n) { return '<button type="button" class="chip" data-cepat="' + n + '">' + titikRibuan(n) + '</button>'; }).join('') + '</div>' +
        '<div class="tuts">' + tuts + '</div>' +
        '<div class="lengket"><p class="galat" id="gal" role="alert"></p>' + htmlTahan('Tahan untuk Simpan', 'utama', 'simpan') + '</div>' +
      '</div></div>';

    var btn = $('#simpan', el);

    function daftarSiswa() {
      var db = Store.lihat(), h = Store.h(), cari = S.cari.toLowerCase();
      var a = db.siswa.filter(function (s) {
        if (S.mode === 'SETORAN' ? s.status !== 'Aktif' : (s.status !== 'Aktif' && h.siswa[s.id].saldo <= 0)) return false;
        return (!S.kelas || s.kelas === S.kelas) && (!cari || s.nama.toLowerCase().indexOf(cari) > -1);
      }).sort(function (x, y) { return x.nama.localeCompare(y.nama, 'id'); });
      if (!cari && !S.kelas) {
        var akhir = siswaTerakhir(6), id = {};
        akhir.forEach(function (s) { id[s.id] = 1; });
        a = akhir.concat(a.filter(function (s) { return !id[s.id]; }));
      }
      var wadah = $('#hasil', el);
      if (!a.length) {
        if (wadah._pengamat) wadah._pengamat.disconnect();
        wadah.innerHTML = htmlKosong(db.siswa.length ? 'Siswa tidak ditemukan.' : 'Belum ada siswa.', db.siswa.length ? '' : '<a class="tombol utama" href="#/siswa?tambah=1">Tambah siswa</a>');
        return;
      }
      daftarBertahap(wadah, a, function (s) {
        return '<button type="button" class="butir" data-siswa="' + esc(s.id) + '"><span class="avatar">' + esc(inisial(s.nama)) + '</span><span class="tumbuh"><b class="dua-baris">' + esc(s.nama) + '</b><small>Kelas ' + s.kelas + (s.status === 'Aktif' ? '' : ' · nonaktif') + '</small></span><span class="kanan">' + uang(h.siswa[s.id].saldo) + '</span></button>';
      }, 30);
    }

    function alasan() {
      var s = Store.siswa(S.siswaId);
      if (!s) return '';
      if (!navigator.onLine && !MODE_DEMO) return 'Tidak ada koneksi internet. Transaksi belum bisa disimpan.';
      if (S.mode === 'SETORAN' && s.status !== 'Aktif') return 'Siswa nonaktif tidak bisa menerima setoran.';
      if (S.mode === 'PENGAMBILAN') {
        var h = Store.h(), saldo = h.siswa[s.id].saldo;
        if (saldo <= 0) return 'Saldo siswa masih Rp 0.';
        if (S.nominal > saldo) return 'Melebihi saldo siswa (' + rp(saldo) + ').';
        if (S.nominal > h.kas) return 'Kas Tersedia hanya ' + rp(h.kas) + '. Sebagian sedang dipinjam.';
      }
      return '';
    }

    function gambar() {
      var s = Store.siswa(S.siswaId);
      if (!s) S.siswaId = '';
      $$('[data-mode]', el).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-mode') === S.mode); });
      $('#pilih', el).hidden = !!s;
      $('#form', el).hidden = !s;
      if (!s) { daftarSiswa(); return; }
      var h = Store.h();
      $('#fAv', el).textContent = inisial(s.nama);
      $('#fNama', el).textContent = s.nama;
      $('#fKet', el).innerHTML = 'Kelas ' + s.kelas + ' · Saldo ' + uang(h.siswa[s.id].saldo);
      var n = $('#nom', el);
      n.textContent = rp(S.nominal); n.classList.toggle('nol', !S.nominal);
      $('#tglBtn span', el).textContent = labelTanggal(S.tanggal);
      $('#semua', el).hidden = S.mode !== 'PENGAMBILAN';
      var a = alasan();
      $('#gal', el).textContent = a;
      btn.disabled = !S.nominal || !!a;
      $('b', btn).textContent = 'Tahan untuk Simpan';
      muatkan(n);
    }

    function setNominal(n) { S.nominal = Math.min(n, Logika.MAKS_NOMINAL); gambar(); }
    function tekan(n) {
      if (n === 'hapus') return setNominal(Math.floor(S.nominal / 10));
      var baru = Number(String(S.nominal || '') + n);
      if (baru <= Logika.MAKS_NOMINAL) setNominal(baru);
    }
    function pilihSiswa(id) { S.siswaId = id; S.nominal = 0; gambar(); Gerak.keAtas(); Gerak.anim($('#form', el), { opacity: [0, 1], y: [10, 0] }, { duration: 0.2 }); }

    function lembarHasil(payload, s, janji) {
      App.hasilSimpan({
        judul: payload.jenis === 'SETORAN' ? 'Setoran' : 'Pengambilan',
        nilai: payload.nominal, nama: s.nama + ' · Kelas ' + s.kelas,
        saldoLabel: 'Saldo terbaru', saldo: function () { return Store.h().siswa[s.id].saldo; },
        janji: janji,
        // kirim ulang dengan ID permintaan yang sama: bila ternyata sudah tersimpan, tidak tercatat dua kali
        ulang: function () { lembarHasil(payload, s, Store.tulis('simpanTransaksi', payload)); }
      });
    }
    function simpan(payload) {
      var s = Store.siswa(payload.siswaId), janji;
      try { janji = Store.catat('simpanTransaksi', payload).janji; }
      catch (e) { notif(e.message, 'bad'); return; }
      S.siswaId = ''; S.nominal = 0; S.catatan = ''; S.cari = ''; $('#cat', el).value = ''; $('#catWrap', el).hidden = true; $('#cari', el).value = '';
      gambar(); Gerak.keAtas();
      lembarHasil(payload, s, janji);
    }
    pasangTahan(btn, function () {
      if (alasan() || !S.nominal) return gambar();
      simpan({ idReq: idReq(), siswaId: S.siswaId, jenis: S.mode, nominal: S.nominal, tanggal: S.tanggal, catatan: S.catatan });
    });

    el.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.mode) { S.mode = b.dataset.mode; S.nominal = 0; gambar(); }
      else if (b.dataset.kelas !== undefined) { S.kelas = SetorIngat.kelas = Number(b.dataset.kelas); tekanSaring(el, b); $('#hasil', el)._tampil = 0; daftarSiswa(); }
      else if (b.dataset.siswa) pilihSiswa(b.dataset.siswa);
      else if (b.dataset.n !== undefined) tekan(b.dataset.n);
      else if (b.dataset.cepat) setNominal(Number(b.dataset.cepat));
      else if (b.id === 'ganti') { S.siswaId = ''; S.nominal = 0; gambar(); }
      else if (b.id === 'semua') { var h = Store.h(); setNominal(Math.max(0, Math.min(h.siswa[S.siswaId].saldo, h.kas))); if (h.kas < h.siswa[S.siswaId].saldo) notif('Hanya sebesar Kas Tersedia; sisanya sedang dipinjam.'); }
      else if (b.id === 'catBtn') { var w = $('#catWrap', el); w.hidden = !w.hidden; if (!w.hidden) $('#cat', el).focus(); }
      else if (b.id === 'tglBtn') { var i = $('#tgl', el); i.value = S.tanggal; try { i.showPicker(); } catch (x) { i.classList.remove('sr'); i.parentNode.classList.add('buka-tgl'); i.focus(); } }
    });
    $('#cari', el).addEventListener('input', function () { S.cari = this.value.trim(); $('#hasil', el)._tampil = 0; daftarSiswa(); });
    $('#cat', el).addEventListener('input', function () { S.catatan = this.value; });
    $('#tgl', el).addEventListener('change', function () { S.tanggal = this.value && this.value <= hariIni() ? this.value : hariIni(); gambar(); });
    function papan(e) {
      if (!S.siswaId || Lembar.aktif() || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (/^\d$/.test(e.key)) tekan(e.key); else if (e.key === 'Backspace') tekan('hapus');
    }
    document.addEventListener('keydown', papan);
    gambar();
    return { perbarui: gambar, lepas: function () { document.removeEventListener('keydown', papan); } };
  }
};

/* ---------- lembar hasil simpan: saldo tampil seketika, status server menyusul ---------- */
App.hasilSimpan = function (o) {
  var sheet = Lembar.buka({
    judul: o.judul,
    html: '<div class="hasil"><div class="cap tunggu">' + ikon('loader-circle') + '</div><div class="nilai angka">' + rp(o.nilai) + '</div><p><b>' + esc(o.nama) + '</b></p>' +
      '<div class="saldo-baru"><span class="redup kecil">' + esc(o.saldoLabel) + '</span><b class="angka" data-saldo>' + rp(o.saldo()) + '</b></div>' +
      '<p class="redup kecil" data-status role="status">Menyimpan ke ' + (MODE_DEMO ? 'data demo' : 'Google Sheets') + '… jangan tutup aplikasi.</p>' +
      '<div class="dua" style="width:100%"><button type="button" class="tombol" data-selesai>Selesai</button><button type="button" class="tombol utama" data-lagi>Catat lagi</button></div></div>'
  });
  var el = sheet.isi, cap = $('.cap', el), status = $('[data-status]', el);
  Gerak.pop(cap);
  $('[data-lagi]', el).addEventListener('click', function () { Lembar.tutup(); });
  $('[data-selesai]', el).addEventListener('click', function () { Lembar.tutup(function () { location.hash = '#/beranda'; }); });
  o.janji.then(function () {
    cap.className = 'cap'; cap.innerHTML = ikon('check'); status.textContent = 'Tersimpan ✓'; Gerak.pop(cap);
    if (Store.ada()) $('[data-saldo]', el).textContent = rp(o.saldo());
    if (!el.isConnected) notif('Tersimpan: ' + o.judul + ' ' + rp(o.nilai), 'ok');
  }, function (e) {
    var putus = e.code === 'JARINGAN';
    var pesan = putus ? 'Belum bisa dipastikan tersimpan. Periksa internet lalu tekan Coba lagi (tidak akan tercatat ganda).' : 'Tidak disimpan: ' + e.message;
    if (!el.isConnected) { notif(pesan, 'bad'); return; }
    cap.className = 'cap bad'; cap.innerHTML = ikon('triangle-alert'); status.textContent = pesan; status.className = 'galat';
    $('.saldo-baru', el).hidden = true;
    if (putus) {
      var b = $('[data-lagi]', el); var baru = b.cloneNode(true); baru.textContent = 'Coba lagi'; b.replaceWith(baru);
      baru.addEventListener('click', function () { Lembar.tutup(); o.ulang(); });
    }
  });
};
