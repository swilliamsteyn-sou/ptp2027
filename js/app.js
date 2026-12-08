/* app.js — boot aplikasi, layar masuk, kerangka (sidebar + header), lonceng, profil, PWA, prefetch, polling adaptif. */
var App = {
  pasangPrompt: null,
  mulai: function () {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(function () { });
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); App.pasangPrompt = e; });
    window.addEventListener('hashchange', function () { if (Sesi.boot) { App.tutupLaci(); Router.tampilkan(); } });
    var punyaSesi = Sesi.muat(), bootLama = punyaSesi ? Sesi.bootTersimpan() : null;
    if (punyaSesi && bootLama) {
      /* F5 / buka ulang PWA: 0 menunggu — gambar dari boot tersimpan, segarkan diam-diam */
      Sesi.terapkanBoot(bootLama); Data.pulihkanSesi(); App.tampilShell(); Router.tampilkan();
      API.panggil('auth.boot', {}, { diam: true }).then(function (b) {
        if (hashData(b) !== hashData(bootLama)) { Sesi.terapkanBoot(b); App.gambarMenu(); App.gambarHeader(); Router.segarkanDiam(); }
      }).catch(function (er) { if (er.code === 'AUTH_REQUIRED') Sesi.berakhir(er.message); });
      App.setelahMasuk();
    } else if (punyaSesi) {
      Sesi.muatBoot().then(function () { App.tampilShell(); Router.tampilkan(); App.setelahMasuk(); }, function (er) { if (er.code !== 'AUTH_REQUIRED') App.tampilMasuk(er.message); });
    } else App.tampilMasuk();
  },

  /* ---------------- layar masuk ---------------- */
  tampilMasuk: function (pesan) {
    document.title = 'Masuk — PORT TO PORT REPORT 2027';
    var konfigOk = CFG.GAS_URL && !/XXXX|TEMPEL/.test(CFG.GAS_URL);
    $('#app').innerHTML = '<div class="masuk"><section class="masuk-kiri"><div class="merek"><span class="logo">' + ikon('ship', 'b') + '</span><span>PORT TO PORT REPORT 2027</span></div>' +
      '<div><h1>Laporan armada, satu sistem terpusat.</h1><p>Catat perjalanan Port to Port saat kapal tiba, pantau BBM, air tawar, dan pelumas seluruh armada secara real-time.</p></div>' +
      '<small style="opacity:.6">PT. PELAYARAN NASIONAL · Integrated Fleet Operational Reporting</small>' +
      '<svg class="ilustrasi" viewBox="0 0 520 260" fill="none" aria-hidden="true"><path d="M0 210c40 22 80 22 120 0s80-22 120 0 80 22 120 0 80-22 120 0 40 11 40 11" stroke="rgba(255,255,255,.25)" stroke-width="4"/><path d="M0 238c40 18 80 18 120 0s80-18 120 0 80 18 120 0 80-18 120 0" stroke="rgba(255,255,255,.12)" stroke-width="4"/><path d="M110 176h300l-36 34H146z" fill="rgba(255,255,255,.14)" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><path d="M160 176v-46h170l40 46" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><path d="M190 130v-30h100v30" stroke="#fff" stroke-width="3"/><path d="M200 150h18M236 150h18M272 150h18M308 150h18" stroke="#93C5FD" stroke-width="5" stroke-linecap="round"/><path d="M240 100V62M240 62l34 14-34 12" stroke="#FCD34D" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg></section>' +
      '<section class="masuk-kanan"><form class="form-masuk" id="fMasuk" novalidate><div><h2>Masuk</h2><p class="sub">Gunakan email dan kata sandi dari admin.</p></div>' +
      (pesan ? '<div class="peringatan info">' + ikon('info') + '<span>' + esc(pesan) + '</span></div>' : '') +
      (!konfigOk ? '<div class="peringatan bahaya">' + ikon('alert') + '<span>Konfigurasi belum lengkap: isi <b>GAS_URL</b> di <code>js/config.js</code>.</span></div>' : '') +
      '<div class="fld"><label for="mEmail">Email</label><input class="inp" id="mEmail" name="email" type="email" autocomplete="username" inputmode="email" placeholder="nama@perusahaan.co.id" required></div>' +
      '<div class="fld"><label for="mSandi">Kata sandi</label><input class="inp" id="mSandi" name="sandi" type="password" autocomplete="current-password" required></div>' +
      '<button class="btn primer" type="submit" style="height:44px">' + ikon('lock', 'k') + ' Masuk</button>' +
      '<small style="color:var(--teks-2)">Lupa kata sandi? Hubungi Super Admin untuk reset. Akses darurat: nama pengguna <code>darurat</code>.</small></form></section></div>';
    var f = $('#fMasuk');
    setTimeout(function () { $('#mEmail').focus(); }, 30);
    API.hangatkan('masuk');
    f.addEventListener('submit', function (e) {
      e.preventDefault(); bersihkanGalat(f);
      var d = nilaiForm(f), btn = $('button[type=submit]', f);
      if (!d.email) return galatForm(f, { email: 'Email wajib diisi.' });
      if (!d.sandi) return galatForm(f, { sandi: 'Kata sandi wajib diisi.' });
      sibuk(btn, App.masuk(d.email, d.sandi)).catch(function (er) { galatForm(f, er.code === 'AUTH_FAILED' || er.code === 'LOCKED' ? { sandi: er.message } : {}); if (er.code !== 'AUTH_FAILED' && er.code !== 'LOCKED') galat(er); });
    });
  },
  /* Login → boot → data dashboard dalam SATU panggilan */
  masuk: function (email, sandi) {
    Data.hapusSemua();
    var muat = Halaman.dashboard.muat({});
    return T('auth.login', { email: email, sandi: sandi }, { lengkap: true, sesudah: [['auth.boot', {}]].concat(muat) }).then(function (res) {
      Sesi.simpan(res.data.token, res.data.me);
      var boot = res.sesudah && res.sesudah[0];
      var lanjut = boot && boot.ok ? Promise.resolve(Sesi.terapkanBoot(boot.data)) : Sesi.muatBoot();
      return lanjut.then(function () {
        App.tampilShell();
        if (location.hash !== '#/dashboard') history.replaceState(null, '', '#/dashboard');
        Router.tampilkan(); App.setelahMasuk();
        if (Sesi.me.harusGanti) setTimeout(function () { App.gantiSandi(true); }, 400);
      });
    });
  },
  keluar: function () { Sesi.hapus(); history.replaceState(null, '', '#/'); App.tampilMasuk('Anda telah keluar.'); },

  /* ---------------- kerangka ---------------- */
  tampilShell: function () {
    $('#app').innerHTML = '<div class="shell"><aside class="sidebar" id="sidebar" aria-label="Navigasi"><div class="merek"><span class="logo">' + ikon('ship') + '</span><span><b>PORT TO PORT</b><small>REPORT 2027</small></span></div><nav id="nav"></nav>' +
      '<div class="kaki"><span id="versi">v' + esc(Sesi.boot.versi) + '</span><button type="button" data-aksi="keluar">' + ikon('logout', 'k') + ' Keluar</button></div></aside>' +
      '<div class="utama"><header class="topbar" id="topbar"></header><main class="konten" id="konten"><div id="isi"></div></main></div></div>';
    App.gambarMenu(); App.gambarHeader();
    if (!App._klik) { $('#app').addEventListener('click', App.klikGlobal); App._klik = true; }
  },
  gambarMenu: function () {
    var grup = {}, urut = [];
    Sesi.boot.menu.forEach(function (m) { if (!grup[m.grup]) { grup[m.grup] = []; urut.push(m.grup); } grup[m.grup].push(m); });
    $('#nav').innerHTML = urut.map(function (g) { return '<div class="grup"><p>' + esc(g) + '</p>' + grup[g].map(function (m) { return '<a href="#/' + m.id + '" data-menu="' + m.id + '">' + ikon(m.ikon) + '<span>' + esc(m.label) + '</span></a>'; }).join('') + '</div>'; }).join('');
    if (Router.kini) App.tandaiMenu(Router.kini.id);
  },
  gambarHeader: function () {
    var me = Sesi.me, inisial = (me.nama || '?').split(/\s+/).map(function (x) { return x[0]; }).slice(0, 2).join('').toUpperCase();
    $('#topbar').innerHTML = '<div class="kiri"><button class="btn-ikon" id="btnMenu" type="button" data-aksi="laci" aria-label="Buka navigasi">' + ikon('menu') + '</button><span class="perusahaan">' + esc(Sesi.boot.setelan.NAMA_PERUSAHAAN || '') + '</span></div>' +
      '<div class="kanan"><button class="btn-ikon" type="button" data-aksi="lonceng" aria-label="Notifikasi">' + ikon('bell') + '<span class="titik-merah" id="titikLonceng" hidden></span></button>' +
      '<button class="profil" type="button" data-aksi="profil" aria-label="Menu profil"><span class="av">' + esc(inisial) + '</span><span class="nm"><b>' + esc(me.nama) + '</b>' + pilPeran(me.peran, me.peranLabel) + '</span>' + ikon('chevD', 'k') + '</button></div>';
  },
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
    if (a === 'ganti-sandi') { App.tutupPop(); App.gantiSandi(false); }
    if (a === 'pasang') { App.tutupPop(); App.pasang(); }
    if (a === 'segarkan') { App.tutupPop(); Router.muatUlang(true); toast('info', 'Data dimuat ulang dari server.'); }
  },
  menuProfil: function () {
    if ($('.pop')) return App.tutupPop();
    var me = Sesi.me, kapal = me.idKapal ? namaRef('kapal', me.idKapal) : '', cab = me.idCabang ? namaRef('cabang', me.idCabang) : '', reg = me.idRegional ? namaRef('regional', me.idRegional) : '';
    $('#topbar').insertAdjacentHTML('beforeend', '<div class="pop" role="menu"><header><span>' + esc(me.nama) + '<br><small style="font-weight:400;color:var(--teks-2)">' + esc(me.email) + '</small></span></header>' +
      '<div style="padding:10px 16px;border-bottom:1px solid var(--garis);font-size:13px;color:var(--teks-2)">' + pilPeran(me.peran, me.peranLabel) + (reg ? ' · ' + esc(reg) : '') + (cab ? ' · ' + esc(cab) : '') + (kapal ? ' · KMP. ' + esc(kapal) : '') + '</div>' +
      '<button class="menu-btn" data-aksi="segarkan">' + ikon('refresh') + 'Muat ulang data</button>' +
      (!me.darurat ? '<button class="menu-btn" data-aksi="ganti-sandi">' + ikon('key') + 'Ganti kata sandi</button>' : '') +
      '<button class="menu-btn" data-aksi="pasang">' + ikon('install') + 'Pasang aplikasi di perangkat</button>' +
      '<button class="menu-btn" data-aksi="keluar" style="color:var(--bahaya)">' + ikon('logout') + 'Keluar</button></div>');
  },
  /* ---------------- lonceng ---------------- */
  bukaLonceng: function () {
    if ($('.pop')) return App.tutupPop();
    $('#topbar').insertAdjacentHTML('beforeend', '<div class="pop" id="popLonceng"><header>Laporan terbaru <small style="font-weight:400;color:var(--teks-2)">bulan ini</small></header><div class="daftar"><div class="kosong" style="padding:20px">Memuat…</div></div></div>');
    Q('notif.inapp', {}, { ttl: 15000 }).then(function (d) {
      var p = $('#popLonceng'); if (!p) return;
      var terakhir = localStorage.getItem('ptp_dibaca_' + Sesi.uid) || '';
      $('.daftar', p).innerHTML = d.daftar.length ? d.daftar.map(function (x) {
        return '<button class="item' + (x.waktu > terakhir ? ' baru' : '') + '" data-lihat="' + esc(x.id) + '"><span style="color:' + (x.boros ? 'var(--bahaya)' : 'var(--aktif)') + '">' + ikon(x.boros ? 'alert' : 'file') + '</span><span><b>' + esc(x.judul) + '</b><small>' + fmt.waktu(x.waktu) + ' · ' + esc(x.oleh) + (x.boros ? ' · FO BOROS' : '') + '</small></span></button>';
      }).join('') : kosong('Belum ada laporan', 'Laporan yang terkirim bulan ini akan muncul di sini.');
      if (d.daftar[0]) localStorage.setItem('ptp_dibaca_' + Sesi.uid, d.daftar[0].waktu);
      $('#titikLonceng').hidden = true;
      $$('[data-lihat]', p).forEach(function (b) { b.onclick = function () { App.tutupPop(); Router.ke('#/laporan/' + b.dataset.lihat); }; });
    }).catch(galat);
  },
  cekLonceng: function () {
    if (document.hidden || !Sesi.boot) return;
    Q('notif.inapp', {}, { paksa: true }).then(function (d) {
      var terakhir = localStorage.getItem('ptp_dibaca_' + Sesi.uid) || '', t = $('#titikLonceng');
      if (t) t.hidden = !(d.daftar[0] && d.daftar[0].waktu > terakhir);
    }).catch(function () { });
  },
  /* ---------------- setelah masuk: prefetch, polling, niat ---------------- */
  setelahMasuk: function () {
    if (App._sudah) return; App._sudah = true;
    API.hangatkan('app');
    Data.prefetch(Sesi.boot.menu.slice(0, 5).reduce(function (a, m) { var d = Halaman[m.id]; return d && d.muat ? a.concat(d.muat({})) : a; }, []));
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
