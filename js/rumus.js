/* Disalin otomatis dari backend/Rumus.gs oleh alat/bangun.js — jangan diedit di sini. */
/**
 * Rumus.gs — Rumus turunan laporan Port to Port (revisi v1.5.0). Murni (tanpa API Google) dan identik
 * dengan frontend js/rumus.js, sehingga ringkasan otomatis di form sama dengan yang disimpan server.
 *
 *   Sailing  = ARR TIME − UNBERTH            (jam lepas sampai jam tiba)
 *   Standby  = (UNBERTH − SBE) + (BERTH/FWE − ARR TIME)   (FWE dipakai bila terisi, selain itu BERTH)
 *   Engine   = (FWE atau BERTH) − (SBE atau UNBERTH)      (= Sailing + Standby)
 *              v1.5.0: bila FWE dan BERTH sama-sama kosong, akhir mesin = ARR TIME, sehingga FO/jam tetap dapat dihitung.
 *   Jarak NM = SPEED × Sailing (jam)
 *   FO CONS  = (ROB FO sebelumnya − ROB FO sekarang) + FO REC − FO TRANS   (sama untuk FW & LO)
 *   FO/Jam   = FO CONS ÷ Engine (jam) · FO/NM = FO CONS ÷ Jarak
 *   Status FO: ANOMALI bila ROB FO ≤ 0, FO CONS ≤ 0, FO/jam ≤ 0 (minus), Engine ≤ 0, atau FO/jam < batas% dari standar (bawaan 50%);
 *              BOROS bila FO/jam > standar × (1 + toleransi%); selain itu NORMAL (perlu standar FO/jam kapal).
 *   v1.2.0: FO/jam minus selalu ANOMALI walau standar kapal belum diisi.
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
   * standar : standar FO/jam kapal (L/jam), toleransi : persen di atas standar (BOROS),
   * batasAnomali : persen dari standar di bawahnya dianggap ANOMALI (bawaan 50)
   */
  function hitung(r, prev, standar, toleransi, batasAnomali) {
    var sbe = titik(r.tglBerangkat, r.sbe), unb = titik(r.tglBerangkat, r.unberth);
    var berth = titik(r.tglTiba, r.berth), fwe = titik(r.tglTiba, r.fwe);
    var arr = titik(r.tglTiba, kosong(r.jamTiba) ? r.berth : r.jamTiba);   // ARR TIME (bila kosong = jam sandar)
    var akhir = fwe !== null ? fwe : berth !== null ? berth : arr;           // FWE bila terisi, lalu BERTH, lalu ARR TIME
    var standby = null, sailing = null, engine = null, w = [];
    if (unb !== null && arr !== null) sailing = arr - unb;
    if (unb !== null) {
      var s1 = 0, s2 = 0;
      if (sbe !== null) { s1 = unb - sbe; if (s1 < 0) s1 += 24; }
      if (arr !== null && akhir !== null) {
        s2 = akhir - arr;
        if (s2 < 0) { w.push('ARR TIME harus sebelum atau sama dengan jam ' + (fwe !== null ? 'FWE' : 'BERTH') + '.'); s2 = 0; }
      }
      standby = s1 + s2;
    }
    var mulaiMesin = sbe !== null ? sbe : unb;
    if (mulaiMesin !== null && akhir !== null) engine = akhir - mulaiMesin;
    var speed = num(r.speed);
    var jarak = speed !== null && sailing !== null && sailing > 0 ? speed * sailing : null;
    var fo = prev ? cons(prev.robFO, r.robFO, r.foRec, r.foTrans) : null;
    var fw = prev ? cons(prev.robFW, r.robFW, r.fwRec, r.fwTrans) : null;
    var lo = prev ? cons(prev.robLO, r.robLO, r.loRec, r.loTrans) : null;
    var foJam = fo !== null && engine ? fo / engine : null;
    var foNM = fo !== null && jarak ? fo / jarak : null;
    var std = num(standar), tol = num(toleransi) || 0, bt = num(batasAnomali); if (bt === null || bt < 0) bt = 50;
    var robFO = num(r.robFO), alasanAnomali = '', status = '';
    if (robFO !== null && robFO <= 0) alasanAnomali = 'ROB FO bernilai ' + robFO + ' (tidak masuk akal).';
    else if (fo !== null && fo <= 0) alasanAnomali = 'Pemakaian FO (FO CONS) ' + bulat(fo, 2) + ' L bernilai nol/negatif.';
    else if (fo !== null && engine !== null && engine <= 0) alasanAnomali = 'Durasi mesin (Engine) ' + bulat(engine, 2) + ' jam nol/negatif sehingga FO per jam tidak wajar. Periksa SBE/UNBERTH dan BERTH/FWE.';
    else if (foJam !== null && foJam <= 0) alasanAnomali = 'FO per jam ' + bulat(foJam, 2) + ' L bernilai nol/negatif.';
    else if (std && foJam !== null && foJam < std * bt / 100) alasanAnomali = 'FO/jam ' + bulat(foJam, 1) + ' L kurang dari ' + bt + '% standar kapal (' + std + ' L/jam).';
    if (alasanAnomali) status = 'ANOMALI';
    else if (std && foJam !== null) status = foJam > std * (1 + tol / 100) ? 'BOROS' : 'NORMAL';

    if (sailing !== null && sailing <= 0) w.push('Waktu tiba (ARR TIME) harus setelah waktu lepas (UNBERTH).');
    if (sailing !== null && sailing > 72) w.push('Durasi pelayaran lebih dari 72 jam. Periksa tanggal tiba.');
    if (prev) {
      [['FO', 'robFO', 'foRec'], ['FW', 'robFW', 'fwRec'], ['LO', 'robLO', 'loRec']].forEach(function (x) {
        var a = num(prev[x[1]]), b = num(r[x[1]]);
        if (a !== null && b !== null && b > a && !num(r[x[2]])) w.push('ROB ' + x[0] + ' (' + b + ') lebih tinggi dari laporan sebelumnya (' + a + ') tanpa ' + x[0] + ' REC.');
      });
    }
    if (status === 'ANOMALI') w.push('ANOMALI: ' + alasanAnomali + ' Pastikan data aktual dan isi Remarks.');
    if (status === 'BOROS') w.push('FO/jam ' + bulat(foJam, 1) + ' L melebihi standar kapal ' + std + ' L' + (tol ? ' (+' + tol + '%)' : '') + '.');

    return {
      standby: bulat(standby, 4), sailing: bulat(sailing, 4), engine: bulat(engine, 4), jarak: bulat(jarak, 2),
      foCons: bulat(fo, 2), fwCons: bulat(fw, 2), loCons: bulat(lo, 2), foJam: bulat(foJam, 2), foNM: bulat(foNM, 2),
      statusFO: status, peringatan: w, alasanAnomali: alasanAnomali
    };
  }

  /* Selisih terhadap standar: liter (FO CONS − standar × Engine) dan L/jam (FO/jam − standar). Null bila tidak dapat dihitung. */
  function selisih(foCons, engine, standar) {
    var f = num(foCons), e = num(engine), s = num(standar);
    if (f === null || !e || !s) return null;
    return { liter: f - s * e, perJam: f / e - s };
  }

  /* Kunci urut kronologis: tanggal berangkat + jam lepas (atau SBE) */
  function urutan(r) { var t = titik(r.tglBerangkat, r.unberth || r.sbe || '00:00'); return t === null ? 0 : t; }
  function waktuTiba(r) { return titik(r.tglTiba, r.berth || r.jamTiba); }
  function jamKeTeks(j) { if (kosong(j) || !isFinite(j)) return '-'; var m = Math.round(Number(j) * 60), neg = m < 0; m = Math.abs(m); return (neg ? '-' : '') + Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2); }

  return { hitung: hitung, selisih: selisih, urutan: urutan, waktuTiba: waktuTiba, titik: titik, hari: hari, menit: menit, num: num, jamKeTeks: jamKeTeks, bulat: bulat };
})();
