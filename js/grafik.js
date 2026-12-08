/* grafik.js — grafik SVG buatan sendiri (tanpa pustaka): garis, donat, batang horizontal, batang tumpuk.
   Spesifikasi: garis 2px, penanda r≥4 dengan cincin permukaan 2px, batang ≤24px ujung membulat 4px,
   celah 2px antar-segmen, grid 1px, tooltip saat hover/sentuh, legenda untuk ≥2 seri, tabel data tersedia. */
var Grafik = (function () {
  var NS = 'http://www.w3.org/2000/svg';
  function warna(v) { return v.indexOf('--') === 0 ? getComputedStyle(document.documentElement).getPropertyValue(v).trim() : v; }
  function langkahRapi(maks, n) {
    if (!(maks > 0)) return { maks: 1, step: 1 };
    var kasar = maks / n, p = Math.pow(10, Math.floor(Math.log10(kasar))), f = kasar / p;
    var s = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
    return { maks: Math.ceil(maks / s) * s, step: s };
  }
  function labelSumbu(v, maks) { return maks >= 10000 ? fmt.ringkas(v) : fmt.angka(v, v % 1 ? 1 : 0); }
  function tip(el) { var t = el.querySelector('.tip'); if (!t) { t = document.createElement('div'); t.className = 'tip'; t.hidden = true; el.appendChild(t); } return t; }
  function pasang(el, gambar) { el.classList.add('grafik'); el._gambar = gambar; gambar(); }
  window.addEventListener('resize', debounce(function () { $$('.grafik').forEach(function (g) { if (g._gambar && g.isConnected) g._gambar(); }); }, 150));

  /* ---------- garis (tren) ---------- */
  function garis(el, o) {
    pasang(el, function () {
      var W = Math.max(280, el.clientWidth || 600), H = o.tinggi || 240, kiri = 52, kanan = 54, atas = 14, bawah = 28;
      var semua = []; o.seri.forEach(function (s) { semua = semua.concat(s.nilai.filter(function (v) { return v !== null && v !== ''; })); });
      var r = langkahRapi(Math.max.apply(null, semua.concat([0])) * 1.05, 5), n = o.label.length;
      var x = function (i) { return kiri + (n <= 1 ? (W - kiri - kanan) / 2 : i * (W - kiri - kanan) / (n - 1)); };
      var y = function (v) { return atas + (H - atas - bawah) * (1 - v / r.maks); };
      var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.judul || '') + '">';
      for (var v = 0; v <= r.maks + 1e-9; v += r.step) s += '<line class="gridl" x1="' + kiri + '" x2="' + (W - kanan) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="sumbu" x="' + (kiri - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + labelSumbu(v, r.maks) + '</text>';
      var setiap = Math.ceil(n / Math.max(2, Math.floor((W - kiri - kanan) / 44)));
      o.label.forEach(function (l, i) { if (i % setiap === 0 || i === n - 1) s += '<text class="sumbu" x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(l) + '</text>'; });
      o.seri.forEach(function (se) {
        var c = warna(se.warna), titik = se.nilai.map(function (v, i) { return v === null || v === '' ? null : [x(i), y(v)]; }).filter(Boolean);
        if (!titik.length) return;
        var d = titik.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('');
        s += '<path d="' + d + 'L' + titik[titik.length - 1][0].toFixed(1) + ' ' + y(0) + 'L' + titik[0][0].toFixed(1) + ' ' + y(0) + 'Z" fill="' + c + '" opacity=".1"/>';
        s += '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
        titik.forEach(function (p) { s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4" fill="' + c + '" stroke="' + warna('--kartu') + '" stroke-width="2"/>'; });
        var akhir = se.nilai.length - 1; while (akhir >= 0 && (se.nilai[akhir] === null || se.nilai[akhir] === '' || se.nilai[akhir] === 0)) akhir--;
        if (akhir >= 0) s += '<text class="label-akhir" x="' + (x(akhir) + 8) + '" y="' + (y(se.nilai[akhir]) + 4) + '">' + fmt.ringkas(se.nilai[akhir]) + '</text>';
      });
      s += '<line class="silang" x1="0" x2="0" y1="' + atas + '" y2="' + (H - bawah) + '" stroke="' + warna('--redup') + '" stroke-width="1" visibility="hidden"/><rect x="' + kiri + '" y="0" width="' + (W - kiri - kanan) + '" height="' + H + '" fill="transparent" class="area-hover"/></svg>';
      el.innerHTML = s; var t = tip(el), svg = el.querySelector('svg'), sl = svg.querySelector('.silang');
      var gerak = function (ev) {
        var b = svg.getBoundingClientRect(), px = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - b.left) * W / b.width;
        var i = Math.max(0, Math.min(n - 1, Math.round((px - kiri) / ((W - kiri - kanan) / Math.max(1, n - 1)))));
        sl.setAttribute('x1', x(i)); sl.setAttribute('x2', x(i)); sl.setAttribute('visibility', 'visible');
        t.innerHTML = '<b>' + esc(o.labelPanjang ? o.labelPanjang[i] : o.label[i]) + '</b><br>' + o.seri.map(function (se) { return '<i style="background:' + warna(se.warna) + '"></i>' + esc(se.nama) + ': <b>' + (se.format ? se.format(se.nilai[i]) : fmt.angka(se.nilai[i])) + '</b>'; }).join('<br>');
        t.style.left = (x(i) * b.width / W) + 'px'; t.style.top = (Math.min.apply(null, o.seri.map(function (se) { return y(Number(se.nilai[i]) || 0); })) * b.height / H) + 'px'; t.hidden = false;
      };
      var keluar = function () { t.hidden = true; sl.setAttribute('visibility', 'hidden'); };
      svg.addEventListener('mousemove', gerak); svg.addEventListener('touchstart', gerak, { passive: true }); svg.addEventListener('touchmove', gerak, { passive: true }); svg.addEventListener('mouseleave', keluar); svg.addEventListener('touchend', keluar);
    });
  }

  /* ---------- donat (status) ---------- */
  function donat(el, o) {
    var total = o.bagian.reduce(function (a, b) { return a + (b.nilai || 0); }, 0), R = 70, r = 48, cx = 85, cy = 85, sudut = -Math.PI / 2, s = '';
    var celah = o.bagian.filter(function (b) { return b.nilai > 0; }).length > 1 ? 0.03 : 0;
    if (!total) s = '<circle cx="' + cx + '" cy="' + cy + '" r="' + (R + r) / 2 + '" fill="none" stroke="' + warna('--garis') + '" stroke-width="' + (R - r) + '"/>';
    o.bagian.forEach(function (b) {
      if (!b.nilai) return;
      var a = b.nilai / total * Math.PI * 2, a0 = sudut + celah / 2, a1 = sudut + a - celah / 2; sudut += a;
      if (b.nilai === total) { s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (R + r) / 2 + '" fill="none" stroke="' + warna(b.warna) + '" stroke-width="' + (R - r) + '"><title>' + esc(b.nama) + ': ' + b.nilai + '</title></circle>'; return; }
      var p = function (rad, ang) { return (cx + rad * Math.cos(ang)).toFixed(2) + ' ' + (cy + rad * Math.sin(ang)).toFixed(2); }, besar = a1 - a0 > Math.PI ? 1 : 0;
      s += '<path d="M' + p(R, a0) + 'A' + R + ' ' + R + ' 0 ' + besar + ' 1 ' + p(R, a1) + 'L' + p(r, a1) + 'A' + r + ' ' + r + ' 0 ' + besar + ' 0 ' + p(r, a0) + 'Z" fill="' + warna(b.warna) + '"><title>' + esc(b.nama) + ': ' + b.nilai + '</title></path>';
    });
    s += '<text x="' + cx + '" y="' + (cy + 2) + '" text-anchor="middle" style="font-size:28px;font-weight:700;fill:var(--teks)">' + esc(o.tengah) + '</text><text x="' + cx + '" y="' + (cy + 22) + '" text-anchor="middle" style="font-size:12px;fill:var(--teks-2)">' + esc(o.sub || '') + '</text>';
    el.innerHTML = '<div class="donat-wrap"><svg viewBox="0 0 170 170" role="img" aria-label="' + esc(o.judul || '') + '">' + s + '</svg><div class="donat-leg">' +
      o.bagian.map(function (b) { return '<div><i style="background:' + warna(b.warna) + '"></i><span><b>' + esc(b.nama) + '</b><small>' + fmt.angka(b.nilai) + ' ' + esc(o.satuan || '') + ' (' + (total ? fmt.angka(b.nilai / total * 100, 1) : 0) + '%)</small></span></div>'; }).join('') + '</div></div>';
  }

  /* ---------- batang horizontal (per kapal) ---------- */
  function batang(el, o) {
    pasang(el, function () {
      var W = Math.max(280, el.clientWidth || 500), baris = 34, kiri = Math.min(150, Math.max(90, W * 0.3)), kanan = 64, H = o.label.length * baris + 8;
      var maks = Math.max.apply(null, o.nilai.map(function (v) { return Math.abs(Number(v) || 0); }).concat([0])) || 1, lebar = W - kiri - kanan, c = warna(o.warna || '--seri-1');
      var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.judul || '') + '">';
      s += '<line class="gridl" x1="' + kiri + '" x2="' + kiri + '" y1="0" y2="' + H + '"/>';
      o.label.forEach(function (l, i) {
        var v = Number(o.nilai[i]) || 0, w = Math.max(v > 0 ? 3 : 0, lebar * Math.max(0, v) / maks), yy = i * baris + 6, tb = 18;
        var cw = o.warnaPer ? warna(o.warnaPer[i]) : c;
        s += '<text class="sumbu" x="' + (kiri - 8) + '" y="' + (yy + 13) + '" text-anchor="end" style="font-size:12px;fill:var(--teks)">' + esc(String(l).length > 18 ? String(l).slice(0, 17) + '…' : l) + '</text>';
        if (w > 0) s += '<path d="M' + kiri + ' ' + yy + 'h' + Math.max(0, w - 4) + 'a4 4 0 0 1 4 4v' + (tb - 8) + 'a4 4 0 0 1-4 4h-' + Math.max(0, w - 4) + 'Z" fill="' + cw + '"/>';
        s += '<text class="sumbu" x="' + (kiri + w + 6) + '" y="' + (yy + 13) + '" style="font-weight:600;fill:var(--teks)">' + (o.format ? o.format(o.nilai[i]) : fmt.angka(o.nilai[i])) + '</text>';
        s += '<rect class="kena" data-i="' + i + '" x="0" y="' + (i * baris) + '" width="' + W + '" height="' + baris + '" fill="transparent"/>';
      });
      el.innerHTML = s + '</svg>';
      var t = tip(el), svg = el.querySelector('svg');
      svg.addEventListener('mousemove', function (ev) {
        var k = ev.target.closest('.kena'); if (!k) { t.hidden = true; return; } var i = +k.dataset.i, b = svg.getBoundingClientRect();
        t.innerHTML = '<b>' + esc(o.label[i]) + '</b><br>' + esc(o.nama || '') + ': <b>' + (o.format ? o.format(o.nilai[i]) : fmt.angka(o.nilai[i])) + '</b>' + (o.info ? '<br>' + o.info(i) : '');
        t.style.left = Math.min(b.width - 80, Math.max(80, ev.clientX - b.left)) + 'px'; t.style.top = ((i * baris + 4) * b.height / H) + 'px'; t.hidden = false;
      });
      svg.addEventListener('mouseleave', function () { t.hidden = true; });
    });
  }

  /* ---------- batang tumpuk horizontal ---------- */
  function tumpuk(el, o) {
    pasang(el, function () {
      var W = Math.max(280, el.clientWidth || 500), baris = 34, kiri = Math.min(150, Math.max(90, W * 0.3)), kanan = 64, H = o.label.length * baris + 8;
      var jml = o.label.map(function (l, i) { return o.seri.reduce(function (a, s) { return a + Math.max(0, Number(s.nilai[i]) || 0); }, 0); });
      var maks = Math.max.apply(null, jml.concat([0])) || 1, lebar = W - kiri - kanan;
      var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.judul || '') + '"><line class="gridl" x1="' + kiri + '" x2="' + kiri + '" y1="0" y2="' + H + '"/>';
      o.label.forEach(function (l, i) {
        var yy = i * baris + 6, tb = 18, px = kiri;
        s += '<text class="sumbu" x="' + (kiri - 8) + '" y="' + (yy + 13) + '" text-anchor="end" style="font-size:12px;fill:var(--teks)">' + esc(String(l).length > 18 ? String(l).slice(0, 17) + '…' : l) + '</text>';
        var seg = o.seri.map(function (se) { return { c: warna(se.warna), w: lebar * Math.max(0, Number(se.nilai[i]) || 0) / maks }; }).filter(function (x) { return x.w > 0; });
        seg.forEach(function (g, j) {
          var akhir = j === seg.length - 1, w = Math.max(1, g.w - (akhir ? 0 : 2));
          if (akhir && w > 4) s += '<path d="M' + px + ' ' + yy + 'h' + (w - 4) + 'a4 4 0 0 1 4 4v' + (tb - 8) + 'a4 4 0 0 1-4 4h-' + (w - 4) + 'Z" fill="' + g.c + '"/>';
          else s += '<rect x="' + px + '" y="' + yy + '" width="' + w + '" height="' + tb + '" fill="' + g.c + '"/>';
          px += g.w;
        });
        s += '<text class="sumbu" x="' + (px + 6) + '" y="' + (yy + 13) + '" style="font-weight:600;fill:var(--teks)">' + (o.format ? o.format(jml[i]) : fmt.angka(jml[i])) + '</text>';
        s += '<rect class="kena" data-i="' + i + '" x="0" y="' + (i * baris) + '" width="' + W + '" height="' + baris + '" fill="transparent"/>';
      });
      el.innerHTML = s + '</svg>';
      var t = tip(el), svg = el.querySelector('svg');
      svg.addEventListener('mousemove', function (ev) {
        var k = ev.target.closest('.kena'); if (!k) { t.hidden = true; return; } var i = +k.dataset.i, b = svg.getBoundingClientRect();
        t.innerHTML = '<b>' + esc(o.label[i]) + '</b><br>' + o.seri.map(function (se) { return '<i style="background:' + warna(se.warna) + '"></i>' + esc(se.nama) + ': <b>' + (o.format ? o.format(se.nilai[i]) : fmt.angka(se.nilai[i])) + '</b>'; }).join('<br>');
        t.style.left = Math.min(b.width - 80, Math.max(80, ev.clientX - b.left)) + 'px'; t.style.top = ((i * baris + 4) * b.height / H) + 'px'; t.hidden = false;
      });
      svg.addEventListener('mouseleave', function () { t.hidden = true; });
    });
  }

  function legenda(seri) { return '<div class="legenda">' + seri.map(function (s) { return '<span><i style="background:var(' + s.warna + ')"></i>' + esc(s.nama) + '</span>'; }).join('') + '</div>'; }
  /* Tabel data pendamping (aksesibilitas): kolom[], baris[][] */
  function tabelData(kolom, baris) {
    return '<div class="tblwrap"><table class="tbl ringkas"><thead><tr>' + kolom.map(function (k, i) { return '<th' + (i ? ' class="num"' : '') + '>' + esc(k) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      baris.map(function (r) { return '<tr>' + r.map(function (v, i) { return '<td' + (i ? ' class="num"' : '') + '>' + (typeof v === 'number' ? fmt.angka(v, 1) : esc(v)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  return { garis: garis, donat: donat, batang: batang, tumpuk: tumpuk, legenda: legenda, tabelData: tabelData };
})();
