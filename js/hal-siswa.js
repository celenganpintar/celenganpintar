/* Layar: Data Siswa, detail siswa, formulir siswa, koreksi transaksi. */
'use strict';

/* ---------- formulir tambah / ubah siswa ---------- */
App.formSiswa = function (id, opsiAwal) {
  var s = id ? Store.siswa(id) : null, req = idReq();
  var kelas = s ? s.kelas : (opsiAwal && opsiAwal.kelas) || 1;
  var pilihan = [1, 2, 3, 4, 5, 6].map(function (k) { return '<option value="' + k + '"' + (k === kelas ? ' selected' : '') + '>Kelas ' + k + '</option>'; }).join('');
  Lembar.buka({
    judul: s ? 'Ubah Data Siswa' : 'Tambah Siswa',
    html: '<form class="tumpuk" novalidate><div class="isian"><label for="fsNama">Nama lengkap</label><input id="fsNama" maxlength="60" autocomplete="off" autofocus value="' + esc(s ? s.nama : '') + '"></div>' +
      '<div class="isian"><label for="fsKelas">Kelas</label><select id="fsKelas">' + pilihan + '</select></div>' +
      (s ? '<div class="isian"><label for="fsStatus">Status</label><select id="fsStatus"><option' + (s.status === 'Aktif' ? ' selected' : '') + '>Aktif</option><option' + (s.status === 'Nonaktif' ? ' selected' : '') + '>Nonaktif</option></select><small>Siswa nonaktif tidak bisa menerima setoran. Saldonya tetap dihitung dan masih bisa diambil.</small></div>' : '') +
      '<p class="galat" role="alert"></p><button class="tombol utama penuh" type="submit">' + (s ? 'Simpan Perubahan' : 'Simpan Siswa') + '</button>' +
      (s ? '' : '<button class="tombol penuh" type="button" data-lanjut>Simpan &amp; tambah lagi</button>') + '</form>',
    pasang: function (isi) {
      var form = $('form', isi), gal = $('.galat', isi), sibuk = false;
      function kirim(lagi) {
        if (sibuk) return;
        var p = { nama: $('#fsNama', isi).value, kelas: Number($('#fsKelas', isi).value), status: s ? $('#fsStatus', isi).value : 'Aktif', idReq: req };
        if (s) p.id = s.id;
        if (p.nama.trim().length < 2) { gal.textContent = 'Nama siswa minimal 2 huruf.'; return; }
        sibuk = true; gal.textContent = '';
        var tombol = $$('button', form); tombol.forEach(function (b) { b.disabled = true; });
        Store.tulis('simpanSiswa', p).then(function (hasil) {
          notif((s ? 'Data diperbarui: ' : 'Siswa ditambahkan: ') + hasil.nama, 'ok');
          if (lagi) { req = idReq(); sibuk = false; tombol.forEach(function (b) { b.disabled = false; }); var n = $('#fsNama', isi); n.value = ''; n.focus(); }
          else if (isi.isConnected) Lembar.tutup();
        }, function (e) { sibuk = false; tombol.forEach(function (b) { b.disabled = false; }); gal.textContent = e.message; });
      }
      form.addEventListener('submit', function (e) { e.preventDefault(); kirim(false); });
      var lanjut = $('[data-lanjut]', isi); if (lanjut) lanjut.addEventListener('click', function () { kirim(true); });
    }
  });
};

/* ---------- detail & koreksi transaksi ---------- */
App.detailTransaksi = function (id) {
  var db = Store.lihat(), t = db.transaksi.filter(function (x) { return x.id === id; })[0];
  if (!t) return;
  if (t.tertunda) { notif('Transaksi ini masih disimpan. Tunggu sebentar.'); return; }
  var s = Store.siswa(t.siswaId) || { nama: '-', kelas: '-', id: '' };
  var batal = t.status === 'BATAL', masuk = t.jenis === 'SETORAN';
  var daftar = db.siswa.slice().sort(function (a, b) { return a.kelas - b.kelas || a.nama.localeCompare(b.nama, 'id'); })
    .map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === t.siswaId ? ' selected' : '') + '>Kelas ' + x.kelas + ' · ' + esc(x.nama) + '</option>'; }).join('');
  var info = '<table class="tabel-ringkas"><tbody><tr><td>Siswa</td><td>' + esc(s.nama) + '</td></tr><tr><td>Jenis</td><td class="' + (masuk ? 'masuk' : 'keluar') + '">' + (masuk ? 'Setoran' : 'Pengambilan') + '</td></tr>' +
    '<tr><td>Nominal</td><td>' + rp(t.nominal) + '</td></tr><tr><td>Tanggal</td><td>' + Logika.tglIndo(t.tanggal) + '</td></tr><tr><td>Dicatat</td><td>' + esc(String(t.input).slice(0, 16)) + '</td></tr>' +
    (t.catatan ? '<tr><td>Catatan</td><td>' + esc(t.catatan) + '</td></tr>' : '') + '</tbody></table>';
  Lembar.buka({
    judul: batal ? 'Transaksi Dibatalkan' : 'Koreksi Transaksi',
    html: batal ? info + '<p class="redup kecil">Transaksi batal tidak dihitung ke saldo, tetapi tetap tersimpan sebagai jejak.</p>' :
      info + '<form class="tumpuk" novalidate><div class="isian"><label for="kSiswa">Milik siswa</label><select id="kSiswa">' + daftar + '</select></div>' +
      '<div class="dua"><div class="isian"><label for="kNom">Nominal (Rp)</label><input id="kNom" inputmode="numeric" value="' + titikRibuan(t.nominal) + '"></div>' +
      '<div class="isian"><label for="kTgl">Tanggal</label><input id="kTgl" type="date" max="' + hariIni() + '" value="' + esc(t.tanggal) + '"></div></div>' +
      '<div class="isian"><label for="kCat">Catatan</label><input id="kCat" maxlength="120" value="' + esc(t.catatan) + '"></div>' +
      '<p class="galat" role="alert"></p><button class="tombol utama penuh" type="submit">Simpan Koreksi</button>' +
      '<button type="button" class="tombol penuh" data-ubah-siswa>' + ikon('pencil') + 'Ubah nama / kelas siswa</button>' +
      htmlTahan('Tahan untuk Batalkan Transaksi', 'bahaya', 'kBatal') + '</form>',
    pasang: function (isi) {
      var form = $('form', isi);
      if (!form) return;
      var gal = $('.galat', isi), tombol = $$('button', form), sibuk = false;
      function jalan(op, p, pesan) {
        if (sibuk) return;
        sibuk = true; gal.textContent = ''; tombol.forEach(function (b) { b.disabled = true; });
        Store.tulis(op, p).then(function () { notif(pesan, 'ok'); if (isi.isConnected) Lembar.tutup(); },
          function (e) { sibuk = false; tombol.forEach(function (b) { b.disabled = false; }); gal.textContent = e.message; Gerak.goyang(gal); });
      }
      pasangNominal($('#kNom', isi));
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var n = bacaNominal($('#kNom', isi));
        if (!n) { gal.textContent = 'Nominal harus lebih dari 0.'; return; }
        jalan('ubahTransaksi', { id: t.id, siswaId: $('#kSiswa', isi).value, nominal: n, tanggal: $('#kTgl', isi).value, catatan: $('#kCat', isi).value }, 'Koreksi disimpan. Saldo dihitung ulang.');
      });
      pasangTahan($('#kBatal', isi), function () { jalan('batalTransaksi', { id: t.id }, 'Transaksi dibatalkan.'); }, 900);
      $('[data-ubah-siswa]', isi).addEventListener('click', function () { App.formSiswa(t.siswaId); });
    }
  });
};

/* ==================== DAFTAR SISWA ==================== */
var SiswaIngat = { kelas: 0, urut: 'nama', nonaktif: false, cari: '' };
Halaman.siswa = {
  tab: 'siswa',
  buat: function (el, arg, q) {
    if (arg) return detailSiswa(el, arg);
    var S = SiswaIngat;
    if (q.kelas !== undefined) { S.kelas = Number(q.kelas); S.cari = ''; }
    el.innerHTML = '<div class="tumpuk" style="gap:10px">' +
      '<header class="kepala" style="margin:0"><div class="tumbuh"><h1>Data Siswa</h1><p class="potong" id="sekolah"></p></div><button type="button" class="bulat lime" id="tambah" aria-label="Tambah siswa">' + ikon('user-plus') + '</button></header>' +
      '<div class="cari">' + ikon('search') + '<input type="search" id="cari" placeholder="Cari nama siswa…" aria-label="Cari nama siswa" autocomplete="off" value="' + esc(S.cari) + '"></div>' +
      htmlSaringKelas(S.kelas) +
      '<div class="baris antara" style="flex-wrap:wrap;gap:6px"><span class="kecil redup" id="jumlah"></span><span class="baris" style="gap:6px"><button type="button" class="tombol-kecil" id="nonaktif"></button><button type="button" class="tombol-kecil" id="urut"></button></span></div>' +
      '<div class="daftar" id="hasil"></div></div>';

    function perbarui() {
      var db = Store.lihat(), h = Store.h(), cari = S.cari.toLowerCase();
      $('#sekolah', el).textContent = db.pengaturan.NamaSekolah || '';
      var a = db.siswa.filter(function (s) {
        return (S.nonaktif ? s.status !== 'Aktif' : s.status === 'Aktif') && (!S.kelas || s.kelas === S.kelas) && (!cari || s.nama.toLowerCase().indexOf(cari) > -1);
      }).sort(function (x, y) { return S.urut === 'saldo' ? h.siswa[y.id].saldo - h.siswa[x.id].saldo || x.nama.localeCompare(y.nama, 'id') : x.nama.localeCompare(y.nama, 'id'); });
      var total = a.reduce(function (n, s) { return n + h.siswa[s.id].saldo; }, 0);
      $('#jumlah', el).innerHTML = a.length + ' siswa · ' + uang(total);
      $('#urut', el).textContent = 'Urut: ' + (S.urut === 'saldo' ? 'Saldo' : 'A–Z');
      $('#nonaktif', el).textContent = S.nonaktif ? 'Lihat aktif' : 'Lihat nonaktif';
      $('#nonaktif', el).hidden = !S.nonaktif && !db.siswa.some(function (s) { return s.status !== 'Aktif'; });
      var wadah = $('#hasil', el);
      if (!a.length) {
        if (wadah._pengamat) wadah._pengamat.disconnect();
        wadah.innerHTML = htmlKosong(db.siswa.length ? 'Tidak ada siswa yang cocok.' : 'Belum ada siswa. Tambahkan siswa pertama Anda.');
        return;
      }
      daftarBertahap(wadah, a, function (s) {
        return '<a class="butir" href="#/siswa/' + esc(s.id) + '" data-muncul><span class="avatar">' + esc(inisial(s.nama)) + '</span><span class="tumbuh"><b class="dua-baris">' + esc(s.nama) + '</b><small>Kelas ' + s.kelas + (s.status === 'Aktif' ? '' : ' · nonaktif') + '</small></span><span class="kanan">' + uang(h.siswa[s.id].saldo).replace('class="uang', 'class="uang masuk') + '</span><span class="redup panah">' + ikon('chevron-right') + '</span></a>';
      }, 40);
    }
    perbarui();
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.kelas !== undefined) { S.kelas = Number(b.dataset.kelas); tekanSaring(el, b); $('#hasil', el)._tampil = 0; perbarui(); }
      else if (b.id === 'urut') { S.urut = S.urut === 'nama' ? 'saldo' : 'nama'; perbarui(); }
      else if (b.id === 'nonaktif') { S.nonaktif = !S.nonaktif; perbarui(); }
      else if (b.id === 'tambah') App.formSiswa(null, { kelas: S.kelas || 1 });
    });
    $('#cari', el).addEventListener('input', function () { S.cari = this.value.trim(); $('#hasil', el)._tampil = 0; perbarui(); });
    if (q.tambah) { history.replaceState(null, '', '#/siswa'); setTimeout(function () { App.formSiswa(null); }, 0); }
    return { perbarui: perbarui };
  }
};

/* ==================== DETAIL SISWA ==================== */
function detailSiswa(el, id) {
  el.innerHTML = '<div class="tumpuk"><header class="kepala" style="margin:0">' + tombolKembali() + '<div class="tumbuh"><h1>Detail Siswa</h1></div><button type="button" class="bulat" id="ubah" aria-label="Ubah data siswa">' + ikon('pencil') + '</button></header>' +
    '<div id="badan" class="tumpuk"></div></div>';
  function perbarui() {
    var s = Store.siswa(id), badan = $('#badan', el);
    if (!s) { badan.innerHTML = htmlKosong('Siswa tidak ditemukan.', '<a class="tombol" href="#/siswa">Ke daftar siswa</a>'); $('#ubah', el).hidden = true; return; }
    var h = Store.h().siswa[s.id], t = Logika.riwayat(Store.lihat(), { siswaId: s.id });
    badan.innerHTML = '<section class="sorot lime" data-muncul><b style="font-size:19px;display:block;line-height:1.3">' + esc(s.nama) + '</b><span class="label">Kelas ' + s.kelas + ' · ' + esc(s.status) + '</span><hr>' +
      '<span class="label">Saldo saat ini</span><span class="besar angka">' + uang(h.saldo) + '</span><hr><div class="duo"><div><span class="label">Total setoran</span><span class="sedang angka">' + uang(h.setor) + '</span></div><div><span class="label">Total diambil</span><span class="sedang angka">' + uang(h.ambil) + '</span></div></div></section>' +
      '<div class="dua">' + (s.status === 'Aktif' ? '<a class="tombol utama" href="#/setor?mode=setor&siswa=' + esc(s.id) + '">' + ikon('arrow-down-left') + 'Setor</a>' : '<button type="button" class="tombol" disabled>Nonaktif</button>') +
      '<a class="tombol" href="#/setor?mode=ambil&siswa=' + esc(s.id) + '">' + ikon('arrow-up-right') + 'Ambil</a></div>' +
      '<div class="seksi"><h2>Riwayat</h2><span class="redup kecil">' + t.length + ' transaksi</span></div><div class="daftar" id="rw"></div>';
    var rw = $('#rw', badan);
    if (!t.length) rw.innerHTML = htmlKosong('Belum ada transaksi.');
    else daftarBertahap(rw, t, function (x) { return barisTransaksi(x, { tanpaNama: true }); }, 30);
    requestAnimationFrame(function () { muatkan($('.besar', badan)); });
  }
  perbarui();
  el.addEventListener('click', function (e) { if (e.target.closest('#ubah')) App.formSiswa(id); });
  return { perbarui: perbarui };
}
