/* ==========================================================================
   admin-sistem.js — Pengaturan (branding, keamanan, data dummy), Role &
   Pengguna, Backup & Migrasi database, Audit Log.
   ========================================================================== */
'use strict';

function setSettingsLokal(s) {
  if (!A.boot) A.boot = {};
  A.boot.settings = Object.assign({}, A.boot.settings, s); cacheSet('adm:boot', A.boot, true);
  brandApply(A.boot.settings);
  const b = $('.side-brand b'); if (b) b.textContent = A.boot.settings.nama_sekolah || 'Sekolah';
}
function ruas(label, html, help, full) { return '<div class="field' + (full ? ' full' : '') + '"><span class="label">' + label + '</span>' + html + (help ? '<p class="help">' + help + '</p>' : '') + '</div>'; }
function inp(name, v, attr) { return '<input class="input" name="' + name + '" value="' + esc(v || '') + '" ' + (attr || '') + ' aria-label="' + name + '">'; }
function tarea(name, v, rows, attr) { return '<textarea class="textarea" name="' + name + '" rows="' + (rows || 3) + '" ' + (attr || '') + ' aria-label="' + name + '">' + esc(v || '') + '</textarea>'; }

// ==========================================================================
//  HALAMAN: PENGATURAN
// ==========================================================================

const PG = { tab: 'umum' };
regPage('pengaturan', { title: 'Pengaturan', group: 'Sistem & Log', roles: ['superadmin', 'admin'], render: renderPengaturan });

function renderPengaturan(el, param, baru) {
  const tabs = [['umum', 'Identitas & Branding', 'palette'], ['teks', 'Teks Situs', 'type']].concat(isSA() ? [['keamanan', 'Login & Keamanan', 'shield-check']] : []).concat([['dummy', 'Data Contoh', 'eraser']]);
  if (baru) {
    el.innerHTML = pageHead('Pengaturan', 'Identitas sekolah, warna brand, teks situs, keamanan login, dan pembersihan data contoh.') +
      '<div class="tabs" id="pgTabs" role="tablist">' + tabs.map(t => '<button type="button" data-t="' + t[0] + '" role="tab">' + ic(t[2]) + esc(t[1]) + '</button>').join('') + '</div>' + tabs.map(t => '<div data-tab="' + t[0] + '" hidden></div>').join('');
    $('#pgTabs', el).onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) go('pengaturan', b.dataset.t); };
  }
  PG.tab = tabs.some(t => t[0] === param) ? param : (tabs.some(t => t[0] === PG.tab) ? PG.tab : 'umum');
  $$('#pgTabs button', el).forEach(b => { b.classList.toggle('on', b.dataset.t === PG.tab); b.setAttribute('aria-selected', b.dataset.t === PG.tab); });
  $$('[data-tab]', el).forEach(x => x.hidden = x.dataset.tab !== PG.tab);
  const box = $('[data-tab="' + PG.tab + '"]', el);
  if (PG.tab === 'umum' || PG.tab === 'teks') {
    const s = (A.boot && A.boot.settings) || {};
    if (!(A.dirty && A.dirty.page === 'pengaturan')) gambarSetelan(el, box, PG.tab, s);
    swr('pengaturan', 'pengaturan.get', {}, (d, dariCache) => { if (!dariCache && !(A.dirty && A.dirty.page === 'pengaturan')) { setSettingsLokal(d); gambarSetelan(el, box, PG.tab, d); } }, { userKey: true, fresh: 30000 });
  } else if (PG.tab === 'keamanan') gambarKeamanan(el, box);
  else gambarDummy(el, box);
}
function gambarSetelan(el, box, tab, s) {
  const umum = tab === 'umum';
  box.innerHTML = '<form class="stack" style="gap:18px" novalidate data-setelan>' + (umum ?
    '<div class="grid-2"><section class="panel"><div class="panel-h"><h2>Identitas Sekolah</h2></div><div class="panel-b form-grid">' +
      ruas('Nama sekolah <span class="req">*</span>', inp('nama_sekolah', s.nama_sekolah, 'maxlength="120"'), '', true) + ruas('Singkatan', inp('singkatan', s.singkatan, 'maxlength="12"')) + ruas('Tahun berdiri', inp('tahun_berdiri', s.tahun_berdiri, 'inputmode="numeric" maxlength="4"')) +
      ruas('Tagline', inp('tagline', s.tagline, 'maxlength="160"'), '', true) + ruas('Deskripsi singkat', tarea('deskripsi', s.deskripsi, 3, 'maxlength="600"'), 'Tampil di hero & mesin pencari.', true) +
      ruas('Akreditasi', inp('akreditasi', s.akreditasi, 'maxlength="10" placeholder="A / Unggul"')) + ruas('Lembaga akreditasi', inp('akreditasi_detail', s.akreditasi_detail, 'maxlength="120"')) +
      ruas('Jenjang diselenggarakan', inp('jenjang', s.jenjang, 'placeholder="SD,SMP,SMA"'), 'Pisahkan dengan koma.', true) + '</div></section>' +
    '<section class="panel"><div class="panel-h"><h2>Brand &amp; Tampilan</h2></div><div class="panel-b stack" style="gap:16px">' +
      ruas('Logo sekolah', imgPicker('logo_id', s.logo_id, 'Branding'), 'PNG transparan disarankan · maksimal lebar 600px.') +
      '<div class="form-grid">' + ruas('Warna utama', '<div class="color-in"><input type="color" data-col="warna_primer" value="' + esc(s.warna_primer || '#0A2A5E') + '" aria-label="Pilih warna utama"><input class="input sm" name="warna_primer" value="' + esc(s.warna_primer || '#0A2A5E') + '" maxlength="7" style="border:0;min-height:32px;padding:0" aria-label="Kode warna utama"></div>', 'Header, sidebar, tombol sekunder.') +
      ruas('Warna aksen (CTA)', '<div class="color-in"><input type="color" data-col="warna_aksen" value="' + esc(s.warna_aksen || '#FFC72C') + '" aria-label="Pilih warna aksen"><input class="input sm" name="warna_aksen" value="' + esc(s.warna_aksen || '#FFC72C') + '" maxlength="7" style="border:0;min-height:32px;padding:0" aria-label="Kode warna aksen"></div>', 'Tombol Daftar & sorotan.') + '</div>' +
      ruas('Mode tampilan bawaan pengunjung', '<div class="seg" id="pgMode">' + [['otomatis', 'Ikuti perangkat'], ['terang', 'Terang'], ['gelap', 'Gelap']].map(m => '<button type="button" data-m="' + m[0] + '" class="' + ((s.mode_default || 'otomatis') === m[0] ? 'on' : '') + '">' + m[1] + '</button>').join('') + '</div><input type="hidden" name="mode_default" value="' + esc(s.mode_default || 'otomatis') + '">', 'Pengunjung tetap bisa mengganti mode lewat tombol di header.') +
      ruas('Latar halaman login admin', imgPicker('login_bg_id', s.login_bg_id, 'Branding'), 'Kosongkan untuk memakai gambar hero pertama.') +
      '<div class="brand-prev"><span class="crest" style="background:var(--navy)">' + ic('graduation-cap') + '</span><div class="grow"><b data-prev-nama>' + esc(s.nama_sekolah || '') + '</b><small>Pratinjau warna</small></div><span class="btn btn-gold btn-sm" style="pointer-events:none">Daftar Sekarang</span></div></div></section></div>'
    : '<div class="grid-2"><section class="panel"><div class="panel-h"><h2>Teks Landing Page</h2></div><div class="panel-b form-grid">' +
      ruas('Teks banner pendaftaran', tarea('teks_banner_ppdb', s.teks_banner_ppdb, 3, 'maxlength="400"'), '', true) +
      ruas('Judul catatan biaya', inp('biaya_catatan_judul', s.biaya_catatan_judul, 'maxlength="120"'), '', true) + ruas('Isi catatan biaya', tarea('biaya_catatan', s.biaya_catatan, 4, 'maxlength="1200"'), '', true) +
      ruas('Deskripsi footer', tarea('footer_deskripsi', s.footer_deskripsi, 3, 'maxlength="400"'), '', true) + '</div></section>' +
    '<section class="panel"><div class="panel-h"><h2>SEO &amp; Tautan</h2></div><div class="panel-b form-grid">' +
      ruas('Deskripsi meta (SEO)', tarea('meta_deskripsi', s.meta_deskripsi, 3, 'maxlength="300"'), 'Ringkasan yang tampil di hasil pencarian Google (±155 karakter).', true) +
      ruas('URL portal publik (APP_URL)', '<div class="row" style="gap:8px">' + inp('APP_URL', s.APP_URL, 'placeholder="https://username.github.io/ppdb/"') + '<button type="button" class="btn btn-soft btn-sm" data-pg="url">Pakai URL ini</button></div>', 'Dipakai di tautan cek status pada WhatsApp & email.', true) +
      ruas('Nama pengirim email', inp('EMAIL_NAMA_PENGIRIM', s.EMAIL_NAMA_PENGIRIM, 'maxlength="80"'), '', true) + '</div></section></div>') +
    '<div class="save-bar" data-pgsave hidden><span class="icon-pocket" style="background:rgba(255,255,255,.1);color:var(--gold);width:40px;height:40px">' + ic('settings') + '</span><div class="grow"><b>Perubahan belum disimpan</b><span>Perubahan langsung tampil di situs setelah disimpan.</span></div><button type="button" class="btn btn-ghost" style="color:#fff" data-pg="batal">Batalkan</button><button type="button" class="btn btn-gold" data-pg="simpan">' + ic('save') + 'Simpan Pengaturan</button></div></form>';
  const form = $('[data-setelan]', box);
  bindImgPickers(form);
  const ubah = () => { A.dirty = { page: 'pengaturan', pesan: 'Pengaturan belum disimpan. Tinggalkan halaman?' }; $('[data-pgsave]', box).hidden = false; };
  form.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.col) { $('[name=' + t.dataset.col + ']', form).value = t.value.toUpperCase(); }
    if (t.name === 'warna_primer' || t.name === 'warna_aksen') { if (/^#[0-9a-f]{6}$/i.test(t.value)) $('[data-col=' + t.name + ']', form).value = t.value; }
    if (t.dataset.col || t.name === 'warna_primer' || t.name === 'warna_aksen') { const v = formData(form); if (/^#[0-9a-f]{6}$/i.test(v.warna_primer) && /^#[0-9a-f]{6}$/i.test(v.warna_aksen)) brandApply({ warna_primer: v.warna_primer, warna_aksen: v.warna_aksen }); }
    if (t.name === 'nama_sekolah') { const n = $('[data-prev-nama]', form); if (n) n.textContent = t.value; }
    ubah();
  });
  form.addEventListener('click', async (e) => {
    const m = e.target.closest('#pgMode [data-m]'), b = e.target.closest('[data-pg]');
    if (m) { $$('#pgMode button', form).forEach(x => x.classList.toggle('on', x === m)); $('[name=mode_default]', form).value = m.dataset.m; ubah(); return; }
    if (!b) return;
    if (b.dataset.pg === 'url') { $('[name=APP_URL]', form).value = location.href.replace(/admin\.html.*$/, '').replace(/[#?].*$/, ''); ubah(); }
    else if (b.dataset.pg === 'batal') { A.dirty = null; brandApply((A.boot || {}).settings || {}); gambarSetelan(el, box, tab, (A.boot || {}).settings || {}); }
    else if (b.dataset.pg === 'simpan') {
      const v = formData(form);
      if (v.nama_sekolah !== undefined && !v.nama_sekolah.trim()) return toast('Nama sekolah wajib diisi.', 'warn');
      if ((v.warna_primer && !/^#[0-9a-f]{6}$/i.test(v.warna_primer)) || (v.warna_aksen && !/^#[0-9a-f]{6}$/i.test(v.warna_aksen))) return toast('Format warna harus #RRGGBB.', 'warn');
      if (v.APP_URL && !/^https?:\/\//.test(v.APP_URL)) return toast('URL portal harus diawali https://', 'warn');
      btnLoading(b, true, 'Menyimpan…');
      const r = await api('pengaturan.save', { values: v });
      btnLoading(b, false);
      if (!r.success) return toast(r.message, 'err', 'Gagal menyimpan');
      A.dirty = null; setSettingsLokal(r.data); cacheSet('pengaturan', r.data, true); gambarSetelan(el, box, tab, r.data); toast('Pengaturan disimpan & langsung tampil di situs.', 'ok');
    }
  });
}
function gambarKeamanan(el, box) {
  const asal = location.origin;
  box.innerHTML = '<div class="grid-2"><section class="panel"><div class="panel-h"><div class="row"><span class="icon-pocket" style="width:40px;height:40px">' + ic('key-round') + '</span><div><h2>Login Google (OAuth 2.0)</h2><p>Client ID disimpan di Script Properties.</p></div></div></div><div class="panel-b stack" style="gap:14px" id="kmGoogle"><div class="sk" style="height:46px"></div></div></section>' +
    '<section class="panel"><div class="panel-h"><div class="row"><span class="icon-pocket" style="width:40px;height:40px;background:var(--st-cad-bg);color:var(--st-cad-fg)">' + ic('life-buoy') + '</span><div><h2>Akses Darurat</h2><p>Satu akun cadangan bila login Google bermasalah.</p></div></div></div><div class="panel-b stack" style="gap:14px" id="kmDarurat"><div class="sk" style="height:46px"></div></div></section></div>';
  swr('keamanan', 'keamanan.info', {}, (k) => {
    $('#kmGoogle', box).innerHTML = ruas('Google OAuth Client ID', '<input class="input mono" id="kmCid" value="' + esc(k.googleClientId) + '" placeholder="xxxxxxxx.apps.googleusercontent.com" aria-label="Client ID">') +
      '<div class="row wrap" style="gap:8px"><button type="button" class="btn btn-navy btn-sm" data-km="cid">' + ic('save') + 'Simpan Client ID</button><span class="small ' + (k.googleClientId ? '' : 'muted') + '">' + (k.googleClientId ? '<span class="status-dot on"></span> Login Google aktif' : 'Belum diisi — hanya akses darurat yang bisa dipakai') + '</span></div>' +
      '<details class="ins-adv"><summary>' + ic('circle-help') + 'Cara membuat Client ID</summary><ol class="small stack" style="gap:6px;margin:10px 0 0 18px"><li>Buka <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener">Google Cloud Console → Credentials</a>.</li><li>Create credentials → <b>OAuth client ID</b> → tipe <b>Web application</b>.</li>' +
      '<li>Di <b>Authorized JavaScript origins</b> tambahkan: <span class="code">' + esc(asal) + '</span> <button type="button" class="btn btn-icon sm btn-ghost" data-a="copy" data-text="' + esc(asal) + '" aria-label="Salin origin">' + ic('copy') + '</button></li><li>Salin Client ID, tempel di atas, lalu Simpan.</li></ol></details>';
    $('#kmDarurat', box).innerHTML = '<div class="kvs"><div><span>Nama pengguna</span><b class="mono">' + esc(k.daruratUser || '—') + '</b></div><div><span>Status</span><b>' + (k.daruratTerkunci ? '<span style="color:var(--danger)">Terkunci sementara</span>' : 'Siaga') + '</b></div>' +
      '<div class="full"><span>Alamat login darurat (rahasiakan)</span><b class="mono" style="font-size:13px">' + esc(location.href.replace(/#.*$/, '') + '#/darurat') + '</b></div></div>' +
      (k.daruratTerkunci ? '<button type="button" class="btn btn-sm btn-soft" data-km="buka">' + ic('lock-open') + 'Buka kunci sekarang</button>' : '') +
      '<div class="form-grid" style="gap:12px">' + ruas('Nama pengguna baru', '<input class="input" id="kmUser" value="' + esc(k.daruratUser) + '" autocomplete="off" aria-label="Nama pengguna darurat">') +
      ruas('Kata sandi baru', '<div class="row" style="gap:6px"><input class="input mono" id="kmPass" autocomplete="new-password" placeholder="min. 12 karakter, huruf & angka" aria-label="Kata sandi darurat"><button type="button" class="btn btn-icon btn-soft" data-km="gen" title="Buat kata sandi acak" aria-label="Buat kata sandi acak">' + ic('wand-sparkles') + '</button></div>') + '</div>' +
      '<button type="button" class="btn btn-gold btn-sm" data-km="rot" style="align-self:flex-start">' + ic('rotate-ccw') + 'Rotasi kredensial darurat</button><p class="xs muted">Kata sandi di-hash (HMAC + salt) — tidak bisa dilihat kembali. Rotasi mengakhiri semua sesi darurat yang aktif.</p>';
  }, { userKey: true, fresh: 0, onError: (r) => toast(r.message, 'err') });
  box.onclick = async (e) => {
    const b = e.target.closest('[data-km]'); if (!b) return;
    const k = b.dataset.km;
    if (k === 'gen') { const cs = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', a = new Uint32Array(16); crypto.getRandomValues(a); let p = Array.from(a, x => cs[x % cs.length]).join(''); if (!/\d/.test(p)) p = p.slice(0, 15) + '7'; $('#kmPass', box).value = p; return; }
    let body;
    if (k === 'cid') { const v = $('#kmCid', box).value.trim(); if (v && !/\.apps\.googleusercontent\.com$/.test(v)) return toast('Client ID harus berakhiran .apps.googleusercontent.com', 'warn'); body = { googleClientId: v }; }
    else if (k === 'buka') body = { bukaKunci: true };
    else if (k === 'rot') {
      const u = $('#kmUser', box).value.trim(), p = $('#kmPass', box).value;
      if (p.length < 12 || !/[A-Za-z]/.test(p) || !/\d/.test(p)) return toast('Kata sandi minimal 12 karakter, berisi huruf dan angka.', 'warn');
      if (!(await confirmDlg({ title: 'Rotasi kredensial darurat?', html: 'Catat kata sandi baru di tempat aman <b>sebelum</b> melanjutkan:<br><span class="code" style="font-size:14px">' + esc(p) + '</span>', ok: 'Saya sudah mencatat, rotasi', icon: 'key-round' }))) return;
      body = { daruratUser: u, daruratPassword: p };
    }
    btnLoading(b, true, '');
    const r = await api('keamanan.save', body);
    btnLoading(b, false);
    if (!r.success) return toast(r.message, 'err');
    cacheSet('keamanan', r.data, true); toast(r.message, 'ok');
    if (k === 'cid') { cacheDel('auth:cfg'); if (A.boot) { A.boot.keamanan = Object.assign({}, A.boot.keamanan, { googleClientId: !!body.googleClientId }); } }
    gambarKeamanan(el, box);
  };
}
function gambarDummy(el, box) {
  const label = { Hero: 'Hero banner', Keunggulan: 'Keunggulan', Profil: 'Profil', Prestasi: 'Prestasi', Fasilitas: 'Fasilitas', Berita: 'Berita', Kegiatan: 'Kegiatan', Biaya: 'Biaya', Kontak: 'Kontak', Pendaftar: 'Pendaftar contoh', Periode_PPDB: 'Periode contoh' };
  const gambar = (d) => {
    const j = d.jumlah || {}, konten = ['Hero', 'Keunggulan', 'Profil', 'Prestasi', 'Fasilitas', 'Berita', 'Kegiatan', 'Biaya', 'Kontak'].reduce((a, k) => a + (j[k] || 0), 0), total = konten + (j.Pendaftar || 0) + (j.Periode_PPDB || 0);
    box.innerHTML = '<section class="panel"><div class="panel-h"><div><h2>Hapus Data Contoh (Dummy)</h2><p>Instalasi baru berisi data contoh agar situs langsung terlihat lengkap. Hapus sekali klik sebelum situs diumumkan — data yang sudah Anda ubah/buat sendiri <b>tidak</b> ikut terhapus.</p></div><span class="badge ' + (total ? 'st-Cadangan' : 'st-Diterima') + '">' + (total ? fmtAngka(total) + ' data contoh' : 'Bersih') + '</span></div>' +
      '<div class="panel-b stack" style="gap:16px"><div class="dummy-grid">' + Object.keys(label).map(k => '<div class="' + (j[k] ? '' : 'dim') + '"><b class="tabular">' + fmtAngka(j[k] || 0) + '</b><span>' + label[k] + '</span></div>').join('') + '</div>' +
      (d.status ? '<p class="xs muted">Status: ' + esc(d.status) + '</p>' : '') +
      '<div class="stack" style="gap:8px"><label class="row small" style="gap:10px"><input type="checkbox" class="chk" id="dmK" checked>Konten landing page contoh (' + konten + ') + gambar contoh di Drive</label>' +
      '<label class="row small" style="gap:10px"><input type="checkbox" class="chk" id="dmP" checked>Pendaftar contoh (' + (j.Pendaftar || 0) + ') beserta kontak CRM-nya</label>' +
      '<label class="row small" style="gap:10px"><input type="checkbox" class="chk" id="dmPr">Periode &amp; formulir contoh (' + (j.Periode_PPDB || 0) + ') — biarkan tidak dicentang bila formulir contoh akan dipakai</label></div>' +
      '<button type="button" class="btn btn-danger" id="dmGo" style="align-self:flex-start"' + (total ? '' : ' disabled') + '>' + ic('eraser') + 'Hapus data contoh</button></div></section>';
    $('#dmGo', box).onclick = async (e) => {
      const opsi = { konten: $('#dmK', box).checked, pendaftar: $('#dmP', box).checked, periode: $('#dmPr', box).checked };
      if (!opsi.konten && !opsi.pendaftar && !opsi.periode) return toast('Pilih minimal satu jenis data.', 'warn');
      const ok = await promptDlg({ title: 'Ketik HAPUS untuk konfirmasi', body: 'Data contoh terpilih dihapus permanen dan gambar contoh dipindah ke Sampah Drive. Data asli tidak tersentuh.', label: 'Konfirmasi', ph: 'HAPUS', ok: 'Hapus sekarang' });
      if (ok !== 'HAPUS') { if (ok != null) toast('Konfirmasi tidak cocok.', 'warn'); return; }
      btnLoading(e.currentTarget, true, 'Menghapus…');
      const r = await api('dummy.purge', opsi, { timeout: 120000 });
      btnLoading(e.currentTarget, false);
      if (!r.success) return toast(r.message, 'err');
      toast(r.message, 'ok');
      ['konten:', 'pdet:', 'pdf:', 'crm:', 'dummy:'].forEach(k => cacheDel(k, true, true));
      swr('dummy:info', 'dummy.info', {}, gambar, { userKey: true, force: true }); refreshBoot();
    };
  };
  swr('dummy:info', 'dummy.info', {}, gambar, { userKey: true, fresh: 0, onError: (r) => toast(r.message, 'err') });
}

// ==========================================================================
//  HALAMAN: ROLE & PENGGUNA
// ==========================================================================

regPage('pengguna', { title: 'Role & Pengguna', group: 'Sistem & Log', roles: ['superadmin', 'admin'], render: renderPengguna });

function renderPengguna(el, param, baru) {
  if (baru) {
    el.innerHTML = pageHead('Role & Pengguna', 'Atur siapa yang boleh masuk dashboard. Pengguna masuk dengan akun Google sesuai email yang didaftarkan.', '<button class="btn btn-gold" data-pu="add">' + ic('user-plus') + 'Tambah Pengguna</button>') +
      '<div class="grid-dash"><div class="panel" id="puList" style="min-width:0"></div><div class="stack" style="gap:16px"><section class="panel"><div class="panel-h"><h2>Hak Akses Role</h2></div><div class="panel-b stack" style="gap:12px">' +
      '<div class="role-card"><span class="role-pill">Superadmin</span><p class="small">Akses penuh: konten, PPDB, pendaftar &amp; berkas, notifikasi, CRM, backup, audit, pengaturan, dan pengguna.</p></div>' +
      '<div class="role-card"><span class="role-pill" style="background:var(--gold);color:#0A2A5E">Admin</span><p class="small">Hanya menu <b>Pengaturan</b> dan <b>Role &amp; Pengguna</b> (tidak bisa mengubah akun superadmin). Tidak bisa melihat data pendaftar.</p></div>' +
      '<div class="role-card"><span class="role-pill" style="background:var(--surface-3);color:var(--text)">Pengunjung</span><p class="small">Tanpa login: melihat situs, mendaftar PPDB, dan cek status dengan token.</p></div></div></section></div></div>';
    el.addEventListener('click', (e) => onPenggunaClick(e, el));
    el.addEventListener('change', (e) => { const t = e.target.closest('[data-aktif]'); if (t) simpanPengguna(el, Object.assign({}, cariPengguna(t.dataset.aktif), { aktif: t.checked }), null, t); });
  }
  gambarPengguna(el, (A.boot && A.boot.pengguna) || cacheGet('pengguna', true) || []);
  swr('pengguna', 'pengguna.list', {}, (d) => { if (A.boot) { A.boot.pengguna = d; cacheSet('adm:boot', A.boot, true); } gambarPengguna(el, d); }, { userKey: true, fresh: 20000 });
}
function cariPengguna(email) { return ((A.boot && A.boot.pengguna) || cacheGet('pengguna', true) || []).find(u => u.email === email) || null; }
function gambarPengguna(el, list) {
  const box = $('#puList', el);
  box.innerHTML = '<div class="panel-h"><div><h2>Akun Terdaftar</h2><p>' + list.length + ' akun · ' + list.filter(u => u.aktif).length + ' aktif</p></div></div><div class="panel-b" style="padding:12px 0 0">' + (list.length ? '<div class="tbl-wrap"><table class="tbl cards"><thead><tr><th>Pengguna</th><th>Role</th><th>Login terakhir</th><th>Aktif</th><th></th></tr></thead><tbody>' +
    list.map(u => { const saya = u.email === A.me.email, kunci = !isSA() && u.role === 'superadmin';
      return '<tr data-em="' + esc(u.email) + '"><td data-m="main" class="nm"><div class="row" style="gap:10px"><span class="avatar" style="width:34px;height:34px;font-size:12px">' + esc(initials(u.nama || u.email)) + '</span><div style="min-width:0"><b>' + esc(u.nama || '—') + (saya ? ' <span class="badge b-soft nodot" style="font-size:10px;padding:1px 7px">Anda</span>' : '') + '</b><span>' + esc(u.email) + '</span></div></div></td>' +
        '<td data-m="hide"><span class="role-pill"' + (u.role === 'admin' ? ' style="background:var(--gold);color:#0A2A5E"' : '') + '>' + (u.role === 'superadmin' ? 'Superadmin' : 'Admin') + '</span></td>' +
        '<td data-m="hide" class="small muted">' + esc(u.login_terakhir ? relatif(u.login_terakhir) : 'belum pernah') + '</td>' +
        '<td data-m="end">' + sw('ak_' + u.email, u.aktif, '', 'data-aktif="' + esc(u.email) + '" aria-label="Akun ' + esc(u.email) + ' aktif"' + (saya || kunci ? ' disabled' : '')) + '</td>' +
        '<td data-m="full"><div class="row" style="gap:2px;justify-content:flex-end">' + (kunci ? '<span class="xs muted">' + ic('lock') + ' dikelola superadmin</span>' : '<button type="button" class="btn btn-icon sm btn-ghost" data-pu="edit" aria-label="Ubah ' + esc(u.email) + '">' + ic('pencil') + '</button>' +
          (saya ? '' : '<button type="button" class="btn btn-icon sm btn-ghost" data-pu="revoke" title="Akhiri semua sesi" aria-label="Akhiri sesi ' + esc(u.email) + '">' + ic('log-out') + '</button><button type="button" class="btn btn-icon sm btn-ghost" data-pu="del" style="color:var(--danger)" aria-label="Hapus ' + esc(u.email) + '">' + ic('trash-2') + '</button>')) + '</div></td></tr>'; }).join('') + '</tbody></table></div>'
    : emptyState('users', 'Belum ada pengguna', '')) + '</div>';
}
async function onPenggunaClick(e, el) {
  const b = e.target.closest('[data-pu]'); if (!b) return;
  const em = b.closest('[data-em]') && b.closest('[data-em]').dataset.em, u = em ? cariPengguna(em) : null, k = b.dataset.pu;
  if (k === 'add' || k === 'edit') {
    const d = openDialog('<h3 class="h-card">' + (u ? 'Ubah Pengguna' : 'Tambah Pengguna') + '</h3><form id="puForm" class="stack" style="gap:14px" novalidate>' +
      ruas('Email Google <span class="req">*</span>', '<input class="input" name="email" type="email" value="' + esc(u ? u.email : '') + '"' + (u ? ' readonly' : '') + ' placeholder="nama@gmail.com atau email sekolah" aria-label="Email">', 'Harus akun Google (Gmail atau Google Workspace).') +
      ruas('Nama', '<input class="input" name="nama" maxlength="120" value="' + esc(u ? u.nama : '') + '" aria-label="Nama">') +
      ruas('Role', '<select class="select" name="role" aria-label="Role">' + (isSA() ? '<option value="superadmin"' + (u && u.role === 'superadmin' ? ' selected' : '') + '>Superadmin — akses penuh</option>' : '') + '<option value="admin"' + (!u || u.role === 'admin' ? ' selected' : '') + '>Admin — Pengaturan &amp; Pengguna</option></select>') +
      '<div class="row between"><b class="small" style="color:var(--heading)">Akun aktif</b>' + sw('aktif', u ? u.aktif : true, '', 'aria-label="Aktif"' + (u && u.email === A.me.email ? ' disabled' : '')) + '</div></form>' +
      '<div class="dialog-actions"><button class="btn btn-soft" data-x>Batal</button><button class="btn btn-gold" data-ok>' + ic('save') + 'Simpan</button></div>');
    $('[data-x]', d.el).onclick = () => d.close();
    $('[data-ok]', d.el).onclick = async (ev) => { const f = formData($('#puForm', d.el)); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) return toast('Email tidak valid.', 'warn'); if (await simpanPengguna(el, f, ev.currentTarget)) d.close(); };
  } else if (k === 'revoke') {
    if (!(await confirmDlg({ title: 'Akhiri semua sesi?', body: em + ' akan keluar dari semua perangkat dan harus login ulang.', ok: 'Akhiri sesi' }))) return;
    const r = await api('pengguna.revoke', { email: em }); toast(r.message, r.success ? 'ok' : 'err');
  } else if (k === 'del') {
    if (!(await confirmDlg({ title: 'Hapus akun?', body: em + ' tidak bisa lagi masuk dashboard.', ok: 'Hapus', danger: true }))) return;
    const r = await api('pengguna.delete', { email: em });
    if (!r.success) return toast(r.message, 'err');
    if (A.boot) A.boot.pengguna = r.data; cacheSet('pengguna', r.data, true); gambarPengguna(el, r.data); toast(r.message, 'ok');
  }
}
async function simpanPengguna(el, f, btn, sakelar) {
  if (btn) btnLoading(btn, true, 'Menyimpan…');
  const r = await api('pengguna.save', { email: f.email, nama: f.nama, role: f.role, aktif: f.aktif !== false });
  if (btn) btnLoading(btn, false);
  if (!r.success) { toast(r.message, 'err'); if (sakelar) sakelar.checked = !sakelar.checked; return false; }
  if (A.boot) { A.boot.pengguna = r.data; cacheSet('adm:boot', A.boot, true); }
  cacheSet('pengguna', r.data, true); gambarPengguna(el, r.data); toast(r.message, 'ok'); return true;
}

// ==========================================================================
//  HALAMAN: BACKUP & MIGRASI
// ==========================================================================

const PETA_SHEET = ['Pengaturan', 'Hero', 'Keunggulan', 'Profil', 'Prestasi', 'Fasilitas', 'Berita', 'Kegiatan', 'Biaya', 'Kontak', 'Periode_PPDB', 'Form_Schema', 'Template_Notifikasi', 'Pengguna', 'Pendaftar', 'CRM_Kontak', 'CRM_Interaksi', 'BlastWA', 'Audit_Log'];
const TARGET_CSV = [['nama', 'Nama siswa *'], ['email', 'Email'], ['wa', 'Nomor WhatsApp'], ['jenjang', 'Jenjang'], ['jalur', 'Jalur'], ['status', 'Status'], ['tanggal', 'Tanggal daftar'], ['token', 'Token lama'], ['catatan', 'Catatan']];
const BK = { tab: 'backup', scan: null, csv: null };
regPage('backup', { title: 'Backup & Migrasi', group: 'Sistem & Log', render: renderBackup });

function renderBackup(el, param, baru) {
  const tabs = [['backup', 'Backup & Pemulihan', 'database-backup'], ['migrasi', 'Migrasi dari App Lama', 'arrow-right-left'], ['csv', 'Impor Pendaftar (CSV/Excel)', 'file-spreadsheet']];
  if (baru) {
    el.innerHTML = pageHead('Backup & Migrasi', 'Amankan database, pulihkan bila perlu, dan pindahkan data dari aplikasi/spreadsheet lama dengan aman (bisa diulang tanpa duplikat).') +
      '<div class="tabs" id="bkTabs" role="tablist">' + tabs.map(t => '<button type="button" data-t="' + t[0] + '" role="tab">' + ic(t[2]) + esc(t[1]) + '</button>').join('') + '</div>' + tabs.map(t => '<div data-tab="' + t[0] + '" hidden></div>').join('');
    $('#bkTabs', el).onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) go('backup', b.dataset.t); };
  }
  BK.tab = tabs.some(t => t[0] === param) ? param : BK.tab;
  $$('#bkTabs button', el).forEach(b => { b.classList.toggle('on', b.dataset.t === BK.tab); b.setAttribute('aria-selected', b.dataset.t === BK.tab); });
  $$('[data-tab]', el).forEach(x => x.hidden = x.dataset.tab !== BK.tab);
  const box = $('[data-tab="' + BK.tab + '"]', el);
  if (BK.tab === 'backup') gambarBackup(el, box); else if (BK.tab === 'migrasi') gambarMigrasi(el, box); else gambarCsv(el, box);
}
function gambarBackup(el, box) {
  const s = (A.boot && A.boot.settings) || {};
  if (!box.dataset.siap) {
    box.dataset.siap = '1';
    box.innerHTML = '<div class="grid-dash"><section class="panel" style="min-width:0"><div class="panel-h"><div><h2>Salinan Backup di Google Drive</h2><p>Setiap backup adalah salinan utuh spreadsheet database di folder Backup.</p></div><button type="button" class="btn btn-icon sm btn-soft" data-bk="ref" aria-label="Muat ulang">' + ic('refresh-cw') + '</button></div><div class="panel-b" id="bkList"><div class="sk" style="height:160px"></div></div></section>' +
      '<div class="stack" style="gap:16px"><section class="panel"><div class="panel-h"><h2>Buat Backup Sekarang</h2></div><div class="panel-b stack" style="gap:12px"><input class="input" id="bkCat" maxlength="60" placeholder="Catatan, mis. Sebelum hapus dummy" aria-label="Catatan backup"><div class="row wrap" style="gap:8px"><button type="button" class="btn btn-gold" data-bk="buat">' + ic('database-backup') + 'Buat Backup</button><button type="button" class="btn btn-soft" data-bk="json">' + ic('download') + 'Unduh JSON</button></div><p class="xs muted">JSON berisi seluruh tabel (kecuali antrean pesan) untuk disimpan di luar Google.</p></div></section>' +
      '<section class="panel"><div class="panel-h"><h2>Backup Otomatis</h2></div><div class="panel-b stack" style="gap:12px"><div class="row between"><div><b class="small" style="color:var(--heading)">Backup harian pukul 02.00</b><p class="xs muted">Dijalankan trigger harian jobHarian.</p></div>' + sw('bkAuto', (s.BACKUP_OTOMATIS || 'YA') === 'YA', '', 'aria-label="Backup otomatis"') + '</div>' +
      ruas('Jumlah salinan disimpan', '<div class="row" style="gap:8px"><input class="input sm tabular" id="bkSimpan" type="number" min="3" max="90" value="' + esc(s.BACKUP_SIMPAN || 14) + '" style="max-width:110px" aria-label="Jumlah salinan"><button type="button" class="btn btn-sm btn-navy" data-bk="auto">Simpan</button></div>', 'Salinan lebih lama otomatis dipindah ke Sampah.') + '</div></section></div></div>';
    box.addEventListener('click', (e) => onBackupClick(e, el, box));
    box.addEventListener('change', (e) => { if (e.target.name === 'bkAuto') simpanAutoBackup(e.target); });
  }
  swr('backup:list', 'backup.list', {}, (d) => gambarDaftarBackup(box, d), { userKey: true, fresh: 15000, onError: (r) => { $('#bkList', box).innerHTML = emptyState('circle-alert', 'Gagal memuat', esc(r.message)); } });
}
function gambarDaftarBackup(box, list) {
  $('#bkList', box).innerHTML = list.length ? '<div class="stack" style="gap:10px">' + list.map((b, i) => '<div class="berkas-row" data-fid="' + esc(b.id) + '"><span class="fi img">' + ic('sheet') + '</span><div class="grow"><b style="color:var(--heading);display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(b.nama) + '</b><span class="xs muted">' + esc(fmtWaktu(b.dibuat)) + ' · ' + esc(fmtUkuran(b.ukuran)) + (i === 0 ? ' · terbaru' : '') + '</span></div>' +
    '<a class="btn btn-icon sm btn-ghost" href="' + esc(b.url) + '" target="_blank" rel="noopener" aria-label="Buka di Google Sheets">' + ic('external-link') + '</a><button type="button" class="btn btn-sm btn-soft" data-bk="restore">' + ic('history') + 'Pulihkan</button></div>').join('') + '</div>'
    : emptyState('database', 'Belum ada backup', 'Buat backup pertama Anda — disarankan sebelum menghapus data contoh atau migrasi.');
  box._list = list;
}
async function simpanAutoBackup(sak) {
  const r = await api('pengaturan.save', { values: { BACKUP_OTOMATIS: sak.checked ? 'YA' : 'TIDAK' } });
  if (!r.success) { sak.checked = !sak.checked; return toast(r.message, 'err'); }
  setSettingsLokal(r.data); toast(sak.checked ? 'Backup otomatis harian aktif.' : 'Backup otomatis dimatikan.', 'ok');
}
async function onBackupClick(e, el, box) {
  const b = e.target.closest('[data-bk]'); if (!b) return;
  const k = b.dataset.bk;
  if (k === 'ref') { btnLoading(b, true, ''); await swr('backup:list', 'backup.list', {}, (d) => gambarDaftarBackup(box, d), { userKey: true, force: true }); btnLoading(b, false); }
  else if (k === 'buat') {
    btnLoading(b, true, 'Menyalin…');
    const r = await api('backup.create', { catatan: $('#bkCat', box).value.trim() }, { timeout: 120000 });
    btnLoading(b, false);
    if (!r.success) return toast(r.message, 'err');
    $('#bkCat', box).value = ''; toast('Backup dibuat: ' + r.data.nama, 'ok');
    swr('backup:list', 'backup.list', {}, (d) => gambarDaftarBackup(box, d), { userKey: true, force: true });
  } else if (k === 'json') {
    btnLoading(b, true, 'Menyiapkan…');
    const r = await api('backup.json', {}, { timeout: 120000 });
    btnLoading(b, false);
    if (!r.success) return toast(r.message, 'err');
    unduh('backup-ppdb-' + new Date().toISOString().slice(0, 10) + '.json', new Blob([JSON.stringify(r.data, null, 1)], { type: 'application/json' }));
    toast('Backup JSON diunduh (' + Object.keys(r.data.sheets).length + ' tabel).', 'ok');
  } else if (k === 'auto') {
    const n = Math.max(3, Math.min(90, Number($('#bkSimpan', box).value) || 14));
    btnLoading(b, true, '');
    const r = await api('pengaturan.save', { values: { BACKUP_SIMPAN: String(n) } });
    btnLoading(b, false);
    if (!r.success) return toast(r.message, 'err');
    setSettingsLokal(r.data); toast('Menyimpan ' + n + ' salinan terakhir.', 'ok');
  } else if (k === 'restore') {
    const fid = b.closest('[data-fid]').dataset.fid, bk = (box._list || []).find(x => x.id === fid) || {};
    const d = openDialog('<div class="row top"><span class="icon-pocket round" style="background:var(--st-cad-bg);color:var(--st-cad-fg)">' + ic('history') + '</span><div class="grow"><h3 class="h-card">Pulihkan dari backup</h3><p class="small muted">' + esc(bk.nama || '') + '</p></div></div>' +
      '<div class="seg" id="rsMode"><button type="button" data-m="gabung" class="on">Gabung (aman)</button><button type="button" data-m="ganti">Ganti penuh</button></div><p class="xs muted" id="rsDesc">Baris dari backup ditambahkan/menimpa baris berkunci sama. Data baru setelah backup tetap ada.</p>' +
      '<div class="sheet-pick">' + PETA_SHEET.filter(s => s !== 'Audit_Log').map(s => '<label class="row small" style="gap:8px"><input type="checkbox" class="chk" value="' + s + '"' + (['Pengguna', 'CRM_Interaksi', 'BlastWA'].includes(s) ? '' : ' checked') + '>' + s.replace(/_/g, ' ') + '</label>').join('') + '</div>' +
      '<div class="info-box">' + ic('shield-check') + '<div class="small">Sebelum memulihkan, sistem otomatis membuat <b>salinan pengaman</b> dari kondisi saat ini.</div></div>' +
      '<div class="dialog-actions"><button class="btn btn-soft" data-x>Batal</button><button class="btn btn-navy" data-ok>' + ic('history') + 'Pulihkan</button></div>', { size: 'wide' });
    let mode = 'gabung';
    $('[data-x]', d.el).onclick = () => d.close();
    $('#rsMode', d.el).onclick = (ev) => { const m = ev.target.closest('[data-m]'); if (!m) return; mode = m.dataset.m; $$('#rsMode button', d.el).forEach(x => x.classList.toggle('on', x === m)); $('#rsDesc', d.el).innerHTML = mode === 'ganti' ? '<b style="color:var(--danger)">Isi sheet terpilih diganti total</b> dengan isi backup. Data yang masuk setelah backup dibuat akan hilang dari sheet tersebut.' : 'Baris dari backup ditambahkan/menimpa baris berkunci sama. Data baru setelah backup tetap ada.'; };
    $('[data-ok]', d.el).onclick = async (ev) => {
      const sheets = $$('.sheet-pick input:checked', d.el).map(x => x.value);
      if (!sheets.length) return toast('Pilih minimal satu sheet.', 'warn');
      if (mode === 'ganti') { const k2 = await promptDlg({ title: 'Ketik PULIHKAN untuk konfirmasi', body: 'Mode ganti penuh untuk: ' + sheets.join(', '), label: 'Konfirmasi', ph: 'PULIHKAN', ok: 'Lanjutkan' }); if (k2 !== 'PULIHKAN') return; }
      btnLoading(ev.currentTarget, true, 'Memulihkan…');
      const r = await api('backup.restore', { fileId: fid, sheets, mode }, { timeout: 180000 });
      btnLoading(ev.currentTarget, false);
      if (!r.success) return toast(r.message, 'err');
      d.close(); toast(r.message, 'ok');
      ['konten:', 'pdet:', 'pdf:', 'crm:', 'form:', 'notif:', 'wa:', 'pengguna', 'pengaturan', 'periode:', 'audit:', 'dummy:'].forEach(x => cacheDel(x, true, true));
      refreshBoot(); swr('backup:list', 'backup.list', {}, (x) => gambarDaftarBackup(box, x), { userKey: true, force: true });
    };
  }
}
function gambarMigrasi(el, box) {
  if (box.dataset.siap) return;
  box.dataset.siap = '1';
  box.innerHTML = '<div class="grid-dash"><div class="stack" style="gap:16px;min-width:0"><section class="panel"><div class="panel-h"><div><h2>Sumber Data Lama</h2><p>Spreadsheet aplikasi lama / backup. Sumber hanya <b>dibaca</b> — tidak diubah sama sekali.</p></div></div><div class="panel-b stack" style="gap:14px">' +
    ruas('URL atau ID Google Spreadsheet', '<input class="input" id="mgSrc" placeholder="https://docs.google.com/spreadsheets/d/…" aria-label="Sumber spreadsheet">', 'Harus bisa dibuka oleh akun Google pemilik skrip.') +
    '<div class="field"><span class="label">Sheet yang diimpor <span class="xs muted"><a href="#" data-mg="all">semua</a> · <a href="#" data-mg="none">kosongkan</a></span></span><div class="sheet-pick">' + PETA_SHEET.map(s => '<label class="row small" style="gap:8px"><input type="checkbox" class="chk" value="' + s + '"' + (s === 'Audit_Log' ? '' : ' checked') + '>' + s.replace(/_/g, ' ') + '</label>').join('') + '</div></div>' +
    '<div class="row between"><div><b class="small" style="color:var(--heading)">Timpa data yang sudah ada</b><p class="xs muted">Mati (disarankan): baris yang sudah ada hanya diperbarui bila aman (pengaturan bawaan, pendaftar masih "Baru").</p></div>' + sw('mgOver', false, '', 'aria-label="Timpa data"') + '</div>' +
    '<div class="row wrap" style="gap:8px"><button type="button" class="btn btn-navy" data-mg="scan">' + ic('scan-search') + 'Pindai (dry-run)</button><button type="button" class="btn btn-gold" data-mg="run" disabled>' + ic('play') + 'Jalankan Import</button></div></div></section>' +
    '<section class="panel" id="mgHasil" hidden></section></div>' +
    '<section class="panel"><div class="panel-h"><h2>Checklist Cutover</h2></div><div class="panel-b"><ol class="cut-list">' +
    ['Buat <b>backup</b> app baru (tab Backup).', 'Tempel spreadsheet lama → <b>Pindai</b> → cek angka baru/diperbarui/dilewati.', '<b>Jalankan Import</b>. Aman diulang — tidak membuat duplikat.', 'Cek Pendaftar, Konten, dan Pengaturan di dashboard.', 'Menjelang pindah: ulangi Pindai → Jalankan (<b>delta sync</b>) untuk data yang masuk belakangan.', 'Tutup formulir di app lama, arahkan tautan ke portal baru.', 'Biarkan app lama hidup (hanya baca) beberapa hari sebagai cadangan.'].map(x => '<li>' + x + '</li>').join('') + '</ol></div></section></div>';
  box.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-mg]'); if (!b) return;
    e.preventDefault();
    if (b.dataset.mg === 'all' || b.dataset.mg === 'none') { $$('.sheet-pick input', box).forEach(x => x.checked = b.dataset.mg === 'all'); BK.scan = null; $('[data-mg=run]', box).disabled = true; return; }
    const src = $('#mgSrc', box).value.trim(), sheets = $$('.sheet-pick input:checked', box).map(x => x.value), overwrite = $('[name=mgOver]', box).checked;
    if (!src) return toast('Tempel URL atau ID spreadsheet sumber.', 'warn');
    if (!sheets.length) return toast('Pilih minimal satu sheet.', 'warn');
    const run = b.dataset.mg === 'run';
    if (run && !(await confirmDlg({ title: 'Jalankan import?', body: 'Data ditulis ke database app ini sesuai hasil pindai. Disarankan membuat backup terlebih dahulu.', ok: 'Jalankan', icon: 'play' }))) return;
    btnLoading(b, true, run ? 'Mengimpor…' : 'Memindai…');
    const r = await api(run ? 'migrasi.run' : 'migrasi.scan', { source: src, sheets, overwrite }, { timeout: 300000 });
    btnLoading(b, false);
    if (!r.success) return toast(r.message, 'err');
    BK.scan = r.data; $('[data-mg=run]', box).disabled = run;
    gambarHasilMigrasi(box, r.data, r.message);
    if (run) { toast(r.message, 'ok'); refreshBoot(); }
  });
  box.addEventListener('input', (e) => { if (e.target.id === 'mgSrc' || e.target.closest('.sheet-pick') || e.target.name === 'mgOver') { BK.scan = null; $('[data-mg=run]', box).disabled = true; } });
}
function gambarHasilMigrasi(box, d, pesan) {
  const h = $('#mgHasil', box); h.hidden = false;
  const tot = { inserted: 0, updated: 0, skipped: 0 };
  Object.values(d.report).forEach(x => { tot.inserted += x.inserted || 0; tot.updated += x.updated || 0; tot.skipped += x.skipped || 0; });
  h.innerHTML = '<div class="panel-h"><div><h2>' + (d.dryRun ? 'Hasil Pindai' : 'Hasil Import') + '</h2><p>' + esc(d.source.name) + ' · ' + esc(pesan) + '</p></div><span class="badge ' + (d.dryRun ? 'st-Diverifikasi' : 'st-Diterima') + '">' + (d.dryRun ? 'Belum ditulis' : 'Selesai') + '</span></div><div class="panel-b stack" style="gap:12px">' +
    '<div class="kpis k4" style="margin:0"><div class="kpi"><span class="kpi-lbl">Baru</span><div class="kpi-val tabular">' + fmtAngka(tot.inserted) + '</div></div><div class="kpi"><span class="kpi-lbl">Diperbarui</span><div class="kpi-val tabular">' + fmtAngka(tot.updated) + '</div></div><div class="kpi"><span class="kpi-lbl">Dilewati</span><div class="kpi-val tabular">' + fmtAngka(tot.skipped) + '</div></div><div class="kpi"><span class="kpi-lbl">Sheet</span><div class="kpi-val tabular">' + Object.keys(d.report).length + '</div></div></div>' +
    '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Sheet</th><th>Sumber</th><th>Baru</th><th>Diperbarui</th><th>Dilewati</th><th>Catatan</th></tr></thead><tbody>' + Object.keys(d.report).map(k => { const x = d.report[k]; return '<tr><td><b>' + esc(k.replace(/_/g, ' ')) + '</b></td><td class="tabular">' + fmtAngka(x.source) + '</td><td class="tabular" style="color:var(--st-ok-fg);font-weight:700">' + fmtAngka(x.inserted) + '</td><td class="tabular">' + fmtAngka(x.updated) + '</td><td class="tabular muted">' + fmtAngka(x.skipped) + '</td><td class="xs muted">' + esc(x.catatan || '') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
    (d.warnings.length ? '<div class="info-box" style="background:var(--st-cad-bg);color:var(--st-cad-fg)">' + ic('triangle-alert') + '<ul class="small" style="margin:0;padding-left:18px">' + d.warnings.map(w => '<li>' + esc(w) + '</li>').join('') + '</ul></div>' : '') + '</div>';
  h.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function gambarCsv(el, box) {
  if (box.dataset.siap) return;
  box.dataset.siap = '1';
  box.innerHTML = '<div class="grid-dash"><div class="stack" style="gap:16px;min-width:0"><section class="panel"><div class="panel-h"><div><h2>Impor Pendaftar dari CSV / Excel</h2><p>Cocok untuk memindahkan data dari Google Form atau rekap Excel lama.</p></div></div><div class="panel-b stack" style="gap:14px">' +
    '<div class="form-grid">' + ruas('Periode tujuan', periodeSelect('csvPer', A.periodeId)) + ruas('Berkas', '<label class="btn btn-navy" style="cursor:pointer">' + ic('upload') + 'Pilih CSV / XLSX<input type="file" id="csvF" accept=".csv,.xlsx,.xls" hidden></label>') + '</div><div id="csvMap"></div></div></section><section class="panel" id="csvHasil" hidden></section></div>' +
    '<section class="panel"><div class="panel-h"><h2>Aturan Impor</h2></div><div class="panel-b"><ul class="cut-list">' +
    ['Baris tanpa <b>nama</b> dilewati.', 'Pendaftar dengan nama + email sama di periode yang sama dilewati (aman diulang).', 'Token lama dipakai bila ada; jika tidak, dibuatkan token baru.', 'Status lama dipetakan otomatis (lulus → Diterima, pending → Baru, dst.).', 'Kolom lain disimpan sebagai jawaban di bagian "Data Import".', 'Notifikasi <b>tidak</b> dikirim untuk data impor.'].map(x => '<li>' + x + '</li>').join('') + '</ul></div></section></div>';
  $('#csvF', box).onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const X = await loadXLSX(), wb = X.read(await f.arrayBuffer(), { type: 'array', raw: true, cellDates: true });
      const data = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: true });
      if (!data.length) return toast('Berkas kosong.', 'warn');
      const kolom = Object.keys(data[0]);
      // Pola tebakan per kolom, urut prioritas (mis. "Timestamp" Google Form lebih dulu daripada "Tanggal Lahir").
      const tebak = { nama: [/^nama( lengkap)?( (calon )?(siswa|peserta|peserta didik|anak))?$/i, /nama.*(siswa|peserta|anak)/i, /^nama/i], email: [/\be-?mail\b/i], wa: [/\b(wa|whatsapp|whats ?app)\b/i, /\b(hp|no\.? ?hp|telp|telepon|ponsel|handphone)\b/i],
        jenjang: [/\bjenjang\b/i, /\btingkat\b/i], jalur: [/\bjalur\b/i], status: [/\bstatus\b/i], tanggal: [/timestamp|stempel waktu|cap waktu/i, /tanggal (daftar|pendaftaran)/i, /^waktu$/i], token: [/\btoken\b/i, /no(mor)?\.? ?(daftar|registrasi|pendaftaran)/i], catatan: [/\b(catatan|keterangan)\b/i] };
      const dipilih = new Set(), pilih = {};
      TARGET_CSV.forEach(t => { for (const re of tebak[t[0]]) { const k = kolom.find(x => !dipilih.has(x) && re.test(String(x).trim())); if (k) { pilih[t[0]] = k; dipilih.add(k); break; } } pilih[t[0]] = pilih[t[0]] || ''; });
      BK.csv = { nama: f.name, data, kolom };
      $('#csvMap', box).innerHTML = '<div class="info-box">' + ic('file-check') + '<div class="small"><b>' + esc(f.name) + '</b> · ' + data.length + ' baris · ' + kolom.length + ' kolom</div></div>' +
        '<div class="form-grid" style="gap:12px">' + TARGET_CSV.map(t => ruas(t[1], '<select class="select sm" data-map="' + t[0] + '" aria-label="Kolom untuk ' + t[1] + '"><option value="">— tidak ada —</option>' + kolom.map(k => '<option' + (pilih[t[0]] === k ? ' selected' : '') + '>' + esc(k) + '</option>').join('') + '</select>')).join('') + '</div>' +
        '<label class="row small" style="gap:10px"><input type="checkbox" class="chk" id="csvLain" checked>Simpan kolom lain sebagai jawaban formulir</label>' +
        '<div class="row wrap" style="gap:8px"><button type="button" class="btn btn-navy" data-cs="scan">' + ic('scan-search') + 'Pindai</button><button type="button" class="btn btn-gold" data-cs="run" disabled>' + ic('upload') + 'Impor Pendaftar</button></div>';
    } catch (x) { toast('Berkas tidak bisa dibaca: ' + x.message, 'err'); }
    e.target.value = '';
  };
  box.addEventListener('change', (e) => { if (e.target.dataset.map || e.target.id === 'csvLain' || e.target.id === 'csvPer') { const r = $('[data-cs=run]', box); if (r) r.disabled = true; } });
  box.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-cs]'); if (!b || !BK.csv) return;
    const map = {}; $$('[data-map]', box).forEach(s => { if (s.value) map[s.dataset.map] = s.value; });
    if (!map.nama) return toast('Pilih kolom untuk Nama siswa.', 'warn');
    const dipakai = Object.values(map), lain = $('#csvLain', box).checked;
    const teks = (v) => v instanceof Date ? v.toISOString() : String(v == null ? '' : v).trim();
    const tgl = (v) => { if (v instanceof Date) return v.toISOString(); const m = String(v || '').trim().match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})(?:[ T,]+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?)?/); if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).toISOString(); return teks(v); };
    const rows = BK.csv.data.map(r => { const o = { jawaban: {} }; Object.keys(map).forEach(k => o[k] = k === 'tanggal' ? tgl(r[map[k]]) : teks(r[map[k]])); if (lain) BK.csv.kolom.filter(k => !dipakai.includes(k) && teks(r[k])).forEach(k => o.jawaban[k] = teks(r[k])); return o; });
    const run = b.dataset.cs === 'run', pid = $('#csvPer', box).value;
    if (run && !(await confirmDlg({ title: 'Impor ' + rows.length + ' baris?', body: 'Pendaftar ditambahkan ke periode "' + ((periodeById(pid) || {}).nama_periode || '') + '".', ok: 'Impor', icon: 'upload' }))) return;
    btnLoading(b, true, run ? 'Mengimpor…' : 'Memindai…');
    const r = await api('migrasi.csvPendaftar', { periode_id: pid, rows, dryRun: !run }, { timeout: 180000 });
    btnLoading(b, false);
    if (!r.success) return toast(r.message, 'err');
    $('[data-cs=run]', box).disabled = run || !r.data.ditambah;
    const h = $('#csvHasil', box); h.hidden = false;
    h.innerHTML = '<div class="panel-h"><div><h2>' + (run ? 'Impor Selesai' : 'Hasil Pindai') + '</h2><p>' + esc(r.message) + '</p></div></div><div class="panel-b stack" style="gap:10px">' +
      (r.data.contoh.length ? '<div class="small"><b>Contoh:</b> ' + r.data.contoh.map(c => esc(c.nama) + ' <span class="mono xs">' + esc(c.token) + '</span> ' + statusBadge(c.status)).join(' · ') + '</div>' : '') +
      (r.data.warnings.length ? '<ul class="small" style="padding-left:18px;color:var(--st-cad-fg)">' + r.data.warnings.map(w => '<li>' + esc(w) + '</li>').join('') + '</ul>' : '') + '</div>';
    if (run) { toast(r.message, 'ok'); cacheDel('pdf:' + pid, true); cacheDel('crm:', true, true); refreshBoot(); }
  });
}

// ==========================================================================
//  HALAMAN: AUDIT LOG
// ==========================================================================

const AU = { q: '', aksi: '', limit: 400, rows: null };
regPage('audit', { title: 'Audit Log', group: 'Sistem & Log', render: renderAudit });

function renderAudit(el, param, baru) {
  if (baru) {
    el.innerHTML = pageHead('Audit Log', 'Jejak setiap perubahan data: siapa, kapan, apa. Log ditulis bertahap (antre) agar aplikasi tetap cepat.', '<button class="btn btn-soft" id="auXls">' + ic('file-spreadsheet') + 'Ekspor</button><button class="btn btn-icon btn-soft" id="auRef" aria-label="Muat ulang">' + ic('refresh-cw') + '</button>') +
      '<div class="panel"><div style="padding:14px 16px;border-bottom:1px solid var(--border)"><div class="toolbar"><div class="input-ic">' + ic('search') + '<input class="input" id="auQ" type="search" placeholder="Cari aktor, aksi, entitas, atau detail…" aria-label="Cari log"></div><select class="select" id="auA" aria-label="Filter aksi"></select>' +
      '<select class="select" id="auL" aria-label="Jumlah log"><option value="400">400 terakhir</option><option value="1000">1.000 terakhir</option><option value="2000">2.000 terakhir</option></select></div></div><div class="tbl-wrap" id="auTbl"></div></div>';
    $('#auQ', el).addEventListener('input', debounce((e) => { AU.q = e.target.value.trim().toLowerCase(); gambarAudit(el); }, 200));
    $('#auA', el).onchange = (e) => { AU.aksi = e.target.value; gambarAudit(el); };
    $('#auL', el).onchange = (e) => { AU.limit = Number(e.target.value); muatAudit(el, true); };
    $('#auRef', el).onclick = async (e) => { btnLoading(e.currentTarget, true, ''); await muatAudit(el, true); btnLoading(e.currentTarget, false); };
    $('#auXls', el).onclick = async (e) => {
      const btn = e.currentTarget; btnLoading(btn, true, '');
      try { const X = await loadXLSX(), rows = auSaring(); const ws = X.utils.aoa_to_sheet([['Waktu', 'Aktor', 'Aksi', 'Entitas', 'Detail']].concat(rows.map(r => [fmtWaktu(r.waktu), r.aktor, r.aksi, r.entitas, r.detail]))); ws['!cols'] = [{ wch: 26 }, { wch: 30 }, { wch: 22 }, { wch: 28 }, { wch: 70 }]; const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Audit Log'); X.writeFile(wb, 'Audit-Log-' + new Date().toISOString().slice(0, 10) + '.xlsx'); }
      catch (x) { toast(x.message, 'err'); } finally { btnLoading(btn, false); }
    };
  }
  gambarAudit(el); muatAudit(el);
}
function muatAudit(el, force) { return swr('audit:' + AU.limit, 'audit.list', { limit: AU.limit }, (d) => { AU.rows = d; gambarAudit(el); }, { userKey: true, fresh: 15000, force, onError: (r) => toast(r.message, 'err') }); }
function auSaring() { return (AU.rows || []).filter(r => (!AU.aksi || r.aksi === AU.aksi) && (!AU.q || (r.aktor + ' ' + r.aksi + ' ' + r.entitas + ' ' + r.detail).toLowerCase().includes(AU.q))); }
function gambarAudit(el) {
  const rows = AU.rows;
  if (rows) { const aksi = [...new Set(rows.map(r => r.aksi))].sort(); $('#auA', el).innerHTML = '<option value="">Semua aksi</option>' + aksi.map(a => '<option' + (a === AU.aksi ? ' selected' : '') + '>' + esc(a) + '</option>').join(''); }
  const t = auSaring();
  const ikon = (a) => /^auth/.test(a) ? 'log-in' : /delete|purge|hapus/.test(a) ? 'trash-2' : /status/.test(a) ? 'gavel' : /backup|migrasi/.test(a) ? 'database' : /notif|wa\.|blast|email/.test(a) ? 'message-circle' : 'pencil';
  $('#auTbl', el).innerHTML = !rows ? '<div class="panel-b stack"><div class="sk" style="height:44px"></div><div class="sk" style="height:44px"></div><div class="sk" style="height:44px"></div></div>' : !t.length ? emptyState('scroll-text', 'Tidak ada log', AU.q || AU.aksi ? 'Ubah kata kunci atau filter.' : 'Aktivitas akan tercatat di sini.') :
    '<table class="tbl cards"><thead><tr><th>Waktu</th><th>Aktor</th><th>Aksi</th><th>Entitas &amp; Detail</th></tr></thead><tbody>' + t.slice(0, 600).map(r => '<tr><td data-m="hide" class="small" style="white-space:nowrap">' + esc(fmtTgl(r.waktu)) + '<div class="xs muted">' + (toDate(r.waktu) ? fmtJam(toDate(r.waktu)) + ' WIB' : '') + '</div></td>' +
      '<td data-m="main" class="nm"><b>' + esc(r.aktor) + '</b><span class="m-only">' + esc(r.aksi) + ' · ' + esc(relatif(r.waktu)) + '</span></td>' +
      '<td data-m="hide"><span class="row small" style="gap:6px">' + ic(ikon(r.aksi)) + '<span class="mono" style="font-size:12px">' + esc(r.aksi) + '</span></span></td>' +
      '<td data-m="full" class="small"><span class="mono xs muted">' + esc(r.entitas || '') + '</span><div style="max-width:520px;word-break:break-word">' + esc(r.detail || '') + '</div></td></tr>').join('') + '</tbody></table>' + (t.length > 600 ? '<p class="xs muted" style="padding:12px 16px">Menampilkan 600 dari ' + fmtAngka(t.length) + ' — persempit dengan pencarian atau ekspor.</p>' : '');
}
