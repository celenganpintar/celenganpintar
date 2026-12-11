/* Lapisan data.
 * Seluruh data diambil SEKALI lalu semua menu dihitung di HP → pindah menu & pencarian instan.
 * Setoran/pengambilan/pinjaman tampil seketika (status "menyimpan"), lalu dikonfirmasi server. */
'use strict';
var URL_GAS = (window.CONFIG && String(window.CONFIG.GAS_URL || '').trim()) || '';
var MODE_DEMO = !URL_GAS;

/* Harus sama dengan KOLOM_KIRIM di backend/Config.gs */
var KOLOM = {
  siswa: ['id', 'nama', 'kelas', 'status'],
  transaksi: ['id', 'tanggal', 'siswaId', 'jenis', 'nominal', 'catatan', 'status', 'input'],
  pinjaman: ['id', 'tanggal', 'nama', 'nominal', 'kembali', 'sisa', 'status', 'catatan', 'input'],
  pengembalian: ['id', 'pinjamanId', 'tanggal', 'nominal', 'status', 'input']
};

function GalatApi(code, message) { var e = new Error(message || 'Terjadi kesalahan.'); e.code = code || 'SERVER'; return e; }

/* ---------- sesi ---------- */
var Sesi = {
  token: '', sampai: 0,
  pulihkan: function () { var s = Simpan.ambil('cp_sesi'); if (s && s.sampai > Date.now() && s.demo === MODE_DEMO) { this.token = s.token; this.sampai = s.sampai; return true; } return false; },
  simpan: function (token, sampai) { this.token = token; this.sampai = sampai; Simpan.taruh('cp_sesi', { token: token, sampai: sampai, demo: MODE_DEMO }); },
  hapus: function () { this.token = ''; this.sampai = 0; Simpan.hapus('cp_sesi'); Simpan.hapus('cp_data'); },
  aktif: function () { return !!this.token && this.sampai > Date.now(); }
};

/* ---------- API ---------- */
var BACA = { getData: 1 };
function kirimGas(aksi, payload, coba) {
  var ctrl = window.AbortController ? new AbortController() : null;
  var batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, 45000);
  return fetch(URL_GAS, {
    method: 'POST', redirect: 'follow', signal: ctrl ? ctrl.signal : undefined,
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },          // tanpa preflight CORS
    body: JSON.stringify({ action: aksi, token: Sesi.token, payload: payload })
  }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
    .then(function (t) { try { return JSON.parse(t); } catch (e) { throw GalatApi('KONFIGURASI', 'Server membalas tidak valid. Periksa URL /exec dan akses "Siapa saja".'); } })
    .then(function (res) {
      clearTimeout(batas);
      if (window.App && App.jaringan) App.jaringan(false);
      if (!res.ok && res.error && res.error.code === 'SIBUK' && coba < 2) return jeda(800 * (coba + 1)).then(function () { return kirimGas(aksi, payload, coba + 1); });
      if (!res.ok) throw GalatApi(res.error && res.error.code, res.error && res.error.message);
      return res.data;
    }, function (err) {
      clearTimeout(batas);
      if (err.code === 'KONFIGURASI') throw err;
      if (BACA[aksi] && coba < 2) return jeda(700 * (coba + 1)).then(function () { return kirimGas(aksi, payload, coba + 1); });
      if (window.App && App.jaringan) App.jaringan(true);
      throw GalatApi('JARINGAN', err.name === 'AbortError' ? 'Server tidak menjawab. Coba lagi.' : 'Tidak dapat terhubung ke server. Periksa internet.');
    });
}
function panggil(aksi, payload) {
  return MODE_DEMO ? Demo.panggil(aksi, payload || {}) : kirimGas(aksi, payload || {}, 0);
}

/* ---------- penyimpanan data di memori ---------- */
var Store = (function () {
  var data = null, antre = [], rev = 0, memo = null, pendengar = [], rantai = Promise.resolve(), sinkronJalan = null, terakhirSinkron = 0, generasi = 0, aktifTulis = 0, nomorTulis = 0;

  function dariPaket(p) {
    var d = { versi: p.versi, pengaturan: p.pengaturan || {}, cadanganTerakhir: p.cadanganTerakhir || '' };
    Logika.TABEL.forEach(function (t) {
      var k = KOLOM[t];
      d[t] = (p[t] || []).map(function (r) { var o = {}; for (var i = 0; i < k.length; i++) o[k[i]] = r[i]; return o; });
    });
    return d;
  }
  function kabari() { rev++; memo = null; pendengar.forEach(function (f) { f(); }); }
  var tmr;
  function awetkan() { clearTimeout(tmr); tmr = setTimeout(function () { if (data && Sesi.aktif()) Simpan.taruh('cp_data', data, true); }, 400); }

  function env() { return { sekarang: sekarangTeks(), batasTanggal: hariIni() }; }

  /** Data terkonfirmasi + operasi yang masih dikirim. */
  function lihat() {
    if (memo) return memo.db;
    var db = { pengaturan: data.pengaturan, cadanganTerakhir: data.cadanganTerakhir };
    Logika.TABEL.forEach(function (t) { db[t] = data[t]; });
    var tertunda = {};
    antre.forEach(function (a) {
      try {
        var c = Logika.operasi[a.op](db, a.p, env());
        Object.keys(c.baru).forEach(function (t) { c.baru[t].forEach(function (r) { r.tertunda = true; tertunda[r.id] = a; }); });
        Logika.terapkan(db, c);
      } catch (e) { /* sudah ada di data server, atau tidak lagi berlaku */ }
    });
    memo = { db: db, h: null, peta: null };
    return db;
  }
  function h() { lihat(); return memo.h || (memo.h = Logika.hitung(memo.db)); }
  function siswa(id) {
    lihat();
    if (!memo.peta) { memo.peta = {}; memo.db.siswa.forEach(function (s) { memo.peta[s.id] = s; }); }
    return memo.peta[id];
  }

  function gabung(perubahan) {
    Logika.TABEL.forEach(function (t) {
      var baru = ((perubahan.baru || {})[t] || []).concat((perubahan.ubah || {})[t] || []);
      if (!baru.length) return;
      var posisi = {}; var a = data[t].slice();
      a.forEach(function (r, i) { posisi[r.id] = i; });
      baru.forEach(function (r) { var o = {}; KOLOM[t].forEach(function (k) { o[k] = r[k]; }); if (posisi[o.id] === undefined) { posisi[o.id] = a.length; a.push(o); } else a[posisi[o.id]] = o; });
      data[t] = a;
    });
    var p = perubahan.pengaturan || {};
    if (Object.keys(p).length) { var s = {}; for (var k in data.pengaturan) s[k] = data.pengaturan[k]; for (k in p) s[k] = p[k]; data.pengaturan = s; }
  }
  /** Terapkan jawaban tulis. Bila ada perubahan lain di server, ambil ulang seluruh data di latar. */
  function terima(res) {
    var cocok = res.versiLama === data.versi;
    gabung(res.perubahan);
    if (cocok) data.versi = res.versi;
    awetkan(); kabari();
    // jawaban tidak membawa seluruh perubahan (mis. kirim ulang): tunggu data lengkap sebelum bilang selesai
    return cocok ? Promise.resolve() : sinkron().catch(function () { });
  }

  /** Ambil data terbaru. Tidak pernah dipakai bila bertabrakan dengan penyimpanan (agar tidak terhitung dua kali). */
  function sinkron(opsi) {
    opsi = opsi || {};
    if (sinkronJalan) return sinkronJalan;
    var g = generasi;
    function coba() {
      if (g !== generasi) return Promise.resolve(false);
      if (aktifTulis) return rantai.then(coba);                 // tunggu antrean simpan selesai
      var nomor = nomorTulis;
      return panggil('getData', { versi: data && !opsi.segar ? data.versi : '', segar: !!opsi.segar }).then(function (p) {
        if (g !== generasi) return false;
        if (nomor !== nomorTulis) return coba();                // ada simpan baru selagi mengambil: ulangi
        terakhirSinkron = Date.now();
        if (p.sama) return false;
        data = dariPaket(p); awetkan(); kabari(); return true;
      });
    }
    sinkronJalan = coba().then(function (berubah) { if (g === generasi) sinkronJalan = null; return berubah; },
      function (e) { if (g === generasi) sinkronJalan = null; throw e; });
    return sinkronJalan;
  }

  /** Tulis yang tampil seketika. Dikirim berurutan; hasilnya lewat promise. */
  function catat(op, p) {
    var db = lihat(), pratinjau = Logika.operasi[op](db, p, env());   // validasi di HP dulu → galat langsung tampil
    var item = { op: op, p: p, status: 'kirim' };
    antre.push(item); kabari();
    var g = generasi;
    aktifTulis++; nomorTulis++;
    var segarkan = Promise.resolve();
    var kirim = rantai.then(function () {
      if (g !== generasi) throw GalatApi('SESI', 'Sesi berakhir.');
      return panggil(op, p);
    }).then(function (res) {
      if (g === generasi) { aktifTulis--; antre.splice(antre.indexOf(item), 1); segarkan = terima(res); }
      return res.hasil;
    }, function (e) {
      if (g === generasi) {
        aktifTulis--; antre.splice(antre.indexOf(item), 1); kabari();
        if (e.code === 'SESI') App.keluar(e.message); else sinkron().catch(function () { });
      }
      throw e;
    });
    rantai = kirim.catch(function () { });          // antrean tidak menunggu penyegaran (mencegah saling tunggu)
    return { sementara: pratinjau.hasil, janji: kirim.then(function (hasil) { return segarkan.then(function () { return hasil; }); }) };
  }

  /** Tulis yang menunggu server (koreksi, kelola siswa, pengaturan). */
  function tulis(op, p) {
    var g = generasi;
    aktifTulis++; nomorTulis++;
    var segarkan = Promise.resolve();
    var kirim = rantai.then(function () { return panggil(op, p); }).then(function (res) { if (g === generasi) { aktifTulis--; segarkan = terima(res); } return res.hasil; }, function (e) {
      if (g === generasi) aktifTulis--;
      if (e.code === 'SESI') App.keluar(e.message);
      else if (data) sinkron().catch(function () { });
      throw e;
    });
    rantai = kirim.catch(function () { });
    return kirim.then(function (hasil) { return segarkan.then(function () { return hasil; }); });
  }

  return {
    pakaiPaket: function (p) { data = dariPaket(p); terakhirSinkron = Date.now(); awetkan(); kabari(); },
    pulihkan: function () { var d = Simpan.ambil('cp_data', true); if (d && d.siswa) { data = d; kabari(); return true; } return false; },
    kosongkan: function () { generasi++; aktifTulis = 0; data = null; antre = []; memo = null; sinkronJalan = null; rantai = Promise.resolve(); clearTimeout(tmr); Simpan.hapus('cp_data'); },
    ada: function () { return !!data; },
    lihat: lihat, h: h, siswa: siswa, catat: catat, tulis: tulis, sinkron: sinkron,
    basi: function () { return Date.now() - terakhirSinkron > 30000; },
    tertunda: function () { return antre.length; },
    langganan: function (f) { pendengar.push(f); },
    cadanganDibuat: function (w) { data.cadanganTerakhir = w; awetkan(); kabari(); }
  };
})();

/* ---------- MODE DEMO: "server" kecil di peramban, memakai logika yang sama ---------- */
var Demo = (function () {
  var KUNCI = 'cp_demo_v1', db = null, resetTiket = {};

  function contoh() {
    var d = { versi: 1, pin: '123456', siswa: [], transaksi: [], pinjaman: [], pengembalian: [], cadanganTerakhir: '',
      pengaturan: { NamaSekolah: 'SD Negeri Harapan', NamaPengelola: 'Ibu Pengelola', KopLaporan: 'Laporan Tabungan Siswa', TahunAjaran: '2026/2027', TerakhirNaikKelas: '' } };
    var nama = ['Alya Putri', 'Budi Santoso', 'Citra Lestari', 'Dimas Pratama', 'Eka Saputra', 'Fajar Nugroho', 'Gita Rahmawati', 'Hafiz Ramadhan', 'Intan Permata', 'Joko Susilo', 'Kirana Dewi', 'Lutfi Hakim', 'Maya Anggraini', 'Nadia Kusuma', 'Oki Firmansyah', 'Putri Amelia', 'Rizky Maulana', 'Salsabila Az Zahra', 'Teguh Wibowo', 'Umi Kalsum', 'Vino Aditya', 'Wulan Sari', 'Yusuf Alfarizi', 'Zahra Nabila'];
    var benih = 11, acak = function (m) { benih = (benih * 48271) % 2147483647; return benih % m; };
    var hari = function (n) { var t = new Date(); t.setDate(t.getDate() - n); return isoDari(t); };
    var no = 0;
    nama.forEach(function (n, i) {
      d.siswa.push({ id: 'S' + ('000' + (i + 1)).slice(-4), nama: n, kelas: 1 + (i % 6), status: 'Aktif', dibuat: hari(60) + ' 07:00:00', diubah: hari(60) + ' 07:00:00', idReq: 'demo-s' + i });
    });
    var tambah = function (s, jenis, nom, n, jam) {
      no++;
      d.transaksi.push({ id: 'T' + ('00000' + no).slice(-6), tanggal: hari(n), siswaId: s.id, jenis: jenis, nominal: nom, catatan: '', status: 'AKTIF', input: hari(n) + ' ' + jam, diubah: hari(n) + ' ' + jam, idReq: 'demo-t' + no });
    };
    for (var h = 40; h >= 0; h--) {
      d.siswa.forEach(function (s) { if (acak(100) < 22) tambah(s, 'SETORAN', [2000, 5000, 10000, 20000, 25000, 50000][acak(6)], h, '07:' + dua(10 + acak(45)) + ':00'); });
    }
    d.siswa.slice(0, 5).forEach(function (s, i) { tambah(s, 'SETORAN', 100000 + i * 25000, 41, '08:00:00'); });
    tambah(d.siswa[1], 'PENGAMBILAN', 20000, 1, '09:40:00');
    var envC = { sekarang: sekarangTeks(), batasTanggal: hariIni() };
    var p1 = Logika.operasi.simpanPinjaman(d, { idReq: 'demo-p1', nama: 'Ibu Sari (Koperasi)', nominal: 200000, tanggal: hari(9), catatan: '' }, envC);
    Logika.terapkan(d, p1);
    Logika.terapkan(d, Logika.operasi.simpanPengembalian(d, { idReq: 'demo-k1', pinjamanId: p1.hasil.id, nominal: 75000, tanggal: hari(2) }, envC));
    var p2 = Logika.operasi.simpanPinjaman(d, { idReq: 'demo-p2', nama: 'Pak Ahmad (Kegiatan)', nominal: 100000, tanggal: hari(20), catatan: '' }, envC);
    Logika.terapkan(d, p2);
    Logika.terapkan(d, Logika.operasi.simpanPengembalian(d, { idReq: 'demo-k2', pinjamanId: p2.hasil.id, nominal: 100000, tanggal: hari(12) }, envC));
    return d;
  }
  function muat() {
    if (db) return db;
    db = Simpan.ambil(KUNCI);
    if (!db || !db.siswa) { db = contoh(); awet(); }
    return db;
  }
  function awet() { Simpan.taruh(KUNCI, db); }
  function paket() {
    var out = { versi: String(db.versi), pengaturan: db.pengaturan, cadanganTerakhir: db.cadanganTerakhir };
    Logika.TABEL.forEach(function (t) { out[t] = db[t].map(function (r) { return KOLOM[t].map(function (k) { return r[k] === undefined ? '' : r[k]; }); }); });
    return out;
  }
  function cekPin(p) { if (String(p) !== db.pin) throw GalatApi('PIN_SALAH', 'PIN salah.'); }

  function jalankan(aksi, p) {
    muat();
    var env = { sekarang: sekarangTeks(), batasTanggal: hariIni() };
    if (aksi === 'login') { cekPin(p.pin); return { token: 'demo', kedaluwarsa: Date.now() + 12 * 3600000, paket: paket() }; }
    if (aksi === 'getData') return p.versi && p.versi === String(db.versi) ? { sama: true } : paket();
    if (Logika.operasi[aksi]) {
      var lama = String(db.versi), c = Logika.operasi[aksi](db, p, env);
      var berubah = Object.keys(c.baru).length || Object.keys(c.ubah).length || Object.keys(c.pengaturan).length;
      Logika.terapkan(db, c);
      if (berubah) db.versi++;
      awet();
      return { perubahan: { baru: c.baru, ubah: c.ubah, pengaturan: c.pengaturan }, hasil: c.hasil, versiLama: lama, versi: String(db.versi) };
    }
    if (aksi === 'gantiPin') {
      cekPin(p.pinLama);
      if (!/^\d{6}$/.test(p.pinBaru) || /^(\d)\1{5}$/.test(p.pinBaru)) throw GalatApi('VALIDASI', 'PIN terlalu mudah ditebak.');
      db.pin = p.pinBaru; awet(); return { token: 'demo', kedaluwarsa: Date.now() + 12 * 3600000 };
    }
    if (aksi === 'cadangkan') { db.cadanganTerakhir = env.sekarang; db.versi++; awet(); return { nama: 'Cadangan demo', waktu: env.sekarang }; }
    if (aksi === 'mintaReset') {
      if (p.kata !== 'RESET') throw GalatApi('VALIDASI', 'Ketik RESET untuk melanjutkan.');
      cekPin(p.pin);
      var r = Logika.rencanaReset(db, p).ringkas;
      if (!r.boleh) throw GalatApi('KAS_MINUS', r.alasan);
      var tk = idReq(); resetTiket[tk] = { cakupan: p.cakupan, kelas: p.kelas, t: Date.now() };
      return { tokenKonfirmasi: tk, ringkas: r };
    }
    if (aksi === 'resetData') {
      var izin = resetTiket[p.tokenKonfirmasi];
      if (!izin) throw GalatApi('VALIDASI', 'Konfirmasi reset sudah tidak berlaku.');
      if (Date.now() - izin.t < 4500) throw GalatApi('VALIDASI', 'Tunggu hitung mundur selesai.');
      delete resetTiket[p.tokenKonfirmasi];
      var cr = Logika.resetData(db, izin, env);
      Logika.terapkan(db, cr); db.versi++; db.cadanganTerakhir = env.sekarang; awet();
      return { ringkas: cr.hasil, cadangan: 'Cadangan demo', paket: paket() };
    }
    throw GalatApi('VALIDASI', 'Aksi tidak dikenal.');
  }
  return {
    panggil: function (aksi, p) {
      return jeda(150).then(function () { return JSON.parse(JSON.stringify(jalankan(aksi, JSON.parse(JSON.stringify(p))))); });
    }
  };
})();
