/* ==========================================================================
   core.js — utilitas bersama (publik & admin)
   API fetch tahan jaringan · cache perangkat (SWR) · tema · ikon · format · dialog
   Pola gas-instant-ux-pro: timeout + retry baca, reqId idempoten untuk tulis,
   render dari cache dulu lalu segarkan di latar, render ulang hanya bila data berubah.
   ========================================================================== */
'use strict';

const CFG = window.APP_CONFIG || {};
const GAS_URL = String(CFG.GAS_URL || '').trim();
const GAS_SIAP = !/GANTI|XXXX/i.test(GAS_URL) && /^https:\/\/script\.google(usercontent)?\.com\/.+\/exec/.test(GAS_URL) || (!/GANTI|XXXX/i.test(GAS_URL) && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(GAS_URL));
const LS_PREFIX = 'ppdb:v1:';

// ---------- Penyimpanan perangkat (aman bila localStorage diblokir) ----------
const Store = {
  get(k, d) { try { const v = localStorage.getItem(LS_PREFIX + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) {
    const s = JSON.stringify(v);
    try { localStorage.setItem(LS_PREFIX + k, s); }
    catch (e) {
      try { Object.keys(localStorage).filter(x => x.indexOf(LS_PREFIX + 'c:') === 0).forEach(x => localStorage.removeItem(x)); localStorage.setItem(LS_PREFIX + k, s); } catch (e2) { /* tetap jalan tanpa cache */ }
    }
  },
  del(k) { try { localStorage.removeItem(LS_PREFIX + k); } catch (e) { } }
};
const Mem = {};                                         // cadangan bila localStorage tidak tersedia
function hashStr(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h + ':' + s.length; }
function clientId() {
  let c = Store.get('cid', '') || Mem.cid;
  if (!c) { c = 'c' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); Store.set('cid', c); Mem.cid = c; }
  return c;
}

// ---------- Pengukur performa: Perf.table() di console ----------
const Perf = {
  rows: [],
  add(action, total, server) { this.rows.push({ action, total, server: server ?? null, net: server != null ? total - server : null, at: new Date().toLocaleTimeString() }); if (this.rows.length > 200) this.rows.shift(); },
  table() { console.table(this.rows.slice(-30)); }
};
window.Perf = Perf;

// ---------- API ----------
const Sesi = { token: '', email: '', onExpired: null };
const READ_ACTIONS = /^(public\.|auth\.config|admin\.boot|batch|konten\.list|pengaturan\.get|keamanan\.info|pengguna\.list|dummy\.info|audit\.list|periode\.list|form\.get|ppdb\.status|pendaftar\.(list|detail|file|export)|notif\.(config|queue)|wa\.(device|audience|blastList)|crm\.(list|stats|detail|duplikat|export)|backup\.(list|json)|migrasi\.scan)/;
function uuid() { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2); }

async function apiOnce(action, data, timeout, reqId) {
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), timeout), t0 = performance.now();
  try {
    const res = await fetch(GAS_URL, {
      method: 'POST', redirect: 'follow', cache: 'no-store', signal: ctrl.signal,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },              // hindari CORS preflight
      body: JSON.stringify({ action, token: Sesi.token || '', reqId, client: clientId(), data: data || {} })
    });
    const text = await res.text();
    try { const j = JSON.parse(text); Perf.add(action, Math.round(performance.now() - t0), j.ms); return j; }
    catch (e) { return { success: false, network: true, retryable: res.status >= 500 || res.status === 429 || res.status === 0, message: 'Server membalas tidak semestinya (HTTP ' + res.status + '). Periksa deployment Apps Script.' }; }
  } catch (err) {
    return { success: false, network: true, retryable: true, message: err.name === 'AbortError' ? 'Server terlalu lama merespons. Periksa koneksi Anda.' : 'Koneksi terputus. Periksa internet Anda.' };
  } finally { clearTimeout(timer); }
}
function waitOnline(ms) {
  return new Promise(r => { if (navigator.onLine !== false) return r(); const t = setTimeout(done, ms); function done() { clearTimeout(t); removeEventListener('online', done); r(); } addEventListener('online', done); });
}
/** opt: { reqId, tries, timeout } — aksi tulis memakai reqId sama di setiap percobaan (aman di-retry). */
async function api(action, data, opt = {}) {
  if (!GAS_SIAP) return { success: false, message: 'URL Apps Script belum diisi di js/config.js.', code: 'CONFIG' };
  const isRead = READ_ACTIONS.test(action);
  const reqId = isRead ? '' : (opt.reqId || uuid());
  const tries = opt.tries || (isRead ? 3 : 2);
  let res;
  for (let i = 0; i < tries; i++) {
    if (i) { await new Promise(r => setTimeout(r, 1200 * i)); if (navigator.onLine === false) await waitOnline(15000); }
    res = await apiOnce(action, data, opt.timeout || (isRead ? (i ? 40000 : 25000) : 90000), reqId);
    if (res.success || !res.retryable) break;
  }
  if (!res.success && res.code === 'AUTH' && Sesi.onExpired) Sesi.onExpired(res);
  return res;
}
/** Stale-while-revalidate: render(data, dariCache) maksimal 2× dan hanya bila data berubah. */
async function swr(key, action, payload, render, opt = {}) {
  const fresh = opt.fresh ?? 60000, k = 'c:' + (opt.userKey ? (Sesi.email || 'anon') + ':' : '') + key;
  const c = Store.get(k, null) || Mem[k] || null;
  if (c) render(c.data, true);
  if (c && !opt.force && Date.now() - c.t < fresh) return { success: true, data: c.data, cached: true };
  const res = await api(action, payload);
  if (res.success) {
    const s = JSON.stringify(res.data), h = hashStr(s), entry = { t: Date.now(), h, data: res.data };
    if (s.length < 1500000) Store.set(k, entry); Mem[k] = entry;
    if (!c || c.h !== h) render(res.data, false);
  } else if (!c && opt.onError) opt.onError(res);
  return res;
}
function cacheSet(key, data, userKey) { const k = 'c:' + (userKey ? (Sesi.email || 'anon') + ':' : '') + key, e = { t: Date.now(), h: hashStr(JSON.stringify(data)), data }; Store.set(k, e); Mem[k] = e; }
function cacheGet(key, userKey) { const k = 'c:' + (userKey ? (Sesi.email || 'anon') + ':' : '') + key; const c = Store.get(k, null) || Mem[k]; return c ? c.data : null; }
/** Hapus cache (localStorage + memori). Awalan dicocokkan bila prefix = true. */
function cacheDel(key, userKey, prefix) {
  const k = 'c:' + (userKey ? (Sesi.email || 'anon') + ':' : '') + key;
  if (!prefix) { Store.del(k); delete Mem[k]; return; }
  try { Object.keys(localStorage).forEach(x => { if (x.indexOf(LS_PREFIX + k) === 0) localStorage.removeItem(x); }); } catch (e) { }
  Object.keys(Mem).forEach(x => { if (x.indexOf(k) === 0) delete Mem[x]; });
}
function warmUpServer() { if (GAS_SIAP) fetch(GAS_URL + (GAS_URL.includes('?') ? '&' : '?') + 'ping=' + Date.now(), { mode: 'no-cors', cache: 'no-store' }).catch(() => { }); }

// ---------- DOM & teks ----------
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function nl2br(s) { return esc(s).replace(/\n/g, '<br>'); }
function debounce(fn, ms) { let t; return function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); }; }
function initials(n) { return String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase(); }
function lines(s) { return String(s || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean); }
function pairs(s) { return lines(s).map(l => { const p = l.split('|'); return { a: (p[0] || '').trim(), b: (p[1] || '').trim(), c: (p[2] || '').trim() }; }); }

/** Ikon SVG (subset Lucide dari js/icons.js). */
function ic(name, cls) {
  const body = (window.ICONS || {})[name] || (window.ICONS || {})['circle'] || '';
  return '<svg class="i ' + (cls || '') + '" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
}

// ---------- Gambar (metode thumbnail Google Drive) ----------
function imgSrc(v, w) {
  if (!v) return '';
  v = String(v).trim();
  if (/^(https?:|data:|blob:)/.test(v)) return v;
  return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(v) + '&sz=w' + (w || 800);
}
/** <img> lazy dengan cadangan ikon bila gagal dimuat. */
function img(v, w, alt, eager) {
  const src = imgSrc(v, w);
  const ph = '<span class="ph">' + ic('image') + '</span>';
  if (!src) return ph;
  return ph + '<img src="' + esc(src) + '" alt="' + esc(alt || '') + '" ' + (eager ? 'fetchpriority="high"' : 'loading="lazy"') + ' decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">';
}

// ---------- Format ----------
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BULAN_P = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function toDate(v) {
  if (!v) return null; if (v instanceof Date) return v;
  const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(v); return isNaN(d) ? null : d;
}
function fmtTgl(v, panjang) { const d = toDate(v); if (!d) return v ? String(v) : '—'; return d.getDate() + ' ' + (panjang ? BULAN_P : BULAN)[d.getMonth()] + ' ' + d.getFullYear(); }
function fmtJam(d) { return String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0'); }
function fmtWaktu(v) { const d = toDate(v); return d ? fmtTgl(d, true) + ', ' + fmtJam(d) + ' WIB' : '—'; }
function relatif(v) {
  const d = toDate(v); if (!d) return '—';
  const h = new Date(); h.setHours(0, 0, 0, 0);
  const diff = Math.round((h - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  if (diff === 0) return 'Hari ini, ' + fmtJam(d);
  if (diff === 1) return 'Kemarin, ' + fmtJam(d);
  return d.getDate() + ' ' + BULAN[d.getMonth()] + (d.getFullYear() !== h.getFullYear() ? ' ' + d.getFullYear() : '') + ', ' + fmtJam(d);
}
function fmtRp(n) { const x = Number(n) || 0; return 'Rp ' + x.toLocaleString('id-ID'); }
function fmtAngka(n) { return (Number(n) || 0).toLocaleString('id-ID'); }
function fmtUkuran(b) { b = Number(b) || 0; return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
function hp08(v) { let s = String(v || '').replace(/[^0-9+]/g, '').replace(/^\+/, ''); if (s.indexOf('62') === 0) s = '0' + s.slice(2); else if (s[0] === '8') s = '0' + s; return s; }
function waLink(nomor, teks) { const s = hp08(nomor); return s ? 'https://wa.me/62' + s.slice(1) + (teks ? '?text=' + encodeURIComponent(teks) : '') : '#'; }
function statusBadge(s) { return '<span class="badge st-' + esc(s || 'Baru') + '">' + esc(s || 'Baru') + '</span>'; }

// ---------- Tema terang/gelap ----------
function themeResolve(modeDefault) {
  const p = Store.get('theme', '');
  if (p === 'light' || p === 'dark') return p;
  if (modeDefault === 'terang') return 'light';
  if (modeDefault === 'gelap') return 'dark';
  return window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function themeApply(t) {
  document.documentElement.dataset.theme = t;
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t === 'dark' ? '#0B1220' : '#0A2A5E';
  $$('[data-theme-ic]').forEach(el => { el.innerHTML = ic(t === 'dark' ? 'moon' : 'sun'); el.closest('button') && el.closest('button').setAttribute('aria-label', t === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'); });
}
function themeToggle() { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; Store.set('theme', t); themeApply(t); }
/** Warna brand dari Pengaturan (primer & aksen). */
function brandApply(s) {
  s = s || {};
  let el = document.getElementById('brand-vars');
  if (!el) { el = document.createElement('style'); el.id = 'brand-vars'; document.head.appendChild(el); }
  const p = /^#[0-9a-f]{6}$/i.test(s.warna_primer || '') ? s.warna_primer : '', a = /^#[0-9a-f]{6}$/i.test(s.warna_aksen || '') ? s.warna_aksen : '';
  el.textContent = (p ? ':root:not([data-theme="dark"]){--navy:' + p + ';--heading:' + p + ';--hero-bg:' + p + ';--btn-bg:' + p + ';--on-gold:' + p + '}' : '') +
    (a ? ':root{--gold:' + a + ';--gold-hover:' + a + '}' : '');
}

// ---------- Toast & dialog ----------
function toast(msg, type, title) {
  let box = $('.toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = 'toast ' + (type || '');
  const icn = { ok: 'circle-check', err: 'circle-alert', warn: 'triangle-alert' }[type] || 'info';
  t.innerHTML = ic(icn) + '<div>' + (title ? '<b>' + esc(title) + '</b>' : '') + esc(msg) + '</div><button class="x" aria-label="Tutup">' + ic('x') + '</button>';
  t.querySelector('.x').onclick = () => t.remove();
  box.appendChild(t);
  setTimeout(() => t.remove(), type === 'err' ? 7000 : 4200);
}
function openDialog(html, opt = {}) {
  const ov = document.createElement('div');
  ov.className = 'overlay';
  ov.innerHTML = '<div class="dialog ' + (opt.size || '') + '" role="dialog" aria-modal="true">' + html + '</div>';
  const prev = document.activeElement;
  const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); prev && prev.focus && prev.focus(); opt.onClose && opt.onClose(); };
  const onKey = (e) => { if (e.key === 'Escape' && !opt.noEsc) close(); };
  ov.addEventListener('mousedown', (e) => { if (e.target === ov && !opt.noBackdrop) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(ov);
  const f = ov.querySelector('[autofocus], input, select, textarea, button:not(.x)'); f && setTimeout(() => f.focus(), 30);
  return { el: ov.querySelector('.dialog'), close };
}
function confirmDlg(o) {
  return new Promise(res => {
    const d = openDialog('<div class="row top"><span class="icon-pocket round" style="' + (o.danger ? 'background:var(--st-tol-bg);color:var(--danger)' : '') + '">' + ic(o.icon || (o.danger ? 'triangle-alert' : 'circle-help')) + '</span><div class="grow"><h3 class="h-card">' + esc(o.title || 'Konfirmasi') + '</h3><p class="muted small mt-8">' + (o.html || esc(o.body || '')) + '</p></div></div>' +
      '<div class="dialog-actions"><button class="btn btn-soft" data-x>Batal</button><button class="btn ' + (o.danger ? 'btn-danger' : 'btn-navy') + '" data-ok autofocus>' + esc(o.ok || 'Ya, lanjutkan') + '</button></div>', { onClose: () => res(false) });
    d.el.querySelector('[data-x]').onclick = () => d.close();
    d.el.querySelector('[data-ok]').onclick = () => { res(true); d.el.closest('.overlay').remove(); };
  });
}
function btnLoading(btn, on, teks) {
  if (!btn) return;
  if (on) { btn.dataset.html = btn.innerHTML; btn.classList.add('loading'); btn.innerHTML = '<span class="spin"></span>' + esc(teks || 'Memproses…'); }
  else { btn.classList.remove('loading'); if (btn.dataset.html) btn.innerHTML = btn.dataset.html; }
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast('Tersalin ke papan klip.', 'ok'); }
  catch (e) { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); toast('Tersalin.', 'ok'); } catch (e2) { toast('Tidak bisa menyalin otomatis.', 'warn'); } a.remove(); }
}

// ---------- Berkas ----------
function fileToB64(file) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = () => rej(new Error('Gagal membaca berkas.')); r.readAsDataURL(file); });
}
/** Kompres gambar di browser sebelum diunggah (hemat kuota & lebih cepat di HP). */
async function compressImage(file, maxW = 1600, q = 0.82, keepPng = false) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return { data: await fileToB64(file), mime: file.type, name: file.name, size: file.size };
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const sc = Math.min(1, maxW / Math.max(im.width, im.height));
    const c = document.createElement('canvas'); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc);
    const png = keepPng && file.type === 'image/png';
    const ctx = c.getContext('2d'); if (!png) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.drawImage(im, 0, 0, c.width, c.height);
    const mime = png ? 'image/png' : 'image/jpeg';
    const data = c.toDataURL(mime, q).split(',')[1];
    const size = Math.round(data.length * 0.75);
    if (size >= file.size && file.type === mime) return { data: await fileToB64(file), mime, name: file.name, size: file.size };
    return { data, mime, name: file.name.replace(/\.(png|webp|jpe?g)$/i, '') + (png ? '.png' : '.jpg'), size };
  } catch (e) { return { data: await fileToB64(file), mime: file.type, name: file.name, size: file.size }; }
  finally { URL.revokeObjectURL(url); }
}
const _scripts = {};
function loadScript(src) {
  if (_scripts[src]) return _scripts[src];
  return (_scripts[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.async = true; s.onload = res; s.onerror = () => { delete _scripts[src]; rej(new Error('Gagal memuat ' + src)); }; document.head.appendChild(s); }));
}
function loadXLSX() { return window.XLSX ? Promise.resolve(window.XLSX) : loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js').then(() => window.XLSX); }

function setupNotice() {
  if (GAS_SIAP || document.querySelector('.setup-note')) return;
  const n = document.createElement('div'); n.className = 'setup-note';
  n.innerHTML = '<b>Konfigurasi belum lengkap.</b> Isi <code>GAS_URL</code> di <code>js/config.js</code> dengan URL /exec dari deployment Apps Script, lalu muat ulang halaman.';
  document.body.appendChild(n);
}
