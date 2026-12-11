/* Celengan Pintar — logika bisnis MURNI (tanpa SpreadsheetApp / DOM).
 * Berkas yang sama dipakai di server (Apps Script), di frontend (js/logika.js) dan di uji Node.
 * Saldo, kas, dan sisa pinjaman SELALU dihitung dari transaksi aktif, tidak pernah disimpan sebagai sumber kebenaran.
 *
 * Setiap operasi tulis: op(db, p, env) → perubahan { baru, ubah, hapus, pengaturan, log, hasil }
 * dan TIDAK mengubah db. Pakai Logika.terapkan(db, perubahan) untuk menerapkannya.
 * env = { sekarang: 'yyyy-MM-dd HH:mm:ss', batasTanggal: 'yyyy-MM-dd' }
 */
var Logika = (function () {
  'use strict';

  var MAKS_NOMINAL = 1000000000;   // Rp 1 miliar per transaksi (pagar salah ketik)
  var TABEL = ['siswa', 'transaksi', 'pinjaman', 'pengembalian'];

  function galat(code, message) { var e = new Error(message); e.code = code; return e; }
  function rp(n) { var s = String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (n < 0 ? '-Rp ' : 'Rp ') + s; }

  /* ---------- validasi masukan ---------- */
  function teks(v, maks) {
    return String(v === undefined || v === null ? '' : v)
      .replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()
      .replace(/^[=+\-@\s]+/, '')                       // anti rumus Sheets
      .slice(0, maks || 120).trim();
  }
  function nominal(v) {
    var n = typeof v === 'number' ? v : Number(String(v).trim());
    if (!isFinite(n) || n !== Math.floor(n) || n <= 0) throw galat('VALIDASI', 'Nominal harus bilangan bulat lebih dari 0.');
    if (n > MAKS_NOMINAL) throw galat('VALIDASI', 'Nominal terlalu besar (maksimal ' + rp(MAKS_NOMINAL) + ').');
    return n;
  }
  function tanggalSah(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return false;
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return +m[1] >= 2000 && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
  }
  function tanggal(s, env) {
    if (!tanggalSah(s)) throw galat('VALIDASI', 'Tanggal tidak valid.');
    if (env && env.batasTanggal && s > env.batasTanggal) throw galat('VALIDASI', 'Tanggal tidak boleh melebihi hari ini.');
    return s;
  }
  function kelas(v) {
    var k = Number(v);
    if (!(k >= 1 && k <= 6 && k === Math.floor(k))) throw galat('VALIDASI', 'Kelas harus 1 sampai 6.');
    return k;
  }

  /* ---------- pembantu data ---------- */
  function cari(db, t, id) {
    var a = db[t];
    for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i];
    return null;
  }
  function cariReq(db, t, idReq) {
    if (!idReq) return null;
    var a = db[t];
    for (var i = a.length - 1; i >= 0; i--) if (a[i].idReq === idReq) return a[i];
    return null;
  }
  function idBaru(db, t, awalan, lebar) {
    var maks = 0;
    db[t].forEach(function (r) { var n = parseInt(String(r.id).replace(/^\D+/, ''), 10); if (n > maks) maks = n; });
    var s = String(maks + 1);
    while (s.length < lebar) s = '0' + s;
    return awalan + s;
  }
  function salin(o, patch) {
    var r = {}, k;
    for (k in o) r[k] = o[k];
    for (k in patch) r[k] = patch[k];
    return r;
  }
  function perubahanKosong(hasil) { return { baru: {}, ubah: {}, hapus: {}, pengaturan: {}, log: [], hasil: hasil || null }; }
  function wajibReq(p) {
    var id = teks(p.idReq, 64);
    if (!id) throw galat('VALIDASI', 'ID permintaan kosong.');
    return id;
  }

  /** Terapkan perubahan ke db (mengganti array tabel, tidak memutasi baris lama). */
  function terapkan(db, c) {
    TABEL.forEach(function (t) {
      var baru = (c.baru || {})[t], ubah = (c.ubah || {})[t], hapus = (c.hapus || {})[t];
      if (!baru && !ubah && !hapus) return;
      var a = db[t].slice();
      if (hapus) { var buang = {}; hapus.forEach(function (id) { buang[id] = 1; }); a = a.filter(function (r) { return !buang[r.id]; }); }
      if (ubah) {
        var peta = {}; ubah.forEach(function (r) { peta[r.id] = r; });
        a = a.map(function (r) { return peta[r.id] || r; });
      }
      if (baru) a = a.concat(baru);
      db[t] = a;
    });
    if (c.pengaturan) {
      var keys = Object.keys(c.pengaturan);
      if (keys.length) db.pengaturan = salin(db.pengaturan || {}, c.pengaturan);
    }
    return db;
  }

  /* ---------- perhitungan ---------- */
  function hitung(db) {
    var per = {}, i, r;
    for (i = 0; i < db.siswa.length; i++) per[db.siswa[i].id] = { setor: 0, ambil: 0, saldo: 0 };
    for (i = 0; i < db.transaksi.length; i++) {
      r = db.transaksi[i];
      var s = per[r.siswaId];
      if (!s || r.status !== 'AKTIF') continue;
      if (r.jenis === 'SETORAN') { s.setor += r.nominal; s.saldo += r.nominal; }
      else { s.ambil += r.nominal; s.saldo -= r.nominal; }
    }
    var totalTabungan = 0;
    for (var k in per) totalTabungan += per[k].saldo;

    var kembali = {};
    for (i = 0; i < db.pengembalian.length; i++) {
      r = db.pengembalian[i];
      if (r.status === 'AKTIF') kembali[r.pinjamanId] = (kembali[r.pinjamanId] || 0) + r.nominal;
    }
    var pinj = {}, sisaPinjaman = 0, pinjamanAktif = 0;
    for (i = 0; i < db.pinjaman.length; i++) {
      r = db.pinjaman[i];
      var k2 = kembali[r.id] || 0, batal = r.status === 'BATAL';
      var sisa = batal ? 0 : r.nominal - k2;
      pinj[r.id] = { kembali: k2, sisa: sisa, status: batal ? 'BATAL' : (sisa <= 0 ? 'LUNAS' : 'BELUM LUNAS') };
      sisaPinjaman += sisa;
      if (sisa > 0) pinjamanAktif++;
    }
    return { siswa: per, pinjaman: pinj, totalTabungan: totalTabungan, sisaPinjaman: sisaPinjaman, kas: totalTabungan - sisaPinjaman, pinjamanAktif: pinjamanAktif };
  }

  /** Saldo akhir-hari terendah seorang siswa sepanjang riwayatnya (untuk mencegah saldo minus di tanggal mana pun). */
  function saldoTerendah(db, siswaId) {
    var perHari = {};
    db.transaksi.forEach(function (t) {
      if (t.siswaId !== siswaId || t.status !== 'AKTIF') return;
      perHari[t.tanggal] = (perHari[t.tanggal] || 0) + (t.jenis === 'SETORAN' ? t.nominal : -t.nominal);
    });
    var saldo = 0, min = 0, tgl = '';
    Object.keys(perHari).sort().forEach(function (d) { saldo += perHari[d]; if (saldo < min) { min = saldo; tgl = d; } });
    return { min: min, tanggal: tgl, akhir: saldo };
  }

  /** Tolak perubahan yang membuat saldo siswa atau kas menjadi (lebih) negatif. */
  function periksaAman(db, c, siswaIds) {
    var tiruan = { siswa: db.siswa, transaksi: db.transaksi, pinjaman: db.pinjaman, pengembalian: db.pengembalian };
    terapkan(tiruan, { baru: c.baru, ubah: c.ubah, hapus: c.hapus });
    (siswaIds || []).forEach(function (id) {
      var s = cari(tiruan, 'siswa', id);
      if (!s) return;
      var lama = saldoTerendah(db, id), baru = saldoTerendah(tiruan, id);
      if (baru.akhir < Math.min(0, lama.akhir)) throw galat('SALDO_MINUS', 'Ditolak: saldo ' + s.nama + ' akan menjadi ' + rp(baru.akhir) + '.');
      if (baru.min < Math.min(0, lama.min)) throw galat('SALDO_MINUS', 'Ditolak: saldo ' + s.nama + ' pada ' + tglIndo(baru.tanggal) + ' akan menjadi ' + rp(baru.min) + '. Periksa tanggal dan nominalnya.');
    });
    var a = hitung(db), b = hitung(tiruan);
    if (b.kas < Math.min(0, a.kas)) throw galat('KAS_MINUS', 'Ditolak: Kas Tersedia akan menjadi ' + rp(b.kas) + '. Sebagian uang sedang dipinjam; catat pengembaliannya dulu.');
    return tiruan;
  }

  var BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function tglIndo(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? (+m[3]) + ' ' + BULAN[+m[2] - 1] + ' ' + m[1] : String(s || ''); }

  /* ---------- siswa ---------- */
  function kembar(db, nama, kls, kecualiId) {
    var n = nama.toLowerCase();
    return db.siswa.some(function (s) { return s.id !== kecualiId && s.status === 'Aktif' && s.kelas === kls && s.nama.toLowerCase() === n; });
  }
  function simpanSiswa(db, p, env) {
    if (!p.id) {
      var ada = cariReq(db, 'siswa', p.idReq);
      if (ada) return perubahanKosong(ada);
    }
    var nama = teks(p.nama, 60), kls = kelas(p.kelas);
    if (nama.length < 2) throw galat('VALIDASI', 'Nama siswa minimal 2 huruf.');
    var status = p.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif';
    if (status === 'Aktif' && kembar(db, nama, kls, p.id)) throw galat('DUPLIKAT', 'Sudah ada siswa bernama "' + nama + '" di kelas ' + kls + '. Tambahkan inisial agar bisa dibedakan.');
    var c = perubahanKosong();
    if (p.id) {
      var lama = cari(db, 'siswa', p.id);
      if (!lama) throw galat('TIDAK_ADA', 'Siswa tidak ditemukan.');
      var baru = salin(lama, { nama: nama, kelas: kls, status: status, diubah: env.sekarang });
      c.ubah.siswa = [baru];
      c.log.push({ aksi: 'UBAH_SISWA', sebelum: lama, sesudah: baru });
      c.hasil = baru;
    } else {
      var row = { id: idBaru(db, 'siswa', 'S', 4), nama: nama, kelas: kls, status: status, dibuat: env.sekarang, diubah: env.sekarang, idReq: wajibReq(p) };
      c.baru.siswa = [row];
      c.hasil = row;
    }
    return c;
  }

  /** Akhir tahun ajaran: kelas 1–5 naik satu tingkat, kelas 6 aktif menjadi Nonaktif (lulus). */
  function naikKelas(db, p, env) {
    var idReq = wajibReq(p);
    if ((db.pengaturan || {}).IdNaikKelas === idReq) return perubahanKosong({ naik: 0, lulus: 0 });
    var c = perubahanKosong({ naik: 0, lulus: 0 });
    c.ubah.siswa = db.siswa.filter(function (s) { return s.status === 'Aktif'; }).map(function (s) {
      if (s.kelas >= 6) { c.hasil.lulus++; return salin(s, { status: 'Nonaktif', diubah: env.sekarang }); }
      c.hasil.naik++;
      return salin(s, { kelas: s.kelas + 1, diubah: env.sekarang });
    });
    c.pengaturan = { IdNaikKelas: idReq, TerakhirNaikKelas: env.sekarang };
    c.log.push({ aksi: 'NAIK_KELAS', sebelum: '', sesudah: c.hasil });
    return c;
  }

  /* ---------- setoran & pengambilan ---------- */
  function simpanTransaksi(db, p, env) {
    var idReq = wajibReq(p);
    var ada = cariReq(db, 'transaksi', idReq);
    if (ada) return perubahanKosong(ada);                           // idempoten: tombol dua kali = satu transaksi
    var s = cari(db, 'siswa', p.siswaId);
    if (!s) throw galat('TIDAK_ADA', 'Siswa tidak ditemukan.');
    var jenis = p.jenis;
    if (jenis !== 'SETORAN' && jenis !== 'PENGAMBILAN') throw galat('VALIDASI', 'Jenis transaksi tidak dikenal.');
    if (jenis === 'SETORAN' && s.status !== 'Aktif') throw galat('VALIDASI', s.nama + ' berstatus nonaktif. Aktifkan dulu untuk menerima setoran.');
    var n = nominal(p.nominal), tgl = tanggal(p.tanggal, env);
    if (jenis === 'PENGAMBILAN') {
      var h = hitung(db), saldo = h.siswa[s.id].saldo;
      if (n > saldo) throw galat('SALDO_KURANG', 'Saldo ' + s.nama + ' hanya ' + rp(saldo) + '.');
      if (n > h.kas) throw galat('KAS_KURANG', 'Kas Tersedia hanya ' + rp(h.kas) + '. Sebagian uang tabungan sedang dipinjam.');
    }
    var row = { id: idBaru(db, 'transaksi', 'T', 6), tanggal: tgl, siswaId: s.id, jenis: jenis, nominal: n, catatan: teks(p.catatan, 120), status: 'AKTIF', input: env.sekarang, diubah: env.sekarang, idReq: idReq };
    var c = perubahanKosong(row);
    c.baru.transaksi = [row];
    periksaAman(db, c, [s.id]);
    return c;
  }
  function ubahTransaksi(db, p, env) {
    var lama = cari(db, 'transaksi', p.id);
    if (!lama) throw galat('TIDAK_ADA', 'Transaksi tidak ditemukan.');
    if (lama.status !== 'AKTIF') throw galat('VALIDASI', 'Transaksi yang sudah dibatalkan tidak bisa diubah.');
    var siswaId = p.siswaId || lama.siswaId;
    if (!cari(db, 'siswa', siswaId)) throw galat('TIDAK_ADA', 'Siswa tidak ditemukan.');
    var baru = salin(lama, {
      siswaId: siswaId, tanggal: tanggal(p.tanggal, env), nominal: nominal(p.nominal),
      catatan: teks(p.catatan, 120), diubah: env.sekarang
    });
    var c = perubahanKosong(baru);
    c.ubah.transaksi = [baru];
    periksaAman(db, c, siswaId === lama.siswaId ? [siswaId] : [lama.siswaId, siswaId]);
    c.log.push({ aksi: 'KOREKSI_TRANSAKSI', sebelum: lama, sesudah: baru });
    return c;
  }
  function batalTransaksi(db, p, env) {
    var lama = cari(db, 'transaksi', p.id);
    if (!lama) throw galat('TIDAK_ADA', 'Transaksi tidak ditemukan.');
    if (lama.status === 'BATAL') return perubahanKosong(lama);
    var baru = salin(lama, { status: 'BATAL', diubah: env.sekarang });
    var c = perubahanKosong(baru);
    c.ubah.transaksi = [baru];
    periksaAman(db, c, [lama.siswaId]);
    c.log.push({ aksi: 'BATAL_TRANSAKSI', sebelum: lama, sesudah: baru });
    return c;
  }

  /* ---------- pinjaman & pengembalian ---------- */
  function barisPinjaman(row, kembali) {
    var sisa = row.status === 'BATAL' ? 0 : row.nominal - kembali;
    return salin(row, { kembali: kembali, sisa: sisa, status: row.status === 'BATAL' ? 'BATAL' : (sisa <= 0 ? 'LUNAS' : 'BELUM LUNAS') });
  }
  function namaPeminjam(v) {
    var n = teks(v, 60);
    if (n.length < 2) throw galat('VALIDASI', 'Nama peminjam minimal 2 huruf.');
    return n;
  }
  function simpanPinjaman(db, p, env) {
    var idReq = wajibReq(p);
    var ada = cariReq(db, 'pinjaman', idReq);
    if (ada) return perubahanKosong(ada);
    var n = nominal(p.nominal), nama = namaPeminjam(p.nama), tgl = tanggal(p.tanggal, env);
    var kas = hitung(db).kas;
    if (n > kas) throw galat('KAS_KURANG', 'Kas Tersedia hanya ' + rp(kas) + '.');
    var row = { id: idBaru(db, 'pinjaman', 'P', 4), tanggal: tgl, nama: nama, nominal: n, kembali: 0, sisa: n, status: 'BELUM LUNAS', catatan: teks(p.catatan, 120), input: env.sekarang, diubah: env.sekarang, idReq: idReq };
    var c = perubahanKosong(row);
    c.baru.pinjaman = [row];
    return c;
  }
  function ubahPinjaman(db, p, env) {
    var lama = cari(db, 'pinjaman', p.id);
    if (!lama) throw galat('TIDAK_ADA', 'Pinjaman tidak ditemukan.');
    if (lama.status === 'BATAL') throw galat('VALIDASI', 'Pinjaman sudah dibatalkan.');
    var n = nominal(p.nominal), tgl = tanggal(p.tanggal, env);
    var kembali = hitung(db).pinjaman[lama.id].kembali;
    if (n < kembali) throw galat('VALIDASI', 'Nominal tidak boleh kurang dari yang sudah dikembalikan (' + rp(kembali) + ').');
    var awal = db.pengembalian.filter(function (k) { return k.pinjamanId === lama.id && k.status === 'AKTIF'; }).map(function (k) { return k.tanggal; }).sort()[0];
    if (awal && tgl > awal) throw galat('VALIDASI', 'Tanggal pinjam tidak boleh setelah tanggal pengembalian pertama (' + tglIndo(awal) + ').');
    var baru = barisPinjaman(salin(lama, { nama: namaPeminjam(p.nama), tanggal: tgl, nominal: n, catatan: teks(p.catatan, 120), diubah: env.sekarang }), kembali);
    var c = perubahanKosong(baru);
    c.ubah.pinjaman = [baru];
    periksaAman(db, c, []);
    c.log.push({ aksi: 'KOREKSI_PINJAMAN', sebelum: lama, sesudah: baru });
    return c;
  }
  function batalPinjaman(db, p, env) {
    var lama = cari(db, 'pinjaman', p.id);
    if (!lama) throw galat('TIDAK_ADA', 'Pinjaman tidak ditemukan.');
    if (lama.status === 'BATAL') return perubahanKosong(lama);
    if (hitung(db).pinjaman[lama.id].kembali > 0) throw galat('VALIDASI', 'Batalkan dulu catatan pengembaliannya, baru batalkan pinjaman ini.');
    var baru = barisPinjaman(salin(lama, { status: 'BATAL', diubah: env.sekarang }), 0);
    var c = perubahanKosong(baru);
    c.ubah.pinjaman = [baru];
    c.log.push({ aksi: 'BATAL_PINJAMAN', sebelum: lama, sesudah: baru });
    return c;
  }
  function simpanPengembalian(db, p, env) {
    var idReq = wajibReq(p);
    var ada = cariReq(db, 'pengembalian', idReq);
    if (ada) return perubahanKosong(ada);
    var pj = cari(db, 'pinjaman', p.pinjamanId);
    if (!pj || pj.status === 'BATAL') throw galat('TIDAK_ADA', 'Pinjaman tidak ditemukan.');
    var n = nominal(p.nominal), tgl = tanggal(p.tanggal, env);
    var st = hitung(db).pinjaman[pj.id];
    if (st.sisa <= 0) throw galat('VALIDASI', 'Pinjaman ini sudah lunas.');
    if (n > st.sisa) throw galat('VALIDASI', 'Melebihi sisa pinjaman (' + rp(st.sisa) + ').');
    if (tgl < pj.tanggal) throw galat('VALIDASI', 'Tanggal pengembalian tidak boleh sebelum tanggal pinjam (' + tglIndo(pj.tanggal) + ').');
    var row = { id: idBaru(db, 'pengembalian', 'K', 5), pinjamanId: pj.id, tanggal: tgl, nominal: n, status: 'AKTIF', input: env.sekarang, diubah: env.sekarang, idReq: idReq };
    var c = perubahanKosong(row);
    c.baru.pengembalian = [row];
    c.ubah.pinjaman = [barisPinjaman(salin(pj, { diubah: env.sekarang }), st.kembali + n)];
    return c;
  }
  function batalPengembalian(db, p, env) {
    var lama = cari(db, 'pengembalian', p.id);
    if (!lama) throw galat('TIDAK_ADA', 'Catatan pengembalian tidak ditemukan.');
    if (lama.status === 'BATAL') return perubahanKosong(lama);
    var baru = salin(lama, { status: 'BATAL', diubah: env.sekarang });
    var c = perubahanKosong(baru);
    c.ubah.pengembalian = [baru];
    var pj = cari(db, 'pinjaman', lama.pinjamanId);
    if (pj) c.ubah.pinjaman = [barisPinjaman(salin(pj, { diubah: env.sekarang }), hitung(db).pinjaman[pj.id].kembali - lama.nominal)];
    periksaAman(db, c, []);
    c.log.push({ aksi: 'BATAL_PENGEMBALIAN', sebelum: lama, sesudah: baru });
    return c;
  }

  /* ---------- reset ---------- */
  var CAKUPAN = { transaksi: 'Hanya transaksi tabungan', pinjaman: 'Hanya pinjaman', kelas: 'Data satu kelas', semua: 'Semua data' };
  function rencanaReset(db, p) {
    var cakupan = p.cakupan;
    if (!CAKUPAN[cakupan]) throw galat('VALIDASI', 'Cakupan reset tidak dikenal.');
    var h = {}, ids = function (a) { return a.map(function (r) { return r.id; }); };
    if (cakupan === 'transaksi') h.transaksi = ids(db.transaksi);
    if (cakupan === 'pinjaman' || cakupan === 'semua') { h.pinjaman = ids(db.pinjaman); h.pengembalian = ids(db.pengembalian); }
    if (cakupan === 'semua') { h.siswa = ids(db.siswa); h.transaksi = ids(db.transaksi); }
    if (cakupan === 'kelas') {
      var k = kelas(p.kelas), milik = {};
      h.siswa = ids(db.siswa.filter(function (s) { return s.kelas === k; }));
      h.siswa.forEach(function (id) { milik[id] = 1; });
      h.transaksi = ids(db.transaksi.filter(function (t) { return milik[t.siswaId]; }));
    }
    var sesudah = { siswa: db.siswa, transaksi: db.transaksi, pinjaman: db.pinjaman, pengembalian: db.pengembalian };
    terapkan(sesudah, { hapus: h });
    var a = hitung(db), b = hitung(sesudah);
    var ringkas = {
      cakupan: cakupan, label: CAKUPAN[cakupan] + (cakupan === 'kelas' ? ' (kelas ' + Number(p.kelas) + ')' : ''),
      jumlahSiswa: (h.siswa || []).length, jumlahTransaksi: (h.transaksi || []).length, jumlahPinjaman: (h.pinjaman || []).length,
      totalTabungan: a.totalTabungan - b.totalTabungan, sisaPinjaman: a.sisaPinjaman - b.sisaPinjaman,
      kasSesudah: b.kas, boleh: b.kas >= 0 || b.kas >= a.kas, alasan: ''
    };
    if (!ringkas.boleh) ringkas.alasan = 'Masih ada pinjaman ' + rp(b.sisaPinjaman) + ' yang belum kembali. Jika reset ini dijalankan, Kas Tersedia menjadi ' + rp(b.kas) + '. Lunasi pinjaman dulu, atau pilih "Semua data".';
    return { hapus: h, ringkas: ringkas };
  }
  function resetData(db, p, env) {
    var r = rencanaReset(db, p);
    if (!r.ringkas.boleh) throw galat('KAS_MINUS', r.ringkas.alasan);
    var c = perubahanKosong(r.ringkas);
    c.hapus = r.hapus;
    c.log.push({ aksi: 'RESET', sebelum: r.ringkas, sesudah: 'Data dihapus pada ' + env.sekarang });
    return c;
  }

  /* ---------- pengaturan ---------- */
  var KUNCI_PENGATURAN = ['NamaSekolah', 'NamaPengelola', 'KopLaporan', 'TahunAjaran'];
  function simpanPengaturan(db, p, env) {
    var c = perubahanKosong();
    KUNCI_PENGATURAN.forEach(function (k) { if (p[k] !== undefined) c.pengaturan[k] = teks(p[k], 120); });
    c.hasil = c.pengaturan;
    c.log.push({ aksi: 'UBAH_PENGATURAN', sebelum: db.pengaturan || {}, sesudah: c.pengaturan });
    return c;
  }

  /* ---------- kueri ---------- */
  function ringkasan(db) {
    var h = hitung(db);
    return { totalTabungan: h.totalTabungan, kas: h.kas, sisaPinjaman: h.sisaPinjaman, pinjamanAktif: h.pinjamanAktif, jumlahSiswa: db.siswa.filter(function (s) { return s.status === 'Aktif'; }).length };
  }
  function banding(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
  function urutNama(a, b) { return a.nama.localeCompare(b.nama, 'id'); }

  /** Peringkat berdasarkan TOTAL SETORAN; saldo saat ini ditampilkan terpisah. kls = 0 → semua kelas. */
  function topPenabung(db, kls, h) {
    h = h || hitung(db);
    return db.siswa.filter(function (s) { return s.status === 'Aktif' && (!kls || s.kelas === Number(kls)) && h.siswa[s.id].setor > 0; })
      .map(function (s) { return { id: s.id, nama: s.nama, kelas: s.kelas, totalSetor: h.siswa[s.id].setor, saldo: h.siswa[s.id].saldo }; })
      .sort(function (a, b) { return b.totalSetor - a.totalSetor || urutNama(a, b); });
  }

  function riwayat(db, f) {
    f = f || {};
    var siswa = {};
    db.siswa.forEach(function (s) { siswa[s.id] = s; });
    return db.transaksi.filter(function (t) {
      var s = siswa[t.siswaId];
      if (!s) return false;
      if (f.siswaId && t.siswaId !== f.siswaId) return false;
      if (f.kelas && s.kelas !== Number(f.kelas)) return false;
      if (f.jenis && t.jenis !== f.jenis) return false;
      if (f.dari && t.tanggal < f.dari) return false;
      if (f.sampai && t.tanggal > f.sampai) return false;
      return true;
    }).sort(function (a, b) { return banding(b.tanggal, a.tanggal) || banding(b.input, a.input) || banding(b.id, a.id); });
  }

  function laporanKelas(db, p) {
    var k = kelas(p.kelas);
    if (!tanggalSah(p.dari) || !tanggalSah(p.sampai)) throw galat('VALIDASI', 'Periode laporan tidak valid.');
    if (p.dari > p.sampai) throw galat('VALIDASI', 'Tanggal "dari" tidak boleh setelah tanggal "sampai".');
    var per = {};
    db.siswa.forEach(function (s) { if (s.kelas === k) per[s.id] = { id: s.id, nama: s.nama, aktif: s.status === 'Aktif', awal: 0, setor: 0, ambil: 0, akhir: 0 }; });
    db.transaksi.forEach(function (t) {
      var b = per[t.siswaId];
      if (!b || t.status !== 'AKTIF' || t.tanggal > p.sampai) return;
      var v = t.jenis === 'SETORAN' ? t.nominal : -t.nominal;
      b.akhir += v;
      if (t.tanggal < p.dari) b.awal += v;
      else if (v > 0) b.setor += t.nominal;
      else b.ambil += t.nominal;
    });
    var baris = Object.keys(per).map(function (id) { return per[id]; })
      .filter(function (b) { return b.aktif || b.akhir || b.setor || b.ambil || b.awal; }).sort(urutNama);
    var total = { awal: 0, setor: 0, ambil: 0, akhir: 0 };
    baris.forEach(function (b) { total.awal += b.awal; total.setor += b.setor; total.ambil += b.ambil; total.akhir += b.akhir; });
    return { kelas: k, dari: p.dari, sampai: p.sampai, baris: baris, total: total };
  }

  return {
    TABEL: TABEL, CAKUPAN: CAKUPAN, KUNCI_PENGATURAN: KUNCI_PENGATURAN, MAKS_NOMINAL: MAKS_NOMINAL,
    galat: galat, rp: rp, teks: teks, tanggalSah: tanggalSah, tglIndo: tglIndo,
    terapkan: terapkan, hitung: hitung, ringkasan: ringkasan, topPenabung: topPenabung, riwayat: riwayat, laporanKelas: laporanKelas, rencanaReset: rencanaReset,
    operasi: {
      simpanSiswa: simpanSiswa, naikKelas: naikKelas,
      simpanTransaksi: simpanTransaksi, ubahTransaksi: ubahTransaksi, batalTransaksi: batalTransaksi,
      simpanPinjaman: simpanPinjaman, ubahPinjaman: ubahPinjaman, batalPinjaman: batalPinjaman,
      simpanPengembalian: simpanPengembalian, batalPengembalian: batalPengembalian,
      simpanPengaturan: simpanPengaturan
    },
    resetData: resetData
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Logika;
