/* Halaman User & Hak Akses — kelola pengguna, peran, cakupan, reset sandi, matriks hak akses. */
var PERAN_OPSI = [{ id: 'SUPER_ADMIN', nama: 'Super Admin' }, { id: 'ADMIN_REGIONAL', nama: 'Admin Regional' }, { id: 'ADMIN_CABANG', nama: 'Admin Cabang' }, { id: 'KAPAL', nama: 'Kapal' }];
Router.daftar('pengguna', {
  judul: 'User & Hak Akses', kerangka: 'tabel',
  muat: function () { return [['user.list', {}], ['akses.get', {}]]; },
  render: function (ctx) {
    var st = ctx.st, self = this;
    return Promise.all([Q('user.list', {}), Q('akses.get', {})]).then(function (h) {
      if (ctx.basi()) return;
      var rows = h[0], akses = h[1];
      var menunggu = rows.filter(function (u) { return u.status === 'MENUNGGU'; }).sort(function (a, b) { return String(a.dibuat).localeCompare(String(b.dibuat)); });
      var q = (st.q || '').toLowerCase(), daftar = rows.filter(function (u) { return u.status !== 'MENUNGGU' && (!st.peran || u.peran === st.peran) && (!st.status || (st.status === 'DITOLAK' ? u.status === 'DITOLAK' : u.status !== 'DITOLAK')) && (!q || (u.nama + ' ' + u.email).toLowerCase().indexOf(q) > -1); });
      var cakupan = function (u) { return u.peran === 'SUPER_ADMIN' ? 'Global' : u.peran === 'ADMIN_REGIONAL' ? namaRef('regional', u.idRegional) : u.peran === 'ADMIN_CABANG' ? 'Cabang ' + namaRef('cabang', u.idCabang) : 'KMP. ' + namaRef('kapal', u.idKapal); };
      var html = '<div class="kepala"><div><h1>User & Hak Akses</h1><p>Akun masuk aplikasi beserta peran dan cakupan datanya.</p></div><div class="aksi"><button class="btn primer" data-aksi="tambah">' + ikon('plus', 'k') + 'Tambah Pengguna</button></div></div>';
      if (menunggu.length) html += '<section class="kartu menunggu" style="margin-bottom:16px"><div class="kk tanpa-garis"><h2>' + ikon('usercheck') + 'Menunggu Persetujuan</h2><span class="pil waspada">' + menunggu.length + ' pendaftar</span></div><div class="ki" style="display:grid;gap:10px">' +
        menunggu.map(function (u) {
          return '<div class="menunggu-baris"><div class="isi"><b>' + esc(u.nama) + '</b> ' + pilPeran(u.peran, (PERAN_OPSI.filter(function (p) { return p.id === u.peran; })[0] || {}).nama) +
            '<div class="sub-sel">' + esc(u.email) + (u.google ? ' · <b>akun Google</b>' : '') + (u.noWA ? ' · ' + esc(u.noWA) : '') + '</div><div class="sub-sel">' + esc(cakupan(u)) + ' · mendaftar ' + fmt.waktu(u.dibuat) + '</div></div>' +
            '<div class="aksi"><button class="btn primer kecil" data-setuju="' + esc(u.id) + '">' + ikon('check', 'k') + 'Setujui</button><button class="btn garis kecil" data-tolak="' + esc(u.id) + '" style="color:var(--bahaya)">' + ikon('xc', 'k') + 'Tolak</button></div></div>';
        }).join('') + '</div></section>';
      html += '<div class="grid g-pengguna"><section class="kartu"><div class="filter"><div class="fld lebar"><label>Cari</label><div class="cari">' + ikon('search', 'k') + '<input class="inp" data-f="q" type="search" placeholder="Nama atau email…" value="' + esc(st.q || '') + '"></div></div>' +
        '<div class="fld"><label>Peran</label><select class="inp" data-f="peran">' + opsi(PERAN_OPSI, st.peran, 'Semua peran') + '</select></div>' +
        '<div class="fld"><label>Status akun</label><select class="inp" data-f="status"><option value="">Aktif &amp; nonaktif</option><option value="DITOLAK"' + (st.status === 'DITOLAK' ? ' selected' : '') + '>Pendaftaran ditolak</option></select></div></div>' +
        (daftar.length ? '<div class="tblwrap beku"><table class="tbl"><thead><tr><th>Pengguna</th><th>Peran</th><th>Cakupan</th><th>No. WA</th><th>Terakhir masuk</th><th>Status</th><th></th></tr></thead><tbody>' +
          daftar.map(function (u) {
            return '<tr><td class="utama-sel">' + esc(u.nama) + '<div class="sub-sel">' + esc(u.email) + (u.google ? ' · Google' : '') + '</div></td><td>' + pilPeran(u.peran, (PERAN_OPSI.filter(function (p) { return p.id === u.peran; })[0] || {}).nama) + '</td><td>' + esc(cakupan(u)) + '</td>' +
              '<td class="num">' + esc(u.noWA || '-') + '</td><td class="num">' + (u.terakhirMasuk ? fmt.waktu(u.terakhirMasuk) : '<span class="sub-sel">belum pernah</span>') + (u.harusGanti ? '<div class="sub-sel">sandi sementara</div>' : '') + '</td>' +
              '<td>' + (u.status === 'DITOLAK' ? '<span class="pil bahaya">Ditolak</span>' : '<label class="saklar" title="' + (u.aktif ? 'Nonaktifkan' : 'Aktifkan') + '"><input type="checkbox" data-status="' + esc(u.id) + '"' + (u.aktif ? ' checked' : '') + '><span class="sub-sel">' + (u.aktif ? 'Aktif' : 'Nonaktif') + '</span></label>') + '</td>' +
              '<td class="aksi"><button class="btn-aksi" data-ubah="' + esc(u.id) + '" title="Ubah">' + ikon('pencil', 'k') + '</button><button class="btn-aksi" data-reset="' + esc(u.id) + '" title="Reset kata sandi">' + ikon('key', 'k') + '</button></td></tr>';
          }).join('') + '</tbody></table></div><div class="paging"><span>' + daftar.length + ' dari ' + rows.length + ' pengguna</span></div>'
          : kosong('Belum ada pengguna', 'Tambahkan admin cabang, admin regional, atau petugas kapal.', '<button class="btn primer" data-aksi="tambah">' + ikon('plus') + 'Tambah pengguna</button>')) + '</section>' + self.matriks(akses) + '</div>';
      ctx.el.innerHTML = html;
      ctx.on('change', 'select[data-f]', function (e, t) { st[t.dataset.f] = t.value; Router.tampilkan({ diam: true }); });
      ctx.on('input', 'input[data-f="q"]', debounce(function (e) { st.q = e.target.value; Router.tampilkan({ diam: true }).then(function () { var i = $('input[data-f="q"]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }); }, 250));
      ctx.aksi('tambah', function () { self.form(null); });
      ctx.on('click', '[data-ubah]', function (e, t) { self.form(rows.filter(function (u) { return u.id === t.dataset.ubah; })[0]); });
      ctx.on('click', '[data-reset]', function (e, t) {
        var u = rows.filter(function (x) { return x.id === t.dataset.reset; })[0];
        konfirmasi({ judul: 'Reset kata sandi ' + u.nama + '?', pesan: 'Kata sandi sementara baru dibuat dan semua sesi ' + esc(u.nama) + ' diakhiri.', ok: 'Reset' }).then(function (k) { if (k) T('user.reset_sandi', { id: u.id }).then(function (x) { self.tampilSandi(u.email, x.sandiSementara, x.pesan); }, galat); });
      });
      var putuskan = function (id, setuju) {
        var u = rows.filter(function (x) { return x.id === id; })[0];
        var jalan = function (catatan) {
          return T('user.persetujuan', { id: u.id, keputusan: setuju ? 'SETUJU' : 'TOLAK', catatan: catatan || '' }).then(function (x) {
            if (Sesi.boot && Sesi.boot.badge) { Sesi.boot.badge.pengguna = Math.max(0, (Number(Sesi.boot.badge.pengguna) || 0) - 1); Sesi.terapkanBoot(Sesi.boot); App.gambarMenu(); }
            toast('sukses', x.pesan); Router.muatUlang();
          }, galat);
        };
        if (setuju) konfirmasi({ judul: 'Setujui ' + u.nama + '?', pesan: 'Akun <b>' + esc(u.email) + '</b> sebagai ' + esc((PERAN_OPSI.filter(function (p) { return p.id === u.peran; })[0] || {}).nama) + ' (' + esc(cakupan(u)) + ') langsung dapat dipakai masuk. Pemohon diberi tahu lewat WA/email bila notifikasi aktif.', ok: 'Setujui' }).then(function (k) { if (k) jalan(''); });
        else konfirmasi({ judul: 'Tolak pendaftaran ' + u.nama + '?', pesan: 'Pendaftar tidak dapat masuk. Tuliskan alasannya agar jelas bagi pemohon.', ok: 'Tolak', bahaya: true, alasan: true }).then(function (k) { if (k) jalan(k.alasan); });
      };
      ctx.on('click', '[data-setuju]', function (e, t) { putuskan(t.dataset.setuju, true); });
      ctx.on('click', '[data-tolak]', function (e, t) { putuskan(t.dataset.tolak, false); });
      self.aturAkses(ctx, akses);
      ctx.on('change', '[data-status]', function (e, t) {
        T('user.status', { id: t.dataset.status, aktif: t.checked }).then(function (x) { toast('sukses', x.pesan); Router.muatUlang(); }, function (er) { t.checked = !t.checked; galat(er); });
      });
    });
  },
  matriks: function (akses) {
    var peran = akses.peran, menu = akses.menu, hak = akses.matriks;
    var deskripsi = { dashboard: 'Ringkasan, grafik, dan laporan terbaru', entry: 'Mengisi laporan Port to Port', laporan: 'Daftar, detail, dan unduh laporan', monitoring: 'Kepatuhan kapal dan rekap pelaporan' };
    var kepala = '<tr><th>Menu</th><th class="tengah">Super Admin</th>' + peran.map(function (p) { return '<th class="tengah">' + esc(p.label) + '</th>'; }).join('') + '</tr>';
    var baris = menu.map(function (m) {
      return '<tr><td class="utama-sel">' + esc(m.label) + '<div class="sub-sel">' + esc(deskripsi[m.id] || '') + '</div></td>' +
        '<td class="tengah"><span class="pil sukses" title="Super Admin selalu memiliki semua menu">' + ikon('check', 'k') + '</span></td>' +
        peran.map(function (p) { return '<td class="tengah"><label class="saklar" title="' + esc(m.label + ' untuk ' + p.label) + '"><input type="checkbox" data-hak="' + p.id + '|' + m.id + '"' + (hak[p.id] && hak[p.id][m.id] ? ' checked' : '') + ' aria-label="' + esc(m.label + ' untuk ' + p.label) + '"></label></td>'; }).join('') + '</tr>';
    }).join('');
    return '<section class="kartu" id="kartuAkses"><div class="kk"><h2>' + ikon('shield') + 'Hak Akses Menu</h2><span class="pil info">Diatur Super Admin</span></div>' +
      '<div class="tblwrap"><table class="tbl ringkas matriks hak-menu"><thead>' + kepala + '</thead><tbody>' + baris + '</tbody></table></div>' +
      '<div class="aksi-akses"><p class="sub-sel" style="margin:0;flex:1 1 220px">Menu yang dimatikan tidak tampil dan ditolak server untuk peran itu. Setiap peran harus punya minimal satu menu. Pengguna yang sedang masuk melihat perubahan setelah memuat ulang halaman.</p>' +
      '<div class="row-aksi"><button class="btn netral kecil" data-akses="batal" disabled>Batalkan</button><button class="btn primer kecil" data-akses="simpan" disabled>' + ikon('check', 'k') + 'Simpan hak akses</button></div></div>' +
      '<p style="margin:0;padding:12px 16px;border-top:1px solid var(--garis);font-size:12px;color:var(--teks-2)">Cakupan data tetap mengikuti peran: Admin Regional hanya regionalnya, Admin Cabang hanya cabangnya, Kapal hanya kapalnya. Laporan terkirim terkunci bagi pengguna Kapal. Master Data, pengguna, audit log, dan pengaturan khusus Super Admin (Master Kapal juga untuk Admin Regional/Cabang).</p></section>';
  },
  aturAkses: function (ctx, akses) {
    var kartu = $('#kartuAkses', ctx.el); if (!kartu) return;
    var bSimpan = $('[data-akses=simpan]', kartu), bBatal = $('[data-akses=batal]', kartu);
    var baca = function () { var m = {}; akses.peran.forEach(function (p) { m[p.id] = {}; }); $$('[data-hak]', kartu).forEach(function (c) { var k = c.dataset.hak.split('|'); m[k[0]][k[1]] = c.checked; }); return m; };
    var berubah = function () { var m = baca(); return akses.peran.some(function (p) { return akses.menu.some(function (x) { return !!(akses.matriks[p.id] && akses.matriks[p.id][x.id]) !== m[p.id][x.id]; }); }); };
    var segarkan = function () { var b = berubah(); bSimpan.disabled = !b; bBatal.disabled = !b; };
    ctx.on('change', '[data-hak]', function (e, t) {
      var p = t.dataset.hak.split('|')[0];
      if (!$$('[data-hak^="' + p + '|"]', kartu).some(function (c) { return c.checked; })) { t.checked = true; toast('waspada', 'Setiap peran harus punya minimal satu menu aktif.'); }
      segarkan();
    });
    ctx.on('click', '[data-akses=batal]', function () { $$('[data-hak]', kartu).forEach(function (c) { var k = c.dataset.hak.split('|'); c.checked = !!(akses.matriks[k[0]] && akses.matriks[k[0]][k[1]]); }); segarkan(); });
    ctx.on('click', '[data-akses=simpan]', function () {
      var m = baca();
      var mati = []; akses.peran.forEach(function (p) { akses.menu.forEach(function (x) { if (akses.matriks[p.id][x.id] && !m[p.id][x.id]) mati.push(p.label + ': ' + x.label); }); });
      var jalan = function () {
        bSimpan.disabled = true;
        return T('akses.simpan', { matriks: m }).then(function (x) { toast('sukses', x.pesan); Router.muatUlang(); }, function (er) { segarkan(); galat(er); });
      };
      if (!mati.length) return jalan();
      konfirmasi({ judul: 'Matikan menu untuk peran ini?', pesan: 'Menu berikut tidak akan tampil dan ditolak server:<br><b>' + mati.map(esc).join('<br>') + '</b>', ok: 'Ya, simpan', bahaya: true }).then(function (k) { if (k) jalan(); });
    });
  },
  form: function (u) {
    u = u || { peran: 'KAPAL' }; var self = this;
    var isi = '<div class="g-form"><div class="fld"><label for="u_nama">Nama <span class="wajib">*</span></label><input class="inp" id="u_nama" name="nama" value="' + esc(u.nama || '') + '"></div>' +
      '<div class="fld"><label for="u_email">Email <span class="wajib">*</span></label><input class="inp" id="u_email" name="email" type="email" value="' + esc(u.email || '') + '"><small class="bantu">Dipakai untuk masuk aplikasi.</small></div>' +
      '<div class="fld"><label for="u_peran">Peran <span class="wajib">*</span></label><select class="inp" id="u_peran" name="peran">' + opsi(PERAN_OPSI, u.peran) + '</select></div>' +
      '<div class="fld"><label for="u_noWA">No. WhatsApp</label><input class="inp" id="u_noWA" name="noWA" inputmode="tel" placeholder="0812xxxxxxx" value="' + esc(u.noWA || '') + '"><small class="bantu">Untuk notifikasi WA (opsional).</small></div>' +
      '<div class="fld" data-cak="ADMIN_REGIONAL"><label for="u_reg">Regional <span class="wajib">*</span></label><select class="inp" id="u_reg" name="idRegional">' + opsi(ref('regional'), u.idRegional, 'Pilih regional') + '</select></div>' +
      '<div class="fld" data-cak="ADMIN_CABANG"><label for="u_cab">Cabang <span class="wajib">*</span></label><select class="inp" id="u_cab" name="idCabang">' + opsi(ref('cabang'), u.idCabang, 'Pilih cabang') + '</select></div>' +
      '<div class="fld" data-cak="KAPAL"><label for="u_kap">Kapal <span class="wajib">*</span></label><select class="inp" id="u_kap" name="idKapal">' + opsi(ref('kapal').map(function (k) { return { id: k.id, nama: 'KMP. ' + k.nama + ' (' + namaRef('cabang', k.idCabang) + ')' }; }), u.idKapal, 'Pilih kapal') + '</select></div></div>' +
      (!u.id ? '<div class="peringatan info">' + ikon('key') + '<span>Kata sandi sementara dibuat otomatis dan tampil sekali setelah disimpan. Pengguna wajib menggantinya saat masuk pertama.</span></div>' : '');
    modal({ judul: u.id ? 'Ubah pengguna' : 'Tambah pengguna', isi: isi, lebar: true, saatBuka: function (m) {
      var atur = function () { var p = $('[name=peran]', m.badan).value; $$('[data-cak]', m.badan).forEach(function (e) { e.hidden = e.dataset.cak !== p; }); };
      $('[name=peran]', m.badan).addEventListener('change', atur); atur();
    }, tombol: [{ teks: 'Batal', kelas: 'netral' }, { teks: 'Simpan', kelas: 'primer', aksi: function (m) {
      var d = nilaiForm(m.badan); d.id = u.id;
      return T('user.simpan', { data: d }).then(function (x) { Router.muatUlang(); if (x.sandiSementara) self.tampilSandi(d.email, x.sandiSementara, x.pesan); else toast('sukses', x.pesan); });
    } }] });
  },
  tampilSandi: function (email, sandi, pesan) {
    modal({ judul: 'Kata sandi sementara', tanpaFokus: true, isi: '<div class="peringatan waspada">' + ikon('alert') + '<span>' + esc(pesan) + '</span></div><dl class="dl"><div><dt>Email</dt><dd>' + esc(email) + '</dd></div><div><dt>Kata sandi</dt><dd class="mono" style="font-size:16px">' + esc(sandi) + '</dd></div></dl>',
      tombol: [{ teks: ikon('file', 'k') + 'Salin', kelas: 'netral', aksi: function () { try { navigator.clipboard.writeText('Email: ' + email + '\nKata sandi: ' + sandi); toast('sukses', 'Tersalin.'); } catch (e) { } return false; } }, { teks: 'Sudah dicatat', kelas: 'primer' }] });
  }
});
