/* Halaman Laporan Port to Port — riwayat dengan filter, ringkasan, unduh Excel/PDF, dan detail laporan. */
var LABEL_KOLOM = { idKapal: 'ID Kapal', namaKapal: 'Kapal', idCabang: 'Cabang', idRegional: 'Regional', tglBerangkat: 'Dept Date', sbe: 'SBE', unberth: 'Unberth', pelBerangkat: 'Port Dept', pelTiba: 'Port Arr',
  tglTiba: 'Arr Date', jamTiba: 'Arr Time', berth: 'Berth', fwe: 'FWE', course: 'Course', speed: 'Speed', wind: 'Wind', laut: 'Sea', cuaca: 'Weather', pnp: 'Penumpang', kend: 'Kendaraan',
  robFO: 'ROB FO', foRec: 'FO REC', foTrans: 'FO TRANS', robFW: 'ROB FW', fwRec: 'FW REC', fwTrans: 'FW TRANS', robLO: 'ROB LO', loRec: 'LO REC', loTrans: 'LO TRANS', remarks: 'Remarks',
  standby: 'Standby (jam)', sailing: 'Sailing (jam)', engine: 'Engine (jam)', jarak: 'Distance (NM)', foCons: 'FO CONS', fwCons: 'FW CONS', loCons: 'LO CONS', foJam: 'FO CONS / Jam', foNM: 'FO CONS / NM',
  statusFO: 'Status FO', status: 'Status', namaPembuat: 'Diinput oleh', dikirim: 'Waktu kirim', id: 'ID Laporan' };

function filterLaporan(st) {
  var f = { periode: st.periode || periodeKini(), hal: st.hal || 1, per: 25 };
  ['idRegional', 'idCabang', 'idKapal', 'status', 'statusFO', 'q'].forEach(function (k) { if (st[k]) f[k] = st[k]; });
  return f;
}
function barFilter(st, o) {
  o = o || {}; var p = Sesi.me.peran, reg = ref('regional'), cab = ref('cabang'), kap = ref('kapal');
  if (st.idRegional) { cab = cab.filter(function (c) { return c.idRegional === st.idRegional; }); kap = kap.filter(function (k) { return k.idRegional === st.idRegional; }); }
  if (st.idCabang) kap = kap.filter(function (k) { return k.idCabang === st.idCabang; });
  var h = '';
  if (o.rentang) h += '<div class="fld"><label>Dari</label><select class="inp" data-f="dari">' + opsiPeriode(st.dari) + '</select></div><div class="fld"><label>Sampai</label><select class="inp" data-f="sampai">' + opsiPeriode(st.sampai) + '</select></div>';
  else h += '<div class="fld"><label>Periode</label><select class="inp" data-f="periode">' + opsiPeriode(st.periode) + '</select></div>';
  if (p === 'SUPER_ADMIN') h += '<div class="fld"><label>Regional</label><select class="inp" data-f="idRegional">' + opsi(reg, st.idRegional, 'Semua regional') + '</select></div>';
  if (p === 'SUPER_ADMIN' || p === 'ADMIN_REGIONAL') h += '<div class="fld"><label>Cabang</label><select class="inp" data-f="idCabang">' + opsi(cab, st.idCabang, 'Semua cabang') + '</select></div>';
  if (p !== 'KAPAL') h += '<div class="fld"><label>Kapal</label><select class="inp" data-f="idKapal">' + opsi(kap, st.idKapal, 'Semua kapal') + '</select></div>';
  return h;
}

Router.daftar('laporan', {
  judul: 'Laporan Port to Port', kerangka: 'tabel',
  muat: function () { return [['laporan.list', filterLaporan(HST.laporan || {})]]; },
  render: function (ctx) {
    if (ctx.sub[0]) return this.detail(ctx, ctx.sub[0]);
    var st = ctx.st, f = filterLaporan(st);
    return Q('laporan.list', f).then(function (d) {
      if (ctx.basi()) return;
      var R = d.ringkasan;
      var html = '<div class="kepala"><div><h1>Laporan Port to Port</h1><p>Riwayat laporan perjalanan ' + fmt.periode(f.periode) + '.</p></div><div class="aksi">' +
        '<button class="btn netral" data-aksi="pdf">' + ikon('printer', 'k') + 'Download PDF</button><button class="btn garis" data-aksi="excel">' + ikon('xls', 'k') + 'Download Excel</button>' +
        (Sesi.boleh('entry') ? '<button class="btn primer" data-aksi="baru">' + ikon('plus', 'k') + 'Laporan baru</button>' : '') + '</div></div>';
      html += '<div class="strip" style="margin-bottom:16px"><div class="kartu mini"><small>Perjalanan</small><b>' + fmt.angka(R.trip) + '</b></div><div class="kartu mini"><small>Penumpang · Kendaraan</small><b>' + fmt.angka(R.pnp) + ' · ' + fmt.angka(R.kend) + '</b></div>' +
        '<div class="kartu mini"><small>FO terpakai</small><b>' + fmt.angka(R.fo) + ' L</b></div><div class="kartu mini"><small>Boros · Anomali · Draft</small><b><span class="teks-bahaya">' + fmt.angka(R.boros) + '</span> · <span class="teks-anomali">' + fmt.angka(R.anomali || 0) + '</span> · ' + fmt.angka(R.draft) + '</b></div></div>';
      html += '<div class="g-info" style="margin-bottom:16px">' + kartuSelisih(R.selisih) + kartuLastRob(R.lastRob, f.periode) + '</div>';
      html += '<section class="kartu"><div class="filter">' + barFilter(st) +
        '<div class="fld"><label>Status</label><select class="inp" data-f="status"><option value="">Semua status</option><option value="TERKIRIM"' + (st.status === 'TERKIRIM' ? ' selected' : '') + '>Terkirim</option><option value="DRAFT"' + (st.status === 'DRAFT' ? ' selected' : '') + '>Draft</option></select></div>' +
        '<div class="fld"><label>Status FO</label><select class="inp" data-f="statusFO"><option value="">Semua</option><option value="ANOMALI"' + (st.statusFO === 'ANOMALI' ? ' selected' : '') + '>Anomali</option><option value="BOROS"' + (st.statusFO === 'BOROS' ? ' selected' : '') + '>Boros</option><option value="NORMAL"' + (st.statusFO === 'NORMAL' ? ' selected' : '') + '>Normal</option></select></div>' +
        '<div class="fld lebar"><label>Cari</label><div class="cari">' + ikon('search', 'k') + '<input class="inp" data-f="q" type="search" placeholder="Kapal, pelabuhan, ID…" value="' + esc(st.q || '') + '"></div></div>' +
        '<button class="btn hantu" data-aksi="reset" title="Reset filter">' + ikon('refresh', 'k') + 'Reset</button></div>';
      if (!d.rows.length) html += kosong('Tidak ada laporan', 'Ubah periode atau filter, atau buat laporan baru setelah kapal tiba.', Sesi.boleh('entry') ? '<button class="btn primer" data-aksi="baru">' + ikon('plus') + 'Buat laporan</button>' : '');
      else {
        html += '<div class="tblwrap beku"><table class="tbl"><thead><tr><th>Berangkat</th><th>Kapal</th><th>Rute</th><th>Tiba</th><th class="num">Pnp</th><th class="num">Kend</th><th class="num">Jarak NM</th><th class="num">Sailing</th><th class="num">FO CONS</th><th class="num">FO/Jam</th><th>FO</th><th>Dikirim</th><th></th></tr></thead><tbody>' +
          d.rows.map(function (r) {
            return '<tr class="klik" data-buka="' + esc(r.id) + '"><td class="num" style="white-space:nowrap">' + fmt.tgl(r.tglBerangkat) + '<div class="sub-sel">' + esc(r.unberth || r.sbe || '-') + '</div></td><td class="utama-sel">KMP. ' + esc(r.namaKapal) + '<div class="sub-sel">' + esc(namaRef('cabang', r.idCabang)) + '</div></td>' +
              '<td>' + esc(r.pelBerangkat || '-') + ' → ' + esc(r.pelTiba || '-') + '</td><td class="num">' + (r.tglTiba !== r.tglBerangkat ? fmt.tgl(r.tglTiba) + ' ' : '') + esc(r.jamTiba || r.berth || '-') + '</td>' +
              '<td class="num">' + fmt.angka(r.pnp) + '</td><td class="num">' + fmt.angka(r.kend) + '</td><td class="num">' + fmt.angka(r.jarak, 1) + '</td><td class="num">' + fmt.durasi(r.sailing) + '</td>' +
              '<td class="num">' + fmt.angka(r.foCons, 0) + '</td><td class="num">' + fmt.angka(r.foJam, 1) + '</td><td>' + pilFO(r.statusFO) + '</td><td class="num" style="white-space:nowrap">' + fmt.kirim(r) + '</td>' +
              '<td class="aksi">' + (r.status === 'DRAFT' && r.dibuatOleh === Sesi.uid ? '<button type="button" class="btn-aksi" data-edit="' + esc(r.id) + '" title="Lanjutkan draft" aria-label="Lanjutkan draft">' + ikon('pencil', 'k') + '</button>' : '<span class="btn-aksi" title="Lihat">' + ikon('eye', 'k') + '</span>') + '</td></tr>';
          }).join('') + '</tbody></table></div>' + paging(d.total, d.hal, d.per);
      }
      ctx.el.innerHTML = html + '</section>';
      var ubah = function (k, v) { st[k] = v; st.hal = 1; if (k === 'idRegional') { st.idCabang = ''; st.idKapal = ''; } if (k === 'idCabang') st.idKapal = ''; Router.tampilkan({ redup: true }); };
      ctx.on('change', 'select[data-f]', function (e, t) { ubah(t.dataset.f, t.value); });
      ctx.on('input', 'input[data-f="q"]', debounce(function (e) { ubah('q', e.target.value.trim()); }, 400));
      ctx.on('click', '[data-hal]', function (e, t) { st.hal = Number(t.dataset.hal); Router.tampilkan({ redup: true }); });
      ctx.on('click', '[data-edit]', function (e, t) { e.stopPropagation(); Entri.buka({ id: t.dataset.edit }); });
      ctx.on('click', '[data-buka]', function (e, t) { if (e.target.closest('a,button')) return; Router.ke('#/laporan/' + t.dataset.buka); });
      ctx.aksi('baru', function () { Entri.buka({}); });
      ['mouseover', 'touchstart'].forEach(function (ev) { ctx.on(ev, '[data-buka]', function (e, t) { Data.prefetch([['laporan.get', { id: t.dataset.buka }]], true); }); });
      ctx.aksi('reset', function () { Object.keys(st).forEach(function (k) { delete st[k]; }); Router.tampilkan({ redup: true }); });
      ctx.aksi('excel', function (b) { unduhLaporan(b, { periode: f.periode, idRegional: f.idRegional, idCabang: f.idCabang, idKapal: f.idKapal }, 'excel'); });
      ctx.aksi('pdf', function (b) { unduhLaporan(b, { periode: f.periode, idRegional: f.idRegional, idCabang: f.idCabang, idKapal: f.idKapal }, 'pdf'); });
    });
  },

  detail: function (ctx, id) {
    return Q('laporan.get', { id: id }).then(function (d) {
      if (ctx.basi()) return;
      var r = d.laporan, iz = d.izin, dd = function (k, v) { return '<div><dt>' + esc(LABEL_KOLOM[k] || k) + '</dt><dd>' + (v === undefined ? esc(r[k] === '' ? '-' : r[k]) : v) + '</dd></div>'; };
      var grup = function (judul, isi) { return '<p class="subjudul">' + judul + '</p><dl class="dl">' + isi + '</dl>'; };
      var html = '<div class="kepala"><div><a href="#/laporan" class="btn hantu kecil" style="margin-left:-12px">' + ikon('chevL', 'k') + 'Kembali</a><h1>KMP. ' + esc(r.namaKapal) + ' · ' + esc(r.pelBerangkat || '-') + ' → ' + esc(r.pelTiba || '-') + '</h1>' +
        '<p>' + fmt.tgl(r.tglBerangkat) + ' · ' + esc(namaRef('cabang', r.idCabang)) + ' · ' + esc(namaRef('regional', r.idRegional)) + ' · <span class="mono">' + esc(r.id) + '</span></p></div><div class="aksi">' + pilStatus(r.status) + ' ' + pilFO(r.statusFO) +
        (iz.edit ? '<button class="btn primer" data-aksi="ubah">' + ikon('pencil', 'k') + 'Lanjutkan draft</button>' : '') +
        (iz.koreksi ? '<button class="btn garis" data-aksi="ubah">' + ikon('pencil', 'k') + 'Koreksi</button>' : '') +
        (iz.hapus ? '<button class="btn hantu" data-aksi="hapus" style="color:var(--bahaya)">' + ikon('trash', 'k') + 'Hapus</button>' : '') +
        '<button class="btn netral" data-aksi="cetak">' + ikon('printer', 'k') + 'Cetak</button></div></div>';
      if (r.status === 'TERKIRIM' && !iz.koreksi) html += '<div class="peringatan info" style="margin-bottom:16px">' + ikon('lock') + '<span>Laporan sudah dikirim dan terkunci. Koreksi hanya dapat dilakukan Super Admin dan tercatat di Audit Log.</span></div>';
      if (r.statusFO === 'ANOMALI') html += '<div class="peringatan anomali" style="margin-bottom:16px">' + ikon('alert') + '<span><b>ANOMALI</b> — ' + esc(r.remarks ? 'Remarks: ' + r.remarks : 'Nilai ROB/pemakaian FO tidak wajar terhadap standar kapal.') + '</span></div>';
      if (r.peringatan) html += '<div class="peringatan waspada" style="margin-bottom:16px">' + ikon('alert') + '<div><b>Peringatan</b><ul>' + String(r.peringatan).split(' | ').map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></div>';
      html += '<div class="g-entri"><section class="kartu"><div class="ki" style="display:grid;gap:14px">' +
        grup('Perjalanan', dd('tglBerangkat', fmt.tgl(r.tglBerangkat)) + dd('tglTiba', fmt.tgl(r.tglTiba)) + dd('pelBerangkat') + dd('pelTiba') + dd('sbe') + dd('unberth') + dd('jamTiba') + dd('berth') + dd('fwe') + dd('course')) +
        grup('Navigasi & muatan', dd('speed', fmt.speed(r.speed)) + dd('wind', esc(fmt.wind(r.wind) || '-')) + dd('laut') + dd('cuaca') + dd('pnp', fmt.angka(r.pnp)) + dd('kend', fmt.angka(r.kend))) +
        (function () { var gs = (Sesi.boot.konst && Sesi.boot.konst.golongan) || [], isi = gs.filter(function (x) { return r[x.k] !== '' && r[x.k] !== undefined && Number(r[x.k]) > 0; });
          return isi.length ? grup('Kendaraan per golongan', isi.map(function (x) { return '<div><dt>Gol ' + esc(x.kode) + '</dt><dd>' + fmt.angka(r[x.k]) + '</dd></div>'; }).join('')) : ''; })() +
        (d.nearMiss ? grup('Near Miss', [['Waktu', fmt.tgl(d.nearMiss.tanggal) + ' ' + esc(d.nearMiss.jam)], ['Lokasi', esc(d.nearMiss.lokasi) + (d.nearMiss.posisi ? ' · ' + esc(d.nearMiss.posisi) : '')],
          ['Kategori', esc(d.nearMiss.kategori)], ['Potensi', esc(d.nearMiss.potensi)], ['Uraian', esc(d.nearMiss.uraian)], ['Tindakan', esc(d.nearMiss.tindakan)],
          ['FleetIQ', esc(d.nearMiss.statusKirim === 'TERKIRIM' ? 'Terkirim' : d.nearMiss.statusKirim === 'GAGAL' ? 'Gagal, dicoba ulang' : 'Menunggu dikirim')]].map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>'; }).join('')) : '') +
        grup('Bahan bakar, air tawar, pelumas', dd('robFO', fmt.angka(r.robFO)) + dd('foRec', fmt.angka(r.foRec)) + dd('foTrans', fmt.angka(r.foTrans)) + dd('robFW', fmt.angka(r.robFW)) + dd('fwRec', fmt.angka(r.fwRec)) + dd('fwTrans', fmt.angka(r.fwTrans)) + dd('robLO', fmt.angka(r.robLO)) + dd('loRec', fmt.angka(r.loRec)) + dd('loTrans', fmt.angka(r.loTrans)) + dd('remarks')) +
        grup('Riwayat', dd('namaPembuat') + dd('dikirim', fmt.waktu(r.dikirim)) + '<div><dt>Diubah</dt><dd>' + fmt.waktu(r.diubah) + ' · ' + esc(r.diubahOleh || '-') + '</dd></div><div><dt>Versi · Sumber</dt><dd>' + esc(r.versi) + ' · ' + esc(r.sumber) + '</dd></div>') +
        '</div></section><aside class="kartu ringkasan"><div class="kk"><h3>' + ikon('gauge') + ' Hasil Perhitungan</h3></div><div class="ki">' +
        [['route', 'Jarak', fmt.angka(r.jarak, 1), 'NM'], ['clock', 'Standby', fmt.durasi(r.standby), 'jam'], ['waves', 'Sailing', fmt.durasi(r.sailing), 'jam'], ['gauge', 'Engine', fmt.durasi(r.engine), 'jam'],
          ['fuel', 'FO CONS', fmt.angka(r.foCons, 0), 'L'], ['fuel', 'FO / Jam', fmt.angka(r.foJam, 1), 'L'], ['fuel', 'FO / NM', fmt.angka(r.foNM, 2), 'L'], ['droplet', 'FW CONS', fmt.angka(r.fwCons, 0), 'L'], ['droplet', 'LO CONS', fmt.angka(r.loCons, 0), 'L']]
          .map(function (x) { return '<div class="baris"><span>' + ikon(x[0], 'k') + x[1] + '</span><b>' + x[2] + '<small>' + x[3] + '</small></b></div>'; }).join('') +
        (d.prev ? '<p style="margin:8px 0 0;font-size:12px;color:var(--teks-2)">Laporan sebelumnya: <a href="#/laporan/' + esc(d.prev.id) + '">' + fmt.tgl(d.prev.tglBerangkat) + '</a> · ROB FO ' + fmt.angka(d.prev.robFO) + '</p>' : '<p style="margin:8px 0 0;font-size:12px;color:var(--teks-2)">Tidak ada laporan sebelumnya (konsumsi tidak dihitung).</p>') +
        '</div></aside></div>';
      ctx.el.innerHTML = html;
      ctx.aksi('ubah', function () { Entri.buka({ id: r.id }); });
      ctx.aksi('hapus', function () {
        konfirmasi({ judul: r.status === 'DRAFT' ? 'Hapus draft?' : 'Hapus laporan terkirim?', pesan: r.status === 'DRAFT' ? 'Draft akan dihapus permanen.' : 'Laporan dihapus dan perhitungan BBM laporan berikutnya diperbarui. Tindakan tercatat di Audit Log.', ok: 'Hapus', bahaya: true, alasan: r.status === 'TERKIRIM' })
          .then(function (k) { if (!k) return; T('laporan.hapus', { id: r.id, alasan: k.alasan }).then(function (x) { toast('sukses', x.pesan); Router.ke('#/laporan'); }, galat); });
      });
      ctx.aksi('cetak', function () {
        var kol = ['Kolom', 'Nilai'], baris = Object.keys(LABEL_KOLOM).filter(function (k) { return r[k] !== undefined; }).map(function (k) { return [LABEL_KOLOM[k], k === 'idCabang' ? namaRef('cabang', r[k]) : k === 'idRegional' ? namaRef('regional', r[k]) : r[k]]; });
        cetakTabel('Laporan Port to Port — KMP. ' + r.namaKapal, r.pelBerangkat + ' → ' + r.pelTiba + ' · ' + r.tglBerangkat + ' · ' + r.id, kol, baris);
      });
    });
  }
});

/* Kartu "Total selisih pemakaian FO/jam dengan standar pemakaian/jam" — liter total + rata-rata L/jam (terbobot jam mesin) */
function kartuSelisih(sl) {
  var judul = '<div class="judul"><span class="ubin">' + ikon('scale') + '</span>Total Selisih FO/Jam vs Standar</div>';
  if (!sl || !sl.trip) return '<section class="kartu kartu-selisih">' + judul + '<div class="besar">–</div><div class="ket">Belum ada perjalanan terkirim dengan data pemakaian FO dan standar kapal pada filter ini. Perjalanan berstatus ANOMALI tidak dihitung.</div></section>';
  var kelas = sl.liter > 0 ? 'lebih' : sl.liter < 0 ? 'hemat' : '', tanda = sl.liter > 0 ? '+' : '';
  return '<section class="kartu kartu-selisih ' + kelas + '">' + judul +
    '<div class="besar">' + tanda + fmt.angka(sl.liter, 0) + ' <small>liter</small></div>' +
    '<div class="dua"><span><b class="' + (sl.perJam > 0 ? 'teks-bahaya' : sl.perJam < 0 ? 'teks-sukses' : '') + '">' + (sl.perJam > 0 ? '+' : '') + fmt.angka(sl.perJam, 1) + ' L/jam</b> rata-rata</span><span><b class="teks-bahaya">' + fmt.angka(sl.lebih) + '</b> di atas standar</span><span><b class="teks-sukses">' + fmt.angka(sl.hemat) + '</b> di bawah standar</span></div>' +
    '<div class="ket">' + (sl.liter > 0 ? 'Pemakaian FO melebihi standar kapal' : sl.liter < 0 ? 'Pemakaian FO di bawah standar kapal' : 'Pemakaian FO sama dengan standar') + ' dari ' + fmt.angka(sl.trip) + ' perjalanan terkirim (FO CONS − standar × jam mesin). ANOMALI tidak dihitung.</div></section>';
}
/* Kartu "Last ROB" — sisa BBM/air/pelumas pada laporan terkirim terakhir tiap kapal */
function kartuLastRob(daftar, periode) {
  daftar = daftar || [];
  var kepala = '<div class="kk tanpa-garis"><h2>' + ikon('fuel') + 'Last ROB</h2><span class="sub-sel">' + (daftar.length > 1 ? fmt.angka(daftar.length) + ' kapal' : 'laporan terakhir') + ' · ' + fmt.periode(periode) + '</span></div>';
  if (!daftar.length) return '<section class="kartu">' + kepala + '<div class="ki"><div class="kosong" style="padding:12px 0"><span>Belum ada laporan terkirim pada periode ini.</span></div></div></section>';
  if (daftar.length === 1) {
    var x = daftar[0];
    return '<section class="kartu">' + kepala + '<div class="ki" style="padding-bottom:6px"><b>KMP. ' + esc(x.namaKapal) + '</b><div class="sub-sel">Tiba di ' + esc(x.pelTiba || '-') + ' · ' + fmt.tgl(x.tglTiba) + ' ' + esc(x.jamTiba || '') + '</div></div>' +
      '<div class="rob-satu"><div class="sel"><small>ROB FO</small><b>' + fmt.angka(x.robFO) + ' <small>L</small></b></div><div class="sel"><small>ROB FW</small><b>' + fmt.angka(x.robFW) + ' <small>L</small></b></div><div class="sel"><small>ROB LO</small><b>' + fmt.angka(x.robLO) + ' <small>L</small></b></div></div></section>';
  }
  return '<section class="kartu">' + kepala + '<div class="rob-daftar" tabindex="0" aria-label="Daftar Last ROB per kapal"><table><thead><tr><th>Kapal</th><th>ROB FO</th><th>ROB FW</th><th>ROB LO</th></tr></thead><tbody>' +
    daftar.map(function (x) { return '<tr><td>KMP. ' + esc(x.namaKapal) + '<small>' + esc(x.pelTiba || '-') + ' · ' + fmt.tgl(x.tglTiba) + ' ' + esc(x.jamTiba || '') + '</small></td><td>' + fmt.angka(x.robFO) + '</td><td>' + fmt.angka(x.robFW) + '</td><td>' + fmt.angka(x.robLO) + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
}
/* Dipanggil kotak cari di topbar: terapkan kata kunci ke filter Laporan lalu buka halamannya */
Halaman.laporan.cari = function (q) {
  var st = HST.laporan = HST.laporan || {}; st.q = q || ''; st.hal = 1;
  if (Router.kini && Router.kini.id === 'laporan' && !Router.kini.sub.length) Router.tampilkan({ redup: true }); else Router.ke('#/laporan');
};

/* Unduh laporan lengkap (Excel atau PDF) sesuai filter. Excel mengikuti format contoh "Port To Port": satu lembar per kapal. */
function unduhLaporan(btn, f, jenis) {
  return sibuk(btn, Q('laporan.ekspor', f, { ttl: 10000 })).then(function (d) {
    if (!d.baris.length) return toast('waspada', 'Tidak ada laporan terkirim untuk diunduh.');
    var ic = d.kolom.indexOf('idCabang'), ir = d.kolom.indexOf('idRegional');
    var objek = d.baris.map(function (r) { var o = {}; d.kolom.forEach(function (k, i) { o[k] = r[i]; }); return o; });
    var judul = 'Laporan Port to Port ' + d.periode.map(fmt.periode).join(' – '), rentang = d.periode[0] + (d.periode.length > 1 ? '_sd_' + d.periode[d.periode.length - 1] : '');
    if (jenis === 'excel') {
      var kapalRef = {}; ref('kapal').forEach(function (k) { kapalRef[k.id] = k; });
      var urut = [], peta = {};
      objek.forEach(function (o) {
        var k = peta[o.idKapal];
        if (!k) { var rk = kapalRef[o.idKapal] || {}; k = peta[o.idKapal] = { nama: o.namaKapal || rk.nama || o.idKapal, regional: namaRef('regional', o.idRegional), cabang: namaRef('cabang', o.idCabang), standar: rk.standarFOJam, trip: [] }; urut.push(k); }
        k.trip.push(o);
      });
      urut.sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama)); });
      var bagian = [f.idKapal ? urut[0].nama : f.idCabang ? 'Cab_' + namaRef('cabang', f.idCabang) : f.idRegional ? namaRef('regional', f.idRegional) : Sesi.me.peran === 'ADMIN_CABANG' ? 'Cab_' + namaRef('cabang', Sesi.me.idCabang) : Sesi.me.peran === 'KAPAL' ? urut[0].nama : ''];
      var namaFile = ('Port_To_Port' + (bagian[0] ? '_' + bagian[0] : '') + '_' + rentang).replace(/[^A-Za-z0-9 ._-]/g, '').replace(/\s+/g, '_') + '.xlsx';
      XLSX.unduhPTP(namaFile, { perusahaan: Sesi.boot.setelan.NAMA_PERUSAHAAN, kapal: urut });
      toast('sukses', fmt.angka(objek.length) + ' perjalanan dari ' + urut.length + ' kapal diunduh ke Excel (satu lembar per kapal).');
    } else {
      var baris = d.baris.map(function (r) { r = r.slice(); if (ic > -1) r[ic] = namaRef('cabang', r[ic]); if (ir > -1) r[ir] = namaRef('regional', r[ir]); return r; });
      var pilih = ['tglBerangkat', 'namaKapal', 'pelBerangkat', 'pelTiba', 'unberth', 'berth', 'pnp', 'kend', 'jarak', 'sailing', 'engine', 'foCons', 'foJam', 'foNM', 'fwCons', 'statusFO'], idx = pilih.map(function (k) { return d.kolom.indexOf(k); });
      var angka = {}; pilih.forEach(function (k, i) { if (['pnp', 'kend', 'jarak', 'foCons', 'foJam', 'foNM', 'fwCons'].indexOf(k) > -1) angka[i] = 1; });
      cetakTabel(judul, Sesi.boot.setelan.NAMA_PERUSAHAAN + ' · dicetak ' + new Date().toLocaleString('id-ID') + ' · ' + baris.length + ' perjalanan', pilih.map(function (k) { return LABEL_KOLOM[k]; }),
        baris.map(function (r) { return idx.map(function (i, j) { var v = r[i]; return pilih[j] === 'sailing' || pilih[j] === 'engine' ? fmt.durasi(v) : typeof v === 'number' ? fmt.angka(v, 1) : v; }); }), angka);
    }
  }).catch(galat);
}
