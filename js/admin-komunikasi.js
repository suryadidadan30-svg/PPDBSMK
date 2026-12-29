/* ==========================================================================
   admin-komunikasi.js — WhatsApp & Notifikasi (blast per batch, antrean,
   konfigurasi + matriks event) dan CRM Kontak (Nama · Email · WhatsApp).
   ========================================================================== */
'use strict';

const NT = { tab: 'blast', cfg: null, aud: null, sumber: 'segmen', batch: 20, jeda: '5', auto: false, blasts: [], antrean: null, fAntre: { status: '', kanal: '' }, form: null };
const VAR_PESAN = ['nama', 'token', 'jenjang', 'status', 'institusi', 'link'];
const TPL_BLAST = [
  { judul: 'Pengingat kelengkapan berkas', pesan: 'Halo Bapak/Ibu,\nkami dari panitia PPDB {institusi}.\n\nPendaftaran *{nama}* ({token}) masih menunggu kelengkapan berkas. Mohon dilengkapi melalui portal: {link}\n\nTerima kasih.' },
  { judul: 'Informasi daftar ulang', pesan: 'Selamat! 🎉\n*{nama}* ({token}) dinyatakan diterima di {institusi}.\n\nDaftar ulang dibuka mulai [tanggal] di [tempat]. Mohon membawa berkas asli.\nInformasi lengkap: {link}' },
  { judul: 'Undangan open house', pesan: 'Assalamu’alaikum Bapak/Ibu {nama},\n{institusi} mengundang Anda pada *Open House* hari [hari, tanggal] pukul [jam] di [tempat].\n\nInfo & pendaftaran: {link}' }
];

function nVars(r, cfg) { const s = (A.boot && A.boot.settings) || {}; return Object.assign({ institusi: s.nama_sekolah || '', link: (cfg || {}).appUrl || '' }, (r && r.vars) || {}, { nama: (r && r.nama) || 'Bapak/Ibu' }); }
function setCfg(d) { NT.cfg = d; cacheSet('notif:cfg', d, true); }
function muatCfg(render, force) { return swr('notif:cfg', 'notif.config', {}, (d) => { NT.cfg = d; render && render(d); }, { userKey: true, fresh: 30000, force, onError: (r) => toast(r.message, 'err') }); }

// ==========================================================================
//  HALAMAN: WHATSAPP & NOTIFIKASI
// ==========================================================================

regPage('notifikasi', { title: 'WhatsApp & Notifikasi', group: 'Komunikasi', render: renderNotif });

function renderNotif(el, param, baru) {
  if (baru) {
    el.innerHTML = '<div id="ntHead"></div><div class="tabs" id="ntTabs" role="tablist"><button type="button" data-t="blast" role="tab">' + ic('send') + 'Blast WhatsApp</button><button type="button" data-t="antrean" role="tab">' + ic('list-ordered') + 'Antrean &amp; Riwayat <span class="badge st-Ditolak nodot" id="ntGagal" hidden></span></button><button type="button" data-t="konfigurasi" role="tab">' + ic('sliders-horizontal') + 'Konfigurasi</button></div>' +
      '<div data-tab="blast"></div><div data-tab="antrean" hidden></div><div data-tab="konfigurasi" hidden></div>';
    $('#ntTabs', el).onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) go('notifikasi', b.dataset.t); };
  }
  NT.tab = ['blast', 'antrean', 'konfigurasi'].includes(param) ? param : (param ? 'blast' : NT.tab || 'blast');
  $$('#ntTabs button', el).forEach(b => { b.classList.toggle('on', b.dataset.t === NT.tab); b.setAttribute('aria-selected', b.dataset.t === NT.tab); });
  $$('[data-tab]', el).forEach(x => x.hidden = x.dataset.tab !== NT.tab);
  NT.cfg = NT.cfg || cacheGet('notif:cfg', true);
  const gambar = () => { gambarNtHead(el); if (NT.tab === 'blast') gambarBlast(el); else if (NT.tab === 'antrean') gambarAntrean(el); else gambarKonfig(el); };
  gambar();
  muatCfg(() => { if (A.cur === 'notifikasi' && !(A.dirty && A.dirty.page === 'notifikasi')) gambar(); });
  if (NT.tab === 'blast') muatBlasts(el);
  if (NT.tab === 'antrean') { muatAntrean(el); mulaiPoll(async () => { const lama = JSON.stringify(NT.antrean); await muatAntrean(el, true); return lama !== JSON.stringify(NT.antrean); }); }
  if (NT.tab === 'blast' && NT.blasts.some(b => b.Status === 'Berjalan')) mulaiPoll(async () => { const lama = JSON.stringify(NT.blasts); await muatBlasts(el, true); return lama !== JSON.stringify(NT.blasts); });
}
function gambarNtHead(el) {
  const c = NT.cfg || {};
  const dot = (on, t) => '<span class="chip"><span class="status-dot ' + (on ? 'on' : 'off') + '"></span>' + t + '</span>';
  $('#ntHead', el).innerHTML = pageHead('WhatsApp & Notifikasi', 'Kirim pesan massal per batch (anti-banned), pantau antrean pengiriman, dan atur notifikasi otomatis per kejadian.',
    dot(c.waAktif && c.tokenAda, 'WhatsApp ' + (c.waAktif && c.tokenAda ? 'aktif' : 'nonaktif')) + dot(c.emailAktif, 'Email ' + (c.emailAktif ? 'aktif' : 'nonaktif')) +
    (c.kuotaEmail != null ? '<span class="chip">' + ic('mail') + 'Kuota email: ' + c.kuotaEmail + '</span>' : ''));
  const n = (A.boot && A.boot.notif) || {}, g = $('#ntGagal', el); if (g) { g.hidden = !n.gagal; g.textContent = n.gagal + ' gagal'; }
}

// ---------- Tab: Blast ----------
function muatBlasts(el, force) {
  return swr('wa:blasts', 'wa.blastList', {}, (d) => { NT.blasts = d; if (NT.tab === 'blast') gambarRiwayatBlast(el); }, { userKey: true, fresh: 10000, force });
}
function gambarBlast(el) {
  const box = $('[data-tab=blast]', el), c = NT.cfg || {};
  if (!NT.form) NT.form = { judul: '', pesan: TPL_BLAST[0].pesan, hanyaWA: false };
  if (!NT.blasts.length) NT.blasts = cacheGet('wa:blasts', true) || [];
  if (A.blastPre) { NT.sumber = 'terpilih'; NT.pre = A.blastPre; A.blastPre = null; NT.aud = audLokal(NT.pre.rows); NT.form.judul = NT.form.judul || NT.pre.judul; }
  NT.batch = NT.batchSet ? NT.batch : (c.batchDefault || 20); NT.jeda = NT.jedaSet ? NT.jeda : (c.jeda || '5');
  const segs = Object.keys(((cacheGet('crm:stats', true) || {}).segmen) || { Pendaftar: 1, Staf: 1 });
  const src = [['segmen', 'Segmen CRM', 'users'], ['status', 'Pendaftar per status', 'user-check']].concat(NT.pre ? [['terpilih', 'Terpilih (' + NT.pre.rows.length + ')', 'square-check']] : []).concat([['manual', 'Nomor manual', 'keyboard']]);
  box.innerHTML = (!(c.waAktif && c.tokenAda) ? '<div class="info-box" style="margin-bottom:16px;background:var(--st-cad-bg);color:var(--st-cad-fg)">' + ic('triangle-alert') + '<div class="small"><b>WhatsApp belum aktif.</b> Isi token Fonnte dan nyalakan saklar WhatsApp di tab <a href="#/notifikasi/konfigurasi">Konfigurasi</a> sebelum mengirim blast.</div></div>' : '') +
    '<div class="grid-blast"><div class="stack" style="gap:18px;min-width:0">' +
    '<section class="panel"><div class="panel-h"><div><h2>1 · Pilih Penerima</h2><p>Nomor tidak valid, ganda, dan opt-out dibuang otomatis.</p></div></div><div class="panel-b stack" style="gap:14px">' +
    '<div class="seg" id="bsSrc" style="flex-wrap:wrap">' + src.map(s => '<button type="button" data-src="' + s[0] + '" class="' + (NT.sumber === s[0] ? 'on' : '') + '">' + ic(s[2]) + ' ' + esc(s[1]) + '</button>').join('') + '</div>' +
    '<div id="bsFilter" class="form-grid" style="gap:12px">' +
    (NT.sumber === 'segmen' ? '<div class="field"><label class="label" for="bsSeg">Segmen</label><select class="select sm" id="bsSeg"><option value="">Semua segmen</option>' + segs.map(s => '<option>' + esc(s) + '</option>').join('') + '</select></div><div class="field"><label class="label" for="bsTag">Tag (opsional)</label><input class="input sm" id="bsTag" placeholder="mis. alumni"></div>'
      : NT.sumber === 'status' ? '<div class="field"><label class="label" for="bsPer">Periode</label>' + periodeSelect('bsPer', A.periodeId) + '</div><div class="field"><label class="label" for="bsSt">Status pendaftar</label><select class="select sm" id="bsSt"><option value="">Semua status</option>' + STATUS.map(s => '<option>' + s + '</option>').join('') + '</select></div>'
      : NT.sumber === 'manual' ? '<div class="field full"><label class="label" for="bsManual">Satu nomor per baris (format: <span class="code">0812xxxx|Nama</span>)</label><textarea class="textarea" id="bsManual" rows="5" placeholder="081234567890|Ibu Siti&#10;6285712345678|Bapak Andi"></textarea></div>'
      : '<p class="small muted full">' + ic('info') + ' ' + esc(NT.pre ? NT.pre.judul : '') + ' dari halaman Pendaftar.</p>') + '</div>' +
    (NT.sumber !== 'terpilih' ? '<button type="button" class="btn btn-navy btn-sm" id="bsMuat" style="align-self:flex-start">' + ic('users') + 'Muat penerima</button>' : '') +
    '<div id="bsAud"></div></div></section>' +
    '<section class="panel"><div class="panel-h"><div><h2>2 · Tulis Pesan</h2><p>Gunakan variabel agar pesan terasa personal.</p></div><select class="select sm" id="bsTpl" style="width:auto" aria-label="Templat pesan"><option value="">Templat…</option>' + TPL_BLAST.map((t, i) => '<option value="' + i + '">' + esc(t.judul) + '</option>').join('') + '</select></div><div class="panel-b stack" style="gap:12px">' +
    '<div class="field"><label class="label" for="bsJudul">Judul blast (internal)</label><input class="input" id="bsJudul" maxlength="120" value="' + esc(NT.form.judul) + '" placeholder="mis. Pengingat berkas gelombang I"></div>' +
    '<div class="field"><label class="label" for="bsPesan"><span>Isi pesan</span><span class="xs muted" id="bsCnt"></span></label><textarea class="textarea" id="bsPesan" rows="8" maxlength="4000">' + esc(NT.form.pesan) + '</textarea>' +
    '<div class="row wrap" style="gap:6px">' + VAR_PESAN.map(v => '<button type="button" class="chip" data-var="' + v + '" style="min-height:30px;padding:3px 10px;font-size:12.5px">{' + v + '}</button>').join('') + '</div><p class="help">Format WhatsApp: *tebal*, _miring_. Variabel {token}, {jenjang}, {status} hanya terisi untuk kontak pendaftar.</p></div></div></section>' +
    '<section class="panel"><div class="panel-h"><div><h2>3 · Atur Pengiriman</h2><p>Pengiriman bertahap mengurangi risiko nomor diblokir WhatsApp.</p></div></div><div class="panel-b stack" style="gap:14px">' +
    '<div class="row wrap" style="gap:18px"><div class="field"><span class="label">Ukuran batch</span><div class="seg-batch" id="bsBatch">' + [10, 20, 50].map(n => '<button type="button" data-b="' + n + '" class="' + (Number(NT.batch) === n ? 'on' : '') + '">' + n + '</button>').join('') + '</div></div>' +
    '<div class="field" style="max-width:200px"><label class="label" for="bsJeda">Jeda antar pesan (detik)</label><input class="input sm" id="bsJeda" value="' + esc(NT.jeda) + '" placeholder="5 atau 3-8"></div></div>' +
    '<label class="row small" style="gap:10px"><input type="checkbox" class="chk" id="bsHanya"' + (NT.form.hanyaWA ? ' checked' : '') + '>Hanya kirim ke nomor yang sudah terdeteksi terdaftar WhatsApp</label>' +
    '<div class="info-box" id="bsEst">' + ic('calculator') + '<div class="small">Muat penerima untuk melihat perkiraan.</div></div>' +
    '<button type="button" class="btn btn-gold btn-lg" id="bsKirim"' + (c.waAktif && c.tokenAda ? '' : ' disabled') + '>' + ic('send') + 'Mulai Blast</button></div></section></div>' +
    '<div class="stack" style="gap:18px;min-width:0"><section class="panel blast-prev"><div class="panel-h"><div><h2>Pratinjau</h2><p id="bsPrevTo">Contoh untuk penerima pertama</p></div></div><div class="panel-b"><div class="wa-phone"><div class="wa-preview" id="bsPrev"></div></div></div></section>' +
    '<section class="panel" id="bsRiwayat"></section></div></div>';
  pasangBlast(el, box);
  gambarAud(el); prevBlast(el); gambarRiwayatBlast(el);
}
function audLokal(rows) {
  const seen = {}, ring = { total: 0, valid: 0, tidakValid: 0, ganda: 0, terdaftarWA: 0, tidakTerdaftarWA: 0, optOut: 0 };
  const out = rows.map(r => { const hp = hp08(r.hp), valid = /^08\d{8,12}$/.test(hp), ganda = valid && !!seen[hp]; ring.total++; if (!valid) ring.tidakValid++; else if (ganda) ring.ganda++; else ring.valid++; if (r.statusWA === 'Terdaftar') ring.terdaftarWA++; else if (r.statusWA === 'Tidak Terdaftar') ring.tidakTerdaftarWA++; if (valid) seen[hp] = 1; return Object.assign({}, r, { hp, valid, ganda, optOut: false }); });
  return { rows: out, ringkas: ring };
}
function pasangBlast(el, box) {
  $('#bsSrc', box).onclick = (e) => { const b = e.target.closest('[data-src]'); if (!b || b.dataset.src === NT.sumber) return; NT.sumber = b.dataset.src; NT.aud = NT.sumber === 'terpilih' && NT.pre ? audLokal(NT.pre.rows) : null; simpanFormBlast(box); gambarBlast(el); };
  const muat = $('#bsMuat', box);
  if (muat) muat.onclick = async () => {
    if (NT.sumber === 'status') {
      // Langsung dari data pendaftar (status selalu terkini); opt-out tetap disaring server saat blast dibuat.
      const pid = $('#bsPer', box).value, st = $('#bsSt', box).value;
      btnLoading(muat, true, 'Memuat…');
      if (!cacheGet('pdf:' + pid, true)) await muatPendaftar(pid, () => { });
      btnLoading(muat, false);
      const list = (cacheGet('pdf:' + pid, true) || []).filter(p => !st || p.status === st);
      NT.aud = audLokal(list.map(p => ({ id: p.id, nama: p.nama, hp: p.no_wa, statusWA: p.StatusWA || '', vars: { token: p.token, jenjang: p.jenjang || '', status: p.status } })));
      NT.audBody = { periode: pid, status: st }; gambarAud(el); prevBlast(el);
      if (!list.length) toast('Tidak ada pendaftar dengan status tersebut.', 'warn');
      return;
    }
    const body = NT.sumber === 'segmen' ? { sumber: 'crm', segmen: $('#bsSeg', box).value, tag: $('#bsTag', box).value.trim() } : { sumber: 'manual', teks: $('#bsManual', box).value };
    if (body.sumber === 'manual' && !body.teks.trim()) return toast('Isi daftar nomor terlebih dahulu.', 'warn');
    btnLoading(muat, true, 'Memuat…');
    const r = await api('wa.audience', body);
    btnLoading(muat, false);
    if (!r.success) return toast(r.message, 'err');
    NT.aud = r.data; NT.audBody = body; gambarAud(el); prevBlast(el);
    if (!r.data.rows.length) toast('Tidak ada kontak yang cocok. Coba Sinkron CRM bila data pendaftar baru masuk.', 'warn');
  };
  const pesan = $('#bsPesan', box);
  pesan.addEventListener('input', debounce(() => { NT.form.pesan = pesan.value; prevBlast(el); }, 120));
  $('#bsJudul', box).addEventListener('input', (e) => { NT.form.judul = e.target.value; });
  $('#bsTpl', box).onchange = (e) => { const t = TPL_BLAST[e.target.value]; if (!t) return; pesan.value = t.pesan; NT.form.pesan = t.pesan; if (!$('#bsJudul', box).value) { $('#bsJudul', box).value = t.judul; NT.form.judul = t.judul; } e.target.value = ''; prevBlast(el); };
  box.onclick = (e) => {
    const v = e.target.closest('[data-var]');
    if (v) { const s = pesan.selectionStart ?? pesan.value.length, t = '{' + v.dataset.var + '}'; pesan.setRangeText(t, s, pesan.selectionEnd ?? s, 'end'); pesan.focus(); NT.form.pesan = pesan.value; prevBlast(el); }
    const b = e.target.closest('#bsBatch [data-b]');
    if (b) { NT.batch = Number(b.dataset.b); NT.batchSet = true; $$('#bsBatch button', box).forEach(x => x.classList.toggle('on', x === b)); estimasi(el); }
    if (e.target.closest('#bsDeteksi')) deteksiWA(el, e.target.closest('#bsDeteksi'));
  };
  $('#bsJeda', box).addEventListener('input', (e) => { NT.jeda = e.target.value.trim(); NT.jedaSet = true; estimasi(el); });
  $('#bsHanya', box).onchange = (e) => { NT.form.hanyaWA = e.target.checked; estimasi(el); };
  $('#bsKirim', box).onclick = (e) => mulaiBlast(el, e.currentTarget);
}
function simpanFormBlast(box) { const j = $('#bsJudul', box), p = $('#bsPesan', box); if (j) NT.form.judul = j.value; if (p) NT.form.pesan = p.value; }
function penerimaBlast() {
  if (!NT.aud) return [];
  return NT.aud.rows.filter(r => r.valid && !r.ganda && !r.optOut && (!NT.form.hanyaWA || r.statusWA === 'Terdaftar'));
}
function gambarAud(el) {
  const box = $('#bsAud', el); if (!box) return;
  if (!NT.aud) { box.innerHTML = ''; estimasi(el); return; }
  const g = NT.aud.ringkas, rows = NT.aud.rows, belum = rows.filter(r => r.valid && !r.ganda && !r.statusWA).length;
  const k = (lbl, n, cls) => '<div class="aud-k ' + (cls || '') + '"><b class="tabular">' + fmtAngka(n) + '</b><span>' + lbl + '</span></div>';
  box.innerHTML = '<div class="aud-grid">' + k('Total', g.total) + k('Nomor valid', g.valid, 'ok') + k('Tidak valid', g.tidakValid, g.tidakValid ? 'bad' : '') + k('Ganda', g.ganda) + k('Opt-out', g.optOut) + k('Terdaftar WA', g.terdaftarWA, 'ok') + k('Bukan WA', g.tidakTerdaftarWA, g.tidakTerdaftarWA ? 'bad' : '') + k('Belum dicek', belum) + '</div>' +
    (belum ? '<div class="row wrap" style="gap:10px;margin-top:12px"><button type="button" class="btn btn-sm btn-soft" id="bsDeteksi">' + ic('scan-search') + 'Deteksi nomor WA (' + belum + ')</button><span class="xs muted">Cek ke Fonnte per 50 nomor agar pesan tidak terbuang ke nomor non-WhatsApp.</span></div>' : '') +
    '<div class="aud-list">' + rows.slice(0, 80).map(r => '<div class="aud-row' + (!r.valid || r.ganda || r.optOut ? ' dim' : '') + '"><span class="avatar" style="width:30px;height:30px;font-size:11px">' + esc(initials(r.nama || '?')) + '</span><div class="grow"><b>' + esc(r.nama || '(tanpa nama)') + '</b><span class="xs muted mono">' + esc(r.hp || '—') + '</span></div>' +
      (!r.valid ? '<span class="wa-badge tidak">Tidak valid</span>' : r.ganda ? '<span class="wa-badge belum">Ganda</span>' : r.optOut ? '<span class="wa-badge belum">Opt-out</span>' : (waBadge(r.statusWA) || '<span class="wa-badge belum">Belum dicek</span>')) + '</div>').join('') +
    (rows.length > 80 ? '<p class="xs muted" style="padding:8px 4px">+' + fmtAngka(rows.length - 80) + ' penerima lainnya</p>' : '') + '</div>';
  estimasi(el);
}
async function deteksiWA(el, btn) {
  const target = NT.aud.rows.filter(r => r.valid && !r.ganda && !r.statusWA).map(r => r.hp);
  let selesai = 0;
  btn.disabled = true;
  for (let i = 0; i < target.length; i += 50) {
    btn.innerHTML = '<span class="spin" style="width:16px;height:16px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;display:inline-block;animation:spin .7s linear infinite"></span> Mendeteksi ' + Math.min(target.length, i + 50) + '/' + target.length + '…';
    const r = await api('wa.validate', { nomor: target.slice(i, i + 50) });
    if (!r.success) { toast(r.message, 'err'); break; }
    Object.keys(r.data.hasil || {}).forEach(hp => { NT.aud.rows.forEach(x => { if (x.hp === hp) x.statusWA = r.data.hasil[hp]; }); selesai++; });
  }
  const g = NT.aud.ringkas; g.terdaftarWA = NT.aud.rows.filter(r => r.statusWA === 'Terdaftar').length; g.tidakTerdaftarWA = NT.aud.rows.filter(r => r.statusWA === 'Tidak Terdaftar').length;
  if (selesai) toast(selesai + ' nomor berhasil dicek.', 'ok');
  gambarAud(el);
}
function estimasi(el) {
  const box = $('#bsEst', el); if (!box) return;
  const n = penerimaBlast().length, b = Number(NT.batch) || 20, batch = Math.ceil(n / b);
  const jd = String(NT.jeda || '5').split('-').map(Number), rata = jd.length > 1 ? (jd[0] + jd[1]) / 2 : jd[0] || 5;
  const menit = Math.max(batch, Math.ceil(n * rata / 60));
  box.innerHTML = ic('calculator') + '<div class="small">' + (NT.aud ? '<b>' + fmtAngka(n) + ' penerima</b> → ' + batch + ' batch × ' + b + ' pesan · perkiraan selesai ±' + menit + ' menit. Server mengirim 1 batch per menit, tetap berjalan walau halaman ditutup.' : 'Muat penerima untuk melihat perkiraan.') + '</div>';
}
function prevBlast(el) {
  const p = $('#bsPrev', el); if (!p) return;
  const r = penerimaBlast()[0] || (NT.aud && NT.aud.rows[0]) || { nama: 'Ibu Siti Aminah', vars: { token: 'PPDB-2026-123456', jenjang: 'SMP', status: 'Diverifikasi' } };
  p.innerHTML = waHtml(isiTemplate(NT.form.pesan, nVars(r, NT.cfg)) || '…');
  const to = $('#bsPrevTo', el); if (to) to.textContent = 'Contoh untuk: ' + (r.nama || '') + (r.hp ? ' · ' + r.hp : '');
  const c = $('#bsCnt', el); if (c) c.textContent = (NT.form.pesan || '').length + '/4000';
}
async function mulaiBlast(el, btn) {
  const box = $('[data-tab=blast]', el); simpanFormBlast(box);
  const penerima = penerimaBlast();
  if (!penerima.length) return toast(NT.aud ? 'Tidak ada penerima valid.' : 'Muat penerima terlebih dahulu.', 'warn');
  if (!NT.form.pesan.trim()) return toast('Isi pesan masih kosong.', 'warn');
  if (!/^\d{1,3}(-\d{1,3})?$/.test(NT.jeda)) return toast('Format jeda: angka (5) atau rentang (3-8).', 'warn');
  if (/\[[a-z ,]+\]/i.test(NT.form.pesan) && !(await confirmDlg({ title: 'Masih ada teks [isian]?', body: 'Pesan masih memuat bagian dalam kurung siku seperti [tanggal]. Lanjutkan tetap kirim?', ok: 'Tetap kirim' }))) return;
  if (!(await confirmDlg({ title: 'Kirim blast ke ' + penerima.length + ' penerima?', body: 'Pesan dikirim bertahap ' + NT.batch + ' per batch dengan jeda ' + NT.jeda + ' detik. Blast bisa dihentikan kapan saja.', ok: 'Mulai kirim', icon: 'send' }))) return;
  btnLoading(btn, true, 'Membuat blast…');
  const r = await api('wa.blastCreate', { judul: NT.form.judul, pesan: NT.form.pesan, penerima: penerima.map(x => ({ id: x.id || '', nama: x.nama, hp: x.hp, statusWA: x.statusWA || '', vars: x.vars || {} })),
    ukuranBatch: Number(NT.batch), jeda: NT.jeda, hanyaTerdaftarWA: NT.form.hanyaWA, sasaran: NT.sumber === 'terpilih' ? (NT.pre || {}).judul : JSON.stringify(NT.audBody || {}) });
  btnLoading(btn, false);
  if (!r.success) return toast(r.message, 'err', 'Blast gagal dibuat');
  toast(r.message, 'ok');
  NT.form = { judul: '', pesan: NT.form.pesan, hanyaWA: NT.form.hanyaWA }; NT.aud = null; NT.pre = null; NT.sumber = 'segmen';
  await muatBlasts(el, true); gambarBlast(el);
  prosesBlast(el, r.data.blastId, true);
}
function gambarRiwayatBlast(el) {
  const box = $('#bsRiwayat', el); if (!box) return;
  const list = NT.blasts || [], jalan = list.filter(b => b.Status === 'Berjalan');
  const stCls = { Berjalan: 'st-Diverifikasi', Selesai: 'st-Diterima', Dihentikan: 'st-Ditolak' };
  box.innerHTML = '<div class="panel-h"><div><h2>Riwayat Blast</h2><p>' + (jalan.length ? jalan.length + ' blast sedang berjalan' : 'Semua blast tercatat di sini') + '</p></div><button type="button" class="btn btn-icon sm btn-soft" data-bl="ref" aria-label="Muat ulang riwayat">' + ic('refresh-cw') + '</button></div><div class="panel-b stack" style="gap:10px">' +
    (list.length ? list.slice(0, 12).map(b => '<div class="blast-it" data-bid="' + esc(b.BlastID) + '"><div class="row between" style="gap:8px"><b style="color:var(--heading);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(b.Judul) + '</b><span class="badge ' + (stCls[b.Status] || 'st-Baru') + '">' + esc(b.Status) + '</span></div>' +
      '<div class="xs muted">' + esc(fmtWaktu(b.Tanggal)) + ' · batch ' + esc(b.UkuranBatch) + ' · jeda ' + esc(b.JedaDetik) + ' dtk</div><div class="bar-prog"><i style="width:' + b.persen + '%;background:' + (b.Status === 'Dihentikan' ? 'var(--muted)' : '#16A34A') + '"></i></div>' +
      '<div class="row between small"><span class="tabular">' + fmtAngka(b.Terkirim) + ' terkirim · ' + fmtAngka(b.Gagal) + ' gagal · ' + fmtAngka(b.sisa) + ' sisa</span><span class="tabular muted">' + b.persen + '%</span></div>' +
      (b.Status === 'Berjalan' ? '<div class="row wrap" style="gap:6px"><button type="button" class="btn btn-sm btn-navy" data-bl="next">' + ic('skip-forward') + 'Kirim batch berikutnya</button><button type="button" class="btn btn-sm btn-soft" data-bl="auto">' + ic(NT.auto === b.BlastID ? 'pause' : 'play') + (NT.auto === b.BlastID ? 'Jeda otomatis' : 'Otomatis') + '</button><button type="button" class="btn btn-sm btn-danger" data-bl="stop">' + ic('square') + 'Hentikan</button></div>' + (NT.auto === b.BlastID ? '<p class="xs muted" data-cd>Mengirim otomatis…</p>' : '') : '') +
      (b.Gagal ? '<a class="xs" href="#/notifikasi/antrean" data-bl="gagal">Lihat ' + b.Gagal + ' pesan gagal →</a>' : '') + '</div>').join('') : emptyState('send', 'Belum ada blast', 'Blast pertama Anda akan tampil di sini beserta progresnya.')) + '</div>';
  box.onclick = async (e) => {
    const b = e.target.closest('[data-bl]'); if (!b) return;
    const bid = b.closest('[data-bid]') && b.closest('[data-bid]').dataset.bid;
    if (b.dataset.bl === 'ref') { btnLoading(b, true, ''); await muatBlasts(el, true); btnLoading(b, false); }
    else if (b.dataset.bl === 'gagal') { NT.fAntre = { status: 'Gagal', kanal: '', blastId: bid }; }
    else if (b.dataset.bl === 'next') prosesBlast(el, bid, false, b);
    else if (b.dataset.bl === 'auto') { if (NT.auto === bid) { NT.auto = false; gambarRiwayatBlast(el); } else prosesBlast(el, bid, true); }
    else if (b.dataset.bl === 'stop') {
      if (!(await confirmDlg({ title: 'Hentikan blast?', body: 'Pesan yang belum terkirim akan dibatalkan. Pesan yang sudah terkirim tidak bisa ditarik.', ok: 'Hentikan', danger: true }))) return;
      if (NT.auto === bid) NT.auto = false;
      const r = await api('wa.blastStop', { blastId: bid });
      if (!r.success) return toast(r.message, 'err');
      NT.blasts = r.data; cacheSet('wa:blasts', r.data, true); gambarRiwayatBlast(el); toast(r.message, 'ok');
    }
  };
}
/** Kirim batch sekarang (tanpa menunggu trigger 1 menit). Mode otomatis berulang selama halaman terbuka. */
async function prosesBlast(el, bid, otomatis, btn) {
  if (otomatis) { NT.auto = bid; gambarRiwayatBlast(el); }
  do {
    if (btn) btnLoading(btn, true, 'Mengirim…');
    const r = await api('wa.blastProcess', { blastId: bid }, { timeout: 120000 });
    if (btn) { btnLoading(btn, false); btn = null; }
    if (!r.success) { toast(r.message, 'err'); NT.auto = false; break; }
    const b = r.data.blast;
    if (b) { const i = NT.blasts.findIndex(x => x.BlastID === bid); if (i > -1) NT.blasts[i] = b; else NT.blasts.unshift(b); cacheSet('wa:blasts', NT.blasts, true); }
    if (!b || b.Status !== 'Berjalan') { if (NT.auto === bid) NT.auto = false; if (b) toast('Blast "' + b.Judul + '" selesai: ' + b.Terkirim + ' terkirim, ' + b.Gagal + ' gagal.', b.Gagal ? 'warn' : 'ok'); gambarRiwayatBlast(el); break; }
    gambarRiwayatBlast(el);
    if (NT.auto !== bid) break;
    for (let s = 12; s > 0 && NT.auto === bid; s--) { const cd = $('[data-bid="' + CSS.escape(bid) + '"] [data-cd]', el); if (cd) cd.textContent = 'Batch berikutnya dalam ' + s + ' detik…'; await new Promise(res => setTimeout(res, 1000)); }
  } while (NT.auto === bid && A.cur === 'notifikasi');
}

// ---------- Tab: Antrean ----------
function muatAntrean(el, force) {
  const body = { status: NT.fAntre.status, kanal: NT.fAntre.kanal, blastId: NT.fAntre.blastId || '' };
  return swr('notif:q:' + body.status + ':' + body.kanal + ':' + body.blastId, 'notif.queue', body, (d) => { NT.antrean = d; if (NT.tab === 'antrean') gambarAntrean(el); }, { userKey: true, fresh: 10000, force });
}
function gambarAntrean(el) {
  const box = $('[data-tab=antrean]', el), d = NT.antrean, g = (d && d.ringkas) || {};
  const kpi = (lbl, icn, n, st) => '<button type="button" class="kpi" data-qst="' + st + '"><div class="kpi-top"><span class="kpi-lbl">' + lbl + '</span><span class="kpi-ic">' + ic(icn) + '</span></div><div class="kpi-val tabular">' + (d ? fmtAngka(n) : '–') + '</div></button>';
  box.innerHTML = '<div class="kpis k4">' + kpi('Menunggu', 'clock', g.Antri, 'Antri') + kpi('Terkirim', 'circle-check', g.Terkirim, 'Terkirim') + kpi('Gagal', 'circle-x', g.Gagal, 'Gagal') + kpi('Dibatalkan', 'ban', g.Batal, 'Batal') + '</div>' +
    '<div class="panel"><div style="padding:14px 16px;border-bottom:1px solid var(--border)"><div class="toolbar"><select class="select sm" id="qSt" aria-label="Filter status"><option value="">Semua status</option>' + ['Antri', 'Terkirim', 'Gagal', 'Batal'].map(s => '<option' + (NT.fAntre.status === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select>' +
    '<select class="select sm" id="qKn" aria-label="Filter kanal"><option value="">Semua kanal</option><option value="WA"' + (NT.fAntre.kanal === 'WA' ? ' selected' : '') + '>WhatsApp</option><option value="EMAIL"' + (NT.fAntre.kanal === 'EMAIL' ? ' selected' : '') + '>Email</option></select>' +
    (NT.fAntre.blastId ? '<span class="chip">' + ic('send') + 'Blast ' + esc(NT.fAntre.blastId.slice(-6)) + ' <button type="button" class="btn btn-icon sm btn-ghost" data-q="unblast" aria-label="Hapus filter blast" style="width:24px;height:24px;min-height:24px">' + ic('x') + '</button></span>' : '') +
    '<div class="row wrap" style="gap:8px;margin-left:auto"><button type="button" class="btn btn-sm btn-soft" data-q="proses">' + ic('zap') + 'Proses sekarang</button>' + (g.Gagal ? '<button type="button" class="btn btn-sm btn-navy" data-q="retryAll">' + ic('rotate-ccw') + 'Ulangi semua gagal</button>' : '') + '<button type="button" class="btn btn-icon sm btn-soft" data-q="ref" aria-label="Muat ulang">' + ic('refresh-cw') + '</button></div></div></div>' +
    '<div class="tbl-wrap">' + (!d ? '<div class="panel-b stack"><div class="sk" style="height:44px"></div><div class="sk" style="height:44px"></div><div class="sk" style="height:44px"></div></div>' : !d.rows.length ? emptyState('inbox', 'Antrean kosong', 'Pesan notifikasi & blast akan tercatat di sini.') :
      '<table class="tbl cards"><thead><tr><th>Waktu</th><th>Kanal</th><th>Penerima</th><th>Kejadian</th><th>Status</th><th>Respon</th><th></th></tr></thead><tbody>' + d.rows.map((x, i) => '<tr class="click" data-qi="' + i + '"><td data-m="hide" class="small">' + esc(fmtTgl(x.DikirimPada || x.DibuatPada)) + '<div class="xs muted">' + esc(relatif(x.DikirimPada || x.DibuatPada)) + '</div></td>' +
        '<td data-m="hide">' + ic(x.Kanal === 'WA' ? 'message-circle' : 'mail') + ' ' + (x.Kanal === 'WA' ? 'WA' : 'Email') + '</td><td data-m="main" class="nm"><b>' + esc(x.NamaPenerima || '—') + '</b><span class="mono">' + esc(x.Tujuan) + '</span></td>' +
        '<td data-m="hide" class="small">' + esc(String(x.Event || '').replace(/_/g, ' ').toLowerCase()) + '</td><td data-m="end"><span class="badge ' + ({ Antri: 'st-Baru', Terkirim: 'st-Diterima', Gagal: 'st-Ditolak', Batal: 'st-Cadangan' }[x.Status] || 'st-Baru') + '">' + esc(x.Status) + '</span></td>' +
        '<td data-m="hide" class="xs muted" style="max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(x.Respon || '') + (x.Percobaan ? ' · ' + x.Percobaan + '×' : '') + '</td><td data-m="hide">' + (x.Status === 'Gagal' ? '<button type="button" class="btn btn-sm btn-soft" data-q="retry" data-id="' + esc(x.AntrianID) + '">' + ic('rotate-ccw') + 'Ulangi</button>' : '') + '</td></tr>').join('') + '</tbody></table>') + '</div>' +
    (d && d.rows.length >= 300 ? '<p class="xs muted" style="padding:12px 16px">Menampilkan 300 pesan terbaru.</p>' : '') + '</div>';
  $('#qSt', box).onchange = (e) => { NT.fAntre.status = e.target.value; NT.antrean = null; gambarAntrean(el); muatAntrean(el); };
  $('#qKn', box).onchange = (e) => { NT.fAntre.kanal = e.target.value; NT.antrean = null; gambarAntrean(el); muatAntrean(el); };
  box.onclick = async (e) => {
    const k = e.target.closest('[data-qst]'), q = e.target.closest('[data-q]'), tr = e.target.closest('tr[data-qi]');
    if (k) { NT.fAntre.status = NT.fAntre.status === k.dataset.qst ? '' : k.dataset.qst; NT.antrean = null; gambarAntrean(el); muatAntrean(el); return; }
    if (q) {
      const a = q.dataset.q;
      if (a === 'unblast') { NT.fAntre.blastId = ''; NT.antrean = null; gambarAntrean(el); muatAntrean(el); return; }
      if (a === 'ref') { btnLoading(q, true, ''); await muatAntrean(el, true); btnLoading(q, false); return; }
      btnLoading(q, true, a === 'proses' ? 'Memproses…' : '');
      const r = a === 'proses' ? await api('notif.processNow', {}, { timeout: 120000 }) : await api('notif.retry', a === 'retry' ? { ids: [q.dataset.id] } : {});
      btnLoading(q, false);
      if (!r.success) return toast(r.message, 'err');
      const h = r.data || {};
      toast(a === 'proses' ? (h.info || ('Terkirim: ' + (h.wa || 0) + ' WA, ' + (h.email || 0) + ' email' + (h.gagal ? ' · ' + h.gagal + ' gagal' : '') + '.')) : r.message, 'ok');
      await muatAntrean(el, true); refreshBoot();
      return;
    }
    if (tr && !e.target.closest('button')) {
      const x = NT.antrean.rows[Number(tr.dataset.qi)];
      const d2 = openDialog('<div class="row between"><h3 class="h-card">' + ic(x.Kanal === 'WA' ? 'message-circle' : 'mail') + ' ' + esc(x.NamaPenerima || x.Tujuan) + '</h3><button class="btn btn-icon sm btn-ghost" data-x aria-label="Tutup">' + ic('x') + '</button></div>' +
        '<div class="kvs"><div><span>Tujuan</span><b class="mono">' + esc(x.Tujuan) + '</b></div><div><span>Status</span><b>' + esc(x.Status) + (x.Percobaan ? ' · ' + x.Percobaan + ' percobaan' : '') + '</b></div><div><span>Dibuat</span><b>' + esc(fmtWaktu(x.DibuatPada)) + '</b></div><div><span>Dikirim</span><b>' + esc(x.DikirimPada ? fmtWaktu(x.DikirimPada) : '—') + '</b></div>' +
        (x.Respon ? '<div class="full"><span>Respon server</span><b>' + esc(x.Respon) + '</b></div>' : '') + '</div>' + (x.Subjek ? '<p class="small"><b>Subjek:</b> ' + esc(x.Subjek) + '</p>' : '') + '<div class="wa-preview" style="max-height:none">' + esc(x.Pesan) + (String(x.Pesan).length >= 220 ? '…' : '') + '</div>', { size: 'wide' });
      $('[data-x]', d2.el).onclick = () => d2.close();
    }
  };
}

// ---------- Tab: Konfigurasi ----------
function gambarKonfig(el) {
  const box = $('[data-tab=konfigurasi]', el), c = NT.cfg;
  if (!c) { box.innerHTML = '<div class="grid-2"><div class="sk" style="height:320px"></div><div class="sk" style="height:320px"></div></div>'; return; }
  const m = c.matriks || {};
  const ruas = (label, html, help) => '<div class="field"><span class="label">' + label + '</span>' + html + (help ? '<p class="help">' + help + '</p>' : '') + '</div>';
  box.innerHTML = '<form id="cfgForm" novalidate><div class="grid-2">' +
    '<section class="panel"><div class="panel-h"><div class="row"><span class="icon-pocket" style="width:40px;height:40px;background:rgba(37,211,102,.14);color:#128C4A">' + ic('message-circle') + '</span><div><h2>WhatsApp (Fonnte)</h2><p>Gateway WA untuk notifikasi & blast.</p></div></div>' + sw('waAktif', c.waAktif, '', 'aria-label="WhatsApp aktif"') + '</div><div class="panel-b stack" style="gap:14px">' +
    ruas('Token API Fonnte', '<div class="row" style="gap:8px"><div class="grow" style="position:relative"><input class="input" id="cfgToken" type="password" autocomplete="off" placeholder="' + (c.tokenAda ? esc(c.token) + ' (tersimpan)' : 'Tempel token dari dashboard Fonnte') + '" aria-label="Token Fonnte"></div><button type="button" class="btn btn-navy" data-c="token">' + ic('save') + 'Simpan</button></div>',
      'Disimpan di Script Properties (tidak di Sheets), hanya tampil tersamar. ' + (c.tokenAda ? '<a href="#" data-c="hapusToken" style="color:var(--danger)">Hapus token</a>' : 'Dapatkan di <a href="https://md.fonnte.com" target="_blank" rel="noopener">md.fonnte.com</a> → Device → Token.')) +
    '<div class="row wrap" style="gap:8px"><button type="button" class="btn btn-sm btn-soft" data-c="device"' + (c.tokenAda ? '' : ' disabled') + '>' + ic('smartphone') + 'Cek perangkat</button><span class="xs muted" id="cfgDev"></span></div>' +
    ruas('Uji kirim WhatsApp', '<div class="row" style="gap:8px"><input class="input sm grow" id="cfgWaTes" inputmode="tel" placeholder="0812xxxxxxxx" aria-label="Nomor uji"><button type="button" class="btn btn-sm btn-wa" data-c="waTes"' + (c.tokenAda ? '' : ' disabled') + '>' + ic('send') + 'Kirim tes</button></div>') +
    '<div class="form-grid" style="gap:12px">' + ruas('Batch default', '<div class="seg-batch" id="cfgBatch">' + [10, 20, 50].map(n => '<button type="button" data-b="' + n + '" class="' + (Number(c.batchDefault) === n ? 'on' : '') + '">' + n + '</button>').join('') + '</div><input type="hidden" name="batchDefault" value="' + esc(c.batchDefault) + '">') +
    ruas('Jeda (detik)', '<input class="input sm" name="jeda" value="' + esc(c.jeda) + '" placeholder="5 atau 3-8" aria-label="Jeda">') + '</div>' +
    '<div class="row between"><div><b class="small" style="color:var(--heading)">Deteksi nomor WA otomatis</b><p class="xs muted">Cek 50 kontak baru tiap 10 menit di latar belakang.</p></div>' + sw('deteksiOtomatis', c.deteksiOtomatis, '', 'aria-label="Deteksi otomatis"') + '</div></div></section>' +
    '<section class="panel"><div class="panel-h"><div class="row"><span class="icon-pocket" style="width:40px;height:40px">' + ic('mail') + '</span><div><h2>Email</h2><p>Dikirim dari akun Google pemilik skrip (MailApp).</p></div></div>' + sw('emailAktif', c.emailAktif, '', 'aria-label="Email aktif"') + '</div><div class="panel-b stack" style="gap:14px">' +
    ruas('Nama pengirim', '<input class="input" name="namaPengirim" maxlength="80" value="' + esc(c.namaPengirim || '') + '" aria-label="Nama pengirim">') +
    '<div class="kvs"><div><span>Sisa kuota hari ini</span><b class="tabular">' + (c.kuotaEmail != null ? fmtAngka(c.kuotaEmail) + ' email' : '—') + '</b></div><div><span>Batas harian</span><b>100 (Gmail) / 1.500 (Workspace)</b></div></div>' +
    ruas('Uji kirim email', '<div class="row" style="gap:8px"><input class="input sm grow" id="cfgEmTes" type="email" placeholder="nama@email.com" value="' + esc(A.me.email || '') + '" aria-label="Email uji"><button type="button" class="btn btn-sm btn-navy" data-c="emTes">' + ic('send') + 'Kirim tes</button></div>') +
    '<hr style="border:0;border-top:1px solid var(--border)">' +
    ruas('URL portal publik (APP_URL)', '<div class="row" style="gap:8px"><input class="input sm grow" name="appUrl" value="' + esc(c.appUrl || '') + '" placeholder="https://username.github.io/ppdb/" aria-label="URL portal"><button type="button" class="btn btn-sm btn-soft" data-c="urlIni">Pakai URL ini</button></div>', 'Dipakai untuk tautan cek status ({link}) di pesan.') +
    '<div class="row" style="gap:10px"><span class="status-dot ' + (c.trigger ? 'on' : 'off') + '"></span><span class="small">' + (c.trigger ? 'Trigger pengirim antrean aktif (tiap 1 menit).' : 'Trigger pengirim belum terpasang — akan dipasang otomatis saat menyimpan.') + '</span></div></div></section></div>' +
    '<section class="panel mt-24"><div class="panel-h"><div><h2>Matriks Notifikasi Otomatis</h2><p>Saklar kedua per kejadian. Pesan hanya terkirim bila saklar kanal utama <b>dan</b> saklar kejadian sama-sama aktif.</p></div></div><div class="panel-b" style="padding-top:12px"><div class="tbl-wrap"><table class="tbl mtx"><thead><tr><th>Kejadian</th><th>WhatsApp</th><th>Email</th><th>Template</th></tr></thead><tbody>' +
    Object.keys(m).map(k => '<tr><td><b style="color:var(--heading)">' + esc(m[k].label) + '</b><div class="xs muted mono">' + esc(k) + '</div></td><td>' + sw('mx_wa_' + k, m[k].wa, '', 'data-mx="' + k + '" data-kn="wa" aria-label="WhatsApp ' + esc(m[k].label) + '"') + '</td><td>' + sw('mx_em_' + k, m[k].email, '', 'data-mx="' + k + '" data-kn="email" aria-label="Email ' + esc(m[k].label) + '"') + '</td>' +
      '<td><button type="button" class="btn btn-sm btn-soft" data-tpl="' + k + '">' + ic('pencil') + 'Ubah' + (m[k].pesan !== m[k].pesanDefault || m[k].subjek !== m[k].subjekDefault ? ' <span class="badge b-gold nodot" style="padding:1px 7px">kustom</span>' : '') + '</button></td></tr>').join('') + '</tbody></table></div></div></section>' +
    '<div class="save-bar" id="cfgSave" hidden><span class="icon-pocket" style="background:rgba(255,255,255,.1);color:var(--gold);width:40px;height:40px">' + ic('sliders-horizontal') + '</span><div class="grow"><b>Konfigurasi berubah</b><span>Simpan agar berlaku untuk notifikasi berikutnya.</span></div><button type="button" class="btn btn-ghost" style="color:#fff" data-c="batal">Batalkan</button><button type="button" class="btn btn-gold" data-c="simpan">' + ic('save') + 'Simpan Konfigurasi</button></div></form>';
  NT.mtx = JSON.parse(JSON.stringify(m));
  const form = $('#cfgForm', box);
  const ubah = () => { A.dirty = { page: 'notifikasi', pesan: 'Konfigurasi notifikasi belum disimpan. Tinggalkan halaman?' }; $('#cfgSave', box).hidden = false; };
  form.addEventListener('input', (e) => { if (e.target.id && /^cfg(Token|WaTes|EmTes)$/.test(e.target.id)) return; if (e.target.dataset.mx) NT.mtx[e.target.dataset.mx][e.target.dataset.kn] = e.target.checked; ubah(); });
  form.addEventListener('change', (e) => { if (e.target.dataset.mx) { NT.mtx[e.target.dataset.mx][e.target.dataset.kn] = e.target.checked; ubah(); } });
  form.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-c],[data-tpl],#cfgBatch [data-b]'); if (!b) return;
    if (b.dataset.b) { e.preventDefault(); $$('#cfgBatch button', box).forEach(x => x.classList.toggle('on', x === b)); $('[name=batchDefault]', box).value = b.dataset.b; ubah(); return; }
    if (b.dataset.tpl) return editTemplate(el, b.dataset.tpl, ubah);
    e.preventDefault();
    const k = b.dataset.c;
    if (k === 'urlIni') { $('[name=appUrl]', box).value = location.href.replace(/admin\.html.*$/, '').replace(/[#?].*$/, ''); ubah(); return; }
    if (k === 'batal') { A.dirty = null; gambarKonfig(el); return; }
    if (k === 'simpan') return simpanKonfig(el, b);
    if (k === 'token' || k === 'hapusToken') {
      const t = k === 'hapusToken' ? '__HAPUS__' : $('#cfgToken', box).value.trim();
      if (!t) return toast('Tempel token Fonnte terlebih dahulu.', 'warn');
      if (k === 'hapusToken' && !(await confirmDlg({ title: 'Hapus token Fonnte?', body: 'Notifikasi WhatsApp dan blast berhenti sampai token baru diisi.', ok: 'Hapus token', danger: true }))) return;
      btnLoading(b, true, '');
      const r = await api('notif.configSave', k === 'hapusToken' ? { token: t, waAktif: false } : { token: t });
      btnLoading(b, false);
      if (!r.success) return toast(r.message, 'err');
      setCfg(r.data); A.dirty = null; gambarKonfig(el); gambarNtHead(el); toast(k === 'hapusToken' ? 'Token dihapus.' : 'Token tersimpan: ' + r.data.token, 'ok'); return;
    }
    if (k === 'device') {
      btnLoading(b, true, 'Memeriksa…');
      const r = await api('wa.device', {});
      btnLoading(b, false);
      const d = r.data || {}, info = $('#cfgDev', box);
      if (!r.success || d.status === false) { info.innerHTML = '<span style="color:var(--danger)">' + esc((d && d.reason) || r.message || 'Gagal') + '</span>'; return; }
      const on = /connect/i.test(d.device_status || d.status_device || '') && !/disconnect/i.test(d.device_status || d.status_device || '');
      info.innerHTML = '<span class="status-dot ' + (on ? 'on' : 'off') + '"></span> ' + esc([d.name, d.device, d.device_status || d.status_device, d.package ? 'paket ' + d.package : '', d.quota ? 'kuota ' + d.quota : '', d.expired ? 's/d ' + d.expired : ''].filter(Boolean).join(' · '));
      return;
    }
    if (k === 'waTes' || k === 'emTes') {
      const v = $(k === 'waTes' ? '#cfgWaTes' : '#cfgEmTes', box).value.trim();
      if (!v) return toast(k === 'waTes' ? 'Isi nomor WhatsApp tujuan.' : 'Isi alamat email tujuan.', 'warn');
      btnLoading(b, true, 'Mengirim…');
      const r = await api(k === 'waTes' ? 'wa.test' : 'email.test', k === 'waTes' ? { nomor: v } : { email: v }, { tries: 1, timeout: 60000 });
      btnLoading(b, false);
      toast(r.message, r.success ? 'ok' : 'err');
    }
  });
}
async function simpanKonfig(el, btn) {
  const f = formData($('#cfgForm', el));
  if (!/^\d{1,3}(-\d{1,3})?$/.test(String(f.jeda).trim())) return toast('Format jeda: angka (5) atau rentang (3-8).', 'warn');
  if (f.appUrl && !/^https?:\/\//.test(f.appUrl)) return toast('URL portal harus diawali https://', 'warn');
  const body = { waAktif: !!f.waAktif, emailAktif: !!f.emailAktif, batchDefault: Number(f.batchDefault), jeda: String(f.jeda).trim(), deteksiOtomatis: !!f.deteksiOtomatis, namaPengirim: f.namaPengirim, appUrl: f.appUrl.trim(), matriks: NT.mtx };
  btnLoading(btn, true, 'Menyimpan…');
  const r = await api('notif.configSave', body);
  btnLoading(btn, false);
  if (!r.success) return toast(r.message, 'err', 'Gagal menyimpan');
  setCfg(r.data); A.dirty = null; gambarKonfig(el); gambarNtHead(el); toast(r.message, 'ok'); refreshBoot();
}
function editTemplate(el, kode, ubah) {
  const m = NT.mtx[kode];
  const contoh = { nama: 'Muhammad Farhan', token: 'PPDB-2026-482913', link: ((NT.cfg || {}).appUrl || 'https://…/') + '#/status/PPDB-2026-482913', periode: 'PPDB Gelombang I', tahun: '2026/2027', status: 'Diterima', catatan: 'Daftar ulang paling lambat 20 Juli.', jenjang: 'SMP', institusi: ((A.boot || {}).settings || {}).nama_sekolah || 'Sekolah' };
  const dr = drawer({ judul: 'Template: ' + m.label, sub: '<span class="mono">' + esc(kode) + '</span>', wide: false, fokus: false,
    body: '<section class="dsec"><div class="field"><label class="label" for="tSub">Subjek email</label><input class="input" id="tSub" maxlength="200" value="' + esc(m.subjek) + '"></div>' +
      '<div class="field"><label class="label" for="tPes">Isi pesan (WhatsApp &amp; email)</label><textarea class="textarea" id="tPes" rows="10" maxlength="4000">' + esc(m.pesan) + '</textarea>' +
      '<div class="row wrap" style="gap:6px">' + ['nama', 'token', 'link', 'periode', 'tahun', 'status', 'catatan', 'jenjang', 'institusi'].map(v => '<button type="button" class="chip" data-v="' + v + '" style="min-height:30px;padding:3px 10px;font-size:12.5px">{' + v + '}</button>').join('') + '</div></div></section>' +
      '<section class="dsec"><h3>' + ic('eye') + 'Pratinjau dengan data contoh</h3><div class="wa-preview" id="tPrev" style="max-height:none"></div></section>',
    foot: '<button class="btn btn-ghost left" data-t="reset">' + ic('rotate-ccw') + 'Kembalikan bawaan</button><button class="btn btn-soft" data-t="batal">Batal</button><button class="btn btn-gold" data-t="ok">' + ic('check') + 'Terapkan</button>' });
  const sub = $('#tSub', dr.el), pes = $('#tPes', dr.el), upd = () => { $('#tPrev', dr.el).innerHTML = waHtml(isiTemplate(pes.value, contoh)); };
  pes.addEventListener('input', upd); upd();
  dr.body.addEventListener('click', (e) => { const v = e.target.closest('[data-v]'); if (!v) return; const s = pes.selectionStart; pes.setRangeText('{' + v.dataset.v + '}', s, pes.selectionEnd, 'end'); pes.focus(); upd(); });
  $('[data-t=batal]', dr.el).onclick = () => dr.close();
  $('[data-t=reset]', dr.el).onclick = () => { sub.value = m.subjekDefault; pes.value = m.pesanDefault; upd(); };
  $('[data-t=ok]', dr.el).onclick = () => { m.subjek = sub.value.trim() || m.subjekDefault; m.pesan = pes.value.trim() || m.pesanDefault; ubah(); dr.close(true); toast('Template diterapkan. Klik "Simpan Konfigurasi" untuk menyimpan.', 'info'); };
}

// ==========================================================================
//  HALAMAN: CRM KONTAK
// ==========================================================================

const CR = { f: { cari: '', segmen: '', statusWA: '', sumber: '', tag: '', optOut: '', masalah: false, duplikat: false }, halaman: 1, per: 50, data: null, sel: new Set(), stats: null };
regPage('crm', { title: 'CRM Kontak', group: 'Komunikasi', render: renderCrm });

function renderCrm(el, param, baru) {
  if (baru) {
    el.innerHTML = '<div id="crHead"></div><div class="kpis k6" id="crKpi"></div><div class="chips" id="crSeg" style="margin-bottom:14px"></div><div class="panel"><div style="padding:14px 16px;border-bottom:1px solid var(--border)"><div class="toolbar"><div class="input-ic">' + ic('search') + '<input class="input" id="crQ" type="search" placeholder="Cari nama, email, atau nomor WA…" aria-label="Cari kontak"></div>' +
      '<select class="select" id="crWa" aria-label="Status WhatsApp"><option value="">Semua status WA</option><option value="Terdaftar">Terdaftar WA</option><option value="Tidak Terdaftar">Bukan WA</option><option value="Belum">Belum dicek</option></select>' +
      '<select class="select" id="crSrc" aria-label="Sumber"><option value="">Semua sumber</option><option value="pendaftar">Pendaftar</option><option value="staf">Staf</option><option value="manual">Impor manual</option></select>' +
      '<input class="input" id="crTag" placeholder="Tag" style="max-width:150px" aria-label="Filter tag"></div><div id="crBulk" class="bulk" style="margin-top:12px" hidden></div></div><div class="tbl-wrap" id="crTbl"></div><div class="pager" id="crPager"></div></div>';
    pasangCrm(el);
  }
  gambarCrmHead(el);
  CR.stats = CR.stats || cacheGet('crm:stats', true);
  gambarCrmKpi(el);
  swr('crm:stats', 'crm.stats', {}, (d) => { CR.stats = d; gambarCrmKpi(el); }, { userKey: true, fresh: 30000 });
  muatCrm(el);
}
function gambarCrmHead(el) {
  $('#crHead', el).innerHTML = pageHead('CRM Kontak', 'Seluruh kontak orang tua pendaftar &amp; staf dalam satu layar — siap dipakai untuk blast WhatsApp dan tindak lanjut.',
    '<button class="btn btn-soft" data-cr="dup">' + ic('copy') + 'Duplikat</button><button class="btn btn-soft" data-cr="impor">' + ic('upload') + 'Impor</button><button class="btn btn-soft" data-cr="ekspor">' + ic('file-spreadsheet') + 'Ekspor</button><button class="btn btn-navy" data-cr="sync">' + ic('refresh-cw') + 'Sinkron</button>');
}
function gambarCrmKpi(el) {
  const s = CR.stats || {}, f = CR.f;
  const kpi = (lbl, icn, n, sub, key, val) => '<button type="button" class="kpi' + (key && String(f[key]) === String(val) ? ' on-k' : '') + '"' + (key ? ' data-kf="' + key + '" data-kv="' + val + '"' : '') + '><div class="kpi-top"><span class="kpi-lbl">' + lbl + '</span><span class="kpi-ic">' + ic(icn) + '</span></div><div class="kpi-val tabular">' + (CR.stats ? fmtAngka(n) : '–') + '</div><div class="kpi-sub">' + sub + '</div></button>';
  $('#crKpi', el).innerHTML = kpi('Total Kontak', 'contact-round', s.total, '+' + (s.baru7 || 0) + ' dalam 7 hari', '', '') + kpi('Nomor WA Valid', 'phone', s.waValid, (s.belumCekWA || 0) + ' belum dicek', 'statusWA', 'Belum') +
    kpi('Terdaftar WA', 'message-circle', s.terdaftarWA, 'siap menerima pesan', 'statusWA', 'Terdaftar') + kpi('Email Valid', 'mail', s.emailValid, (s.dihubungi30 || 0) + ' dihubungi 30 hari', '', '') +
    kpi('Opt-out', 'bell-off', s.optOut, 'tidak menerima blast', 'optOut', 'YA') + kpi('Perlu Dirapikan', 'triangle-alert', (s.duplikat || 0) + (s.tidakBisa || 0), (s.duplikat || 0) + ' ganda · ' + (s.tidakBisa || 0) + ' tak terjangkau', 'masalah', true);
}
function filterCrm() { const f = CR.f, o = { halaman: CR.halaman, per: CR.per }; Object.keys(f).forEach(k => { if (f[k]) o[k] = f[k]; }); return o; }
function muatCrm(el, force) {
  const body = filterCrm(), key = 'crm:l:' + JSON.stringify(Object.assign({}, body, { cari: '' }));
  if (body.cari) { $('#crTbl', el).style.opacity = .6; return api('crm.list', body).then(r => { $('#crTbl', el).style.opacity = 1; if (r.success) { CR.data = r.data; gambarCrm(el); } else toast(r.message, 'err'); }); }
  return swr(key, 'crm.list', body, (d) => { CR.data = d; gambarCrm(el); }, { userKey: true, fresh: 20000, force, onError: (r) => { $('#crTbl', el).innerHTML = emptyState('circle-alert', 'Gagal memuat kontak', esc(r.message)); } });
}
function gambarCrm(el) {
  const d = CR.data; if (!d) { $('#crTbl', el).innerHTML = '<div class="panel-b stack"><div class="sk" style="height:48px"></div><div class="sk" style="height:48px"></div><div class="sk" style="height:48px"></div></div>'; return; }
  const seg = d.facet.segmen || {}, tot = Object.values(seg).reduce((a, b) => a + b, 0);
  $('#crSeg', el).innerHTML = '<button type="button" class="chip' + (!CR.f.segmen ? ' on' : '') + '" data-seg="">Semua <span class="n">' + fmtAngka(tot) + '</span></button>' + Object.keys(seg).sort().map(s => '<button type="button" class="chip' + (CR.f.segmen === s ? ' on' : '') + '" data-seg="' + esc(s) + '">' + esc(s) + ' <span class="n">' + fmtAngka(seg[s]) + '</span></button>').join('') +
    (CR.f.masalah || CR.f.optOut || CR.f.statusWA ? '<button type="button" class="chip" data-cr="reset">' + ic('x') + 'Hapus filter</button>' : '') +
    '<span class="xs muted" style="margin-left:auto;align-self:center">Sinkron terakhir: ' + (d.syncTerakhir ? esc(sejak(d.syncTerakhir)) : 'dijadwalkan ulang') + '</span>';
  const semua = d.rows.length && d.rows.every(k => CR.sel.has(k.KontakID));
  $('#crTbl', el).innerHTML = !d.rows.length ? emptyState('contact-round', CR.f.cari || CR.f.segmen || CR.f.tag ? 'Tidak ada kontak yang cocok' : 'Belum ada kontak', 'Klik <b>Sinkron</b> untuk menarik kontak dari data pendaftar &amp; pengguna, atau impor dari CSV/Excel.', '<button class="btn btn-navy btn-sm" data-cr="sync">' + ic('refresh-cw') + 'Sinkron sekarang</button>')
    : '<table class="tbl cards"><thead><tr><th style="width:44px"><input type="checkbox" class="chk" id="crAll" aria-label="Pilih semua di halaman ini"' + (semua ? ' checked' : '') + '></th><th>Kontak</th><th>WhatsApp</th><th>Email</th><th>Interaksi</th><th>Tag</th><th></th></tr></thead><tbody>' +
      d.rows.map(k => '<tr class="click' + (CR.sel.has(k.KontakID) ? ' sel' : '') + '" data-kid="' + esc(k.KontakID) + '"><td data-m="chk"><input type="checkbox" class="chk" data-csel="' + esc(k.KontakID) + '" aria-label="Pilih ' + esc(k.Nama) + '"' + (CR.sel.has(k.KontakID) ? ' checked' : '') + '></td>' +
        '<td data-m="main" class="nm"><b>' + esc(k.Nama || '(tanpa nama)') + (k.OptOut === 'YA' ? ' <span class="wa-badge belum">' + ic('bell-off') + 'opt-out</span>' : '') + (k.duplikat ? ' <span class="wa-badge belum">ganda</span>' : '') + '</b><span>' + esc(k.Segmen) + (k.Info && k.Info.Status ? ' · ' + esc(k.Info.Status) : '') + (k.Info && k.Info.jenjang ? ' · ' + esc(k.Info.jenjang) : '') + '<span class="m-only"> · ' + esc(k.NoWA || k.Email || '') + '</span></span></td>' +
        '<td data-m="hide" class="small"><div class="row" style="gap:6px"><span class="mono">' + esc(k.NoWA || '—') + '</span>' + waBadge(k.StatusWA) + '</div></td>' +
        '<td data-m="hide" class="small"><span style="max-width:220px;display:inline-block;overflow:hidden;text-overflow:ellipsis;vertical-align:bottom;white-space:nowrap">' + esc(k.Email || '—') + '</span>' + (k.EmailValid === 'TIDAK' ? ' <span class="wa-badge tidak">tidak valid</span>' : '') + '</td>' +
        '<td data-m="hide" class="small tabular">' + fmtAngka(k.JumlahPesan || 0) + ' pesan<div class="xs muted">' + esc(k.TerakhirDihubungi ? relatif(k.TerakhirDihubungi) : 'belum dihubungi') + '</div></td>' +
        '<td data-m="hide">' + String(k.Tag || '').split(',').map(t => t.trim()).filter(Boolean).slice(0, 3).map(t => '<span class="tchip">' + esc(t) + '</span> ').join('') + '</td>' +
        '<td data-m="end">' + (k.NoWA ? '<a class="btn btn-icon sm btn-ghost" style="color:#128C4A" href="' + esc(waLink(k.NoWA)) + '" target="_blank" rel="noopener" aria-label="Chat WhatsApp ' + esc(k.Nama) + '" data-stop>' + ic('message-circle') + '</a>' : '') + '</td></tr>').join('') + '</tbody></table>';
  const maxHal = Math.max(1, Math.ceil(d.total / d.per));
  $('#crPager', el).innerHTML = d.total ? '<span>Menampilkan ' + ((d.halaman - 1) * d.per + 1) + '–' + Math.min(d.total, d.halaman * d.per) + ' dari ' + fmtAngka(d.total) + ' kontak</span><div class="row"><button type="button" data-chal="' + (d.halaman - 1) + '" aria-label="Sebelumnya"' + (d.halaman <= 1 ? ' disabled' : '') + '>' + ic('chevron-left') + '</button>' +
    halNomor(d.halaman, maxHal).map(n => n === '…' ? '<span class="muted" style="padding:0 4px">…</span>' : '<button type="button" data-chal="' + n + '" class="' + (n === d.halaman ? 'on' : '') + '">' + n + '</button>').join('') + '<button type="button" data-chal="' + (d.halaman + 1) + '" aria-label="Berikutnya"' + (d.halaman >= maxHal ? ' disabled' : '') + '>' + ic('chevron-right') + '</button></div>' : '';
  gambarCrmBulk(el);
}
function gambarCrmBulk(el) {
  const b = $('#crBulk', el), n = CR.sel.size; b.hidden = !n; if (!n) return;
  b.innerHTML = '<span>' + n + ' kontak dipilih</span><button type="button" class="btn btn-sm btn-navy" data-cb="wa">' + ic('send') + 'Blast WA</button><button type="button" class="btn btn-sm btn-soft" data-cb="tag">' + ic('tag') + 'Beri tag</button><button type="button" class="btn btn-sm btn-soft" data-cb="untag">Lepas tag</button>' +
    '<button type="button" class="btn btn-sm btn-soft" data-cb="optout">' + ic('bell-off') + 'Opt-out</button><button type="button" class="btn btn-sm btn-soft" data-cb="optin">Opt-in</button><button type="button" class="btn btn-sm btn-soft" data-cb="resetWA">Cek ulang WA</button>' +
    '<button type="button" class="btn btn-sm btn-danger" data-cb="hapusManual">' + ic('trash-2') + 'Hapus (manual)</button><button type="button" class="btn btn-sm btn-ghost" data-cb="x" style="margin-left:auto">Batal pilih</button>';
}
function pasangCrm(el) {
  const ulang = () => { CR.halaman = 1; CR.sel.clear(); gambarCrmKpi(el); muatCrm(el); };
  $('#crQ', el).addEventListener('input', debounce((e) => { CR.f.cari = e.target.value.trim(); ulang(); }, 300));
  $('#crTag', el).addEventListener('input', debounce((e) => { CR.f.tag = e.target.value.trim(); ulang(); }, 400));
  $('#crWa', el).onchange = (e) => { CR.f.statusWA = e.target.value; ulang(); };
  $('#crSrc', el).onchange = (e) => { CR.f.sumber = e.target.value; ulang(); };
  el.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'crAll') { CR.data.rows.forEach(k => t.checked ? CR.sel.add(k.KontakID) : CR.sel.delete(k.KontakID)); gambarCrm(el); }
    else if (t.dataset.csel) { t.checked ? CR.sel.add(t.dataset.csel) : CR.sel.delete(t.dataset.csel); t.closest('tr').classList.toggle('sel', t.checked); gambarCrmBulk(el); }
  });
  el.addEventListener('click', async (e) => {
    const t = e.target, kf = t.closest('[data-kf]'), seg = t.closest('[data-seg]'), hal = t.closest('[data-chal]'), cr = t.closest('[data-cr]'), cb = t.closest('[data-cb]'), tr = t.closest('tr[data-kid]');
    if (kf) { const k = kf.dataset.kf, v = k === 'masalah' ? true : kf.dataset.kv; CR.f[k] = String(CR.f[k]) === String(v) ? (k === 'masalah' ? false : '') : v; if (k === 'statusWA') $('#crWa', el).value = CR.f.statusWA; ulang(); return; }
    if (seg) { CR.f.segmen = seg.dataset.seg; ulang(); return; }
    if (hal && !hal.disabled) { CR.halaman = Number(hal.dataset.chal); muatCrm(el); $('#crTbl', el).scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    if (cr) return aksiCrm(el, cr.dataset.cr, cr);
    if (cb) return aksiMassalCrm(el, cb.dataset.cb, cb);
    if (tr && !t.closest('td[data-m=chk]') && !t.closest('[data-stop]')) bukaKontak(el, tr.dataset.kid);
  });
}
async function aksiCrm(el, k, btn) {
  if (k === 'reset') { CR.f = { cari: CR.f.cari, segmen: '', statusWA: '', sumber: '', tag: '', optOut: '', masalah: false, duplikat: false }; $('#crWa', el).value = ''; $('#crSrc', el).value = ''; $('#crTag', el).value = ''; CR.halaman = 1; gambarCrmKpi(el); muatCrm(el); return; }
  if (k === 'sync') {
    btnLoading(btn, true, 'Sinkron…');
    const r = await api('crm.sync', {}, { timeout: 120000 });
    btnLoading(btn, false);
    if (!r.success) return toast(r.message, 'err');
    toast(r.message, 'ok');
    swr('crm:stats', 'crm.stats', {}, (d) => { CR.stats = d; gambarCrmKpi(el); }, { userKey: true, force: true });
    muatCrm(el, true); return;
  }
  if (k === 'ekspor') {
    btnLoading(btn, true, 'Menyiapkan…');
    try {
      const [r, X] = await Promise.all([api('crm.export', Object.assign(filterCrm(), { halaman: 1 })), loadXLSX()]);
      if (!r.success) throw new Error(r.message);
      const ws = X.utils.aoa_to_sheet([r.data.kolom].concat(r.data.rows));
      ws['!cols'] = r.data.kolom.map(c => ({ wch: Math.max(12, c.length + 4) }));
      const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Kontak');
      X.writeFile(wb, 'CRM-Kontak-' + new Date().toISOString().slice(0, 10) + '.xlsx');
      toast(r.data.rows.length + ' kontak diekspor.', 'ok');
    } catch (e) { toast(e.message || 'Ekspor gagal.', 'err'); }
    finally { btnLoading(btn, false); }
    return;
  }
  if (k === 'impor') return imporKontak(el);
  if (k === 'dup') return dialogDuplikat(el);
}
async function aksiMassalCrm(el, k, btn) {
  const ids = [...CR.sel];
  if (k === 'x') { CR.sel.clear(); gambarCrm(el); return; }
  if (k === 'wa') {
    const rows = (CR.data.rows || []).filter(x => CR.sel.has(x.KontakID) && x.OptOut !== 'YA');
    if (ids.length > rows.length && rows.length < ids.length) toast('Kontak opt-out & kontak di halaman lain tidak ikut. Gunakan filter Segmen/Tag di halaman Blast untuk jumlah besar.', 'info');
    A.blastPre = { judul: 'Kontak CRM terpilih (' + rows.length + ')', rows: rows.map(x => ({ id: x.KontakID, nama: x.Nama, hp: x.NoWA, statusWA: x.StatusWA || '', vars: { token: (x.Info || {}).token || '', jenjang: (x.Info || {}).jenjang || '', status: (x.Info || {}).Status || '' } })) };
    go('notifikasi', 'blast'); return;
  }
  let nilai = '';
  if (k === 'tag' || k === 'untag') { nilai = await promptDlg({ title: k === 'tag' ? 'Beri tag' : 'Lepas tag', body: ids.length + ' kontak terpilih.', label: 'Nama tag', ph: 'mis. alumni, open-house-2026', ok: k === 'tag' ? 'Beri tag' : 'Lepas tag', maks: 60 }); if (!nilai) return; }
  if (k === 'hapusManual' && !(await confirmDlg({ title: 'Hapus kontak manual?', body: 'Hanya kontak hasil impor manual yang dihapus. Kontak dari data pendaftar/pengguna tetap ada.', ok: 'Hapus', danger: true }))) return;
  btnLoading(btn, true, '');
  const r = await api('crm.bulk', { ids, aksi: k, nilai });
  btnLoading(btn, false);
  if (!r.success) return toast(r.message, 'err');
  toast(r.message, 'ok'); CR.sel.clear();
  muatCrm(el, true); swr('crm:stats', 'crm.stats', {}, (d) => { CR.stats = d; gambarCrmKpi(el); }, { userKey: true, force: true });
}
function bukaKontak(el, kid) {
  const k0 = (CR.data.rows || []).find(x => x.KontakID === kid) || {};
  let dirty = false;
  const dr = drawer({ judul: k0.Nama || 'Kontak', sub: esc(k0.Segmen || '') + ' · sumber ' + esc(k0.Sumber || ''), wide: true, fokus: false,
    body: '<div class="det-grid"><div class="stack" id="ktL" style="gap:16px;min-width:0"><div class="sk" style="height:300px"></div></div><div class="stack" id="ktR" style="gap:16px;min-width:0"><div class="sk" style="height:300px"></div></div></div>',
    foot: (k0.NoWA ? '<a class="btn btn-wa left" target="_blank" rel="noopener" href="' + esc(waLink(k0.NoWA)) + '">' + ic('message-circle') + 'Chat WhatsApp</a>' : '') + '<button class="btn btn-soft" data-k="tutup">Tutup</button><button class="btn btn-gold" data-k="simpan">' + ic('save') + 'Simpan Kontak</button>',
    cekTutup: () => dirty ? confirmDlg({ title: 'Buang perubahan?', body: 'Perubahan kontak belum disimpan.', ok: 'Buang', danger: true }) : Promise.resolve(true) });
  $('[data-k=tutup]', dr.el).onclick = () => dr.close();
  const gambar = (d) => {
    const k = d.kontak, info = k.Info || {}, kiri = !dirty || !$('#ktForm', dr.el);
    if (kiri) $('#ktL', dr.el).innerHTML = '<section class="dsec"><h3>' + ic('contact-round') + 'Data Kontak</h3><form id="ktForm" class="form-grid" novalidate>' +
      '<div class="field full"><label class="label" for="kt_n">Nama</label><input class="input" id="kt_n" name="Nama" maxlength="150" value="' + esc(k.Nama) + '"></div>' +
      '<div class="field"><label class="label" for="kt_w">Nomor WhatsApp</label><input class="input" id="kt_w" name="NoWA" inputmode="tel" value="' + esc(k.NoWA) + '"><p class="help">' + (waBadge(k.StatusWA) || 'Belum dicek') + '</p></div>' +
      '<div class="field"><label class="label" for="kt_e">Email</label><input class="input" id="kt_e" name="Email" type="email" value="' + esc(k.Email) + '"' + (k.Sumber === 'staf' ? ' readonly title="Email staf adalah identitas login"' : '') + '></div>' +
      '<div class="field full"><label class="label" for="kt_t">Tag <span class="xs muted">pisahkan dengan koma</span></label><input class="input" id="kt_t" name="Tag" value="' + esc(k.Tag) + '"></div>' +
      '<div class="field full"><label class="label" for="kt_c">Catatan internal</label><textarea class="textarea" id="kt_c" name="Catatan" rows="3" maxlength="2000">' + esc(k.Catatan) + '</textarea></div>' +
      '<div class="field full"><div class="row between"><div><b style="color:var(--heading)">Opt-out (berhenti berlangganan)</b><p class="help">Kontak tidak ikut blast. Notifikasi status pendaftaran tetap dikirim.</p></div>' + sw('OptOut', k.OptOut === 'YA', '', 'aria-label="Opt-out"') + '</div></div></form>' +
      (k.Sumber !== 'manual' ? '<p class="xs muted">' + ic('refresh-cw') + ' Perubahan Nama/Email/WA ditulis balik ke data ' + (k.Sumber === 'pendaftar' ? 'pendaftar' : 'pengguna') + ' (satu sumber kebenaran).</p>' : '') + '</section>' +
      (Object.keys(info).length ? '<section class="dsec"><h3>' + ic('info') + 'Info Sumber' + (k.Sumber === 'pendaftar' ? '<a class="xs" href="#/pendaftar/' + encodeURIComponent(k.RefID) + '" data-k="pdf">Buka pendaftar →</a>' : '') + '</h3><div class="kvs">' + Object.keys(info).filter(x => info[x] !== '' && info[x] != null).map(x => '<div><span>' + esc(x.replace(/_/g, ' ')) + '</span><b>' + esc(x === 'periode_id' ? ((periodeById(info[x]) || {}).nama_periode || info[x]) : info[x]) + '</b></div>').join('') + '</div></section>' : '');
    $('#ktR', dr.el).innerHTML = '<section class="dsec"><h3>' + ic('message-square-plus') + 'Catat Interaksi</h3><div class="form-grid" style="gap:10px"><select class="select sm" id="itK" aria-label="Kanal">' + ['Telepon', 'WhatsApp', 'Email', 'Tatap muka', 'Catatan'].map(x => '<option>' + x + '</option>').join('') + '</select><select class="select sm" id="itA" aria-label="Arah"><option>Keluar</option><option>Masuk</option></select>' +
      '<textarea class="textarea full" id="itR" rows="2" maxlength="1500" placeholder="Ringkasan, mis. Orang tua menanyakan jadwal tes." aria-label="Ringkasan interaksi"></textarea></div><button type="button" class="btn btn-sm btn-navy" id="itBtn" style="align-self:flex-end">' + ic('plus') + 'Catat</button></section>' +
      '<section class="dsec"><h3>' + ic('history') + 'Riwayat <span class="xs">' + fmtAngka(k.JumlahPesan || 0) + ' pesan terkirim</span></h3>' + (d.timeline.length ? '<div class="tl-mini">' + d.timeline.map(x => '<div class="it"><span class="dt"' + (x.status === 'Gagal' ? ' style="background:var(--st-tol-bg);color:var(--danger)"' : '') + '>' + ic(x.jenis === 'interaksi' ? 'user-round' : x.kanal === 'WA' ? 'message-circle' : 'mail') + '</span><div class="grow"><b class="small" style="color:var(--heading);display:block">' + esc(x.jenis === 'interaksi' ? x.kanal + ' · ' + (x.arah || '') : (x.kanal === 'WA' ? 'WhatsApp' : 'Email') + ' · ' + (x.status || '')) + '</b><span class="xs muted">' + esc(x.ringkasan) + '</span><div class="xs muted">' + esc(fmtWaktu(x.waktu)) + (x.oleh ? ' · ' + esc(x.oleh) : '') + '</div></div></div>').join('') + '</div>' : '<p class="small muted">Belum ada pesan atau interaksi.</p>') + '</section>';
    const form = $('#ktForm', dr.el); if (kiri) form.addEventListener('input', () => { dirty = true; });
    const pdf = $('[data-k=pdf]', dr.el); if (pdf) pdf.onclick = (e) => { e.preventDefault(); if (info.periode_id) A.periodeId = info.periode_id; dirty = false; dr.close(true); go('pendaftar', encodeURIComponent(k.RefID)); };
    $('#itBtn', dr.el).onclick = async (e) => {
      const ring = $('#itR', dr.el).value.trim(); if (!ring) return toast('Isi ringkasan interaksi.', 'warn');
      btnLoading(e.currentTarget, true, '');
      const r = await api('crm.interaksi', { kontakId: kid, kanal: $('#itK', dr.el).value, arah: $('#itA', dr.el).value, ringkasan: ring });
      btnLoading(e.currentTarget, false);
      if (!r.success) return toast(r.message, 'err');
      toast(r.message, 'ok'); muat(true);
    };
    $('[data-k=simpan]', dr.el).onclick = async (e) => {
      const f = formData(form);
      const kontak = { KontakID: kid, Nama: f.Nama.trim(), NoWA: f.NoWA.trim(), Tag: f.Tag, Catatan: f.Catatan, OptOut: f.OptOut ? 'YA' : 'TIDAK' };
      if (k.Sumber !== 'staf') kontak.Email = f.Email.trim();
      if (kontak.NoWA && !/^08\d{8,12}$/.test(hp08(kontak.NoWA))) return toast('Nomor WhatsApp tidak valid (contoh 0812xxxxxxxx).', 'warn');
      btnLoading(e.currentTarget, true, 'Menyimpan…');
      const r = await api('crm.save', { kontak });
      btnLoading(e.currentTarget, false);
      if (!r.success) return toast(r.message, 'err');
      dirty = false; toast(r.message, 'ok'); dr.close(true); muatCrm(el, true);
      if (k.Sumber === 'pendaftar') { cacheDel('pdet:' + k.RefID, true); cacheDel('pdf:', true, true); }
    };
  };
  const muat = (force) => swr('crm:d:' + kid, 'crm.detail', { kontakId: kid }, gambar, { userKey: true, fresh: 15000, force, onError: (r) => { $('#ktL', dr.el).innerHTML = emptyState('circle-alert', 'Gagal memuat', esc(r.message)); } });
  muat();
}
function imporKontak(el) {
  let rows = [];
  const d = openDialog('<div class="row between"><h3 class="h-card">Impor Kontak</h3><button class="btn btn-icon sm btn-ghost" data-x aria-label="Tutup">' + ic('x') + '</button></div>' +
    '<p class="small muted">Unggah CSV atau Excel dengan kolom <b>nama</b>, <b>wa</b>, <b>email</b>, <b>tag</b>, <b>segmen</b> (header bebas — dipetakan otomatis). Nomor/email yang sudah ada dilewati.</p>' +
    '<div class="row wrap" style="gap:8px"><label class="btn btn-navy" style="cursor:pointer">' + ic('upload') + 'Pilih berkas<input type="file" id="imF" accept=".csv,.xlsx,.xls" hidden></label><button type="button" class="btn btn-ghost" data-tpl>' + ic('download') + 'Unduh templat CSV</button></div>' +
    '<div id="imInfo"></div><div class="dialog-actions"><button class="btn btn-soft" data-x>Batal</button><button class="btn btn-gold" data-ok disabled>' + ic('upload') + 'Impor</button></div>', { size: 'wide' });
  $$('[data-x]', d.el).forEach(b => b.onclick = () => d.close());
  $('[data-tpl]', d.el).onclick = () => unduh('templat-kontak.csv', new Blob(['﻿nama,wa,email,tag,segmen\nIbu Siti Aminah,081234567890,siti@example.com,open-house,Calon\n'], { type: 'text/csv' }));
  $('#imF', d.el).onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const X = await loadXLSX(), wb = X.read(await f.arrayBuffer(), { type: 'array', raw: true });
      const data = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: true });
      const peta = (h) => { h = String(h).toLowerCase(); return /\b(nama|name)\b/.test(h) ? 'nama' : /\b(wa|whatsapp|hp|telp|telepon|phone|ponsel|handphone)\b/.test(h) ? 'wa' : /mail/.test(h) ? 'email' : /\b(tag|label)\b/.test(h) ? 'tag' : /\b(segmen|kelompok|grup|group)\b/.test(h) ? 'segmen' : ''; };
      rows = data.map(r => { const o = {}; Object.keys(r).forEach(h => { const k = peta(h); if (k && !o[k]) o[k] = String(r[h]).trim(); }); return o; }).filter(o => o.nama || o.wa || o.email);
      const head = Object.keys(data[0] || {});
      const r = await api('crm.import', { rows, dryRun: true });
      $('#imInfo', d.el).innerHTML = '<div class="info-box">' + ic('file-check') + '<div class="small"><b>' + esc(f.name) + '</b> · ' + rows.length + ' baris terbaca. Kolom: ' + head.map(h => esc(h) + (peta(h) ? ' → <b>' + peta(h) + '</b>' : ' (diabaikan)')).join(', ') + '<br>' + esc(r.success ? r.message : r.message) + '</div></div>';
      $('[data-ok]', d.el).disabled = !(r.success && r.data.ditambah);
    } catch (x) { toast('Berkas tidak bisa dibaca: ' + x.message, 'err'); }
  };
  $('[data-ok]', d.el).onclick = async (e) => {
    btnLoading(e.currentTarget, true, 'Mengimpor…');
    const r = await api('crm.import', { rows });
    btnLoading(e.currentTarget, false);
    if (!r.success) return toast(r.message, 'err');
    d.close(); toast(r.message, 'ok'); muatCrm(el, true); swr('crm:stats', 'crm.stats', {}, (x) => { CR.stats = x; gambarCrmKpi(el); }, { userKey: true, force: true });
  };
}
async function dialogDuplikat(el) {
  const d = openDialog('<div class="row between"><h3 class="h-card">Kontak Ganda</h3><button class="btn btn-icon sm btn-ghost" data-x aria-label="Tutup">' + ic('x') + '</button></div><p class="small muted">Kontak dengan nomor WA atau email yang sama. Pilih kontak utama lalu gabungkan — tag, catatan, dan jumlah pesan disatukan.</p><div id="dpBox" class="stack" style="gap:12px"><div class="sk" style="height:80px"></div></div>', { size: 'wide' });
  $('[data-x]', d.el).onclick = () => d.close();
  const muat = async () => {
    const r = await api('crm.duplikat', {});
    const box = $('#dpBox', d.el); if (!box) return;
    if (!r.success) { box.innerHTML = '<p class="small" style="color:var(--danger)">' + esc(r.message) + '</p>'; return; }
    box.innerHTML = r.data.length ? r.data.map((g, gi) => '<div class="dsec" data-g="' + gi + '" style="padding:14px;gap:10px"><b class="small" style="color:var(--heading)">' + esc(g.kunci) + '</b>' + g.kontak.map((k, i) => '<label class="row small" style="gap:10px"><input type="radio" name="u' + gi + '" value="' + esc(k.KontakID) + '"' + (i === 0 ? ' checked' : '') + '><span class="grow"><b>' + esc(k.Nama || '(tanpa nama)') + '</b> <span class="muted">· ' + esc(k.Segmen) + ' · ' + esc(k.Sumber) + ' · ' + (k.JumlahPesan || 0) + ' pesan</span></span></label>').join('') +
      '<button type="button" class="btn btn-sm btn-navy" data-merge="' + gi + '" style="align-self:flex-end">' + ic('merge') + 'Gabungkan ke yang dipilih</button></div>').join('') : emptyState('badge-check', 'Tidak ada kontak ganda', 'Semua kontak sudah rapi.');
    box.onclick = async (e) => {
      const b = e.target.closest('[data-merge]'); if (!b) return;
      const g = r.data[Number(b.dataset.merge)], utama = $('[name=u' + b.dataset.merge + ']:checked', box).value;
      btnLoading(b, true, 'Menggabung…');
      const x = await api('crm.merge', { utama, gabung: g.kontak.map(k => k.KontakID).filter(id => id !== utama) });
      btnLoading(b, false);
      if (!x.success) return toast(x.message, 'err');
      toast(x.message, 'ok'); muat(); muatCrm(el, true);
    };
  };
  muat();
}
