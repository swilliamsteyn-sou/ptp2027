/* Halaman sistem (Super Admin): Audit Log, Pengaturan (umum, migrasi data, sistem), Notifikasi WA & CRM. */
function tabBar(aktif, daftar) { return '<div class="tab" role="tablist">' + daftar.map(function (t) { return '<button type="button" role="tab" data-tab="' + t[0] + '"' + (aktif === t[0] ? ' class="aktif" aria-selected="true"' : '') + '>' + ikon(t[2], 'k') + t[1] + '</button>'; }).join('') + '</div>'; }

/* ======================= AUDIT LOG ======================= */
Router.daftar('audit', {
  judul: 'Audit Log', kerangka: 'tabel',
  muat: function () { var s = HST.audit || {}; return [['audit.list', { tahun: s.tahun || periodeKini().slice(0, 4), aksi: s.aksi || '', q: s.q || '', hal: s.hal || 1 }]]; },
  render: function (ctx) {
    var st = ctx.st, p = this.muat()[0][1];
    return Q('audit.list', p).then(function (d) {
      if (ctx.basi()) return;
      var th = +periodeKini().slice(0, 4), warnaAksi = function (a) { return /HAPUS|NONAKTIF|RESET|RAHASIA|BLAST_STOP|TOLAK/.test(a) ? 'bahaya' : /KOREKSI|UBAH|HITUNG_ULANG/.test(a) ? 'waspada' : /LOGIN|LOGOUT/.test(a) ? 'info' : 'sukses'; };
      var html = '<div class="kepala"><div><h1>Audit Log</h1><p>Jejak login, koreksi, penghapusan, dan perubahan data. Nilai rahasia selalu disamarkan.</p></div></div><section class="kartu"><div class="filter">' +
        '<div class="fld"><label>Tahun</label><select class="inp" data-f="tahun">' + [th, th - 1, th - 2].map(function (y) { return '<option' + (String(y) === String(p.tahun) ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></div>' +
        '<div class="fld"><label>Aksi</label><select class="inp" data-f="aksi"><option value="">Semua aksi</option>' + d.daftarAksi.map(function (a) { return '<option' + (a === p.aksi ? ' selected' : '') + '>' + esc(a) + '</option>'; }).join('') + '</select></div>' +
        '<div class="fld lebar"><label>Cari</label><div class="cari">' + ikon('search', 'k') + '<input class="inp" data-f="q" type="search" placeholder="Nama, objek, ringkasan…" value="' + esc(p.q) + '"></div></div></div>' +
        (d.rows.length ? '<div class="tblwrap beku"><table class="tbl"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Objek</th><th>Ringkasan</th><th></th></tr></thead><tbody>' +
          d.rows.map(function (r, i) {
            return '<tr><td class="num">' + fmt.waktu(r.waktu) + '</td><td class="utama-sel">' + esc(r.nama) + '<div>' + pilPeran(r.peran) + '</div></td><td><span class="pil ' + warnaAksi(r.aksi) + '">' + esc(r.aksi) + '</span></td><td>' + esc(r.objek) + '<div class="sub-sel mono">' + esc(r.idObjek) + '</div></td><td>' + esc(r.ringkasan) + '</td>' +
              '<td class="aksi">' + (r.detail ? '<button class="btn-aksi" data-detail="' + i + '" title="Lihat detail">' + ikon('eye', 'k') + '</button>' : '') + '</td></tr>' + (r.detail ? '<tr hidden data-baris="' + i + '"><td colspan="6">' + diffHtml(r.detail) + '</td></tr>' : '');
          }).join('') + '</tbody></table></div>' + paging(d.total, d.hal, d.per) : kosong('Belum ada catatan', 'Aktivitas akan tercatat otomatis.'));
      ctx.el.innerHTML = html + '</section>';
      ctx.on('change', 'select[data-f]', function (e, t) { st[t.dataset.f] = t.value; st.hal = 1; Router.tampilkan({ redup: true }); });
      ctx.on('input', 'input[data-f="q"]', debounce(function (e) { st.q = e.target.value.trim(); st.hal = 1; Router.tampilkan({ redup: true }); }, 400));
      ctx.on('click', '[data-hal]', function (e, t) { st.hal = +t.dataset.hal; Router.tampilkan({ redup: true }); });
      ctx.on('click', '[data-detail]', function (e, t) { var b = $('[data-baris="' + t.dataset.detail + '"]', ctx.el); b.hidden = !b.hidden; });
    });
  }
});
function diffHtml(detail) {
  var d; try { d = JSON.parse(detail); } catch (e) { return '<div class="diff">' + esc(detail) + '</div>'; }
  var s = d.sebelum || {}, n = d.sesudah || {}, kunci = Object.keys(n).length ? Object.keys(n) : Object.keys(s), baris = [];
  if (d.alasan) baris.push('Alasan: ' + esc(d.alasan));
  kunci.forEach(function (k) {
    if (/^(diubah|dibuat|__)/.test(k)) return;
    if (s[k] !== undefined && String(s[k]) !== String(n[k])) baris.push('<span class="min">- ' + esc(k) + ': ' + esc(s[k]) + '</span>');
    if (n[k] !== undefined && String(s[k]) !== String(n[k])) baris.push('<span class="plus">+ ' + esc(k) + ': ' + esc(n[k]) + '</span>');
  });
  return '<div class="diff">' + (baris.length ? baris.join('\n') : esc(JSON.stringify(d, null, 1))) + '</div>';
}

/* ======================= PENGATURAN ======================= */
Router.daftar('pengaturan', {
  judul: 'Pengaturan', kerangka: 'form',
  muat: function () { return [['setelan.get', {}]]; },
  render: function (ctx) {
    var st = ctx.st, self = this; st.tab = st.tab || 'umum';
    return Promise.all([Q('setelan.get', {}), st.tab === 'fleetiq' ? Q('fleetiq.status', {}) : st.tab === 'google' ? Q('auth.konfig', {}, { ttl: 0 }) : null]).then(function (hs) {
      var d = hs[0], fq = hs[1];
      if (ctx.basi()) return;
      var html = '<div class="kepala"><div><h1>Pengaturan</h1><p>Pengaturan umum, parameter perhitungan, migrasi data lama, dan informasi sistem.</p></div></div>' +
        tabBar(st.tab, [['umum', 'Umum & Parameter', 'settings'], ['migrasi', 'Migrasi Data Lama', 'database'], ['google', 'Login Google', 'usercheck'], ['fleetiq', 'Integrasi FleetIQ', 'send'], ['sistem', 'Sistem', 'shield']]);
      if (st.tab === 'umum') html += self.umum(d); else if (st.tab === 'migrasi') html += self.migrasi(st); else if (st.tab === 'fleetiq') html += self.fleetiq(fq); else if (st.tab === 'google') html += self.google(fq); else html += self.sistem(d);
      ctx.el.innerHTML = html;
      ctx.on('click', '[data-tab]', function (e, t) { st.tab = t.dataset.tab; Router.tampilkan({ diam: true }); });
      ctx.aksi('simpan-umum', function (b) {
        var f = $('#fUmum', ctx.el), v = nilaiForm(f); bersihkanGalat(f);
        sibuk(b, T('setelan.simpan', { data: v })).then(function (x) { toast('sukses', x.pesan); Sesi.muatBoot().then(function () { App.gambarHeader(); }); }, function (er) { if (er.fields) galatForm(f, er.fields); galat(er); });
      });
      ctx.aksi('cache', function (b) { sibuk(b, T('sistem.cache', {})).then(function (x) { toast('sukses', x.pesan); Router.muatUlang(true); }, galat); });
      ctx.aksi('hitung-ulang', function (b) { self.jalankanHitungUlang(ctx, b); });
      ctx.aksi('hitung-ulang-semua', function (b) { self.hitungUlangSemua(ctx, b); });
      ctx.aksi('pindai', function (b) { self.pindai(ctx, b); });
      ctx.aksi('impor', function (b) { self.impor(ctx, b); });
      var simpanGoogle = function (b, v) {
        sibuk(b, T('rahasia.simpan', { kunci: 'GOOGLE_CLIENT_ID', nilai: v })).then(function () { Google._cek = 0; try { localStorage.setItem('ptp_gcid', v === '__HAPUS__' ? '' : v); } catch (e) { } toast('sukses', v === '__HAPUS__' ? 'Login Google dimatikan.' : 'Client ID tersimpan. Tombol Google kini tampil di layar masuk.'); Router.tampilkan({ diam: true }); }, galat);
      };
      ctx.aksi('google-simpan', function (b) {
        var v = $('#gCid', ctx.el).value.trim(); if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(v)) return toast('waspada', 'Client ID harus berakhiran .apps.googleusercontent.com');
        simpanGoogle(b, v);
      });
      ctx.aksi('google-hapus', function (b) { konfirmasi({ judul: 'Matikan login Google?', pesan: 'Kru yang mendaftar dengan Google tidak dapat masuk sampai Client ID diisi lagi.', ok: 'Matikan', bahaya: true }).then(function (k) { if (k) simpanGoogle(b, '__HAPUS__'); }); });
      ctx.aksi('fq-simpan', function (b) {
        var url = $('#fqUrl', ctx.el).value.trim(), key = $('#fqKey', ctx.el).value.trim();
        if (url && !/^https:\/\/\S+$/.test(url)) return toast('waspada', 'Alamat endpoint harus diawali https://');
        if (!url && !key) return toast('info', 'Tidak ada perubahan.');
        sibuk(b, T('rahasia.simpan', { kunci: 'FLEETIQ_URL', nilai: url }).then(function () { return T('rahasia.simpan', { kunci: 'FLEETIQ_API_KEY', nilai: key }); }))
          .then(function () { toast('sukses', 'Pengaturan FleetIQ tersimpan aman di Script Properties.'); Router.tampilkan({ diam: true }); }, galat);
      });
      ctx.aksi('fq-kirim', function (b) { sibuk(b, T('fleetiq.kirim', {})).then(function (x) { toast(x.gagal ? 'waspada' : 'sukses', 'Terkirim ' + x.terkirim + ', gagal ' + x.gagal + '.'); Router.tampilkan({ diam: true }); }, galat); });
    });
  },
  google: function (d) {
    var id = (d && d.googleClientId) || '', alamat = Google.alamatBalik();
    return '<section class="kartu"><div class="kk"><h3>' + ikon('usercheck') + ' Login Google untuk akun Kapal</h3></div><div class="ki" style="display:grid;gap:14px">' +
      '<div class="peringatan ' + (id ? 'sukses' : 'info') + '">' + ikon(id ? 'checkc' : 'info') + '<span>' + (id ? 'Aktif. Kru dapat mendaftar dan masuk dengan akun Google. Pendaftar baru muncul di User & Hak Akses → Menunggu Persetujuan.' : 'Belum aktif. Isi Client ID dari Google Cloud agar tombol Google tampil di layar masuk.') + '</span></div>' +
      '<div class="fld"><label for="gCid">Client ID</label><input class="inp" id="gCid" autocomplete="off" spellcheck="false" placeholder="1234567890-abc….apps.googleusercontent.com" value="' + esc(id) + '"><small class="bantu">Bukan rahasia. Jangan menempelkan Client secret di sini.</small></div>' +
      '<div class="fld"><label for="gAlamat">Authorized redirect URI (isi persis di Google Cloud)</label><input class="inp mono" id="gAlamat" readonly value="' + esc(alamat) + '" onfocus="this.select()"><small class="bantu">Google Auth Platform → Clients → Web application → Authorized redirect URIs. Garis miring di akhir harus ikut.</small></div>' +
      '<div class="bilah-aksi"><button class="btn primer" data-aksi="google-simpan">' + ikon('save', 'k') + 'Simpan</button>' + (id ? '<button class="btn garis" data-aksi="google-hapus">Matikan</button>' : '') + '</div></div></section>';
  },
  fleetiq: function (f) {
    f = f || { siap: false, url: {}, key: {}, hitung: {}, terbaru: [] };
    var h = f.hitung || {}, mini = function (l, n) { return '<div class="kartu mini"><small>' + l + '</small><b>' + fmt.angka(n || 0) + '</b></div>'; };
    return '<section class="kartu"><div class="kk"><h3>' + ikon('send') + ' Integrasi FleetIQ (Near Miss)</h3></div><div class="ki" style="display:grid;gap:14px">' +
      '<div class="peringatan ' + (f.siap ? 'sukses' : 'info') + '">' + ikon(f.siap ? 'checkc' : 'info') + '<span>' + (f.siap ? 'Tersambung. Near Miss dari laporan terkirim dikirim otomatis ke FleetIQ setiap menit.' :
        'Belum tersambung. Near Miss tetap tersimpan di aplikasi dan menunggu di antrean. Isi alamat endpoint dan API key dari FleetIQ di bawah, maka antrean terkirim otomatis.') + '</span></div>' +
      '<div class="strip">' + mini('Menunggu dikirim', h.ANTRI) + mini('Terkirim ke FleetIQ', h.TERKIRIM) + mini('Gagal (dicoba ulang)', h.GAGAL) + mini('Masih draft', h.DRAFT) + '</div>' +
      '<div class="g-form"><div class="fld"><label for="fqUrl">Alamat endpoint API FleetIQ</label><input class="inp" id="fqUrl" autocomplete="off" placeholder="' + esc(f.url.ada ? f.url.samar : 'https://…') + '"><small class="bantu">' + (f.url.ada ? 'Sudah diisi. Kosongkan bila tidak ingin mengubah.' : 'Dari dokumen API FleetIQ.') + '</small></div>' +
      '<div class="fld"><label for="fqKey">API key FleetIQ</label><input class="inp" id="fqKey" type="password" autocomplete="new-password" placeholder="' + esc(f.key.ada ? f.key.samar : 'API key') + '"><small class="bantu">Disimpan di Script Properties, tidak pernah ditampilkan utuh. Kosongkan bila tidak ingin mengubah; ketik __HAPUS__ untuk menghapus.</small></div></div>' +
      '<div class="bilah-aksi"><button class="btn primer" data-aksi="fq-simpan">' + ikon('save', 'k') + 'Simpan</button>' + (f.siap ? '<button class="btn garis" data-aksi="fq-kirim">' + ikon('send', 'k') + 'Kirim antrean sekarang</button>' : '') + '</div>' +
      (f.terbaru && f.terbaru.length ? '<p class="subjudul">Near Miss terbaru</p><div class="tblwrap"><table class="tbl"><thead><tr><th>Tanggal</th><th>Kapal</th><th>Kategori</th><th>Potensi</th><th>FleetIQ</th></tr></thead><tbody>' +
        f.terbaru.map(function (x) { return '<tr><td>' + fmt.tgl(x.tanggal) + ' ' + esc(x.jam) + '</td><td>KMP. ' + esc(x.namaKapal) + '</td><td>' + esc(x.kategori) + '</td><td>' + esc(x.potensi) + '</td><td title="' + esc(x.responKirim || '') + '">' + esc(x.statusKirim === 'TERKIRIM' ? 'Terkirim' : x.statusKirim === 'GAGAL' ? 'Gagal' : 'Menunggu') + '</td></tr>'; }).join('') +
        '</tbody></table></div>' : '<p style="margin:0;color:var(--teks-2)">Belum ada laporan Near Miss terkirim.</p>') + '</div></section>';
  },
  umum: function (d) {
    var u = d.umum, f = function (k, label, isi, bantu) { return '<div class="fld"><label for="s_' + k + '">' + label + '</label>' + isi + '<small class="bantu">' + esc(bantu || (u[k] || {}).ket || '') + '</small></div>'; };
    var inp = function (k, tipe) { return '<input class="inp" id="s_' + k + '" name="' + k + '" value="' + esc((u[k] || {}).nilai) + '"' + (tipe ? ' inputmode="numeric"' : '') + '>'; };
    var jam = function (k) { var v = (u[k] || {}).nilai; var o = ''; for (var i = 0; i < 24; i++) o += '<option value="' + i + '"' + (String(i) === String(v) ? ' selected' : '') + '>' + ('0' + i).slice(-2) + ':00</option>'; return '<select class="inp" id="s_' + k + '" name="' + k + '">' + o + '</select>'; };
    return '<form id="fUmum" class="grid" style="gap:16px" novalidate><section class="kartu"><div class="kk"><h3>Identitas</h3></div><div class="ki g-form">' + f('NAMA_PERUSAHAAN', 'Nama perusahaan', inp('NAMA_PERUSAHAAN')) + f('SUBJUDUL', 'Subjudul dashboard', inp('SUBJUDUL')) +
      f('APP_URL', 'Alamat situs aplikasi', inp('APP_URL'), 'Mis. https://username.github.io/ptp2027 — dipakai sebagai tautan di pesan WA.') + '</div></section>' +
      '<section class="kartu"><div class="kk"><h3>Parameter perhitungan & validasi</h3></div><div class="ki g-form">' + f('TOLERANSI_FO_PERSEN', 'Toleransi BOROS (% di atas standar)', inp('TOLERANSI_FO_PERSEN', 1)) +
      f('ANOMALI_BATAS_PERSEN', 'Batas ANOMALI (% dari standar)', inp('ANOMALI_BATAS_PERSEN', 1), 'FO/jam di bawah persen ini dari standar kapal — atau ROB/pemakaian FO nol/negatif — ditandai ANOMALI dan wajib diberi Remarks. Bawaan 50.') +
      f('TOLERANSI_JAM_MASA_DEPAN', 'Toleransi jam tiba (menit)', inp('TOLERANSI_JAM_MASA_DEPAN', 1)) +
      f('ZONA_BAWAAN', 'Zona waktu bawaan cabang', '<select class="inp" id="s_ZONA_BAWAAN" name="ZONA_BAWAAN">' + ['WIB', 'WITA', 'WIT'].map(function (z) { return '<option' + ((u.ZONA_BAWAAN || {}).nilai === z ? ' selected' : '') + '>' + z + '</option>'; }).join('') + '</select>') + '</div></section>' +
      '<section class="kartu"><div class="kk"><h3>Jadwal notifikasi harian</h3></div><div class="ki g-form">' + f('JAM_REKAP_HARIAN', 'Jam rekap harian', jam('JAM_REKAP_HARIAN')) + f('JAM_PENGINGAT', 'Jam pengingat belum lapor', jam('JAM_PENGINGAT')) + '</div></section>' +
      '<div class="bilah-aksi"><button type="button" class="btn primer" data-aksi="simpan-umum">' + ikon('check', 'k') + 'Simpan Perubahan</button></div></form>' + this.hitungUlang();
  },
  hitungUlang: function () {
    var p = periodeKini(), awal = p.slice(0, 4) + '-01';
    return '<section class="kartu" style="margin-top:16px"><div class="kk"><h3>' + ikon('refresh') + ' Hitung ulang laporan terkirim</h3></div><div class="ki" style="display:grid;gap:14px">' +
      '<div class="peringatan info">' + ikon('info') + '<span>Rumus terbaru (Sailing = Unberth → Arr Time, Standby = SBE→Unberth + Arr→Berth/FWE, Engine memakai ARR TIME bila Berth dan FWE kosong; status <b>ANOMALI</b> bila ROB FO ≤ 0, FO CONS ≤ 0, atau FO/jam ≤ 0; BOROS di atas standar) berlaku otomatis untuk laporan baru. Jalankan ini setelah memperbarui aplikasi atau mengubah batas/toleransi agar laporan lama ikut dihitung ulang. Data yang Anda isi tidak berubah, hanya kolom hasil hitung.</span></div>' +
      '<div class="g-form"><div class="fld"><label for="hu_dari">Dari bulan</label><select class="inp" id="hu_dari">' + opsiPeriode(awal, 36) + '</select></div><div class="fld"><label for="hu_sampai">Sampai bulan</label><select class="inp" id="hu_sampai">' + opsiPeriode(p, 36) + '</select></div></div>' +
      '<div class="bilah-aksi"><button class="btn garis" data-aksi="hitung-ulang">' + ikon('refresh', 'k') + 'Hitung ulang rentang ini</button><button class="btn primer" data-aksi="hitung-ulang-semua">' + ikon('refresh', 'k') + 'Hitung ulang SEMUA bulan</button></div><div id="hasilHU" aria-live="polite"></div></div></section>';
  },
  hitungUlangSemua: function (ctx, b) {
    var h = $('#hasilHU', ctx.el); b.classList.add('sibuk'); h.innerHTML = '<div class="peringatan info">' + ikon('info') + '<span id="progHU">Memulai…</span></div>';
    App.hitungUlangSemua({ saat: function (x, tot) { var e = $('#progHU', ctx.el); if (e) e.textContent = fmt.angka(tot.bulan) + ' bulan diproses · ' + fmt.angka(tot.berubah) + ' dari ' + fmt.angka(tot.laporan) + ' laporan diperbarui' + (x.selesai ? '' : '… melanjutkan'); } })
      .then(function (tot) { b.classList.remove('sibuk'); if (Sesi.boot) delete Sesi.boot.perluHitungUlang; toast('sukses', 'Selesai: ' + fmt.angka(tot.bulan) + ' bulan, ' + fmt.angka(tot.berubah) + ' dari ' + fmt.angka(tot.laporan) + ' laporan diperbarui.'); Data.hapusSemua(); Router.muatUlang(true); },
        function (er) { b.classList.remove('sibuk'); galat(er); });
  },
  jalankanHitungUlang: function (ctx, b) {
    var dari = $('#hu_dari', ctx.el).value, sampai = $('#hu_sampai', ctx.el).value, h = $('#hasilHU', ctx.el), daftar = [];
    if (sampai < dari) { var t = dari; dari = sampai; sampai = t; }
    for (var x = dari, i = 0; x <= sampai && i < 36; x = geserBulan(x, 1), i++) daftar.push(x);
    var tot = { lap: 0, ubah: 0 }, n = 0; b.classList.add('sibuk');
    var baris = {}; h.innerHTML = '<div class="tblwrap"><table class="tbl ringkas"><thead><tr><th>Bulan</th><th class="num">Laporan</th><th class="num">Diperbarui</th></tr></thead><tbody>' + daftar.map(function (x) { return '<tr><td>' + fmt.periode(x) + '</td><td class="num" data-l="' + x + '">…</td><td class="num" data-u="' + x + '"><span class="sub-sel">menunggu</span></td></tr>'; }).join('') + '</tbody></table></div>';
    var lanjut = function () {
      if (n >= daftar.length) { b.classList.remove('sibuk'); toast('sukses', 'Selesai: ' + fmt.angka(tot.ubah) + ' dari ' + fmt.angka(tot.lap) + ' laporan diperbarui.'); Data.hapusSemua(); return Router.muatUlang(true); }
      var pr = daftar[n], u = $('[data-u="' + pr + '"]', h); if (u) u.innerHTML = '<span class="pil info">memproses…</span>';
      T('laporan.hitungulang', { periode: pr }, { batasMs: 240000 }).then(function (x) {
        tot.lap += x.laporan; tot.ubah += x.berubah; var l = $('[data-l="' + pr + '"]', h); if (l) l.textContent = fmt.angka(x.laporan); if (u) u.textContent = fmt.angka(x.berubah); n++; lanjut();
      }, function (er) { b.classList.remove('sibuk'); if (u) u.innerHTML = '<span class="pil bahaya">gagal</span>'; galat(er); });
    };
    lanjut();
  },
  sistem: function (d) {
    var s = d.sistem;
    return '<section class="kartu"><div class="ki"><dl class="dl"><div><dt>Versi backend</dt><dd>' + esc(s.versi) + '</dd></div><div><dt>Versi frontend</dt><dd>' + esc(CFG.VERSI || '-') + '</dd></div><div><dt>Zona waktu server</dt><dd>' + esc(s.zonaServer) + '</dd></div>' +
      '<div><dt>Pemicu tiap menit</dt><dd>' + (s.pemicu ? '<span class="pil sukses">Terpasang</span>' : '<span class="pil bahaya">Belum — jalankan pasangPemicu</span>') + '</dd></div><div><dt>Spreadsheet laporan per tahun</dt><dd>' + (s.tahunLaporan.length ? esc(s.tahunLaporan.join(', ')) : 'dibuat otomatis saat laporan pertama') + '</dd></div>' +
      '<div><dt>Database utama</dt><dd><a href="' + esc(s.databaseUrl) + '" target="_blank" rel="noopener">Buka Google Sheets ↗</a></dd></div><div><dt>Respons server terakhir</dt><dd>' + fmt.angka(API.lastMs) + ' ms</dd></div><div><dt>Rahasia</dt><dd>Tersimpan di Script Properties</dd></div></dl>' +
      '<div class="peringatan info" style="margin-top:14px">' + ikon('info') + '<span>Mengubah data langsung di Google Sheets? Perubahan terlihat di aplikasi setelah maks. 1 jam, atau segera setelah menekan tombol di bawah.</span></div>' +
      '<div class="bilah-aksi"><button class="btn garis" data-aksi="cache">' + ikon('refresh', 'k') + 'Bersihkan cache server</button></div></div></section>';
  },
  migrasi: function (st) {
    var m = st.mig || {};
    return '<section class="kartu"><div class="kk"><h3>' + ikon('database') + ' Impor laporan dari spreadsheet lama</h3></div><div class="ki" style="display:grid;gap:14px">' +
      '<div class="peringatan info">' + ikon('info') + '<div><b>Langkah:</b><ol style="margin:4px 0 0;padding-left:18px"><li>Unggah <code>Port_To_Port_Report.xlsx</code> ke Google Drive akun pemilik aplikasi, buka, lalu <b>File → Simpan sebagai Google Spreadsheet</b>.</li><li>Tempel URL spreadsheet hasil konversi di bawah, lalu <b>Pindai</b> (tidak menulis apa pun).</li><li>Periksa ringkasan, lalu <b>Impor</b>. Aman diulang: baris yang sudah ada dilewati, sumber lama tidak diubah.</li></ol></div></div>' +
      '<div class="g-form"><div class="fld penuh"><label for="mg_sumber">URL / ID spreadsheet lama</label><input class="inp" id="mg_sumber" name="sumber" placeholder="https://docs.google.com/spreadsheets/d/…" value="' + esc(m.sumber || '') + '"></div>' +
      '<div class="fld"><label for="mg_sheet">Nama sheet data</label><input class="inp" id="mg_sheet" name="sheet" value="' + esc(m.sheet || 'Entry_Data') + '"></div>' +
      '<div class="fld"><label for="mg_cab">Cabang untuk kapal baru</label><select class="inp" id="mg_cab" name="idCabang">' + opsi(ref('cabang'), m.idCabang, 'Pilih cabang') + '</select><small class="bantu">Dipakai bila ada nama kapal yang belum terdaftar.</small></div></div>' +
      '<div class="bilah-aksi"><button class="btn garis" data-aksi="pindai">' + ikon('search', 'k') + 'Pindai</button>' + (m.hasil ? '<button class="btn primer" data-aksi="impor">' + ikon('upload', 'k') + 'Impor ' + Object.keys(m.hasil.perBulan).length + ' bulan</button>' : '') + '</div><div id="hasilMig">' + (m.hasil ? this.hasilPindai(m.hasil) : '') + '</div></div></section>';
  },
  hasilPindai: function (h) {
    var mb = h.masterBaru;
    return '<p class="subjudul">Hasil pindai: ' + esc(h.judul) + ' · ' + fmt.angka(h.totalBaris) + ' baris</p><div class="tblwrap"><table class="tbl ringkas"><thead><tr><th>Bulan</th><th class="num">Baris</th><th class="num">Baru</th><th class="num">Diperbarui</th><th class="num">Dilewati</th><th>Hasil impor</th></tr></thead><tbody>' +
      Object.keys(h.perBulan).map(function (b) { var x = h.perBulan[b]; return '<tr><td>' + fmt.periode(b) + '</td><td class="num">' + fmt.angka(x.total) + '</td><td class="num">' + fmt.angka(x.baru) + '</td><td class="num">' + fmt.angka(x.perbarui) + '</td><td class="num">' + fmt.angka(x.lewati) + '</td><td data-hasil="' + b + '">' + (x.hasil ? esc(x.hasil) : '<span class="sub-sel">menunggu</span>') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      ['kapal', 'pelabuhan', 'cuaca', 'laut'].filter(function (k) { return mb[k].length; }).map(function (k) { return '<div class="peringatan waspada" style="margin-top:10px">' + ikon('plus') + '<span>Master ' + k + ' baru akan dibuat: <b>' + mb[k].map(esc).join(', ') + '</b></span></div>'; }).join('') +
      (h.jumlahGalat ? '<div class="peringatan bahaya" style="margin-top:10px">' + ikon('alert') + '<div><b>' + h.jumlahGalat + ' baris dilewati</b><ul>' + h.galat.map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ul></div></div>' : '');
  },
  pindai: function (ctx, b) {
    var st = ctx.st, v = nilaiForm($('.kartu', ctx.el)); st.mig = { sumber: v.sumber, sheet: v.sheet, idCabang: v.idCabang };
    sibuk(b, T('migrasi.pindai', { sumber: v.sumber, sheet: v.sheet }, { batasMs: 300000 })).then(function (h) { st.mig.hasil = h; Router.tampilkan({ diam: true }); toast('sukses', 'Pindai selesai. Belum ada data yang ditulis.'); },
      function (er) { if (er.fields) galatForm(ctx.el, er.fields); galat(er); });
  },
  impor: function (ctx, b) {
    var m = ctx.st.mig, bulan = Object.keys(m.hasil.perBulan), i = 0;
    if (m.hasil.masterBaru.kapal.length && !$('[name=idCabang]', ctx.el).value) return galatForm(ctx.el, { idCabang: 'Pilih cabang untuk kapal baru.' });
    m.idCabang = $('[name=idCabang]', ctx.el).value; b.classList.add('sibuk');
    var lanjut = function () {
      if (i >= bulan.length) { b.classList.remove('sibuk'); toast('sukses', 'Impor selesai. Rekap dan perhitungan BBM sudah diperbarui.'); return Sesi.muatBoot(); }
      var bl = bulan[i], sel = $('[data-hasil="' + bl + '"]', ctx.el); if (sel) sel.innerHTML = '<span class="pil info">memproses…</span>';
      T('migrasi.impor', { sumber: m.sumber, sheet: m.sheet, idCabang: m.idCabang, periode: bl }, { batasMs: 360000 }).then(function (x) {
        m.hasil.perBulan[bl].hasil = x.pesan; if (sel) sel.innerHTML = '<span class="pil sukses">' + esc(x.baru + ' baru · ' + x.diperbarui + ' diperbarui') + '</span>'; i++; lanjut();
      }, function (er) { b.classList.remove('sibuk'); if (sel) sel.innerHTML = '<span class="pil bahaya">gagal</span>'; galat(er); });
    };
    lanjut();
  }
});

/* ======================= NOTIFIKASI WA & CRM ======================= */
Router.daftar('notifikasi', {
  judul: 'Notifikasi WA & CRM', kerangka: 'form',
  muat: function () { return [['notif.setelan', {}]]; },
  render: function (ctx) {
    var st = ctx.st, self = this; st.tab = st.tab || 'setelan';
    var data = st.tab === 'setelan' ? Q('notif.setelan', {}) : st.tab === 'antrean' ? Q('notif.antrian', { hal: st.hal || 1, status: st.status || '' }) : st.tab === 'blast' ? Promise.all([Q('blast.list', {}), Q('crm.list', {})]) : Q('crm.list', { q: st.q || '', segmen: st.segmen ? [st.segmen] : [], statusWA: st.statusWA || '', tag: st.tag || '' });
    return data.then(function (d) {
      if (ctx.basi()) return;
      ctx.el.innerHTML = '<div class="kepala"><div><h1>Notifikasi WA & CRM</h1><p>WhatsApp (Fonnte) dan email lewat antrean — transaksi tidak pernah menunggu pengiriman.</p></div></div>' +
        tabBar(st.tab, [['setelan', 'Pengaturan', 'settings'], ['antrean', 'Antrean & Log', 'history'], ['blast', 'Blast WA', 'send'], ['kontak', 'Kontak CRM', 'users']]) +
        (st.tab === 'setelan' ? self.setelan(d) : st.tab === 'antrean' ? self.antrean(d) : st.tab === 'blast' ? self.blast(d[0], d[1], st) : self.kontak(d, st));
      ctx.on('click', '[data-tab]', function (e, t) { st.tab = t.dataset.tab; Router.tampilkan({ redup: true }); });
      self.events(ctx, d);
    });
  },
  setelan: function (d) {
    return '<form id="fNotif" class="grid" style="gap:16px" novalidate><div class="grid g-2"><section class="kartu"><div class="kk"><h3>' + ikon('message') + ' Saklar utama</h3></div><div class="ki" style="display:grid;gap:14px">' +
      '<label class="saklar"><input type="checkbox" name="waAktif"' + (d.waAktif ? ' checked' : '') + '> WhatsApp (Fonnte)</label><label class="saklar"><input type="checkbox" name="emailAktif"' + (d.emailAktif ? ' checked' : '') + '> Email (Gmail akun pemilik)</label>' +
      '<small class="bantu" style="color:var(--teks-2)">Sisa kuota email hari ini: ' + fmt.angka(d.kuotaEmail) + '</small></div></section>' +
      '<section class="kartu"><div class="kk"><h3>' + ikon('key') + ' Token Fonnte</h3>' + (d.token.ada ? '<span class="pil sukses">Tersimpan</span>' : '<span class="pil waspada">Belum diisi</span>') + '</div><div class="ki" style="display:grid;gap:10px">' +
      '<div class="fld"><label for="nToken">Token API</label><input class="inp" id="nToken" name="token" type="password" autocomplete="off" placeholder="' + esc(d.token.ada ? d.token.samar + ' (kosongkan bila tidak diubah)' : 'Tempel token dari fonnte.com') + '"><small class="bantu">Disimpan di Script Properties dan tidak pernah dikirim balik ke browser.</small></div>' +
      '<div class="g-form"><div class="fld"><label for="nHp">Uji kirim ke WA</label><input class="inp" id="nHp" name="ujiHp" inputmode="tel" placeholder="0812xxxxxxx"></div><div class="fld"><label for="nEm">Uji kirim ke email</label><input class="inp" id="nEm" name="ujiEmail" type="email" placeholder="nama@contoh.id"></div></div>' +
      '<div><button type="button" class="btn netral kecil" data-aksi="uji">' + ikon('send', 'k') + 'Kirim uji</button></div></div></section></div>' +
      '<section class="kartu"><div class="kk"><h3>' + ikon('zap') + ' Matriks kejadian</h3><span class="sub-sel">Placeholder: {nama} {kapal} {rute} {tiba} {tgl} {foJam} {standar} {institusi} {link} …</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th>Kejadian</th><th>Penerima</th><th>WA</th><th>Email</th><th>Templat pesan</th></tr></thead><tbody>' +
      Object.keys(d.matriks).map(function (k) { var m = d.matriks[k]; return '<tr data-ev="' + k + '"><td class="utama-sel" style="min-width:180px">' + esc(m.label) + '<div class="sub-sel mono">' + k + '</div></td><td class="sub-sel">' + esc(m.ke) + '</td><td><input type="checkbox" class="cek" data-m="wa"' + (m.wa ? ' checked' : '') + ' aria-label="WA ' + esc(m.label) + '"></td><td><input type="checkbox" data-m="email"' + (m.email ? ' checked' : '') + ' aria-label="Email ' + esc(m.label) + '"></td>' +
        '<td style="min-width:320px"><input class="inp" data-m="subjek" value="' + esc(m.subjek) + '" style="margin-bottom:6px" aria-label="Subjek email"><textarea class="inp" data-m="pesan" rows="3" aria-label="Templat pesan">' + esc(m.pesan) + '</textarea></td></tr>'; }).join('') +
      '</tbody></table></div></section><div class="bilah-aksi"><button type="button" class="btn primer" data-aksi="simpan-notif">' + ikon('check', 'k') + 'Simpan Pengaturan</button></div></form>';
  },
  antrean: function (d) {
    var h = d.hitung;
    return '<div class="strip" style="margin-bottom:16px">' + [['Antri', 'tunggu'], ['Terkirim', 'sukses'], ['Gagal', 'bahaya'], ['Batal', 'draft']].map(function (x) { return '<div class="kartu mini"><small>' + x[0] + '</small><b>' + fmt.angka(h[x[0]] || 0) + '</b></div>'; }).join('') + '</div>' +
      '<section class="kartu"><div class="kk"><h3>Antrean & log pengiriman</h3><button class="btn garis kecil" data-aksi="proses">' + ikon('refresh', 'k') + 'Proses sekarang</button></div>' +
      (d.rows.length ? '<div class="tblwrap"><table class="tbl"><thead><tr><th>Dibuat</th><th>Kanal</th><th>Tujuan</th><th>Kejadian</th><th>Pesan</th><th>Status</th><th>Respon</th></tr></thead><tbody>' +
        d.rows.map(function (r) { return '<tr><td class="num">' + fmt.waktu(r.dibuat) + '</td><td>' + esc(r.kanal) + '</td><td class="utama-sel">' + esc(r.nama) + '<div class="sub-sel">' + esc(r.tujuan) + '</div></td><td class="mono">' + esc(r.event) + '</td><td class="sub-sel" style="max-width:320px">' + esc(r.pesan) + '</td>' +
          '<td><span class="pil ' + ({ Terkirim: 'sukses', Gagal: 'bahaya', Antri: 'tunggu', Proses: 'info', Batal: 'draft' }[r.status] || 'draft') + '">' + esc(r.status) + '</span>' + (r.percobaan > 1 ? '<div class="sub-sel">' + r.percobaan + '× coba</div>' : '') + '</td><td class="sub-sel">' + esc(r.respon) + '</td></tr>'; }).join('') + '</tbody></table></div>' + paging(d.total, d.hal, d.per)
        : kosong('Antrean kosong', 'Pesan muncul di sini saat ada kejadian yang memicu notifikasi.')) + '</section>';
  },
  blast: function (riwayat, crm, st) {
    var seg = crm.segmen;
    return '<div class="grid g-dash2"><section class="kartu"><div class="kk"><h3>' + ikon('send') + ' Buat blast WA</h3></div><div class="ki" id="fBlast" style="display:grid;gap:14px">' +
      '<div class="fld"><label for="b_judul">Judul <span class="wajib">*</span></label><input class="inp" id="b_judul" name="judul" placeholder="Mis. Pemberitahuan jadwal docking"></div>' +
      '<div class="fld"><label for="b_pesan">Pesan <span class="wajib">*</span></label><textarea class="inp" id="b_pesan" name="pesan" rows="5" placeholder="Yth. {nama}, …"></textarea><small class="bantu">Gunakan {nama} untuk nama penerima. *tebal* didukung WhatsApp.</small></div>' +
      '<div class="g-form"><div class="fld"><label>Segmen</label><div style="display:flex;flex-wrap:wrap;gap:10px">' + seg.map(function (s) { return '<label class="cek"><input type="checkbox" name="seg_' + esc(s) + '" data-seg="' + esc(s) + '"> ' + esc(s) + '</label>'; }).join('') + '</div><small class="bantu">Kosong = semua segmen.</small></div>' +
      '<div class="fld"><label for="b_cab">Cabang</label><select class="inp" id="b_cab" name="idCabang">' + opsi(ref('cabang'), '', 'Semua cabang') + '</select></div>' +
      '<div class="fld"><label for="b_tag">Tag</label><select class="inp" id="b_tag" name="tag"><option value="">Semua tag</option>' + crm.tags.map(function (t) { return '<option>' + esc(t) + '</option>'; }).join('') + '</select></div>' +
      '<div class="fld"><label class="cek" style="margin-top:28px"><input type="checkbox" name="hanyaTerdaftar"> Hanya nomor terverifikasi WA</label></div>' +
      '<div class="fld"><label for="b_ukuran">Pesan per menit</label><select class="inp" id="b_ukuran" name="ukuranBatch"><option>10</option><option selected>20</option><option>50</option></select></div>' +
      '<div class="fld"><label for="b_jeda">Jeda antarpesan (detik)</label><input class="inp" id="b_jeda" name="jedaDetik" value="5" inputmode="numeric"><small class="bantu">Jeda acak +0–3 dtk untuk mengurangi risiko blokir.</small></div></div>' +
      '<div id="pratinjauBlast"></div><div class="bilah-aksi"><button class="btn netral" data-aksi="pratinjau">' + ikon('eye', 'k') + 'Hitung penerima</button><button class="btn primer" data-aksi="kirim-blast">' + ikon('send', 'k') + 'Jadwalkan blast</button></div></div></section>' +
      '<section class="kartu"><div class="kk"><h3>Riwayat blast</h3></div>' + (riwayat.length ? '<div class="tblwrap"><table class="tbl ringkas"><thead><tr><th>Blast</th><th class="num">Terkirim</th><th>Status</th><th></th></tr></thead><tbody>' +
        riwayat.map(function (b) { var p = b.total ? Math.round((Number(b.terkirim) + Number(b.gagal)) / b.total * 100) : 0; return '<tr><td class="utama-sel">' + esc(b.judul) + '<div class="sub-sel">' + fmt.waktu(b.dibuat) + ' · ' + esc(b.dibuatOleh) + '</div><div class="bar-pros" style="margin-top:6px"><i style="width:' + p + '%;background:var(--aktif)"></i></div></td><td class="num">' + fmt.angka(b.terkirim) + '/' + fmt.angka(b.total) + (Number(b.gagal) ? '<div class="sub-sel" style="color:var(--bahaya)">' + b.gagal + ' gagal</div>' : '') + '</td><td><span class="pil ' + (b.status === 'Selesai' ? 'sukses' : b.status === 'Berjalan' ? 'info' : 'draft') + '">' + esc(b.status) + '</span></td><td class="aksi">' + (b.status === 'Berjalan' ? '<button class="btn-aksi merah" data-stop="' + esc(b.id) + '" title="Hentikan">' + ikon('xc', 'k') + '</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>'
        : kosong('Belum ada blast', 'Riwayat blast tampil di sini.')) + '</section></div>';
  },
  kontak: function (d, st) {
    return '<section class="kartu"><div class="filter"><div class="fld lebar"><label>Cari</label><div class="cari">' + ikon('search', 'k') + '<input class="inp" data-f="q" type="search" value="' + esc(st.q || '') + '" placeholder="Nama, nomor, email, tag…"></div></div>' +
      '<div class="fld"><label>Segmen</label><select class="inp" data-f="segmen"><option value="">Semua</option>' + d.segmen.map(function (s) { return '<option' + (s === st.segmen ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></div>' +
      '<div class="fld"><label>Status WA</label><select class="inp" data-f="statusWA"><option value="">Semua</option>' + ['Terdaftar', 'Tidak Terdaftar', 'Belum dicek'].map(function (s) { return '<option' + (s === st.statusWA ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn netral" data-aksi="sinkron">' + ikon('refresh', 'k') + 'Sinkron pengguna</button><button class="btn netral" data-aksi="cekwa">' + ikon('phone', 'k') + 'Cek nomor WA</button><button class="btn primer" data-aksi="kontak-baru">' + ikon('plus', 'k') + 'Kontak</button></div></div>' +
      (d.rows.length ? '<div class="tblwrap"><table class="tbl"><thead><tr><th>Kontak</th><th>Segmen</th><th>No. WA</th><th>Status WA</th><th>Tag</th><th class="num">Pesan</th><th>Terakhir dihubungi</th><th></th></tr></thead><tbody>' +
        d.rows.map(function (k) { return '<tr><td class="utama-sel">' + esc(k.nama) + '<div class="sub-sel">' + esc(k.email || '') + (k.sumber === 'PENGGUNA' ? ' · akun aplikasi' : '') + '</div></td><td>' + esc(k.segmen) + '</td><td class="num">' + esc(k.noWA || '-') + '</td>' +
          '<td>' + (k.statusWA === 'Terdaftar' ? '<span class="pil sukses">Terdaftar</span>' : k.statusWA === 'Tidak Terdaftar' ? '<span class="pil bahaya">Tidak terdaftar</span>' : '<span class="pil draft">Belum dicek</span>') + (k.optOut === 'YA' ? ' <span class="pil waspada">Opt-out</span>' : '') + '</td>' +
          '<td class="sub-sel">' + esc(k.tag || '-') + '</td><td class="num">' + fmt.angka(k.jumlahPesan || 0) + '</td><td class="num">' + (k.terakhirDihubungi ? fmt.waktu(k.terakhirDihubungi) : '-') + '</td><td class="aksi"><button class="btn-aksi" data-kontak="' + esc(k.id) + '" title="Ubah & riwayat">' + ikon('pencil', 'k') + '</button></td></tr>'; }).join('') + '</tbody></table></div><div class="paging"><span>' + d.rows.length + ' kontak</span></div>'
        : kosong('Belum ada kontak', 'Tekan Sinkron pengguna untuk menarik kontak dari akun aplikasi.')) + '</section>';
  },
  events: function (ctx, d) {
    var st = ctx.st, self = this;
    ctx.aksi('simpan-notif', function (b) {
      var f = $('#fNotif', ctx.el), matriks = {};
      $$('[data-ev]', f).forEach(function (tr) { matriks[tr.dataset.ev] = { wa: $('[data-m=wa]', tr).checked, email: $('[data-m=email]', tr).checked, subjek: $('[data-m=subjek]', tr).value, pesan: $('[data-m=pesan]', tr).value }; });
      var token = $('[name=token]', f).value.trim();
      var kerja = T('notif.simpan', { waAktif: $('[name=waAktif]', f).checked, emailAktif: $('[name=emailAktif]', f).checked, matriks: matriks });
      if (token) kerja = kerja.then(function () { return T('rahasia.simpan', { kunci: 'FONNTE_TOKEN', nilai: token }); });
      sibuk(b, kerja).then(function () { toast('sukses', 'Pengaturan notifikasi tersimpan.'); Router.muatUlang(); }, galat);
    });
    ctx.aksi('uji', function (b) {
      var f = $('#fNotif', ctx.el), hp = $('[name=ujiHp]', f).value.trim(), em = $('[name=ujiEmail]', f).value.trim();
      if (!hp && !em) return toast('waspada', 'Isi nomor WA atau email tujuan uji.');
      sibuk(b, T('notif.uji', { hp: hp, email: em })).then(function (x) { toast(/Gagal/.test(JSON.stringify(x)) ? 'waspada' : 'sukses', [x.wa ? 'WA: ' + x.wa : '', x.email ? 'Email: ' + x.email : ''].filter(Boolean).join(' · '), 7000); }, galat);
    });
    ctx.aksi('proses', function (b) { sibuk(b, T('notif.proses', {})).then(function (x) { toast('sukses', (x.diproses || 0) + ' pesan diproses.'); Router.muatUlang(); }, galat); });
    ctx.on('click', '[data-hal]', function (e, t) { st.hal = +t.dataset.hal; Router.tampilkan({ redup: true }); });
    var sasaran = function () {
      var f = $('#fBlast', ctx.el), v = nilaiForm(f), seg = $$('[data-seg]', f).filter(function (c) { return c.checked; }).map(function (c) { return c.dataset.seg; });
      return { v: v, s: { segmen: seg, idCabang: v.idCabang, tag: v.tag, hanyaTerdaftar: v.hanyaTerdaftar } };
    };
    ctx.aksi('pratinjau', function (b) { var x = sasaran(); sibuk(b, Q('blast.pratinjau', { sasaran: x.s }, { paksa: true })).then(function (p) { $('#pratinjauBlast', ctx.el).innerHTML = '<div class="peringatan info">' + ikon('users') + '<span><b>' + p.dikirim + '</b> dari ' + p.total + ' kontak akan menerima pesan (' + p.optOut + ' opt-out, ' + p.tanpaWA + ' tanpa nomor WA valid).' + (p.contoh.length ? ' Contoh: ' + p.contoh.map(esc).join(', ') + '.' : '') + '</span></div>'; }, galat); });
    ctx.aksi('kirim-blast', function (b) {
      var x = sasaran();
      konfirmasi({ judul: 'Jadwalkan blast?', pesan: 'Pesan dikirim bertahap oleh pemicu tiap menit (' + x.v.ukuranBatch + ' pesan/menit). Kontak opt-out otomatis dilewati.', ok: 'Jadwalkan' }).then(function (k) {
        if (!k) return;
        sibuk(b, T('blast.buat', { judul: x.v.judul, pesan: x.v.pesan, sasaran: x.s, ukuranBatch: x.v.ukuranBatch, jedaDetik: x.v.jedaDetik })).then(function (r) { toast('sukses', r.pesan, 7000); Router.muatUlang(); }, function (er) { if (er.fields) galatForm($('#fBlast', ctx.el), er.fields); galat(er); });
      });
    });
    ctx.on('click', '[data-stop]', function (e, t) { konfirmasi({ judul: 'Hentikan blast?', pesan: 'Pesan yang belum terkirim dibatalkan.', ok: 'Hentikan', bahaya: true }).then(function (k) { if (k) T('blast.hentikan', { id: t.dataset.stop }).then(function (x) { toast('sukses', x.pesan); Router.muatUlang(); }, galat); }); });
    ctx.on('change', '.filter select[data-f]', function (e, t) { st[t.dataset.f] = t.value; Router.tampilkan({ redup: true }); });
    ctx.on('input', '.filter input[data-f="q"]', debounce(function (e) { st.q = e.target.value.trim(); Router.tampilkan({ redup: true }); }, 400));
    ctx.aksi('sinkron', function (b) { sibuk(b, T('crm.sinkron', {})).then(function (x) { toast('sukses', x.pesan); Router.muatUlang(); }, galat); });
    ctx.aksi('cekwa', function (b) { sibuk(b, T('crm.cekwa', { filter: {} })).then(function (x) { toast('sukses', x.pesan); Router.muatUlang(); }, galat); });
    ctx.aksi('kontak-baru', function () { self.formKontak(null); });
    ctx.on('click', '[data-kontak]', function (e, t) { self.formKontak((d.rows || []).filter(function (k) { return k.id === t.dataset.kontak; })[0]); });
  },
  formKontak: function (k) {
    k = k || {}; var sinkron = k.sumber === 'PENGGUNA';
    var isi = '<div class="g-form"><div class="fld"><label>Nama</label><input class="inp" name="nama" value="' + esc(k.nama || '') + '"' + (sinkron ? ' readonly' : '') + '></div>' +
      '<div class="fld"><label>Segmen</label><select class="inp" name="segmen"' + (sinkron ? ' disabled' : '') + '>' + ['Nakhoda', 'Agen', 'Lainnya', 'Admin Cabang', 'Admin Regional', 'Kapal', 'Super Admin'].map(function (s) { return '<option' + (s === k.segmen ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>' +
      '<div class="fld"><label>No. WA</label><input class="inp" name="noWA" inputmode="tel" value="' + esc(k.noWA || '') + '"' + (sinkron ? ' readonly' : '') + '></div><div class="fld"><label>Email</label><input class="inp" name="email" type="email" value="' + esc(k.email || '') + '"' + (sinkron ? ' readonly' : '') + '></div>' +
      '<div class="fld"><label>Cabang</label><select class="inp" name="idCabang"' + (sinkron ? ' disabled' : '') + '>' + opsi(ref('cabang'), k.idCabang, 'Tanpa cabang') + '</select></div><div class="fld"><label>Tag</label><input class="inp" name="tag" value="' + esc(k.tag || '') + '" placeholder="pisahkan dengan koma"></div>' +
      '<div class="fld penuh"><label>Catatan</label><textarea class="inp" name="catatan">' + esc(k.catatan || '') + '</textarea></div><div class="fld penuh"><label class="cek"><input type="checkbox" name="optOut"' + (k.optOut === 'YA' ? ' checked' : '') + '> Opt-out (jangan kirimi blast)</label></div></div>' +
      (sinkron ? '<small class="bantu" style="color:var(--teks-2)">Nama, nomor, dan email mengikuti data pengguna aplikasi.</small>' : '') +
      (k.id ? '<p class="subjudul">Riwayat interaksi</p><div id="riwayatK" class="sub-sel">Memuat…</div><div class="g-form"><div class="fld"><label>Catat interaksi manual</label><input class="inp" name="ringkasan" placeholder="Mis. ditelepon terkait laporan tertunda"></div><div class="fld"><label>Kanal</label><select class="inp" name="kanal"><option>Telepon</option><option>Kunjungan</option><option>WA</option><option>Email</option></select></div></div>' : '');
    modal({ judul: k.id ? 'Kontak: ' + k.nama : 'Kontak baru', isi: isi, lebar: true, saatBuka: function (m) {
      if (k.id) Q('crm.interaksi', { idKontak: k.id }, { paksa: true }).then(function (rows) { var e = $('#riwayatK', m.badan); if (e) e.innerHTML = rows.length ? '<div class="tblwrap"><table class="tbl ringkas"><tbody>' + rows.map(function (r) { return '<tr><td class="num">' + fmt.waktu(r.tanggal) + '</td><td>' + esc(r.kanal) + '</td><td>' + esc(r.ringkasan) + '</td><td class="sub-sel">' + esc(r.oleh) + '</td></tr>'; }).join('') + '</tbody></table></div>' : 'Belum ada interaksi.'; });
    }, tombol: [k.id && !sinkron ? { teks: ikon('trash', 'k') + 'Hapus', kelas: 'hantu', aksi: function () { return T('crm.hapus', { id: k.id }).then(function (x) { toast('sukses', x.pesan); Router.muatUlang(); }); } } : null, { teks: 'Batal', kelas: 'netral' }, { teks: 'Simpan', kelas: 'primer', aksi: function (m) {
      var v = nilaiForm(m.badan); v.id = k.id;
      var kerja = T('crm.simpan', { data: v });
      if (k.id && v.ringkasan) kerja = kerja.then(function () { return T('crm.catat', { idKontak: k.id, ringkasan: v.ringkasan, kanal: v.kanal }); });
      return kerja.then(function () { toast('sukses', 'Kontak tersimpan.'); Router.muatUlang(); });
    } }].filter(Boolean) });
  }
});
