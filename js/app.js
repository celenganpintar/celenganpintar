/* Router, navigasi, sesi, sinkronisasi latar, PWA. */
'use strict';
(function () {
  var isi = $('#isi'), nav = $('#nav'), spanduk = $('#spanduk');
  var halaman = null, namaHal = '', tmrKeluar = null, undangan = null;

  var NAV = [['beranda', 'house', 'Beranda'], ['siswa', 'users', 'Siswa'], ['setor', 'piggy-bank', 'Setor Cepat'], ['riwayat', 'history', 'Riwayat'], ['laporan', 'chart-column', 'Laporan']];
  nav.innerHTML = NAV.map(function (n) {
    var tengah = n[0] === 'setor';
    return '<a href="#/' + n[0] + '" data-tab="' + n[0] + '"' + (tengah ? ' class="tengah"' : '') + '>' + (tengah ? '<i>' + ikon(n[1]) + '</i>' : ikon(n[1])) + '<span>' + n[2] + '</span></a>';
  }).join('');

  function urai() {
    var h = location.hash.replace(/^#\/?/, ''), bagi = h.split('?'), jalur = bagi[0].split('/'), q = {};
    (bagi[1] || '').split('&').forEach(function (x) { if (!x) return; var k = x.split('='); q[k[0]] = decodeURIComponent(k[1] || ''); });
    return { nama: jalur[0] || 'beranda', arg: jalur[1] ? decodeURIComponent(jalur[1]) : '', q: q };
  }

  function rangka() {
    isi.innerHTML = '<div class="tumpuk" aria-busy="true"><div class="rangka" style="height:48px"></div><div class="rangka" style="height:170px"></div><div class="rangka"></div><div class="rangka"></div><div class="rangka"></div></div>';
  }

  function tampilkan() {
    var r = urai();
    if (halaman && halaman.lepas) halaman.lepas();
    halaman = null;
    Gerak.bersihkan();
    Lembar.buang();
    var masukDulu = !Sesi.aktif();
    var nama = masukDulu ? 'login' : r.nama === 'login' || !Halaman[r.nama] ? 'beranda' : r.nama;
    namaHal = nama;
    nav.hidden = masukDulu;
    isi.classList.toggle('polos', masukDulu);
    gambarSpanduk();
    if (!masukDulu && !Store.ada()) { rangka(); return; }
    var el = document.createElement('div');
    isi.innerHTML = ''; isi.appendChild(el);
    halaman = Halaman[nama].buat(el, r.arg, r.q) || {};
    var tab = Halaman[nama].tab || '';
    $$('a', nav).forEach(function (a) { if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    Gerak.keAtas();
    Gerak.muncul(el);
    Gerak.ukurUlang();
    if (!masukDulu && Store.basi()) Store.sinkron().catch(diamKecualiSesi);
  }

  function diamKecualiSesi(e) { if (e.code === 'SESI') App.keluar(e.message); }
  App.galat = function (e) { if (e.code === 'SESI') App.keluar(e.message); else notif(e.message, 'bad'); };

  function gambarSpanduk() {
    var teks = '', putus = false;
    if (!navigator.onLine && !MODE_DEMO) { teks = 'Tidak ada koneksi. Data hanya bisa dilihat, belum bisa menyimpan.'; putus = true; }
    else if (App.putus && Sesi.aktif()) { teks = 'Server belum terhubung. Yang tampil adalah data terakhir.'; putus = true; }
    else if (MODE_DEMO && Sesi.aktif()) teks = 'MODE DEMO — data contoh, tidak masuk ke Google Sheets';
    spanduk.hidden = !teks; spanduk.textContent = teks; spanduk.classList.toggle('putus', putus);
  }

  App.jaringan = function (putus) { if (!!App.putus !== putus) { App.putus = putus; gambarSpanduk(); } };

  App.jadwalKeluar = function () {
    clearTimeout(tmrKeluar);
    if (Sesi.sampai) tmrKeluar = setTimeout(function () { App.keluar('Sesi 12 jam berakhir. Masukkan PIN lagi.'); }, Math.max(0, Sesi.sampai - Date.now()));
  };
  App.sesudahMasuk = function () {
    var p = Store.lihat().pengaturan;
    Simpan.taruh('cp_sekolah', p.NamaSekolah);
    App.jadwalKeluar();
    if (urai().nama === 'login' || !location.hash) history.replaceState(null, '', '#/beranda');
    tampilkan();
  };
  App.keluar = function (pesan) {
    clearTimeout(tmrKeluar);
    Sesi.hapus(); Store.kosongkan(); Lembar.buang(); $('#cetak').innerHTML = '';
    App.pesanKeluar = pesan || '';
    history.replaceState(null, '', '#/beranda');
    tampilkan();
  };

  /* ---------- pasang di layar utama ---------- */
  function terpasang() { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone; }
  App.gambarPasang = function (wadah) {
    if (!wadah) return;
    if (!undangan || terpasang() || Simpan.ambil('cp_tanpa_banner')) { wadah.innerHTML = ''; wadah.hidden = true; return; }
    wadah.hidden = false;
    wadah.innerHTML = '<div class="kartu baris" style="padding:10px 12px"><span class="ikon-kotak">' + ikon('smartphone') + '</span><span class="tumbuh kecil"><b>Tambahkan ke layar utama</b></span><button type="button" class="tombol-kecil" data-pasang>Pasang</button><button type="button" class="tombol-kecil" data-nanti aria-label="Sembunyikan">' + ikon('x') + '</button></div>';
    $('[data-pasang]', wadah).addEventListener('click', pasang);
    $('[data-nanti]', wadah).addEventListener('click', function () { Simpan.taruh('cp_tanpa_banner', 1); wadah.hidden = true; });
  };
  function pasang() {
    if (!undangan) return App.petunjukPasang();
    undangan.prompt();
    undangan.userChoice.then(function () { undangan = null; App.gambarPasang($('#pasang')); });
  }
  App.petunjukPasang = function () {
    Lembar.buka({
      judul: 'Pasang di HP',
      html: terpasang() ? '<p>Aplikasi sudah terpasang dan sedang dibuka dari layar utama. 🎉</p>' :
        '<p><b>Android (Chrome)</b></p><ol style="padding-left:20px"><li>Ketuk menu ⋮ di kanan atas.</li><li>Pilih <b>Tambahkan ke layar utama</b> atau <b>Instal aplikasi</b>.</li><li>Ketuk <b>Instal</b>.</li></ol>' +
        '<p><b>iPhone (Safari)</b></p><ol style="padding-left:20px"><li>Ketuk tombol Bagikan.</li><li>Pilih <b>Tambah ke Layar Utama</b>.</li></ol>' +
        (undangan ? '<button type="button" class="tombol utama penuh" data-pasang>Pasang Sekarang</button>' : ''),
      pasang: function (el) { var b = $('[data-pasang]', el); if (b) b.addEventListener('click', function () { Lembar.tutup(pasang); }); }
    });
  };
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); undangan = e; App.gambarPasang($('#pasang')); });
  window.addEventListener('appinstalled', function () { undangan = null; App.gambarPasang($('#pasang')); notif('Aplikasi terpasang di layar utama.', 'ok'); });

  /* ---------- peristiwa global ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-trx]');
    if (t) { App.detailTransaksi(t.getAttribute('data-trx')); return; }
    if (e.target.closest('[data-kembali]')) { if (history.length > 1) history.back(); else location.hash = '#/beranda'; return; }
    var a = e.target.closest('a[href^="#/"]');
    if (a && a.getAttribute('href') === (location.hash || '#/beranda')) { e.preventDefault(); tampilkan(); }
  });
  window.addEventListener('hashchange', tampilkan);
  Store.langganan(function () {
    if (!halaman) { if (Sesi.aktif() && Store.ada() && namaHal !== 'login') tampilkan(); return; }
    if (halaman.perbarui && Sesi.aktif() && Store.ada()) { halaman.perbarui(); Gerak.muncul(isi); Gerak.ukurUlang(); }
  });
  function sinkronBila() { if (Sesi.aktif()) Store.sinkron().catch(diamKecualiSesi); else if (Sesi.token) App.keluar('Sesi berakhir. Masukkan PIN lagi.'); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && (Store.basi() || !Sesi.aktif())) sinkronBila(); });
  window.addEventListener('online', function () { gambarSpanduk(); if (halaman && halaman.perbarui && Sesi.aktif()) halaman.perbarui(); sinkronBila(); });
  window.addEventListener('offline', function () { gambarSpanduk(); if (halaman && halaman.perbarui && Sesi.aktif()) halaman.perbarui(); });
  window.addEventListener('beforeunload', function (e) { if (Store.tertunda()) { e.preventDefault(); e.returnValue = ''; } });
  var tmrUkur;
  window.addEventListener('resize', function () { clearTimeout(tmrUkur); tmrUkur = setTimeout(function () { $$('.besar, .sedang, .nominal', isi).forEach(muatkan); }, 150); });

  /* ---------- mulai ---------- */
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () { }); });
  }
  Gerak.mulai();
  if (Sesi.pulihkan()) {
    App.jadwalKeluar();
    var instan = Store.pulihkan();          // buka ulang tab: tampil tanpa menunggu server
    tampilkan();
    Store.sinkron().catch(function (e) {
      if (e.code === 'SESI') return App.keluar(e.message);
      if (!instan) {
        isi.innerHTML = '<div class="login">' + ikon('wifi-off') + '<p>' + esc(e.message) + '</p><button type="button" class="tombol utama" id="ulang">Coba lagi</button><button type="button" class="tombol" id="kePin">Masuk ulang</button></div>';
        $('#ulang').addEventListener('click', function () { location.reload(); });
        $('#kePin').addEventListener('click', function () { App.keluar(''); });
      }
    });
  } else {
    Sesi.hapus();
    tampilkan();
  }
  // bangunkan server Apps Script selagi pengelola mengetik PIN
  if (!MODE_DEMO && !Sesi.aktif()) fetch(URL_GAS, { mode: 'no-cors' }).catch(function () { });
})();
