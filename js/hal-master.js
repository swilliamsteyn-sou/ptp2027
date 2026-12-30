/* Halaman Master Data — Kapal, Cabang, Regional, Pelabuhan, Cuaca, Laut (satu pola, banyak jenis). */
var MASTER = {
  kapal: { judul: 'Master Kapal', ikon: 'ship', sub: 'Data kapal dalam cakupan Anda. Atur rute pelabuhan tiap kapal dan standar FO/jam untuk menandai konsumsi BOROS / ANOMALI.' },
  cabang: { judul: 'Master Cabang', ikon: 'building', sub: 'Cabang menentukan zona waktu (WIB/WITA/WIT) untuk validasi jam tiba.' },
  regional: { judul: 'Master Regional', ikon: 'layers', sub: 'Wilayah regional yang membawahi cabang.' },
  pelabuhan: { judul: 'Master Pelabuhan', ikon: 'anchor', sub: 'Daftar pelabuhan. Rute dilayani tiap kapal diatur di Master Kapal; kolom Dilayani Kapal menampilkan hasilnya.' },
  cuaca: { judul: 'Master Cuaca', ikon: 'cloud', sub: 'Pilihan kondisi cuaca (Weather) di formulir laporan.' },
  laut: { judul: 'Master Laut', ikon: 'waves', sub: 'Pilihan kondisi laut (Sea) di formulir laporan.' }
};
Object.keys(MASTER).forEach(function (jenis) {
  var M = MASTER[jenis];
  Router.daftar('master-' + jenis, {
    judul: M.judul, kerangka: 'tabel',
    muat: function () { return [['master.list', { jenis: jenis }]]; },
    render: function (ctx) {
      var st = ctx.st;
      return Q('master.list', { jenis: jenis }).then(function (rows) {
        if (ctx.basi()) return;
        var q = (st.q || '').toLowerCase(), daftar = rows.filter(function (r) {
          if (st.status === 'aktif' && !r.aktif) return false; if (st.status === 'nonaktif' && r.aktif) return false;
          if (st.idRegional && r.idRegional !== st.idRegional) return false; if (st.idCabang && r.idCabang !== st.idCabang) return false;
          return !q || (r.nama + ' ' + (r.kode || '') + ' ' + (r.lokasi || '')).toLowerCase().indexOf(q) > -1;
        });
        var kolom = MasterUI.kolom(jenis);
        var html = '<div class="kepala"><div><h1>' + M.judul + '</h1><p>' + M.sub + '</p></div><div class="aksi"><button class="btn primer" data-aksi="tambah">' + ikon('plus', 'k') + 'Tambah ' + M.judul.replace('Master ', '') + '</button></div></div>' +
          '<section class="kartu"><div class="filter"><div class="fld lebar"><label>Cari</label><div class="cari">' + ikon('search', 'k') + '<input class="inp" data-f="q" type="search" placeholder="Nama atau kode…" value="' + esc(st.q || '') + '"></div></div>' +
          (jenis === 'kapal' && Sesi.me.peran === 'SUPER_ADMIN' ? '<div class="fld"><label>Regional</label><select class="inp" data-f="idRegional">' + opsi(ref('regional'), st.idRegional, 'Semua regional') + '</select></div>' : '') +
          (jenis === 'kapal' && Sesi.me.peran !== 'ADMIN_CABANG' ? '<div class="fld"><label>Cabang</label><select class="inp" data-f="idCabang">' + opsi(ref('cabang').filter(function (c) { return !st.idRegional || c.idRegional === st.idRegional; }), st.idCabang, 'Semua cabang') + '</select></div>' : '') +
          (jenis === 'cabang' ? '<div class="fld"><label>Regional</label><select class="inp" data-f="idRegional">' + opsi(ref('regional'), st.idRegional, 'Semua regional') + '</select></div>' : '') +
          '<div class="fld"><label>Status</label><select class="inp" data-f="status"><option value="">Semua</option><option value="aktif"' + (st.status === 'aktif' ? ' selected' : '') + '>Aktif</option><option value="nonaktif"' + (st.status === 'nonaktif' ? ' selected' : '') + '>Nonaktif</option></select></div></div>';
        html += daftar.length ? '<div class="tblwrap beku"><table class="tbl"><thead><tr>' + kolom.map(function (k) { return '<th' + (k.num ? ' class="num"' : '') + '>' + k.label + '</th>'; }).join('') + '<th>Status</th><th></th></tr></thead><tbody>' +
          daftar.map(function (r) {
            return '<tr>' + kolom.map(function (k) { return '<td' + (k.num ? ' class="num"' : '') + (k.utama ? ' class="utama-sel"' : '') + '>' + k.isi(r) + '</td>'; }).join('') +
              '<td>' + (r.aktif ? '<span class="pil sukses">Aktif</span>' : '<span class="pil draft">Nonaktif</span>') + '</td><td class="aksi"><button class="btn-aksi" data-ubah="' + esc(r.id) + '" title="Ubah">' + ikon('pencil', 'k') + '</button>' +
              '<button class="btn-aksi' + (r.aktif ? ' merah' : '') + '" data-status="' + esc(r.id) + '" title="' + (r.aktif ? 'Nonaktifkan' : 'Aktifkan') + '">' + ikon(r.aktif ? 'xc' : 'checkc', 'k') + '</button></td></tr>';
          }).join('') + '</tbody></table></div><div class="paging"><span>' + daftar.length + ' dari ' + rows.length + ' data</span></div>'
          : kosong('Belum ada data', 'Tambahkan ' + M.judul.replace('Master ', '').toLowerCase() + ' pertama.', '<button class="btn primer" data-aksi="tambah">' + ikon('plus') + 'Tambah</button>');
        ctx.el.innerHTML = html + '</section>';
        ctx.on('change', 'select[data-f]', function (e, t) { st[t.dataset.f] = t.value; if (t.dataset.f === 'idRegional') st.idCabang = ''; Router.tampilkan({ diam: true }); });
        ctx.on('input', 'input[data-f="q"]', debounce(function (e) { st.q = e.target.value; Router.tampilkan({ diam: true }).then(function () { var i = $('input[data-f="q"]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }); }, 250));
        ctx.aksi('tambah', function () { MasterUI.form(jenis, null); });
        ctx.on('click', '[data-ubah]', function (e, t) { MasterUI.form(jenis, rows.filter(function (r) { return r.id === t.dataset.ubah; })[0]); });
        ctx.on('click', '[data-status]', function (e, t) {
          var r = rows.filter(function (x) { return x.id === t.dataset.status; })[0];
          konfirmasi({ judul: (r.aktif ? 'Nonaktifkan ' : 'Aktifkan ') + r.nama + '?', pesan: r.aktif ? 'Data nonaktif tidak muncul di pilihan formulir, tetapi laporan lama tetap tersimpan.' : 'Data akan muncul kembali di pilihan formulir.', ok: r.aktif ? 'Nonaktifkan' : 'Aktifkan', bahaya: r.aktif })
            .then(function (k) { if (!k) return; T('master.status', { jenis: jenis, id: r.id, aktif: !r.aktif }).then(function (x) { MasterUI.perbaruiRef(x.ref); toast('sukses', x.pesan); Router.muatUlang(); }, galat); });
        });
      });
    }
  });
});

var MasterUI = {
  kolom: function (jenis) {
    var t = function (k) { return function (r) { return esc(r[k] || '-'); }; };
    if (jenis === 'kapal') return [{ label: 'Nama Kapal', utama: 1, isi: function (r) { return 'KMP. ' + esc(r.nama); } }, { label: 'Cabang', isi: function (r) { return esc(namaRef('cabang', r.idCabang)); } }, { label: 'Regional', isi: function (r) { return esc(namaRef('regional', r.idRegional)); } },
      { label: 'Tipe', isi: t('tipe') }, { label: 'GT', num: 1, isi: function (r) { return fmt.angka(r.gt); } }, { label: 'Kap. Pnp / Kend', num: 1, isi: function (r) { return fmt.angka(r.kapPnp) + ' / ' + fmt.angka(r.kapKend); } }, { label: 'Standar FO/Jam', num: 1, isi: function (r) { return r.standarFOJam ? fmt.angka(r.standarFOJam, 1) + ' L' : '<span class="sub-sel">belum diisi</span>'; } },
      { label: 'Rute Pelabuhan', isi: function (r) { var n = (r.rute || []).map(function (id) { return namaRef('pelabuhan', id); }); return n.length ? '<span class="rute-teks">' + n.map(esc).join(' · ') + '</span>' : '<span class="sub-sel">belum diatur — semua pelabuhan tampil</span>'; } }];
    if (jenis === 'cabang') return [{ label: 'Nama Cabang', utama: 1, isi: t('nama') }, { label: 'Regional', isi: function (r) { return esc(namaRef('regional', r.idRegional)); } }, { label: 'Zona', isi: t('zona') }, { label: 'Kapal Aktif', num: 1, isi: function (r) { return fmt.angka(r.jmlKapal); } }];
    if (jenis === 'regional') return [{ label: 'Nama Regional', utama: 1, isi: t('nama') }, { label: 'Kode', isi: t('kode') }, { label: 'Cabang', num: 1, isi: function (r) { return fmt.angka(r.jmlCabang); } }, { label: 'Kapal Aktif', num: 1, isi: function (r) { return fmt.angka(r.jmlKapal); } }];
    if (jenis === 'pelabuhan') return [{ label: 'Nama Pelabuhan', utama: 1, isi: t('nama') }, { label: 'Kode', isi: t('kode') }, { label: 'Lokasi', isi: t('lokasi') }, { label: 'Dilayani Kapal', isi: function (r) { var d = r.dilayani || []; return d.length ? d.map(function (x) { return 'KMP. ' + esc(x); }).join(', ') : '<span class="sub-sel">belum ada kapal</span>'; } }];
    return [{ label: 'Nama', utama: 1, isi: t('nama') }, { label: 'Kode', isi: t('kode') }];
  },
  form: function (jenis, r) {
    r = r || {}; var M = MASTER[jenis], f = function (nama, label, isi, bantu) { return '<div class="fld"><label for="m_' + nama + '">' + label + '</label>' + isi + (bantu ? '<small class="bantu">' + bantu + '</small>' : '') + '</div>'; };
    var inp = function (nama, ph, tipe) { return '<input class="inp" id="m_' + nama + '" name="' + nama + '" value="' + esc(r[nama] === undefined ? '' : r[nama]) + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + (tipe === 'angka' ? ' inputmode="decimal"' : '') + '>'; };
    var isi = '<div class="g-form">' + f('nama', 'Nama <span class="wajib">*</span>', inp('nama', jenis === 'kapal' ? 'INELIKA' : '')) + f('kode', 'Kode', inp('kode', 'opsional'));
    if (jenis === 'kapal') {
      var cab = ref('cabang').filter(function (c) { return Sesi.me.peran === 'SUPER_ADMIN' || (Sesi.me.peran === 'ADMIN_REGIONAL' ? c.idRegional === Sesi.me.idRegional : c.id === Sesi.me.idCabang); });
      isi += f('idCabang', 'Cabang <span class="wajib">*</span>', '<select class="inp" id="m_idCabang" name="idCabang">' + opsi(cab, r.idCabang || (cab.length === 1 ? cab[0].id : ''), 'Pilih cabang') + '</select>') +
        f('tipe', 'Tipe', inp('tipe', 'Ro-Ro')) + f('gt', 'GT', inp('gt', '', 'angka')) + f('kapPnp', 'Kapasitas Penumpang', inp('kapPnp', '', 'angka')) + f('kapKend', 'Kapasitas Kendaraan', inp('kapKend', '', 'angka')) +
        f('standarFOJam', 'Standar FO / Jam (L)', inp('standarFOJam', '51.9', 'angka'), 'Dipakai untuk status BOROS (di atas standar) dan ANOMALI (di bawah ' + (Sesi.boot.setelan.ANOMALI_BATAS_PERSEN || 50) + '% standar).') +
        f('minROB', 'Batas minimum ROB FO (L)', inp('minROB', '5000', 'angka'), 'Dipakai kartu estimasi pengisian FO di Entry Data: kru diingatkan sebelum ROB turun ke angka ini.');
      var pil = ref('pelabuhan'), dipilih = r.rute || [];
      isi += '<div class="fld" style="grid-column:1/-1"><label>Rute pelabuhan kapal</label>' +
        (pil.length ? '<div class="pil-rute" id="m_rute" role="group" aria-label="Rute pelabuhan">' + pil.map(function (p) { return '<label class="cek-rute"><input type="checkbox" name="rute_" value="' + esc(p.id) + '"' + (dipilih.indexOf(p.id) > -1 ? ' checked' : '') + '><span>' + esc(p.nama) + '</span></label>'; }).join('') + '</div>'
          : '<div class="peringatan info">' + ikon('info') + '<span>Belum ada pelabuhan. Tambahkan dulu di Master Pelabuhan.</span></div>') +
        '<small class="bantu">Centang pelabuhan yang dilayani kapal ini. Saat Entry Data, pilihan Pelabuhan Tolak dan Tujuan hanya menampilkan pelabuhan rute ini, dan pelabuhan tolak tidak muncul lagi di tujuan. Kosongkan bila belum diatur (semua pelabuhan tampil); bila diisi minimal 2.</small></div>';
    }
    if (jenis === 'cabang') isi += f('idRegional', 'Regional <span class="wajib">*</span>', '<select class="inp" id="m_idRegional" name="idRegional">' + opsi(ref('regional'), r.idRegional, 'Pilih regional') + '</select>') +
      f('zona', 'Zona waktu', '<select class="inp" id="m_zona" name="zona">' + ['WIB', 'WITA', 'WIT'].map(function (z) { return '<option' + ((r.zona || Sesi.boot.setelan.ZONA_BAWAAN || 'WIT') === z ? ' selected' : '') + '>' + z + '</option>'; }).join('') + '</select>', 'Untuk memastikan laporan dikirim setelah kapal benar-benar tiba.');
    if (jenis === 'pelabuhan') isi += f('lokasi', 'Lokasi', inp('lokasi', 'Pulau / provinsi'));
    isi += '</div>' + (['pelabuhan', 'cuaca', 'laut'].indexOf(jenis) > -1 ? '<small class="bantu" style="color:var(--teks-2)">Nama disimpan dengan huruf kapital agar seragam dengan data laporan.</small>' : '');
    modal({ judul: (r.id ? 'Ubah ' : 'Tambah ') + M.judul.replace('Master ', ''), isi: isi, lebar: jenis === 'kapal', tombol: [{ teks: 'Batal', kelas: 'netral' }, { teks: 'Simpan', kelas: 'primer', aksi: function (m) {
      var d = nilaiForm(m.badan); d.id = r.id;
      if (jenis === 'kapal') { d.rute = $$('input[name="rute_"]:checked', m.badan).map(function (c) { return c.value; }); delete d.rute_; }
      return T('master.simpan', { jenis: jenis, data: d }).then(function (x) { MasterUI.perbaruiRef(x.ref); toast('sukses', x.pesan); Router.muatUlang(); });
    } }] });
  },
  perbaruiRef: function (refBaru) { if (!refBaru) return; Sesi.boot.ref = refBaru; Sesi.terapkanBoot(Sesi.boot); }
};
