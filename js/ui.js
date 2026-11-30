/* Pustaka UI kecil: templat HTML aman, format Rp/tanggal, toast, sheet, konfirmasi, QR, unduh. */
(function () {
  'use strict';
  var CP = window.CP = window.CP || {};
  function Safe(s) { this.s = s; }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function part(v) { if (v instanceof Safe) return v.s; if (Array.isArray(v)) return v.map(part).join(''); return esc(v); }
  CP.html = function (st) { var o = st[0]; for (var i = 1; i < arguments.length; i++) o += part(arguments[i]) + st[i]; return new Safe(o); };
  CP.raw = function (s) { return new Safe(String(s)); };
  CP.esc = esc;
  CP.str = function (v) { return v instanceof Safe ? v.s : String(v == null ? '' : v); };
  var $ = CP.$ = function (s, r) { return (r || document).querySelector(s); };
  CP.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var nf = new Intl.NumberFormat('id-ID');
  CP.num = function (n) { return nf.format(Math.round(Number(n) || 0)); };
  CP.rp = function (n) { n = Math.round(Number(n) || 0); return (n < 0 ? '−' : '') + 'Rp ' + nf.format(Math.abs(n)); };
  CP.rpS = function (n) { n = Number(n) || 0; var a = Math.abs(n), s = n < 0 ? '−' : ''; if (a >= 1e9) return s + 'Rp ' + (a / 1e9).toFixed(1).replace('.', ',').replace(/,0$/, '') + ' M'; if (a >= 1e6) return s + 'Rp ' + (a / 1e6).toFixed(2).replace('.', ',').replace(/0$/, '').replace(/,0$/, '') + ' Jt'; if (a >= 1e4) return s + 'Rp ' + Math.round(a / 1e3) + ' rb'; return s + 'Rp ' + nf.format(a); };
  CP.digits = function (v) { return String(v == null ? '' : v).replace(/\D/g, ''); };

  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var BLN_L = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  CP.BLN = BLN;
  function utc(d) { var p = String(d).slice(0, 10).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  CP.today = function () { return (CP.boot && CP.boot.hari) || new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10); };
  CP.tgl = function (d) { if (!d) return '-'; var p = String(d).slice(0, 10).split('-'); return +p[2] + ' ' + BLN[+p[1] - 1] + ' ' + p[0]; };
  CP.tglL = function (d) { if (!d) return '-'; var p = String(d).slice(0, 10).split('-'); return +p[2] + ' ' + BLN_L[+p[1] - 1] + ' ' + p[0]; };
  CP.jam = function (d) { var t = String(d || '').slice(11, 16); return t ? t + ' WIB' : ''; };
  CP.hariLabel = function (d) { var diff = Math.round((utc(CP.today()) - utc(d)) / 864e5); if (diff === 0) return 'Hari ini'; if (diff === 1) return 'Kemarin'; return CP.tgl(d); };
  CP.waktu = function (d) { return CP.hariLabel(d) + (String(d).length > 10 ? ', ' + CP.jam(d) : ''); };
  CP.addDays = function (d, n) { var t = new Date(utc(d) + n * 864e5); return t.toISOString().slice(0, 10); };
  CP.monthStart = function (d) { return String(d).slice(0, 8) + '01'; };
  CP.weekStart = function (d) { var t = new Date(utc(d)), w = (t.getUTCDay() + 6) % 7; return CP.addDays(d, -w); };
  CP.initials = function (n) { var p = String(n || '?').replace(/[^A-Za-zÀ-ÿ\s]/g, ' ').trim().split(/\s+/); return ((p[0] || '?')[0] + (p.length > 1 ? p[1][0] : '')).toUpperCase(); };
  CP.sapa = function () { var h = new Date(Date.now() + (7 * 60 + new Date().getTimezoneOffset()) * 6e4).getHours(); return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'; };
  CP.debounce = function (fn, ms) { var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms); }; };
  CP.pad2 = function (n) { return (n < 10 ? '0' : '') + n; };

  /* toast */
  var tbox;
  CP.toast = function (msg, kind) {
    if (!tbox) { tbox = document.createElement('div'); tbox.className = 'toasts'; tbox.setAttribute('role', 'status'); tbox.setAttribute('aria-live', 'polite'); document.body.appendChild(tbox); }
    var t = document.createElement('div'); t.className = 'toast ' + (kind || 'ok');
    t.innerHTML = (kind === 'err' ? window.ic('triangle-alert', 18) : window.ic('circle-check', 18)) + '<span>' + esc(msg) + '</span>';
    tbox.appendChild(t);
    setTimeout(function () { t.style.opacity = '0'; t.style.transition = 'opacity .25s'; setTimeout(function () { t.remove(); }, 260); }, kind === 'err' ? 5000 : 2600);
  };

  /* sheet / dialog */
  var stack = [];
  CP.sheet = function (title, body, opt) {
    opt = opt || {};
    var prev = document.activeElement;
    var sc = document.createElement('div'); sc.className = 'scrim';
    var id = 'sh' + Date.now();
    sc.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="' + id + '"><div class="sheet-h"><h2 id="' + id + '">' + esc(title) + '</h2><button type="button" class="icon-btn" data-close aria-label="Tutup">' + window.ic('x', 20) + '</button></div><div class="sheet-b">' + CP.str(body) + '</div></div>';
    document.body.appendChild(sc);
    document.documentElement.style.overflow = 'hidden';
    var api = {
      el: sc.querySelector('.sheet-b'), root: sc, sticky: !!opt.sticky,
      close: function () { if (!sc.parentNode) return; sc.remove(); stack = stack.filter(function (s) { return s !== api; }); if (!stack.length) document.documentElement.style.overflow = ''; if (prev && prev.focus) try { prev.focus(); } catch (e) { /* abaikan */ } if (opt.onClose) opt.onClose(); },
      set: function (h) { api.el.innerHTML = CP.str(h); }
    };
    stack.push(api);
    sc.addEventListener('mousedown', function (e) { if (e.target === sc && !opt.sticky) api.close(); });
    sc.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) api.close(); });
    sc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !opt.sticky) { e.stopPropagation(); api.close(); return; }
      if (e.key === 'Tab') { var f = CP.$$('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])', sc).filter(function (x) { return !x.disabled && x.offsetParent !== null; }); if (!f.length) return; var a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    });
    setTimeout(function () { var f = sc.querySelector('[autofocus]') || sc.querySelector('.sheet-b input,.sheet-b select,.sheet-b textarea'); if (f && !opt.noFocus) f.focus(); else sc.querySelector('[data-close]').focus(); }, 30);
    if (opt.onMount) opt.onMount(api);
    return api;
  };
  /* Escape menutup sheet teratas walau fokus sedang di luar sheet (mis. sesudah sheet lain tertutup) */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !stack.length) return;
    var top = stack[stack.length - 1];
    if (top.sticky) return;
    top.close();
  });
  CP.closeSheets = function () { stack.slice().forEach(function (s) { s.close(); }); };
  CP.confirm = function (o) {
    return new Promise(function (resolve) {
      var done = false;
      var sh = CP.sheet(o.title, CP.html`<div class="muted">${o.body || ''}</div>${o.html || ''}<div class="actions"><button type="button" class="btn sec" data-no>${o.no || 'Batal'}</button><button type="button" class="btn ${o.danger ? 'solid-danger' : ''}" data-yes>${o.yes || 'Ya, lanjut'}</button></div>`, { onClose: function () { if (!done) { done = true; resolve(false); } } });
      sh.el.addEventListener('click', function (e) {
        if (e.target.closest('[data-no]')) sh.close();
        else if (e.target.closest('[data-yes]')) { done = true; sh.close(); resolve(true); }
      });
    });
  };
  CP.busy = function (btn, on) { if (!btn) return; btn.classList.toggle('busy', !!on); if (on) btn.setAttribute('aria-busy', 'true'); else btn.removeAttribute('aria-busy'); };

  /* input Rupiah: tampilkan pemisah ribuan, simpan angka */
  CP.rpInput = function (inp, onChange) {
    inp.addEventListener('input', function () {
      var d = CP.digits(inp.value).replace(/^0+(?=\d)/, '').slice(0, 10);
      var pos = inp.selectionStart, before = inp.value.length;
      inp.value = d ? nf.format(+d) : '';
      var np = Math.max(0, (pos || 0) + inp.value.length - before); try { inp.setSelectionRange(np, np); } catch (e) { /* abaikan */ }
      if (onChange) onChange(d ? +d : 0);
    });
  };
  CP.rpVal = function (inp) { var d = CP.digits(inp.value); return d ? +d : 0; };
  CP.setRp = function (inp, n) { inp.value = n ? nf.format(n) : ''; };

  /* QR (qrcode-generator, termuat di index.html) */
  CP.qr = function (text, size) {
    if (!window.qrcode) return '';
    try { var q = window.qrcode(0, 'M'); q.addData(text); q.make(); var svg = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); return svg; } catch (e) { return ''; }
  };

  CP.download = function (name, blobOrText, type) {
    var b = blobOrText instanceof Blob ? blobOrText : new Blob([blobOrText], { type: type || 'text/plain' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };
  CP.b64blob = function (b64, type) { var s = atob(b64), n = s.length, u = new Uint8Array(n); for (var i = 0; i < n; i++) u[i] = s.charCodeAt(i); return new Blob([u], { type: type }); };
  CP.csv = function (rows) { return '﻿' + rows.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); return /[",\n;]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n'); };

  /* cetak: isi #printarea lalu window.print() */
  CP.print = function (html) {
    var a = document.getElementById('printarea'); if (!a) { a = document.createElement('div'); a.id = 'printarea'; document.body.appendChild(a); }
    a.innerHTML = '<div class="print-doc">' + CP.str(html) + '</div>';
    setTimeout(function () { window.print(); }, 60);
  };

  CP.errMsg = function (e) { return e && e.message ? e.message : 'Terjadi kesalahan. Coba lagi.'; };
  CP.statusPill = function (s) { var m = { Menunggu: 'wait', Disetujui: 'ok', Ditolak: 'no', Aktif: 'ok', Lulus: 'proc', Pindah: 'draft', Nonaktif: 'draft', Sesuai: 'ok', Kurang: 'no', Lebih: 'amber', 'Menunggu Konfirmasi': 'wait', Dikonfirmasi: 'ok', Dikembalikan: 'no', Dibatalkan: 'draft', Dihapus: 'draft' }; return CP.html`<span class="pill ${m[s] || 'draft'}">${s}</span>`; };
})();
