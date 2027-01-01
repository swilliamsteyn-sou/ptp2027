/* hal-nearmiss.js — v1.5.0: Near Miss berdiri sendiri. Jendela pengisian satu halaman + daftar di halaman Entry Data,
   terpisah penuh dari laporan Port to Port. Memakai pembangun isian (fld, inp, galat) milik Entri dengan keadaan (E) sendiri. */
var NearMiss = Object.assign(Object.create(Entri), {
  E: null,
  F: ['idKapal', 'nm_tanggal', 'nm_jam', 'nm_lokasi', 'nm_posisi', 'nm_kategori', 'nm_potensi', 'nm_uraian', 'nm_tindakan'],
  kunciSesi: function () { return 'ptp_near_' + Sesi.uid; },

  buka: function (x) {
    if ($('.lapis.entri')) return;
    var kapal = ref('kapal');
    if (!kapal.length) { modal({ judul: 'Laporan Near Miss', isi: kosong('Belum ada kapal dalam cakupan Anda', 'Minta admin menautkan akun Anda ke kapal.'), tombol: [{ teks: 'Mengerti', kelas: 'primer' }] }); return; }
    var v = {}, pulih = false;
    if (x) { v.idKapal = x.idKapal; ['tanggal', 'jam', 'lokasi', 'posisi', 'kategori', 'potensi', 'uraian', 'tindakan'].forEach(function (k) { v['nm_' + k] = x[k]; }); }
    else {
      try { v = JSON.parse(sessionStorage.getItem(this.kunciSesi()) || 'null') || {}; pulih = !!v.idKapal; } catch (e) { v = {}; }
      if (!v.idKapal || !kapal.some(function (k) { return k.id === v.idKapal; })) v.idKapal = (HST.entry && HST.entry.kapal) || kapal[0].id;
      if (!v.nm_tanggal) v.nm_tanggal = tglKini();
    }
    if (Sesi.me.peran === 'KAPAL' && Sesi.me.idKapal) v.idKapal = Sesi.me.idKapal;
    this.E = { id: x ? x.id : '', v: v, galat: {}, kotor: false, pulih: pulih, sibuk: false, segar: false };
    this.gambar();
  },
  gambar: function () {
    var E = this.E, self = this, lapis = document.createElement('div'); lapis.className = 'lapis entri near'; E.el = lapis;
    lapis.innerHTML = '<div class="wizard" role="dialog" aria-modal="true" aria-labelledby="nmJudul"><div class="w-kepala"><div class="baris-judul"><div style="min-width:0"><h3 id="nmJudul">' + (E.id ? 'Lanjutkan Draft Near Miss' : 'Laporan Near Miss') + '</h3><small>Terpisah dari laporan Port to Port</small></div>' +
      '<button class="btn-ikon" type="button" data-n="tutup" aria-label="Tutup">' + ikon('x') + '</button></div></div><div class="w-badan" tabindex="-1">' + this.isi() + '</div>' +
      '<div class="w-kaki"><button class="btn garis" type="button" data-n="draft">' + ikon('save', 'k') + '<span><span class="sembunyi-hp">Simpan </span>Draft</span></button><div class="kanan"><button class="btn primer" type="button" data-n="kirim">' + ikon('send', 'k') + '<span>Kirim Near Miss</span></button></div></div></div>';
    document.body.appendChild(lapis); document.body.classList.add('entri-buka');
    lapis.addEventListener('click', function (e) {
      var t = e.target.closest('[data-n]'); if (!t) return; if (t.tagName === 'A') e.preventDefault();
      var a = t.dataset.n;
      if (a === 'tutup') self.mintaTutup();
      else if (a === 'draft') self.simpan(false, t);
      else if (a === 'kirim') self.simpan(true, t);
      else if (a === 'kosong') { try { sessionStorage.removeItem(self.kunciSesi()); } catch (x) { } var k = E.v.idKapal; self.tutup(); self.buka(); self.E.v.idKapal = k; }
    });
    ['input', 'change'].forEach(function (ev) { lapis.addEventListener(ev, function (e) { var n = e.target.name; if (!n) return; E.v[n] = e.target.value; E.kotor = true; self.hapusGalat(n); self.simpanSesi(); if (n === 'idKapal') self.minggu(); }); });
    this._esc = function (e) { if (e.key === 'Escape' && !$('.lapis:not(.entri)')) self.mintaTutup(); };
    document.addEventListener('keydown', this._esc);
    this.minggu();
  },
  isi: function () {
    var E = this.E, kunci = Sesi.me.peran === 'KAPAL', kap = ref('kapal').filter(function (k) { return k.id === E.v.idKapal; })[0];
    var kapalIsi = kunci ? '<input class="inp" id="e_idKapal" value="KMP. ' + esc(kap ? kap.nama : '') + '" readonly>'
      : '<select class="inp" id="e_idKapal" name="idKapal">' + ref('kapal').map(function (k) { return '<option value="' + esc(k.id) + '"' + (k.id === E.v.idKapal ? ' selected' : '') + '>KMP. ' + esc(k.nama) + '</option>'; }).join('') + '</select>';
    return '<div class="w-judul-langkah"><b>Kejadian hampir celaka</b><span>Contoh: hampir tubrukan, kendaraan hampir tergelincir saat bongkar muat, tali tambat hampir putus.</span></div>' +
      (E.pulih ? '<div class="peringatan info">' + ikon('info') + '<span>Isian yang belum terkirim dipulihkan otomatis. <a href="#" data-n="kosong">Mulai dari kosong</a></span></div>' : '') +
      '<div id="nmMinggu"></div>' +
      this.kelompok('Kapal, waktu &amp; tempat', '',
        this.fld('idKapal', 'Kapal', kapalIsi, { wajib: true, lebar: true }) +
        this.fld('nm_tanggal', 'Tanggal kejadian', this.inp('nm_tanggal', 'date'), { wajib: true }) + this.fld('nm_jam', 'Jam kejadian', this.inp('nm_jam', 'time'), { wajib: true }) +
        this.fld('nm_lokasi', 'Lokasi', this.selDaftar('nm_lokasi', this.konst('nmLokasi', []), 'Pilih lokasi'), { wajib: true }) +
        this.fld('nm_posisi', 'Posisi / tempat', this.inp('nm_posisi', 'text', { ph: 'Koordinat atau Dermaga II' }), { bantu: 'Opsional.' }), 2) +
      this.kelompok('Kejadian', '',
        this.fld('nm_kategori', 'Kategori', this.selDaftar('nm_kategori', this.konst('nmKategori', []), 'Pilih kategori'), { wajib: true }) +
        this.fld('nm_potensi', 'Tingkat potensi bahaya', this.selDaftar('nm_potensi', this.konst('nmPotensi', ['Rendah', 'Sedang', 'Tinggi']), 'Pilih tingkat'), { wajib: true }) +
        this.fld('nm_uraian', 'Uraian kejadian', this.area('nm_uraian', 'Apa yang terjadi, siapa/apa yang terlibat, kondisi saat itu', 2000), { wajib: true, lebar: true }) +
        this.fld('nm_tindakan', 'Tindakan yang diambil', this.area('nm_tindakan', 'Tindakan segera dan pencegahan agar tidak terulang', 1000), { wajib: true, lebar: true }), 2);
  },
  /* status wajib mingguan kapal yang dipilih (dari daftar yang sudah dimuat halaman Entry Data) */
  minggu: function () {
    var E = this.E, self = this;
    Q('near.list', { periode: periodeNear() }).then(function (d) {
      var el = E.el && $('#nmMinggu', E.el), k = d.minggu.kapal.filter(function (x) { return x.id === E.v.idKapal; })[0]; if (self.E !== E || !el || !k) return;
      var kurang = k.jumlah < d.minggu.min;
      el.innerHTML = '<div class="peringatan ' + (kurang ? 'waspada' : 'sukses') + '">' + ikon(kurang ? 'alert' : 'checkc') + '<span>Minggu ini (' + fmt.tgl(d.minggu.mulai) + ' – ' + fmt.tgl(d.minggu.akhir) + '): KMP. ' + esc(k.nama) + ' sudah mengirim <b>' + k.jumlah + '</b> laporan Near Miss. ' +
        (kurang ? 'Wajib minimal ' + d.minggu.min + ' laporan per minggu.' : 'Target mingguan sudah terpenuhi.') + '</span></div>';
    }).catch(function () { });
  },
  simpanSesi: debounce(function () { var E = NearMiss.E; if (E && !E.id) { try { sessionStorage.setItem(NearMiss.kunciSesi(), JSON.stringify(E.v)); } catch (e) { } } }, 300),
  mintaTutup: function () {
    var E = this.E, self = this; if (!E || E.sibuk) return;
    if (!E.kotor) return this.tutup();
    if (E.id) return konfirmasi({ judul: 'Tutup tanpa menyimpan?', pesan: 'Perubahan yang belum disimpan akan hilang.', ok: 'Tutup', bahaya: true }).then(function (k) { if (k) self.tutup(); });
    try { sessionStorage.setItem(this.kunciSesi(), JSON.stringify(E.v)); } catch (e) { }
    toast('info', 'Isian Near Miss disimpan sementara di perangkat ini.'); this.tutup();
  },
  tutup: function () {
    var E = this.E; if (!E) return;
    E.el.remove(); document.body.classList.remove('entri-buka'); document.removeEventListener('keydown', this._esc); this.E = null;
    if (E.segar) Router.tampilkan({ diam: true });
  },
  cek: function () {
    var v = this.E.v, g = {}, isi = function (k) { return String(v[k] || '').trim(); };
    [['idKapal', 'Kapal'], ['nm_tanggal', 'Tanggal kejadian'], ['nm_jam', 'Jam kejadian'], ['nm_lokasi', 'Lokasi'], ['nm_kategori', 'Kategori'], ['nm_potensi', 'Tingkat potensi']].forEach(function (w) { if (!isi(w[0])) g[w[0]] = w[1] + ' wajib diisi.'; });
    if (isi('nm_uraian').length < 10) g.nm_uraian = 'Ceritakan kejadiannya (minimal 10 karakter).';
    if (isi('nm_tindakan').length < 5) g.nm_tindakan = 'Tuliskan tindakan yang diambil.';
    if (!g.nm_tanggal && v.nm_tanggal > tglKini()) g.nm_tanggal = 'Tanggal kejadian belum terjadi.';
    return g;
  },
  simpan: function (kirim, btn) {
    var E = this.E, self = this; if (E.sibuk) return;
    if (kirim) { var g = this.cek(); if (Object.keys(g).length) return this.tunjukGalat(g); }
    var d = { idKapal: E.v.idKapal }; this.F.slice(1).forEach(function (k) { d[k.slice(3)] = String(E.v[k] || '').trim(); });
    var jalan = function () {
      E.sibuk = true;
      sibuk(btn, T('near.simpan', { id: E.id || undefined, kirim: kirim, data: d }, { sesudah: [['near.list', { periode: periodeNear() }]] })).then(function (res) {
        E.sibuk = false; E.segar = true; try { sessionStorage.removeItem(self.kunciSesi()); } catch (e) { }
        toast('sukses', res.pesan); self.tutup();
      }, function (er) { E.sibuk = false; if (er.fields && Object.keys(er.fields).length) { self.tunjukGalat(er.fields); } else galat(er); });
    };
    if (!kirim) return jalan();
    konfirmasi({ judul: 'Kirim laporan Near Miss?', ok: 'Kirim', pesan: '<b>Laporan yang sudah dikirim tidak dapat diubah.</b><br><br>KMP. ' + esc(namaRef('kapal', d.idKapal)) + ' · ' + esc(d.kategori) + '<br>' + fmt.tgl(d.tanggal) + ' ' + esc(d.jam) }).then(function (k) { if (k) jalan(); });
  },

  detail: function (x) {
    var b = function (k, v) { return '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>'; }, p = function (k, v) { return '<p class="subjudul">' + k + '</p><p style="margin:0;white-space:pre-wrap;overflow-wrap:anywhere">' + esc(v) + '</p>'; };
    var tombol = [{ teks: 'Tutup', kelas: 'netral' }];
    if (x.bisaHapus) tombol.unshift({ teks: 'Hapus', kelas: 'bahaya', aksi: function () { NearMiss.hapus(x); } });
    modal({ judul: 'Near Miss · KMP. ' + x.namaKapal, tanpaFokus: true, tombol: tombol, isi: '<dl class="dl">' + b('Waktu', fmt.tgl(x.tanggal) + ' · ' + esc(x.jam)) + b('Lokasi', esc(x.lokasi) + (x.posisi ? ' · ' + esc(x.posisi) : '')) + b('Kategori', esc(x.kategori)) +
      b('Potensi bahaya', esc(x.potensi)) + b('Pelapor', esc(x.namaPelapor || '-')) + b('FleetIQ', x.statusKirim === 'TERKIRIM' ? 'Terkirim' : x.statusKirim === 'GAGAL' ? 'Gagal, dicoba ulang' : 'Menunggu dikirim') + '</dl>' + p('Uraian kejadian', x.uraian) + p('Tindakan yang diambil', x.tindakan) });
  },
  hapus: function (x) {
    var kirim = x.status === 'TERKIRIM';
    konfirmasi({ judul: kirim ? 'Hapus laporan Near Miss?' : 'Hapus draft Near Miss?', pesan: kirim ? 'Laporan dihapus permanen dan tercatat di Audit Log.' : 'Draft akan dihapus permanen.', ok: 'Hapus', bahaya: true, alasan: kirim }).then(function (k) {
      if (!k) return; T('near.hapus', { id: x.id, alasan: k.alasan }, { sesudah: [['near.list', { periode: periodeNear() }]] }).then(function (r) { toast('sukses', r.pesan); Router.tampilkan({ diam: true }); }, galat);
    });
  }
});

function periodeNear() { return (HST.entry && HST.entry.periodeNear) || periodeKini(); }

/* Kartu Near Miss di halaman Entry Data: status wajib mingguan, draft, dan daftar laporan terkirim per bulan */
function kartuNearMiss(d) {
  var m = d.minggu, belum = m.kapal.filter(function (k) { return k.jumlah < m.min; }), satu = m.kapal.length === 1, rentang = fmt.tgl(m.mulai) + ' – ' + fmt.tgl(m.akhir);
  var status = !m.kapal.length ? '' : '<div class="peringatan ' + (belum.length ? 'waspada' : 'sukses') + '">' + ikon(belum.length ? 'alert' : 'checkc') + '<span>Minggu ini (' + rentang + '): ' +
    (satu ? '<b>' + m.kapal[0].jumlah + '</b> laporan terkirim. ' + (belum.length ? 'Wajib minimal ' + m.min + ' laporan per minggu.' : 'Target mingguan sudah terpenuhi.')
      : '<b>' + (m.kapal.length - belum.length) + ' dari ' + m.kapal.length + ' kapal</b> sudah melapor.' + (belum.length ? ' Belum: ' + belum.map(function (k) { return esc(k.nama); }).join(', ') + '.' : '')) + '</span></div>';
  var item = function (x, draft) {
    return '<button type="button" class="item-terbaru" data-near="' + esc(x.id) + '"><span class="ubin">' + ikon(draft ? 'pencil' : 'shield') + '</span><span class="isi"><b>' + (satu ? '' : 'KMP. ' + esc(x.namaKapal) + ' · ') + esc(x.kategori || 'Kategori belum diisi') + '</b><small>' +
      fmt.tgl(x.tanggal) + ' ' + esc(x.jam) + (x.lokasi ? ' · ' + esc(x.lokasi) : '') + (x.potensi ? ' · potensi ' + esc(x.potensi.toLowerCase()) : '') + '</small></span><span class="status"><span class="teks-info">' + (draft ? 'Lanjutkan draft' : 'Lihat') + '</span></span></button>';
  };
  return '<section class="kartu kartu-near" id="kartuNear"><div class="kk"><h2>' + ikon('shield') + 'Laporan Near Miss</h2><div class="aksi-near"><select class="inp" id="nearPeriode" aria-label="Bulan laporan Near Miss">' + opsiPeriode(d.periode, 24) + '</select></div></div><div class="ki" style="display:grid;gap:12px">' + status +
    (d.draft.length || d.rows.length ? '<div class="daftar-terbaru">' + d.draft.map(function (x) { return item(x, true); }).join('') + d.rows.map(function (x) { return item(x, false); }).join('') + '</div>' + (d.total > d.rows.length ? '<p class="sub-sel" style="margin:0">Menampilkan ' + d.rows.length + ' dari ' + d.total + ' laporan.</p>' : '')
      : kosong('Belum ada laporan Near Miss', 'Laporan untuk bulan yang dipilih tampil di sini.')) + '</div></section>';
}
