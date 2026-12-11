/* Komponen & utilitas antarmuka. */
'use strict';
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function esc(v) { return String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function ikon(n) { return '<svg class="ik" viewBox="0 0 24 24" aria-hidden="true">' + (IKON[n] || '') + '</svg>'; }

/* ---------- penyimpanan peramban yang aman ---------- */
var Simpan = {
  ambil: function (k, sesi) { try { return JSON.parse((sesi ? sessionStorage : localStorage).getItem(k)); } catch (e) { return null; } },
  taruh: function (k, v, sesi) { try { (sesi ? sessionStorage : localStorage).setItem(k, JSON.stringify(v)); } catch (e) { } },
  hapus: function (k) { try { sessionStorage.removeItem(k); localStorage.removeItem(k); } catch (e) { } }
};

/* ---------- angka & tanggal ---------- */
var Privasi = { sembunyi: !!Simpan.ambil('cp_sembunyi') };
function titikRibuan(n) { return String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function rp(n) { return (n < 0 ? '-Rp ' : 'Rp ') + titikRibuan(n); }
/** Nominal untuk tampilan; ikut disembunyikan oleh ikon mata. */
function uang(n, tanda) { return '<span class="uang">' + (Privasi.sembunyi ? 'Rp ••••••' : (tanda || '') + rp(n)) + '</span>'; }
function polos(n, tanda) { return Privasi.sembunyi ? '•••' : (n < 0 ? '-' : (tanda || '')) + titikRibuan(n); }
function dua(n) { return (n < 10 ? '0' : '') + n; }
function isoDari(d) { return d.getFullYear() + '-' + dua(d.getMonth() + 1) + '-' + dua(d.getDate()); }
function hariIni() { return isoDari(new Date()); }
function sekarangTeks() { var d = new Date(); return isoDari(d) + ' ' + dua(d.getHours()) + ':' + dua(d.getMinutes()) + ':' + dua(d.getSeconds()); }
function labelTanggal(s) {
  var k = new Date(); k.setDate(k.getDate() - 1);
  if (s === hariIni()) return 'Hari ini';
  if (s === isoDari(k)) return 'Kemarin';
  return Logika.tglIndo(s);
}
function waktuSingkat(t) {
  var jam = String(t.input || '').slice(11, 16);
  return t.tanggal === hariIni() && jam ? jam : labelTanggal(t.tanggal);
}
function inisial(nama) { var p = String(nama).trim().split(/\s+/); return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); }
function idReq() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
}
function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }

/* ---------- gerak: GSAP (muncul saat digulir), Motion (komponen), Lenis (gulir halus) ---------- */
var Gerak = (function () {
  var diam = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lenis = null, pemicu = [];
  function mulai() {
    if (window.gsap && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
    if (diam || !window.Lenis) return;
    // gulir sentuh tetap memakai gulir asli HP (tanpa jeda); Lenis menghaluskan roda mouse/trackpad
    lenis = new Lenis({ lerp: 0.14, smoothWheel: true, allowNestedScroll: true });
    if (window.gsap && window.ScrollTrigger) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
    } else {
      var raf = function (t) { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }
  function bersihkan() { pemicu.forEach(function (p) { p.kill(); }); pemicu = []; }
  /** Elemen [data-muncul] masuk dengan lembut; yang di bawah layar muncul saat digulir. */
  function muncul(akar) {
    var el = $$('[data-muncul]', akar);
    el.forEach(function (e) { e.removeAttribute('data-muncul'); });
    if (diam || !window.gsap || !window.ScrollTrigger || !el.length) return;
    var atas = [], bawah = [], h = window.innerHeight;
    el.forEach(function (e) { (e.getBoundingClientRect().top < h ? atas : bawah).push(e); });
    if (atas.length) gsap.fromTo(atas, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.28, stagger: 0.025, ease: 'power2.out', clearProps: 'opacity,transform' });
    if (bawah.length) {
      gsap.set(bawah, { opacity: 0, y: 22 });
      pemicu = pemicu.concat(ScrollTrigger.batch(bawah, {
        start: 'top 96%', once: true,
        onEnter: function (b) { gsap.to(b, { opacity: 1, y: 0, duration: 0.32, stagger: 0.04, ease: 'power2.out', clearProps: 'opacity,transform' }); }
      }));
      ScrollTrigger.refresh();
    }
    // jaring pengaman: konten tidak boleh tertinggal tak terlihat
    setTimeout(function () { atas.forEach(function (e) { if (e.isConnected) { e.style.opacity = ''; e.style.transform = ''; } }); }, 1200);
  }
  function anim(el, kf, opsi) { if (!diam && window.Motion && el) return Motion.animate(el, kf, opsi); return null; }
  function goyang(el) { anim(el, { x: [0, -12, 10, -7, 4, 0] }, { duration: 0.38 }); }
  function pop(el) { anim(el, { scale: [0.5, 1.08, 1], opacity: [0, 1, 1] }, { duration: 0.4, ease: 'easeOut' }); }
  /** Angka saldo berjalan dari nilai lama ke baru. */
  function hitungNaik(el, dari, ke) {
    if (!el) return;
    if (el._anim) el._anim.stop();
    if (diam || !window.Motion || Privasi.sembunyi || dari === ke) { el.textContent = Privasi.sembunyi ? 'Rp ••••••' : rp(ke); return; }
    el._anim = Motion.animate(dari, ke, { duration: 0.45, ease: 'easeOut', onUpdate: function (v) { el.textContent = rp(v); }, onComplete: function () { el.textContent = rp(ke); } });
  }
  return {
    mulai: mulai, muncul: muncul, bersihkan: bersihkan, anim: anim, goyang: goyang, pop: pop, hitungNaik: hitungNaik,
    keAtas: function () { if (lenis) lenis.scrollTo(0, { immediate: true, force: true }); window.scrollTo(0, 0); },
    ukurUlang: function () { if (lenis) lenis.resize(); },
    henti: function () { if (lenis) lenis.stop(); },
    lanjut: function () { if (lenis) lenis.start(); }
  };
})();

/* ---------- notifikasi ---------- */
function notif(pesan, jenis) {
  var d = document.createElement('div'); d.textContent = pesan; if (jenis) d.className = jenis;
  var w = $('#notif'); w.appendChild(d);
  while (w.children.length > 2) w.removeChild(w.firstChild);
  Gerak.anim(d, { opacity: [0, 1], y: [16, 0] }, { duration: 0.22 });
  setTimeout(function () { d.remove(); }, jenis === 'bad' ? 4800 : 2800);
}

/* ---------- lembar bawah (tombol Kembali Android ikut menutupnya) ---------- */
var Lembar = (function () {
  var aktif = null, lalu = null, mundur = false;   // mundur: history.back() belum selesai
  function tampil(o) {
    var tirai = document.createElement('div'); tirai.className = 'tirai';
    tirai.innerHTML = '<div class="lembar" role="dialog" aria-modal="true" data-lenis-prevent><div class="lembar-kepala"><h2></h2><button type="button" class="bulat" data-tutup aria-label="Tutup">' + ikon('x') + '</button></div><div class="lembar-isi tumpuk"></div></div>';
    var kotak = tirai.firstChild;
    $('h2', kotak).textContent = o.judul; kotak.setAttribute('aria-label', o.judul);
    var isi = $('.lembar-isi', kotak);
    if (o.html) isi.innerHTML = o.html;
    $('#lapisan').appendChild(tirai);
    document.body.classList.add('terkunci'); Gerak.henti();
    Gerak.anim(tirai, { opacity: [0, 1] }, { duration: 0.16 });
    Gerak.anim(kotak, { y: [60, 0] }, { type: 'spring', stiffness: 520, damping: 40 });
    var s = { el: tirai, isi: isi, o: o, fokus: document.activeElement };
    tirai.addEventListener('click', function (e) { if ((e.target === tirai && !o.wajib) || e.target.closest('[data-tutup]')) tutup(); });
    if (o.pasang) o.pasang(isi, s);
    var f = $('[autofocus]', isi) || $('[data-tutup]', kotak);
    try { f.focus({ preventScroll: true }); } catch (e) { }
    return s;
  }
  function buang() {
    if (!aktif) return;
    var s = aktif; aktif = null;
    s.el.remove();
    document.body.classList.remove('terkunci'); Gerak.lanjut();
    if (s.fokus && s.fokus.isConnected) try { s.fokus.focus({ preventScroll: true }); } catch (e) { }
    if (s.o.tutup) s.o.tutup();
  }
  function buka(o) {
    if (aktif) { var lama = aktif; aktif = null; lama.el.remove(); if (lama.o.tutup) lama.o.tutup(); aktif = tampil(o); return aktif; }
    if (!mundur) history.pushState({ lembar: 1 }, '');     // bila masih mundur, entri riwayat dipasang di popstate
    aktif = tampil(o);
    return aktif;
  }
  /** Tutup lembar; `sesudah` dijalankan setelah riwayat peramban kembali (aman untuk pindah halaman). */
  function tutup(sesudah) {
    if (!aktif) { if (sesudah) sesudah(); return; }
    buang();
    if (!mundur && history.state && history.state.lembar) { lalu = sesudah || null; mundur = true; history.back(); }
    else if (sesudah) sesudah();
  }
  window.addEventListener('popstate', function () {
    if (mundur) { mundur = false; if (aktif) history.pushState({ lembar: 1 }, ''); }
    else if (aktif) buang();
    if (lalu) { var f = lalu; lalu = null; f(); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && aktif && !aktif.o.wajib) tutup(); });
  return { buka: buka, tutup: tutup, buang: buang, aktif: function () { return aktif; } };
})();

/* ---------- tahan untuk konfirmasi ---------- */
function htmlTahan(label, kelas, id) {
  return '<button type="button" class="tombol tahan ' + (kelas || 'utama') + '"' + (id ? ' id="' + id + '"' : '') + '><i></i><span>' + ikon('hand') + '<b>' + esc(label) + '</b></span></button>';
}
function pasangTahan(btn, aksi, lama) {
  var t = null, isi = $('i', btn), mulaiPada = 0;
  lama = lama || 650;
  function mulai() {
    if (btn.disabled || t) return;
    mulaiPada = Date.now();
    isi.style.transition = 'transform ' + lama + 'ms linear';
    isi.style.transform = 'scaleX(1)';
    t = setTimeout(function () {
      t = null; reset();
      if (btn.disabled) return;
      if (navigator.vibrate) navigator.vibrate(25);
      aksi();
    }, lama);
  }
  function reset() { isi.style.transition = 'transform .15s'; isi.style.transform = 'scaleX(0)'; }
  function batal(e) {
    if (!t) return;
    clearTimeout(t); t = null; reset();
    if (e && e.type === 'pointerup' && Date.now() - mulaiPada < 300) notif('Tahan tombolnya sebentar sampai penuh.');
  }
  btn.addEventListener('pointerdown', function (e) { if (e.button > 0) return; try { btn.setPointerCapture(e.pointerId); } catch (x) { } mulai(); });
  btn.addEventListener('pointerup', batal);
  btn.addEventListener('pointercancel', batal);
  btn.addEventListener('pointermove', function (e) { var r = btn.getBoundingClientRect(); if (t && (e.clientX < r.left - 20 || e.clientX > r.right + 20 || e.clientY < r.top - 20 || e.clientY > r.bottom + 20)) batal(); });
  btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  btn.addEventListener('keydown', function (e) { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); mulai(); } });
  btn.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); batal(); } });
  btn.addEventListener('blur', function () { batal(); });
}

/* ---------- isian nominal dengan pemisah ribuan ---------- */
function bacaNominal(input) { return Number(String(input.value).replace(/\D/g, '')) || 0; }
function pasangNominal(input, saatUbah) {
  input.addEventListener('input', function () {
    var n = String(input.value).replace(/\D/g, '').replace(/^0+/, '').slice(0, 10);
    input.value = n ? titikRibuan(Number(n)) : '';
    if (saatUbah) saatUbah(Number(n) || 0);
  });
}

/* ---------- daftar panjang: digambar bertahap saat digulir ---------- */
function daftarBertahap(wadah, data, gambar, perBagian) {
  perBagian = perBagian || 40;
  if (wadah._pengamat) { wadah._pengamat.disconnect(); wadah._pengamat = null; }
  var n = Math.min(data.length, Math.max(perBagian, wadah._tampil || 0));
  var html = '';
  for (var i = 0; i < n; i++) html += gambar(data[i], i, data[i - 1]);
  wadah.innerHTML = html;
  wadah._tampil = n;
  if (n >= data.length) return;
  var sentinel = document.createElement('div'); sentinel.style.height = '2px'; wadah.appendChild(sentinel);
  var io = new IntersectionObserver(function (e) {
    if (!e[0].isIntersecting) return;
    var lagi = Math.min(data.length, n + perBagian), tambah = '';
    for (var j = n; j < lagi; j++) tambah += gambar(data[j], j, data[j - 1]);
    sentinel.insertAdjacentHTML('beforebegin', tambah);
    n = wadah._tampil = lagi;
    Gerak.ukurUlang();
    if (n >= data.length) { io.disconnect(); sentinel.remove(); }
    else { io.unobserve(sentinel); io.observe(sentinel); }
  }, { rootMargin: '600px' });
  io.observe(sentinel);
  wadah._pengamat = io;
}

/** Kecilkan huruf sampai nominal besar muat satu baris (tidak terpotong). */
function muatkan(el) {
  if (!el) return;
  el.style.fontSize = '';
  var ukuran = parseFloat(getComputedStyle(el).fontSize), i = 0;
  while (el.scrollWidth > el.clientWidth + 1 && i++ < 20) { ukuran -= 1.5; el.style.fontSize = ukuran + 'px'; }
}
