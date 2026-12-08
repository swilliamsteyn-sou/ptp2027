/* Disalin otomatis dari backend/Rumus.gs oleh alat/bangun.js — jangan diedit di sini. */
/**
 * Rumus.gs — Rumus turunan laporan Port to Port, PERSIS mengikuti sheet "KAPAL" di Excel lama.
 * Berkas ini murni (tanpa API Google) dan identik dengan frontend js/rumus.js,
 * sehingga ringkasan otomatis di form sama dengan yang disimpan server.
 *
 *   Standby  = UNBERTH − SBE
 *   Sailing  = (ARR DATE + BERTH) − (DEPT DATE + UNBERTH)
 *   Engine   = (ARR DATE + FWE) − (DEPT DATE + SBE); bila FWE kosong → (ARR DATE + BERTH) − (DEPT DATE + SBE)
 *   Jarak NM = SPEED × Sailing (jam)
 *   FO CONS  = (ROB FO sebelumnya − ROB FO sekarang) + FO REC − FO TRANS   (sama untuk FW & LO)
 *   FO/Jam   = FO CONS ÷ Engine (jam) · FO/NM = FO CONS ÷ Jarak
 */
var Rumus = (function () {
  function kosong(v) { return v === '' || v === null || v === undefined; }
  function num(v) { if (kosong(v)) return null; var n = Number(String(v).replace(',', '.')); return isFinite(n) ? n : null; }
  function hari(tgl) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(tgl || '')); if (!m) return null;
    return Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000;
  }
  function menit(jam) {
    var m = /^(\d{1,2})[:.](\d{2})/.exec(String(jam || '')); if (!m) return null;
    var h = +m[1], mi = +m[2]; if (h > 23 || mi > 59) return null; return h * 60 + mi;
  }
  /* jam absolut (sejak epoch) dari tanggal + HH:mm; null bila salah satu kosong */
  function titik(tgl, jam) { var d = hari(tgl), m = menit(jam); return d === null || m === null ? null : d * 24 + m / 60; }
  function bulat(n, d) { if (n === null || !isFinite(n)) return ''; var f = Math.pow(10, d); return Math.round(n * f) / f; }
  function cons(prevRob, rob, rec, trans) {
    var a = num(prevRob), b = num(rob);
    if (a === null || b === null || a === 0 || b === 0) return null;
    return (a - b) + (num(rec) || 0) - (num(trans) || 0);
  }

  /**
   * r     : baris laporan (string tgl 'yyyy-MM-dd', jam 'HH:mm', angka)
   * prev  : laporan TERKIRIM sebelumnya dari kapal yang sama (atau null)
   * standar : standar FO/jam kapal (L/jam), toleransi : persen
   */
  function hitung(r, prev, standar, toleransi) {
    var sbe = titik(r.tglBerangkat, r.sbe), unb = titik(r.tglBerangkat, r.unberth);
    var berth = titik(r.tglTiba, r.berth), fwe = titik(r.tglTiba, r.fwe);
    var standby = null, sailing = null, engine = null;
    if (sbe !== null && unb !== null) { standby = unb - sbe; if (standby < 0) standby += 24; }
    if (unb !== null && berth !== null) sailing = berth - unb;
    var mulaiMesin = sbe !== null ? sbe : unb;
    if (mulaiMesin !== null && fwe !== null) engine = fwe - mulaiMesin;
    else if (mulaiMesin !== null && berth !== null) engine = berth - mulaiMesin;
    var speed = num(r.speed);
    var jarak = speed !== null && sailing !== null && sailing > 0 ? speed * sailing : null;
    var fo = prev ? cons(prev.robFO, r.robFO, r.foRec, r.foTrans) : null;
    var fw = prev ? cons(prev.robFW, r.robFW, r.fwRec, r.fwTrans) : null;
    var lo = prev ? cons(prev.robLO, r.robLO, r.loRec, r.loTrans) : null;
    var foJam = fo !== null && engine ? fo / engine : null;
    var foNM = fo !== null && jarak ? fo / jarak : null;
    var std = num(standar), tol = num(toleransi) || 0, status = '';
    if (std && foJam !== null) status = foJam > std * (1 + tol / 100) ? 'BOROS' : 'NORMAL';

    var w = [];
    if (sailing !== null && sailing <= 0) w.push('Waktu sandar (BERTH) harus setelah waktu lepas (UNBERTH).');
    if (sailing !== null && sailing > 72) w.push('Durasi pelayaran lebih dari 72 jam. Periksa tanggal tiba.');
    if (prev) {
      [['FO', 'robFO', 'foRec'], ['FW', 'robFW', 'fwRec'], ['LO', 'robLO', 'loRec']].forEach(function (x) {
        var a = num(prev[x[1]]), b = num(r[x[1]]);
        if (a !== null && b !== null && b > a && !num(r[x[2]])) w.push('ROB ' + x[0] + ' (' + b + ') lebih tinggi dari laporan sebelumnya (' + a + ') tanpa ' + x[0] + ' REC.');
      });
    }
    if (fo !== null && fo < 0) w.push('FO CONS bernilai negatif. Periksa ROB FO, FO REC, dan FO TRANS.');
    if (status === 'BOROS') w.push('FO/jam ' + bulat(foJam, 1) + ' L melebihi standar kapal ' + std + ' L (+' + tol + '%).');

    return {
      standby: bulat(standby, 4), sailing: bulat(sailing, 4), engine: bulat(engine, 4), jarak: bulat(jarak, 2),
      foCons: bulat(fo, 2), fwCons: bulat(fw, 2), loCons: bulat(lo, 2), foJam: bulat(foJam, 2), foNM: bulat(foNM, 2),
      statusFO: status, peringatan: w
    };
  }

  /* Kunci urut kronologis: tanggal berangkat + jam lepas (atau SBE) */
  function urutan(r) { var t = titik(r.tglBerangkat, r.unberth || r.sbe || '00:00'); return t === null ? 0 : t; }
  function waktuTiba(r) { return titik(r.tglTiba, r.berth || r.jamTiba); }
  function jamKeTeks(j) { if (kosong(j) || !isFinite(j)) return '-'; var m = Math.round(Number(j) * 60), neg = m < 0; m = Math.abs(m); return (neg ? '-' : '') + Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2); }

  return { hitung: hitung, urutan: urutan, waktuTiba: waktuTiba, titik: titik, hari: hari, menit: menit, num: num, jamKeTeks: jamKeTeks, bulat: bulat };
})();
