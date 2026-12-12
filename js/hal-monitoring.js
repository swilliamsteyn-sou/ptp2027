/* Halaman Monitoring Laporan — analisis performa: jarak, durasi, FO/jam, FO/NM, FW, LO per kapal & per periode. */
function filterMonitor(st) {
  var f = { dari: st.dari || geserBulan(periodeKini(), -2), sampai: st.sampai || periodeKini() };
  ['idRegional', 'idCabang', 'idKapal'].forEach(function (k) { if (st[k]) f[k] = st[k]; });
  return f;
}
Router.daftar('monitoring', {
  judul: 'Monitoring Laporan', kerangka: 'kartu',
  muat: function () { return [['monitor.data', filterMonitor(HST.monitoring || {})]]; },
  render: function (ctx) {
    var st = ctx.st, f = filterMonitor(st); st.dari = f.dari; st.sampai = f.sampai;
    return Q('monitor.data', f).then(function (d) {
      if (ctx.basi()) return;
      var T0 = d.total, adaData = T0.trip > 0, kapal = d.perKapal.filter(function (k) { return k.trip > 0; });
      var html = '<div class="kepala"><div><h1>Monitoring Laporan</h1><p>Analisis performa armada ' + fmt.periode(d.dari) + (d.sampai !== d.dari ? ' – ' + fmt.periode(d.sampai) : '') + '.</p></div><div class="aksi">' +
        '<button class="btn garis" data-aksi="excel">' + ikon('xls', 'k') + 'Download Excel</button></div></div>';
      html += '<section class="kartu" style="margin-bottom:16px"><div class="filter">' + barFilter(st, { rentang: true }) + '<button class="btn hantu" data-aksi="reset">' + ikon('refresh', 'k') + 'Reset</button></div></section>';
      html += '<div class="strip" style="margin-bottom:16px"><div class="kartu mini"><small>Total Perjalanan</small><b>' + fmt.angka(T0.trip) + '</b></div><div class="kartu mini"><small>Total Jarak</small><b>' + fmt.angka(T0.jarak, 0) + ' NM</b></div>' +
        '<div class="kartu mini"><small>Rata-rata FO / Jam</small><b>' + fmt.angka(T0.foJam, 1) + ' L</b></div><div class="kartu mini"><small>Rata-rata FO / NM</small><b>' + fmt.angka(T0.foNM, 2) + ' L</b></div></div>';
      if (!adaData) { ctx.el.innerHTML = html + '<div class="kartu">' + kosong('Belum ada data pada rentang ini', 'Pilih periode lain atau pastikan laporan sudah dikirim.') + '</div>'; return self_events(); }
      html += '<div class="grid g-2"><section class="kartu"><div class="kk tanpa-garis"><h2>' + ikon('fuel') + 'Konsumsi BBM per Kapal</h2><span class="sub-sel">liter</span></div><div class="ki"><div id="gFO"></div></div></section>' +
        '<section class="kartu"><div class="kk tanpa-garis"><h2>' + ikon('trend') + 'FO CONS / NM per Periode</h2><span class="sub-sel">liter per NM</span></div><div class="ki"><div id="gFONM"></div></div></section>' +
        '<section class="kartu"><div class="kk tanpa-garis"><h2>' + ikon('clock') + 'Durasi Sailing & Standby</h2>' + Grafik.legenda([{ nama: 'Sailing', warna: '--seri-1' }, { nama: 'Standby', warna: '--seri-2' }]) + '</div><div class="ki"><div id="gDur"></div></div></section>' +
        '<section class="kartu"><div class="kk tanpa-garis"><h2>' + ikon('droplet') + 'Konsumsi Air Tawar (FW) per Kapal</h2><span class="sub-sel">liter</span></div><div class="ki"><div id="gFW"></div></div></section></div><div class="sela"></div>';
      var maksFOJam = Math.max.apply(null, kapal.map(function (k) { return Number(k.foJam) || 0; }).concat([1]));
      html += '<section class="kartu"><div class="kk"><h2>' + ikon('ship') + 'Performa Armada</h2><span class="sub-sel">Status dibanding standar FO/jam kapal (toleransi ' + d.toleransi + '%)</span></div><div class="tblwrap beku"><table class="tbl ringkas"><thead><tr><th>Kapal</th><th class="num">Trip</th><th class="num">Jarak NM</th><th class="num">Sailing</th><th class="num">Engine</th><th class="num">FO (L)</th><th>FO / Jam</th><th class="num">Standar</th><th class="num">FO / NM</th><th class="num">FW (L)</th><th class="num">LO (L)</th><th class="num">Boros</th><th class="num">Anomali</th><th>Status</th></tr></thead><tbody>' +
        d.perKapal.map(function (k) {
          var w = Math.round((Number(k.foJam) || 0) / maksFOJam * 100), warna = k.status === 'BOROS' ? 'var(--bahaya)' : k.status === 'WASPADA' ? 'var(--waspada)' : 'var(--sukses)';
          return '<tr><td class="utama-sel">KMP. ' + esc(k.nama) + '<div class="sub-sel">' + esc(namaRef('cabang', k.idCabang)) + '</div></td><td class="num">' + fmt.angka(k.trip) + '</td><td class="num">' + fmt.angka(k.jarak, 0) + '</td><td class="num">' + fmt.durasi(k.sailing) + '</td><td class="num">' + fmt.durasi(k.engine) + '</td><td class="num">' + fmt.angka(k.fo, 0) + '</td>' +
            '<td><div style="display:flex;gap:8px;align-items:center"><span class="num" style="min-width:44px;text-align:right">' + fmt.angka(k.foJam, 1) + '</span><div class="bar-pros" style="flex:1"><i style="width:' + w + '%;background:' + warna + '"></i></div></div></td>' +
            '<td class="num">' + (k.standar ? fmt.angka(k.standar, 1) : '-') + '</td><td class="num">' + fmt.angka(k.foNM, 2) + '</td><td class="num">' + fmt.angka(k.fw, 0) + '</td><td class="num">' + fmt.angka(k.lo, 0) + '</td><td class="num">' + fmt.angka(k.boros) + '</td><td class="num">' + (k.anomali ? '<span class="teks-anomali">' + fmt.angka(k.anomali) + '</span>' : '0') + '</td><td>' + (k.trip ? pilFO(k.status) : '<span class="pil draft">Tidak beroperasi</span>') + '</td></tr>';
        }).join('') + '<tr class="total"><td>Total</td><td class="num">' + fmt.angka(T0.trip) + '</td><td class="num">' + fmt.angka(T0.jarak, 0) + '</td><td class="num">' + fmt.durasi(T0.sailing) + '</td><td class="num">' + fmt.durasi(T0.engine) + '</td><td class="num">' + fmt.angka(T0.fo, 0) + '</td><td class="num">' + fmt.angka(T0.foJam, 1) + '</td><td></td><td class="num">' + fmt.angka(T0.foNM, 2) + '</td><td class="num">' + fmt.angka(T0.fw, 0) + '</td><td class="num">' + fmt.angka(T0.lo, 0) + '</td><td class="num">' + fmt.angka(T0.boros) + '</td><td class="num">' + fmt.angka(T0.anomali || 0) + '</td><td></td></tr></tbody></table></div>' +
        '<p style="margin:0;padding:10px 16px;font-size:12px;color:var(--teks-2)">FO/jam dan FO/NM hanya menghitung perjalanan yang punya laporan sebelumnya (ROB pembanding). Perjalanan berstatus ANOMALI (ROB/pemakaian FO ≤ 0 atau jauh di bawah standar) tidak ikut rata-rata; periksa Remarks pada laporannya.</p></section>';
      ctx.el.innerHTML = html;
      var nama = kapal.map(function (k) { return k.nama; });
      ctx.nanti(function () {
        Grafik.batang($('#gFO', ctx.el), { judul: 'FO per kapal', label: nama, nilai: kapal.map(function (k) { return k.fo; }), nama: 'FO', format: function (v) { return fmt.angka(v, 0); },
          warnaPer: kapal.map(function (k) { return k.status === 'BOROS' ? '--bahaya' : '--seri-1'; }), info: function (i) { return 'FO/jam ' + fmt.angka(kapal[i].foJam, 1) + ' L · ' + (kapal[i].status || 'tanpa standar'); } });
        Grafik.garis($('#gFONM', ctx.el), { judul: 'FO per NM per periode', label: d.perPeriode.map(function (p) { return p.label; }), seri: [{ nama: 'FO/NM', warna: '--seri-1', nilai: d.perPeriode.map(function (p) { return p.foNM === '' ? null : p.foNM; }), format: function (v) { return fmt.angka(v, 2) + ' L'; } }], tinggi: 220 });
        Grafik.tumpuk($('#gDur', ctx.el), { judul: 'Durasi', label: nama, seri: [{ nama: 'Sailing', warna: '--seri-1', nilai: kapal.map(function (k) { return k.sailing; }) }, { nama: 'Standby', warna: '--seri-2', nilai: kapal.map(function (k) { return k.standby; }) }], format: function (v) { return fmt.durasi(v); } });
        Grafik.batang($('#gFW', ctx.el), { judul: 'FW per kapal', label: nama, nilai: kapal.map(function (k) { return k.fw; }), nama: 'FW', warna: '--seri-1', format: function (v) { return fmt.angka(v, 0); } });
      });
      self_events();
      ctx.aksi('excel', function () {
        XLSX.unduh('Monitoring_PTP_' + d.dari + '_sd_' + d.sampai + '.xlsx', [
          { nama: 'Per Kapal', kolom: ['Kapal', 'Cabang', 'Trip', 'Penumpang', 'Kendaraan', 'Jarak (NM)', 'Sailing (jam)', 'Engine (jam)', 'Standby (jam)', 'FO (L)', 'FO/Jam', 'Standar FO/Jam', 'FO/NM', 'FW (L)', 'LO (L)', 'Trip Boros', 'Trip Anomali', 'Status'],
            baris: d.perKapal.map(function (k) { return [k.nama, namaRef('cabang', k.idCabang), k.trip, k.pnp, k.kend, k.jarak, k.sailing, k.engine, k.standby, k.fo, k.foJam, k.standar, k.foNM, k.fw, k.lo, k.boros, k.anomali, k.status]; }) },
          { nama: 'Per Periode', kolom: ['Periode', 'Trip', 'Penumpang', 'Kendaraan', 'Jarak (NM)', 'FO (L)', 'FO/Jam', 'FO/NM', 'FW (L)', 'LO (L)'],
            baris: d.perPeriode.map(function (p) { return [p.periode, p.trip, p.pnp, p.kend, p.jarak, p.fo, p.foJam, p.foNM, p.fw, p.lo]; }) }]);
      });
    });
    function self_events() {
      ctx.on('change', 'select[data-f]', function (e, t) { st[t.dataset.f] = t.value; if (t.dataset.f === 'idRegional') { st.idCabang = ''; st.idKapal = ''; } if (t.dataset.f === 'idCabang') st.idKapal = ''; Router.tampilkan({ redup: true }); });
      ctx.aksi('reset', function () { Object.keys(st).forEach(function (k) { delete st[k]; }); Router.tampilkan({ redup: true }); });
    }
  }
});
