/* ==========================================================================
   public.js — Landing page company profile + Portal PPDB (SPA hash router)
   Halaman tetap hidup di DOM; data dirender dari cache perangkat lalu
   disegarkan di latar (SWR), sehingga perpindahan menu tanpa jeda.
   ========================================================================== */
'use strict';

const P = { boot: null, bootHash: '', pages: {}, cur: '', hero: 0, heroTimer: null, form: null, mapLoaded: false, observer: null };
const SECTION_ROUTES = { beranda: 'top', profil: 's-profil', fasilitas: 's-fasilitas', prestasi: 's-prestasi', kegiatan: 's-kegiatan', berita: 's-berita', biaya: 's-biaya', ppdb: 's-ppdb', kontak: 's-kontak' };
const NAV = [['beranda', 'Beranda'], ['profil', 'Profil'], ['prestasi', 'Prestasi'], ['fasilitas', 'Fasilitas'], ['berita', 'Berita'], ['kegiatan', 'Kegiatan'], ['biaya', 'Biaya'], ['status', 'Status PPDB'], ['kontak', 'Kontak']];

document.addEventListener('DOMContentLoaded', initPublic);

function initPublic() {
  $$('[data-ic]').forEach(el => { el.innerHTML = ic(el.dataset.ic); });
  themeApply(document.documentElement.dataset.theme || themeResolve());
  setupNotice();
  renderNav();
  document.addEventListener('click', onGlobalClick);
  window.addEventListener('hashchange', route);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') loadBoot(); else simpanDraft(); });
  window.addEventListener('pagehide', simpanDraft);
  const cached = cacheGet('pub:boot');
  if (cached) { P.boot = cached; applyBoot(true); }
  route();
  loadBoot();
}

async function loadBoot(force) {
  const res = await swr('pub:boot', 'public.boot', {}, (data) => { P.boot = data; applyBoot(false); }, { fresh: 60000, force,
    onError: (r) => { if (!P.boot) renderBootError(r); } });
  if (res && res.success) setTimeout(prefetchBerita, 2500);
}

function onGlobalClick(e) {
  const t = e.target.closest('[data-act]');
  if (!t) {
    const a = e.target.closest('a[href^="#/"]');
    if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); route(); }
    return;
  }
  const act = t.dataset.act;
  if (act === 'theme') themeToggle();
  else if (act === 'menu') toggleMenu();
  else if (act === 'more') { const g = document.getElementById(t.dataset.target); if (g) { g.classList.add('expanded'); $$('[data-extra]', g).forEach(x => x.hidden = false); t.remove(); } }
  else if (act === 'copy') copyText(t.dataset.text);
  else if (act === 'print') window.print();
  else if (act === 'hero') setHero(Number(t.dataset.i));
  else if (act === 'retry') { loadBoot(true); }
}

// ==========================================================================
//  NAVIGASI & ROUTER
// ==========================================================================

function renderNav() {
  const links = NAV.map(([k, l]) => '<a href="#/' + k + '" data-nav="' + k + '">' + l + '</a>').join('');
  $('#navLinks').innerHTML = links;
  $('#mobileMenu').innerHTML = NAV.map(([k, l]) => '<a class="mm" href="#/' + k + '" data-nav="' + k + '">' + l + ic('chevron-right') + '</a>').join('') +
    '<div class="stack mt-16"><a class="btn btn-gold btn-lg" href="#/daftar">' + ic('user-plus') + 'Daftar PPDB</a><a class="btn btn-soft" data-wa href="#">' + ic('message-circle') + 'WhatsApp Kami</a></div>';
}
function toggleMenu(force) {
  const m = $('#mobileMenu'), b = $('[data-act="menu"]');
  const open = force !== undefined ? force : m.hidden;
  m.hidden = !open;
  if (b) { b.setAttribute('aria-expanded', open ? 'true' : 'false'); b.innerHTML = ic(open ? 'x' : 'menu'); }
}
function setActiveNav(k) { $$('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === k)); }

const PAGE_DEF = {
  home: { tpl: () => '<div id="landing"></div>', show: showHome },
  'berita-semua': { tpl: () => '<div class="section"><div class="container" id="beritaAll"></div></div>', show: showBeritaAll, title: 'Berita & Informasi' },
  'berita-detail': { tpl: () => '<div class="section"><div class="container" id="beritaDetail"></div></div>', show: showBeritaDetail },
  daftar: { tpl: () => '<div class="ppdb-wrap" id="ppdbForm"></div>', show: showDaftar, ppdb: true, title: 'Formulir Pendaftaran' },
  sukses: { tpl: () => '<div class="ppdb-wrap" id="ppdbSukses" style="max-width:880px"></div>', show: showSukses, ppdb: true, title: 'Pendaftaran Berhasil' },
  status: { tpl: () => '<div class="ppdb-wrap" id="ppdbStatus" style="max-width:780px"></div>', show: showStatus, ppdb: true, title: 'Cek Status Pendaftaran' },
  alur: { tpl: () => '<div class="ppdb-wrap" id="ppdbAlur"></div>', show: showAlur, ppdb: true, title: 'Alur PPDB' }
};

function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  let name = parts[0] || 'beranda', param = parts.slice(1).join('/');
  let page = 'home', scrollTo = null;
  if (SECTION_ROUTES[name] && !(name === 'berita' && param)) { page = 'home'; scrollTo = SECTION_ROUTES[name]; }
  else if (name === 'berita' && param === 'semua') page = 'berita-semua';
  else if (name === 'berita' && param) page = 'berita-detail';
  else if (PAGE_DEF[name]) page = name;
  toggleMenu(false);
  const def = PAGE_DEF[page];
  let el = $('.page[data-page="' + page + '"]');
  if (!el) { el = document.createElement('section'); el.className = 'page'; el.dataset.page = page; el.innerHTML = def.tpl(); $('#main').appendChild(el); }
  $$('.page').forEach(p => p.hidden = p !== el);
  document.body.classList.toggle('mode-ppdb', !!def.ppdb);
  $$('.ppdb-tabs a').forEach(a => a.classList.toggle('active', a.dataset.tab === page));
  $('.mbar').classList.toggle('show', page === 'home' && !!(P.boot && P.boot.ppdb && P.boot.ppdb.periode && P.boot.ppdb.periode.status === 'BUKA'));
  const pindahHalaman = P.cur !== page;
  P.cur = page;
  def.show(el, param);
  setActiveNav(page === 'home' ? (name === 'beranda' || !SECTION_ROUTES[name] ? 'beranda' : name) : (page === 'status' ? 'status' : page.indexOf('berita') === 0 ? 'berita' : ''));
  const nama = (P.boot && P.boot.settings && P.boot.settings.nama_sekolah) || 'Sekolah';
  document.title = (def.title ? def.title + ' — ' : '') + nama + (def.title ? '' : ' — Profil & PPDB');
  if (scrollTo && scrollTo !== 'top') requestAnimationFrame(() => { const s = document.getElementById(scrollTo); if (s) s.scrollIntoView({ behavior: pindahHalaman ? 'auto' : 'smooth', block: 'start' }); });
  else if (pindahHalaman || scrollTo === 'top') window.scrollTo({ top: 0, behavior: pindahHalaman ? 'auto' : 'smooth' });
}

// ==========================================================================
//  BOOT → TERAPKAN KE SELURUH HALAMAN
// ==========================================================================

function applyBoot(dariCache) {
  const b = P.boot; if (!b) return;
  const h = hashStr(JSON.stringify(b));
  if (h === P.bootHash) return;
  P.bootHash = h;
  const s = b.settings || {};
  brandApply(s);
  if (!Store.get('theme', '')) themeApply(themeResolve(s.mode_default));
  renderChrome();
  if (P.cur) { const el = $('.page[data-page="' + P.cur + '"]'); if (el) PAGE_DEF[P.cur].show(el, location.hash.split('/').slice(2).join('/'), true); }
  const md = $('meta[name="description"]'); if (md && s.meta_deskripsi) md.content = s.meta_deskripsi;
}

function kontak() { return (P.boot && P.boot.kontak) || {}; }
function brandHtml(sub) {
  const s = (P.boot && P.boot.settings) || {};
  const logo = '<span class="brand-logo">' + ic('graduation-cap') + (s.logo_id ? '<img src="' + esc(imgSrc(s.logo_id, 160)) + '" alt="" referrerpolicy="no-referrer" onerror="this.remove()">' : '') + '</span>';
  return logo + '<span class="grow"><span class="brand-name brand-txt" style="display:block">' + esc(s.nama_sekolah || 'Sekolah') + '</span>' + (sub ? '<span class="brand-sub brand-txt">' + esc(sub) + '</span>' : '') + '</span>';
}
function socLinks(k, cls) {
  const map = [['instagram', 'instagram', 'Instagram'], ['youtube', 'youtube', 'YouTube'], ['facebook', 'facebook', 'Facebook'], ['tiktok', 'music-2', 'TikTok']];
  return map.filter(m => k[m[0]]).map(m => '<a href="' + esc(k[m[0]]) + '" target="_blank" rel="noopener" aria-label="' + m[2] + '" class="' + (cls || '') + '">' + ic(m[1]) + '</a>').join('');
}
function renderChrome() {
  const s = P.boot.settings || {}, k = kontak();
  $$('[data-brand]').forEach(el => { el.innerHTML = brandHtml(el.dataset.brand); });
  $('#topbar').innerHTML = '<div class="row">' + (k.alamat ? '<span class="row" style="gap:6px">' + ic('map-pin') + '<span>' + esc(String(k.alamat).split(',').slice(0, 2).join(',')) + '</span></span>' : '') +
    (k.telepon ? '<a class="row" style="gap:6px" href="tel:' + esc(String(k.telepon).replace(/[^\d+]/g, '')) + '">' + ic('phone') + esc(k.telepon) + '</a>' : '') +
    (k.email ? '<a class="row" style="gap:6px" href="mailto:' + esc(k.email) + '">' + ic('mail') + esc(k.email) + '</a>' : '') + '</div>' +
    '<div class="row"><span class="soc">' + socLinks(k) + '</span>' + (s.akreditasi ? '<span class="akr">Akreditasi ' + esc(s.akreditasi) + '</span>' : '') + '</div>';
  const wa = waLink(k.wa, 'Halo, saya ingin bertanya tentang ' + (s.nama_sekolah || 'sekolah') + '.');
  $$('[data-wa]').forEach(a => { a.href = wa; a.target = '_blank'; a.rel = 'noopener'; });
  $('#footer').innerHTML = footerHtml();
  $('#ppdbFoot').innerHTML = '<span>© ' + new Date().getFullYear() + ' ' + esc(s.nama_sekolah || '') + '. Hak cipta dilindungi.</span><span class="row" style="gap:6px">' + ic('headset') + 'Bantuan PPDB: ' + esc(k.telepon || '') + (k.email ? ' / ' + esc(k.email) : '') + '</span>';
  const pp = (P.boot.ppdb || {}).periode;
  $('.mbar').classList.toggle('show', P.cur === 'home' && !!(pp && pp.status === 'BUKA'));
}
function footerHtml() {
  const s = P.boot.settings || {}, k = kontak(), pp = (P.boot.ppdb || {}).periode;
  return '<div class="container"><div class="foot-grid">' +
    '<div class="stack"><a class="brand" href="#/beranda" data-brand="' + esc(s.tagline ? 'Profil & PPDB' : '') + '" style="color:#fff">' + brandHtml('') + '</a><p>' + esc(s.footer_deskripsi || s.deskripsi || '') + '</p>' +
    (s.akreditasi ? '<span class="pill-gold" style="align-self:flex-start">' + ic('badge-check') + 'Akreditasi ' + esc(s.akreditasi) + ' ' + esc(s.akreditasi_detail || '') + '</span>' : '') + '</div>' +
    '<div><h4>Tautan Cepat</h4><ul class="foot-links">' + NAV.filter(n => n[0] !== 'status').map(n => '<li><a href="#/' + n[0] + '">' + n[1] + '</a></li>').join('') + '</ul></div>' +
    '<div><h4>Kontak &amp; Layanan</h4><div class="stack" style="gap:10px">' +
    (k.alamat ? '<span class="row top" style="gap:8px">' + ic('map-pin') + '<span>' + esc(k.alamat) + '</span></span>' : '') +
    (k.telepon ? '<span class="row" style="gap:8px">' + ic('phone') + esc(k.telepon) + (k.wa ? ' / ' + esc(hp08(k.wa)) : '') + '</span>' : '') +
    (k.email ? '<span class="row" style="gap:8px">' + ic('mail') + esc(k.email) + '</span>' : '') +
    (k.jam_layanan ? '<span class="row top" style="gap:8px">' + ic('clock') + '<span style="white-space:pre-line">' + esc(k.jam_layanan) + '</span></span>' : '') + '</div></div>' +
    '<div><h4>PPDB &amp; Media Sosial</h4><p>' + (pp ? esc(pp.nama_periode) + ' — ' + esc(statusTeks(pp.status)) + '.' : 'Informasi pendaftaran akan diumumkan.') + '</p><div class="stack mt-16" style="gap:10px">' +
    '<a class="btn btn-gold" href="#/daftar">' + ic('school') + 'Portal Pendaftaran</a><a class="btn btn-glass" href="#/status">' + ic('search') + 'Cek Status Seleksi</a></div>' +
    '<div class="foot-soc mt-16">' + socLinks(k) + '</div></div></div>' +
    '<div class="foot-bottom"><span>© ' + new Date().getFullYear() + ' ' + esc(s.nama_sekolah || '') + '. Hak cipta dilindungi.</span><span class="row"><a href="#/alur">Alur PPDB</a><a href="admin.html">Login Administrator</a></span></div></div>';
}
function statusTeks(st) { return { BUKA: 'pendaftaran dibuka', TUTUP: 'pendaftaran ditutup', BELUM: 'pendaftaran segera dibuka', BERAKHIR: 'pendaftaran telah berakhir', PENUH: 'kuota sudah penuh' }[st] || 'pendaftaran ditutup'; }

function renderBootError(r) {
  const box = $('#landing') || $('#ppdbForm') || $('#main');
  if (!box) return;
  box.innerHTML = '<div class="section"><div class="container"><div class="card pad closed-card"><span class="icon-pocket">' + ic('wifi-off') + '</span><h2 class="h-card">Belum bisa memuat data</h2><p class="muted">' + esc(r.message || 'Periksa koneksi Anda.') + '</p><button class="btn btn-navy" data-act="retry">' + ic('refresh-cw') + 'Coba lagi</button></div></div></div>';
}

// ==========================================================================
//  LANDING
// ==========================================================================

function skeletonHome() {
  return '<section class="hero"><div class="container"><div class="hero-body"><div class="sk" style="height:28px;width:60%"></div><div class="sk" style="height:56px;width:90%"></div><div class="sk" style="height:56px;width:70%"></div><div class="sk" style="height:20px;width:80%"></div><div class="row"><div class="sk" style="height:48px;width:180px;border-radius:999px"></div><div class="sk" style="height:48px;width:160px;border-radius:999px"></div></div></div></div></section>' +
    '<div class="container strip-wrap"><div class="strip">' + new Array(5).fill('<div class="strip-item"><div class="sk" style="width:48px;height:48px;border-radius:50%"></div><div class="sk" style="height:16px;width:80%"></div><div class="sk" style="height:12px;width:60%"></div></div>').join('') + '</div></div>';
}

function showHome(el, param, dariData) {
  const box = $('#landing', el);
  if (!P.boot) { box.innerHTML = skeletonHome(); return; }
  const h = P.bootHash;
  if (box.dataset.h === h) return;
  box.dataset.h = h;
  const b = P.boot;
  box.innerHTML = renderHero(b.hero || []) + renderStrip(b.keunggulan || []) + renderProfil(b.profil, b.settings) + renderFasilitas(b.fasilitas || []) +
    renderPrestasi(b.prestasi || []) + renderKegiatan(b.kegiatan || []) + renderBeritaSec(b.berita || []) + renderBiaya(b.biaya || [], b.settings) +
    renderBanner(b.ppdb || {}, b.settings) + renderKontak(kontak(), b.settings);
  startHero();
  observeSections(box);
  lazyMap(box);
}

function renderHero(list) {
  const s = P.boot.settings || {};
  if (!list.length) list = [{ judul: s.nama_sekolah || 'Selamat datang', judul_aksen: s.tagline || '', subjudul: s.deskripsi || '', cta_label: 'Daftar PPDB', cta_link: '#/daftar', cta2_label: 'Hubungi Kami', cta2_link: '#/kontak' }];
  P.heroList = list;
  const x = list[Math.min(P.hero, list.length - 1)] || list[0];
  const badges = [x.badge1, x.badge2].filter(Boolean).map((t, i) => '<span class="glass-badge ' + (i === 0 ? 'gold' : '') + '">' + ic(i === 0 ? 'star' : 'badge-check') + esc(t) + '</span>').join('');
  return '<section class="hero" id="top" aria-label="Sorotan">' +
    '<div class="hero-media" id="heroMedia">' + (x.gambar_id ? '<img src="' + esc(imgSrc(x.gambar_id, 1600)) + '" alt="" fetchpriority="high" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : '') +
    (x.badge1 ? '<span class="glass-badge gold">' + ic('star') + esc(x.badge1) + '</span>' : '') + '</div>' +
    '<div class="container"><div class="hero-body" id="heroBody">' +
    (badges ? '<div class="hero-badges">' + badges + '</div>' : '') +
    '<h1 class="h-display">' + esc(x.judul) + (x.judul_aksen ? ' <span class="aksen">' + esc(x.judul_aksen) + '</span>' : '') + '</h1>' +
    (x.subjudul ? '<p class="lead">' + esc(x.subjudul) + '</p>' : '') +
    '<div class="hero-cta">' + (x.cta_label ? '<a class="btn btn-gold btn-lg" href="' + esc(x.cta_link || '#/daftar') + '">' + esc(x.cta_label) + ic('arrow-right') + '</a>' : '') +
    (x.cta2_label ? '<a class="btn btn-glass btn-lg" href="' + esc(x.cta2_link || '#/kontak') + '">' + ic('messages-square') + esc(x.cta2_label) + '</a>' : '') + '</div>' +
    (list.length > 1 ? '<div class="hero-dots" role="tablist" aria-label="Pilih sorotan">' + list.map((_, i) => '<button data-act="hero" data-i="' + i + '" class="' + (i === P.hero ? 'on' : '') + '" aria-label="Sorotan ' + (i + 1) + '"></button>').join('') + '</div>' : '') +
    '</div></div></section>';
}
function setHero(i) {
  const list = P.heroList || []; if (!list.length) return;
  P.hero = (i + list.length) % list.length;
  const tmp = document.createElement('div'); tmp.innerHTML = renderHero(list);
  const old = $('.hero'); if (old) old.replaceWith(tmp.firstChild);
  startHero();
}
function startHero() {
  clearInterval(P.heroTimer);
  if ((P.heroList || []).length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  P.heroTimer = setInterval(() => { if (document.visibilityState === 'visible' && P.cur === 'home') setHero(P.hero + 1); }, 7000);
}

function renderStrip(list) {
  if (!list.length) return '';
  return '<div class="container strip-wrap"><div class="strip">' + list.map(k =>
    '<div class="strip-item reveal"><span class="icon-pocket">' + ic(k.ikon || 'star') + '</span><div><h3>' + esc(k.judul) + '</h3><p class="mt-8">' + esc(k.deskripsi || '') + '</p></div></div>').join('') + '</div></div>';
}

function renderProfil(p, s) {
  if (!p) return '';
  const poin = pairs(p.poin), stat = pairs(p.statistik), misi = lines(p.misi);
  return '<section class="section alt" id="s-profil" style="margin-top:48px"><div class="container profil">' +
    '<div class="profil-visual reveal"><div class="media">' + img(p.gambar_id, 1200, 'Gedung ' + (s.nama_sekolah || 'sekolah')) + '</div>' +
    (p.badge_judul ? '<div class="float-badge"><span class="icon-pocket">' + ic('award') + '</span><div><div class="stars">' + new Array(5).fill(ic('star')).join('') + '</div><b style="color:var(--heading)">' + esc(p.badge_judul) + '</b><p class="xs muted">' + esc(p.badge_sub || '') + '</p></div></div>' : '') + '</div>' +
    '<div class="stack reveal" style="gap:20px"><span class="eyebrow">Tentang Kami</span><h2 class="h-sec">' + esc(p.judul) + '</h2><p class="muted" style="font-size:16.5px">' + esc(p.isi || '') + '</p>' +
    (poin.length ? '<div class="checklist">' + poin.map(x => '<div class="check"><span class="dot">' + ic('check') + '</span><p><b>' + esc(x.a) + (x.b ? ':' : '') + '</b> ' + esc(x.b) + '</p></div>').join('') + '</div>' : '') +
    (stat.length ? '<div class="stats-row">' + stat.slice(0, 3).map(x => '<div><b>' + esc(x.a) + '</b><span>' + esc(x.b) + '</span></div>').join('') + '</div>' : '') +
    (p.visi || misi.length ? '<details class="card" style="padding:4px 18px"><summary style="cursor:pointer;padding:12px 0;font-weight:700;color:var(--heading)">Visi &amp; Misi</summary><div class="stack" style="padding-bottom:16px">' +
      (p.visi ? '<div class="visi"><b class="xs muted" style="letter-spacing:.06em">VISI</b><p style="margin-top:4px">' + esc(p.visi) + '</p></div>' : '') +
      (misi.length ? '<div><b class="xs muted" style="letter-spacing:.06em">MISI</b><ol style="margin:6px 0 0;padding-left:20px" class="small">' + misi.map(m => '<li style="margin-bottom:4px">' + esc(m) + '</li>').join('') + '</ol></div>' : '') + '</div></details>' : '') +
    '</div></div></section>';
}

function secHead(eyebrow, judul, sub, gold) {
  return '<div class="sec-head reveal"><span class="eyebrow ' + (gold ? 'gold' : '') + '">' + esc(eyebrow) + '</span><h2 class="h-sec">' + esc(judul) + '</h2>' + (sub ? '<p class="muted">' + esc(sub) + '</p>' : '') + '</div>';
}
function secHeadRow(eyebrow, judul, sub, link, gold) {
  return '<div class="sec-head-row"><div class="sec-head left reveal" style="margin:0"><span class="eyebrow ' + (gold ? 'gold' : '') + '">' + esc(eyebrow) + '</span><h2 class="h-sec">' + esc(judul) + '</h2>' + (sub ? '<p class="muted">' + esc(sub) + '</p>' : '') + '</div>' + (link || '') + '</div>';
}

function renderFasilitas(list) {
  if (!list.length) return '';
  return '<section class="section" id="s-fasilitas"><div class="container">' + secHead('Sarana Prasarana', 'Fasilitas Berstandar Unggul', 'Sarana modern untuk eksplorasi akademik, kreativitas, dan kesehatan jasmani siswa.') +
    '<div class="grid g-3">' + list.map(f => '<article class="card hover fas reveal"><div class="media">' + (f.gambar_id ? img(f.gambar_id, 800, f.nama) : '<span class="fas-ph">' + ic(f.ikon || 'building-2') + '</span>') + '</div>' +
      '<span class="icon-pocket fas-ic">' + ic(f.ikon || 'building-2') + '</span><div class="fas-body"><h3 class="h-card">' + esc(f.nama) + '</h3><p class="mt-8">' + esc(f.deskripsi || '') + '</p></div></article>').join('') + '</div></div></section>';
}

function renderPrestasi(list) {
  if (!list.length) return '';
  const card = (p, i) => '<article class="card hover pres reveal" ' + (i >= 3 ? 'data-extra hidden' : '') + '><div class="media">' + img(p.gambar_id, 900, p.judul) +
    (p.tahun ? '<span class="badge b-gold nodot tl">' + esc(p.tahun) + '</span>' : '') + (p.tingkat ? '<span class="badge b-navy nodot bl">Tingkat ' + esc(p.tingkat) + '</span>' : '') + '</div>' +
    '<div class="pres-body"><h3 class="h-card clamp-2">' + esc(p.judul) + '</h3>' + (p.peraih ? '<p class="small" style="color:var(--blue);font-weight:600">' + esc(p.peraih) + '</p>' : '') +
    '<p class="small muted clamp-3">' + esc(p.deskripsi || '') + '</p>' + (p.penghargaan ? '<div class="pres-foot">' + ic('medal') + esc(p.penghargaan) + '</div>' : '') + '</div></article>';
  return '<section class="section alt" id="s-prestasi"><div class="container">' +
    secHeadRow('Prestasi Terbaru', 'Prestasi Membanggakan Siswa', 'Torehan keunggulan di ranah sains, teknologi, seni, dan olahraga.', list.length > 3 ? '<button class="btn btn-ghost" data-act="more" data-target="gPres">Lihat Seluruh Prestasi ' + ic('arrow-right') + '</button>' : '', true) +
    '<div class="grid g-3 scroller" id="gPres">' + list.map(card).join('') + '</div></div></section>';
}

function renderKegiatan(list) {
  if (!list.length) return '';
  return '<section class="section" id="s-kegiatan"><div class="container">' + secHead('Aktivitas & Ekstrakurikuler', 'Galeri Kegiatan Sekolah', 'Kehidupan sekolah yang dinamis, melatih kolaborasi, kepemimpinan, dan kepedulian sosial.') +
    '<div class="grid g-4" id="gKeg">' + list.map((k, i) => '<figure class="keg reveal" ' + (i >= 8 ? 'data-extra hidden' : '') + ' style="margin:0" tabindex="0" title="' + esc(k.deskripsi || k.nama) + '"><div class="media">' + img(k.gambar_id, 700, k.nama) + '</div>' +
      '<figcaption class="keg-cap"><span>' + esc(k.kategori || '') + '</span><h3>' + esc(k.nama) + '</h3>' + (k.tanggal ? '<span style="color:var(--on-dark-2);font-weight:500">' + fmtTgl(k.tanggal) + '</span>' : '') + '</figcaption></figure>').join('') + '</div>' +
    (list.length > 8 ? '<div class="center mt-24"><button class="btn btn-soft" data-act="more" data-target="gKeg">Lihat semua kegiatan</button></div>' : '') + '</div></section>';
}

function beritaCard(b) {
  return '<a class="card hover ber reveal" href="#/berita/' + encodeURIComponent(b.slug) + '"><div class="media">' + img(b.gambar_id, 800, b.judul) + '</div><div class="ber-body">' +
    '<div class="ber-meta"><span class="badge b-soft nodot">' + esc(b.kategori || 'Berita') + '</span><span>' + fmtTgl(b.tanggal) + '</span></div>' +
    '<h3 class="h-card clamp-2">' + esc(b.judul) + '</h3><p class="clamp-3">' + esc(b.ringkasan || '') + '</p><span class="link-arrow ber-more small">Baca selengkapnya ' + ic('arrow-right') + '</span></div></a>';
}
function renderBeritaSec(list) {
  if (!list.length) return '';
  return '<section class="section alt" id="s-berita"><div class="container">' +
    secHeadRow('Kabar Terkini', 'Berita & Informasi Sekolah', 'Ikuti pembaruan program, capaian, dan agenda penting sekolah.', '<a class="btn btn-ghost" href="#/berita/semua">Lihat Semua Berita ' + ic('arrow-right') + '</a>') +
    '<div class="grid g-3 m1">' + list.slice(0, 3).map(beritaCard).join('') + '</div></div></section>';
}

function renderBiaya(list, s) {
  if (!list.length) return '';
  return '<section class="section" id="s-biaya"><div class="container">' + secHead('Transparansi Keuangan', 'Informasi Biaya Pendidikan', 'Investasi pendidikan yang terencana dan tanpa biaya tersembunyi.') +
    '<div class="grid g-3 g-biaya" style="align-items:stretch">' + list.map(t => {
      const top = t.unggulan === true || String(t.unggulan).toUpperCase() === 'TRUE';
      return '<article class="card tier reveal ' + (top ? 'top' : '') + '">' + (top && t.keterangan ? '<span class="badge b-gold nodot pop">' + esc(t.keterangan) + '</span>' : '') +
        '<div class="tier-head"><h3 class="h-card">' + esc(t.kategori) + '</h3><p class="small muted">' + esc(t.subjudul || '') + '</p></div>' +
        '<div class="tier-price"><span class="small muted">' + esc(t.komponen || 'Uang Pangkal') + '</span><b class="tabular">' + fmtRp(t.nominal) + '</b>' + (Number(t.spp) ? '<span class="spp">SPP Bulanan: ' + fmtRp(t.spp) + '/bln</span>' : '') + '</div>' +
        '<ul>' + lines(t.fitur).map(f => '<li>' + ic('circle-check') + '<span>' + esc(f) + '</span></li>').join('') + '</ul>' +
        '<a class="btn ' + (top ? 'btn-gold' : 'btn-soft') + ' btn-block" href="#/daftar">Pilih ' + esc(t.kategori) + '</a></article>';
    }).join('') + '</div>' +
    (s.biaya_catatan ? '<div class="note reveal">' + ic('info') + '<div><b style="color:var(--heading)">' + esc(s.biaya_catatan_judul || 'Catatan') + '</b><p class="small muted mt-8">' + esc(s.biaya_catatan) + '</p></div></div>' : '') + '</div></section>';
}

function rentang(p) { return p ? fmtTgl(p.tanggal_buka) + ' – ' + fmtTgl(p.tanggal_tutup) : ''; }
function renderBanner(ppdb, s) {
  const p = ppdb.periode;
  if (!p) return '';
  const buka = p.status === 'BUKA';
  return '<section class="ppdb-banner ' + (buka ? '' : 'closed') + '" id="s-ppdb"><div class="container">' +
    '<span class="pill-gold">' + ic(buka ? 'megaphone' : 'lock') + esc(p.nama_periode) + ' · ' + esc(rentang(p)) + (buka && p.sisa != null ? ' · Sisa ' + fmtAngka(p.sisa) + ' kursi' : '') + '</span>' +
    '<h2 class="h-sec">' + (buka ? 'Pendaftaran Peserta Didik Baru (PPDB) ' + esc(p.tahun_ajaran || '') + ' Resmi Dibuka!' : 'Pendaftaran ' + esc(p.tahun_ajaran || '') + ' ' + { BELUM: 'Segera Dibuka', PENUH: 'Kuota Sudah Penuh', BERAKHIR: 'Telah Berakhir' }[p.status] || 'Pendaftaran Ditutup') + '</h2>' +
    '<p>' + esc(buka ? (s.teks_banner_ppdb || '') : p.status === 'BELUM' ? 'Pendaftaran dibuka mulai ' + fmtTgl(p.tanggal_buka, true) + '. Siapkan berkas persyaratan dari sekarang.' : 'Terima kasih atas antusiasme Anda. Pendaftar dapat memantau hasil seleksi melalui menu Cek Status.') + '</p>' +
    '<div class="row wrap" style="justify-content:center;gap:14px">' + (buka ? '<a class="btn btn-gold btn-lg" href="#/daftar">' + ic('user-plus') + 'Daftar PPDB Sekarang</a>' : (p.status === 'BELUM' ? '<a class="btn btn-gold btn-lg" href="#/alur">' + ic('list-checks') + 'Lihat Alur & Persyaratan</a>' : '')) +
    '<a class="btn btn-glass btn-lg" href="#/status">' + ic('search') + 'Cek Status Pendaftaran</a></div></div></section>';
}

function mapUrl(k) {
  const e = String(k.maps_embed || '');
  const src = (e.match(/src="([^"]+)"/) || [])[1] || e;
  if (/^https:\/\/(www\.)?google\.[a-z.]+\/maps/.test(src) && /embed|output=embed/.test(src)) return src;
  const q = k.lat && k.lng ? k.lat + ',' + k.lng : k.alamat;
  return q ? 'https://www.google.com/maps?q=' + encodeURIComponent(q) + '&z=16&output=embed' : '';
}
function renderKontak(k, s) {
  if (!k || (!k.alamat && !k.telepon && !k.email)) return '';
  const item = (icn, judul, isi, href) => isi ? '<div class="kitem"><span class="icon-pocket">' + ic(icn) + '</span><div><b>' + judul + '</b>' + (href ? '<a href="' + esc(href) + '">' + esc(isi) + '</a>' : '<span>' + esc(isi) + '</span>') + '</div></div>' : '';
  const url = mapUrl(k);
  return '<section class="section alt" id="s-kontak"><div class="container">' +
    '<div class="sec-head left reveal"><span class="eyebrow">Lokasi &amp; Layanan</span><h2 class="h-sec">Kunjungi ' + esc(s.nama_sekolah || 'Kami') + '</h2><p class="muted">Pusat informasi dan layanan PPDB siap menyambut Anda.</p></div>' +
    '<div class="kontak"><div class="card pad stack reveal" style="gap:22px;justify-content:space-between"><div class="kontak-list"><h3 class="h-card">Sekretariat PPDB &amp; Kampus</h3>' +
    item('map-pin', 'Alamat', k.alamat) + item('phone', 'Telepon', k.telepon, 'tel:' + String(k.telepon || '').replace(/[^\d+]/g, '')) +
    item('mail', 'Email', k.email, 'mailto:' + k.email) + item('clock', 'Jam Layanan', k.jam_layanan) + '</div>' +
    (k.wa ? '<a class="btn btn-wa btn-lg btn-block" href="' + esc(waLink(k.wa, 'Halo, saya ingin bertanya tentang PPDB.')) + '" target="_blank" rel="noopener">' + ic('message-circle') + 'Hubungi via WhatsApp</a>' : '') + '</div>' +
    '<div class="map reveal" id="mapBox" data-src="' + esc(url) + '"><div class="map-load">' + ic('map') + '<p class="small muted mt-8">Memuat peta…</p>' +
    (url ? '<a class="btn btn-soft btn-sm mt-8" target="_blank" rel="noopener" href="' + esc(url.replace('&output=embed', '')) + '">Buka di Google Maps</a>' : '') + '</div></div></div></div></section>';
}
function lazyMap(root) {
  const box = $('#mapBox', root); if (!box || !box.dataset.src) return;
  const io = new IntersectionObserver((ents) => {
    if (!ents.some(e => e.isIntersecting)) return;
    io.disconnect();
    const f = document.createElement('iframe');
    f.src = box.dataset.src; f.loading = 'lazy'; f.title = 'Peta lokasi sekolah'; f.referrerPolicy = 'no-referrer-when-downgrade'; f.allowFullscreen = true;
    box.appendChild(f);
  }, { rootMargin: '300px' });
  io.observe(box);
}
function observeSections(root) {
  if (P.observer) P.observer.disconnect();
  const rev = new IntersectionObserver((ents) => ents.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rev.unobserve(e.target); } }), { rootMargin: '0px 0px -40px 0px' });
  $$('.reveal', root).forEach(el => rev.observe(el));
  const ids = {}; Object.keys(SECTION_ROUTES).forEach(k => { ids[SECTION_ROUTES[k]] = k; });
  P.observer = new IntersectionObserver((ents) => {
    ents.forEach(e => { if (e.isIntersecting && P.cur === 'home') setActiveNav(ids[e.target.id] === 'ppdb' ? 'beranda' : ids[e.target.id] || 'beranda'); });
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('section[id]', root).forEach(s => P.observer.observe(s));
}

// ==========================================================================
//  BERITA
// ==========================================================================

function showBeritaAll(el) {
  const box = $('#beritaAll', el);
  if (!P.boot) { box.innerHTML = '<div class="grid g-3">' + new Array(6).fill('<div class="sk" style="height:320px;border-radius:16px"></div>').join('') + '</div>'; return; }
  const list = P.boot.berita || [], kat = Array.from(new Set(list.map(b => b.kategori).filter(Boolean)));
  box.innerHTML = '<a class="link-arrow small" href="#/berita">' + ic('arrow-left') + 'Kembali ke beranda</a>' +
    '<div class="sec-head left mt-16"><span class="eyebrow">Kabar Terkini</span><h1 class="h-sec">Berita &amp; Informasi</h1></div>' +
    '<div class="row wrap" style="margin-bottom:24px"><div class="input-ic grow" style="max-width:420px">' + ic('search') + '<input class="input" id="qBerita" placeholder="Cari berita…" aria-label="Cari berita"></div>' +
    '<div class="row wrap" id="katBerita"><button class="btn btn-sm btn-navy" data-k="">Semua</button>' + kat.map(k => '<button class="btn btn-sm btn-soft" data-k="' + esc(k) + '">' + esc(k) + '</button>').join('') + '</div></div>' +
    '<div class="grid g-3 m1" id="gBerita"></div>';
  let k = '', q = '';
  const draw = () => {
    const f = list.filter(b => (!k || b.kategori === k) && (!q || (b.judul + ' ' + b.ringkasan).toLowerCase().includes(q)));
    $('#gBerita', box).innerHTML = f.length ? f.map(beritaCard).join('').replace(/ reveal/g, '') : '<div class="empty" style="grid-column:1/-1">' + ic('newspaper') + 'Tidak ada berita yang cocok.</div>';
  };
  $('#qBerita', box).addEventListener('input', debounce((e) => { q = e.target.value.trim().toLowerCase(); draw(); }, 250));
  $('#katBerita', box).addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (!b) return; k = b.dataset.k; $$('[data-k]', box).forEach(x => x.className = 'btn btn-sm ' + (x === b ? 'btn-navy' : 'btn-soft')); draw(); });
  draw();
}

function showBeritaDetail(el, slug) {
  const box = $('#beritaDetail', el);
  const ringkas = P.boot && (P.boot.berita || []).find(b => b.slug === slug);
  const render = (b, lengkap) => {
    if (!b) { box.innerHTML = '<div class="article"><div class="sk" style="height:36px;width:70%"></div><div class="sk mt-16" style="height:360px;border-radius:16px"></div><div class="sk mt-16" style="height:16px"></div><div class="sk mt-8" style="height:16px;width:85%"></div></div>'; return; }
    document.title = b.judul + ' — ' + ((P.boot && P.boot.settings.nama_sekolah) || '');
    const url = location.href;
    const lain = ((P.boot && P.boot.berita) || []).filter(x => x.slug !== slug).slice(0, 3);
    box.innerHTML = '<article class="article"><a class="link-arrow small" href="#/berita/semua">' + ic('arrow-left') + 'Semua berita</a>' +
      '<div class="row wrap mt-24"><span class="badge b-soft nodot">' + esc(b.kategori || 'Berita') + '</span><span class="small muted">' + fmtTgl(b.tanggal, true) + (b.menit ? ' · ' + b.menit + ' menit baca' : '') + '</span></div>' +
      '<h1 class="h-sec mt-16">' + esc(b.judul) + '</h1>' + (b.ringkasan ? '<p class="lead mt-16">' + esc(b.ringkasan) + '</p>' : '') +
      (b.gambar_id ? '<div class="media ar-16x9">' + img(b.gambar_id, 1400, b.judul, true) + '</div>' : '') +
      '<div class="prose">' + (lengkap ? (b.isi || '') : '<div class="sk" style="height:16px"></div><div class="sk mt-8" style="height:16px;width:92%"></div><div class="sk mt-8" style="height:16px;width:80%"></div>') + '</div>' +
      '<div class="row wrap mt-24" style="padding-top:20px;border-top:1px solid var(--border)"><span class="small muted">Bagikan:</span><a class="btn btn-sm btn-wa" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(b.judul + ' ' + url) + '">' + ic('message-circle') + 'WhatsApp</a><button class="btn btn-sm btn-soft" data-act="copy" data-text="' + esc(url) + '">' + ic('link') + 'Salin tautan</button></div></article>' +
      (lain.length ? '<div class="article mt-32"><h2 class="h-card" style="margin-bottom:16px">Berita lainnya</h2><div class="grid g-3 m1">' + lain.map(beritaCard).join('').replace(/ reveal/g, '') + '</div></div>' : '');
  };
  render(ringkas, false);
  swr('brt:' + slug, 'public.berita', { slug }, (d) => render(d, true), { fresh: 600000,
    onError: (r) => { box.innerHTML = '<div class="article"><div class="empty">' + ic('newspaper') + esc(r.message) + '<div class="mt-16"><a class="btn btn-soft" href="#/berita/semua">Lihat semua berita</a></div></div></div>'; } });
}
function prefetchBerita() {
  const list = (P.boot && P.boot.berita) || [];
  idle(() => { list.slice(0, 3).forEach((b, i) => setTimeout(() => { if (!cacheGet('brt:' + b.slug)) swr('brt:' + b.slug, 'public.berita', { slug: b.slug }, () => { }, { fresh: 600000 }); }, i * 800)); }, 2000);
}
function idle(fn, ms) { if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: ms || 2000 }); else setTimeout(fn, ms || 1); }

// ==========================================================================
//  PPDB — FORMULIR
// ==========================================================================

function ppdbTop(p, judul, sub) {
  const sisa = p && p.sisa != null ? '<span class="quota">Sisa ' + fmtAngka(p.sisa) + ' kuota</span>' : '';
  return '<div class="row wrap between"><span class="row small" style="gap:8px;color:var(--blue);font-weight:700">' + ic('school') + esc(p ? 'PPDB ' + (p.tahun_ajaran || '') : 'PPDB') + '</span>' +
    (p ? '<span class="period-chip"><span class="pulse"></span>Periode: ' + esc(rentang(p)) + sisa + '</span>' : '') + '</div>' +
    '<div class="stack" style="gap:8px"><h1 class="h-sec">' + esc(judul) + '</h1>' + (sub ? '<p class="muted">' + esc(sub) + '</p>' : '') + '</div>';
}
function helpCard() {
  const k = kontak();
  return '<div class="card help-card"><div class="row"><span class="icon-pocket">' + ic('headset') + '</span><div><h3 class="h-card" style="font-size:16px">Butuh bantuan pengisian?</h3><p class="small muted">Tim Helpdesk PPDB siap membantu via WhatsApp' + (k.wa ? ': <b>' + esc(hp08(k.wa)) + '</b>' : '') + (k.jam_layanan ? ' · ' + esc(lines(k.jam_layanan)[0]) : '') + '</p></div></div>' +
    (k.wa ? '<a class="btn btn-navy" target="_blank" rel="noopener" href="' + esc(waLink(k.wa, 'Halo, saya butuh bantuan pengisian formulir PPDB.')) + '">' + ic('message-circle') + 'Hubungi Helpdesk</a>' : '') + '</div>';
}

function showDaftar(el, param, dariData) {
  const box = $('#ppdbForm', el);
  // Status periode & versi formulir harus terkini: tampil dari cache dulu, lalu cek ulang di latar (maks. 1× per 15 detik).
  if (!dariData && Date.now() - (P.cekPpdb || 0) > 15000) { P.cekPpdb = Date.now(); setTimeout(() => loadBoot(true), 0); }
  if (!P.boot) { box.innerHTML = '<div class="sk" style="height:40px;width:60%"></div><div class="sk" style="height:90px;border-radius:16px"></div><div class="sk" style="height:480px;border-radius:16px"></div>'; return; }
  const pp = P.boot.ppdb || {}, p = pp.periode, form = pp.form || { fields: [] };
  if (!p || p.status !== 'BUKA' || !form.fields.length) {
    if (P.form) P.form = null;
    box.innerHTML = ppdbTop(p, 'Formulir Pendaftaran Peserta Didik Baru') + '<div class="card closed-card"><span class="icon-pocket">' + ic('lock') + '</span><h2 class="h-card">' +
      (!p ? 'Belum ada periode pendaftaran' : ({ BELUM: 'Pendaftaran belum dibuka', PENUH: 'Kuota pendaftaran sudah penuh', BERAKHIR: 'Periode pendaftaran telah berakhir' }[p.status] || 'Pendaftaran Ditutup')) + '</h2>' +
      '<p class="muted" style="max-width:520px">' + (p && p.status === 'BELUM' ? 'Pendaftaran dibuka mulai ' + esc(fmtTgl(p.tanggal_buka, true)) + '. Silakan kembali pada tanggal tersebut.' : 'Formulir tidak dapat dikirim saat ini. Bila sudah mendaftar, pantau hasil seleksi melalui Cek Status.') + '</p>' +
      '<div class="row wrap" style="justify-content:center"><a class="btn btn-gold" href="#/status">' + ic('search') + 'Cek Status</a><a class="btn btn-soft" href="#/alur">Alur PPDB</a></div></div>' + helpCard();
    return;
  }
  // Pertahankan isian bila formulir sama (perpindahan menu tidak menghapus data)
  const kunci = p.id + ':' + form.versi;
  if (!P.form || P.form.kunci !== kunci) {
    // Formulir diperbarui panitia saat sedang mengisi → bawa jawaban yang id pertanyaannya masih ada.
    const lama = P.form && P.form.periode && P.form.periode.id === p.id ? P.form : null;
    const draft = Store.get('draft:' + kunci, null) || (lama ? { step: 0, jawaban: lama.jawaban, berkas: lama.berkas, reqId: lama.reqId } : {});
    P.form = { kunci, periode: p, fields: form.fields, steps: FormKit.steps(form.fields), step: draft.step || 0, jawaban: draft.jawaban || {}, berkas: draft.berkas || {}, reqId: draft.reqId || uuid(), uploading: {} };
    Object.keys(P.form.berkas).forEach(k => { if (Number(P.form.berkas[k].exp) < Date.now() + 3600e3) delete P.form.berkas[k]; });
  } else if (dariData && box.dataset.rendered) return;
  box.dataset.rendered = '1';
  P.form.periode = p;
  renderFormStep(box);
}

function simpanDraft() {
  const F = P.form; if (!F) return;
  Store.set('draft:' + F.kunci, { step: F.step, jawaban: F.jawaban, berkas: F.berkas, reqId: F.reqId, t: Date.now() });
}
const simpanDraftDb = debounce(simpanDraft, 400);

function renderFormStep(box) {
  const F = P.form, total = F.steps.length + 1, isReview = F.step >= F.steps.length;
  const stepsHtml = F.steps.map((s, i) => ({ nama: s.nama, i })).concat([{ nama: 'Konfirmasi', i: F.steps.length }]).map(s =>
    '<button type="button" class="step ' + (s.i === F.step ? 'on' : s.i < F.step ? 'done' : '') + '" data-step="' + s.i + '" ' + (s.i > F.step ? 'disabled' : '') + ' aria-current="' + (s.i === F.step ? 'step' : 'false') + '">' +
    '<span class="num">' + (s.i < F.step ? ic('check') : s.i + 1) + '</span><span class="lbl">' + esc(s.nama) + '</span><span class="sub">' + (s.i === F.step ? 'Langkah ' + (s.i + 1) : s.i < F.step ? 'Selesai' : 'Menunggu') + '</span></button>').join('');
  const pct = total > 1 ? Math.round(F.step / (total - 1) * 100) : 0;
  let body;
  if (isReview) body = reviewHtml();
  else {
    const s = F.steps[F.step];
    body = '<div class="stack" style="gap:20px"><div class="fsec-head"><span class="icon-pocket">' + ic(F.step === 0 ? 'id-card' : /orang tua|wali/i.test(s.nama) ? 'users' : /berkas|dokumen/i.test(s.nama) ? 'cloud-upload' : 'file-text') + '</span><div><h2 class="h-card">' + esc(s.nama) + '</h2><p class="small muted">Kolom bertanda <span style="color:var(--danger)">*</span> wajib diisi.</p></div></div>' +
      '<div class="fgrid">' + s.fields.map(f => FormKit.field(f, F.jawaban[f.id], { fileSlot: fileSlot })).join('') + '</div></div>';
  }
  box.innerHTML = ppdbTop(F.periode, 'Formulir Pendaftaran Peserta Didik Baru', 'Lengkapi data calon siswa dengan teliti sesuai dokumen resmi (Kartu Keluarga & Akta Kelahiran). Isian tersimpan otomatis di perangkat ini.') +
    '<div class="card"><div class="stepper"><div class="track"><i style="width:' + pct + '%"></i></div>' + stepsHtml + '</div></div>' +
    '<form class="card form-card" id="ppdbFormEl" novalidate>' + body +
    '<div class="form-actions">' + (F.step > 0 ? '<button type="button" class="btn btn-soft" data-nav-step="prev">' + ic('arrow-left') + 'Sebelumnya</button>' : '<a class="btn btn-soft" href="#/beranda">' + ic('arrow-left') + 'Kembali ke Beranda</a>') +
    (isReview ? '<button type="submit" class="btn btn-gold btn-lg" id="btnKirim">' + ic('send') + 'Kirim Pendaftaran</button>' : '<button type="submit" class="btn btn-gold btn-lg">Simpan &amp; Lanjutkan' + ic('arrow-right') + '</button>') + '</div></form>' + helpCard();
  const form = $('#ppdbFormEl', box);
  form.addEventListener('submit', (e) => { e.preventDefault(); isReview ? kirimPendaftaran() : lanjutStep(box); });
  form.addEventListener('input', (e) => onFieldInput(e, form));
  form.addEventListener('change', (e) => onFieldInput(e, form));
  form.addEventListener('focusout', (e) => { const w = e.target.closest('.field[data-fid]'); if (w) cekSatu(form, w.dataset.fid, true); });
  $$('[data-nav-step="prev"]', box).forEach(b => b.onclick = () => { F.step--; simpanDraft(); renderFormStep(box); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  $$('.step[data-step]', box).forEach(b => b.onclick = () => { const i = Number(b.dataset.step); if (i < F.step) { F.step = i; simpanDraft(); renderFormStep(box); } });
  $$('.drop input[type=file]', box).forEach(inp => {
    inp.addEventListener('change', () => { if (inp.files[0]) unggahBerkas(inp.dataset.fid, inp.files[0], box); inp.value = ''; });
    const d = inp.closest('.drop');
    ['dragenter', 'dragover'].forEach(ev => d.addEventListener(ev, (e) => { e.preventDefault(); d.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => d.addEventListener(ev, () => d.classList.remove('over')));
    d.addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) unggahBerkas(inp.dataset.fid, f, box); });
  });
  $$('[data-hapus-berkas]', box).forEach(b => b.onclick = () => { delete F.berkas[b.dataset.hapusBerkas]; simpanDraft(); refreshFileSlot(box, b.dataset.hapusBerkas); });
  $$('[data-edit-step]', box).forEach(b => b.onclick = () => { F.step = Number(b.dataset.editStep); renderFormStep(box); window.scrollTo({ top: 0, behavior: 'smooth' }); });
}

function onFieldInput(e, form) {
  const w = e.target.closest('.field[data-fid]'); if (!w) return;
  const f = P.form.fields.find(x => x.id === w.dataset.fid); if (!f || f.tipe === 'file') return;
  P.form.jawaban[f.id] = FormKit.read(form, f);
  if (w.classList.contains('invalid') || e.type === 'change') cekSatu(form, f.id, true);
  simpanDraftDb();
}
function cekSatu(form, fid, tampil) {
  const f = P.form.fields.find(x => x.id === fid); if (!f || f.tipe === 'info') return '';
  const v = f.tipe === 'file' ? (P.form.berkas[f.id] ? 'ada' : '') : FormKit.read(form, f);
  if (f.tipe !== 'file') P.form.jawaban[f.id] = v;
  const msg = P.form.uploading[f.id] ? 'Tunggu unggahan selesai.' : FormKit.validate(f, v);
  if (tampil) { FormKit.showErr(form, f.id, msg); FormKit.markValid(form, f.id, !msg && v && v.length !== 0 && !['radio', 'checkbox', 'file', 'dropdown'].includes(f.tipe)); }
  return msg;
}
function lanjutStep(box) {
  const F = P.form, form = $('#ppdbFormEl', box), s = F.steps[F.step];
  const salah = s.fields.filter(f => cekSatu(form, f.id, true));
  if (salah.length) {
    const w = form.querySelector('.field[data-fid="' + CSS.escape(salah[0].id) + '"]');
    w && w.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const c = w && w.querySelector('input,select,textarea'); c && setTimeout(() => c.focus({ preventScroll: true }), 350);
    toast(salah.length + ' isian perlu diperbaiki sebelum lanjut.', 'warn');
    return;
  }
  F.step++; simpanDraft(); renderFormStep(box);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function fileSlot(f) {
  const b = P.form.berkas[f.id], up = P.form.uploading[f.id];
  const izin = String(f.fileTipe || 'pdf,jpg,png').split(',').map(x => x.trim()).filter(Boolean);
  const accept = izin.map(x => '.' + x).join(',');
  let item = '';
  if (up) item = '<div class="file-item"><span class="thumb">' + ic('loader') + '</span><div class="grow"><b class="small">' + esc(up.name) + '</b><div class="prog indet"><i></i></div><span class="xs muted">Mengunggah ' + fmtUkuran(up.size) + '…</span></div></div>';
  else if (b) item = '<div class="file-item"><span class="thumb">' + (b.preview ? '<img src="' + esc(b.preview) + '" alt="">' : ic(/pdf/.test(b.mime) ? 'file-text' : 'image')) + '</span><div class="grow" style="min-width:0"><b class="small" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(b.name) + '</b><span class="xs" style="color:var(--success);font-weight:700">' + ic('check-check') + ' Terunggah · ' + fmtUkuran(b.size) + '</span></div><button type="button" class="btn btn-icon sm btn-ghost" data-hapus-berkas="' + esc(f.id) + '" aria-label="Hapus berkas">' + ic('trash-2') + '</button></div>';
  return '<div class="stack" data-slot="' + esc(f.id) + '" style="gap:10px">' + (b || up ? '' : '<label class="drop"><input type="file" accept="' + esc(accept) + '" data-fid="' + esc(f.id) + '" aria-label="' + esc(f.label) + '"><span class="icon-pocket">' + ic('upload') + '</span><b style="color:var(--heading)">Tarik &amp; lepas atau klik untuk memilih</b><span class="xs muted">Format ' + esc(izin.join(', ').toUpperCase()) + ' · maks ' + (f.fileMaksMb || 2) + ' MB</span></label>') + item + '</div>';
}
function refreshFileSlot(box, fid) {
  const f = P.form.fields.find(x => x.id === fid), slot = $('[data-slot="' + CSS.escape(fid) + '"]', box);
  if (!slot || !f) return;
  slot.outerHTML = fileSlot(f);
  renderFormStepBindFile(box, fid);
}
function renderFormStepBindFile(box, fid) {
  const slot = $('[data-slot="' + CSS.escape(fid) + '"]', box); if (!slot) return;
  const inp = $('input[type=file]', slot);
  if (inp) {
    inp.addEventListener('change', () => { if (inp.files[0]) unggahBerkas(fid, inp.files[0], box); inp.value = ''; });
    const d = inp.closest('.drop');
    ['dragenter', 'dragover'].forEach(ev => d.addEventListener(ev, (e) => { e.preventDefault(); d.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => d.addEventListener(ev, () => d.classList.remove('over')));
    d.addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) unggahBerkas(fid, f, box); });
  }
  const del = $('[data-hapus-berkas]', slot);
  if (del) del.onclick = () => { delete P.form.berkas[fid]; simpanDraft(); refreshFileSlot(box, fid); };
}
async function unggahBerkas(fid, file, box) {
  const F = P.form, f = F.fields.find(x => x.id === fid), form = $('#ppdbFormEl', box);
  const ext = (file.name.split('.').pop() || '').toLowerCase(), izin = String(f.fileTipe || '').split(',').map(x => x.trim());
  if (!izin.includes(ext)) { FormKit.showErr(form, fid, 'Format harus ' + izin.join(', ').toUpperCase() + '.'); return; }
  const maks = (f.fileMaksMb || 2) * 1048576;
  let isi;
  try {
    if (/^image\//.test(file.type) && (izin.includes('jpg') || izin.includes('jpeg'))) isi = await compressImage(file, 1600, 0.82);
    else isi = { data: await fileToB64(file), mime: file.type, name: file.name, size: file.size };
  } catch (e) { FormKit.showErr(form, fid, 'Berkas tidak dapat dibaca.'); return; }
  if (isi.size > maks) { FormKit.showErr(form, fid, 'Ukuran berkas ' + fmtUkuran(isi.size) + ' melebihi batas ' + (f.fileMaksMb || 2) + ' MB.'); return; }
  const mime = isi.mime === 'image/jpg' ? 'image/jpeg' : isi.mime || (ext === 'pdf' ? 'application/pdf' : '');
  F.uploading[fid] = { name: isi.name, size: isi.size };
  FormKit.showErr(form, fid, '');
  refreshFileSlot(box, fid);
  const res = await api('ppdb.upload', { fieldId: fid, name: isi.name, mime, data: isi.data });
  delete F.uploading[fid];
  if (res.success) {
    F.berkas[fid] = Object.assign({}, res.data, { preview: /^image\//.test(mime) && isi.size < 400000 ? 'data:' + mime + ';base64,' + isi.data : '' });
    simpanDraft();
  } else toast(res.message || 'Unggahan gagal.', 'err', 'Gagal mengunggah');
  if (P.form === F && $('#ppdbFormEl')) { refreshFileSlot(box, fid); if (!res.success) FormKit.showErr($('#ppdbFormEl'), fid, res.message); }
}

function reviewHtml() {
  const F = P.form;
  return '<div class="stack" style="gap:20px"><div class="fsec-head"><span class="icon-pocket">' + ic('clipboard-check') + '</span><div><h2 class="h-card">Periksa Kembali Data Anda</h2><p class="small muted">Pastikan semua data benar sebelum dikirim. Klik "Ubah" untuk memperbaiki.</p></div></div><div class="review">' +
    F.steps.map((s, i) => '<div class="review-sec"><h3>' + esc(s.nama) + '<button type="button" class="btn btn-sm btn-ghost" data-edit-step="' + i + '">' + ic('pencil') + 'Ubah</button></h3><dl>' +
      s.fields.filter(f => f.tipe !== 'info').map(f => '<dt>' + esc(f.label) + '</dt><dd>' + (f.tipe === 'file' ? (F.berkas[f.id] ? ic('paperclip') + ' ' + esc(F.berkas[f.id].name) : '<span class="muted">Tidak dilampirkan</span>') : esc(FormKit.display(f, F.jawaban[f.id]))) + '</dd>').join('') + '</dl></div>').join('') +
    '</div><div class="info-box">' + ic('shield-check') + '<div>Data Anda hanya dapat diakses panitia PPDB. Setelah dikirim, token pendaftaran akan tampil dan dikirim ke email/WhatsApp yang Anda isi.</div></div></div>';
}

async function kirimPendaftaran() {
  const F = P.form, btn = $('#btnKirim');
  // validasi ulang seluruh langkah (data dari draft)
  for (let i = 0; i < F.steps.length; i++) {
    const salah = F.steps[i].fields.find(f => FormKit.validate(f, f.tipe === 'file' ? (F.berkas[f.id] ? 'ada' : '') : F.jawaban[f.id]));
    if (salah) { F.step = i; renderFormStep($('#ppdbForm')); setTimeout(() => lanjutStep($('#ppdbForm')), 50); return; }
  }
  btnLoading(btn, true, 'Mengirim…');
  const berkas = {}; Object.keys(F.berkas).forEach(k => { const b = F.berkas[k]; berkas[k] = { fileId: b.fileId, sig: b.sig, exp: b.exp, name: b.name, size: b.size, mime: b.mime }; });
  const res = await api('ppdb.submit', { jawaban: F.jawaban, berkas }, { reqId: F.reqId });
  btnLoading(btn, false);
  if (res.success) {
    Store.set('last:' + res.data.token, res.data);
    Store.del('draft:' + F.kunci);
    P.form = null;
    const c = cacheGet('pub:boot'); if (c && c.ppdb && c.ppdb.periode) { c.ppdb.periode.terisi++; if (c.ppdb.periode.sisa != null) c.ppdb.periode.sisa--; cacheSet('pub:boot', c); }
    location.hash = '#/sukses/' + encodeURIComponent(res.data.token);
    return;
  }
  if (res.code === 'VALIDASI' && res.data && res.data.errors) {
    const errs = res.data.errors, first = Object.keys(errs)[0];
    const si = F.steps.findIndex(s => s.fields.some(f => f.id === first));
    if (si === -1) { toast('Formulir baru saja diperbarui panitia. Mohon periksa kembali isian Anda.', 'warn'); P.cekPpdb = Date.now(); loadBoot(true); return; }
    Object.keys(errs).forEach(k => { if (F.berkas[k] && /kedaluwarsa/i.test(errs[k])) delete F.berkas[k]; });
    F.step = Math.max(0, si); simpanDraft(); renderFormStep($('#ppdbForm'));
    const form = $('#ppdbFormEl'); Object.keys(errs).forEach(k => FormKit.showErr(form, k, errs[k]));
    toast(res.message, 'warn');
  } else {
    if (res.code === 'DUPLIKAT') F.reqId = uuid();
    if (res.code === 'TUTUP') loadBoot(true);
    toast(res.message || 'Pengiriman gagal. Coba lagi.', 'err', 'Belum terkirim');
  }
}

// ==========================================================================
//  PPDB — SUKSES
// ==========================================================================

function showSukses(el, token) {
  const box = $('#ppdbSukses', el), d = Store.get('last:' + token, null) || { token };
  const s = (P.boot && P.boot.settings) || {}, alur = (d.alur && d.alur.length ? d.alur : ((P.boot && P.boot.ppdb && P.boot.ppdb.periode && P.boot.ppdb.periode.alur) || []));
  const lanjut = alur.slice(1, 4);
  box.innerHTML = '<div class="card success-card printable"><span class="badge st-Diterima">' + ic('badge-check') + 'Registrasi resmi diterima sistem</span><div class="success-ring"><span>' + ic('check') + '</span></div>' +
    '<div class="stack" style="gap:8px"><h1 class="h-sec">Pendaftaran Berhasil Dikirim!</h1><p class="muted">Terima kasih telah mendaftarkan ' + (d.nama ? '<b style="color:var(--heading)">' + esc(d.nama) + '</b>' : 'calon peserta didik') + ' di <b style="color:var(--heading)">' + esc(s.nama_sekolah || 'sekolah kami') + '</b>' + (d.tanggal ? ' pada ' + esc(fmtWaktu(d.tanggal)) : '') + '.</p></div>' +
    '<div class="token-box"><span class="xs muted" style="font-weight:800;letter-spacing:.12em">' + ic('key-round') + ' KODE TOKEN PENDAFTARAN ANDA</span><div class="row wrap" style="justify-content:center"><span class="token">' + esc(token) + '</span><button class="btn btn-navy no-print" data-act="copy" data-text="' + esc(token) + '">' + ic('copy') + 'Salin Token</button></div>' +
    '<p class="small muted">' + ic('info') + ' Simpan token ini. Token digunakan untuk memeriksa status seleksi dan verifikasi berkas.</p></div>' +
    (d.email || d.wa ? '<div class="info-box" style="width:100%;text-align:left">' + ic('mail') + '<div><b>Notifikasi dikirim otomatis</b><br>Bukti pendaftaran dikirim ke ' + (d.email ? 'email <b>' + esc(d.email) + '</b>' : '') + (d.email && d.wa ? ' dan ' : '') + (d.wa ? 'WhatsApp <b>' + esc(d.wa) + '</b>' : '') + ' dalam beberapa menit.</div></div>' : '') +
    (lanjut.length ? '<div style="width:100%;text-align:left"><div class="row between" style="margin-bottom:12px"><h2 class="h-card">Tahapan Selanjutnya</h2><span class="xs muted" style="font-weight:700">LANGKAH 1 DARI ' + alur.length + ' SELESAI</span></div><div class="next-steps">' +
      lanjut.map((a, i) => '<div class="card ' + (i === 0 ? 'cur' : '') + '"><div class="row between"><span class="num-dot">' + (i + 1) + '</span><span class="badge nodot ' + (i === 0 ? 'st-Diverifikasi' : 'st-Baru') + '">' + (i === 0 ? 'Proses' : 'Menunggu') + '</span></div><h3 class="h-card mt-16" style="font-size:16px">' + esc(a.judul) + '</h3><p class="small muted mt-8">' + esc(a.deskripsi) + '</p>' + (a.tanggal ? '<p class="xs mt-16" style="color:var(--blue);font-weight:700">' + ic('calendar') + ' ' + esc(a.tanggal) + '</p>' : '') + '</div>').join('') + '</div></div>' : '') +
    '<div class="row wrap no-print" style="justify-content:center;gap:12px"><a class="btn btn-gold btn-lg" href="#/status/' + encodeURIComponent(token) + '">' + ic('search') + 'Cek Status Pendaftaran</a><button class="btn btn-soft btn-lg" data-act="print">' + ic('printer') + 'Cetak Bukti Pendaftaran</button></div>' +
    '<a class="link-arrow no-print" href="#/beranda">' + ic('arrow-left') + 'Kembali ke Beranda Sekolah</a></div>';
}

// ==========================================================================
//  PPDB — CEK STATUS
// ==========================================================================

function showStatus(el, param) {
  const box = $('#ppdbStatus', el);
  if (!box.dataset.ready) {
    box.dataset.ready = '1';
    box.innerHTML = '<div class="stack center" style="align-items:center;gap:10px"><span class="badge b-soft nodot">' + ic('shield-check') + 'Portal layanan mandiri PPDB</span><h1 class="h-sec">Cek Status Pendaftaran</h1>' +
      '<p class="muted" style="max-width:600px">Pantau verifikasi berkas, hasil seleksi, dan jadwal tahapan dengan memasukkan token pendaftaran atau email terdaftar.</p>' +
      '<p class="xs muted">' + ic('lock') + ' Privasi terlindungi: data sensitif disamarkan.</p></div>' +
      '<form class="card pad stack" id="stForm" style="gap:16px" novalidate><div class="tabs-pill" role="tablist"><button type="button" class="on" data-mode="token" role="tab">' + ic('key-round') + 'Token</button><button type="button" data-mode="email" role="tab">' + ic('mail') + 'Email</button></div>' +
      '<div class="field"><label class="label" for="stInput" id="stLbl">Nomor Token Pendaftaran</label><div class="input-ic">' + ic('key-round') + '<input class="input" id="stInput" autocomplete="off" autocapitalize="characters" placeholder="PPDB-2026-123456"></div><p class="help" id="stHelp">Format: PPDB-TAHUN-6DIGIT. Lihat email/WhatsApp konfirmasi Anda.</p><p class="err" id="stErr" hidden></p></div>' +
      '<button class="btn btn-gold btn-lg btn-block" id="stBtn">' + ic('search') + 'Cek Status Sekarang</button><p class="xs muted center">Maksimal 5 pencarian per 10 menit untuk mencegah penebakan token.</p></form><div id="stHasil" class="stack" style="gap:20px"></div>' + helpCard();
    let mode = 'token';
    $$('[data-mode]', box).forEach(b => b.onclick = () => {
      mode = b.dataset.mode; $$('[data-mode]', box).forEach(x => x.classList.toggle('on', x === b));
      $('#stLbl', box).textContent = mode === 'token' ? 'Nomor Token Pendaftaran' : 'Email Orang Tua / Pendaftar';
      const inp = $('#stInput', box); inp.placeholder = mode === 'token' ? 'PPDB-2026-123456' : 'nama@email.com'; inp.type = mode === 'token' ? 'text' : 'email'; inp.value = ''; inp.focus();
      $('#stHelp', box).textContent = mode === 'token' ? 'Format: PPDB-TAHUN-6DIGIT. Lihat email/WhatsApp konfirmasi Anda.' : 'Menampilkan semua pendaftaran yang memakai email ini.';
    });
    $('#stForm', box).addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = $('#stInput', box).value.trim(), err = $('#stErr', box);
      err.hidden = true;
      if (!v) { err.hidden = false; err.innerHTML = ic('circle-alert') + 'Isi ' + (mode === 'token' ? 'token' : 'email') + ' terlebih dahulu.'; return; }
      cariStatus(box, mode === 'token' ? { token: v } : { email: v });
    });
  }
  if (param) { $('#stInput', box).value = param; if (box.dataset.last !== param) { box.dataset.last = param; cariStatus(box, { token: param }); } }
}
async function cariStatus(box, q) {
  const btn = $('#stBtn', box), hasil = $('#stHasil', box);
  btnLoading(btn, true, 'Mencari…');
  hasil.innerHTML = '<div class="sk" style="height:320px;border-radius:16px"></div>';
  const res = await api('ppdb.status', q);
  btnLoading(btn, false);
  if (!res.success) { hasil.innerHTML = '<div class="card closed-card"><span class="icon-pocket">' + ic(res.code === 'LIMIT' ? 'timer' : 'search-x') + '</span><h2 class="h-card">' + (res.code === 'LIMIT' ? 'Batas pencarian tercapai' : 'Data tidak ditemukan') + '</h2><p class="muted">' + esc(res.message) + '</p></div>'; return; }
  hasil.innerHTML = res.data.map(statusCard).join('');
  hasil.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function statusCard(d) {
  const alur = d.alur && d.alur.length ? d.alur : [{ judul: 'Formulir & Token' }, { judul: 'Verifikasi Berkas' }, { judul: 'Seleksi' }, { judul: 'Pengumuman Hasil' }];
  const n = alur.length, idx = { Baru: 1, Diverifikasi: Math.min(2, n - 1), Diterima: n, Cadangan: n, Ditolak: n }[d.status] || 1;
  const hasilAkhir = { Diterima: 'Selamat! Calon siswa dinyatakan DITERIMA.', Cadangan: 'Calon siswa masuk DAFTAR CADANGAN.', Ditolak: 'Calon siswa belum dapat diterima pada periode ini.' }[d.status];
  return '<div class="card status-card printable"><div class="status-top"><div><span class="tok">' + esc(d.token) + '</span><p class="xs" style="color:var(--on-dark-2);margin-top:4px">Terdaftar ' + esc(fmtWaktu(d.tanggal_daftar)) + (d.jalur ? ' · Jalur ' + esc(d.jalur) : '') + '</p></div>' +
    '<div class="row" style="gap:8px"><span class="xs" style="color:var(--on-dark-2);font-weight:700">STATUS</span>' + statusBadge(d.status) + '</div></div>' +
    '<div class="status-body"><div class="kv"><div><span>Jenjang</span><b>' + esc(d.jenjang || '—') + '</b></div><div><span>Jalur</span><b>' + esc(d.jalur || '—') + '</b></div><div><span>Periode</span><b>' + esc(d.periode || '—') + '</b></div></div>' +
    '<div><h3 class="h-card" style="font-size:16px;margin-bottom:12px">' + ic('user-round') + ' Data Ringkas Calon Siswa</h3><div class="kv" style="background:transparent;padding:0"><div><span>Nama</span><b>' + esc(d.nama) + '</b></div>' + (d.nisn ? '<div><span>NISN</span><b class="tabular">' + esc(d.nisn) + '</b></div>' : '') + '<div><span>WhatsApp</span><b class="tabular">' + esc(d.wa || '—') + '</b></div><div><span>Berkas</span><b>' + d.berkas + ' terlampir</b></div></div><p class="xs muted mt-8">Data disamarkan demi privasi.</p></div>' +
    (hasilAkhir ? '<div class="info-box" style="background:var(--st-' + ({ Diterima: 'ok', Cadangan: 'cad', Ditolak: 'tol' }[d.status]) + '-bg);color:var(--st-' + ({ Diterima: 'ok', Cadangan: 'cad', Ditolak: 'tol' }[d.status]) + '-fg)">' + ic(d.status === 'Diterima' ? 'party-popper' : 'info') + '<b>' + hasilAkhir + '</b></div>' : '') +
    (d.catatan ? '<div class="note-panitia"><h4>' + ic('megaphone') + 'Catatan Resmi Panitia</h4><p class="small" style="white-space:pre-line">' + esc(d.catatan) + '</p><p class="xs muted mt-8">Diperbarui ' + esc(fmtWaktu(d.diperbarui_pada)) + '</p></div>' : '') +
    '<div><h3 class="h-card" style="font-size:16px;margin-bottom:14px">' + ic('route') + ' Riwayat &amp; Progres Tahapan</h3><div class="timeline">' + alur.map((a, i) => {
      const done = i < idx, cur = i === idx && idx < n;
      return '<div class="tl-item ' + (done ? 'done' : cur ? 'cur' : '') + '"><span class="tl-dot">' + (done ? ic('check') : cur ? ic('clock') : '<span class="xs">' + (i + 1) + '</span>') + '</span><div class="tl-box grow"><div class="row between wrap"><b style="color:var(--heading)">Tahap ' + (i + 1) + ': ' + esc(a.judul) + '</b><span class="badge nodot ' + (done ? 'st-Diterima' : cur ? 'st-Cadangan' : 'st-Baru') + '">' + (done ? 'Selesai' : cur ? 'Berlangsung' : 'Belum dimulai') + '</span></div>' + (a.deskripsi ? '<p class="small muted mt-8">' + esc(a.deskripsi) + '</p>' : '') + (a.tanggal ? '<p class="xs mt-8" style="color:var(--blue);font-weight:700">' + ic('calendar') + ' ' + esc(a.tanggal) + '</p>' : '') + '</div></div>';
    }).join('') + '</div></div>' +
    '<div class="row wrap no-print"><button class="btn btn-navy" data-act="print">' + ic('printer') + 'Cetak / Simpan PDF</button><a class="btn btn-soft" href="' + esc(waLink(kontak().wa, 'Halo panitia PPDB, saya ingin menanyakan pendaftaran dengan token ' + d.token + '.')) + '" target="_blank" rel="noopener">' + ic('message-circle') + 'Hubungi Panitia</a></div></div></div>';
}

// ==========================================================================
//  PPDB — ALUR & PERSYARATAN
// ==========================================================================

function showAlur(el) {
  const box = $('#ppdbAlur', el);
  if (!P.boot) { box.innerHTML = '<div class="sk" style="height:420px;border-radius:16px"></div>'; return; }
  const p = (P.boot.ppdb || {}).periode, fields = ((P.boot.ppdb || {}).form || {}).fields || [];
  const berkas = fields.filter(f => f.tipe === 'file');
  box.innerHTML = ppdbTop(p, 'Alur & Persyaratan PPDB', p ? p.nama_periode + ' — ' + statusTeks(p.status) + '.' : 'Belum ada periode aktif.') +
    (p && p.alur && p.alur.length ? '<div class="card pad"><h2 class="h-card" style="margin-bottom:18px">Tahapan Pendaftaran</h2><div class="timeline">' + p.alur.map((a, i) => '<div class="tl-item"><span class="tl-dot" style="background:var(--btn-bg);color:#fff"><span class="xs">' + (i + 1) + '</span></span><div class="grow"><b style="color:var(--heading)">' + esc(a.judul) + '</b><p class="small muted mt-8">' + esc(a.deskripsi) + '</p>' + (a.tanggal ? '<p class="xs mt-8" style="color:var(--blue);font-weight:700">' + ic('calendar') + ' ' + esc(a.tanggal) + '</p>' : '') + '</div></div>').join('') + '</div></div>' : '') +
    (berkas.length ? '<div class="card pad"><h2 class="h-card" style="margin-bottom:14px">Berkas yang Perlu Disiapkan</h2><ul class="stack" style="list-style:none;padding:0;margin:0;gap:10px">' + berkas.map(f => '<li class="row top">' + ic(f.wajib ? 'circle-check' : 'circle-dashed') + '<div><b>' + esc(f.label) + '</b> <span class="badge nodot ' + (f.wajib ? 'st-Diverifikasi' : 'st-Baru') + '">' + (f.wajib ? 'Wajib' : 'Opsional') + '</span><p class="xs muted">' + esc((f.fileTipe || '').toUpperCase()) + ' · maks ' + (f.fileMaksMb || 2) + ' MB' + (f.bantuan ? ' · ' + esc(f.bantuan) : '') + '</p></div></li>').join('') + '</ul></div>' : '') +
    '<div class="row wrap" style="justify-content:center">' + (p && p.status === 'BUKA' ? '<a class="btn btn-gold btn-lg" href="#/daftar">' + ic('user-plus') + 'Mulai Pendaftaran</a>' : '') + '<a class="btn btn-soft btn-lg" href="#/biaya">' + ic('wallet') + 'Lihat Biaya Pendidikan</a></div>' + helpCard();
}
