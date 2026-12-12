/* Halaman Dashboard — KPI, tren operasional, laporan terbaru, status laporan, per regional/cabang/kapal, ringkasan BBM, informasi BBM & pelayaran. */
Router.daftar('dashboard', {
  judul: 'Dashboard', kerangka: 'kartu',
  muat: function () { return [['dash.data', { periode: (HST.dashboard && HST.dashboard.periode) || periodeKini() }]]; },
  render: function (ctx) {
    var self = this, st = ctx.st; st.periode = st.periode || periodeKini();
    return Q('dash.data', { periode: st.periode }).then(function (d) {
      if (ctx.basi()) return;
      var s = Sesi.boot.setelan, k = d.kpi;
      var kartu = function (ik, label, nilai, ket) { return '<div class="kpi"><span class="ubin">' + ikon(ik, 'b') + '</span><div><div class="lbl">' + label + '</div><div class="nilai">' + fmt.angka(nilai) + '</div>' + ket + '</div></div>'; };
      var html = '<div class="kepala"><div><h1>Dashboard</h1><p>Ringkasan operasi armada · ' + esc(s.SUBJUDUL || 'Port to Port Report') + '</p></div>' +
        '<div class="aksi"><label class="pilih-periode"><span class="lbl">' + ikon('calendar', 'k') + 'Periode</span><select class="inp" data-ubah="periode" aria-label="Periode laporan">' + opsiPeriode(st.periode) + '</select></label></div></div>';
      html += '<div class="grid g-kpi">' +
        kartu('ship', Sesi.me.peran === 'KAPAL' ? 'Kapal Anda' : 'Total Kapal', k.kapal.nilai, '<span class="ket">' + esc(k.kapal.ket) + '</span>') +
        kartu('route', 'Total Perjalanan', k.trip.nilai, fmt.delta(k.trip.delta)) +
        kartu('people', 'Total Penumpang', k.pnp.nilai, fmt.delta(k.pnp.delta)) +
        kartu('truck', 'Total Kendaraan', k.kend.nilai, fmt.delta(k.kend.delta)) + '</div><div class="sela"></div>';

      /* baris 2: tren + laporan terbaru */
      var adaTren = d.tren.some(function (t) { return t.trip; }), adaMuatan = d.tren.some(function (t) { return t.pnp || t.kend; });
      var seriTren = adaMuatan ? [{ nama: 'Penumpang', warna: '--seri-1', kunci: 'pnp' }, { nama: 'Kendaraan', warna: '--seri-2', kunci: 'kend' }] : [{ nama: 'Perjalanan', warna: '--seri-1', kunci: 'trip' }];
      var statusTeks = function (r) {
        if (r.status !== 'TERKIRIM') return '<span class="teks-info">Draft</span>';
        return r.statusFO === 'ANOMALI' ? '<span class="teks-anomali">Anomali</span>' : r.statusFO === 'BOROS' ? '<span class="teks-bahaya">Boros</span>' : r.statusFO === 'NORMAL' ? '<span class="teks-sukses">Normal</span>' : '<span class="teks-sukses">Terkirim</span>';
      };
      html += '<div class="grid g-dash">' +
        '<section class="kartu"><div class="kk tanpa-garis"><h2>' + ikon('trend') + 'Tren Operasional Armada ' + st.periode.slice(0, 4) + '</h2>' + (seriTren.length > 1 ? Grafik.legenda(seriTren) : '<span class="sub-sel">jumlah perjalanan</span>') + '</div>' +
        '<div class="ki">' + (adaTren && !adaMuatan ? '<p style="margin:0 0 6px;font-size:12px;color:var(--teks-2)">Data penumpang &amp; kendaraan belum ada (mis. laporan hasil migrasi), jadi ditampilkan jumlah perjalanan.</p>' : '') + (adaTren ? '<div id="gTren"></div><button class="lihat-data" data-aksi="tabel-tren">' + ikon('eye', 'k') + 'Lihat data</button><div id="tTren" hidden></div>' : kosong('Belum ada data tahun ini', 'Tren muncul setelah laporan perjalanan dikirim.')) + '</div></section>' +
        '<section class="kartu"><div class="kk tanpa-garis"><h2>' + ikon('file') + 'Laporan Terbaru</h2>' + (Sesi.boleh('laporan') ? '<a class="lihat-semua" href="#/laporan">Lihat Semua ' + ikon('arrowR', 'k') + '</a>' : '') + '</div>' +
        (d.terakhir.length ? '<div class="daftar-terbaru">' + d.terakhir.slice(0, 6).map(function (r) {
          return '<button type="button" class="item-terbaru" data-buka="' + esc(r.id) + '"><span class="ubin">' + ikon('ship') + '</span><span class="isi"><b>KMP. ' + esc(r.namaKapal) + '</b><small>' + esc(r.pelBerangkat) + ' → ' + esc(r.pelTiba) + '</small></span><span class="status">' + statusTeks(r) + '<small>' + fmt.waktu(r.dikirim) + '</small></span></button>';
        }).join('') + '</div>' : kosong('Belum ada laporan pada periode ini', 'Laporan yang dikirim saat kapal tiba akan tampil di sini.', Sesi.boleh('entry') ? '<button class="btn primer" type="button" data-aksi="entri">' + ikon('plus') + 'Buat laporan</button>' : '')) + '</section></div><div class="sela"></div>';

      /* baris 3: status laporan + per grup + ringkasan BBM */
      var trip = Number(d.trip) || 0, boros = Number(d.boros) || 0, anomali = Number(d.anomali) || 0, normal = Math.max(0, trip - boros - anomali);
      var pct = function (n) { return trip ? Math.round(n / trip * 100) : 0; };
      html += '<div class="grid g-dash3">' +
        '<section class="kartu"><div class="kk tanpa-garis"><h2>' + ikon('checkc') + 'Status Laporan Kapal</h2><span class="sub-sel">' + fmt.periode(d.periode) + '</span></div><div class="ki"><div id="gDonat"></div>' +
        (d.status.daftarBelum.length ? '<details style="margin-top:6px"><summary style="cursor:pointer;font-size:13px;color:var(--teks-2)">Kapal belum melapor (' + d.status.belum + ')</summary><p style="margin:8px 0 0;font-size:13px">' + d.status.daftarBelum.map(esc).join(', ') + '</p></details>' : '') + '</div></section>' +
        '<section class="kartu"><div class="kk tanpa-garis"><h2>' + ikon(d.grup.ringkas ? 'gauge' : 'pin') + esc(d.grup.judul) + '</h2></div><div class="ki rapat">' + self.grup(d.grup) + '</div></section>' +
        '<section class="kartu-navy"><h2>' + ikon('fuel') + 'Ringkasan BBM</h2>' +
        (trip ? '<div><div class="angka-besar">' + pct(normal) + '%</div><small>perjalanan dengan FO/jam normal · ' + fmt.periode(d.periode) + '</small></div>' +
          '<div class="baris-p"><div><span>Normal</span><b>' + fmt.angka(normal) + ' trip</b></div><div class="progres"><i style="width:' + pct(normal) + '%"></i></div></div>' +
          '<div class="baris-p"><div><span>Boros (di atas standar)</span><b>' + fmt.angka(boros) + ' trip</b></div><div class="progres merah"><i style="width:' + pct(boros) + '%"></i></div></div>' +
          '<div class="baris-p"><div><span>Anomali (≤ 0 / jauh di bawah standar)</span><b>' + fmt.angka(anomali) + ' trip</b></div><div class="progres ungu"><i style="width:' + pct(anomali) + '%"></i></div></div>' +
          (Sesi.boleh('monitoring') ? '<a class="btn kecil" href="#/monitoring" style="background:var(--oranye);color:#fff;justify-self:start">Lihat monitoring ' + ikon('arrowR', 'k') + '</a>' : '')
          : '<div><div class="angka-besar">–</div><small>Belum ada perjalanan terkirim pada ' + fmt.periode(d.periode) + '. Ringkasan muncul setelah laporan dikirim.</small></div>') + '</section></div><div class="sela"></div>';

      /* baris 4: informasi BBM & pelayaran periode ini (menggantikan kartu fitur) */
      var inf = d.info, per = fmt.periode(d.periode);
      var bukanKosong = function (v) { return v !== '' && v !== null && v !== undefined; };
      var kartuInfo = function (ik, label, nilai, satuan, ket, ekstra) {
        return '<div class="info-kartu' + (ekstra || '') + '"><span class="ubin">' + ikon(ik, 'b') + '</span><div class="isi"><div class="lbl">' + label + '</div><div class="nilai">' + nilai + (satuan ? ' <small>' + satuan + '</small>' : '') + '</div>' + ket + '</div></div>';
      };
      var banding = inf.foJam.standar && bukanKosong(inf.foJam.nilai)
        ? '<span class="ket">Standar ' + fmt.angka(inf.foJam.standar, 1) + ' L/jam · ' + (inf.foJam.nilai > inf.foJam.standar ? '<b class="teks-bahaya">di atas standar</b>' : '<b class="teks-sukses">sesuai standar</b>') + '</span>'
        : '<span class="ket">FO/NM ' + (bukanKosong(inf.foNM) ? fmt.angka(inf.foNM, 2) + ' L' : '-') + (bukanKosong(inf.foJam.lalu) ? ' · bulan lalu ' + fmt.angka(inf.foJam.lalu, 1) : '') + '</span>';
      var perlu = inf.perhatian.boros + inf.perhatian.anomali;
      html += '<div class="g-info4">' +
        kartuInfo('fuel', 'FO Terpakai · ' + per, bukanKosong(inf.fo.nilai) && inf.fo.nilai ? fmt.angka(inf.fo.nilai, 0) : '–', inf.fo.nilai ? 'liter' : '', fmt.delta(inf.fo.delta)) +
        kartuInfo('gauge', 'Rata-rata FO / Jam', bukanKosong(inf.foJam.nilai) ? fmt.angka(inf.foJam.nilai, 1) : '–', bukanKosong(inf.foJam.nilai) ? 'L/jam' : '', banding) +
        kartuInfo('route', 'Jarak Tempuh', inf.jarak.nilai ? fmt.angka(inf.jarak.nilai, 0) : '–', inf.jarak.nilai ? 'NM' : '', '<span class="ket">' + (inf.jarak.sailing || inf.jarak.engine ? fmt.angka(inf.jarak.sailing, 0) + ' jam layar · ' + fmt.angka(inf.jarak.engine, 0) + ' jam mesin' : 'Belum ada data pelayaran') + '</span>' + fmt.delta(inf.jarak.delta)) +
        (perlu || inf.perhatian.trip
          ? '<button type="button" class="info-kartu ' + (inf.perhatian.anomali ? 'perhatian-anomali' : inf.perhatian.boros ? 'perhatian-boros' : 'perhatian-aman') + '" data-aksi="perhatian"' + (Sesi.boleh('laporan') ? '' : ' disabled') + '><span class="ubin">' + ikon(perlu ? 'alert' : 'checkc', 'b') + '</span><div class="isi"><div class="lbl">Perlu Perhatian</div><div class="nilai">' + fmt.angka(perlu) + ' <small>trip</small></div><span class="ket">' + (perlu ? fmt.angka(inf.perhatian.anomali) + ' anomali · ' + fmt.angka(inf.perhatian.boros) + ' boros' + (Sesi.boleh('laporan') ? ' · lihat daftar' : '') : 'Semua ' + fmt.angka(inf.perhatian.trip) + ' trip normal') + '</span></div></button>'
          : kartuInfo('checkc', 'Perlu Perhatian', '–', '', '<span class="ket">Belum ada trip terkirim pada ' + per + '</span>')) +
        '</div>';
      ctx.el.innerHTML = html;

      ctx.nanti(function () {
        if (adaTren) Grafik.garis($('#gTren', ctx.el), { judul: 'Tren penumpang dan kendaraan', label: d.tren.map(function (t) { return t.bulan; }), labelPanjang: d.tren.map(function (t) { return fmt.periode(t.periode); }),
          seri: seriTren.map(function (s) { return { nama: s.nama, warna: s.warna, nilai: d.tren.map(function (t) { return t[s.kunci]; }) }; }) });
        Grafik.donat($('#gDonat', ctx.el), { judul: 'Status laporan kapal', tengah: d.status.total, sub: 'Kapal', satuan: 'kapal',
          bagian: [{ nama: 'Sudah Lapor', nilai: d.status.sudah, warna: '--seri-1' }, { nama: 'Belum Lapor', nilai: d.status.belum, warna: '--seri-2' }] });
      });
      ctx.on('change', '[data-ubah="periode"]', function (e, t) { st.periode = t.value; Router.tampilkan({ redup: true }); });
      ctx.aksi('tabel-tren', function () { var t = $('#tTren', ctx.el); t.hidden = !t.hidden; if (!t.innerHTML) t.innerHTML = Grafik.tabelData(['Bulan', 'Penumpang', 'Kendaraan', 'Perjalanan'], d.tren.map(function (x) { return [x.bulan, x.pnp, x.kend, x.trip]; })); });
      ctx.aksi('entri', function () { Entri.buka({}); });
      ctx.aksi('perhatian', function () { var a = d.info.perhatian; HST.laporan = Object.assign({}, HST.laporan || {}, { periode: d.periode, statusFO: a.anomali ? 'ANOMALI' : 'BOROS', status: 'TERKIRIM', hal: 1 }); Router.ke('#/laporan'); });
      ctx.on('click', '[data-buka]', function (e, t) { if (Sesi.boleh('laporan')) Router.ke('#/laporan/' + t.dataset.buka); });
    });
  },
  grup: function (g) {
    if (g.ringkas) return '<table class="tbl ringkas"><tbody>' + g.ringkas.map(function (r) { return '<tr><td class="sub-sel">' + esc(r[0]) + '</td><td class="num"><b>' + (r[1] === '' ? '-' : typeof r[1] === 'number' ? fmt.angka(r[1], 1) : esc(r[1])) + '</b> <span class="sub-sel">' + esc(r[2]) + '</span></td></tr>'; }).join('') + '</tbody></table>';
    if (!g.baris.length) return kosong('Belum ada data', '');
    var perKapal = g.baris[0] && g.baris[0].satuan;
    return '<div class="tblwrap"><table class="tbl ringkas"><thead><tr><th>' + esc(g.kolom) + '</th><th class="num">' + (perKapal ? 'Trip' : 'Kapal') + '</th><th class="num">' + (perKapal ? 'Status' : 'Laporan') + '</th></tr></thead><tbody>' +
      g.baris.map(function (r) {
        var p = r.lapor, cls = p >= 100 ? 'sukses' : p >= 80 ? 'waspada' : 'bahaya';
        return '<tr><td>' + ikon('pin', 'k') + ' ' + esc(r.nama) + '</td><td class="num">' + fmt.angka(r.kapal) + '</td><td class="num">' + (perKapal ? (r.kapal ? '<span class="pil sukses">Lapor</span>' : '<span class="pil bahaya">Belum</span>') : !r.kapal ? '<span class="sub-sel">belum ada kapal</span>' : '<span class="pil ' + cls + '">' + fmt.angka(p, 1) + '%</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
});
