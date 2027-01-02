/* inti.js — klien API (POST text/plain tanpa preflight), lapisan data SWR + batch + prefetch,
   sesi, router instan, dan komponen UI bersama. Standar gas-scale-turbo2 §4. */
var CFG = window.APP_CONFIG || {};
var NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];

/* ---------------- utilitas ---------------- */
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function esc(v) { return v === null || v === undefined ? '' : String(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
function hashData(d) { var s = JSON.stringify(d) || '', h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }
var fmt = {
  angka: function (n, d) { if (n === '' || n === null || n === undefined || !isFinite(n)) return '-'; return Number(n).toLocaleString('id-ID', { minimumFractionDigits: d || 0, maximumFractionDigits: d === undefined ? 2 : d }); },
  ringkas: function (n) { n = Number(n) || 0; var a = Math.abs(n); if (a >= 1e6) return (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt'; if (a >= 1e4) return (n / 1e3).toLocaleString('id-ID', { maximumFractionDigits: 0 }) + 'rb'; return n.toLocaleString('id-ID'); },
  tgl: function (s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? +m[3] + ' ' + BLN[+m[2] - 1] + ' ' + m[1] : (s || '-'); },
  /* Waktu laporan dikirim: tanggal di atas, jam di bawah. Draft belum punya waktu kirim. */
  kirim: function (r) {
    var m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(r.dikirim || '');
    if (!m) return r.status === 'DRAFT' ? '<span class="pil draft">Draft</span>' : '<span class="sub-sel">-</span>';
    return +m[3] + ' ' + BLN[+m[2] - 1] + ' ' + m[1] + '<div class="sub-sel">' + m[4] + ':' + m[5] + '</div>';
  },
  waktu: function (s) { var m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(s || ''); return m ? +m[3] + ' ' + BLN[+m[2] - 1] + ' ' + m[1] + ', ' + m[4] + ':' + m[5] : (s || '-'); },
  /* Wind tersimpan gabungan (W-10) dan ditampilkan "W - 10"; speed selalu satu angka di belakang titik (6.5) */
  wind: function (s) { return String(s === null || s === undefined ? '' : s).replace(/^\s*(NE|NW|SE|SW|N|E|S|W)\s*-\s*(\d)/i, function (m, a, k) { return a.toUpperCase() + ' - ' + k; }); },
  speed: function (n) { return n === '' || n === null || n === undefined || !isFinite(n) ? '-' : Math.abs(n * 10 - Math.round(n * 10)) < 1e-6 ? Number(n).toFixed(1) : String(n); },
  periode: function (p) { return p ? NAMA_BULAN[+p.slice(5, 7) - 1] + ' ' + p.slice(0, 4) : '-'; },
  durasi: function (j) { return Rumus.jamKeTeks(j); },
  delta: function (d) { if (d === null || d === undefined) return '<span class="ket">bulan lalu belum ada data</span>'; var naik = d >= 0; return '<span class="ket"><span class="' + (naik ? 'naik' : 'turun') + '">' + (naik ? '▲ +' : '▼ ') + fmt.angka(d, 1) + '%</span> dari bulan lalu</span>'; }
};
function periodeKini() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }
function tglKini() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function geserBulan(p, n) { var y = +p.slice(0, 4), m = +p.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + ('0' + (m + 1)).slice(-2); }
function opsiPeriode(pilih, jumlah) { var o = '', p = periodeKini(); for (var i = 0; i < (jumlah || 24); i++) { var x = geserBulan(p, -i); o += '<option value="' + x + '"' + (x === pilih ? ' selected' : '') + '>' + fmt.periode(x) + '</option>'; } if (pilih && pilih < geserBulan(p, -(jumlah || 24) + 1)) o += '<option value="' + pilih + '" selected>' + fmt.periode(pilih) + '</option>'; return o; }
function opsi(daftar, pilih, kosong) { return (kosong !== undefined ? '<option value="">' + esc(kosong) + '</option>' : '') + daftar.map(function (x) { return '<option value="' + esc(x.id) + '"' + (String(x.id) === String(pilih) ? ' selected' : '') + '>' + esc(x.nama) + '</option>'; }).join(''); }
function ref(jenis) { return (Sesi.boot && Sesi.boot.ref && Sesi.boot.ref[jenis]) || []; }
function namaRef(jenis, id) { var x = ref(jenis).filter(function (r) { return r.id === id; })[0]; return x ? x.nama : (id || '-'); }

/* ---------------- bilah progres ---------------- */
var Muat = { n: 0, t: null,
  mulai: function () { var b = $('#muat'); this.n++; if (!b) return; clearTimeout(this.t); b.classList.add('jalan'); b.style.width = '35%'; setTimeout(function () { if (Muat.n) b.style.width = '75%'; }, 400); },
  selesai: function () { var b = $('#muat'); this.n = Math.max(0, this.n - 1); if (!b || this.n) return; b.style.width = '100%'; this.t = setTimeout(function () { b.classList.remove('jalan'); b.style.width = '0'; }, 250); }
};

/* ---------------- klien API ---------------- */
var BACA = {};
function aksiBaca(daftar) { daftar.split(/\s+/).forEach(function (a) { if (a) BACA[a] = 1; }); }
aksiBaca('auth.boot auth.konfig akses.get dash.data monitor.data laporan.list laporan.get laporan.prev laporan.terakhir near.list laporan.ekspor master.list user.list audit.list notif.inapp notif.setelan notif.antrian setelan.get crm.list crm.interaksi blast.list blast.pratinjau migrasi.pindai auth.opsidaftar profil.foto fleetiq.status');
function ApiError(code, message, fields) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.fields = fields || null; }
ApiError.prototype = Object.create(Error.prototype);

var API = {
  token: '', putus: false, lastMs: 0, versiServer: '',
  panggil: function (action, payload, o) {
    o = o || {};
    var self = this, req = { action: action, token: this.token, payload: payload || {} };
    if (o.sesudah) req.payload._sesudah = o.sesudah;
    if (!o.diam) Muat.mulai();
    return this._kirim(req, o, 0).then(function (res) {
      if (!o.diam) Muat.selesai();
      if (res.tokenBaru) { self.token = res.tokenBaru; Sesi.simpanToken(res.tokenBaru); }
      if (res.ms != null) self.lastMs = res.ms;
      if (res.v) self.versiServer = res.v;
      if (res.nq > 0) kurasNotif();
      if (!res.ok) {
        var er = res.error || {};
        if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login') Sesi.berakhir(er.message);
        throw new ApiError(er.code, er.message, er.fields);
      }
      if (!BACA[action] && action !== 'batch') Data.setelahTulis(o.sesudah, res.sesudah);
      return o.lengkap ? res : res.data;
    }, function (err) {
      if (!o.diam) Muat.selesai();
      throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.');
    });
  },
  _kirim: function (req, o, coba) {
    var self = this, ctrl = window.AbortController ? new AbortController() : null;
    var batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 45000);
    var bolehUlang = BACA[req.action] || req.action === 'batch';
    if (!CFG.GAS_URL || /XXXX|TEMPEL/.test(CFG.GAS_URL)) return Promise.reject(new ApiError('CONFIG', 'Konfigurasi belum lengkap: isi GAS_URL di js/config.js.'));
    return fetch(CFG.GAS_URL, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(req), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) { clearTimeout(batas); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (t) { try { return JSON.parse(t); } catch (e) { throw new ApiError('CONFIG', 'Server membalas tidak valid. Periksa URL /exec dan akses "Siapa saja".'); } })
      .then(function (res) {
        self.putus = false; Status.online();
        if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
        return res;
      }, function (err) {
        clearTimeout(batas);
        if (err instanceof ApiError) throw err;
        if (bolehUlang && coba < 2) return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
        self.putus = true; Status.offline();
        throw new ApiError('JARINGAN', err && err.name === 'AbortError' ? 'Server tidak merespons (batas waktu). Coba lagi.' : 'Tidak dapat terhubung ke server. Periksa koneksi internet.');
      });
  },
  hangatkan: function (lingkup) {
    try { var k = 'warm_' + lingkup, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000 || !CFG.GAS_URL) return;
      sessionStorage.setItem(k, Date.now()); fetch(CFG.GAS_URL + '?w=' + lingkup, { mode: 'no-cors' }).catch(function () { }); } catch (e) { }
  }
};
var kurasNotif = debounce(function () { API.panggil('notif.kuras', {}, { diam: true }).catch(function () { }); }, 600);

/* ---------------- lapisan data ---------------- */
var Data = {
  c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000,
  kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
  ambil: function (a, p, o) {
    o = o || {}; var k = this.kunci(a, p), e = this.c[k], segar = o.ttl == null ? this.SEGAR : o.ttl;
    this.dipakai[k] = 1;
    if (e && !o.paksa && !e.tulis) {
      if (e.basi || Date.now() - e.t > segar) this._jaringan(a, p, k, true);
      return Promise.resolve(e.d);
    }
    return this._jaringan(a, p, k, false);
  },
  _jaringan: function (a, p, k, latar) {
    var self = this, ep = this.epoch;
    if (this.inflight[k]) return this.inflight[k];
    var pr = this._antre(a, p, latar).then(function (d) {
      delete self.inflight[k];
      if (ep !== self.epoch && latar) return d;
      var lama = self.c[k], h = hashData(d);
      self.c[k] = { d: d, t: Date.now(), h: h };
      self.simpanSesi();
      if (latar && lama && lama.h !== h && self.dipakai[k]) Router.segarkanDiam();
      return d;
    }, function (er) { delete self.inflight[k]; if (latar) return null; throw er; });
    this.inflight[k] = pr; return pr;
  },
  _antre: function (a, p, diam) {
    var self = this;
    return new Promise(function (ok, gagal) {
      if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); }
      self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
    });
  },
  _kirimAntre: function () {
    var q = this.antre; this.antre = null;
    while (q && q.length) {
      var paket = q.splice(0, 10);
      if (paket.length === 1) { var j = paket[0]; API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal); continue; }
      (function (paket) {
        API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: paket.every(function (j) { return j.diam; }) })
          .then(function (hasil) {
            paket.forEach(function (j, i) {
              var r = hasil[i] || {};
              if (r.tokenBaru) { API.token = r.tokenBaru; Sesi.simpanToken(r.tokenBaru); }
              if (r.ok) j.ok(r.data);
              else { if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message); j.gagal(new ApiError((r.error || {}).code, (r.error || {}).message)); }
            });
          }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
      })(paket);
    }
  },
  setelahTulis: function (minta, hasil) {
    this.epoch++; var c = this.c, self = this;
    Object.keys(c).forEach(function (k) { c[k].basi = true; c[k].tulis = true; });
    (hasil || []).forEach(function (r, i) { var q = minta && minta[i]; if (r && r.ok && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; });
    this.simpanSesi();
  },
  hapusSemua: function () { this.c = {}; this.inflight = {}; this.epoch++; try { sessionStorage.removeItem('swr_' + Sesi.uid); } catch (e) { } },
  prefetch: function (daftar, segera) {
    var self = this, f = function () { daftar.forEach(function (x) { var k = self.kunci(x[0], x[1]); if (!self.c[k] && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true); }); };
    if (segera) f(); else if (window.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 900);
  },
  simpanSesi: debounce(function () {
    try { var o = {}; Object.keys(Data.c).filter(function (k) { return k.indexOf('laporan.ekspor') !== 0; }).sort(function (a, b) { return Data.c[b].t - Data.c[a].t; }).slice(0, 30).forEach(function (k) { o[k] = Data.c[k]; }); sessionStorage.setItem('swr_' + Sesi.uid, JSON.stringify(o)); } catch (e) { }
  }, 1200),
  pulihkanSesi: function () { try { var o = JSON.parse(sessionStorage.getItem('swr_' + Sesi.uid) || '{}'); Object.keys(o).forEach(function (k) { o[k].basi = true; delete o[k].tulis; Data.c[k] = o[k]; }); } catch (e) { } }
};
function Q(a, p, o) { return Data.ambil(a, p, o); }
function T(a, p, o) { return API.panggil(a, p, o); }

/* ---------------- status jaringan ---------------- */
var Status = {
  offline: function () { if ($('#offline')) return; document.body.insertAdjacentHTML('beforeend', '<div class="offline" id="offline" role="status">' + ikon('wifioff', 'k') + ' Koneksi terputus — menampilkan data terakhir</div>'); },
  online: function () { var e = $('#offline'); if (e) e.remove(); }
};
window.addEventListener('online', function () { Status.online(); });

/* ---------------- sesi ---------------- */
var Sesi = {
  uid: '', me: null, boot: null,
  muat: function () { try { API.token = localStorage.getItem('ptp_token') || ''; this.me = JSON.parse(localStorage.getItem('ptp_me') || 'null'); this.uid = this.me ? this.me.id : ''; } catch (e) { } return !!(API.token && this.me); },
  simpan: function (token, me) { API.token = token; this.me = me; this.uid = me.id; try { localStorage.setItem('ptp_token', token); localStorage.setItem('ptp_me', JSON.stringify(me)); } catch (e) { } },
  simpanToken: function (t) { try { localStorage.setItem('ptp_token', t); } catch (e) { } },
  terapkanBoot: function (b) { this.boot = b; this.me = b.me; this.uid = b.me.id; try { localStorage.setItem('ptp_me', JSON.stringify(b.me)); localStorage.setItem('ptp_boot_' + b.me.id, JSON.stringify(b)); } catch (e) { } },
  bootTersimpan: function () { try { return JSON.parse(localStorage.getItem('ptp_boot_' + this.uid) || 'null'); } catch (e) { return null; } },
  muatBoot: function () { return API.panggil('auth.boot', {}).then(function (b) { Sesi.terapkanBoot(b); return b; }); },
  hapus: function () {
    Data.hapusSemua();
    try { localStorage.removeItem('ptp_token'); localStorage.removeItem('ptp_me'); if (this.uid) { localStorage.removeItem('ptp_boot_' + this.uid); localStorage.removeItem('ptp_foto_' + this.uid); } } catch (e) { }
    API.token = ''; this.me = null; this.boot = null; this.uid = ''; HST = {};
  },
  berakhir: function (pesan) { if (!this.me) return; this.hapus(); App.tampilMasuk(pesan || 'Sesi berakhir. Silakan masuk kembali.'); },
  peran: function () { return this.me ? this.me.peran : ''; },
  /* halaman awal setelah masuk: ditentukan server per peran & hak akses (Kapal → Entry Data) */
  awal: function () { var b = this.boot; return (b && b.awal && Halaman[b.awal] ? b.awal : (b && b.menu && b.menu[0] && Halaman[b.menu[0].id] ? b.menu[0].id : 'dashboard')); },
  boleh: function (idMenu) { return !!(this.boot && this.boot.menu.some(function (m) { return m.id === idMenu; })); }
};

/* ---------------- router ---------------- */
var Halaman = {}, HST = {};
var Router = {
  seq: 0, kini: null,
  daftar: function (id, def) { Halaman[id] = def; },
  urai: function () {
    var h = (location.hash || '#/').slice(2), q = {}, bagian = h.split('?'), jalur = bagian[0].split('/');
    (bagian[1] || '').split('&').forEach(function (x) { if (!x) return; var kv = x.split('='); q[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || ''); });
    return { id: jalur[0] || Sesi.awal(), sub: jalur.slice(1), q: q };
  },
  ke: function (hash) { if (location.hash === hash) this.tampilkan(); else location.hash = hash; },
  tampilkan: function (o) {
    o = o || {};
    var r = this.urai(), def = Halaman[r.id], wadah = $('#isi'); if (!wadah) return;
    if (!def || (def.menu !== false && !Sesi.boleh(def.menu || r.id))) { var awal = Sesi.awal(); r = { id: awal, sub: [], q: {} }; def = Halaman[awal] || Halaman.dashboard; if (location.hash !== '#/' + awal) history.replaceState(null, '', '#/' + awal); }
    var seq = ++this.seq, self = this, gulir = o.diam ? window.scrollY : 0;
    this.kini = r; App.tandaiMenu(r.id); document.title = (def.judul || 'PTP') + ' — PORT TO PORT REPORT 2027'; App.setJudulHal(def.judul);
    var el = document.createElement('div'); el.className = 'isi-hal';
    var nanti = [];
    var ctx = { el: el, id: r.id, sub: r.sub, q: r.q, seq: seq, st: (HST[r.id] = HST[r.id] || {}), ulang: !!(o.diam || o.redup),
      basi: function () { return seq !== self.seq; },
      nanti: function (fn) { nanti.push(fn); },
      on: function (ev, sel, fn) { el.addEventListener(ev, function (e) { var t = e.target.closest(sel); if (t && el.contains(t)) fn(e, t); }); },
      aksi: function (nama, fn) { ctx.on('click', '[data-aksi="' + nama + '"]', function (e, t) { e.preventDefault(); fn(t, e); }); }
    };
    var kerangkaT = null;
    if (!o.diam && !o.redup) kerangkaT = setTimeout(function () { if (seq === self.seq) { wadah.innerHTML = '<div class="isi-hal">' + kerangka(def.kerangka) + '</div>'; } }, 90);
    if (o.redup) $('.konten').classList.add('meredup');
    return Promise.resolve().then(function () { return def.render(ctx); }).then(function () {
      clearTimeout(kerangkaT); if (seq !== self.seq) return;
      $('.konten').classList.remove('meredup');
      if (o.diam) el.style.animation = 'none';
      wadah.replaceChildren(el);
      if (o.diam) window.scrollTo(0, gulir); else if (!o.redup) window.scrollTo(0, 0);
      nanti.forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
    }, function (err) {
      clearTimeout(kerangkaT); if (seq !== self.seq) return;
      $('.konten').classList.remove('meredup');
      if (o.diam) return;
      wadah.innerHTML = '<div class="isi-hal"><div class="kartu"><div class="kosong">' + ikon('alert', 'b') + '<b>Halaman gagal dimuat</b><span>' + esc(err.message) + '</span><button class="btn primer" onclick="Router.muatUlang(true)">' + ikon('refresh') + ' Coba lagi</button></div></div></div>';
    });
  },
  segarkanDiam: debounce(function () { if ($('.lapis')) return; Router.tampilkan({ diam: true }); }, 120),
  muatUlang: function (paksa) { if (paksa) Object.keys(Data.c).forEach(function (k) { Data.c[k].basi = true; Data.c[k].tulis = true; }); return Router.tampilkan({ redup: true }); }
};

/* ---------------- komponen UI ---------------- */
function toast(jenis, pesan, lama) {
  var w = $('.toasts'); if (!w) { w = document.createElement('div'); w.className = 'toasts'; w.setAttribute('aria-live', 'polite'); document.body.appendChild(w); }
  var t = document.createElement('div'); t.className = 'toast ' + jenis;
  t.innerHTML = ikon({ sukses: 'checkc', galat: 'xc', waspada: 'alert', info: 'info' }[jenis] || 'info') + '<div>' + esc(pesan) + '</div>';
  w.appendChild(t); setTimeout(function () { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(function () { t.remove(); }, 300); }, lama || 3800);
}
function galat(er) { toast('galat', (er && er.message) || 'Terjadi kesalahan.', 5500); }

function modal(o) {
  var lapis = document.createElement('div'); lapis.className = 'lapis' + (o.laci ? ' laci' : '');
  lapis.innerHTML = '<div class="modal' + (o.lebar ? ' lebar' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(o.judul) + '"><header><h3>' + esc(o.judul) + '</h3><button class="btn-ikon" data-tutup aria-label="Tutup">' + ikon('x') + '</button></header><div class="badan">' + (o.isi || '') + '</div>' + ((o.tombol || []).length ? '<footer></footer>' : '') + '</div>';
  var m = { el: lapis, badan: $('.badan', lapis), tutup: function () { lapis.remove(); document.removeEventListener('keydown', esc_); if (o.saatTutup) o.saatTutup(); } };
  var esc_ = function (e) { if (e.key === 'Escape') m.tutup(); };
  (o.tombol || []).forEach(function (b) {
    var btn = document.createElement('button'); btn.className = 'btn ' + (b.kelas || 'netral'); btn.type = 'button'; btn.innerHTML = b.teks;
    btn.onclick = function () {
      if (!b.aksi) return m.tutup();
      var hasil = b.aksi(m, btn);
      if (hasil && hasil.then) { btn.classList.add('sibuk'); hasil.then(function (r) { btn.classList.remove('sibuk'); if (r !== false) m.tutup(); }, function (er) { btn.classList.remove('sibuk'); if (er && er.fields) galatForm(m.badan, er.fields); galat(er); }); }
      else if (hasil !== false) m.tutup();
    };
    $('footer', lapis).appendChild(btn);
  });
  $('[data-tutup]', lapis).onclick = m.tutup;
  lapis.addEventListener('mousedown', function (e) { if (e.target === lapis) m.tutup(); });
  document.addEventListener('keydown', esc_);
  document.body.appendChild(lapis);
  var f = $('input:not([type=hidden]):not([readonly]), select, textarea', m.badan); if (f && !o.tanpaFokus) setTimeout(function () { f.focus(); }, 30);
  if (o.saatBuka) o.saatBuka(m);
  return m;
}
function konfirmasi(o) {
  return new Promise(function (selesai) {
    var isi = '<p style="margin:0">' + o.pesan + '</p>' + (o.alasan ? '<div class="fld"><label for="kAlasan">Alasan <span class="wajib">*</span></label><textarea class="inp" id="kAlasan" name="alasan" maxlength="300" placeholder="Tuliskan alasan…"></textarea></div>' : '');
    var dipilih = false;
    modal({ judul: o.judul, isi: isi, tanpaFokus: !o.alasan, saatTutup: function () { if (!dipilih) selesai(null); }, tombol: [
      { teks: 'Batal', kelas: 'netral' },
      { teks: o.ok || 'Ya, lanjutkan', kelas: o.bahaya ? 'bahaya' : 'primer', aksi: function (m) {
        var alasan = o.alasan ? $('#kAlasan', m.badan).value.trim() : '';
        if (o.alasan && !alasan) { galatForm(m.badan, { alasan: 'Alasan wajib diisi.' }); return false; }
        dipilih = true; selesai({ alasan: alasan });
      } }
    ] });
  });
}
function nilaiForm(el) {
  var o = {};
  $$('[name]', el).forEach(function (i) { if (i.type === 'checkbox') o[i.name] = i.checked; else if (i.type === 'radio') { if (i.checked) o[i.name] = i.value; } else o[i.name] = i.value.trim(); });
  return o;
}
function bersihkanGalat(el) { $$('.inp.salah', el).forEach(function (i) { i.classList.remove('salah'); i.removeAttribute('aria-invalid'); }); $$('small.galat', el).forEach(function (s) { s.remove(); }); }
function galatForm(el, fields) {
  bersihkanGalat(el); var pertama = null;
  Object.keys(fields || {}).forEach(function (k) {
    var i = $('[name="' + k + '"]', el); if (!i) return;
    i.classList.add('salah'); i.setAttribute('aria-invalid', 'true');
    var fld = i.closest('.fld'); if (fld) fld.insertAdjacentHTML('beforeend', '<small class="galat">' + esc(fields[k]) + '</small>');
    if (!pertama) pertama = i;
  });
  if (pertama) { pertama.focus({ preventScroll: true }); pertama.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
}
function sibuk(btn, pr) { btn.classList.add('sibuk'); return pr.then(function (r) { btn.classList.remove('sibuk'); return r; }, function (e) { btn.classList.remove('sibuk'); throw e; }); }

function kosong(judul, pesan, cta) {
  return '<div class="kosong"><svg class="ilus" viewBox="0 0 120 90" aria-hidden="true"><path d="M8 70c6 5 11 5 17 0s11-5 17 0 11 5 17 0 11-5 17 0 11 5 17 0 11-5 19 0" fill="none" stroke="var(--garis)" stroke-width="3" stroke-linecap="round"/><path d="M34 58h52l-8 12H42z" fill="var(--t-biru)" stroke="var(--aktif)" stroke-width="2.5" stroke-linejoin="round"/><path d="M46 58V40h22l8 18" fill="none" stroke="var(--aktif)" stroke-width="2.5" stroke-linejoin="round"/><path d="M58 40V26M58 26l12 6-12 4" fill="none" stroke="var(--redup)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg><b>' + esc(judul) + '</b><span>' + (pesan || '') + '</span>' + (cta || '') + '</div>';
}
function kerangka(jenis) {
  var b = function (w, h) { return '<div class="blok" style="width:' + w + ';height:' + h + 'px"></div>'; };
  var kepala = '<div class="kerangka" style="display:grid;gap:8px;margin-bottom:20px">' + b('280px', 30) + b('420px', 16) + '</div>';
  if (jenis === 'tabel') return kepala + '<div class="kartu kerangka" style="padding:16px;display:grid;gap:12px">' + b('100%', 40) + [1, 2, 3, 4, 5, 6, 7].map(function () { return b('100%', 28); }).join('') + '</div>';
  if (jenis === 'form') return kepala + '<div class="g-entri"><div class="kartu kerangka" style="padding:20px;display:grid;gap:14px">' + [1, 2, 3, 4, 5].map(function () { return b('100%', 40); }).join('') + '</div><div class="kartu kerangka" style="padding:20px;display:grid;gap:12px">' + [1, 2, 3, 4].map(function () { return b('100%', 22); }).join('') + '</div></div>';
  return kepala + '<div class="grid g-kpi kerangka">' + [1, 2, 3, 4].map(function () { return b('100%', 96); }).join('') + '</div><div class="sela"></div><div class="grid g-dash kerangka">' + b('100%', 280) + b('100%', 280) + b('100%', 280) + '</div>';
}
function pilStatus(s) {
  return s === 'TERKIRIM' ? '<span class="pil sukses">' + ikon('check', 'k') + 'Terkirim</span>' : s === 'DRAFT' ? '<span class="pil draft">Draft</span>' : '<span class="pil draft">' + esc(s) + '</span>';
}
function pilFO(s) { return s === 'ANOMALI' ? '<span class="pil anomali">' + ikon('alert', 'k') + 'Anomali</span>' : s === 'BOROS' ? '<span class="pil bahaya">' + ikon('alert', 'k') + 'Boros</span>' : s === 'NORMAL' ? '<span class="pil sukses">Normal</span>' : s === 'WASPADA' ? '<span class="pil waspada">Waspada</span>' : s === 'EFISIEN' ? '<span class="pil sukses">Efisien</span>' : '<span class="sub-sel">-</span>'; }
function pilPeran(p, label) { return '<span class="pil kecil r-' + esc(p) + '">' + esc((label || p || '').replace('_', ' ')).toUpperCase() + '</span>'; }
function paging(total, hal, per) {
  var n = Math.max(1, Math.ceil(total / per)), b = '';
  var tombol = function (i, label, aktif, mati) { return '<button type="button" data-hal="' + i + '"' + (aktif ? ' class="aktif" aria-current="page"' : '') + (mati ? ' disabled' : '') + '>' + label + '</button>'; };
  b += tombol(hal - 1, '‹', false, hal <= 1);
  var awal = Math.max(1, hal - 2), akhir = Math.min(n, awal + 4); awal = Math.max(1, akhir - 4);
  for (var i = awal; i <= akhir; i++) b += tombol(i, i, i === hal);
  b += tombol(hal + 1, '›', false, hal >= n);
  var dari = total ? (hal - 1) * per + 1 : 0, sampai = Math.min(total, hal * per);
  return '<div class="paging"><span>Menampilkan ' + fmt.angka(dari) + '–' + fmt.angka(sampai) + ' dari ' + fmt.angka(total) + '</span><div class="hal">' + b + '</div></div>';
}

/* ---------------- cetak / PDF ---------------- */
function cetakTabel(judul, sub, kolom, baris, kolomAngka) {
  var c = $('#cetak'); if (!c) { c = document.createElement('div'); c.id = 'cetak'; document.body.appendChild(c); }
  kolomAngka = kolomAngka || {};
  c.innerHTML = '<h1>' + esc(judul) + '</h1><p>' + esc(sub) + '</p><table><thead><tr>' + kolom.map(function (k) { return '<th>' + esc(k) + '</th>'; }).join('') + '</tr></thead><tbody>' +
    baris.map(function (r) { return '<tr>' + r.map(function (v, i) { return '<td' + (kolomAngka[i] ? ' class="num"' : '') + '>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  setTimeout(function () { window.print(); }, 50);
}
