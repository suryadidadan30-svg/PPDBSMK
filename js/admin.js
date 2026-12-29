/* ==========================================================================
   admin.js — kerangka Dashboard Admin: login (Google OAuth + darurat), sesi,
   router SPA, sidebar, komponen bersama, halaman Ringkasan & ekspor Excel.
   Halaman lain didaftarkan oleh admin-*.js melalui regPage().
   ========================================================================== */
'use strict';

const A = { me: null, boot: null, cur: '', periodeId: '', poll: null, dirty: null, searchIdx: -1 };
const PAGES = {};
const Bus = { ev: {}, on(n, f) { (this.ev[n] = this.ev[n] || []).push(f); }, emit(n, d) { (this.ev[n] || []).forEach(f => { try { f(d); } catch (e) { console.error(e); } }); } };
const STATUS = ['Baru', 'Diverifikasi', 'Diterima', 'Cadangan', 'Ditolak'];
const ST_IKON = { Baru: 'clock', Diverifikasi: 'shield-check', Diterima: 'badge-check', Cadangan: 'hourglass', Ditolak: 'circle-x' };

function regPage(id, def) { PAGES[id] = Object.assign({ roles: ['superadmin'] }, def); }
function isSA() { return A.me && A.me.role === 'superadmin'; }
function defaultPage() { return isSA() ? 'ringkasan' : 'pengaturan'; }

const MENU = [
  { grp: 'Menu Utama' }, { id: 'ringkasan', label: 'Ringkasan', icon: 'layout-grid' },
  { grp: 'Manajemen Konten', sa: true },
  { id: 'konten/Hero', label: 'Hero Banner', icon: 'image' }, { id: 'konten/Keunggulan', label: 'Keunggulan', icon: 'sparkles' },
  { id: 'konten/Profil', label: 'Profil Sekolah', icon: 'building' }, { id: 'konten/Prestasi', label: 'Prestasi', icon: 'trophy' },
  { id: 'konten/Fasilitas', label: 'Fasilitas', icon: 'building-2' }, { id: 'konten/Berita', label: 'Berita', icon: 'newspaper' },
  { id: 'konten/Kegiatan', label: 'Kegiatan', icon: 'calendar-days' }, { id: 'konten/Biaya', label: 'Biaya Pendidikan', icon: 'wallet' },
  { id: 'konten/Kontak', label: 'Kontak', icon: 'contact' },
  { grp: 'PPDB Online', sa: true },
  { id: 'periode', label: 'Periode Pendaftaran', icon: 'calendar-range' }, { id: 'form', label: 'Form Builder', icon: 'blocks' },
  { id: 'pendaftar', label: 'Pendaftar', icon: 'user-check', badge: true },
  { grp: 'Komunikasi', sa: true },
  { id: 'notifikasi', label: 'WhatsApp & Notifikasi', icon: 'message-square-text' }, { id: 'crm', label: 'CRM Kontak', icon: 'contact-round' },
  { grp: 'Sistem & Log' },
  { id: 'pengaturan', label: 'Pengaturan', icon: 'settings', adm: true }, { id: 'pengguna', label: 'Role & Pengguna', icon: 'user-cog', adm: true },
  { id: 'backup', label: 'Backup & Migrasi', icon: 'database-backup' }, { id: 'audit', label: 'Audit Log', icon: 'scroll-text' }
];

document.addEventListener('DOMContentLoaded', initAdmin);

function initAdmin() {
  document.body.classList.add('adm');
  themeApply(document.documentElement.dataset.theme || themeResolve());
  setupNotice();
  Sesi.onExpired = () => { if (!A.me) return; toast('Sesi berakhir. Silakan masuk kembali.', 'warn'); keluar(true); };
  window.addEventListener('hashchange', routeAdm);
  document.addEventListener('click', onAdmClick);
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { const s = $('#topSearch'); if (s) { e.preventDefault(); s.focus(); } } });
  window.addEventListener('beforeunload', (e) => { if (A.dirty) { e.preventDefault(); e.returnValue = ''; } });
  const s = Store.get('adm:sesi', null);
  const cfg = cacheGet('auth:cfg'); if (cfg) brandApply({});
  if (s && s.token && s.exp > Date.now()) {
    Sesi.token = s.token; Sesi.email = s.me.email; A.me = s.me;
    A.boot = cacheGet('adm:boot', true); seedDariBoot();
    renderShell(); routeAdm(); refreshBoot().then(() => { if (A.cur && /^(form|pendaftar|ringkasan)$/.test(A.cur) && A.bootPid !== A.periodeId) routeAdm(); }); warmUpServer();
  } else { routeAdm(); warmUpServer(); }
}

function onAdmClick(e) {
  const t = e.target.closest('[data-a]');
  if (!t) { if (!e.target.closest('.menu-pop,.me,.search-pop,.top-search')) closePops(); return; }
  const a = t.dataset.a;
  if (a === 'theme') themeToggle();
  else if (a === 'burger') $('.shell').classList.toggle('nav-open');
  else if (a === 'mask') $('.shell').classList.remove('nav-open');
  else if (a === 'me') { e.stopPropagation(); togglePop('#mePop'); }
  else if (a === 'logout') keluar(false, false);
  else if (a === 'logout-all') keluar(false, true);
  else if (a === 'bell') { closePops(); go('pendaftar', 'status=Baru'); }
  else if (a === 'copy') copyText(t.dataset.text);
}
function togglePop(sel) { const p = $(sel); if (!p) return; const show = p.hidden; closePops(); p.hidden = !show; }
function closePops() { $$('.menu-pop,.search-pop').forEach(p => p.hidden = true); }
function go(id, param) { location.hash = '#/' + id + (param ? '/' + param : ''); }

// ==========================================================================
//  LOGIN
// ==========================================================================

function loginSettings() { const b = A.boot || cacheGet('adm:boot', true) || {}; const c = cacheGet('auth:cfg') || {}; return Object.assign({ nama_sekolah: c.namaSekolah || 'Sekolah', logo_id: c.logo || '' }, b.settings || {}, cacheGet('pub:boot') ? cacheGet('pub:boot').settings : {}); }
function renderLogin(darurat, pesan) {
  document.body.classList.add('adm');
  const s = loginSettings(), bg = s.login_bg_id || (cacheGet('pub:boot') && (cacheGet('pub:boot').hero || [])[0] || {}).gambar_id || '';
  document.title = 'Masuk — Portal Administrator';
  $('#app').innerHTML = '<div class="login"><div class="login-bg">' + (bg ? '<img src="' + esc(imgSrc(bg, 1920)) + '" alt="" referrerpolicy="no-referrer" onerror="this.remove()">' : '') + '</div>' +
    '<button class="btn btn-icon theme-fab" data-a="theme" aria-label="Ganti tema"><span data-theme-ic></span></button>' +
    '<div class="login-inner"><div class="login-brand"><span class="crest"><span>' + ic('graduation-cap') + '</span></span><div><h1>' + esc(s.nama_sekolah || 'Sekolah') + '</h1><p>Portal Administrator</p></div></div>' +
    '<div class="login-mid"><div class="login-hello"><h2>Selamat Datang</h2><p>di Ruang Kendali Profil Sekolah &amp; PPDB ' + esc(s.nama_sekolah || '') + '</p><small>Kelola konten situs, formulir pendaftaran, verifikasi pendaftar, dan notifikasi dalam satu tempat.</small></div>' +
    '<div class="login-card"><span class="crest">' + (s.logo_id ? '<img src="' + esc(imgSrc(s.logo_id, 200)) + '" alt="" onerror="this.remove()">' : '') + ic('shield-check') + '</span>' +
    '<h3>' + (darurat ? 'Akses Darurat' : 'Portal Administrator') + '</h3><p class="org">' + esc(s.nama_sekolah || '') + '</p><span class="accent"></span>' +
    '<div id="loginMsg" class="login-msg ' + (pesan ? 'info' : '') + '" ' + (pesan ? '' : 'hidden') + '>' + esc(pesan || '') + '</div>' +
    (darurat ? '<form id="fDarurat" novalidate><div class="input-ic">' + ic('user-round') + '<input class="input" id="dUser" autocomplete="username" placeholder="Nama pengguna" required></div>' +
      '<div class="input-ic" style="position:relative">' + ic('lock') + '<input class="input" id="dPass" type="password" autocomplete="current-password" placeholder="Kata sandi" style="padding-right:48px" required><button type="button" class="btn btn-icon sm btn-ghost" id="dEye" style="position:absolute;right:4px;top:5px" aria-label="Tampilkan kata sandi">' + ic('eye') + '</button></div>' +
      '<button class="btn btn-navy btn-lg btn-block" id="dBtn">' + ic('log-in') + 'Masuk</button><p class="xs" style="color:#64748B;text-align:center">Dibatasi 5 percobaan, lalu terkunci 15 menit. Setiap penggunaan tercatat di Audit Log.</p></form>' +
      '<a class="small mt-8" href="#/masuk">Kembali ke login Google</a>'
      : '<div class="gsi-box" id="gsiBox"><span class="small" style="color:#64748B">Memuat tombol Google…</span></div><p class="xs" style="color:#64748B;margin-top:8px">Hanya akun Google yang didaftarkan superadmin yang dapat masuk.</p>') +
    '<div class="divider">•</div><p class="quote">“Ilmu adalah cahaya, dan pendidikan adalah jalannya.”</p><p class="copy">© ' + new Date().getFullYear() + ' ' + esc(s.nama_sekolah || '') + ' · <a href="index.html">Lihat situs</a></p></div></div>' +
    '<div class="login-feat"><div>' + ic('layout-dashboard') + '<div><b>Kendali Penuh</b><span>Konten &amp; PPDB</span></div></div><div>' + ic('shield-check') + '<div><b>Aman</b><span>Google OAuth 2.0</span></div></div><div>' + ic('zap') + '<div><b>Cepat</b><span>Ringan di HP</span></div></div></div></div></div>';
  themeApply(document.documentElement.dataset.theme);
  if (darurat) {
    $('#dEye').onclick = () => { const p = $('#dPass'); p.type = p.type === 'password' ? 'text' : 'password'; $('#dEye').innerHTML = ic(p.type === 'password' ? 'eye' : 'eye-off'); };
    $('#fDarurat').addEventListener('submit', async (e) => {
      e.preventDefault();
      const u = $('#dUser').value.trim(), p = $('#dPass').value;
      if (!u || !p) return loginMsg('Isi nama pengguna dan kata sandi.', 'err');
      btnLoading($('#dBtn'), true, 'Memeriksa…');
      const r = await api('auth.darurat', { username: u, password: p }, { tries: 1 });
      btnLoading($('#dBtn'), false);
      if (r.success) mulaiSesi(r.data); else loginMsg(r.message, 'err');
    });
    setTimeout(() => $('#dUser') && $('#dUser').focus(), 50);
  } else siapkanGoogle();
}
function loginMsg(t, type) { const m = $('#loginMsg'); if (!m) return; m.hidden = !t; m.className = 'login-msg ' + (type || 'info'); m.textContent = t || ''; }
async function siapkanGoogle() {
  let cfg = cacheGet('auth:cfg');
  if (!cfg || !cfg.googleClientId) { const r = await api('auth.config', {}); if (r.success) { cfg = r.data; cacheSet('auth:cfg', cfg); } else return loginMsg(r.message, 'err'); }
  if (!cfg.googleClientId) { $('#gsiBox').innerHTML = ''; return loginMsg('Login Google belum dikonfigurasi (GOOGLE_CLIENT_ID kosong). Gunakan akses darurat yang dicatat saat instalasi, lalu isi Client ID di Pengaturan → Keamanan.', 'err'); }
  try {
    await loadScript('https://accounts.google.com/gsi/client');
    google.accounts.id.initialize({ client_id: cfg.googleClientId, callback: onGoogleCredential, auto_select: false, cancel_on_tap_outside: true, ux_mode: 'popup' });
    const box = $('#gsiBox'); if (!box) return; box.innerHTML = '';
    google.accounts.id.renderButton(box, { theme: document.documentElement.dataset.theme === 'dark' ? 'filled_black' : 'outline', size: 'large', shape: 'pill', text: 'signin_with', logo_alignment: 'left', width: Math.min(320, box.clientWidth || 300), locale: 'id' });
  } catch (e) { loginMsg('Gagal memuat layanan Google. Periksa koneksi atau pemblokir iklan.', 'err'); }
}
async function onGoogleCredential(resp) {
  loginMsg('Memverifikasi akun Google…', 'info');
  const r = await api('auth.google', { credential: resp.credential }, { tries: 1 });
  if (r.success) mulaiSesi(r.data); else loginMsg(r.message, 'err');
}
function mulaiSesi(d) {
  Sesi.token = d.token; Sesi.email = d.me.email; A.me = d.me;
  Store.set('adm:sesi', { token: d.token, me: d.me, exp: Date.now() + 11.5 * 3600e3 });
  A.boot = d.boot; cacheSet('adm:boot', d.boot, true);
  seedDariBoot();
  renderShell();
  const h = location.hash.replace(/^#\/?/, '');
  if (!h || /^(darurat|masuk)/.test(h)) location.hash = '#/' + defaultPage(); else routeAdm();
  toast('Selamat datang, ' + (d.me.nama || d.me.email) + '.', 'ok');
  prefetchAdmin();
}
async function keluar(kedaluwarsa, semua) {
  if (!kedaluwarsa && semua && !(await confirmDlg({ title: 'Keluar dari semua perangkat?', body: 'Semua sesi akun ini di perangkat lain juga akan diakhiri.', ok: 'Keluar semua' }))) return;
  if (!kedaluwarsa) api('auth.logout', { semuaPerangkat: !!semua });
  try { window.google && google.accounts && google.accounts.id.disableAutoSelect(); } catch (e) { }
  Store.del('adm:sesi');
  try { Object.keys(localStorage).filter(k => k.indexOf(LS_PREFIX + 'c:' + Sesi.email + ':') === 0).forEach(k => localStorage.removeItem(k)); } catch (e) { }
  clearInterval(A.poll); A.me = null; A.boot = null; Sesi.token = ''; Sesi.email = ''; A.cur = '';
  location.hash = '#/masuk'; renderLogin(false, kedaluwarsa ? 'Sesi Anda berakhir. Silakan masuk kembali.' : '');
}

// ==========================================================================
//  BOOT & DATA BERSAMA
// ==========================================================================

async function refreshBoot() {
  const r = await api('admin.boot', {});
  if (!r.success) return r;
  A.boot = r.data; cacheSet('adm:boot', r.data, true);
  if (r.data.me) { A.me = Object.assign({}, A.me, r.data.me); }
  seedDariBoot();
  updateBadges();
  Bus.emit('boot', r.data);
  return r;
}
function seedDariBoot() {
  const b = A.boot || {};
  A.bootPid = A.periodeId;
  if (!A.periodeId || !(b.periodes || []).some(p => p.id === A.periodeId)) A.periodeId = b.periodeAktifId || ((b.periodes || [])[0] || {}).id || '';
  if (b.periodeAktifId && b.pendaftar) cacheSet('pdf:' + b.periodeAktifId, b.pendaftar, true);
}
function periodeById(id) { return ((A.boot && A.boot.periodes) || []).find(p => p.id === id) || null; }
/** Data pendaftar slim per periode (SWR, tersimpan per pengguna). */
function muatPendaftar(pid, render, force) {
  if (!pid) { render([], true); return Promise.resolve({ success: true, data: [] }); }
  return swr('pdf:' + pid, 'pendaftar.list', { periode_id: pid }, render, { userKey: true, fresh: 30000, force, onError: (r) => toast(r.message, 'err') });
}
function setPendaftarLokal(pid, list) {
  cacheSet('pdf:' + pid, list, true);
  if (A.boot && pid === A.boot.periodeAktifId) { A.boot.pendaftar = list; cacheSet('adm:boot', A.boot, true); }
  updateBadges(); Bus.emit('pendaftar', { pid, list });
}
function prefetchAdmin() {
  if (!isSA()) return;
  const peta = { 'notif:cfg': 'notif.config', 'crm:stats': 'crm.stats', 'dummy:info': 'dummy.info', 'konten:Berita': ['konten.list', { sheet: 'Berita' }], 'konten:Hero': ['konten.list', { sheet: 'Hero' }] };
  const keys = Object.keys(peta);
  const jalan = () => api('batch', { calls: keys.map(k => Array.isArray(peta[k]) ? { action: peta[k][0], data: peta[k][1] } : { action: peta[k] }) }).then(r => {
    if (!r.success) return;
    keys.forEach((k, i) => { const a = Array.isArray(peta[k]) ? peta[k][0] : peta[k], x = r.data[a]; if (x && x.success && !Array.isArray(peta[k])) cacheSet(k, x.data, true); });
  });
  (window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 2500 }) : (f) => setTimeout(f, 1500))(jalan);
}
/** Polling hemat: hanya saat tab terlihat; interval memanjang bila data tidak berubah. */
function mulaiPoll(fn) {
  clearTimeout(A.poll);
  let jeda = 30000;
  const tick = async () => {
    if (document.visibilityState === 'visible') { const berubah = await fn(); jeda = berubah ? 30000 : Math.min(jeda * 2, 120000); }
    A.poll = setTimeout(tick, jeda);
  };
  A.poll = setTimeout(tick, jeda);
}

// ==========================================================================
//  KERANGKA (sidebar + topbar)
// ==========================================================================

function renderShell() {
  const s = (A.boot && A.boot.settings) || loginSettings(), me = A.me;
  brandApply(s);
  const menu = MENU.filter(m => isSA() || m.adm || (m.grp && !m.sa && m.grp === 'Sistem & Log'));
  $('#app').innerHTML = '<div class="shell"><aside class="side" aria-label="Navigasi admin"><div class="side-brand"><span class="brand-logo">' + ic('graduation-cap') + (s.logo_id ? '<img src="' + esc(imgSrc(s.logo_id, 120)) + '" alt="" onerror="this.remove()">' : '') + '</span><div style="min-width:0"><b>' + esc(s.nama_sekolah || 'Sekolah') + '</b><small>PPDB &amp; PORTAL HUB</small></div></div>' +
    '<nav class="side-nav">' + menu.map(m => m.grp ? '<div class="side-group">' + esc(m.grp) + '</div>' : '<a class="si" href="#/' + m.id + '" data-mid="' + m.id + '">' + ic(m.icon) + '<span>' + esc(m.label) + '</span>' + (m.badge ? '<span class="cnt" data-badge="pendaftar" hidden></span>' : '') + '</a>').join('') + '</nav>' +
    '<div class="side-foot"><a class="si" href="index.html" target="_blank" rel="noopener">' + ic('external-link') + '<span>Lihat Situs</span></a><a class="si" href="#" data-a="logout">' + ic('log-out') + '<span>Keluar Portal</span></a></div></aside><div class="side-mask" data-a="mask"></div>' +
    '<div class="main"><header class="atop"><button class="btn btn-icon btn-ghost nav-burger" data-a="burger" aria-label="Buka menu">' + ic('menu') + '</button><div class="crumb" id="crumb"></div>' +
    (isSA() ? '<div class="top-search">' + ic('search') + '<input class="input" id="topSearch" placeholder="Cari pendaftar…" autocomplete="off" aria-label="Cari pendaftar"><kbd>Ctrl K</kbd><div class="search-pop" id="searchPop" hidden></div></div>' : '<div style="margin-left:auto"></div>') +
    '<div class="top-actions"><button class="btn btn-icon btn-ghost" data-a="theme" aria-label="Ganti tema"><span data-theme-ic></span></button>' +
    (isSA() ? '<button class="btn btn-icon btn-ghost bell" data-a="bell" aria-label="Pendaftar baru">' + ic('bell') + '<span class="dot" data-badge="bell" hidden></span></button>' : '') +
    '<div style="position:relative"><button class="me" data-a="me" aria-haspopup="menu"><span class="avatar">' + (me.foto ? '<img src="' + esc(me.foto) + '" alt="" referrerpolicy="no-referrer">' : esc(initials(me.nama || me.email))) + '</span><span><b>' + esc(me.nama || me.email) + '</b><span class="role-pill">' + (me.darurat ? 'Darurat' : me.role === 'superadmin' ? 'Superadmin' : 'Admin') + '</span></span></button>' +
    '<div class="menu-pop" id="mePop" hidden role="menu"><div style="padding:8px 12px 10px;border-bottom:1px solid var(--border);margin-bottom:4px"><b style="display:block;color:var(--heading)">' + esc(me.nama || '') + '</b><span class="xs muted">' + esc(me.email) + '</span></div>' +
    '<a href="index.html" target="_blank" rel="noopener">' + ic('external-link') + 'Lihat situs publik</a><button data-a="logout">' + ic('log-out') + 'Keluar</button><button data-a="logout-all">' + ic('monitor-smartphone') + 'Keluar dari semua perangkat</button></div></div></div></header>' +
    (me.darurat ? '<div style="background:var(--st-cad-bg);color:var(--st-cad-fg);padding:8px 24px;font-size:13.5px;font-weight:600">' + ic('triangle-alert') + ' Anda masuk dengan akses darurat. Segera pulihkan login Google dan rotasi kata sandi darurat.</div>' : '') +
    '<div class="content" id="content"></div></div></div>';
  themeApply(document.documentElement.dataset.theme);
  if (isSA()) pasangPencarian();
  updateBadges();
}
function updateBadges() {
  const b = A.boot || {}, list = cacheGet('pdf:' + (b.periodeAktifId || ''), true) || b.pendaftar || [];
  const baru = list.filter(p => p.status === 'Baru').length;
  $$('[data-badge="pendaftar"]').forEach(el => { el.hidden = !baru; el.textContent = baru; });
  $$('[data-badge="bell"]').forEach(el => { el.hidden = !baru; });
}
function pasangPencarian() {
  const inp = $('#topSearch'), pop = $('#searchPop');
  const cari = debounce(() => {
    const q = inp.value.trim().toLowerCase();
    if (q.length < 2) { pop.hidden = true; return; }
    const list = cacheGet('pdf:' + A.periodeId, true) || [];
    const hasil = list.filter(p => (p.nama + ' ' + p.token + ' ' + p.email + ' ' + p.no_wa).toLowerCase().includes(q)).slice(0, 8);
    A.searchIdx = -1;
    pop.innerHTML = hasil.length ? hasil.map(p => '<a href="#/pendaftar/' + encodeURIComponent(p.id) + '"><span class="avatar" style="width:30px;height:30px;font-size:11px">' + esc(initials(p.nama)) + '</span><span class="grow" style="min-width:0"><b style="display:block">' + esc(p.nama) + '</b><span class="xs muted mono">' + esc(p.token) + '</span></span>' + statusBadge(p.status) + '</a>').join('') : '<p class="small muted" style="padding:10px">Tidak ditemukan di periode ini.</p>';
    pop.hidden = false;
  }, 200);
  inp.addEventListener('input', cari);
  inp.addEventListener('keydown', (e) => {
    const items = $$('a', pop); if (!items.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); A.searchIdx = (A.searchIdx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; items.forEach((a, i) => a.classList.toggle('hl', i === A.searchIdx)); }
    if (e.key === 'Enter') { e.preventDefault(); (items[A.searchIdx] || items[0]).click(); inp.value = ''; pop.hidden = true; inp.blur(); }
    if (e.key === 'Escape') { pop.hidden = true; inp.blur(); }
  });
  pop.addEventListener('click', () => { inp.value = ''; pop.hidden = true; });
}

// ==========================================================================
//  ROUTER
// ==========================================================================

async function routeAdm() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  if (!A.me) { renderLogin(parts[0] === 'darurat'); return; }
  if (!$('.shell')) renderShell();
  let id = parts[0], param = parts.slice(1).join('/');
  if (id === 'darurat' || id === 'masuk' || !id) { location.replace('#/' + defaultPage()); return; }
  const def = PAGES[id];
  if (!def || def.roles.indexOf(A.me.role) === -1) { location.replace('#/' + defaultPage()); return; }
  if (A.dirty && A.dirty.page !== id && !(await confirmDlg({ title: 'Tinggalkan perubahan?', body: A.dirty.pesan || 'Ada perubahan yang belum disimpan.', ok: 'Tinggalkan', danger: true }))) { history.back(); return; }
  if (A.dirty && A.dirty.page !== id) A.dirty = null;
  clearTimeout(A.poll);
  const key = def.multi ? id + ':' + param.split('/')[0] : id;
  let el = $('.page[data-key="' + CSS.escape(key) + '"]');
  const baru = !el;
  if (baru) { el = document.createElement('section'); el.className = 'page'; el.dataset.key = key; $('#content').appendChild(el); }
  $$('#content > .page').forEach(p => p.hidden = p !== el);
  A.cur = id;
  const mid = def.multi ? id + '/' + param.split('/')[0] : id;
  $$('.side a.si').forEach(a => a.classList.toggle('on', a.dataset.mid === mid));
  const judul = typeof def.title === 'function' ? def.title(param) : def.title;
  $('#crumb').innerHTML = '<span>' + esc(def.group || 'Dashboard') + '</span>' + ic('chevron-right') + '<b>' + esc(judul) + '</b>';
  document.title = judul + ' — Admin ' + (((A.boot || {}).settings || {}).nama_sekolah || '');
  $('.shell').classList.remove('nav-open');
  closePops();
  try { def.render(el, param, baru); } catch (e) { console.error(e); el.innerHTML = '<div class="panel empty-state">' + ic('bug') + '<p>Terjadi kesalahan saat menampilkan halaman: ' + esc(e.message) + '</p></div>'; }
  if (baru) window.scrollTo(0, 0);
}

// ==========================================================================
//  KOMPONEN BERSAMA
// ==========================================================================

function pageHead(judul, sub, aksi) {
  return '<div class="ph-head"><div><h1>' + esc(judul) + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div><div class="ph-actions">' + (aksi || '') + '</div></div>';
}
function sw(name, checked, label, extra) {
  return '<label class="switch"><input type="checkbox" name="' + esc(name) + '"' + (checked ? ' checked' : '') + ' ' + (extra || '') + '><span class="tr"></span>' + (label ? '<span>' + label + '</span>' : '') + '</label>';
}
function emptyState(icon, judul, teks, aksi) {
  return '<div class="empty-state"><span class="icon-pocket round">' + ic(icon) + '</span><b style="display:block;color:var(--heading)">' + esc(judul) + '</b><p class="small mt-8">' + (teks || '') + '</p>' + (aksi ? '<div class="mt-16">' + aksi + '</div>' : '') + '</div>';
}
/** Laci kanan. opt: {judul, sub, badge, body, foot, wide, onClose} */
function drawer(opt) {
  const ov = document.createElement('div'); ov.className = 'drawer-ov';
  const d = document.createElement('aside'); d.className = 'drawer' + (opt.wide ? ' wide' : ''); d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
  d.innerHTML = '<div class="drawer-h"><div style="min-width:0">' + (opt.badge || '') + '<h2>' + esc(opt.judul || '') + '</h2>' + (opt.sub ? '<p class="small muted">' + opt.sub + '</p>' : '') + '</div><button class="btn btn-icon btn-ghost" data-x aria-label="Tutup">' + ic('x') + '</button></div>' +
    '<div class="drawer-b">' + (opt.body || '') + '</div>' + (opt.foot ? '<div class="drawer-f">' + opt.foot + '</div>' : '');
  const prev = document.activeElement;
  let ditutup = false;
  const close = async (paksa) => {
    if (ditutup) return;
    if (!paksa && opt.cekTutup && !(await opt.cekTutup())) return;
    ditutup = true; ov.remove(); d.remove(); document.removeEventListener('keydown', onKey); prev && prev.focus && prev.focus(); opt.onClose && opt.onClose();
  };
  const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('.overlay')) close(); };
  ov.onclick = () => close(); d.querySelector('[data-x]').onclick = () => close();
  document.addEventListener('keydown', onKey);
  document.body.appendChild(ov); document.body.appendChild(d);
  // Fokus awal: isian pertama hanya untuk laci editor di perangkat ber-mouse (di HP tidak memunculkan keyboard tiba-tiba).
  d.tabIndex = -1;
  setTimeout(() => { const f = opt.fokus !== false && matchMedia('(pointer: fine)').matches && d.querySelector('.drawer-b input:not([type=hidden]):not([type=checkbox]), .drawer-b textarea, .drawer-b select'); if (f) f.focus({ preventScroll: true }); else if (!d.contains(document.activeElement)) d.focus({ preventScroll: true }); }, 60);
  return { el: d, body: d.querySelector('.drawer-b'), foot: d.querySelector('.drawer-f'), close };
}
/** Pemilih gambar: unggah ke Drive (dikompres) atau tempel ID/URL. */
function imgPicker(name, value, folder) {
  return '<div class="img-pick" data-imgpick="' + esc(name) + '" data-folder="' + esc(folder || 'Umum') + '"><div class="prev media">' + img(value, 400, '') + '</div><div class="grow stack" style="gap:8px;min-width:0">' +
    '<div class="row wrap" style="gap:8px"><label class="btn btn-sm btn-navy" style="cursor:pointer">' + ic('upload') + 'Unggah gambar<input type="file" accept="image/jpeg,image/png,image/webp" hidden></label>' +
    '<button type="button" class="btn btn-sm btn-ghost" data-imgclear>' + ic('trash-2') + 'Hapus</button></div>' +
    '<input class="input sm" name="' + esc(name) + '" value="' + esc(value || '') + '" placeholder="atau tempel ID file Drive / URL gambar"><span class="xs muted">JPG/PNG/WEBP · dikompres otomatis · disimpan di Google Drive</span></div></div>';
}
function bindImgPickers(root) {
  $$('[data-imgpick]', root).forEach(w => {
    const inp = $('input[name]', w), file = $('input[type=file]', w), prev = $('.prev', w);
    const upd = () => { prev.innerHTML = img(inp.value, 400, ''); };
    inp.addEventListener('change', upd);
    $('[data-imgclear]', w).onclick = () => { inp.value = ''; upd(); inp.dispatchEvent(new Event('input', { bubbles: true })); };
    file.addEventListener('change', async () => {
      const f = file.files[0]; if (!f) return;
      const lbl = file.closest('label'); btnLoading(lbl, true, 'Mengunggah…');
      const c = await compressImage(f, w.dataset.folder === 'Branding' ? 600 : 1800, 0.84, w.dataset.folder === 'Branding');
      const r = await api('media.upload', { name: c.name, mime: c.mime, data: c.data, folder: w.dataset.folder });
      btnLoading(lbl, false); file.value = '';
      if (r.success) { inp.value = r.data.id; prev.innerHTML = '<span class="ph">' + ic('image') + '</span><img src="data:' + c.mime + ';base64,' + c.data + '" alt="">'; inp.dispatchEvent(new Event('input', { bubbles: true })); toast(r.data.peringatan || 'Gambar diunggah ke Drive.', r.data.peringatan ? 'warn' : 'ok'); }
      else toast(r.message, 'err');
    });
  });
}
const IKON_PILIHAN = ['graduation-cap', 'school', 'book-open', 'library', 'users', 'user-round', 'heart-handshake', 'trophy', 'medal', 'award', 'star', 'sparkles', 'building', 'building-2', 'monitor', 'laptop', 'flask-conical', 'microscope', 'atom', 'calculator', 'palette', 'music', 'drama', 'dumbbell', 'bike', 'heart-pulse', 'shield-check', 'globe', 'languages', 'leaf', 'sprout', 'bus', 'utensils', 'wifi', 'cpu', 'bot', 'pencil-ruler', 'lightbulb', 'brain', 'hand-heart', 'church', 'moon-star', 'tree-pine', 'clock', 'map-pin', 'badge-check'];
function iconPicker(name, value) {
  return '<div data-icpick><input type="hidden" name="' + esc(name) + '" value="' + esc(value || '') + '"><div class="ic-grid" role="listbox" aria-label="Pilih ikon">' +
    IKON_PILIHAN.map(n => '<button type="button" data-ic-v="' + n + '" class="' + (n === value ? 'on' : '') + '" title="' + n + '" aria-label="' + n + '">' + ic(n) + '</button>').join('') + '</div></div>';
}
function bindIconPickers(root) {
  $$('[data-icpick]', root).forEach(w => w.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ic-v]'); if (!b) return;
    $('input', w).value = b.dataset.icV; $$('[data-ic-v]', w).forEach(x => x.classList.toggle('on', x === b));
    $('input', w).dispatchEvent(new Event('input', { bubbles: true }));
  }));
}
function formData(root) {
  const o = {};
  $$('[name]', root).forEach(el => {
    if (el.type === 'file') return;
    if (el.type === 'checkbox') { if (el.dataset.multi) { o[el.name] = o[el.name] || []; if (el.checked) o[el.name].push(el.value); } else o[el.name] = el.checked; }
    else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
    else o[el.name] = el.value;
  });
  return o;
}
function sejak(ts) { if (!ts) return 'belum pernah'; const s = Math.round((Date.now() - ts) / 1000); if (s < 60) return 'baru saja'; if (s < 3600) return Math.round(s / 60) + ' menit lalu'; if (s < 86400) return Math.round(s / 3600) + ' jam lalu'; return Math.round(s / 86400) + ' hari lalu'; }
function unduh(nama, blob) { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = nama; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
function periodeSelect(id, val, extra) {
  const ps = (A.boot && A.boot.periodes) || [];
  return '<select class="select sm" id="' + id + '" ' + (extra || '') + ' aria-label="Pilih periode">' + (ps.length ? ps.map(p => '<option value="' + esc(p.id) + '"' + (p.id === val ? ' selected' : '') + '>' + esc(p.nama_periode) + (p.aktif ? ' (Aktif)' : '') + '</option>').join('') : '<option value="">Belum ada periode</option>') + '</select>';
}
function sisaWaktu(p) {
  const t = toDate(p.tanggal_tutup); if (!t) return '—';
  const ms = t.getTime() + 86399999 - Date.now();
  if (ms <= 0) return 'Sudah berakhir';
  const h = Math.floor(ms / 864e5), j = Math.floor(ms % 864e5 / 36e5);
  return h + ' Hari ' + j + ' Jam';
}

// ==========================================================================
//  EKSPOR EXCEL (SheetJS di browser, sesuai filter aktif)
// ==========================================================================

async function eksporExcel(pid, filter, btn) {
  if (!pid) return toast('Pilih periode terlebih dahulu.', 'warn');
  btnLoading(btn, true, 'Menyiapkan…');
  try {
    const [r, X] = await Promise.all([api('pendaftar.export', { periode_id: pid }), loadXLSX()]);
    if (!r.success) throw new Error(r.message);
    const d = r.data, rows = d.rows.filter(x => !filter || filter(x));
    const isoKeDate = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) ? new Date(v) : v;
    const ws = X.utils.aoa_to_sheet([d.kolom].concat(rows.map(x => x.cells.map(isoKeDate))), { cellDates: true, dateNF: 'dd/mm/yyyy hh:mm' });
    ws['!cols'] = d.kolom.map((k, i) => ({ wch: Math.min(48, Math.max(10, k.length + 2, ...rows.slice(0, 50).map(x => String(x.cells[i] == null ? '' : x.cells[i]).length + 1))) }));
    ws['!autofilter'] = { ref: X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: d.kolom.length - 1 } }) };
    const hit = (k) => { const o = {}; rows.forEach(x => { o[x[k] || '—'] = (o[x[k] || '—'] || 0) + 1; }); return o; };
    const st = hit('status'), jj = hit('jenjang'), hari = {};
    rows.forEach(x => { const t = toDate(x.tanggal); if (t) { const k = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); hari[k] = (hari[k] || 0) + 1; } });
    const ring = [['LAPORAN PENDAFTAR PPDB'], [((A.boot || {}).settings || {}).nama_sekolah || ''], [], ['Periode', d.periode.nama], ['Tahun ajaran', d.periode.tahun_ajaran], ['Kuota', d.periode.kuota || '-'],
      ['Total pendaftar (sesuai filter)', rows.length], ['Dibuat', new Date()], [], ['STATUS', 'JUMLAH', 'PERSEN']]
      .concat(STATUS.map(s => [s, st[s] || 0, rows.length ? (st[s] || 0) / rows.length : 0]))
      .concat([[], ['JENJANG', 'JUMLAH']]).concat(Object.keys(jj).sort().map(k => [k, jj[k]]))
      .concat([[], ['TANGGAL', 'PENDAFTAR']]).concat(Object.keys(hari).sort().map(k => [toDate(k), hari[k]]));
    const ws2 = X.utils.aoa_to_sheet(ring, { cellDates: true, dateNF: 'dd/mm/yyyy' });
    ws2['!cols'] = [{ wch: 34 }, { wch: 22 }, { wch: 12 }];
    for (let i = 0; i < STATUS.length; i++) { const c = ws2[X.utils.encode_cell({ r: 10 + i, c: 2 })]; if (c) c.z = '0.0%'; }
    const wb = X.utils.book_new();
    X.utils.book_append_sheet(wb, ws, 'Data Pendaftar'); X.utils.book_append_sheet(wb, ws2, 'Ringkasan');
    const nama = 'Laporan-PPDB-' + String(d.periode.nama || 'periode').replace(/[^\w]+/g, '-') + '-' + new Date().toISOString().slice(0, 10) + '.xlsx';
    X.writeFile(wb, nama);
    toast(rows.length + ' pendaftar diekspor ke ' + nama, 'ok');
  } catch (e) { toast(e.message || 'Ekspor gagal.', 'err'); }
  finally { btnLoading(btn, false); }
}

// ==========================================================================
//  GRAFIK SVG (garis/area satu seri + crosshair; batang horizontal berlabel)
// ==========================================================================

function grafikArea(box, data, opt = {}) {
  const W = Math.max(280, box.clientWidth || 600), H = opt.h || 260, pl = 34, pr = 16, pt = 28, pb = 30;
  const max = Math.max(4, ...data.map(d => d.v)), step = max <= 5 ? 1 : max <= 12 ? 2 : max <= 30 ? 5 : max <= 60 ? 10 : Math.ceil(max / 5 / 10) * 10;
  const top = Math.ceil(max / step) * step, n = data.length;
  const x = (i) => pl + (n <= 1 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (n - 1)), y = (v) => pt + (H - pt - pb) * (1 - v / top);
  let grid = '';
  for (let v = 0; v <= top; v += step) grid += '<line class="grid-l" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="ax" x="' + (pl - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>';
  const tiap = Math.max(1, Math.ceil(n / Math.floor((W - pl - pr) / 64)));
  const xl = data.map((d, i) => (i % tiap === 0 || i === n - 1) && !(i !== n - 1 && n - 1 - i < tiap) ? '<text class="ax" x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="' + (i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle') + '">' + esc(d.l) + '</text>' : '').join('');
  const pts = data.map((d, i) => [x(i), y(d.v)]);
  const path = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const area = n ? path + ' L' + x(n - 1) + ' ' + y(0) + ' L' + x(0) + ' ' + y(0) + ' Z' : '';
  let pi = 0; data.forEach((d, i) => { if (d.v >= data[pi].v) pi = i; });
  const peak = n && data[pi].v > 0 ? '<circle class="peak" cx="' + x(pi) + '" cy="' + y(data[pi].v) + '" r="5"/><text class="lbl" x="' + Math.min(W - pr - 4, Math.max(pl + 4, x(pi))) + '" y="' + (y(data[pi].v) - 12) + '" text-anchor="' + (x(pi) > W - 80 ? 'end' : x(pi) < pl + 60 ? 'start' : 'middle') + '">' + data[pi].v + ' pendaftar</text>' : '';
  box.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opt.aria || 'Grafik') + '">' + grid + '<path class="ar" d="' + area + '"/><path class="ln" d="' + path + '"/>' + peak + xl +
    '<line class="xh" id="xh" y1="' + pt + '" y2="' + y(0) + '" visibility="hidden"/><circle class="mk" id="mk" r="5" visibility="hidden"/><rect x="' + pl + '" y="0" width="' + (W - pl - pr) + '" height="' + H + '" fill="transparent" id="hit"/></svg><div class="tip" hidden></div>';
  const svg = $('svg', box), tip = $('.tip', box), xh = $('#xh', box), mk = $('#mk', box);
  const show = (cx) => {
    const r = svg.getBoundingClientRect(), sx = (cx - r.left) * W / r.width;
    const i = Math.max(0, Math.min(n - 1, Math.round((sx - pl) / ((W - pl - pr) / Math.max(1, n - 1)))));
    const d = data[i]; if (!d) return;
    xh.setAttribute('x1', x(i)); xh.setAttribute('x2', x(i)); xh.setAttribute('visibility', 'visible');
    mk.setAttribute('cx', x(i)); mk.setAttribute('cy', y(d.v)); mk.setAttribute('visibility', 'visible');
    tip.hidden = false; tip.innerHTML = '<b>' + d.v + ' pendaftar</b>' + esc(d.full || d.l);
    tip.style.left = (x(i) * r.width / W) + 'px'; tip.style.top = (y(d.v) * r.height / H) + 'px';
  };
  const hide = () => { tip.hidden = true; xh.setAttribute('visibility', 'hidden'); mk.setAttribute('visibility', 'hidden'); };
  const hit = $('#hit', box);
  hit.addEventListener('pointermove', (e) => show(e.clientX)); hit.addEventListener('pointerdown', (e) => show(e.clientX)); hit.addEventListener('pointerleave', hide);
}
function grafikBatang(items, total, kelas) {
  const max = Math.max(1, ...items.map(i => i.v));
  return '<div class="hbars">' + items.map(i => '<div class="hbar-row" title="' + esc(i.l + ': ' + i.v) + '"><span class="nm"><span class="sw ' + (i.c || kelas || 'c-Diverifikasi') + '"></span>' + esc(i.l) + '</span><div class="hbar-track"><i class="' + (i.c || kelas || 'c-Diverifikasi') + '" style="width:' + (i.v / max * 100) + '%"></i></div><span class="vl">' + fmtAngka(i.v) + '<small>' + (total ? Math.round(i.v * 100 / total) : 0) + '%</small></span></div>').join('') + '</div>';
}

// ==========================================================================
//  HALAMAN: RINGKASAN
// ==========================================================================

regPage('ringkasan', { title: 'Ringkasan PPDB', group: 'Dashboard', render: renderRingkasan });

function renderRingkasan(el, param, baru) {
  if (baru) {
    el.innerHTML = '<div class="panel" style="padding:20px;margin-bottom:16px"><div class="ph-head" style="margin:0"><div class="row top"><span class="icon-pocket" style="width:44px;height:44px">' + ic('chart-line') + '</span><div><h1>Ringkasan PPDB &amp; Performa Sekolah</h1><p>Pantau pendaftar baru, kuota, dan status seleksi secara langsung.</p></div></div>' +
      '<div class="ph-actions" id="rkAksi"></div></div></div><div class="sync-line"><span id="rkSync"><span class="ok"></span>Memuat data…</span><span style="font-weight:700;color:var(--blue)">MODE AKSES: ' + (A.me.darurat ? 'DARURAT' : 'SUPERADMIN') + '</span></div>' +
      '<div class="kpis" id="rkKpi"></div><div class="grid-dash"><div class="stack" style="gap:20px;min-width:0"><div class="panel"><div class="panel-h"><div><h2>Tren Pendaftaran Harian</h2><p id="rkTrenSub">Jumlah formulir masuk per hari.</p></div><div class="seg" id="rkRange"><button data-r="7">7 Hari</button><button data-r="14" class="on">14 Hari</button><button data-r="30">30 Hari</button><button data-r="0">Semua</button></div></div><div class="panel-b"><div class="chart" id="rkChart"></div></div></div>' +
      '<div class="panel"><div class="panel-h"><div><h2>Pendaftar Terbaru</h2><p>Berkas masuk terbaru untuk ditinjau panitia.</p></div><a class="btn btn-sm btn-soft" href="#/pendaftar">Lihat semua ' + ic('arrow-right') + '</a></div><div class="panel-b" style="padding:12px 0 0"><div class="tbl-wrap" id="rkTerbaru"></div></div></div></div>' +
      '<div class="stack" style="gap:20px;min-width:0"><div class="panel"><div class="panel-h"><div><h2>Komposisi Status Seleksi</h2><p>Distribusi berkas per tahapan seleksi.</p></div></div><div class="panel-b" id="rkStatus"></div></div>' +
      '<div class="panel" id="rkPeriode"></div><div class="panel"><div class="panel-h"><div><h2>Sebaran Jenjang</h2></div></div><div class="panel-b" id="rkJenjang"></div></div><div class="panel" id="rkLayanan"></div></div></div>';
    $('#rkRange', el).addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (!b) return; $$('#rkRange button', el).forEach(x => x.classList.toggle('on', x === b)); A.rkRange = Number(b.dataset.r); gambarRingkasan(el); });
    new ResizeObserver(debounce(() => { if (!el.hidden) gambarTren(el); }, 150)).observe($('#rkChart', el));
    Bus.on('boot', () => { if (A.cur === 'ringkasan') gambarRingkasan(el); });
    Bus.on('pendaftar', () => { if (A.cur === 'ringkasan') gambarRingkasan(el); });
    A.rkRange = 14;
  }
  gambarRingkasan(el);
  muatPendaftar(A.periodeId, () => gambarRingkasan(el)).then(() => { A.rkSync = Date.now(); gambarSync(el); });
  mulaiPoll(async () => { const lama = JSON.stringify(cacheGet('pdf:' + A.periodeId, true) || []); await muatPendaftar(A.periodeId, () => gambarRingkasan(el), true); A.rkSync = Date.now(); gambarSync(el); return lama !== JSON.stringify(cacheGet('pdf:' + A.periodeId, true) || []); });
}
function gambarSync(el) { const s = $('#rkSync', el); if (s) s.innerHTML = '<span class="ok"></span>Data diperbarui ' + sejak(A.rkSync) + ' · sinkron otomatis dengan Google Sheets'; }
function gambarRingkasan(el) {
  const b = A.boot || {}, p = periodeById(A.periodeId), list = cacheGet('pdf:' + A.periodeId, true) || [];
  $('#rkAksi', el).innerHTML = periodeSelect('rkPer', A.periodeId) + (p ? '<span class="chip">' + ic('calendar') + esc(fmtTgl(p.tanggal_buka)) + ' – ' + esc(fmtTgl(p.tanggal_tutup)) + '</span>' : '') +
    '<button class="btn btn-gold" id="rkXls">' + ic('file-spreadsheet') + 'Unduh Laporan Excel</button><button class="btn btn-icon btn-soft" id="rkRef" aria-label="Muat ulang data">' + ic('refresh-cw') + '</button>';
  $('#rkPer', el).onchange = (e) => { A.periodeId = e.target.value; renderRingkasan(el); };
  $('#rkXls', el).onclick = (e) => eksporExcel(A.periodeId, null, e.currentTarget);
  $('#rkRef', el).onclick = async (e) => { btnLoading(e.currentTarget, true, ''); await Promise.all([refreshBoot(), muatPendaftar(A.periodeId, () => gambarRingkasan(el), true)]); A.rkSync = Date.now(); gambarSync(el); btnLoading(e.currentTarget, false); };
  const hit = {}; STATUS.forEach(s => hit[s] = 0); list.forEach(x => hit[x.status] = (hit[x.status] || 0) + 1);
  const total = list.length, hariIni = new Date().toDateString();
  const nHari = list.filter(x => toDate(x.tanggal_daftar) && toDate(x.tanggal_daftar).toDateString() === hariIni).length;
  const d7 = list.filter(x => Date.now() - toDate(x.tanggal_daftar) < 7 * 864e5).length, d14 = list.filter(x => { const a = Date.now() - toDate(x.tanggal_daftar); return a >= 7 * 864e5 && a < 14 * 864e5; }).length;
  const delta = d14 ? Math.round((d7 - d14) * 100 / d14) : null;
  const terisi = total - hit.Ditolak, kuota = p ? p.kuota : 0, pct = kuota ? Math.min(100, terisi * 100 / kuota) : 0;
  const kpi = (lbl, icn, val, sub, aksi) => '<button class="kpi" ' + (aksi ? 'data-goto="' + aksi + '"' : '') + '><div class="kpi-top"><span class="kpi-lbl">' + lbl + '</span><span class="kpi-ic">' + ic(icn) + '</span></div><div class="kpi-val">' + val + '</div><div class="kpi-sub">' + sub + '</div></button>';
  $('#rkKpi', el).innerHTML = kpi('Total Pendaftar', 'users', fmtAngka(total) + ' <small>siswa</small>', delta === null ? '<span class="delta flat">' + d7 + ' dalam 7 hari</span>' : '<span class="delta' + (delta < 0 ? ' flat' : '') + '">' + (delta >= 0 ? '↗ +' : '↘ ') + delta + '%</span>vs 7 hari sebelumnya', 'pendaftar') +
    kpi('Menunggu Verifikasi', 'clock', fmtAngka(hit.Baru) + ' <small>siswa</small>', '<span class="delta flat">' + nHari + ' baru</span>masuk hari ini', 'pendaftar/status=Baru') +
    kpi('Lolos Verifikasi', 'shield-check', fmtAngka(hit.Diverifikasi) + ' <small>siswa</small>', '<span class="delta">' + (total ? Math.round(hit.Diverifikasi * 1000 / total) / 10 : 0) + '%</span>dari total pendaftar', 'pendaftar/status=Diverifikasi') +
    kpi('Diterima Final', 'badge-check', fmtAngka(hit.Diterima) + ' <small>siswa</small>', hit.Cadangan + ' cadangan · ' + hit.Ditolak + ' ditolak', 'pendaftar/status=Diterima') +
    '<div class="kpi"><div class="kpi-top"><span class="kpi-lbl">Kuota Terisi</span><span class="kpi-ic" style="background:rgba(255,199,44,.2);color:#B98D00">' + ic('target') + '</span></div><div class="kpi-val">' + fmtAngka(terisi) + ' <small>/ ' + (kuota ? fmtAngka(kuota) : '∞') + '</small></div><div class="bar-prog"><i style="width:' + pct + '%"></i></div><div class="kpi-sub">' + (kuota ? Math.round(pct * 10) / 10 + '% · sisa ' + fmtAngka(Math.max(0, kuota - terisi)) + ' kursi' : 'Tanpa batas kuota') + '</div></div>';
  $$('[data-goto]', $('#rkKpi', el)).forEach(k => k.onclick = () => go(k.dataset.goto));
  gambarTren(el);
  $('#rkStatus', el).innerHTML = total ? grafikBatang(STATUS.map(s => ({ l: s, v: hit[s], c: 'c-' + s })), total) + '<p class="xs muted mt-16">Total ' + fmtAngka(total) + ' calon siswa. Klik kartu di atas untuk menyaring daftar.</p>' : emptyState('inbox', 'Belum ada pendaftar', 'Data akan muncul begitu formulir pertama dikirim.');
  const jj = {}; list.forEach(x => { const k = x.jenjang || 'Lainnya'; jj[k] = (jj[k] || 0) + 1; });
  $('#rkJenjang', el).innerHTML = total ? grafikBatang(Object.keys(jj).sort().map(k => ({ l: k, v: jj[k] })), total, 'c-Diverifikasi') : '<p class="small muted">—</p>';
  $('#rkTerbaru', el).innerHTML = list.length ? '<table class="tbl cards"><thead><tr><th>Calon Siswa</th><th>Jenjang</th><th>Masuk</th><th>Status</th><th></th></tr></thead><tbody>' + list.slice(0, 6).map(x =>
    '<tr class="click" data-pid="' + esc(x.id) + '"><td data-m="main" class="nm"><b>' + esc(x.nama) + '</b><span class="mono">' + esc(x.token) + '</span></td><td data-m="hide"><span class="badge b-soft nodot">' + esc(x.jenjang || '—') + '</span></td><td data-m="hide" class="small muted">' + esc(relatif(x.tanggal_daftar)) + '</td><td data-m="end">' + statusBadge(x.status) + '</td><td data-m="hide">' + ic('chevron-right') + '</td></tr>').join('') + '</tbody></table>' : emptyState('inbox', 'Belum ada pendaftar', '');
  $$('#rkTerbaru tr[data-pid]', el).forEach(r => r.onclick = () => go('pendaftar', encodeURIComponent(r.dataset.pid)));
  // Status periode
  $('#rkPeriode', el).innerHTML = p ? '<div class="panel-h"><div class="row">' + ic('calendar-check') + '<h2>Status Periode PPDB</h2></div><span class="badge ' + (p.status === 'BUKA' ? 'st-Diterima' : 'st-Ditolak') + '">' + esc(p.status) + '</span></div><div class="panel-b stack" style="gap:14px">' +
    '<div><span class="xs muted" style="font-weight:800;letter-spacing:.06em">NAMA PERIODE</span><b style="display:block;color:var(--heading);font-size:16px">' + esc(p.nama_periode) + '</b></div>' +
    '<div><span class="xs muted" style="font-weight:800;letter-spacing:.06em">RENTANG JADWAL</span><p>' + esc(fmtTgl(p.tanggal_buka)) + ' s/d ' + esc(fmtTgl(p.tanggal_tutup)) + '</p></div>' +
    '<div class="countdown"><span class="icon-pocket" style="width:40px;height:40px">' + ic('hourglass') + '</span><div><span class="xs muted" style="font-weight:800;letter-spacing:.06em">SISA WAKTU PENUTUPAN</span><b style="display:block">' + esc(sisaWaktu(p)) + '</b></div></div>' +
    '<div class="row between" style="padding-top:12px;border-top:1px solid var(--border)"><div><b style="color:var(--heading)">Kunci Penerimaan Manual</b><p class="xs muted">Matikan untuk menutup formulir seketika.</p></div>' + sw('rkKunci', p.status_manual === 'BUKA', '', 'aria-label="Penerimaan dibuka"') + '</div>' +
    '<p class="xs muted"><i>Sistem otomatis menutup formulir saat kuota tercapai atau tanggal tutup terlewati.</i></p></div>' : '<div class="panel-b">' + emptyState('calendar-plus', 'Belum ada periode', 'Buat periode pendaftaran terlebih dahulu.', '<a class="btn btn-navy btn-sm" href="#/periode">Buat periode</a>') + '</div>';
  const kunci = $('[name=rkKunci]', el);
  if (kunci) kunci.onchange = async () => {
    const st = kunci.checked ? 'BUKA' : 'TUTUP';
    const r = await api('periode.status', { id: p.id, status_manual: st });
    if (r.success) { A.boot.periodes = r.data; cacheSet('adm:boot', A.boot, true); toast(r.message, 'ok'); gambarRingkasan(el); } else { kunci.checked = !kunci.checked; toast(r.message, 'err'); }
  };
  const n = b.notif || {};
  $('#rkLayanan', el).innerHTML = '<div class="panel-h"><div class="row">' + ic('plug-zap') + '<h2>Layanan Eksternal</h2></div><span class="badge b-soft nodot">Integrasi</span></div><div class="panel-b stack" style="gap:10px">' +
    '<div class="svc"><span class="icon-pocket">' + ic('message-circle') + '</span><div class="grow"><b style="color:var(--heading)">WhatsApp Gateway (Fonnte)</b><p class="xs muted">' + (n.waAktif ? 'Aktif' + (n.persenWa != null ? ' · ' + n.persenWa + '% terkirim' : '') : n.tokenAda ? 'Token terisi · saklar nonaktif' : 'Belum dikonfigurasi') + '</p></div><span class="status-dot ' + (n.waAktif ? 'on' : 'off') + '"></span></div>' +
    '<div class="svc"><span class="icon-pocket">' + ic('mail') + '</span><div class="grow"><b style="color:var(--heading)">Email (Gmail/MailApp)</b><p class="xs muted">' + (n.emailAktif ? 'Aktif' : 'Nonaktif') + (n.kuotaEmail != null ? ' · sisa kuota hari ini ' + n.kuotaEmail : '') + '</p></div><span class="status-dot ' + (n.emailAktif ? 'on' : 'off') + '"></span></div>' +
    (n.antri || n.gagal ? '<p class="xs muted">' + (n.antri ? n.antri + ' pesan menunggu dikirim. ' : '') + (n.gagal ? '<b style="color:var(--danger)">' + n.gagal + ' gagal</b> — cek tab Antrean.' : '') + '</p>' : '') +
    '<div class="row wrap"><a class="btn btn-sm btn-soft" href="#/form">' + ic('blocks') + 'Form Builder</a><a class="btn btn-sm btn-soft" href="#/notifikasi/konfigurasi">' + ic('send') + 'Uji Notifikasi</a></div></div>';
}
function gambarTren(el) {
  const list = cacheGet('pdf:' + A.periodeId, true) || [], box = $('#rkChart', el); if (!box) return;
  const hari = {}; list.forEach(x => { const t = toDate(x.tanggal_daftar); if (t) { const k = new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime(); hari[k] = (hari[k] || 0) + 1; } });
  const today = new Date(); today.setHours(0, 0, 0, 0);
  let mulai;
  if (A.rkRange) mulai = today.getTime() - (A.rkRange - 1) * 864e5;
  else mulai = Object.keys(hari).length ? Math.min(...Object.keys(hari).map(Number)) : today.getTime() - 13 * 864e5;
  const data = [];
  for (let t = mulai; t <= today.getTime(); t += 864e5) { const d = new Date(t); data.push({ l: d.getDate() + ' ' + BULAN[d.getMonth()], full: fmtTgl(d, true), v: hari[t] || 0 }); }
  $('#rkTrenSub', el).textContent = 'Jumlah formulir masuk per hari · ' + data.reduce((a, d) => a + d.v, 0) + ' pendaftar dalam rentang ini.';
  grafikArea(box, data, { aria: 'Tren pendaftar harian', h: 260 });
}
