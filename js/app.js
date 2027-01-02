/* app.js — boot aplikasi, layar masuk + Sign Up, kerangka (sidebar + topbar aman notch + footer), foto profil, lonceng, PWA, prefetch, polling adaptif. */
var NAMA_USAHA_DEFAULT = 'PT. ASDP INDONESIA FERRY (Persero)';
var NAMA_APP = 'PORT TO PORT REPORT 2027';

/* ---- foto profil: versi disimpan di me.foto; gambar (JPEG kecil) di-cache per perangkat ---- */
var Foto = {
  kunci: function () { return 'ptp_foto_' + Sesi.uid; },
  baca: function () { try { return JSON.parse(localStorage.getItem(this.kunci()) || 'null'); } catch (e) { return null; } },
  simpan: function (v, data) { try { localStorage.setItem(this.kunci(), JSON.stringify({ v: v, data: data })); } catch (e) { } },
  hapus: function () { try { localStorage.removeItem(this.kunci()); } catch (e) { } },
  inisial: function (nama) { return (nama || '?').split(/\s+/).filter(Boolean).map(function (x) { return x[0]; }).slice(0, 2).join('').toUpperCase() || '?'; },
  isi: function () {                                   // isi lingkaran avatar: foto bila ada & cocok versinya, kalau tidak inisial
    var me = Sesi.me, c = this.baca();
    if (me && me.foto && c && c.v === me.foto && c.data) return '<img src="' + c.data + '" alt="">';
    return esc(this.inisial(me && me.nama));
  },
  pastikan: function () {                              // ambil foto dari server hanya bila versi lokal tertinggal
    var me = Sesi.me, c = this.baca();
    if (!me || me.darurat) return Promise.resolve();
    if (!me.foto) { if (c) this.hapus(); return Promise.resolve(); }
    if (c && c.v === me.foto) return Promise.resolve();
    var v = me.foto;
    return T('profil.foto', {}, { diam: true }).then(function (d) { if (d && d.data) { Foto.simpan(v, d.data); App.segarkanAvatar(); } }).catch(function () { });
  },
  /* Potong tengah → persegi 160 px → JPEG (batas server ±29 KB) */
  olah: function (berkas) {
    return new Promise(function (ok, gagal) {
      if (!berkas || !/^image\//.test(berkas.type || '')) return gagal(new Error('Pilih berkas gambar (JPG, PNG, atau WebP).'));
      var url = URL.createObjectURL(berkas), img = new Image();
      img.onload = function () {
        try {
          var s = Math.min(img.naturalWidth, img.naturalHeight), sx = (img.naturalWidth - s) / 2, sy = (img.naturalHeight - s) / 2, ukuran = 160, c = document.createElement('canvas');
          c.width = c.height = ukuran; var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, ukuran, ukuran); g.imageSmoothingQuality = 'high'; g.drawImage(img, sx, sy, s, s, 0, 0, ukuran, ukuran);
          var q = .82, d = c.toDataURL('image/jpeg', q);
          while (d.length > 36000 && q > .4) { q -= .1; d = c.toDataURL('image/jpeg', q); }
          URL.revokeObjectURL(url);
          if (d.length > 36000) return gagal(new Error('Foto terlalu besar. Pilih foto lain.'));
          ok(d);
        } catch (e) { URL.revokeObjectURL(url); gagal(new Error('Foto tidak dapat diproses. Coba foto lain.')); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); gagal(new Error('Berkas tidak dapat dibaca sebagai gambar. Coba format JPG atau PNG.')); };
      img.src = url;
    });
  }
};

/* ---- v1.6.0: login & daftar dengan Google (khusus akun Kapal) ----
   Tanpa pustaka luar: peramban dialihkan ke halaman Google, lalu kembali membawa ID token di bagian # alamat (tidak pernah terkirim ke server situs).
   Token diperiksa penuh di backend. Tombol hanya tampil bila Super Admin sudah mengisi Client ID. */
var Google = {
  KUNCI: 'ptp_google', alamatBalik: function () { return location.origin + location.pathname.replace(/[^\/]*$/, ''); },
  clientId: function () { try { return localStorage.getItem('ptp_gcid') || ''; } catch (e) { return ''; } },
  wadah: function (teks, atas) {
    return '<div data-google="' + (atas ? 'atas' : 'bawah') + '" style="display:grid;gap:12px" hidden><button class="btn garis" type="button" data-google-masuk style="height:46px">' + ikon('usercheck', 'k') + ' ' + esc(teks) + '</button>' +
      '<small style="color:var(--teks-2)">Khusus <b>akun Kapal</b>: pilih akun Google, lalu pilih nama kapal. Akun aktif setelah disetujui Super Admin.</small>' + (atas ? '<div class="atau">atau isi formulir</div>' : '') + '</div>';
  },
  pasang: function (f) {
    var tampil = function () { var ada = !!Google.clientId(); $$('[data-google]', f).forEach(function (w) { w.hidden = !ada; }); };
    $$('[data-google-masuk]', f).forEach(function (b) { b.onclick = function () { Google.mulai(b); }; });
    tampil();
    if (Google._cek && Date.now() - Google._cek < 300000) return;
    T('auth.konfig', {}, { diam: true }).then(function (d) { Google._cek = Date.now(); try { localStorage.setItem('ptp_gcid', d.googleClientId || ''); } catch (e) { } tampil(); }).catch(function () { });
  },
  acak: function () { var a = new Uint8Array(24); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); },
  mulai: function (b) {
    var s = { nonce: this.acak(), state: this.acak(), t: Date.now() };
    try { localStorage.setItem(this.KUNCI, JSON.stringify(s)); } catch (e) { return toast('bahaya', 'Penyimpanan peramban diblokir. Matikan mode privat lalu coba lagi.'); }
    b.classList.add('sibuk');
    location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + [['client_id', this.clientId()], ['redirect_uri', this.alamatBalik()], ['response_type', 'id_token'], ['scope', 'openid email profile'], ['nonce', s.nonce], ['state', s.state], ['prompt', 'select_account'], ['hl', 'id']]
      .map(function (x) { return x[0] + '=' + encodeURIComponent(x[1]); }).join('&'));
  },
  baca: function () {
    var h = location.hash; if (!/[#&](id_token|error)=/.test(h)) return null;
    var q = {}; h.slice(1).split('&').forEach(function (x) { var i = x.indexOf('='); q[x.slice(0, i)] = decodeURIComponent(x.slice(i + 1).replace(/\+/g, ' ')); });
    history.replaceState(null, '', location.pathname + location.search);          // token tidak tertinggal di alamat/riwayat
    var s = null; try { s = JSON.parse(localStorage.getItem(this.KUNCI) || 'null'); localStorage.removeItem(this.KUNCI); } catch (e) { }
    if (q.error) return { galat: q.error === 'access_denied' ? 'Login Google dibatalkan.' : 'Google menolak permintaan masuk. Hubungi Super Admin (' + q.error.slice(0, 40) + ').' };
    if (!s || !q.state || s.state !== q.state || Date.now() - s.t > 1200000) return { galat: 'Sesi login Google tidak cocok atau kedaluwarsa. Tekan tombol Google sekali lagi.' };
    return { token: q.id_token, nonce: s.nonce };
  },
  banner: function (jenis, ik, pesan) { var b = $('#bannerMasuk'); if (b) b.innerHTML = '<div class="peringatan ' + jenis + '">' + ikon(ik) + '<span>' + esc(pesan) + '</span></div>'; },
  proses: function (x) {
    if (x.galat) return this.banner('waspada', 'alert', x.galat);
    var b = $('[data-google-masuk]'), f = $('#fMasuk'); this.banner('info', 'clock', 'Memeriksa akun Google…'); $$('button', f).forEach(function (e) { e.disabled = true; });
    Data.hapusSemua();
    T('auth.google', { kredensial: x.token, nonce: x.nonce }, { lengkap: true, sesudah: [['auth.boot', {}]] }).then(function (res) {
      if (res.data.daftar) return Google.panelKapal(x, res.data);
      return App.bukaSesi(res, res.data.me.email);
    }).catch(function (er) {
      if (b) $$('button', f).forEach(function (e) { e.disabled = false; });
      Google.banner(er.code === 'PENDING' ? 'waspada' : 'bahaya', er.code === 'PENDING' ? 'clock' : 'xc', er.message);
    });
  },
  /* Akun Google belum terdaftar → otomatis akun Kapal; kru tinggal memilih nama kapalnya */
  panelKapal: function (x, d) {
    var p = $('#panelKanan'); if (!p) return;
    p.innerHTML = '<form class="form-masuk form-daftar" id="fGoogle" novalidate><div><button class="btn hantu kecil" type="button" data-ke="masuk" style="margin-left:-10px">' + ikon('chevL', 'k') + ' Kembali ke Masuk</button><h2 style="margin-top:6px">Pilih Kapal Anda</h2><p class="sub">Anda mendaftar sebagai <b>akun Kapal</b> dengan akun Google <b>' + esc(d.email) + '</b>.</p></div>' +
      (d.ditolak ? '<div class="peringatan waspada">' + ikon('alert') + '<span>Pendaftaran Anda sebelumnya ditolak. Periksa nama kapal, lalu ajukan lagi.</span></div>' : '') + '<div id="bannerMasuk"></div>' +
      '<div class="fld"><label for="gKapal">Nama kapal <span class="wajib">*</span></label><select class="inp" id="gKapal" name="idKapal">' + opsi(d.kapal.map(function (k) { return { id: k.id, nama: 'KMP. ' + k.nama + ' (' + k.cabang + ')' }; }), '', '— Pilih kapal —') + '</select></div>' +
      '<div class="fld"><label for="gNama">Nama lengkap <span class="wajib">*</span></label><input class="inp" id="gNama" name="nama" autocomplete="name" maxlength="80" value="' + esc(d.nama) + '"></div>' +
      '<div class="fld"><label for="gWA">Nomor WhatsApp</label><input class="inp" id="gWA" name="noWA" type="tel" autocomplete="tel" inputmode="tel" placeholder="0812xxxxxxxx" maxlength="20"></div>' +
      '<button class="btn primer" type="submit" style="height:46px">' + ikon('userplus', 'k') + ' Kirim pendaftaran</button><small style="color:var(--teks-2)">Tidak perlu membuat kata sandi. Setelah disetujui Super Admin, masuk dengan tombol Google yang sama.</small></form>';
    $('[data-ke=masuk]', p).onclick = function () { App.panelMasuk(); };
    var f = $('#fGoogle');
    f.onsubmit = function (e) {
      e.preventDefault(); bersihkanGalat(f); $('#bannerMasuk').innerHTML = '';
      var v = nilaiForm(f), g = {}; if (!v.idKapal) g.idKapal = 'Pilih kapal.'; if (!v.nama || v.nama.length < 3) g.nama = 'Nama lengkap minimal 3 huruf.';
      if (Object.keys(g).length) return galatForm(f, g);
      sibuk($('button[type=submit]', f), T('auth.google_daftar', { kredensial: x.token, nonce: x.nonce, idKapal: v.idKapal, nama: v.nama, noWA: v.noWA })).then(function () { App.selesaiDaftar(d.email); }, function (er) {
        if (er.fields) galatForm(f, er.fields);
        Google.banner('bahaya', 'alert', er.message);
      });
    };
  }
};

var App = {
  pasangPrompt: null, _opsi: null, _bootCek: 0,
  namaUsaha: function () {
    var s = Sesi.boot && Sesi.boot.setelan && Sesi.boot.setelan.NAMA_PERUSAHAAN;
    if (s) return s;
    try { return localStorage.getItem('ptp_usaha') || NAMA_USAHA_DEFAULT; } catch (e) { return NAMA_USAHA_DEFAULT; }
  },
  mulai: function () {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(function () { });
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); App.pasangPrompt = e; });
    window.addEventListener('hashchange', function () { if (Sesi.boot) { App.tutupLaci(); App.tutupPop(); Router.tampilkan(); } });
    var balik = Google.baca();                                            // kembali dari halaman login Google (alamat langsung dibersihkan)
    var punyaSesi = Sesi.muat(), bootLama = punyaSesi ? Sesi.bootTersimpan() : null;
    if (punyaSesi && bootLama) {
      /* F5 / buka ulang PWA: 0 menunggu — gambar dari boot tersimpan, segarkan diam-diam */
      Sesi.terapkanBoot(bootLama); Data.pulihkanSesi(); App.tampilShell(); Router.tampilkan();
      API.panggil('auth.boot', {}, { diam: true }).then(function (b) {
        if (hashData(b) !== hashData(bootLama)) { Sesi.terapkanBoot(b); App.gambarMenu(); App.gambarHeader(); Router.segarkanDiam(); }
        else if (b.perluHitungUlang && Sesi.boot) Sesi.boot.perluHitungUlang = true;
        setTimeout(App.hitungUlangOtomatis, 1500);
      }).catch(function (er) { if (er.code === 'AUTH_REQUIRED') Sesi.berakhir(er.message); });
      App.setelahMasuk();
    } else if (punyaSesi) {
      Sesi.muatBoot().then(function () { App.tampilShell(); Router.tampilkan(); App.setelahMasuk(); }, function (er) { if (er.code !== 'AUTH_REQUIRED') App.tampilMasuk(er.message); });
    } else { App.tampilMasuk(); if (balik) Google.proses(balik); }
  },

  /* ---------------- layar masuk & Sign Up ---------------- */
  tampilMasuk: function (pesan) {
    document.title = 'Masuk — ' + NAMA_APP;
    $$('.lapis').forEach(function (l) { l.remove(); }); App.tutupLaci();
    var usaha = App.namaUsaha();
    $('#app').innerHTML = '<div class="masuk"><section class="masuk-kiri"><div class="merek"><span class="logo-kartu"><img src="./icons/logo-ptp.webp" alt="' + NAMA_APP + '" width="600" height="224"></span><span class="nama"><small>' + esc(usaha) + '</small></span></div>' +
      '<div class="tengah"><h1>Laporan armada, satu sistem terpusat.</h1><p>Catat perjalanan Port to Port saat kapal tiba di pelabuhan tujuan — data aktual dari atas kapal. Pantau BBM, air tawar, dan pelumas seluruh armada.</p></div>' +
      '<small class="usaha"><b>' + esc(usaha) + '</b> · Integrated Fleet Operational Reporting</small>' + '</section>' +
      '<section class="masuk-kanan" id="panelKanan"></section></div>';
    API.hangatkan('masuk');
    App.panelMasuk(pesan);
  },
  panelMasuk: function (pesan, emailAwal) {
    var konfigOk = CFG.GAS_URL && !/XXXX|TEMPEL/.test(CFG.GAS_URL), p = $('#panelKanan'); if (!p) return;
    p.innerHTML = '<form class="form-masuk" id="fMasuk" novalidate><div><h2>Masuk</h2><p class="sub">Gunakan email dan kata sandi akun Anda.</p></div>' +
      (pesan ? '<div class="peringatan info">' + ikon('info') + '<span>' + esc(pesan) + '</span></div>' : '') +
      (!konfigOk ? '<div class="peringatan bahaya">' + ikon('alert') + '<span>Konfigurasi belum lengkap: isi <b>GAS_URL</b> di <code>js/config.js</code>.</span></div>' : '') +
      '<div id="bannerMasuk"></div>' +
      '<div class="fld"><label for="mEmail">Email</label><input class="inp" id="mEmail" name="email" type="email" autocomplete="username" inputmode="email" placeholder="nama@perusahaan.co.id" value="' + esc(emailAwal || '') + '" required></div>' +
      '<div class="fld"><label for="mSandi">Kata sandi</label><div class="sandi-wrap"><input class="inp" id="mSandi" name="sandi" type="password" autocomplete="current-password" required><button type="button" data-lihat-sandi aria-label="Tampilkan kata sandi">' + ikon('eye') + '</button></div></div>' +
      '<button class="btn primer" type="submit" style="height:46px">' + ikon('lock', 'k') + ' Masuk</button>' +
      '<div class="atau">atau</div>' + Google.wadah('Masuk / Daftar dengan Google') +
      '<button class="btn garis" type="button" data-ke="daftar" style="height:46px">' + ikon('userplus', 'k') + ' Daftar akun baru</button>' +
      '<small style="color:var(--teks-2)">Daftar untuk akun Kapal, Admin Cabang, atau Admin Regional — aktif setelah disetujui Super Admin. Lupa kata sandi? Hubungi Super Admin. Akses darurat: nama pengguna <code>darurat</code>.</small></form>';
    var f = $('#fMasuk'); Google.pasang(f);
    if (window.matchMedia && window.matchMedia('(min-width: 861px)').matches) setTimeout(function () { var e = $('#mEmail'); if (e) e.focus({ preventScroll: true }); }, 30);
    $('[data-ke=daftar]', f).onclick = function () { App.panelDaftar(); };
    App.pasangLihatSandi(f);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); bersihkanGalat(f); $('#bannerMasuk').innerHTML = '';
      var d = nilaiForm(f), btn = $('button[type=submit]', f);
      if (!d.email) return galatForm(f, { email: 'Email wajib diisi.' });
      if (!d.sandi) return galatForm(f, { sandi: 'Kata sandi wajib diisi.' });
      sibuk(btn, App.masuk(d.email, d.sandi)).catch(function (er) {
        if (er.code === 'AUTH_FAILED' || er.code === 'LOCKED') return galatForm(f, { sandi: er.message });
        if (er.code === 'PENDING' || er.code === 'REJECTED') return ($('#bannerMasuk').innerHTML = '<div class="peringatan ' + (er.code === 'PENDING' ? 'waspada' : 'bahaya') + '">' + ikon(er.code === 'PENDING' ? 'clock' : 'xc') + '<span>' + esc(er.message) + '</span></div>');
        galat(er);
      });
    });
  },
  pasangLihatSandi: function (f) {
    $$('[data-lihat-sandi]', f).forEach(function (b) {
      b.onclick = function () { var i = $('input', b.parentNode), tampak = i.type === 'password'; i.type = tampak ? 'text' : 'password'; b.innerHTML = ikon(tampak ? 'eyeoff' : 'eye'); b.setAttribute('aria-label', tampak ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'); };
    });
  },

  /* Sign Up: Kapal / Admin Cabang / Admin Regional → menunggu persetujuan Super Admin */
  panelDaftar: function () {
    var p = $('#panelKanan'); if (!p) return;
    p.innerHTML = '<form class="form-masuk form-daftar" id="fDaftar" novalidate>' +
      '<div><button class="btn hantu kecil" type="button" data-ke="masuk" style="margin-left:-10px">' + ikon('chevL', 'k') + ' Kembali ke Masuk</button><h2 style="margin-top:6px">Daftar Akun Baru</h2><p class="sub">Isi data Anda. Akun aktif setelah disetujui Super Admin.</p></div>' +
      '<div id="bannerDaftar"></div><div id="isiDaftar"><div class="kosong" style="padding:24px 0">Memuat daftar kapal &amp; unit…</div></div></form>';
    $('[data-ke=masuk]', p).onclick = function () { App.panelMasuk(); };
    var muat = function () {
      var fresh = App._opsi && Date.now() - App._opsi.t < 300000;
      return (fresh ? Promise.resolve(App._opsi.d) : T('auth.opsidaftar', {}, { diam: true }).then(function (d) { App._opsi = { d: d, t: Date.now() }; try { if (d.perusahaan) localStorage.setItem('ptp_usaha', d.perusahaan); } catch (e) { } return d; }));
    };
    muat().then(function (d) { if ($('#isiDaftar')) App.formDaftar(d); }, function (er) {
      var w = $('#isiDaftar'); if (!w) return;
      w.innerHTML = '<div class="peringatan bahaya">' + ikon('alert') + '<span>' + esc(er.message) + '</span></div><button class="btn netral" type="button" id="ulangOpsi">' + ikon('refresh', 'k') + ' Coba lagi</button>';
      $('#ulangOpsi').onclick = function () { App.panelDaftar(); };
    });
  },
  formDaftar: function (d) {
    var f = $('#fDaftar'), w = $('#isiDaftar'), peran = '';
    var daftarPeran = d.peran || [];
    w.innerHTML = '<div style="display:grid;gap:14px">' + Google.wadah('Daftar dengan Google', true) +
      '<div class="fld"><label for="dNama">Nama lengkap <span class="wajib">*</span></label><input class="inp" id="dNama" name="nama" autocomplete="name" maxlength="80" required></div>' +
      '<div class="baris-2"><div class="fld"><label for="dEmail">Email <span class="wajib">*</span></label><input class="inp" id="dEmail" name="email" type="email" autocomplete="email" inputmode="email" maxlength="120" required></div>' +
      '<div class="fld"><label for="dWA">Nomor WhatsApp</label><input class="inp" id="dWA" name="noWA" type="tel" autocomplete="tel" inputmode="tel" placeholder="0812xxxxxxxx" maxlength="20"></div></div>' +
      '<div class="fld"><label for="dPeran">Jenis akun <span class="wajib">*</span></label><select class="inp" id="dPeran" name="peran">' + opsi(daftarPeran, '', '— Pilih jenis akun —') + '</select></div>' +
      '<div id="unitDaftar" style="display:grid;gap:14px"></div>' +
      '<div class="baris-2"><div class="fld"><label for="dSandi">Kata sandi <span class="wajib">*</span></label><div class="sandi-wrap"><input class="inp" id="dSandi" name="sandi" type="password" autocomplete="new-password" required><button type="button" data-lihat-sandi aria-label="Tampilkan kata sandi">' + ikon('eye') + '</button></div><small class="bantu">Minimal 8 karakter, huruf dan angka.</small></div>' +
      '<div class="fld"><label for="dSandi2">Ulangi kata sandi <span class="wajib">*</span></label><input class="inp" id="dSandi2" name="sandi2" type="password" autocomplete="new-password" required></div></div>' +
      '<div class="jebakan" aria-hidden="true"><label>Situs web<input name="situs" tabindex="-1" autocomplete="off"></label></div>' +
      '<button class="btn primer" type="submit" style="height:46px">' + ikon('userplus', 'k') + ' Kirim pendaftaran</button>' +
      '<small style="color:var(--teks-2)">Setelah dikirim, Super Admin akan memeriksa dan menyetujui akun Anda. Anda tidak dapat masuk sebelum disetujui.</small></div>';
    App.pasangLihatSandi(f); Google.pasang(f);
    var unit = $('#unitDaftar');
    var pilihRegional = function (nama) { return '<div class="fld"><label for="dReg">Regional <span class="wajib">*</span></label><select class="inp" id="dReg"' + (nama ? ' name="idRegional"' : '') + '>' + opsi(d.regional, '', '— Pilih regional —') + '</select></div>'; };
    var pilihCabang = function (nama) { return '<div class="fld"><label for="dCab">Cabang <span class="wajib">*</span></label><select class="inp" id="dCab"' + (nama ? ' name="idCabang"' : '') + '>' + opsi(d.cabang, '', '— Pilih cabang —') + '</select></div>'; };
    var gambarUnit = function () {
      if (peran === 'ADMIN_REGIONAL') { unit.innerHTML = pilihRegional(true); return; }
      if (peran === 'ADMIN_CABANG') { unit.innerHTML = pilihRegional(false) + pilihCabang(true); }
      else if (peran === 'KAPAL') { unit.innerHTML = pilihRegional(false) + pilihCabang(false) + '<div class="fld"><label for="dKap">Kapal <span class="wajib">*</span></label><select class="inp" id="dKap" name="idKapal">' + opsi(d.kapal, '', '— Pilih kapal —') + '</select></div>'; }
      else { unit.innerHTML = ''; return; }
      var reg = $('#dReg'), cab = $('#dCab'), kap = $('#dKap');
      var isiCab = function () { var r = reg.value, a = d.cabang.filter(function (c) { return !r || c.idRegional === r; }), lama = cab.value; cab.innerHTML = opsi(a, a.some(function (c) { return c.id === lama; }) ? lama : '', '— Pilih cabang —'); };
      var isiKap = function () { if (!kap) return; var r = reg.value, c = cab.value, a = d.kapal.filter(function (k) { return (!r || k.idRegional === r) && (!c || k.idCabang === c); }), lama = kap.value; kap.innerHTML = opsi(a, a.some(function (k) { return k.id === lama; }) ? lama : '', a.length ? '— Pilih kapal —' : '— Tidak ada kapal —'); };
      reg.onchange = function () { isiCab(); isiKap(); };
      cab.onchange = function () { isiKap(); };
    };
    $('#dPeran').onchange = function () { peran = this.value; gambarUnit(); };
    f.onsubmit = function (e) {
      e.preventDefault(); bersihkanGalat(f); $('#bannerDaftar').innerHTML = '';
      var v = nilaiForm(f), btn = $('button[type=submit]', f), lokal = {};
      if (!v.nama || v.nama.length < 3) lokal.nama = 'Nama lengkap minimal 3 huruf.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email || '')) lokal.email = 'Email tidak valid.';
      if (!v.peran) lokal.peran = 'Pilih jenis akun.';
      else if (v.peran === 'KAPAL' && !v.idKapal) lokal.idKapal = 'Pilih kapal.';
      else if (v.peran === 'ADMIN_CABANG' && !v.idCabang) lokal.idCabang = 'Pilih cabang.';
      else if (v.peran === 'ADMIN_REGIONAL' && !v.idRegional) lokal.idRegional = 'Pilih regional.';
      if (!v.sandi || v.sandi.length < 8 || !/\d/.test(v.sandi) || !/[A-Za-z]/.test(v.sandi)) lokal.sandi = 'Minimal 8 karakter, memuat huruf dan angka.';
      else if (v.sandi !== v.sandi2) lokal.sandi2 = 'Konfirmasi kata sandi tidak sama.';
      if (Object.keys(lokal).length) return galatForm(f, lokal);
      sibuk(btn, T('auth.daftar', v)).then(function () { App.selesaiDaftar(v.email); }, function (er) {
        if (er.fields) galatForm(f, er.fields);
        $('#bannerDaftar').innerHTML = '<div class="peringatan bahaya">' + ikon('alert') + '<span>' + esc(er.message) + '</span></div>';
      });
    };
  },
  selesaiDaftar: function (email) {
    var p = $('#panelKanan'); if (!p) return;
    p.innerHTML = '<div class="form-masuk selesai-daftar"><span class="ceklis">' + ikon('check', 'b') + '</span><h2>Pendaftaran terkirim</h2><p class="sub" style="margin:0">Akun <b>' + esc(email) + '</b> menunggu persetujuan Super Admin. Anda akan dapat masuk setelah akun disetujui.</p><button class="btn primer" type="button" id="kembaliMasuk" style="height:46px;width:100%">Kembali ke halaman Masuk</button></div>';
    $('#kembaliMasuk').onclick = function () { App.panelMasuk(null, email); };
  },

  /* Halaman awal terakhir per akun di perangkat ini (hanya petunjuk untuk prefetch; server yang menentukan) */
  awalTersimpan: function (email) { try { var a = localStorage.getItem('ptp_awal_' + String(email || '').toLowerCase()); if (a && Halaman[a]) return a; } catch (e) { } return 'dashboard'; },
  simpanAwal: function (email, awal) { try { localStorage.setItem('ptp_awal_' + String(email || '').toLowerCase(), awal); } catch (e) { } },

  /* Login → boot → data halaman awal (Dashboard; akun Kapal → Entry Data) dalam SATU panggilan */
  masuk: function (email, sandi) {
    Data.hapusSemua();
    var tebak = App.awalTersimpan(email), muat = Halaman[tebak] && Halaman[tebak].muat ? Halaman[tebak].muat({}) : [];      // data halaman awal ikut dalam 1 panggilan
    return T('auth.login', { email: email, sandi: sandi }, { lengkap: true, sesudah: [['auth.boot', {}]].concat(muat) }).then(function (res) {
      return App.bukaSesi(res, email).then(function () { if (Sesi.me.harusGanti) setTimeout(function () { App.gantiSandi(true); }, 400); });
    });
  },
  bukaSesi: function (res, email) {
    Sesi.simpan(res.data.token, res.data.me);
    var boot = res.sesudah && res.sesudah[0];
    var lanjut = boot && boot.ok ? Promise.resolve(Sesi.terapkanBoot(boot.data)) : Sesi.muatBoot();
    return lanjut.then(function () {
      var awal = Sesi.awal(); App.simpanAwal(email, awal);
      App.tampilShell();
      if (location.hash !== '#/' + awal) history.replaceState(null, '', '#/' + awal);
      Router.tampilkan(); App.setelahMasuk();
    });
  },
  keluar: function () { $$('.lapis').forEach(function (l) { l.remove(); }); Foto.hapus(); Sesi.hapus(); history.replaceState(null, '', '#/'); App.tampilMasuk('Anda telah keluar.'); },

  /* ---------------- kerangka ---------------- */
  tampilShell: function () {
    var usaha = App.namaUsaha();
    try { localStorage.setItem('ptp_usaha', usaha); } catch (e) { }
    $('#app').innerHTML = '<div class="shell"><aside class="sidebar" id="sidebar" aria-label="Navigasi"><div class="merek"><span class="logo gambar"><img src="./icons/logo-ikon.png" alt="" width="128" height="128"></span><span><b>PORT TO PORT</b><small>REPORT 2027</small></span></div><nav id="nav"></nav>' +
      '<div class="kaki"><span id="versi">v' + esc(Sesi.boot.versi) + '</span><button type="button" data-aksi="keluar">' + ikon('logout', 'k') + ' Keluar</button></div></aside>' +
      '<div class="utama"><header class="topbar" id="topbar"></header><main class="konten" id="konten"><div id="isi"></div></main>' +
      '<footer class="footer-app"><span><b>' + esc(usaha) + '</b></span><span class="oranye">v' + esc(Sesi.boot.versi) + '</span></footer></div></div>';
    App.gambarMenu(); App.gambarHeader();
    if (!App._klik) { $('#app').addEventListener('click', App.klikGlobal); App._klik = true; }
  },
  gambarMenu: function () {
    var grup = {}, urut = [], badge = (Sesi.boot && Sesi.boot.badge) || {};
    /* ikon berwarna dari satu sprite (icons/ikon-menu.webp, 17 sel) — id menu tak dikenal tetap memakai ikon garis */
    var SEL = { dashboard: 0, entry: 1, monitoring: 5, laporan: 6, 'master-kapal': 11, 'master-cabang': 7, 'master-regional': 9, 'master-pelabuhan': 2, 'master-cuaca': 12, 'master-laut': 4, pengguna: 8, notifikasi: 13, audit: 10, pengaturan: 15 };
    var ikonMenu = function (m) { return SEL[m.id] == null ? ikon(m.ikon) : '<span class="ikm" style="--i:' + SEL[m.id] + '" aria-hidden="true"></span>'; };
    Sesi.boot.menu.forEach(function (m) { if (!grup[m.grup]) { grup[m.grup] = []; urut.push(m.grup); } grup[m.grup].push(m); });
    $('#nav').innerHTML = urut.map(function (g) {
      return '<div class="grup"><p>' + esc(g) + '</p>' + grup[g].map(function (m) {
        var n = badge[m.id] || 0;
        return '<a href="#/' + m.id + '" data-menu="' + m.id + '">' + ikonMenu(m) + '<span>' + esc(m.label) + '</span>' + (n ? '<span class="lencana" aria-label="' + n + ' menunggu">' + (n > 99 ? '99+' : n) + '</span>' : '') + '</a>';
      }).join('') + '</div>';
    }).join('');
    if (Router.kini) App.tandaiMenu(Router.kini.id);
  },
  gambarHeader: function () {
    var me = Sesi.me, depan = (me.nama || '').split(/\s+/)[0] || '';
    var judul = (Router.kini && Halaman[Router.kini.id] && Halaman[Router.kini.id].judul) || 'Dashboard';
    $('#topbar').innerHTML = '<div class="kiri"><button class="btn-ikon" id="btnMenu" type="button" data-aksi="laci" aria-label="Buka navigasi">' + ikon('menu') + '</button>' +
      '<div class="judul-hal"><b id="judulHal">' + esc(judul) + '</b><small>Selamat datang kembali, ' + esc(depan) + '</small></div></div>' +
      '<div class="kanan">' +
      (Sesi.boleh('laporan') ? '<form class="cari-atas" id="fCariAtas" role="search"><span class="sr"><label for="cariAtas">Cari laporan</label></span>' + ikon('search') + '<input id="cariAtas" type="search" placeholder="Cari kapal, pelabuhan, ID laporan…" autocomplete="off" enterkeyhint="search"></form>' : '') +
      (Sesi.boleh('entry') ? '<button class="btn primer tombol-baru" type="button" data-aksi="entri" aria-label="Laporan baru">' + ikon('plus') + '<span class="teks">Laporan Baru</span></button>' : '') +
      '<button class="btn-ikon bulat lonceng" type="button" data-aksi="lonceng" aria-label="Notifikasi">' + ikon('bell') + '<span class="titik-merah" id="titikLonceng" hidden></span></button>' +
      '<button class="profil" type="button" data-aksi="profil" aria-label="Menu profil"><span class="av" id="avTop">' + Foto.isi() + '</span><span class="nm"><b>' + esc(me.nama) + '</b>' + pilPeran(me.peran, me.peranLabel) + '</span>' + ikon('chevD', 'k') + '</button></div>';
    var fc = $('#fCariAtas'); if (fc) fc.onsubmit = function (e) { e.preventDefault(); var v = $('#cariAtas').value.trim(); if (Halaman.laporan && Halaman.laporan.cari) Halaman.laporan.cari(v); $('#cariAtas').blur(); };
  },
  segarkanAvatar: function () { var a = $('#avTop'); if (a) a.innerHTML = Foto.isi(); $$('.av-foto').forEach(function (e) { e.innerHTML = Foto.isi(); }); },
  setJudulHal: function (j) { var e = $('#judulHal'); if (e) e.textContent = j || ''; },
  tandaiMenu: function (id) { $$('#nav a').forEach(function (a) { var on = a.dataset.menu === id; a.classList.toggle('aktif', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); },
  tutupLaci: function () { var s = $('.shell'); if (s) s.classList.remove('laci'); var t = $('.tirai'); if (t) t.remove(); },
  tutupPop: function () { $$('.pop').forEach(function (p) { p.remove(); }); },
  klikGlobal: function (e) {
    var t = e.target.closest('[data-aksi]');
    if (!e.target.closest('.pop') && !(t && (t.dataset.aksi === 'lonceng' || t.dataset.aksi === 'profil'))) App.tutupPop();
    if (e.target.closest('.tirai')) return App.tutupLaci();
    if (e.target.closest('#nav a')) return App.tutupLaci();
    if (!t || !t.closest('.sidebar, .topbar, .pop')) return;
    var a = t.dataset.aksi;
    if (a === 'laci') { $('.shell').classList.add('laci'); document.body.insertAdjacentHTML('beforeend', '<div class="tirai"></div>'); $('.tirai').onclick = App.tutupLaci; }
    if (a === 'keluar') App.keluar();
    if (a === 'profil') App.menuProfil();
    if (a === 'lonceng') App.bukaLonceng();
    if (a === 'entri') { App.tutupPop(); Entri.buka({}); }
    if (a === 'foto') { App.tutupPop(); App.ubahFoto(); }
    if (a === 'ganti-sandi') { App.tutupPop(); App.gantiSandi(false); }
    if (a === 'pasang') { App.tutupPop(); App.pasang(); }
    if (a === 'segarkan') { App.tutupPop(); Router.muatUlang(true); toast('info', 'Data dimuat ulang dari server.'); }
  },
  menuProfil: function () {
    if ($('.pop')) return App.tutupPop();
    var me = Sesi.me, kapal = me.idKapal ? namaRef('kapal', me.idKapal) : '', cab = me.idCabang ? namaRef('cabang', me.idCabang) : '', reg = me.idRegional ? namaRef('regional', me.idRegional) : '';
    $('#topbar').insertAdjacentHTML('beforeend', '<div class="pop" role="menu"><div class="kepala-profil"><span class="av av-foto">' + Foto.isi() + '</span><span style="min-width:0"><b style="display:block;overflow:hidden;text-overflow:ellipsis">' + esc(me.nama) + '</b><small style="color:var(--teks-2);display:block;overflow:hidden;text-overflow:ellipsis">' + esc(me.email) + '</small></span></div>' +
      '<div style="padding:10px 16px;border-bottom:1px solid var(--garis);font-size:13px;color:var(--teks-2)">' + pilPeran(me.peran, me.peranLabel) + (reg ? ' · ' + esc(reg) : '') + (cab ? ' · ' + esc(cab) : '') + (kapal ? ' · KMP. ' + esc(kapal) : '') + '</div>' +
      (!me.darurat ? '<button class="menu-btn" data-aksi="foto">' + ikon('camera') + 'Ubah foto profil</button>' : '') +
      '<button class="menu-btn" data-aksi="segarkan">' + ikon('refresh') + 'Muat ulang data</button>' +
      (!me.darurat && !me.tanpaSandi ? '<button class="menu-btn" data-aksi="ganti-sandi">' + ikon('key') + 'Ganti kata sandi</button>' : '') +
      '<button class="menu-btn" data-aksi="pasang">' + ikon('install') + 'Pasang aplikasi di perangkat</button>' +
      '<button class="menu-btn" data-aksi="keluar" style="color:var(--bahaya)">' + ikon('logout') + 'Keluar</button></div>');
  },

  /* ---------------- ubah / hapus foto profil ---------------- */
  ubahFoto: function () {
    var baru = null, ada = !!(Sesi.me.foto && Foto.baca());
    var m = modal({ judul: 'Foto profil', tanpaFokus: true, isi: '<div class="foto-edit"><span class="av av-foto" id="prevFoto">' + Foto.isi() + '</span>' +
      '<p style="margin:0;color:var(--teks-2);font-size:13.5px">Foto dipotong persegi dari bagian tengah gambar. Gunakan foto wajah yang jelas.</p>' +
      '<div class="aksi-foto"><button class="btn netral" type="button" id="btnPilihFoto">' + ikon('image', 'k') + ' Pilih foto</button><button class="btn netral" type="button" id="btnKamera">' + ikon('camera', 'k') + ' Ambil foto</button>' + (ada ? '<button class="btn hantu" type="button" id="btnHapusFoto" style="color:var(--bahaya)">' + ikon('trash', 'k') + ' Hapus foto</button>' : '') + '</div>' +
      '<input type="file" id="fileFoto" accept="image/*"><input type="file" id="fileKamera" accept="image/*" capture="user"><small class="galat" id="galatFoto" hidden></small></div>',
      tombol: [{ teks: 'Batal', kelas: 'netral' }, { teks: ikon('check', 'k') + ' Simpan foto', kelas: 'primer', aksi: function (mm, btn) {
        if (!baru) { var g = $('#galatFoto', mm.badan); g.hidden = false; g.textContent = 'Pilih foto terlebih dahulu.'; return false; }
        return T('profil.foto_simpan', { data: baru }).then(function (r) {
          Sesi.me.foto = r.versi; Sesi.terapkanBoot(Sesi.boot); Foto.simpan(r.versi, baru); App.segarkanAvatar(); toast('sukses', r.pesan || 'Foto profil diperbarui.');
        });
      } }] });
    var tampilkan = function (berkas) {
      var g = $('#galatFoto', m.badan); g.hidden = true;
      Foto.olah(berkas).then(function (d) { baru = d; $('#prevFoto', m.badan).innerHTML = '<img src="' + d + '" alt="Pratinjau foto">'; }, function (er) { g.hidden = false; g.textContent = er.message; });
    };
    $('#btnPilihFoto', m.badan).onclick = function () { $('#fileFoto', m.badan).click(); };
    $('#btnKamera', m.badan).onclick = function () { $('#fileKamera', m.badan).click(); };
    $('#fileFoto', m.badan).onchange = function () { if (this.files[0]) tampilkan(this.files[0]); };
    $('#fileKamera', m.badan).onchange = function () { if (this.files[0]) tampilkan(this.files[0]); };
    var h = $('#btnHapusFoto', m.badan);
    if (h) h.onclick = function () {
      sibuk(h, T('profil.foto_hapus', {})).then(function (r) { Sesi.me.foto = ''; Sesi.terapkanBoot(Sesi.boot); Foto.hapus(); App.segarkanAvatar(); m.tutup(); toast('sukses', r.pesan || 'Foto profil dihapus.'); }, galat);
    };
  },

  /* ---------------- lonceng ---------------- */
  bukaLonceng: function () {
    if ($('.pop')) return App.tutupPop();
    $('#topbar').insertAdjacentHTML('beforeend', '<div class="pop" id="popLonceng"><header>Laporan terbaru <small style="font-weight:400;color:var(--teks-2)">bulan ini</small></header><div class="daftar"><div class="kosong" style="padding:20px">Memuat…</div></div></div>');
    Q('notif.inapp', {}, { ttl: 15000 }).then(function (d) {
      var p = $('#popLonceng'); if (!p) return;
      var terakhir = localStorage.getItem('ptp_dibaca_' + Sesi.uid) || '';
      $('.daftar', p).innerHTML = d.daftar.length ? d.daftar.map(function (x) {
        var tandaiFO = x.anomali ? 'ANOMALI' : x.boros ? 'FO BOROS' : '';
        return '<button class="item' + (x.waktu > terakhir ? ' baru' : '') + '" data-lihat="' + esc(x.id) + '"><span style="color:' + (x.anomali ? 'var(--anomali-tx)' : x.boros ? 'var(--bahaya)' : 'var(--aktif-tx)') + '">' + ikon(x.boros || x.anomali ? 'alert' : 'file') + '</span><span><b>' + esc(x.judul) + '</b><small>' + fmt.waktu(x.waktu) + ' · ' + esc(x.oleh) + (tandaiFO ? ' · ' + tandaiFO : '') + '</small></span></button>';
      }).join('') : kosong('Belum ada laporan', 'Laporan yang terkirim bulan ini akan muncul di sini.');
      if (d.daftar[0]) localStorage.setItem('ptp_dibaca_' + Sesi.uid, d.daftar[0].waktu);
      var t = $('#titikLonceng'); if (t) t.hidden = true;
      $$('[data-lihat]', p).forEach(function (b) { b.onclick = function () { App.tutupPop(); if (Sesi.boleh('laporan')) Router.ke('#/laporan/' + b.dataset.lihat); }; });
    }).catch(galat);
  },
  cekLonceng: function () {
    if (document.hidden || !Sesi.boot) return;
    Q('notif.inapp', {}, { paksa: true }).then(function (d) {
      var terakhir = localStorage.getItem('ptp_dibaca_' + Sesi.uid) || '', t = $('#titikLonceng');
      var n = d.daftar.filter(function (x) { return x.waktu > terakhir; }).length;
      if (t) { t.hidden = !n; t.textContent = n > 9 ? '9+' : String(n); }
    }).catch(function () { });
    /* Super Admin: perbarui lencana "menunggu persetujuan" tiap ±3 menit */
    if (Sesi.peran() === 'SUPER_ADMIN' && Date.now() - App._bootCek > 180000) {
      App._bootCek = Date.now();
      API.panggil('auth.boot', {}, { diam: true }).then(function (b) {
        if (hashData(b.badge || {}) !== hashData((Sesi.boot && Sesi.boot.badge) || {})) { Sesi.terapkanBoot(b); App.gambarMenu(); }
      }).catch(function () { });
    }
  },

  /* ---------------- setelah masuk: prefetch, polling, niat ---------------- */
  /* Hitung ulang semua bulan (rumus status FO berubah): loop sampai backend melapor selesai */
  hitungUlangSemua: function (o) {
    o = o || {}; var tot = { bulan: 0, laporan: 0, berubah: 0 };
    var lagi = function (dari) {
      return T('laporan.hitungulang_semua', { dari: dari || '' }, { diam: !!o.diam, batasMs: 240000 }).then(function (h) {
        tot.bulan += h.bulan; tot.laporan += h.laporan; tot.berubah += h.berubah; if (o.saat) o.saat(h, tot);
        return h.selesai || !h.terakhir || h.terakhir === dari ? tot : lagi(h.terakhir);
      });
    };
    return lagi('');
  },
  /* Super Admin: setelah pembaruan rumus, laporan lama dihitung ulang otomatis sekali (status ANOMALI/BOROS ikut diperbarui) */
  hitungUlangOtomatis: function () {
    var b = Sesi.boot; if (!b || !b.perluHitungUlang || !Sesi.me || Sesi.me.peran !== 'SUPER_ADMIN' || App._hu) return;
    App._hu = true; toast('info', 'Memperbarui status ANOMALI/BOROS laporan lama… mohon tunggu, aplikasi tetap bisa dipakai.', 6000);
    App.hitungUlangSemua({ diam: true }).then(function (tot) {
      delete Sesi.boot.perluHitungUlang; App._hu = false; Data.hapusSemua();
      toast('sukses', 'Status laporan lama diperbarui: ' + fmt.angka(tot.berubah) + ' dari ' + fmt.angka(tot.laporan) + ' laporan (' + fmt.angka(tot.bulan) + ' bulan).', 7000); Router.muatUlang(true);
    }, function (er) { App._hu = false; toast('waspada', 'Pembaruan status laporan lama belum selesai (' + er.message + '). Jalankan dari Pengaturan → Hitung ulang semua bulan.', 9000); });
  },
  setelahMasuk: function () {
    API.hangatkan('app');
    setTimeout(App.hitungUlangOtomatis, 2500);
    Foto.pastikan();
    Data.prefetch(Sesi.boot.menu.slice(0, 5).reduce(function (a, m) { var d = Halaman[m.id]; return d && d.muat ? a.concat(d.muat({})) : a; }, []));
    if (App._sudah) return; App._sudah = true;
    var niat = {};
    ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
      document.addEventListener(ev, function (e) {
        var a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a || !Sesi.boot) return;
        var id = a.getAttribute('href').slice(2).split(/[?\/]/)[0], d = Halaman[id];
        if (!d || !d.muat || Date.now() - (niat[id] || 0) < 30000) return;
        niat[id] = Date.now(); Data.prefetch(d.muat({}), true);
      }, { passive: true });
    });
    var aktifTerakhir = Date.now();
    ['click', 'keydown', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, function () { aktifTerakhir = Date.now(); }, { passive: true }); });
    var jadwal = function () { setTimeout(function () { App.cekLonceng(); jadwal(); }, Date.now() - aktifTerakhir > 120000 ? 180000 : 60000); };
    setTimeout(App.cekLonceng, 4000); jadwal();
    document.addEventListener('visibilitychange', function () { if (!document.hidden && Sesi.boot) { API.hangatkan('app'); App.cekLonceng(); } });
  },
  gantiSandi: function (wajib) {
    modal({ judul: wajib ? 'Buat kata sandi baru' : 'Ganti kata sandi', isi: (wajib ? '<div class="peringatan info">' + ikon('shield') + '<span>Demi keamanan, ganti kata sandi sementara dari admin sebelum melanjutkan.</span></div>' : '') +
      '<div class="fld"><label for="gLama">Kata sandi saat ini</label><input class="inp" id="gLama" name="lama" type="password" autocomplete="current-password"></div>' +
      '<div class="fld"><label for="gBaru">Kata sandi baru</label><input class="inp" id="gBaru" name="baru" type="password" autocomplete="new-password"><small class="bantu">Minimal 8 karakter, berisi huruf dan angka.</small></div>' +
      '<div class="fld"><label for="gUlang">Ulangi kata sandi baru</label><input class="inp" id="gUlang" name="ulang" type="password" autocomplete="new-password"></div>',
      tombol: [{ teks: 'Nanti', kelas: 'netral' }, { teks: 'Simpan', kelas: 'primer', aksi: function (m) {
        var d = nilaiForm(m.badan);
        if (d.baru !== d.ulang) { galatForm(m.badan, { ulang: 'Kata sandi baru tidak sama.' }); return false; }
        return T('auth.ganti_sandi', { lama: d.lama, baru: d.baru }).then(function (r) { Sesi.me.harusGanti = false; toast('sukses', r.pesan); });
      } }] });
  },
  pasang: function () {
    if (App.pasangPrompt) { App.pasangPrompt.prompt(); App.pasangPrompt.userChoice.then(function () { App.pasangPrompt = null; }); return; }
    modal({ judul: 'Pasang di perangkat', isi: '<p style="margin:0"><b>Android (Chrome):</b> menu ⋮ → <b>Instal aplikasi</b> / <b>Tambahkan ke layar utama</b>.</p><p style="margin:0"><b>iPhone (Safari):</b> tombol Bagikan → <b>Tambahkan ke Layar Utama</b>.</p><p style="margin:0"><b>Laptop (Chrome/Edge):</b> ikon pasang di ujung kanan kolom alamat.</p>', tombol: [{ teks: 'Mengerti', kelas: 'primer' }] });
  }
};
document.addEventListener('DOMContentLoaded', function () { App.mulai(); });
