/* Halaman Dashboard — KPI, tren operasional, status laporan, data per regional/cabang/kapal, laporan terakhir, akses cepat. */
Router.daftar('dashboard', {
  judul: 'Dashboard', kerangka: 'kartu',
  muat: function () { return [['dash.data', { periode: (HST.dashboard && HST.dashboard.periode) || periodeKini() }]]; },
  render: function (ctx) {
    var self = this, st = ctx.st; st.periode = st.periode || periodeKini();
    return Q('dash.data', { periode: st.periode }).then(function (d) {
      if (ctx.basi()) return;
      var me = Sesi.me, s = Sesi.boot.setelan, k = d.kpi;
      var kartu = function (warna, ik, label, nilai, ket) { return '<div class="kpi ' + warna + '"><span class="ubin">' + ikon(ik, 'b') + '</span><div style="min-width:0"><div class="lbl">' + label + '</div><div class="nilai">' + fmt.angka(nilai) + '</div>' + ket + '</div></div>'; };
      var html = '<div class="kepala"><div><h1>Selamat Datang, ' + esc(me.nama.split(' ')[0]) + ' 👋</h1><p>PORT TO PORT REPORT – ' + esc(s.SUBJUDUL || '') + '</p></div>' +
        '<div class="aksi"><label class="fld" style="grid-template-columns:auto 200px;align-items:center;gap:8px"><span class="lbl" style="display:inline-flex;gap:6px;align-items:center;color:var(--teks-2)">' + ikon('calendar', 'k') + 'Periode Laporan</span><select class="inp" data-ubah="periode">' + opsiPeriode(st.periode) + '</select></label></div></div>';
      html += '<div class="grid g-kpi">' +
        kartu('biru', 'ship', me.peran === 'KAPAL' ? 'Kapal Anda' : 'Total Kapal', k.kapal.nilai, '<span class="ket">' + esc(k.kapal.ket) + '</span>') +
        kartu('hijau', 'route', 'Total Perjalanan', k.trip.nilai, fmt.delta(k.trip.delta)) +
        kartu('oranye', 'people', 'Total Penumpang', k.pnp.nilai, fmt.delta(k.pnp.delta)) +
        kartu('ungu', 'truck', 'Total Kendaraan', k.kend.nilai, fmt.delta(k.kend.delta)) + '</div><div class="sela"></div>';

      /* baris grafik */
      var adaTren = d.tren.some(function (t) { return t.trip; }), adaMuatan = d.tren.some(function (t) { return t.pnp || t.kend; });
      var seriTren = adaMuatan ? [{ nama: 'Penumpang', warna: '--seri-1', kunci: 'pnp' }, { nama: 'Kendaraan', warna: '--seri-2', kunci: 'kend' }] : [{ nama: 'Perjalanan', warna: '--seri-1', kunci: 'trip' }];
      html += '<div class="grid g-dash">' +
        '<section class="kartu"><div class="kk tanpa-garis"><h2>' + ikon('trend') + 'Tren Operasional Armada ' + st.periode.slice(0, 4) + '</h2>' + (seriTren.length > 1 ? Grafik.legenda(seriTren) : '<span class="sub-sel">jumlah perjalanan</span>') + '</div>' +
        '<div class="ki">' + (adaTren && !adaMuatan ? '<p style="margin:0 0 6px;font-size:12px;color:var(--teks-2)">Data penumpang & kendaraan belum ada (mis. laporan hasil migrasi), jadi ditampilkan jumlah perjalanan.</p>' : '') + (adaTren ? '<div id="gTren"></div><button class="lihat-data" data-aksi="tabel-tren">' + ikon('eye', 'k') + 'Lihat data</button><div id="tTren" hidden></div>' : kosong('Belum ada data tahun ini', 'Tren muncul setelah laporan perjalanan dikirim.')) + '</div></section>' +
        '<section class="kartu"><div class="kk tanpa-garis"><h2>' + ikon('checkc') + 'Status Laporan Kapal</h2><span class="sub-sel">' + fmt.periode(d.periode) + '</span></div><div class="ki"><div id="gDonat"></div>' +
        (d.status.daftarBelum.length ? '<details style="margin-top:6px"><summary style="cursor:pointer;font-size:13px;color:var(--teks-2)">Kapal belum melapor (' + d.status.belum + ')</summary><p style="margin:8px 0 0;font-size:13px">' + d.status.daftarBelum.map(esc).join(', ') + '</p></details>' : '') + '</div></section>' +
        '<section class="kartu"><div class="kk tanpa-garis"><h2>' + ikon(d.grup.ringkas ? 'gauge' : 'pin') + esc(d.grup.judul) + '</h2></div><div class="ki rapat">' + self.grup(d.grup) + '</div></section></div><div class="sela"></div>';

      /* laporan terakhir + akses cepat */
      var akses = [['entry', 'edit', 'Entry Data', 'Input laporan perjalanan'], ['laporan', 'xls', 'Download Excel', 'Unduh laporan kapal'], ['master-kapal', 'ship', 'Master Kapal', 'Kelola data kapal'],
        ['pengguna', 'users', 'User & Hak Akses', 'Kelola pengguna aplikasi'], ['monitoring', 'trend', 'Monitoring', 'Analisis performa BBM']].filter(function (a) { return Sesi.boleh(a[0]); }).slice(0, 4);
      html += '<div class="grid g-dash2"><section class="kartu"><div class="kk"><h2>' + ikon('file') + 'Laporan Terakhir Masuk</h2><a class="btn garis kecil" href="#/laporan">' + ikon('eye', 'k') + 'Lihat Semua Laporan</a></div>' +
        (d.terakhir.length ? '<div class="tblwrap"><table class="tbl"><thead><tr><th>Waktu Input</th><th>Kapal</th><th>Rute</th><th>Cabang</th><th>Diinput Oleh</th><th>FO</th><th>Status</th></tr></thead><tbody>' +
          d.terakhir.map(function (r) { return '<tr class="klik" data-buka="' + esc(r.id) + '"><td class="num">' + fmt.waktu(r.dikirim) + '</td><td class="utama-sel">KMP. ' + esc(r.namaKapal) + '</td><td>' + esc(r.pelBerangkat) + ' → ' + esc(r.pelTiba) + '</td><td>' + esc(namaRef('cabang', r.idCabang)) + '</td><td class="sub-sel">' + esc(r.namaPembuat) + '</td><td>' + pilFO(r.statusFO) + '</td><td>' + pilStatus(r.status) + '</td></tr>'; }).join('') + '</tbody></table></div>'
          : kosong('Belum ada laporan pada periode ini', 'Laporan yang dikirim saat kapal tiba akan tampil di sini.', Sesi.boleh('entry') ? '<a class="btn primer" href="#/entry">' + ikon('plus') + 'Buat laporan</a>' : '')) + '</section>' +
        '<section class="kartu"><div class="kk tanpa-garis"><h2>' + ikon('zap') + 'Akses Cepat</h2></div><div class="ki"><div class="akses">' +
        akses.map(function (a) { return '<a href="#/' + a[0] + '">' + ikon(a[1]) + '<b>' + a[2] + '</b><small>' + a[3] + '</small></a>'; }).join('') + '</div>' +
        (d.boros ? '<div class="peringatan bahaya" style="margin-top:12px">' + ikon('alert') + '<span><b>' + d.boros + ' perjalanan</b> dengan FO/jam di atas standar kapal bulan ini. <a href="#/monitoring">Lihat monitoring</a></span></div>' : '') + '</div></section></div>';
      ctx.el.innerHTML = html;

      ctx.nanti(function () {
        if (adaTren) Grafik.garis($('#gTren', ctx.el), { judul: 'Tren penumpang dan kendaraan', label: d.tren.map(function (t) { return t.bulan; }), labelPanjang: d.tren.map(function (t) { return fmt.periode(t.periode); }),
          seri: seriTren.map(function (s) { return { nama: s.nama, warna: s.warna, nilai: d.tren.map(function (t) { return t[s.kunci]; }) }; }) });
        Grafik.donat($('#gDonat', ctx.el), { judul: 'Status laporan kapal', tengah: d.status.total, sub: 'Kapal', satuan: 'kapal',
          bagian: [{ nama: 'Sudah Lapor', nilai: d.status.sudah, warna: '--sukses' }, { nama: 'Belum Lapor', nilai: d.status.belum, warna: '--bahaya-lunak' }] });
      });
      ctx.on('change', '[data-ubah="periode"]', function (e, t) { st.periode = t.value; Router.tampilkan({ redup: true }); });
      ctx.aksi('tabel-tren', function () { var t = $('#tTren', ctx.el); t.hidden = !t.hidden; if (!t.innerHTML) t.innerHTML = Grafik.tabelData(['Bulan', 'Penumpang', 'Kendaraan', 'Perjalanan'], d.tren.map(function (x) { return [x.bulan, x.pnp, x.kend, x.trip]; })); });
      ctx.on('click', '[data-buka]', function (e, t) { Router.ke('#/laporan/' + t.dataset.buka); });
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
