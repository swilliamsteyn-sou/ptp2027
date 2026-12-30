/* xlsx.js — penulis berkas Excel (.xlsx) tanpa pustaka: ZIP "store" + XML lembar kerja dengan gaya (huruf, warna, garis, format angka/tanggal/jam),
   sel gabung, rumus, panel beku, filter, dan cetak lanskap.
   XLSX.unduh('nama.xlsx', [{ nama:'Laporan', kolom:[...], baris:[[...]] }])     → tabel datar (dipakai Monitoring)
   XLSX.unduhPTP('nama.xlsx', { perusahaan, kapal:[{ nama, regional, cabang, standar, trip:[objek laporan] }] })
                                                                                   → format "Port To Port" (satu lembar per kapal, seperti contoh referensi) */
var XLSX = (function () {
  var CRC = (function () { var t = [], c; for (var n = 0; n < 256; n++) { c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  var enc = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
  function zip(berkas) {
    var bagian = [], pusat = [], ofs = 0;
    berkas.forEach(function (f) {
      var nm = enc.encode(f.nama), data = enc.encode(f.isi), crc = crc32(data);
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(8, 0, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true);
      bagian.push(new Uint8Array(h.buffer), nm, data);
      var p = new DataView(new ArrayBuffer(46));
      p.setUint32(0, 0x02014b50, true); p.setUint16(4, 20, true); p.setUint16(6, 20, true); p.setUint32(16, crc, true); p.setUint32(20, data.length, true); p.setUint32(24, data.length, true); p.setUint16(28, nm.length, true); p.setUint32(42, ofs, true);
      pusat.push(new Uint8Array(p.buffer), nm);
      ofs += 30 + nm.length + data.length;
    });
    var ukPusat = pusat.reduce(function (a, b) { return a + b.length; }, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, berkas.length, true); e.setUint16(10, berkas.length, true); e.setUint32(12, ukPusat, true); e.setUint32(16, ofs, true);
    return new Blob(bagian.concat(pusat, [new Uint8Array(e.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function x(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function kol(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function kolIdx(huruf) { var n = 0; for (var i = 0; i < huruf.length; i++) n = n * 26 + huruf.charCodeAt(i) - 64; return n - 1; }
  function namaLembar(n, dipakai) {
    var b = String(n || 'Lembar').replace(/[\\\/\?\*\[\]:]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 31) || 'Lembar', c = b, i = 2;
    while (dipakai[c.toUpperCase()]) { var suf = ' (' + i++ + ')'; c = b.slice(0, 31 - suf.length) + suf; }
    dipakai[c.toUpperCase()] = 1; return c;
  }

  /* ---------- registri gaya: setiap kombinasi gaya menjadi satu <xf> ---------- */
  function Gaya() {
    var fonts = ['<font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/></font>'];
    var fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
    var borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>'];
    var xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'], numFmts = [], peta = {}, nfPeta = { 'General': 0, '0': 1, '0.00': 2, '#,##0': 3 };
    function idx(arr, xml) { var i = arr.indexOf(xml); if (i < 0) { arr.push(xml); i = arr.length - 1; } return i; }
    /* g: { b, i, sz, warna, isi, garis:'RRGGBB', nf, h, v, bungkus } */
    this.dapat = function (g) {
      if (!g) return 0;
      var key = JSON.stringify(g); if (peta[key] !== undefined) return peta[key];
      var f = '<font>' + (g.b ? '<b/>' : '') + (g.i ? '<i/>' : '') + '<sz val="' + (g.sz || 11) + '"/>' + (g.warna ? '<color rgb="FF' + g.warna + '"/>' : '<color theme="1"/>') + '<name val="Calibri"/><family val="2"/></font>';
      var fl = g.isi ? '<fill><patternFill patternType="solid"><fgColor rgb="FF' + g.isi + '"/><bgColor indexed="64"/></patternFill></fill>' : fills[0];
      var sisi = function (n) { return '<' + n + ' style="thin"><color rgb="FF' + g.garis + '"/></' + n + '>'; };
      var bd = g.garis ? '<border>' + sisi('left') + sisi('right') + sisi('top') + sisi('bottom') + '<diagonal/></border>' : borders[0];
      var nf = g.nf || 'General';
      if (nfPeta[nf] === undefined) { nfPeta[nf] = 164 + numFmts.length; numFmts.push('<numFmt numFmtId="' + nfPeta[nf] + '" formatCode="' + x(nf) + '"/>'); }
      var al = (g.h || g.v || g.bungkus) ? '<alignment' + (g.h ? ' horizontal="' + g.h + '"' : '') + (g.v ? ' vertical="' + g.v + '"' : '') + (g.bungkus ? ' wrapText="1"' : '') + '/>' : '';
      var xf = '<xf numFmtId="' + nfPeta[nf] + '" fontId="' + idx(fonts, f) + '" fillId="' + idx(fills, fl) + '" borderId="' + idx(borders, bd) + '" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"' + (al ? ' applyAlignment="1">' + al + '</xf>' : '/>');
      xfs.push(xf); peta[key] = xfs.length - 1; return peta[key];
    };
    this.xml = function () {
      return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        (numFmts.length ? '<numFmts count="' + numFmts.length + '">' + numFmts.join('') + '</numFmts>' : '') +
        '<fonts count="' + fonts.length + '">' + fonts.join('') + '</fonts><fills count="' + fills.length + '">' + fills.join('') + '</fills><borders count="' + borders.length + '">' + borders.join('') + '</borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="' + xfs.length + '">' + xfs.join('') + '</cellXfs>' +
        '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    };
  }

  /* ---------- lembar kerja ---------- */
  function Lembar(nama) { this.nama = nama; this.sel = {}; this.lebar = {}; this.tinggi = {}; this.gabung = []; this.beku = 0; this.filter = ''; this.lanskap = true; }
  /* c: indeks kolom 0..; r: nomor baris 1..; v: angka/teks/null; g: gaya; f: rumus (opsional; v = nilai tersimpan) */
  Lembar.prototype.set = function (c, r, v, g, f) { (this.sel[r] = this.sel[r] || {})[c] = { v: v, g: g, f: f }; };
  Lembar.prototype.gabungkan = function (c1, r1, c2, r2, g) {
    this.gabung.push(kol(c1) + r1 + ':' + kol(c2) + r2);
    for (var r = r1; r <= r2; r++) for (var c = c1; c <= c2; c++) if (!(this.sel[r] && this.sel[r][c])) this.set(c, r, null, g);
  };
  Lembar.prototype.xml = function (G) {
    var self = this, baris = Object.keys(this.sel).map(Number).sort(function (a, b) { return a - b; }), akhirKol = 0;
    var data = baris.map(function (r) {
      var cols = Object.keys(self.sel[r]).map(Number).sort(function (a, b) { return a - b; });
      akhirKol = Math.max(akhirKol, cols[cols.length - 1] || 0);
      return '<row r="' + r + '"' + (self.tinggi[r] ? ' ht="' + self.tinggi[r] + '" customHeight="1"' : '') + '>' + cols.map(function (c) {
        var s = self.sel[r][c], ref = kol(c) + r, st = G.dapat(s.g), a = st ? ' s="' + st + '"' : '', v = s.v;
        if (s.f) return '<c r="' + ref + '"' + a + (typeof v === 'string' ? ' t="str"' : '') + '><f>' + x(s.f) + '</f>' + (v === null || v === undefined ? '' : '<v>' + x(v) + '</v>') + '</c>';
        if (v === null || v === undefined || v === '') return '<c r="' + ref + '"' + a + '/>';
        if (typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '"' + a + '><v>' + v + '</v></c>';
        return '<c r="' + ref + '"' + a + ' t="inlineStr"><is><t xml:space="preserve">' + x(v) + '</t></is></c>';
      }).join('') + '</row>';
    }).join('');
    var cols = Object.keys(this.lebar).map(Number).sort(function (a, b) { return a - b; });
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
      '<sheetViews><sheetView workbookViewId="0" showGridLines="1"' + (this.pertama ? ' tabSelected="1"' : '') + '>' + (this.beku ? '<pane ySplit="' + this.beku + '" topLeftCell="A' + (this.beku + 1) + '" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A' + (this.beku + 1) + '" sqref="A' + (this.beku + 1) + '"/>' : '') + '</sheetView></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="15"/>' +
      (cols.length ? '<cols>' + cols.map(function (c) { return '<col min="' + (c + 1) + '" max="' + (c + 1) + '" width="' + self.lebar[c] + '" customWidth="1"/>'; }).join('') + '</cols>' : '') +
      '<sheetData>' + data + '</sheetData>' + (this.filter ? '<autoFilter ref="' + this.filter + '"/>' : '') +
      (this.gabung.length ? '<mergeCells count="' + this.gabung.length + '">' + this.gabung.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells>' : '') +
      '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="' + (this.lanskap ? 'landscape' : 'portrait') + '" fitToWidth="1" fitToHeight="0"/></worksheet>';
  };

  function simpanBuku(namaFile, lembar, G) {
    lembar.forEach(function (l, i) { l.pertama = i === 0; });
    var f = [
      { nama: '[Content_Types].xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + lembar.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>' },
      { nama: '_rels/.rels', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { nama: 'xl/workbook.xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>' + lembar.map(function (s, i) { return '<sheet name="' + x(s.nama) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>' },
      { nama: 'xl/_rels/workbook.xml.rels', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + lembar.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rId' + (lembar.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' }
    ].concat(lembar.map(function (s, i) { return { nama: 'xl/worksheets/sheet' + (i + 1) + '.xml', isi: s.xml(G) }; }));
    f.push({ nama: 'xl/styles.xml', isi: G.xml() });   // terakhir dibuat: gaya terkumpul saat lembar dirakit
    return zip(f);
  }
  function unduhBlob(blob, namaFile) {
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = namaFile; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  /* ---------- tabel datar ---------- */
  function lembarDatar(sh, pakai) {
    var G = pakai, l = new Lembar(sh.nama), garis = 'D4D4D4';
    var kepala = { b: true, warna: 'FFFFFF', isi: '4472C4', garis: garis, h: 'center', v: 'center', bungkus: true };
    sh.kolom.forEach(function (k, i) {
      var m = String(k).length; sh.baris.slice(0, 200).forEach(function (r) { m = Math.max(m, String(r[i] == null ? '' : r[i]).length); });
      l.lebar[i] = Math.min(40, m + 2); l.set(i, 1, k, kepala);
    });
    l.tinggi[1] = 30;
    sh.baris.forEach(function (r, ri) { r.forEach(function (v, ci) { if (v === null || v === undefined || v === '') return; l.set(ci, ri + 2, v, typeof v === 'number' ? { h: 'right', nf: Number.isInteger(v) ? '#,##0' : '#,##0.0#' } : null); }); });
    l.beku = 1; l.filter = 'A1:' + kol(sh.kolom.length - 1) + (sh.baris.length + 1); l.lanskap = true;
    return l;
  }
  function unduh(namaFile, sheets) {
    var G = new Gaya(), dipakai = {}, daftar = sheets.map(function (s) { var l = lembarDatar(s, G); l.nama = namaLembar(s.nama, dipakai); return l; });
    unduhBlob(simpanBuku(namaFile, daftar, G), namaFile);
  }

  /* ---------- format Port To Port (mengikuti contoh referensi) ---------- */
  var KOLOM_PTP = [
    ['No', 5.7], ['DEPT DATE', 11.7], ['SBE', 7.9], ['UNBERTH', 7.9], ['PORT DEPT', 11.7], ['PORT ARR', 11], ['ARR DATE', 10.9], ['ARR TIME', 7.9], ['BERTH', 7.9], ['FWE', 7.9], ['COURS', 8.6], ['SPEED', 8], ['WIND', 7.7], ['SEA', 9.1], ['WEATHER', 10.9],
    ['ROB FO', 8.1], ['FO REC', 8.1], ['FO TRANS', 8.1], ['ROB FW', 8.1], ['FW REC', 8.1], ['FW TRANS', 8.1], ['ROB LO', 8.1], ['LO REC', 8.1], ['LO TRANS', 8.1],
    ['DISTANCE (NM)', 9.5], ['Standby Duration (Hrs)', 10], ['Sailing Duration (Hrs)', 10], ['Engine Duration (Hrs)', 10], ['FW CONS', 7.6], ['FO CONS', 7.6], ['FO CONS / HRS', 7.6], ['FO CONS / NM', 7.6], ['Status', 21.3]
  ];
  var C0 = 1;                       // kolom pertama tabel = B (indeks 1)
  var FMT = { tgl: '[$-409]dd\\-mmm\\-yy', jam: '[hh]:mm', durasi: 'dd\\-hh\\-mm' };
  function serialTgl(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000 + 25569 : null; }
  function pecahan(j) { var m = /^(\d{1,2})[:.](\d{2})/.exec(String(j || '')); return m ? (+m[1] * 60 + +m[2]) / 1440 : null; }
  function num(v) { if (v === '' || v === null || v === undefined) return null; var n = Number(String(v).replace(',', '.')); return isFinite(n) ? n : null; }
  function jamKePecahan(j) { var n = num(j); return n === null ? null : n / 24; }
  function course(v) { v = String(v == null ? '' : v).trim(); if (/^\d{1,3}$/.test(v)) return ('00' + v).slice(-3) + '⁰'; return v; }
  function bulat(n, d) { var f = Math.pow(10, d); return Math.round(n * f) / f; }

  function lembarPTP(k, G, perusahaan) {
    var l = new Lembar(k.nama), n = k.trip.length, awal = 5, akhir = awal + n - 1, hAkhir = Math.max(akhir, awal);
    var garis = 'D4D4D4', biru = '00B0F0', abu = 'AEABAB';
    var KC = function (i) { return C0 + i; };                    // indeks kolom lembar untuk kolom tabel ke-i
    l.lebar[0] = 3; KOLOM_PTP.forEach(function (c, i) { l.lebar[KC(i)] = c[1]; });
    l.tinggi[2] = 30.75; l.tinggi[4] = 40.5; l.beku = 4; l.lanskap = true;
    /* baris 2: judul */
    var gJudul = { b: true, sz: 20, isi: biru, h: 'center', v: 'center', garis: '000000' };
    l.set(1, 2, /ASDP/i.test(perusahaan) ? 'ASDP' : perusahaan, gJudul); l.gabungkan(1, 2, 3, 2, gJudul);
    var gReg = { b: true, sz: 16, isi: biru, h: 'center', v: 'center', garis: '000000' };
    l.set(4, 2, k.regional || '', gReg); l.gabungkan(4, 2, 7, 2, gReg);
    var gStd = { h: 'right', v: 'center', bungkus: true, b: true };
    l.set(KC(23), 2, 'DETERMINATION OF FO CONSUMPTION / HOUR :', gStd); l.gabungkan(KC(23), 2, KC(29), 2, gStd);
    var std = num(k.standar);
    l.set(KC(30), 2, std, { nf: '0.00', h: 'left', v: 'center', b: true });
    l.set(KC(32), 2, 'Rata-rata FO/jam & FO/NM tidak menghitung trip ANOMALI.', { i: true, sz: 8, warna: '595959', bungkus: true, v: 'center' });
    /* baris 3: kapal, cabang, total */
    var gAbu = { b: true, isi: abu, garis: 'FFFFFF' };
    l.set(1, 3, 'Kapal :', { b: true, isi: abu, h: 'right', garis: 'FFFFFF' }); l.gabungkan(1, 3, 2, 3, { b: true, isi: abu, h: 'right', garis: 'FFFFFF' });
    l.set(3, 3, k.nama, gAbu); l.set(4, 3, null, gAbu); l.set(5, 3, null, gAbu);
    l.set(6, 3, 'Cabang :', { b: true, isi: abu, h: 'left', garis: 'FFFFFF' });
    l.set(7, 3, k.cabang || '', { b: true, isi: abu, h: 'center', v: 'center', garis: 'FFFFFF' });
    l.set(10, 3, 'TOTAL VOYAGE :', { h: 'right', b: true }); l.gabungkan(10, 3, 12, 3, { h: 'right', b: true });
    l.set(13, 3, n, { b: true, h: 'center', v: 'center', garis: '000000' });
    /* baris 4: judul kolom */
    var gHead = { warna: 'FFFFFF', isi: '4472C4', garis: garis, sz: 10, b: true, h: 'center', v: 'center', bungkus: true };
    KOLOM_PTP.forEach(function (c, i) { l.set(KC(i), 4, c[0], gHead); });
    /* baris data */
    var tot = { jarak: 0, standby: 0, sailing: 0, engine: 0, fw: 0, fo: 0, foV: 0, engV: 0, jarV: 0 };
    k.trip.forEach(function (r, i) {
      var rn = awal + i, isi = i % 2 === 0 ? 'D9E2F3' : 'B4C6E7', dasar = { isi: isi, garis: garis, v: 'center' };
      var g = function (o) { var h = {}; Object.keys(dasar).forEach(function (a) { h[a] = dasar[a]; }); Object.keys(o).forEach(function (a) { h[a] = o[a]; }); return h; };
      var put = function (ci, v, o) { l.set(KC(ci), rn, v === undefined ? null : v, g(o || {})); };
      put(0, i + 1, { h: 'center' });
      put(1, serialTgl(r.tglBerangkat), { nf: FMT.tgl, h: 'center' });
      put(2, pecahan(r.sbe), { nf: FMT.jam, h: 'center' });
      put(3, pecahan(r.unberth), { nf: FMT.jam, h: 'center' });
      put(4, r.pelBerangkat || '', { h: 'right' });
      put(5, r.pelTiba || '', { h: 'left' });
      put(6, serialTgl(r.tglTiba), { nf: FMT.tgl, h: 'center' });
      put(7, pecahan(r.jamTiba || r.berth), { nf: FMT.jam, h: 'center' });
      put(8, pecahan(r.berth), { nf: FMT.jam, h: 'center' });
      put(9, pecahan(r.fwe), { nf: FMT.jam, h: 'center' });
      put(10, course(r.course), { h: 'center' });
      put(11, num(r.speed), { nf: '0.0', h: 'center' });
      put(12, fmt.wind(r.wind), { h: 'center' });
      put(13, r.laut || '', { h: 'center' });
      put(14, r.cuaca || '', { h: 'center' });
      ['robFO', 'foRec', 'foTrans', 'robFW', 'fwRec', 'fwTrans', 'robLO', 'loRec', 'loTrans'].forEach(function (f, j) { put(15 + j, num(r[f]), { nf: '#,##0', h: 'right' }); });
      var jarak = num(r.jarak), sb = jamKePecahan(r.standby), sl = jamKePecahan(r.sailing), en = jamKePecahan(r.engine), fw = num(r.fwCons), fo = num(r.foCons);
      put(24, jarak, { nf: '0.00', h: 'center' });
      put(25, sb, { nf: FMT.durasi, h: 'center' }); put(26, sl, { nf: FMT.durasi, h: 'center' }); put(27, en, { nf: FMT.durasi, h: 'center' });
      put(28, fw === null ? null : bulat(fw, 2), { nf: '0', h: 'right' }); put(29, fo === null ? null : bulat(fo, 2), { nf: '0', h: 'right' });
      put(30, num(r.foJam), { nf: '0.00', h: 'right' }); put(31, num(r.foNM), { nf: '0.00', h: 'right' });
      put(32, r.statusFO || '', { h: 'left' });
      tot.jarak += jarak || 0; tot.standby += sb || 0; tot.sailing += sl || 0; tot.engine += en || 0; tot.fw += fw || 0; tot.fo += fo || 0;
      if (r.statusFO !== 'ANOMALI') { tot.foV += fo || 0; tot.engV += en || 0; tot.jarV += jarak || 0; }
    });
    /* total di baris 3 (rumus hidup + nilai tersimpan) */
    var rng = function (ci) { var h = kol(KC(ci)); return h + awal + ':' + h + hAkhir; };
    var gTot = function (nf) { return { nf: nf, h: 'center', v: 'center', b: true }; };
    var ST = kol(KC(32)) + awal + ':' + kol(KC(32)) + hAkhir;
    l.set(KC(24), 3, bulat(tot.jarak, 4), gTot('0.00'), 'SUM(' + rng(24) + ')');
    l.set(KC(25), 3, tot.standby, gTot(FMT.durasi), 'SUM(' + rng(25) + ')');
    l.set(KC(26), 3, tot.sailing, gTot(FMT.durasi), 'SUM(' + rng(26) + ')');
    l.set(KC(27), 3, tot.engine, gTot(FMT.durasi), 'SUM(' + rng(27) + ')');
    l.set(KC(28), 3, bulat(tot.fw, 2), gTot('0'), 'SUM(' + rng(28) + ')');
    l.set(KC(29), 3, bulat(tot.fo, 2), gTot('0'), 'SUM(' + rng(29) + ')');
    l.set(KC(30), 3, tot.engV ? bulat(tot.foV / (tot.engV * 24), 2) : 0, gTot('0.00'),
      'IFERROR(SUMIFS(' + rng(29) + ',' + ST + ',"<>ANOMALI")/(SUMIFS(' + rng(27) + ',' + ST + ',"<>ANOMALI")*24),0)');
    l.set(KC(31), 3, tot.jarV ? bulat(tot.foV / tot.jarV, 2) : 0, gTot('0.00'),
      'IFERROR(SUMIFS(' + rng(29) + ',' + ST + ',"<>ANOMALI")/SUMIFS(' + rng(24) + ',' + ST + ',"<>ANOMALI"),0)');
    l.filter = kol(C0) + '4:' + kol(KC(KOLOM_PTP.length - 1)) + hAkhir;
    return l;
  }

  function unduhPTP(namaFile, o) {
    var G = new Gaya(), dipakai = {}, perusahaan = o.perusahaan || 'ASDP';
    var daftar = o.kapal.map(function (k) { var l = lembarPTP(k, G, perusahaan); l.nama = namaLembar(k.nama, dipakai); return l; });
    unduhBlob(simpanBuku(namaFile, daftar, G), namaFile);
  }
  return { unduh: unduh, unduhPTP: unduhPTP, _lembarPTP: lembarPTP, _Gaya: Gaya, _simpan: simpanBuku, _namaLembar: namaLembar };
})();
