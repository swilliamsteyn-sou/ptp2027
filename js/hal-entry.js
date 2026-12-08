/* Halaman Entry Data — formulir laporan Port to Port dengan ringkasan otomatis (rumus identik server),
   simpan draft, kirim (terkunci), koreksi Super Admin, dan isian lanjutan untuk perjalanan berikutnya. */
Router.daftar('entry', {
  judul: 'Entry Data', kerangka: 'form',
  render: function (ctx) {
    var self = this, id = ctx.q.id || '';
    var ambil = id ? Q('laporan.get', { id: id }, { paksa: true }) : Promise.resolve(null);
    return ambil.then(function (det) {
      if (ctx.basi()) return;
      var r = det ? det.laporan : null, mode = !r ? 'baru' : r.status === 'DRAFT' ? 'draft' : 'koreksi';
      if (r && mode === 'draft' && !det.izin.edit) throw new Error('Draft ini milik pengguna lain.');
      if (r && mode === 'koreksi' && !det.izin.koreksi) throw new Error('Laporan yang sudah dikirim tidak dapat diubah. Hubungi Super Admin bila perlu koreksi.');
      var kapalRef = ref('kapal');
      if (!kapalRef.length) { ctx.el.innerHTML = '<div class="kepala"><div><h1>Entry Data Laporan Perjalanan</h1></div></div><div class="kartu">' + kosong('Belum ada kapal dalam cakupan Anda', 'Minta admin menambahkan kapal di Master Kapal atau menautkan akun Anda ke kapal.') + '</div>'; return; }
      var simpanan = null;
      if (mode === 'baru') { try { simpanan = JSON.parse(sessionStorage.getItem('ptp_entri_' + Sesi.uid) || 'null'); } catch (e) { } }
      var lanjut = ctx.st.lanjut; ctx.st.lanjut = null;
      var v = r || simpanan || lanjut || { idKapal: ctx.st.kapal || (Sesi.me.idKapal || kapalRef[0].id), tglBerangkat: tglKini(), tglTiba: tglKini() };
      if (!kapalRef.some(function (k) { return k.id === v.idKapal; }) && mode === 'baru') v.idKapal = kapalRef[0].id;
      ctx.el.innerHTML = self.html(v, mode, r, !!simpanan && !lanjut);
      var form = $('#fEntri', ctx.el), prevInfo = { prev: null, standarFOJam: '', toleransi: Sesi.boot.setelan.TOLERANSI_FO_PERSEN };
      var hitung = function (simpan) {
        var d = nilaiForm(form), kp = kapalRef.filter(function (k) { return k.id === d.idKapal; })[0] || {};
        var h = Rumus.hitung(d, prevInfo.prev, prevInfo.standarFOJam || kp.standarFOJam, prevInfo.toleransi);
        self.ringkasan(ctx.el, h, prevInfo, d);
        if (mode === 'baru' && simpan === true) try { sessionStorage.setItem('ptp_entri_' + Sesi.uid, JSON.stringify(d)); } catch (e) { }
      };
      var muatPrev = debounce(function () {
        var d = nilaiForm(form); if (!d.idKapal) return;
        Q('laporan.prev', { idKapal: d.idKapal, tglBerangkat: d.tglBerangkat, unberth: d.unberth, kecuali: id }).then(function (p) {
          if (ctx.basi()) return; prevInfo = p;
          ['FO', 'FW', 'LO'].forEach(function (x) { var e = $('#prev' + x, ctx.el); if (e) e.textContent = p.prev && p.prev['rob' + x] !== '' ? 'ROB sebelumnya: ' + fmt.angka(p.prev['rob' + x]) : 'Belum ada laporan sebelumnya'; });
          if (mode === 'baru' && p.prev && !$('[name=pelBerangkat]', form).value && p.prev.pelTiba) { $('[name=pelBerangkat]', form).value = p.prev.pelTiba; }
          hitung();
        }).catch(function () { });
      }, 250);
      ctx.on('input', '#fEntri', debounce(function () { hitung(true); }, 120));
      ctx.on('change', '[name=idKapal], [name=tglBerangkat], [name=unberth]', function (e, t) { if (t.name === 'idKapal') ctx.st.kapal = t.value; if (t.name === 'tglBerangkat' && !$('[name=tglTiba]', form).dataset.ubah) $('[name=tglTiba]', form).value = t.value; muatPrev(); });
      ctx.on('change', '[name=tglTiba]', function (e, t) { t.dataset.ubah = '1'; });
      ctx.on('click', '[data-step]', function (e, t) { var i = $('[name=' + t.dataset.nama + ']', form), n = Math.max(0, (parseInt(i.value, 10) || 0) + Number(t.dataset.step)); i.value = n; hitung(true); });
      ctx.aksi('buang', function () { sessionStorage.removeItem('ptp_entri_' + Sesi.uid); Router.tampilkan(); });
      ctx.aksi('draft', function (b) { self.simpan(ctx, form, b, false, id, mode); });
      ctx.aksi('kirim', function (b) { self.simpan(ctx, form, b, true, id, mode); });
      ctx.aksi('hapus-draft', function () { konfirmasi({ judul: 'Hapus draft?', pesan: 'Draft ini akan dihapus permanen.', ok: 'Hapus', bahaya: true }).then(function (k) { if (!k) return; T('laporan.hapus', { id: id }).then(function (x) { toast('sukses', x.pesan); Router.ke('#/laporan'); }, galat); }); });
      form.addEventListener('submit', function (e) { e.preventDefault(); });
      ctx.nanti(function () { muatPrev(); hitung(); });
    });
  },

  html: function (v, mode, r, dipulihkan) {
    var f = function (nama, label, isi, o) { o = o || {}; return '<div class="fld' + (o.penuh ? ' penuh' : '') + '"><label for="e_' + nama + '">' + label + (o.wajib ? ' <span class="wajib">*</span>' : '') + '</label>' + isi + (o.bantu ? '<small class="bantu">' + o.bantu + '</small>' : '') + '</div>'; };
    var inp = function (nama, tipe, o) { o = o || {}; return '<input class="inp" id="e_' + nama + '" name="' + nama + '" type="' + (tipe === 'angka' ? 'text' : tipe) + '"' + (tipe === 'angka' ? ' inputmode="decimal" autocomplete="off"' : '') + ' value="' + esc(v[nama] === undefined ? '' : v[nama]) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + (o.ro ? ' readonly' : '') + '>'; };
    var sel = function (nama, daftar, kosongTeks, o) { o = o || {}; return '<select class="inp" id="e_' + nama + '" name="' + nama + '"' + (o.ro ? ' disabled' : '') + '>' + (kosongTeks ? '<option value="">' + esc(kosongTeks) + '</option>' : '') + daftar.map(function (x) { var val = o.pakaiId ? x.id : x.nama; return '<option value="' + esc(val) + '"' + (String(val) === String(v[nama] || '') ? ' selected' : '') + '>' + esc(x.nama) + '</option>'; }).join('') + '</select>' + (o.ro ? '<input type="hidden" name="' + nama + '" value="' + esc(v[nama]) + '">' : ''); };
    var stepper = function (nama) { return '<div class="stepper"><button type="button" data-step="-1" data-nama="' + nama + '" aria-label="Kurangi">−</button><input class="inp" id="e_' + nama + '" name="' + nama + '" inputmode="numeric" value="' + esc(v[nama] === undefined ? '' : v[nama]) + '"><button type="button" data-step="1" data-nama="' + nama + '" aria-label="Tambah">+</button></div>'; };
    var kapalTerkunci = Sesi.me.peran === 'KAPAL' || mode !== 'baru';
    var judul = mode === 'koreksi' ? 'Koreksi Laporan (Super Admin)' : mode === 'draft' ? 'Lanjutkan Draft Laporan' : 'Entry Data Laporan Perjalanan';
    var statusPil = mode === 'koreksi' ? '<span class="pil sukses">' + ikon('lock', 'k') + 'Terkirim · versi ' + esc(r.versi) + '</span>' : mode === 'draft' ? '<span class="pil draft">Draft</span>' : '<span class="pil info">Laporan baru</span>';
    var seksi = function (kelas, ik, judulS, isi, ekstra) { return '<section class="kartu seksi ' + kelas + '"><div class="kk"><h3>' + judulS + '</h3>' + (ekstra || '') + '</div><div class="ki">' + isi + '</div></section>'; };
    var bbm = function (x, nama, satuan) {
      return seksi(x.toLowerCase(), 'fuel', nama, '<div class="g-form t3">' + f('rob' + x, 'ROB ' + x + ' (' + satuan + ')', inp('rob' + x, 'angka'), { wajib: x !== 'LO' }) + f(x.toLowerCase() + 'Rec', x + ' REC (' + satuan + ')', inp(x.toLowerCase() + 'Rec', 'angka', { ph: '0' })) + f(x.toLowerCase() + 'Trans', x + ' TRANS (' + satuan + ')', inp(x.toLowerCase() + 'Trans', 'angka', { ph: '0' })) + '</div>', '<span class="sebelumnya" id="prev' + x + '">Memuat ROB sebelumnya…</span>');
    };
    return '<div class="kepala"><div><h1>' + judul + '</h1><p>Isi setelah kapal <b>tiba</b> di pelabuhan tujuan — gunakan data aktual, bukan estimasi.</p></div><div class="aksi">' + statusPil + '</div></div>' +
      (dipulihkan ? '<div class="peringatan info" style="margin-bottom:16px">' + ikon('info') + '<span>Isian yang belum terkirim dipulihkan otomatis. <a href="#" data-aksi="buang">Mulai dari kosong</a></span></div>' : '') +
      (mode === 'koreksi' ? '<div class="peringatan waspada" style="margin-bottom:16px">' + ikon('alert') + '<span>Anda mengoreksi laporan yang sudah dikirim. Perubahan dan alasannya tercatat di Audit Log, dan perhitungan BBM laporan berikutnya ikut diperbarui.</span></div>' : '') +
      '<div class="g-entri"><form id="fEntri" novalidate autocomplete="off">' +
      seksi('', 'route', 'Identitas Perjalanan', '<div class="g-form t3">' +
        f('idKapal', 'Kapal', sel('idKapal', ref('kapal').map(function (k) { return { id: k.id, nama: 'KMP. ' + k.nama }; }), '', { pakaiId: true, ro: kapalTerkunci }), { wajib: true }) +
        f('tglBerangkat', 'Tanggal Berangkat (DEPT DATE)', inp('tglBerangkat', 'date'), { wajib: true }) +
        f('pelBerangkat', 'Pelabuhan Berangkat', sel('pelBerangkat', ref('pelabuhan'), 'Pilih pelabuhan'), { wajib: true }) +
        f('pelTiba', 'Pelabuhan Tiba', sel('pelTiba', ref('pelabuhan'), 'Pilih pelabuhan'), { wajib: true }) +
        f('tglTiba', 'Tanggal Tiba (ARR DATE)', inp('tglTiba', 'date'), { wajib: true }) +
        f('jamTiba', 'Jam Tiba (ARR TIME)', inp('jamTiba', 'time'), { bantu: 'Kosong = sama dengan Berth.' }) + '</div>') +
      seksi('', 'clock', 'Waktu Operasional', '<div class="g-form t4">' + f('sbe', 'SBE', inp('sbe', 'time'), { bantu: 'Stand by engine' }) + f('unberth', 'Unberth', inp('unberth', 'time'), { wajib: true, bantu: 'Lepas sandar' }) +
        f('berth', 'Berth', inp('berth', 'time'), { wajib: true, bantu: 'Sandar di tujuan' }) + f('fwe', 'FWE', inp('fwe', 'time'), { bantu: 'Finished with engine' }) + '</div>') +
      seksi('', 'waves', 'Navigasi & Kondisi', '<div class="g-form t3">' + f('course', 'Course (°)', inp('course', 'text', { ph: '178' })) + f('speed', 'Speed (knot)', inp('speed', 'angka', { ph: '6.5' }), { wajib: true }) +
        f('wind', 'Wind', inp('wind', 'text', { ph: 'E-10' })) + f('laut', 'Sea (Master Laut)', sel('laut', ref('laut'), 'Pilih kondisi laut')) + f('cuaca', 'Weather (Master Cuaca)', sel('cuaca', ref('cuaca'), 'Pilih cuaca')) + '</div>') +
      seksi('', 'people', 'Muatan', '<div class="g-form">' + f('pnp', 'Jumlah Penumpang', stepper('pnp'), { wajib: true }) + f('kend', 'Jumlah Kendaraan', stepper('kend'), { wajib: true }) + '</div>') +
      bbm('FO', 'Bahan Bakar (FO)', 'L') + bbm('FW', 'Air Tawar (FW)', 'L') + bbm('LO', 'Pelumas (LO)', 'L') +
      seksi('', 'file', 'Catatan', f('remarks', 'Remarks', '<textarea class="inp" id="e_remarks" name="remarks" maxlength="1000" placeholder="Catatan tambahan (opsional)">' + esc(v.remarks || '') + '</textarea>', { penuh: true })) +
      '<div class="bilah-aksi">' + (mode === 'draft' ? '<button type="button" class="btn hantu" data-aksi="hapus-draft">' + ikon('trash', 'k') + 'Hapus draft</button>' : '') +
      (mode === 'koreksi' ? '<a class="btn netral" href="#/laporan/' + esc(r.id) + '">Batal</a><button type="button" class="btn primer" data-aksi="kirim">' + ikon('check', 'k') + 'Simpan Koreksi</button>'
        : '<button type="button" class="btn garis" data-aksi="draft">Simpan Draft</button><button type="button" class="btn primer" data-aksi="kirim">' + ikon('send', 'k') + 'Submit Laporan</button>') + '</div></form>' +
      '<aside class="kartu ringkasan"><div class="kk"><h3>' + ikon('gauge') + ' Ringkasan Otomatis</h3></div><div class="ki" id="ringkas"></div></aside></div>';
  },

  ringkasan: function (el, h, p, d) {
    var baris = function (ik, label, nilai, satuan) { return '<div class="baris"><span>' + ikon(ik, 'k') + label + '</span><b>' + nilai + (satuan ? '<small>' + satuan + '</small>' : '') + '</b></div>'; };
    var w = h.peringatan.slice();
    if (d.tglTiba && (d.berth || d.jamTiba)) { var tiba = new Date(d.tglTiba + 'T' + (d.berth || d.jamTiba)); if (tiba - Date.now() > 15 * 60000) w.unshift('Jam tiba masih di masa depan. Laporan hanya dapat dikirim setelah kapal tiba.'); }
    $('#ringkas', el).innerHTML = '<p style="margin:0 0 6px;font-size:12px;color:var(--teks-2)">Nilai turunan dihitung otomatis dengan rumus yang sama seperti sheet KAPAL.</p>' +
      baris('route', 'Jarak', fmt.angka(h.jarak, 1), 'NM') + baris('clock', 'Standby', fmt.durasi(h.standby), 'jam') + baris('waves', 'Sailing', fmt.durasi(h.sailing), 'jam') + baris('gauge', 'Engine', fmt.durasi(h.engine), 'jam') +
      baris('fuel', 'FO CONS', fmt.angka(h.foCons, 0), 'L') + baris('fuel', 'FO / Jam', fmt.angka(h.foJam, 1), 'L') + baris('fuel', 'FO / NM', fmt.angka(h.foNM, 2), 'L') +
      baris('droplet', 'FW CONS', fmt.angka(h.fwCons, 0), 'L') + baris('droplet', 'LO CONS', fmt.angka(h.loCons, 0), 'L') +
      '<div class="baris"><span>' + ikon('shield', 'k') + 'Status FO</span>' + pilFO(h.statusFO) + '</div>' +
      (p.standarFOJam ? '<p style="margin:6px 0 0;font-size:12px;color:var(--teks-2)">Standar kapal ' + fmt.angka(p.standarFOJam, 1) + ' L/jam · toleransi ' + esc(p.toleransi) + '%</p>' : '') +
      (p.prev ? '<p style="margin:6px 0 0;font-size:12px;color:var(--teks-2)">Dibandingkan laporan ' + fmt.tgl(p.prev.tglBerangkat) + ' (' + esc(p.prev.pelBerangkat) + ' → ' + esc(p.prev.pelTiba) + ')</p>' : '<p style="margin:6px 0 0;font-size:12px;color:var(--teks-2)">Konsumsi terisi setelah ada laporan sebelumnya dari kapal ini.</p>') +
      (w.length ? '<div class="peringatan waspada" style="margin-top:12px">' + ikon('alert') + '<div><b>Peringatan</b><ul>' + w.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></div>' : '');
  },

  simpan: function (ctx, form, btn, kirim, id, mode) {
    bersihkanGalat(form);
    var d = nilaiForm(form), self = this;
    if (kirim) {
      var f = {}, wajib = { idKapal: 'Pilih kapal.', tglBerangkat: 'Wajib diisi.', unberth: 'Wajib diisi.', pelBerangkat: 'Wajib diisi.', pelTiba: 'Wajib diisi.', tglTiba: 'Wajib diisi.', berth: 'Wajib diisi.', speed: 'Wajib diisi.', robFO: 'Wajib diisi.', robFW: 'Wajib diisi.', pnp: 'Wajib diisi (0 bila kosong).', kend: 'Wajib diisi (0 bila kosong).' };
      Object.keys(wajib).forEach(function (k) { if (d[k] === '') f[k] = wajib[k]; });
      if (d.pelBerangkat && d.pelBerangkat === d.pelTiba) f.pelTiba = 'Tidak boleh sama dengan pelabuhan berangkat.';
      if (Object.keys(f).length) { galatForm(form, f); toast('waspada', 'Lengkapi isian bertanda merah.'); return; }
    } else if (!d.tglBerangkat) { galatForm(form, { tglBerangkat: 'Tanggal berangkat wajib untuk draft.' }); return; }
    var jalan = function (alasan) {
      var aksi = mode === 'koreksi' ? 'laporan.koreksi' : 'laporan.simpan';
      var payload = mode === 'koreksi' ? { id: id, data: d, alasan: alasan } : { id: id || undefined, kirim: kirim, data: d };
      var berikut = { idKapal: d.idKapal, tglBerangkat: d.tglTiba || d.tglBerangkat, unberth: '23:59', kecuali: '' };
      return sibuk(btn, T(aksi, payload, { sesudah: kirim && mode !== 'koreksi' ? [['laporan.prev', berikut]] : null })).then(function (res) {
        try { sessionStorage.removeItem('ptp_entri_' + Sesi.uid); } catch (e) { }
        if (mode === 'koreksi') { toast('sukses', res.pesan); return Router.ke('#/laporan/' + id); }
        if (!kirim) { toast('sukses', res.pesan); if (!id) history.replaceState(null, '', '#/entry?id=' + res.id); return Router.tampilkan({ redup: true }); }
        self.sukses(ctx, res, d);
      }, function (er) { if (er.fields) galatForm(form, er.fields); galat(er); });
    };
    if (mode === 'koreksi') return konfirmasi({ judul: 'Simpan koreksi?', pesan: 'Koreksi akan menaikkan versi laporan dan tercatat di Audit Log.', ok: 'Simpan koreksi', alasan: true }).then(function (k) { if (k) jalan(k.alasan); });
    if (!kirim) return jalan('');
    var h = Rumus.hitung(d, null, '', 0);
    konfirmasi({ judul: 'Kirim laporan?', ok: 'Kirim', pesan: '<b>Laporan yang sudah dikirim tidak dapat diubah.</b> Pastikan seluruh data perjalanan dan ROB sudah sesuai kondisi aktual.<br><br>KMP. ' + esc(namaRef('kapal', d.idKapal)) + ' · ' + esc(d.pelBerangkat) + ' → ' + esc(d.pelTiba) + '<br>Tiba ' + fmt.tgl(d.tglTiba) + ' ' + esc(d.berth) + ' · Sailing ' + fmt.durasi(h.sailing) + ' jam · Pnp ' + esc(d.pnp) + ' · Kend ' + esc(d.kend) })
      .then(function (k) { if (k) jalan(''); });
  },

  sukses: function (ctx, res, d) {
    var L = res.laporan;
    modal({ judul: 'Laporan terkirim', tanpaFokus: true, isi: '<div class="peringatan sukses">' + ikon('checkc') + '<span>' + esc(res.pesan) + '</span></div>' +
      '<dl class="dl"><div><dt>Kapal</dt><dd>KMP. ' + esc(L.namaKapal) + '</dd></div><div><dt>Rute</dt><dd>' + esc(L.pelBerangkat) + ' → ' + esc(L.pelTiba) + '</dd></div>' +
      '<div><dt>Jarak</dt><dd>' + fmt.angka(L.jarak, 1) + ' NM</dd></div><div><dt>FO CONS</dt><dd>' + fmt.angka(L.foCons, 0) + ' L</dd></div><div><dt>FO / Jam</dt><dd>' + fmt.angka(L.foJam, 1) + ' L</dd></div><div><dt>Status FO</dt><dd>' + pilFO(L.statusFO) + '</dd></div></dl>' +
      (res.peringatan && res.peringatan.length ? '<div class="peringatan waspada">' + ikon('alert') + '<div><ul style="margin:0">' + res.peringatan.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></div>' : ''),
      tombol: [
        { teks: ikon('eye', 'k') + 'Lihat laporan', kelas: 'netral', aksi: function () { Router.ke('#/laporan/' + res.id); } },
        { teks: ikon('plus', 'k') + 'Perjalanan berikutnya', kelas: 'primer', aksi: function () {
          HST.entry = HST.entry || {};
          HST.entry.lanjut = { idKapal: d.idKapal, tglBerangkat: d.tglTiba, tglTiba: d.tglTiba, pelBerangkat: d.pelTiba, pelTiba: d.pelBerangkat, laut: d.laut, cuaca: d.cuaca, course: '', speed: '', wind: d.wind };
          if (location.hash === '#/entry') Router.tampilkan(); else Router.ke('#/entry');
        } }
      ] });
  }
});
