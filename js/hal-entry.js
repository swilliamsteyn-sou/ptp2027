/* hal-entry.js — Entry Data sebagai POPUP mode sederhana seperti Google Form (6 langkah, satu kelompok pertanyaan per layar).
   Di HP tampil layar penuh (aman notch). Pelabuhan mengikuti rute kapal; pelabuhan tolak tidak muncul di tujuan.
   Ringkasan otomatis memakai rumus yang sama dengan server (js/rumus.js). Halaman #/entry = daftar draft + tombol buka popup. */
var Entri = {
  E: null,
  ZONA: { WIB: 7, WITA: 8, WIT: 9 },
  FIELDS: ['idKapal', 'tglBerangkat', 'pelBerangkat', 'pelTiba', 'tglTiba', 'jamTiba', 'sbe', 'unberth', 'berth', 'fwe', 'course', 'speed', 'wind', 'laut', 'cuaca', 'pnp', 'kend',
    'robFO', 'foRec', 'foTrans', 'robFW', 'fwRec', 'fwTrans', 'robLO', 'loRec', 'loTrans', 'remarks'],
  LANGKAH: [
    { judul: 'Rute Perjalanan', sub: 'Pilih kapal, pelabuhan tolak, pelabuhan tujuan, dan tanggal berangkat.', ik: 'route', f: ['idKapal', 'pelBerangkat', 'pelTiba', 'tglBerangkat'] },
    { judul: 'Waktu Operasional', sub: 'Jam aktual dari buku harian kapal.', ik: 'clock', f: ['sbe', 'unberth', 'tglTiba', 'jamTiba', 'berth', 'fwe'] },
    { judul: 'Navigasi & Cuaca', sub: 'Kondisi pelayaran.', ik: 'navigation', f: ['course', 'speed', 'windArah', 'windKec', 'laut', 'cuaca'] },
    { judul: 'Muatan', sub: 'Jumlah penumpang dan kendaraan per golongan yang diangkut.', ik: 'people', f: ['pnp', 'kend', 'gI', 'gII', 'gIII', 'gIVA', 'gIVB', 'gVA', 'gVB', 'gVIA', 'gVIB', 'gVII', 'gVIII', 'gIX'] },
    { judul: 'BBM, Air Tawar & Pelumas', sub: 'Isi ROB (sisa di kapal) setelah kapal tiba.', ik: 'fuel', f: ['robFO', 'foRec', 'foTrans', 'robFW', 'fwRec', 'fwTrans', 'robLO', 'loRec', 'loTrans'] },
    { judul: 'Keselamatan (Near Miss)', sub: 'Laporkan kejadian hampir celaka. Setiap kapal wajib minimal 1 laporan Near Miss per minggu.', ik: 'shield', f: ['nm_ada', 'nm_tanggal', 'nm_jam', 'nm_lokasi', 'nm_posisi', 'nm_kategori', 'nm_potensi', 'nm_uraian', 'nm_tindakan'] },
    { judul: 'Tinjau & Kirim', sub: 'Periksa hasil hitung otomatis sebelum mengirim.', ik: 'checkc', f: ['remarks'] }
  ],
  WAJIB: [['idKapal', 'Kapal'], ['tglBerangkat', 'Tanggal berangkat'], ['pelBerangkat', 'Pelabuhan tolak'], ['pelTiba', 'Pelabuhan tujuan'], ['sbe', 'SBE'], ['unberth', 'Unberth'], ['tglTiba', 'Tanggal tiba'], ['jamTiba', 'Jam tiba (ARR TIME)'], ['berth', 'Berth'],
    ['course', 'Course'], ['speed', 'Speed'], ['windArah', 'Arah angin'], ['windKec', 'Kecepatan angin'], ['laut', 'Sea (kondisi laut)'], ['cuaca', 'Weather (cuaca)'], ['pnp', 'Jumlah penumpang'], ['robFO', 'ROB FO'], ['robFW', 'ROB FW']],
  ANGKA: ['speed', 'pnp', 'kend', 'robFO', 'foRec', 'foTrans', 'robFW', 'fwRec', 'fwTrans', 'robLO', 'loRec', 'loTrans', 'gI', 'gII', 'gIII', 'gIVA', 'gIVB', 'gVA', 'gVB', 'gVIA', 'gVIB', 'gVII', 'gVIII', 'gIX'],
  /* v1.4.0: kolom yang baru diwajibkan. Pada koreksi laporan lama, kolom yang memang kosong sejak awal tidak dipaksa diisi. */
  WAJIB_BARU: ['sbe', 'course', 'windArah', 'windKec', 'laut', 'cuaca'],
  ARAH_ANGIN: [['N', 'N — Utara'], ['NE', 'NE — Timur Laut'], ['E', 'E — Timur'], ['SE', 'SE — Tenggara'], ['S', 'S — Selatan'], ['SW', 'SW — Barat Daya'], ['W', 'W — Barat'], ['NW', 'NW — Barat Laut']],
  /* Wind disimpan gabungan (W-10) tetapi diisi terpisah: arah + kecepatan */
  pisahWind: function (s) { var m = /^\s*(NE|NW|SE|SW|N|E|S|W)?\s*-?\s*(\d{1,3}(?:[.,]\d)?)?\s*$/i.exec(String(s === null || s === undefined ? '' : s)); return m ? { arah: (m[1] || '').toUpperCase(), kec: (m[2] || '').replace(',', '.') } : null; },
  gabungWind: function (v) { var a = String(v.windArah || '').trim(), k = String(v.windKec || '').trim().replace(',', '.'); return a && k ? a + '-' + k : a || k || String(v.windAsli || ''); },
  /* Speed wajib berformat 0.0. '' = benar; selain itu pesan beserta saran penulisan */
  pesanSpeed: function (s) {
    s = String(s === null || s === undefined ? '' : s).trim(); if (!s || /^\d{1,2}\.\d$/.test(s)) return '';
    var n = Number(s.replace(',', '.'));
    return 'Format Speed harus 0.0 (satu angka di belakang titik). ' + (isFinite(n) && n >= 0 && n < 99.95 ? 'Ubah "' + s + '" menjadi ' + (Math.round(n * 10 + 1e-6) / 10).toFixed(1) + '.' : 'Contoh: 6.5 atau 10.0.');
  },
  GOL_KUNCI: ['gI', 'gII', 'gIII', 'gIVA', 'gIVB', 'gVA', 'gVB', 'gVIA', 'gVIB', 'gVII', 'gVIII', 'gIX'],
  NM_F: ['nm_ada', 'nm_tanggal', 'nm_jam', 'nm_lokasi', 'nm_posisi', 'nm_kategori', 'nm_potensi', 'nm_uraian', 'nm_tindakan'],
  /* v1.3.0: golongan kendaraan & pilihan Near Miss dikirim server lewat auth.boot (konst); cadangan bila belum ada */
  gol: function () { var k = Sesi.boot.konst; return (k && k.golongan) || this.GOL_KUNCI.map(function (x) { return { k: x, kode: x.slice(1), ket: '' }; }); },
  konst: function (n, cad) { var k = Sesi.boot.konst; return (k && k[n]) || cad; },

  /* ---------- helper ---------- */
  langkahDari: function (nama) { for (var i = 0; i < this.LANGKAH.length; i++) if (this.LANGKAH[i].f.indexOf(nama) > -1) return i; return 0; },
  kapalDipilih: function () { var id = this.E && this.E.v.idKapal; return ref('kapal').filter(function (k) { return k.id === id; })[0] || null; },
  data: function () {
    var o = {}, v = this.E.v; this.FIELDS.concat(this.GOL_KUNCI, this.NM_F).forEach(function (k) { var x = v[k]; o[k] = x === undefined || x === null ? '' : String(x).trim(); });
    if (this.GOL_KUNCI.some(function (k) { return o[k] !== ''; })) o.kend = String(this.totalKend(o));
    o.windArah = String(v.windArah || '').trim(); o.windKec = String(v.windKec || '').trim(); o.wind = this.gabungWind(v);
    return o;
  },
  totalKend: function (o) { return this.GOL_KUNCI.reduce(function (s, k) { return s + (parseInt(o[k], 10) || 0); }, 0); },
  nmData: function (d) {
    if (d.nm_ada !== 'YA') return { ada: false };
    return { ada: true, tanggal: d.nm_tanggal, jam: d.nm_jam, lokasi: d.nm_lokasi, posisi: d.nm_posisi, kategori: d.nm_kategori, potensi: d.nm_potensi, uraian: d.nm_uraian, tindakan: d.nm_tindakan };
  },
  tambahHari: function (tgl, n) { var d = new Date(tgl + 'T00:00:00Z'); if (isNaN(d)) return tgl; d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); },
  /* Kartu estimasi pengisian FO berikutnya: ROB (yang diketik, atau laporan sebelumnya) − batas minimum, dibagi rata-rata pemakaian 7 hari terakhir. Pengingat saja, tidak disimpan. */
  estimasiFO: function () {
    var E = this.E, e = E.prev.estimasiFO; if (!e) return '';
    var kotak = function (kelas, isi) { return '<div class="peringatan ' + kelas + '">' + ikon('fuel') + '<div><b>Estimasi pengisian FO berikutnya</b><br>' + isi + '</div></div>'; };
    var t = String(E.v.robFO || '').trim().replace(',', '.'), pv = E.prev.prev, rob = t !== '' && this.angkaOk(t) ? Number(t) : (pv && pv.robFO !== '' && pv.robFO !== undefined ? Number(pv.robFO) : null);
    if (rob === null || isNaN(rob)) return kotak('info', 'Isi ROB FO untuk melihat perkiraan.');
    if (!e.trip || !(e.perHari > 0)) return kotak('info', 'Belum ada laporan dengan pemakaian FO wajar dalam 7 hari terakhir, jadi rata-rata pemakaian belum bisa dihitung.');
    var min = e.minROB === '' || e.minROB === null || e.minROB === undefined ? null : Number(e.minROB), sisa = rob - (min || 0);
    var dasar = 'Rata-rata ' + fmt.angka(e.perHari, 0) + ' L/hari (' + e.trip + ' trip dalam 7 hari terakhir, ±' + fmt.angka(e.perTrip, 0) + ' L/trip). ' +
      (min === null ? 'Batas minimum ROB belum diatur di Master Kapal, jadi dihitung sampai ROB habis.' : 'Batas minimum ROB ' + fmt.angka(min) + ' L (Master Kapal).');
    if (sisa <= 0) return kotak('bahaya', 'ROB ' + fmt.angka(rob) + ' L sudah mencapai batas minimum. Segera rencanakan pengisian FO.<br><small>' + dasar + '</small>');
    var hari = sisa / e.perHari, trip = Math.floor(sisa / e.perTrip), tgl = this.tambahHari(E.v.tglTiba || E.v.tglBerangkat || tglKini(), Math.floor(hari));
    return kotak(hari <= 2 ? 'bahaya' : hari <= 5 ? 'waspada' : 'info', 'Perkiraan harus isi sekitar <b>' + fmt.tgl(tgl) + '</b> (±' + fmt.angka(hari, 1) + ' hari, ±' + trip + ' trip lagi). Sisa di atas batas: <b>' + fmt.angka(sisa) + ' L</b>.' +
      '<br><small>' + dasar + ' Ini pengingat, bukan bagian data laporan.</small>');
  },
  angkaOk: function (s) { return /^\d+([.,]\d+)?$/.test(String(s).trim()); },
  /* Pelabuhan sesuai rute kapal (diatur di Master Kapal); bila rute belum diatur, semua pelabuhan ditampilkan */
  opsiPelabuhan: function (kap) {
    var semua = ref('pelabuhan'), rute = kap && kap.rute && kap.rute.length >= 2 ? kap.rute : null;
    if (!rute) return { daftar: semua, dariRute: false };
    var d = semua.filter(function (p) { return rute.indexOf(String(p.nama).toUpperCase()) > -1; });
    return d.length >= 2 ? { daftar: d, dariRute: true } : { daftar: semua, dariRute: false };
  },
  tujuanOpsi: function () {      // daftar tujuan = rute dikurangi pelabuhan tolak yang dipilih
    var E = this.E, o = this.opsiPelabuhan(this.kapalDipilih()), tolak = String(E.v.pelBerangkat || '').toUpperCase();
    return o.daftar.filter(function (p) { return String(p.nama).toUpperCase() !== tolak; });
  },
  masaDepan: function (d, kap) {
    var arr = Rumus.titik(d.tglTiba, d.jamTiba || d.berth), brt = Rumus.titik(d.tglTiba, d.berth), akhir = Math.max(arr === null ? 0 : arr, brt === null ? 0 : brt);
    if (!akhir) return null;
    var zona = (kap && kap.zona) || 'WIT', kini = Date.now() / 3600000 + (this.ZONA[zona] || 9), tol = Number(Sesi.boot.setelan.TOLERANSI_JAM_MASA_DEPAN) || 15;
    if (akhir > kini + tol / 60) return { field: brt !== null && brt >= (arr === null ? 0 : arr) ? 'berth' : 'jamTiba', pesan: 'Jam tiba belum terjadi (' + zona + '). Laporan hanya dikirim setelah kapal tiba — data aktual, bukan estimasi.' };
    return null;
  },
  hitung: function () {
    var E = this.E, d = this.data(), kap = this.kapalDipilih() || {}, p = E.prev || {}, std = p.standarFOJam || kap.standarFOJam;
    return { h: Rumus.hitung(d, p.prev || null, std, p.toleransi, Sesi.boot.setelan.ANOMALI_BATAS_PERSEN), std: std, d: d, kap: kap };
  },

  /* ---------- buka / tutup ---------- */
  buka: function (o) {
    o = o || {};
    if ($('.lapis.entri')) return;
    if (!ref('kapal').length) { modal({ judul: 'Entry Data', isi: kosong('Belum ada kapal dalam cakupan Anda', 'Minta admin menambahkan kapal di Master Kapal atau menautkan akun Anda ke kapal.'), tombol: [{ teks: 'Mengerti', kelas: 'primer' }] }); return; }
    var self = this;
    if (o.id) Q('laporan.get', { id: o.id }, { paksa: true }).then(function (det) { self.mulai(o, det); }, galat);
    else this.mulai(o, null);
  },
  mulai: function (o, det) {
    var kapalRef = ref('kapal'), r = det ? det.laporan : null, mode = !r ? 'baru' : r.status === 'DRAFT' ? 'draft' : 'koreksi';
    if (r && mode === 'draft' && !det.izin.edit) return toast('galat', 'Draft ini milik pengguna lain.');
    if (r && mode === 'koreksi' && !det.izin.koreksi) return toast('galat', 'Laporan yang sudah dikirim tidak dapat diubah. Hubungi Super Admin bila perlu koreksi.');
    var simpanan = null; HST.entry = HST.entry || {};
    if (mode === 'baru' && !o.lanjut) { try { simpanan = JSON.parse(sessionStorage.getItem('ptp_entri_' + Sesi.uid) || 'null'); } catch (e) { } }
    var v = {}, awal = r || o.lanjut || simpanan || { idKapal: HST.entry.kapal || Sesi.me.idKapal || kapalRef[0].id, tglBerangkat: tglKini(), tglTiba: tglKini() };
    Object.keys(awal).forEach(function (k) { v[k] = awal[k]; });
    var nmL = det && det.nearMiss; if (nmL) { v.nm_ada = 'YA'; ['tanggal', 'jam', 'lokasi', 'posisi', 'kategori', 'potensi', 'uraian', 'tindakan'].forEach(function (k) { v['nm_' + k] = nmL[k]; }); }
    else if (!v.nm_ada) v.nm_ada = 'TIDAK';
    var pw = this.pisahWind(v.wind); v.windArah = pw ? pw.arah : ''; v.windKec = pw ? pw.kec : ''; v.windAsli = pw ? '' : String(v.wind);
    if (r && v.speed !== '' && v.speed !== undefined && isFinite(v.speed)) v.speed = fmt.speed(v.speed);
    if (mode === 'baru' && !kapalRef.some(function (k) { return k.id === v.idKapal; })) v.idKapal = kapalRef[0].id;
    if (Sesi.me.peran === 'KAPAL' && Sesi.me.idKapal && mode === 'baru') v.idKapal = Sesi.me.idKapal;
    this.E = { mode: mode, id: r ? r.id : '', r: r, v: v, langkah: 0, maks: (mode !== 'baru' || simpanan) ? this.LANGKAH.length - 1 : 0, prev: { prev: null, standarFOJam: '', toleransi: Sesi.boot.setelan.TOLERANSI_FO_PERSEN },
      galat: {}, banner: '', kotor: false, pulih: !!simpanan, tibaDiubah: !!(r || simpanan || o.lanjut), sibuk: false, selesai: false, segar: false };
    this.E.asal = Object.assign({}, v);
    this.rangka(); this.ke(0, true); this.muatPrev();
  },
  rangka: function () {
    var E = this.E, self = this, judul = E.mode === 'koreksi' ? 'Koreksi Laporan' : E.mode === 'draft' ? 'Lanjutkan Draft' : 'Laporan Baru';
    var lapis = document.createElement('div'); lapis.className = 'lapis entri';
    lapis.innerHTML = '<div class="wizard" role="dialog" aria-modal="true" aria-labelledby="wJudul"><div class="w-kepala"><div class="baris-judul"><div style="min-width:0"><h3 id="wJudul">' + judul + '</h3><small id="wSub"></small></div>' +
      '<button class="btn-ikon" type="button" data-w="tutup" aria-label="Tutup">' + ikon('x') + '</button></div><div class="w-langkah" id="wLangkah" role="group" aria-label="Langkah"></div></div>' +
      '<div class="w-badan" id="wBadan" tabindex="-1"></div>' +
      '<div class="w-kaki" id="wKaki"><button class="btn netral" type="button" data-w="mundur" id="wMundur">' + ikon('chevL', 'k') + '<span>Kembali</span></button><div class="kanan">' +
      (E.mode === 'koreksi' ? '' : '<button class="btn garis" type="button" data-w="draft" id="wDraft" aria-label="Simpan draft">' + ikon('save', 'k') + '<span><span class="sembunyi-hp">Simpan </span>Draft</span></button>') +
      '<button class="btn primer" type="button" data-w="maju" id="wMaju"></button></div></div></div>';
    document.body.appendChild(lapis); document.body.classList.add('entri-buka'); E.el = lapis;
    lapis.addEventListener('click', function (e) {
      if (E.selesai) return;
      var t = e.target.closest('[data-w],[data-ke],[data-step]'); if (!t) return;
      if (t.tagName === 'A') e.preventDefault();
      if (t.dataset.w === 'tutup') self.mintaTutup();
      else if (t.dataset.w === 'mundur') self.mundur();
      else if (t.dataset.w === 'maju') self.maju();
      else if (t.dataset.w === 'draft') self.simpan(false, t);
      else if (t.dataset.w === 'kosong') { E.v = { idKapal: E.v.idKapal, tglBerangkat: tglKini(), tglTiba: tglKini() }; E.pulih = false; E.tibaDiubah = false; try { sessionStorage.removeItem('ptp_entri_' + Sesi.uid); } catch (x) { } self.ke(0, true); self.muatPrev(); }
      else if (t.dataset.ke !== undefined) { var i = Number(t.dataset.ke); if (i <= E.maks && i !== E.langkah) self.ke(i); }
      else if (t.dataset.step !== undefined) {
        var inp = $('[name="' + t.dataset.nama + '"]', E.el), n = Math.max(0, (parseInt(inp.value, 10) || 0) + Number(t.dataset.step)); inp.value = n; E.v[t.dataset.nama] = String(n); E.kotor = true; self.hapusGalat(t.dataset.nama); self.autosimpan(); self.langsung();
      }
    });
    lapis.addEventListener('input', function (e) { if (e.target.tagName !== 'SELECT') self.ubah(e.target); });
    lapis.addEventListener('change', function (e) {
      self.ubah(e.target);
      if (e.target.name === 'speed' && !self.speedTetap()) { var ps = self.pesanSpeed(e.target.value); if (ps) self.setGalat('speed', ps); }
    });
    lapis.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'BUTTON' || e.isComposing) return;
      e.preventDefault();
      var f = $$('#wBadan input:not([type=hidden]):not([readonly]):not([disabled]), #wBadan select, #wBadan textarea'), i = f.indexOf(e.target);
      if (i > -1 && i < f.length - 1) f[i + 1].focus(); else self.maju();
    });
    this._esc = function (e) { if (e.key === 'Escape' && !$('.lapis:not(.entri)')) self.mintaTutup(); };
    document.addEventListener('keydown', this._esc);
  },
  mintaTutup: function () {
    var E = this.E, self = this; if (!E) return;
    if (E.selesai || !E.kotor) return this.tutup();
    if (E.mode !== 'baru') return konfirmasi({ judul: 'Tutup tanpa menyimpan?', pesan: 'Perubahan yang belum disimpan akan hilang.', ok: 'Tutup', bahaya: true }).then(function (k) { if (k) self.tutup(); });
    toast('info', 'Isian disimpan sementara di perangkat ini. Buka Laporan Baru untuk melanjutkan.'); this.tutup();
  },
  tutup: function () {
    var E = this.E; if (!E) return;
    if (E.el) E.el.remove(); document.body.classList.remove('entri-buka'); document.removeEventListener('keydown', this._esc); this.E = null;
    if (E.segar) Router.tampilkan({ diam: true });
  },

  /* ---------- perubahan isian ---------- */
  speedTetap: function () { var E = this.E; return E.mode === 'koreksi' && String(E.v.speed) === String(E.asal.speed); },
  ubah: function (t) {
    var E = this.E, n = t && t.name; if (!E || !n || E.selesai) return;
    /* papan angka iPhone berbahasa Indonesia hanya punya koma: ubah ke titik dan beri tahu */
    if (n === 'speed' && t.value.indexOf(',') > -1) { t.value = t.value.replace(/,/g, '.'); toast('info', 'Koma pada Speed diubah menjadi titik (format 0.0, mis. 6.5).'); }
    E.v[n] = t.value; E.kotor = true; this.hapusGalat(n);
    if (n === 'idKapal') { HST.entry = HST.entry || {}; HST.entry.kapal = t.value; this.gantiKapal(); }
    else if (n === 'pelBerangkat') this.isiTujuan();
    else if (n === 'tglBerangkat') { if (!E.tibaDiubah) E.v.tglTiba = t.value; this.muatPrev(); }
    else if (n === 'tglTiba') E.tibaDiubah = true;
    else if (n === 'unberth') this.muatPrev();
    else if (n === 'nm_ada') { if (t.value === 'YA' && !E.v.nm_tanggal) E.v.nm_tanggal = E.v.tglTiba || E.v.tglBerangkat; this.autosimpan(); return this.tampil(t.value === 'YA' ? 'nm_tanggal' : null); }
    this.autosimpan(); this.langsung();
  },
  autosimpan: debounce(function () { var E = Entri.E; if (E && E.mode === 'baru' && !E.selesai) { try { sessionStorage.setItem('ptp_entri_' + Sesi.uid, JSON.stringify(Entri.data())); } catch (e) { } } }, 300),
  gantiKapal: function () {
    var E = this.E, nama = this.opsiPelabuhan(this.kapalDipilih()).daftar.map(function (p) { return String(p.nama).toUpperCase(); });
    ['pelBerangkat', 'pelTiba'].forEach(function (k) { if (E.v[k] && nama.indexOf(String(E.v[k]).toUpperCase()) < 0) E.v[k] = ''; });
    E.prev = { prev: null, standarFOJam: '', toleransi: Sesi.boot.setelan.TOLERANSI_FO_PERSEN };
    this.muatPrev(); if (E.langkah === 0) this.tampil();
  },
  isiTujuan: function () {     // tujuan = rute tanpa pelabuhan tolak; otomatis terisi bila hanya satu pilihan
    var E = this.E, pil = this.tujuanOpsi(), nama = pil.map(function (p) { return String(p.nama).toUpperCase(); });
    if (E.v.pelTiba && nama.indexOf(String(E.v.pelTiba).toUpperCase()) < 0) E.v.pelTiba = '';
    if (!E.v.pelTiba && pil.length === 1 && E.v.pelBerangkat) E.v.pelTiba = pil[0].nama;
    var s = $('[name=pelTiba]', E.el); if (s) { s.innerHTML = this.optPel(pil, E.v.pelTiba, 'Pilih pelabuhan tujuan'); var b = $('[data-q=pelTiba] .bantu', E.el); if (b) b.innerHTML = this.bantuTujuan(); }
  },
  optPel: function (daftar, pilih, kosongTeks) { return '<option value="">' + esc(kosongTeks) + '</option>' + daftar.map(function (p) { return '<option value="' + esc(p.nama) + '"' + (String(p.nama).toUpperCase() === String(pilih || '').toUpperCase() ? ' selected' : '') + '>' + esc(p.nama) + '</option>'; }).join(''); },
  bantuTujuan: function () { var E = this.E, o = this.opsiPelabuhan(this.kapalDipilih()); return E.v.pelBerangkat ? 'Pelabuhan tolak (' + esc(E.v.pelBerangkat) + ') tidak ditampilkan di sini.' + (o.dariRute ? ' Daftar mengikuti rute kapal.' : '') : 'Pilih pelabuhan tolak lebih dulu.'; },
  muatPrev: debounce(function () {
    var E = Entri.E; if (!E || !E.v.idKapal || !E.v.tglBerangkat) return;
    Q('laporan.prev', { idKapal: E.v.idKapal, tglBerangkat: E.v.tglBerangkat, unberth: E.v.unberth || '', kecuali: E.id }).then(function (p) {
      if (Entri.E !== E) return; E.prev = p;
      if (E.mode === 'baru' && p.prev && p.prev.pelTiba && !E.v.pelBerangkat) {
        var nama = Entri.opsiPelabuhan(Entri.kapalDipilih()).daftar.map(function (x) { return String(x.nama).toUpperCase(); });
        if (nama.indexOf(String(p.prev.pelTiba).toUpperCase()) > -1) { E.v.pelBerangkat = p.prev.pelTiba; Entri.isiTujuan(); if (E.langkah === 0) Entri.tampil(); }
      }
      Entri.langsung();
    }).catch(function () { });
  }, 250),

  /* ---------- galat per kolom ---------- */
  setGalat: function (nama, pesan) {
    var E = this.E; E.galat[nama] = pesan;
    var q = $('[data-q="' + nama + '"]', E.el); if (!q) return;
    q.classList.add('salah'); var i = $('[name="' + nama + '"]', q); if (i) { i.classList.add('salah'); i.setAttribute('aria-invalid', 'true'); }
    var g = $('small.galat', q); if (g) { g.textContent = pesan; g.hidden = false; }
  },
  hapusGalat: function (nama) {
    var E = this.E; if (!E.galat[nama]) return; delete E.galat[nama];
    var q = $('[data-q="' + nama + '"]', E.el); if (!q) return;
    q.classList.remove('salah'); var i = $('[name="' + nama + '"]', q); if (i) { i.classList.remove('salah'); i.removeAttribute('aria-invalid'); }
    var g = $('small.galat', q); if (g) g.hidden = true;
  },
  /* galat = {kolom: pesan}; lompat ke langkah paling awal yang berisi kolom bermasalah */
  terapkanGalat: function (g, banner) {
    var E = this.E, self = this, awal = 99, pertama = null;
    if (g.wind) { g = Object.assign({}, g, { windArah: g.wind }); delete g.wind; }
    Object.keys(g).forEach(function (k) { E.galat[k] = g[k]; var l = self.langkahDari(k); if (l < awal) { awal = l; pertama = k; } });
    E.banner = banner || ''; E.maks = Math.max(E.maks, awal);
    this.ke(awal, true, pertama);
  },

  /* ---------- pertanyaan (builder) ---------- */
  q: function (nama, label, isi, o) { o = o || {}; return '<div class="q" data-q="' + nama + '"><label for="e_' + nama + '">' + label + (o.wajib ? ' <span class="wajib" aria-hidden="true">*</span>' : '') + '</label>' + isi + (o.bantu ? '<small class="bantu">' + o.bantu + '</small>' : '') + '<small class="galat" role="alert" hidden></small></div>'; },
  fld: function (nama, label, isi, o) { o = o || {}; return '<div class="fld" data-q="' + nama + '"' + (o.lebar ? ' style="grid-column:1/-1"' : '') + '><label for="e_' + nama + '">' + label + (o.wajib ? ' <span class="wajib" aria-hidden="true">*</span>' : '') + '</label>' + isi + (o.bantu ? '<small class="bantu">' + o.bantu + '</small>' : '') + '<small class="galat" role="alert" hidden></small></div>'; },
  /* kelompok pertanyaan: satu kartu berisi beberapa isian (kolom 1/2/3) agar tampil rapi dan tidak berlapis-lapis */
  kelompok: function (judul, sub, isi, kolom) { return '<div class="q-grup"><header><span>' + judul + '</span>' + (sub ? '<small>' + sub + '</small>' : '') + '</header><div class="isi k' + (kolom || 1) + '">' + isi + '</div></div>'; },
  nilai: function (nama) { var x = this.E.v[nama]; return x === undefined || x === null ? '' : x; },
  inp: function (nama, tipe, o) {
    o = o || {};
    return '<input class="inp" id="e_' + nama + '" name="' + nama + '" type="' + (tipe === 'angka' ? 'text' : tipe) + '"' + (tipe === 'angka' ? ' inputmode="decimal" autocomplete="off"' : ' autocomplete="off"') + (tipe === 'time' ? ' step="60"' : '') + ' value="' + esc(this.nilai(nama)) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '>';
  },
  stepper: function (nama) { return '<div class="stepper"><button type="button" data-step="-1" data-nama="' + nama + '" aria-label="Kurangi">−</button><input class="inp" id="e_' + nama + '" name="' + nama + '" inputmode="numeric" autocomplete="off" value="' + esc(this.nilai(nama)) + '" placeholder="0"><button type="button" data-step="1" data-nama="' + nama + '" aria-label="Tambah">+</button></div>'; },
  selDaftar: function (nama, daftar, kosongTeks) { var v = String(this.nilai(nama)); return '<select class="inp" id="e_' + nama + '" name="' + nama + '">' + (kosongTeks ? '<option value="">' + esc(kosongTeks) + '</option>' : '') + daftar.map(function (x) { var val = typeof x === 'string' ? x : x[0], lbl = typeof x === 'string' ? x : x[1]; return '<option value="' + esc(val) + '"' + (val === v ? ' selected' : '') + '>' + esc(lbl) + '</option>'; }).join('') + '</select>'; },
  area: function (nama, ph, maks) { return '<textarea class="inp" id="e_' + nama + '" name="' + nama + '" maxlength="' + maks + '" placeholder="' + esc(ph) + '">' + esc(this.nilai(nama)) + '</textarea>'; },
  selMaster: function (nama, jenis, kosongTeks) { var v = String(this.nilai(nama)); return '<select class="inp" id="e_' + nama + '" name="' + nama + '"><option value="">' + esc(kosongTeks) + '</option>' + ref(jenis).map(function (x) { return '<option value="' + esc(x.nama) + '"' + (x.nama === v ? ' selected' : '') + '>' + esc(x.nama) + '</option>'; }).join('') + '</select>'; },

  /* ---------- isi tiap langkah ---------- */
  hal: [
    function () {                                                       // 0 · Rute
      var E = this.E, kap = this.kapalDipilih(), o = this.opsiPelabuhan(kap), terkunci = Sesi.me.peran === 'KAPAL' || E.mode !== 'baru';
      var kapalIsi = terkunci ? '<input class="inp" id="e_idKapal" value="KMP. ' + esc(kap ? kap.nama : namaRef('kapal', E.v.idKapal)) + '" readonly><input type="hidden" name="idKapal" value="' + esc(E.v.idKapal) + '">'
        : '<select class="inp" id="e_idKapal" name="idKapal">' + ref('kapal').map(function (k) { return '<option value="' + esc(k.id) + '"' + (k.id === E.v.idKapal ? ' selected' : '') + '>KMP. ' + esc(k.nama) + '</option>'; }).join('') + '</select>';
      var bantuKapal = kap && kap.rute && kap.rute.length >= 2 ? 'Rute KMP. ' + esc(kap.nama) + ': <b>' + kap.rute.map(esc).join(' · ') + '</b> (diatur di Master Kapal).' : 'Rute kapal belum diatur di Master Kapal, jadi semua pelabuhan ditampilkan.';
      return (E.pulih ? '<div class="peringatan info">' + ikon('info') + '<span>Isian yang belum terkirim dipulihkan otomatis. <a href="#" data-w="kosong">Mulai dari kosong</a></span></div>' : '') +
        (E.mode === 'koreksi' ? '<div class="peringatan waspada">' + ikon('alert') + '<span>Anda mengoreksi laporan yang sudah dikirim. Perubahan dan alasannya tercatat di Audit Log, dan perhitungan BBM laporan berikutnya ikut diperbarui.</span></div>' : '') +
        this.kelompok('Rute &amp; Tanggal', 'sesuai kondisi aktual',
          this.fld('idKapal', 'Kapal', kapalIsi, { wajib: true, bantu: bantuKapal }) +
          this.fld('pelBerangkat', 'Pelabuhan tolak (asal)', '<select class="inp" id="e_pelBerangkat" name="pelBerangkat">' + this.optPel(o.daftar, E.v.pelBerangkat, 'Pilih pelabuhan tolak') + '</select>', { wajib: true, bantu: E.prev.prev && E.prev.prev.pelTiba ? 'Laporan sebelumnya tiba di ' + esc(E.prev.prev.pelTiba) + '.' : '' }) +
          this.fld('pelTiba', 'Pelabuhan tujuan', '<select class="inp" id="e_pelTiba" name="pelTiba">' + this.optPel(this.tujuanOpsi(), E.v.pelTiba, 'Pilih pelabuhan tujuan') + '</select>', { wajib: true, bantu: this.bantuTujuan() }) +
          this.fld('tglBerangkat', 'Tanggal berangkat (DEPT DATE)', this.inp('tglBerangkat', 'date'), { wajib: true }), 1);
    },
    function () {                                                       // 1 · Waktu
      var E = this.E;
      return '<div class="peringatan info">' + ikon('info') + '<span>Isi dengan <b>jam aktual</b> setelah kapal tiba — bukan estimasi.</span></div><div id="galatDuplikat"></div>' +
        this.kelompok('Keberangkatan', esc(E.v.pelBerangkat || 'Pelabuhan tolak'),
          this.fld('sbe', 'SBE', this.inp('sbe', 'time'), { wajib: true, bantu: 'Stand by engine.' }) +
          this.fld('unberth', 'Unberth', this.inp('unberth', 'time'), { wajib: true, bantu: 'Jam lepas sandar.' }), 2) +
        this.kelompok('Kedatangan', esc(E.v.pelTiba || 'Pelabuhan tujuan'),
          this.fld('tglTiba', 'Tanggal tiba', this.inp('tglTiba', 'date'), { wajib: true, bantu: 'ARR DATE' }) +
          this.fld('jamTiba', 'Jam tiba', this.inp('jamTiba', 'time'), { wajib: true, bantu: 'ARR TIME' }) +
          this.fld('berth', 'Berth', this.inp('berth', 'time'), { wajib: true, bantu: 'Jam sandar.' }) +
          this.fld('fwe', 'FWE', this.inp('fwe', 'time'), { bantu: 'Kosongkan bila mesin tidak dimatikan / tetap standby.' }), 2) +
        '<div class="peringatan info" id="hintWaktu" style="display:none"></div>';
    },
    function () {                                                       // 2 · Navigasi
      return this.kelompok('Haluan &amp; Kecepatan Kapal', '', this.fld('course', 'Course (°)', this.inp('course', 'text', { ph: '178' }), { wajib: true }) + this.fld('speed', 'Speed (knot)', this.inp('speed', 'angka', { ph: '0.0' }), { wajib: true, bantu: 'Format 0.0, mis. 6.5 atau 10.0.' }), 2) +
        this.kelompok('Angin (Wind)', 'digabung di laporan, mis. W - 10',
          this.fld('windArah', 'Arah angin', this.selDaftar('windArah', this.ARAH_ANGIN, 'Pilih arah'), { wajib: true }) +
          this.fld('windKec', 'Kecepatan angin (knot)', this.inp('windKec', 'angka', { ph: '10' }), { wajib: true }), 2) +
        this.kelompok('Laut &amp; Cuaca', '',
          this.fld('laut', 'Sea (kondisi laut)', this.selMaster('laut', 'laut', 'Pilih kondisi laut'), { wajib: true }) + this.fld('cuaca', 'Weather (cuaca)', this.selMaster('cuaca', 'cuaca', 'Pilih cuaca'), { wajib: true }), 2);
    },
    function () {                                                       // 3 · Muatan
      var self = this, E = this.E, gs = this.gol(), d = this.data(), adaGol = this.GOL_KUNCI.some(function (k) { return d[k] !== ''; });
      var lama = E.mode !== 'baru' && !adaGol && String(this.nilai('kend')) !== '';
      return this.kelompok('Penumpang', 'isi 0 bila tidak ada', this.fld('pnp', 'Jumlah penumpang', this.stepper('pnp'), { wajib: true }), 1) +
        (lama ? '<div class="peringatan info">' + ikon('info') + '<span>Laporan ini dibuat sebelum ada rincian golongan (total tercatat: <b>' + fmt.angka(this.nilai('kend')) + ' kendaraan</b>). Bila rincian diisi, total diganti jumlah rincian.</span></div>' : '') +
        '<div class="q-grup"><header><span>Kendaraan per golongan</span><small id="totKend">Total: ' + fmt.angka(adaGol ? this.totalKend(d) : lama ? this.nilai('kend') : 0) + ' kendaraan</small></header><div class="isi k2 gol-grid">' +
        gs.map(function (x) { return self.fld(x.k, '<span class="gol-kode">Gol ' + esc(x.kode) + '</span>' + (x.ket ? ' <span class="gol-ket">' + esc(x.ket) + '</span>' : ''), self.stepper(x.k)); }).join('') +
        '</div></div><p class="bantu-langkah">Kosongkan atau isi 0 untuk golongan yang tidak ada. Total kendaraan dihitung otomatis.</p>';
    },
    function () {                                                       // 4 · BBM
      var self = this, p = this.E.prev.prev;
      var grup = function (x, nama, kelas) {
        var kx = x.toLowerCase(), sebelum = p && p['rob' + x] !== '' && p['rob' + x] !== undefined ? 'Laporan sebelumnya: <b>' + fmt.angka(p['rob' + x]) + ' L</b>' : 'Belum ada laporan sebelumnya';
        return '<div class="q-grup ' + kelas + '"><header><span>' + nama + '</span><small>' + sebelum + '</small></header><div class="isi">' +
          self.fld('rob' + x, 'ROB ' + x + ' (L)', self.inp('rob' + x, 'angka'), { wajib: x !== 'LO' }) + self.fld(kx + 'Rec', x + ' REC (L)', self.inp(kx + 'Rec', 'angka', { ph: '0' })) + self.fld(kx + 'Trans', x + ' TRANS (L)', self.inp(kx + 'Trans', 'angka', { ph: '0' })) +
          '<div class="kons" id="kons_' + x + '" style="grid-column:1/-1"></div>' + (x === 'FO' ? '<div id="anomFO" style="grid-column:1/-1"></div><div id="estFO" style="grid-column:1/-1"></div>' : '') + '</div></div>';
      };
      return '<div class="peringatan info">' + ikon('info') + '<span>ROB = sisa di kapal saat tiba. REC = penerimaan, TRANS = pemindahan keluar. Pemakaian (CONS) dihitung otomatis dari laporan sebelumnya.</span></div>' +
        grup('FO', 'Bahan Bakar (FO)', 'fo') + grup('FW', 'Air Tawar (FW)', 'fw') + grup('LO', 'Pelumas (LO)', 'lo');
    },
    function () {                                                       // 5 · Near Miss
      var E = this.E, w = E.prev.nearMiss, kap = this.kapalDipilih() || {}, d = this.data(), ada = d.nm_ada === 'YA', html = '';
      if (w) {
        var kurang = w.jumlah < w.min;
        html += '<div class="peringatan ' + (kurang ? 'waspada' : 'sukses') + '">' + ikon(kurang ? 'alert' : 'checkc') + '<span>Minggu ini (' + fmt.tgl(w.mulai) + ' – ' + fmt.tgl(w.akhir) + '): KMP. ' + esc(kap.nama || '') +
          ' sudah mengirim <b>' + w.jumlah + '</b> laporan Near Miss. ' + (kurang ? 'Wajib minimal ' + w.min + ' laporan per minggu. Laporkan kejadian hampir celaka yang ditemui kru.' : 'Target mingguan sudah terpenuhi.') + '</span></div>';
      }
      if (E.mode === 'koreksi') {
        return html + this.kelompok('Near Miss laporan ini', '', ada ? '<dl class="dl"><div><dt>Waktu</dt><dd>' + fmt.tgl(d.nm_tanggal) + ' ' + esc(d.nm_jam) + '</dd></div><div><dt>Kategori</dt><dd>' + esc(d.nm_kategori) + ' · potensi ' + esc(d.nm_potensi) + '</dd></div><div><dt>Uraian</dt><dd>' + esc(d.nm_uraian) + '</dd></div></dl>'
          : '<p style="margin:0">Tidak ada Near Miss pada laporan ini.</p>', 1) + '<div class="peringatan info">' + ikon('info') + '<span>Near Miss tidak diubah lewat koreksi laporan.</span></div>';
      }
      html += this.kelompok('Near Miss perjalanan ini', 'kejadian yang hampir menimbulkan kecelakaan',
        this.fld('nm_ada', 'Ada kejadian Near Miss?', this.selDaftar('nm_ada', [['TIDAK', 'Tidak ada'], ['YA', 'Ada, laporkan sekarang']], ''), { bantu: 'Contoh: hampir tubrukan, kendaraan hampir tergelincir saat bongkar muat, tali tambat hampir putus, penumpang hampir jatuh.' }), 1);
      if (ada) {
        html += this.kelompok('Waktu &amp; tempat', '',
          this.fld('nm_tanggal', 'Tanggal kejadian', this.inp('nm_tanggal', 'date'), { wajib: true }) + this.fld('nm_jam', 'Jam kejadian', this.inp('nm_jam', 'time'), { wajib: true }) +
          this.fld('nm_lokasi', 'Lokasi', this.selDaftar('nm_lokasi', this.konst('nmLokasi', []), 'Pilih lokasi'), { wajib: true }) +
          this.fld('nm_posisi', 'Posisi / tempat', this.inp('nm_posisi', 'text', { ph: '03°26\' S 128°20\' E atau Dermaga II' }), { bantu: 'Koordinat atau nama tempat (opsional).' }), 2) +
          this.kelompok('Kejadian', '',
          this.fld('nm_kategori', 'Kategori', this.selDaftar('nm_kategori', this.konst('nmKategori', []), 'Pilih kategori'), { wajib: true }) +
          this.fld('nm_potensi', 'Tingkat potensi bahaya', this.selDaftar('nm_potensi', this.konst('nmPotensi', ['Rendah', 'Sedang', 'Tinggi']), 'Pilih tingkat'), { wajib: true }) +
          this.fld('nm_uraian', 'Uraian kejadian', this.area('nm_uraian', 'Apa yang terjadi, siapa/apa yang terlibat, kondisi saat itu', 2000), { wajib: true, lebar: true }) +
          this.fld('nm_tindakan', 'Tindakan yang diambil', this.area('nm_tindakan', 'Tindakan segera dan pencegahan agar tidak terulang', 1000), { wajib: true, lebar: true }), 2) +
          '<div class="peringatan info">' + ikon('send') + '<span>Laporan Near Miss ikut terkirim bersama laporan ini dan diteruskan ke FleetIQ.</span></div>';
      }
      return html;
    },
    function () {                                                       // 6 · Tinjau
      /* v1.4.0: status FO dan peringatan tidak ditampilkan di sini. Laporan yang butuh penjelasan tetap wajib Remarks (aturan server). */
      var E = this.E, c = this.hitung(), h = c.h, d = c.d, kap = c.kap, perlu = h.statusFO === 'ANOMALI';
      var cell = function (label, nilai, satuan, lebar) { return '<div class="sel' + (lebar ? ' lebar' : '') + '"><small>' + label + '</small><b>' + nilai + (satuan ? ' <small>' + satuan + '</small>' : '') + '</b></div>'; };
      return '<div class="tinjau-kartu"><small>' + (E.mode === 'koreksi' ? 'Koreksi laporan' : 'Ringkasan laporan') + '</small><b>KMP. ' + esc(kap.nama || namaRef('kapal', d.idKapal)) + '</b><div class="rute">' + esc(d.pelBerangkat || '—') + ikon('arrowR') + esc(d.pelTiba || '—') + '</div>' +
        '<small>Berangkat ' + fmt.tgl(d.tglBerangkat) + ' · unberth ' + esc(d.unberth || '-') + ' → tiba ' + fmt.tgl(d.tglTiba) + ' · ARR ' + esc(d.jamTiba || '-') + ' · berth ' + esc(d.berth || '-') + '</small></div>' +
        '<div class="tinjau-grid">' + cell('Total Penumpang', fmt.angka(d.pnp === '' ? 0 : d.pnp), 'orang') + cell('Total Kendaraan', fmt.angka(d.kend === '' ? 0 : d.kend), 'unit') +
        cell('Sailing (UNBERTH → ARR TIME)', fmt.durasi(h.sailing), 'jam') + cell('Standby', fmt.durasi(h.standby), 'jam') + cell('Engine', fmt.durasi(h.engine), 'jam') + cell('Jarak', fmt.angka(h.jarak, 1), 'NM') +
        cell('FO CONS', fmt.angka(h.foCons, 0), 'L') + cell('FO / Jam', fmt.angka(h.foJam, 1), 'L') + cell('FW CONS', fmt.angka(h.fwCons, 0), 'L') + cell('LO CONS', fmt.angka(h.loCons, 0), 'L') +
        cell('Near Miss', d.nm_ada === 'YA' ? esc(d.nm_kategori || 'Ada') : 'Tidak ada', '', true) + '</div>' +
        this.q('remarks', 'Remarks' + (perlu ? ' <span class="wajib">(wajib)</span>' : ''), '<textarea class="inp" id="e_remarks" name="remarks" maxlength="1000" placeholder="' + (perlu ? 'Jelaskan pemakaian BBM perjalanan ini (min. 5 karakter)' : 'Catatan tambahan (opsional)') + '">' + esc(this.nilai('remarks')) + '</textarea>', { bantu: perlu ? 'Wajib diisi: jelaskan pemakaian BBM perjalanan ini, atau periksa kembali angka di langkah BBM.' : '' });
    }
  ],

  /* ---------- navigasi langkah ---------- */
  ke: function (i, baru, fokusNama) {
    var E = this.E; E.langkah = i; E.maks = Math.max(E.maks, i); this.tampil(fokusNama);
    var b = $('#wBadan', E.el); b.scrollTop = 0;
  },
  tampil: function (fokusNama) {
    var E = this.E, i = E.langkah, L = this.LANGKAH[i], self = this, b = $('#wBadan', E.el);
    b.innerHTML = '<div class="w-judul-langkah"><b>' + esc(L.judul) + '</b><span>' + esc(L.sub) + '</span></div>' + (E.banner ? '<div class="peringatan bahaya">' + ikon('xc') + '<span>' + esc(E.banner) + '</span></div>' : '') + this.hal[i].call(this);
    Object.keys(E.galat).forEach(function (k) { if (self.langkahDari(k) === i) self.setGalat(k, E.galat[k]); });
    $('#wSub', E.el).textContent = 'Langkah ' + (i + 1) + ' dari ' + this.LANGKAH.length + ' · ' + L.judul;
    $('#wLangkah', E.el).innerHTML = this.LANGKAH.map(function (x, j) { return '<button type="button" data-ke="' + j + '" class="' + (j === i ? 'aktif' : j <= E.maks ? 'selesai' : '') + '" aria-label="Langkah ' + (j + 1) + ': ' + esc(x.judul) + '"' + (j === i ? ' aria-current="step"' : '') + (j > E.maks ? ' disabled' : '') + '></button>'; }).join('');
    var terakhir = i === this.LANGKAH.length - 1;
    $('#wMundur', E.el).style.visibility = i === 0 ? 'hidden' : 'visible';
    $('#wMaju', E.el).innerHTML = terakhir ? (E.mode === 'koreksi' ? ikon('check', 'k') + '<span>Simpan Koreksi</span>' : ikon('send', 'k') + '<span>Kirim Laporan</span>') : '<span>Lanjut</span>' + ikon('chevR', 'k');
    this.langsung();
    var pertama = fokusNama ? $('[name="' + fokusNama + '"]', b) : (window.matchMedia && window.matchMedia('(min-width: 601px)').matches ? $('input:not([type=hidden]):not([readonly]), select, textarea', b) : null);
    if (pertama) setTimeout(function () { try { var ak = document.activeElement; if (!pertama.isConnected || (!fokusNama && ak && b.contains(ak) && /^(INPUT|SELECT|TEXTAREA)$/.test(ak.tagName))) return; pertama.focus({ preventScroll: true }); if (fokusNama) pertama.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { } }, 30);
  },
  /* pembaruan hitung otomatis di langkah yang sedang tampil */
  langsung: function () {
    var E = this.E; if (!E || E.selesai) return;
    if (E.langkah === 3) { var tk = $('#totKend', E.el); if (tk) { var dk = this.data(); tk.textContent = 'Total: ' + fmt.angka(dk.kend === '' ? 0 : dk.kend) + ' kendaraan'; } }
    else if (E.langkah === 1) {
      var c = this.hitung(), h = c.h, el = $('#hintWaktu', E.el); if (!el) return;
      var md = this.masaDepan(c.d, c.kap);
      var adaS = h.sailing !== '' && h.sailing !== null;
      el.style.display = adaS || md ? '' : 'none';
      el.className = 'peringatan ' + (md || (adaS && h.sailing <= 0) ? 'waspada' : 'info');
      el.innerHTML = ikon('clock') + '<span>' + (adaS ? 'Sailing <b>' + fmt.durasi(h.sailing) + '</b> jam · Standby <b>' + fmt.durasi(h.standby) + '</b> jam' : '') + (h.peringatan.filter(function (x) { return x.indexOf('ANOMALI:') !== 0 && x.indexOf('ROB') !== 0; }).map(function (x) { return '<br>' + esc(x); }).join('')) + (md ? '<br>' + esc(md.pesan) : '') + '</span>';
    } else if (E.langkah === 4) {
      var c2 = this.hitung(), h2 = c2.h;
      [['FO', h2.foCons], ['FW', h2.fwCons], ['LO', h2.loCons]].forEach(function (x) {
        var k = $('#kons_' + x[0], E.el), p = E.prev.prev; if (!k) return;
        k.innerHTML = x[1] !== '' && x[1] !== null ? '<span class="sebelumnya">Pemakaian ' + x[0] + ' (CONS): <b>' + fmt.angka(x[1], 0) + ' L</b></span>' : '<span class="sebelumnya">' + (p ? 'Pemakaian dihitung setelah ROB terisi.' : 'Pemakaian belum dapat dihitung (belum ada laporan sebelumnya).') + '</span>';
      });
      var ef = $('#estFO', E.el); if (ef) ef.innerHTML = this.estimasiFO();
      var a = $('#anomFO', E.el); if (a) a.innerHTML = h2.statusFO === 'ANOMALI' ? '<div class="peringatan anomali">' + ikon('alert') + '<span><b>ANOMALI:</b> ' + esc(h2.alasanAnomali) + ' Periksa kembali angka ROB / REC / TRANS.</span></div>' : h2.statusFO === 'BOROS' ? '<div class="peringatan waspada">' + ikon('alert') + '<span>' + esc(h2.peringatan.filter(function (x) { return x.indexOf('FO/jam') === 0; })[0] || 'FO/jam di atas standar kapal.') + '</span></div>' : '';
    } else if (E.langkah === this.LANGKAH.length - 1 && !E.menggambar) {
      E.menggambar = true; var yg = document.activeElement, fokus = yg && yg.name === 'remarks'; this.tampilTinjauUlang(fokus); E.menggambar = false;
    }
  },
  tampilTinjauUlang: function (fokus) {      // data sebelumnya (prev) bisa tiba terlambat: perbarui kartu tanpa menghapus isi Remarks
    var E = this.E, b = $('#wBadan', E.el); if (!b) return;
    var rm = $('[name=remarks]', b), nilai = rm ? rm.value : '';
    if (this._hashTinjau === hashData([this.data(), E.prev.prev && E.prev.prev.id, E.galat])) return;
    var scroll = b.scrollTop; this._hashTinjau = hashData([this.data(), E.prev.prev && E.prev.prev.id, E.galat]);
    var T = this.LANGKAH.length - 1; E.v.remarks = nilai || E.v.remarks; b.innerHTML = '<div class="w-judul-langkah"><b>' + esc(this.LANGKAH[T].judul) + '</b><span>' + esc(this.LANGKAH[T].sub) + '</span></div>' + (E.banner ? '<div class="peringatan bahaya">' + ikon('xc') + '<span>' + esc(E.banner) + '</span></div>' : '') + this.hal[T].call(this);
    Object.keys(E.galat).forEach(function (k) { Entri.setGalat(k, E.galat[k]); }); b.scrollTop = scroll;
    if (fokus) { var r2 = $('[name=remarks]', b); if (r2) { r2.focus({ preventScroll: true }); try { r2.setSelectionRange(r2.value.length, r2.value.length); } catch (e) { } } }
  },
  mundur: function () { var E = this.E; if (E.langkah > 0) this.ke(E.langkah - 1); },
  maju: function () {
    var E = this.E; if (E.selesai || E.sibuk) return;
    if (E.langkah < this.LANGKAH.length - 1) { var g = this.cek(E.langkah); if (Object.keys(g).length) return this.tunjukGalat(g); this.ke(E.langkah + 1); }
    else this.simpan(true, $('#wMaju', E.el));
  },
  tunjukGalat: function (g) {
    var E = this.E, self = this, pertama = null;
    Object.keys(g).forEach(function (k) { self.setGalat(k, g[k]); if (!pertama && $('[name="' + k + '"]', E.el)) pertama = k; });
    if (pertama) { var i = $('[name="' + pertama + '"]', E.el); try { i.focus({ preventScroll: true }); i.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { } }
    toast('waspada', 'Lengkapi isian bertanda merah.');
  },

  /* ---------- validasi sisi klien (aturan server tetap berlaku) ---------- */
  cek: function (i) {
    var E = this.E, d = this.data(), g = {}, L = this.LANGKAH[i], kap = this.kapalDipilih(), self = this, o = this.opsiPelabuhan(kap);
    var bebas = function (k) { return E.mode === 'koreksi' && self.WAJIB_BARU.indexOf(k) > -1 && String(E.asal[k] === undefined || E.asal[k] === null ? '' : E.asal[k]) === ''; };
    this.WAJIB.forEach(function (w) { if (L.f.indexOf(w[0]) > -1 && d[w[0]] === '' && !bebas(w[0])) g[w[0]] = w[1] + ' wajib diisi.'; });
    if (L.f.indexOf('speed') > -1 && !g.speed && !this.speedTetap()) { var ps = this.pesanSpeed(d.speed); if (ps) g.speed = ps; }
    if (L.f.indexOf('windKec') > -1 && d.windKec !== '' && !/^\d{1,3}([.,]\d)?$/.test(d.windKec)) g.windKec = 'Isi angka kecepatan angin dalam knot, mis. 10.';
    this.ANGKA.forEach(function (k) { if (L.f.indexOf(k) > -1 && d[k] !== '' && !self.angkaOk(d[k])) g[k] = 'Isi angka (≥ 0), mis. 125 atau 6.5.'; });
    ['pnp', 'kend'].concat(this.GOL_KUNCI).forEach(function (k) { if (L.f.indexOf(k) > -1 && d[k] !== '' && !g[k] && !/^\d+$/.test(d[k])) g[k] = 'Harus bilangan bulat.'; });
    if (L.f.indexOf('nm_ada') > -1 && d.nm_ada === 'YA' && E.mode !== 'koreksi') {
      [['nm_tanggal', 'Tanggal kejadian'], ['nm_jam', 'Jam kejadian'], ['nm_lokasi', 'Lokasi'], ['nm_kategori', 'Kategori'], ['nm_potensi', 'Tingkat potensi']].forEach(function (w) { if (!d[w[0]]) g[w[0]] = w[1] + ' wajib diisi.'; });
      if (d.nm_uraian.length < 10) g.nm_uraian = 'Ceritakan kejadiannya (minimal 10 karakter).';
      if (d.nm_tindakan.length < 5) g.nm_tindakan = 'Tuliskan tindakan yang diambil.';
      if (d.nm_tanggal && d.nm_tanggal > tglKini() && !g.nm_tanggal) g.nm_tanggal = 'Tanggal kejadian belum terjadi.';
    }
    if (i === 0) {
      var nama = o.daftar.map(function (p) { return String(p.nama).toUpperCase(); });
      ['pelBerangkat', 'pelTiba'].forEach(function (k) { if (d[k] && !g[k] && nama.indexOf(d[k].toUpperCase()) < 0) g[k] = 'Pilih pelabuhan dari daftar' + (o.dariRute ? ' rute kapal' : '') + '.'; });
      if (d.pelBerangkat && d.pelBerangkat === d.pelTiba && !g.pelTiba) g.pelTiba = 'Pelabuhan tujuan tidak boleh sama dengan pelabuhan tolak.';
    }
    if (i === 1) {
      var dep = Rumus.titik(d.tglBerangkat, d.unberth), arr = Rumus.titik(d.tglTiba, d.jamTiba), brt = Rumus.titik(d.tglTiba, d.berth), fw = Rumus.titik(d.tglTiba, d.fwe);
      if (dep !== null && arr !== null && arr <= dep && !g.jamTiba) g.jamTiba = 'ARR TIME harus setelah UNBERTH (' + d.unberth + ').';
      if (arr !== null && brt !== null && brt < arr && !g.berth) g.berth = 'BERTH tidak boleh sebelum ARR TIME.';
      if (arr !== null && fw !== null && fw < arr && !g.fwe) g.fwe = 'FWE tidak boleh sebelum ARR TIME.';
    }
    return g;
  },
  cekSemua: function () {
    var g = {}, self = this, d = this.data(), kap = this.kapalDipilih();
    for (var i = 0; i < this.LANGKAH.length; i++) { var x = this.cek(i); Object.keys(x).forEach(function (k) { if (!g[k]) g[k] = x[k]; }); }
    var md = this.masaDepan(d, kap); if (md && !g[md.field]) g[md.field] = md.pesan;
    var h = this.hitung().h; if (h.statusFO === 'ANOMALI' && d.remarks.length < 5 && !g.remarks) g.remarks = 'Remarks wajib diisi (min. 5 karakter): jelaskan pemakaian BBM perjalanan ini.';
    return g;
  },

  /* ---------- simpan / kirim ---------- */
  simpan: function (kirim, btn) {
    var E = this.E, self = this; if (E.sibuk) return;
    var d = this.data();
    if (kirim) { var g = this.cekSemua(); if (Object.keys(g).length) { toast('waspada', 'Lengkapi isian bertanda merah.'); return this.terapkanGalat(g, 'Periksa kembali isian yang ditandai merah.'); } }
    else if (!d.idKapal || !d.tglBerangkat) return this.terapkanGalat({ tglBerangkat: 'Tanggal berangkat wajib untuk draft.' }, '');
    E.banner = '';
    var jalan = function (alasan) {
      var aksi = E.mode === 'koreksi' ? 'laporan.koreksi' : 'laporan.simpan';
      var dk = Object.assign({}, d); self.NM_F.concat(['windArah', 'windKec']).forEach(function (k) { delete dk[k]; }); if (E.mode !== 'koreksi') dk.nearMiss = self.nmData(d);
      var payload = E.mode === 'koreksi' ? { id: E.id, data: dk, alasan: alasan } : { id: E.id || undefined, kirim: kirim, data: dk };
      var berikut = { idKapal: d.idKapal, tglBerangkat: d.tglTiba || d.tglBerangkat, unberth: '23:59', kecuali: '' };
      E.sibuk = true;
      return sibuk(btn, T(aksi, payload, { sesudah: kirim && E.mode !== 'koreksi' ? [['laporan.prev', berikut]] : null })).then(function (res) {
        E.sibuk = false; E.segar = true; E.kotor = false; try { sessionStorage.removeItem('ptp_entri_' + Sesi.uid); } catch (e) { }
        if (E.mode === 'koreksi') { toast('sukses', res.pesan); var id = E.id; self.tutup(); return Sesi.boleh('laporan') ? Router.ke('#/laporan/' + id) : Router.tampilkan({ redup: true }); }
        if (!kirim) { toast('sukses', res.pesan || 'Draft tersimpan.'); return self.tutup(); }
        self.berhasil(res, d);
      }, function (er) {
        E.sibuk = false;
        if (er.fields && Object.keys(er.fields).length) {
          var dup = Object.keys(er.fields).filter(function (k) { return /^DITOLAK/.test(er.fields[k]); })[0];
          self.terapkanGalat(er.fields, dup ? er.fields[dup] : er.message);
        } else galat(er);
      });
    };
    if (E.mode === 'koreksi') return konfirmasi({ judul: 'Simpan koreksi?', pesan: 'Koreksi akan menaikkan versi laporan dan tercatat di Audit Log.', ok: 'Simpan koreksi', alasan: true }).then(function (k) { if (k) jalan(k.alasan); });
    if (!kirim) return jalan('');
    var h = this.hitung().h;
    konfirmasi({ judul: 'Kirim laporan?', ok: 'Kirim', pesan: '<b>Laporan yang sudah dikirim tidak dapat diubah.</b> Pastikan seluruh data perjalanan dan ROB sesuai kondisi aktual.<br><br>KMP. ' + esc(namaRef('kapal', d.idKapal)) + ' · ' + esc(d.pelBerangkat) + ' → ' + esc(d.pelTiba) + '<br>Tiba ' + fmt.tgl(d.tglTiba) + ' ' + esc(d.jamTiba) + ' · Sailing ' + fmt.durasi(h.sailing) + ' jam · Pnp ' + esc(d.pnp) + ' · Kend ' + esc(d.kend) })
      .then(function (k) { if (k) jalan(''); });
  },
  berhasil: function (res, d) {
    var E = this.E, self = this, L = res.laporan; E.selesai = true;
    $('#wSub', E.el).textContent = 'Laporan terkirim'; $('#wLangkah', E.el).innerHTML = '';
    $('#wBadan', E.el).innerHTML = '<div class="selesai-daftar"><span class="ceklis">' + ikon('check', 'b') + '</span><h2>Laporan terkirim</h2><p class="sub" style="margin:0;color:var(--teks-2)">' + esc(res.pesan) + '</p></div>' +
      '<dl class="dl"><div><dt>Kapal</dt><dd>KMP. ' + esc(L.namaKapal) + '</dd></div><div><dt>Rute</dt><dd>' + esc(L.pelBerangkat) + ' → ' + esc(L.pelTiba) + '</dd></div>' +
      '<div><dt>Jarak</dt><dd>' + fmt.angka(L.jarak, 1) + ' NM</dd></div><div><dt>Sailing · Standby</dt><dd>' + fmt.durasi(L.sailing) + ' · ' + fmt.durasi(L.standby) + ' jam</dd></div><div><dt>FO CONS</dt><dd>' + fmt.angka(L.foCons, 0) + ' L</dd></div><div><dt>FO / Jam</dt><dd>' + fmt.angka(L.foJam, 1) + ' L</dd></div><div><dt>Penumpang</dt><dd>' + fmt.angka(L.pnp) + '</dd></div></dl>';
    $('#wKaki', E.el).innerHTML = (Sesi.boleh('laporan') ? '<button class="btn netral" type="button" data-selesai="lihat">' + ikon('eye', 'k') + '<span>Lihat laporan</span></button>' : '<span></span>') + '<div class="kanan"><button class="btn hantu" type="button" data-selesai="tutup"><span>Selesai</span></button><button class="btn primer" type="button" data-selesai="lanjut">' + ikon('plus', 'k') + '<span>Perjalanan berikutnya</span></button></div>';
    E.el.addEventListener('click', function (e) {
      var t = e.target.closest('[data-selesai]'); if (!t) return;
      var jenis = t.dataset.selesai; self.tutup();
      if (jenis === 'lihat' && Sesi.boleh('laporan')) Router.ke('#/laporan/' + res.id);
      else if (jenis === 'lanjut') self.buka({ lanjut: { idKapal: d.idKapal, tglBerangkat: d.tglTiba, tglTiba: d.tglTiba, pelBerangkat: d.pelTiba, pelTiba: d.pelBerangkat, laut: d.laut, cuaca: d.cuaca, wind: d.wind } });
    });
    E.el.querySelector('[data-w=tutup]').setAttribute('data-selesai', 'tutup');
  }
};

/* v1.4.0: kartu laporan terkirim terakhir (akun Kapal) */
function kartuTerakhir(x) {
  var r = x.laporan, kep = '<section class="kartu kartu-terakhir" id="kartuTerakhir"><div class="kk"><h2>' + ikon('checkc') + 'Laporan terakhir</h2>' + (r ? '<span class="sub-sel">Dikirim ' + fmt.waktu(r.dikirim) + '</span>' : '') + '</div><div class="ki">';
  if (!r) return kep + kosong('Belum ada laporan terkirim', 'Laporan KMP. ' + x.namaKapal + ' yang sudah dikirim tampil di sini.') + '</div></section>';
  var dd = function (k, v) { return '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>'; }, t = function (v) { return esc(v === '' || v === null || v === undefined ? '-' : v); }, L = function (v) { return v === '' ? '-' : fmt.angka(v, 0) + ' L'; };
  var gol = ((Sesi.boot.konst && Sesi.boot.konst.golongan) || []).filter(function (g) { return Number(r[g.k]) > 0; }).map(function (g) { return 'Gol ' + g.kode + ': ' + fmt.angka(r[g.k]); }).join(' · ');
  return kep + '<div class="terakhir-rute"><b>KMP. ' + esc(r.namaKapal) + '</b><span>' + esc(r.pelBerangkat || '-') + ' ' + ikon('arrowR', 'k') + ' ' + esc(r.pelTiba || '-') + '</span></div><dl class="dl dl-terakhir">' +
    dd('Berangkat', fmt.tgl(r.tglBerangkat) + ' · ' + t(r.unberth)) + dd('Tiba', fmt.tgl(r.tglTiba) + ' · ' + t(r.jamTiba)) + dd('SBE', t(r.sbe)) + dd('Berth · FWE', t(r.berth) + ' · ' + t(r.fwe)) +
    dd('Sailing · Standby', fmt.durasi(r.sailing) + ' · ' + fmt.durasi(r.standby) + ' jam') + dd('Jarak', fmt.angka(r.jarak, 1) + ' NM') + dd('Course · Speed', t(String(r.course).replace(/[°⁰\s]/g, '')) + '° · ' + fmt.speed(r.speed) + ' knot') + dd('Wind', t(fmt.wind(r.wind))) +
    dd('Sea · Weather', t(r.laut) + ' · ' + t(r.cuaca)) + dd('Penumpang', fmt.angka(r.pnp)) + dd('Kendaraan', fmt.angka(r.kend) + (gol ? '<br><small>' + gol + '</small>' : '')) + dd('Near Miss', t(r.nearMiss || 'Tidak ada')) +
    dd('ROB FO', L(r.robFO)) + dd('ROB FW', L(r.robFW)) + dd('ROB LO', L(r.robLO)) + dd('FO CONS', L(r.foCons)) + '</dl>' + (r.remarks ? '<p class="sub-sel" style="margin:12px 0 0">Remarks: ' + esc(r.remarks) + '</p>' : '') + '</div></section>';
}

/* Halaman #/entry: tombol buka popup + draft milik pengguna. Popup otomatis terbuka saat menu dipilih. */
function payloadDraft(periode) { return { periode: periode, hal: 1, per: 25, status: 'DRAFT' }; }
Router.daftar('entry', {
  judul: 'Entry Data', kerangka: 'tabel',
  muat: function () { var p = periodeKini(), d = [['laporan.list', payloadDraft(p)], ['laporan.list', payloadDraft(geserBulan(p, -1))]]; if (Sesi.me.peran === 'KAPAL') d.push(['laporan.terakhir', {}]); return d; },
  render: function (ctx) {
    var p = periodeKini();
    return Promise.all(this.muat().map(function (x) { return Q(x[0], x[1]); })).then(function (h) {
      if (ctx.basi()) return;
      var draft = h[0].rows.concat(h[1].rows).filter(function (r) { return r.dibuatOleh === Sesi.uid; });
      var html = '<div class="kepala"><div><h1>Entry Data</h1><p>Isi laporan setelah kapal <b>tiba</b> di pelabuhan tujuan — gunakan data aktual, bukan estimasi.</p></div><div class="aksi"><button class="btn primer" type="button" data-aksi="baru">' + ikon('plus', 'k') + 'Laporan baru</button></div></div>';
      if (h[2]) html += kartuTerakhir(h[2]);
      html += '<div class="grid g-2"><section class="kartu"><div class="kk tanpa-garis"><h2>' + ikon('edit') + 'Cara mengisi</h2></div><div class="ki"><ol style="margin:0;padding-left:20px;display:grid;gap:8px;color:var(--teks-2)">' +
        '<li><b style="color:var(--teks)">Rute</b> — pilih kapal, pelabuhan tolak dan tujuan (mengikuti rute kapal).</li><li><b style="color:var(--teks)">Waktu</b> — SBE, Unberth, Arr Time, Berth, FWE.</li><li><b style="color:var(--teks)">Navigasi &amp; cuaca</b> — course, speed (format 0.0), arah dan kecepatan angin, laut, cuaca.</li>' +
        '<li><b style="color:var(--teks)">Muatan</b> — penumpang dan kendaraan per golongan.</li><li><b style="color:var(--teks)">BBM</b> — ROB, REC, TRANS untuk FO, FW, LO, plus estimasi pengisian FO berikutnya.</li><li><b style="color:var(--teks)">Keselamatan</b> — laporan Near Miss (minimal 1 per minggu).</li><li><b style="color:var(--teks)">Tinjau</b> — periksa hasil hitung otomatis lalu kirim.</li></ol></div></section>' +
        '<section class="kartu"><div class="kk tanpa-garis"><h2>' + ikon('file') + 'Draft saya</h2><span class="sub-sel">' + draft.length + ' draft</span></div>' +
        (draft.length ? '<div class="daftar-terbaru">' + draft.map(function (r) { return '<button type="button" class="item-terbaru" data-draft="' + esc(r.id) + '"><span class="ubin">' + ikon('pencil') + '</span><span class="isi"><b>KMP. ' + esc(r.namaKapal) + '</b><small>' + esc(r.pelBerangkat || '-') + ' → ' + esc(r.pelTiba || '-') + ' · ' + fmt.tgl(r.tglBerangkat) + '</small></span><span class="status"><span class="teks-info">Lanjutkan</span></span></button>'; }).join('') + '</div>'
          : kosong('Tidak ada draft', 'Draft yang Anda simpan muncul di sini.')) + '</section></div>';
      ctx.el.innerHTML = html;
      ctx.aksi('baru', function () { Entri.buka({}); });
      ctx.on('click', '[data-draft]', function (e, t) { Entri.buka({ id: t.dataset.draft }); });
      if (!ctx.ulang && !ctx.q.tutup) ctx.nanti(function () { Entri.buka(ctx.q.id ? { id: ctx.q.id } : {}); });
    });
  }
});
