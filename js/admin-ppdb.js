/* ==========================================================================
   admin-ppdb.js — Periode Pendaftaran, Form Builder (seret-lepas) dan
   Data Pendaftar (filter, aksi massal, detail, verifikasi, berkas privat).
   ========================================================================== */
'use strict';

const ST_PERIODE = { BUKA: ['st-Diterima', 'Dibuka'], TUTUP: ['st-Ditolak', 'Ditutup manual'], BELUM: ['st-Diverifikasi', 'Belum dibuka'], BERAKHIR: ['st-Baru', 'Berakhir'], PENUH: ['st-Cadangan', 'Kuota penuh'] };
const ST_DESK = { Baru: 'Belum ditinjau panitia.', Diverifikasi: 'Berkas lengkap & valid, lanjut ke tahap seleksi.', Diterima: 'Lulus seleksi, lanjut daftar ulang.', Cadangan: 'Menunggu kuota tersedia.', Ditolak: 'Tidak memenuhi syarat / tidak lulus.' };
const PERAN_LABEL = { nama: 'Nama siswa', email: 'Email', wa: 'Nomor WA', jenjang: 'Jenjang', jalur: 'Jalur', nisn: 'NISN' };

function badgePeriode(st) { const x = ST_PERIODE[st] || ['st-Baru', st || '—']; return '<span class="badge ' + x[0] + '">' + esc(x[1]) + '</span>'; }
function setPeriodes(list) {
  if (!A.boot) A.boot = {};
  A.boot.periodes = list;
  const akt = list.find(p => p.aktif); A.boot.periodeAktifId = akt ? akt.id : '';
  cacheSet('adm:boot', A.boot, true); seedDariBoot(); Bus.emit('periodes', list);
}
/** Pratinjau gaya WhatsApp: *tebal*, _miring_, ~coret~ (aman: di-escape dulu). */
function waHtml(t) { return esc(t).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/(^|\s)_([^_\n]+)_(?=\s|$)/g, '$1<i>$2</i>').replace(/~([^~\n]+)~/g, '<s>$1</s>'); }
/** Isi {placeholder} — sama dengan isiTemplate_ di server. */
function isiTemplate(t, v) { return String(t || '').replace(/\{(\w+)\}/g, (m, k) => v[k] != null ? v[k] : m); }
function promptDlg(o) {
  return new Promise(res => {
    let selesai = false;
    const d = openDialog('<h3 class="h-card">' + esc(o.title) + '</h3>' + (o.body ? '<p class="small muted">' + esc(o.body) + '</p>' : '') +
      '<div class="field"><label class="label" for="pdlg">' + esc(o.label || '') + '</label>' + (o.area ? '<textarea class="textarea" id="pdlg" rows="' + (o.rows || 6) + '" placeholder="' + esc(o.ph || '') + '">' + esc(o.value || '') + '</textarea>' : '<input class="input" id="pdlg" value="' + esc(o.value || '') + '" placeholder="' + esc(o.ph || '') + '" maxlength="' + (o.maks || 120) + '">') + '</div>' +
      '<div class="dialog-actions"><button class="btn btn-soft" data-x>Batal</button><button class="btn btn-navy" data-ok>' + esc(o.ok || 'Simpan') + '</button></div>', { onClose: () => { if (!selesai) res(null); } });
    const inp = $('#pdlg', d.el);
    setTimeout(() => { inp.focus(); if (inp.select) inp.select(); }, 40);
    const ok = () => { const v = inp.value.trim(); if (!v && !o.bolehKosong) { inp.focus(); return; } selesai = true; d.close(); res(v); };
    $('[data-x]', d.el).onclick = () => d.close();
    $('[data-ok]', d.el).onclick = ok;
    if (!o.area) inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } });
  });
}
function isoHari(tambah) { const d = new Date(Date.now() + tambah * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function tahunAjaranDefault() { const d = new Date(), y = d.getMonth() >= 6 ? d.getFullYear() + 1 : d.getFullYear(); return y + '/' + (y + 1); }

// ==========================================================================
//  HALAMAN: PERIODE PENDAFTARAN
// ==========================================================================

regPage('periode', { title: 'Periode Pendaftaran', group: 'PPDB Online', render: renderPeriode });

function renderPeriode(el, param, baru) {
  if (baru) {
    el.innerHTML = pageHead('Periode Pendaftaran', 'Atur gelombang PPDB: jadwal buka–tutup, kuota, dan alur seleksi yang tampil di portal.', '<button class="btn btn-gold" data-pr="add">' + ic('plus') + 'Periode Baru</button>') + '<div id="prBody"></div>';
    el.addEventListener('click', (e) => onPeriodeClick(e, el));
    el.addEventListener('change', (e) => { const t = e.target.closest('[data-pr-kunci]'); if (t) kunciPeriode(t.dataset.prKunci, t.checked, t); });
    Bus.on('periodes', () => { if (A.cur === 'periode') gambarPeriode(el); });
    Bus.on('boot', () => { if (A.cur === 'periode') gambarPeriode(el); });
  }
  gambarPeriode(el);
  swr('periode:list', 'periode.list', {}, (d, dariCache) => { if (!dariCache) setPeriodes(d); }, { userKey: true, fresh: 20000 });
}
function gambarPeriode(el) {
  const ps = (A.boot && A.boot.periodes) || [], box = $('#prBody', el);
  if (!ps.length) { box.innerHTML = '<div class="panel">' + emptyState('calendar-plus', 'Belum ada periode', 'Buat periode pertama untuk membuka formulir pendaftaran di portal.', '<button class="btn btn-gold btn-sm" data-pr="add">' + ic('plus') + 'Buat periode</button>') + '</div>'; return; }
  box.innerHTML = '<div class="pr-grid">' + ps.map(p => {
    const pct = p.kuota ? Math.min(100, p.terisi * 100 / p.kuota) : 0;
    return '<article class="panel pr-card' + (p.aktif ? ' aktif' : '') + '" data-id="' + esc(p.id) + '"><div class="panel-b stack" style="gap:14px">' +
      '<div class="row wrap" style="gap:8px">' + badgePeriode(p.status) + (p.aktif ? '<span class="badge b-gold nodot">' + ic('star') + 'Tampil di portal</span>' : '') + (p.is_dummy ? '<span class="badge b-soft nodot" title="Data contoh">Contoh</span>' : '') + '</div>' +
      '<div><h2 style="font-size:19px;line-height:1.3">' + esc(p.nama_periode) + '</h2><p class="small muted">Tahun ajaran ' + esc(p.tahun_ajaran || '—') + '</p></div>' +
      '<div class="kvs"><div><span>Dibuka</span><b>' + esc(fmtTgl(p.tanggal_buka, true)) + '</b></div><div><span>Ditutup</span><b>' + esc(fmtTgl(p.tanggal_tutup, true)) + '</b></div></div>' +
      '<div><div class="row between small"><b>Kuota terisi</b><span class="muted tabular">' + fmtAngka(p.terisi) + ' / ' + (p.kuota ? fmtAngka(p.kuota) : '∞') + '</span></div><div class="bar-prog mt-8"><i style="width:' + pct + '%"></i></div></div>' +
      '<p class="xs muted">' + ic('list-checks') + ' ' + p.alur.length + ' tahap alur seleksi' + (p.status === 'BUKA' ? ' · sisa ' + esc(sisaWaktu(p)) : '') + '</p>' +
      '<div class="row between" style="padding-top:12px;border-top:1px solid var(--border)"><div><b class="small" style="color:var(--heading)">Penerimaan dibuka</b><p class="xs muted">Saklar darurat buka/tutup formulir.</p></div>' + sw('k_' + p.id, p.status_manual === 'BUKA', '', 'data-pr-kunci="' + esc(p.id) + '" aria-label="Penerimaan ' + esc(p.nama_periode) + ' dibuka"') + '</div>' +
      '<div class="row wrap" style="gap:8px">' + (p.aktif ? '' : '<button class="btn btn-sm btn-navy" data-pr="aktif">' + ic('star') + 'Jadikan Aktif</button>') +
      '<button class="btn btn-sm btn-soft" data-pr="edit">' + ic('pencil') + 'Ubah</button><button class="btn btn-sm btn-soft" data-pr="form">' + ic('blocks') + 'Formulir</button><button class="btn btn-sm btn-soft" data-pr="pdf">' + ic('users') + 'Pendaftar</button>' +
      '<button class="btn btn-icon sm btn-ghost" data-pr="del" aria-label="Hapus periode" style="color:var(--danger);margin-left:auto">' + ic('trash-2') + '</button></div></div></article>';
  }).join('') + '</div><p class="xs muted mt-16">' + ic('info') + ' Hanya satu periode <b>aktif</b> yang tampil di portal publik. Formulir otomatis tertutup saat tanggal tutup terlewati atau kuota penuh.</p>';
}
async function onPeriodeClick(e, el) {
  const b = e.target.closest('[data-pr]'); if (!b) return;
  const id = b.closest('[data-id]') && b.closest('[data-id]').dataset.id, p = periodeById(id);
  const k = b.dataset.pr;
  if (k === 'add') bukaPeriode(null);
  else if (k === 'edit') bukaPeriode(p);
  else if (k === 'form') { A.periodeId = id; go('form'); }
  else if (k === 'pdf') { A.periodeId = id; go('pendaftar'); }
  else if (k === 'aktif') {
    if (!(await confirmDlg({ title: 'Jadikan periode aktif?', body: '"' + p.nama_periode + '" akan tampil di portal publik menggantikan periode aktif sebelumnya.', ok: 'Jadikan aktif', icon: 'star' }))) return;
    btnLoading(b, true, 'Memproses…');
    const r = await api('periode.setAktif', { id });
    btnLoading(b, false);
    if (!r.success) return toast(r.message, 'err');
    A.periodeId = id; setPeriodes(r.data); toast(r.message, 'ok'); refreshBoot();
  } else if (k === 'del') {
    if (p.terisi) return toast('Periode ini sudah memiliki pendaftar. Tutup periode alih-alih menghapus.', 'warn');
    if (!(await confirmDlg({ title: 'Hapus periode?', body: '"' + p.nama_periode + '" beserta formulirnya akan dihapus permanen.', ok: 'Hapus', danger: true }))) return;
    const r = await api('periode.delete', { id });
    if (!r.success) return toast(r.message, 'err');
    setPeriodes(r.data); toast(r.message, 'ok');
  }
}
async function kunciPeriode(id, buka, input) {
  const ps = A.boot.periodes || [], lama = JSON.parse(JSON.stringify(ps)), p = ps.find(x => x.id === id);
  p.status_manual = buka ? 'BUKA' : 'TUTUP'; if (!buka) p.status = 'TUTUP';
  setPeriodes(ps);
  const r = await api('periode.status', { id, status_manual: buka ? 'BUKA' : 'TUTUP' });
  if (r.success) { setPeriodes(r.data); toast(r.message, 'ok'); } else { setPeriodes(lama); toast(r.message, 'err'); }
}
const ALUR_DEFAULT = [
  { judul: 'Pendaftaran Online', deskripsi: 'Isi formulir dan unggah berkas melalui portal.', tanggal: '' },
  { judul: 'Verifikasi Berkas', deskripsi: 'Panitia memeriksa kelengkapan dan keabsahan dokumen.', tanggal: '' },
  { judul: 'Tes & Wawancara', deskripsi: 'Observasi/tes sesuai jenjang yang dipilih.', tanggal: '' },
  { judul: 'Pengumuman Hasil', deskripsi: 'Hasil seleksi diumumkan via portal, WhatsApp, dan email.', tanggal: '' },
  { judul: 'Daftar Ulang', deskripsi: 'Melengkapi administrasi bagi calon siswa yang diterima.', tanggal: '' }
];
function alurRow(a) {
  return '<div class="alur-row"><span class="alur-n"></span><div class="grow alur-in"><input class="input sm" data-al="j" maxlength="80" placeholder="Judul tahap, mis. Verifikasi Berkas" value="' + esc(a.judul) + '" aria-label="Judul tahap">' +
    '<input class="input sm" data-al="t" maxlength="60" placeholder="Jadwal, mis. 1–15 Juli" value="' + esc(a.tanggal) + '" aria-label="Jadwal tahap">' +
    '<input class="input sm full" data-al="d" maxlength="200" placeholder="Keterangan singkat" value="' + esc(a.deskripsi) + '" aria-label="Keterangan tahap"></div>' +
    '<div class="stack" style="gap:2px"><button type="button" class="btn btn-icon sm btn-ghost" data-al-up aria-label="Naikkan tahap">' + ic('chevron-up') + '</button><button type="button" class="btn btn-icon sm btn-ghost" data-al-del aria-label="Hapus tahap" style="color:var(--danger)">' + ic('x') + '</button></div></div>';
}
function bukaPeriode(p) {
  const baruP = !p, ps = (A.boot && A.boot.periodes) || [];
  p = p || { nama_periode: '', tahun_ajaran: tahunAjaranDefault(), tanggal_buka: isoHari(0), tanggal_tutup: isoHari(60), kuota: 0, status_manual: 'BUKA', alur: ALUR_DEFAULT, keterangan: '' };
  let dirty = false;
  const f = (label, html, full, help) => '<div class="field' + (full ? ' full' : '') + '"><span class="label">' + label + '</span>' + html + (help ? '<p class="help">' + help + '</p>' : '') + '</div>';
  const dr = drawer({
    judul: baruP ? 'Periode Baru' : 'Ubah Periode', sub: baruP ? 'Gelombang pendaftaran baru' : '<span class="mono">' + esc(p.id) + '</span>',
    body: '<form id="prForm" class="stack" style="gap:18px" novalidate><section class="dsec"><h3>' + ic('calendar-range') + 'Informasi Periode</h3><div class="form-grid">' +
      f('Nama periode <span class="req">*</span>', '<input class="input" name="nama_periode" maxlength="120" placeholder="PPDB 2027/2028 Gelombang I" value="' + esc(p.nama_periode) + '" aria-label="Nama periode">', true) +
      f('Tahun ajaran', '<input class="input" name="tahun_ajaran" maxlength="20" placeholder="2027/2028" value="' + esc(p.tahun_ajaran) + '" aria-label="Tahun ajaran">') +
      f('Kuota kursi', '<input class="input tabular" name="kuota" type="number" min="0" step="1" value="' + esc(p.kuota || 0) + '" aria-label="Kuota">', false, '0 = tanpa batas. Pendaftar berstatus Ditolak tidak dihitung.') +
      f('Tanggal buka <span class="req">*</span>', '<input class="input" type="date" name="tanggal_buka" value="' + esc(String(p.tanggal_buka || '').slice(0, 10)) + '" aria-label="Tanggal buka">') +
      f('Tanggal tutup <span class="req">*</span>', '<input class="input" type="date" name="tanggal_tutup" value="' + esc(String(p.tanggal_tutup || '').slice(0, 10)) + '" aria-label="Tanggal tutup">') +
      '<div class="field full"><div class="row between"><div><b style="color:var(--heading)">Penerimaan dibuka</b><p class="help">Matikan untuk menutup formulir seketika tanpa mengubah jadwal.</p></div>' + sw('status_manual', p.status_manual !== 'TUTUP', '', 'aria-label="Penerimaan dibuka"') + '</div></div>' +
      f('Keterangan internal', '<textarea class="textarea" name="keterangan" rows="2" maxlength="1000" aria-label="Keterangan">' + esc(p.keterangan) + '</textarea>', true) + '</div></section>' +
      '<section class="dsec"><h3>' + ic('list-checks') + 'Alur Seleksi <span class="xs">tampil di portal &amp; cek status</span></h3><div id="prAlur" class="stack" style="gap:10px">' + (p.alur || []).map(alurRow).join('') + '</div>' +
      '<button type="button" class="btn btn-soft btn-sm" id="prAlurAdd" style="align-self:flex-start">' + ic('plus') + 'Tambah tahap</button></section>' +
      (baruP && ps.length ? '<section class="dsec"><h3>' + ic('copy') + 'Formulir Pendaftaran</h3><div class="field"><label class="label" for="prSalin">Salin pertanyaan dari periode</label><select class="select" id="prSalin" name="salinFormDari"><option value="">— Mulai dari formulir kosong —</option>' +
        ps.map(x => '<option value="' + esc(x.id) + '"' + (x.aktif ? ' selected' : '') + '>' + esc(x.nama_periode) + '</option>').join('') + '</select><p class="help">Pertanyaan bisa diubah kapan saja di Form Builder.</p></div></section>' : '') + '</form>',
    foot: '<button class="btn btn-soft" data-pe="batal">Batal</button><button class="btn btn-gold" data-pe="simpan">' + ic('save') + 'Simpan Periode</button>',
    cekTutup: () => dirty ? confirmDlg({ title: 'Buang perubahan?', body: 'Perubahan periode belum disimpan.', ok: 'Buang', danger: true }) : Promise.resolve(true)
  });
  const form = $('#prForm', dr.el), alur = $('#prAlur', dr.el);
  const nomori = () => $$('.alur-n', alur).forEach((n, i) => n.textContent = i + 1);
  nomori();
  form.addEventListener('input', () => { dirty = true; });
  $('#prAlurAdd', dr.el).onclick = () => { alur.insertAdjacentHTML('beforeend', alurRow({ judul: '', deskripsi: '', tanggal: '' })); nomori(); dirty = true; $('.alur-row:last-child [data-al=j]', alur).focus(); };
  alur.addEventListener('click', (e) => {
    const row = e.target.closest('.alur-row'); if (!row) return;
    if (e.target.closest('[data-al-del]')) { row.remove(); dirty = true; }
    else if (e.target.closest('[data-al-up]') && row.previousElementSibling) { row.parentNode.insertBefore(row, row.previousElementSibling); dirty = true; }
    nomori();
  });
  $('[data-pe=batal]', dr.el).onclick = () => dr.close();
  $('[data-pe=simpan]', dr.el).onclick = async (e) => {
    const d = formData(form), btn = e.currentTarget;
    const bersih = (s) => String(s || '').replace(/[|\r\n]+/g, ' ').trim();
    const tahap = $$('.alur-row', alur).map(r => ({ j: bersih($('[data-al=j]', r).value), d: bersih($('[data-al=d]', r).value), t: bersih($('[data-al=t]', r).value) })).filter(x => x.j);
    if (!d.nama_periode.trim()) { toast('Nama periode wajib diisi.', 'warn'); return $('[name=nama_periode]', form).focus(); }
    if (!d.tanggal_buka || !d.tanggal_tutup) return toast('Tanggal buka & tutup wajib diisi.', 'warn');
    if (d.tanggal_tutup < d.tanggal_buka) return toast('Tanggal tutup tidak boleh sebelum tanggal buka.', 'warn');
    const periode = { id: p.id || '', nama_periode: d.nama_periode.trim(), tahun_ajaran: d.tahun_ajaran.trim(), tanggal_buka: d.tanggal_buka, tanggal_tutup: d.tanggal_tutup,
      kuota: Math.max(0, Math.round(Number(d.kuota) || 0)), status_manual: d.status_manual ? 'BUKA' : 'TUTUP', keterangan: d.keterangan, alur: tahap.map(x => x.j + '|' + x.d + '|' + x.t).join('\n'), salinFormDari: d.salinFormDari || '' };
    btnLoading(btn, true, 'Menyimpan…');
    const r = await api('periode.save', { periode });
    btnLoading(btn, false);
    if (!r.success) return toast(r.message, 'err', 'Gagal menyimpan');
    if (baruP) { const n = r.data.find(x => !ps.some(o => o.id === x.id)); if (n) A.periodeId = n.id; }
    setPeriodes(r.data); dirty = false; dr.close(true); toast(r.message, 'ok');
  };
}

// ==========================================================================
//  HALAMAN: FORM BUILDER
// ==========================================================================

const FB = { pid: '', versi: 0, fields: [], asli: '[]', bagian: [], step: '', sel: '', drag: null };
const PRESET = [
  { label: 'Nama Lengkap', icon: 'user-round', f: { tipe: 'teks', label: 'Nama Lengkap Calon Siswa', peran: 'nama', wajib: true, placeholder: 'Sesuai akta kelahiran', validasi: { maks: 120 } } },
  { label: 'NISN', icon: 'id-card', f: { tipe: 'teks', label: 'NISN', peran: 'nisn', wajib: true, placeholder: '10 digit', validasi: { panjang: 10 }, lebar: 'setengah' } },
  { label: 'NIK', icon: 'fingerprint', f: { tipe: 'teks', label: 'NIK (Nomor Induk Kependudukan)', wajib: true, placeholder: '16 digit sesuai KK', validasi: { panjang: 16 }, lebar: 'setengah' } },
  { label: 'Nomor WhatsApp', icon: 'phone', f: { tipe: 'telepon', label: 'Nomor WhatsApp Orang Tua/Wali', peran: 'wa', wajib: true, placeholder: '0812xxxxxxxx', bantuan: 'Notifikasi status pendaftaran dikirim ke nomor ini.', lebar: 'setengah' } },
  { label: 'Email', icon: 'at-sign', f: { tipe: 'email', label: 'Email Orang Tua/Wali', peran: 'email', wajib: true, placeholder: 'nama@email.com', lebar: 'setengah' } },
  { label: 'Pilihan Jenjang', icon: 'school', f: { tipe: 'radio', label: 'Jenjang yang Dituju', peran: 'jenjang', wajib: true, opsi: ['SD', 'SMP', 'SMA'], validasi: { kartu: true } } },
  { label: 'Jalur Pendaftaran', icon: 'route', f: { tipe: 'dropdown', label: 'Jalur Pendaftaran', peran: 'jalur', wajib: true, opsi: ['Reguler', 'Prestasi Akademik', 'Prestasi Non-Akademik', 'Afirmasi'], lebar: 'setengah' } },
  { label: 'Pas Foto', icon: 'image', f: { tipe: 'file', label: 'Pas Foto 3x4', wajib: true, fileTipe: 'jpg,png', fileMaksMb: 1, bantuan: 'Latar merah/biru, wajah terlihat jelas.' } },
  { label: 'Kartu Keluarga', icon: 'file-text', f: { tipe: 'file', label: 'Scan Kartu Keluarga', wajib: true, fileTipe: 'pdf,jpg,png', fileMaksMb: 2 } },
  { label: 'Persetujuan', icon: 'square-check', f: { tipe: 'checkbox', label: 'Pernyataan', wajib: true, opsi: ['Saya menyatakan data yang diisi adalah benar dan dapat dipertanggungjawabkan.'] } }
];
const FT_OPSI = ['pdf', 'jpg', 'png', 'webp'];

regPage('form', { title: 'Form Builder', group: 'PPDB Online', render: renderForm });

function renderForm(el, param, baru) {
  if (baru) {
    el.innerHTML = '<div id="fbHead"></div><div id="fbEmpty" hidden></div><div id="fbMain"><div class="fb"><aside class="fb-pal panel" id="fbPal" style="padding:6px 14px 14px" aria-label="Palet pertanyaan"></aside><div id="fbCanvas" style="min-width:0"></div><aside class="fb-ins panel" id="fbIns" aria-label="Properti pertanyaan"></aside></div><div class="save-bar" id="fbSave" hidden></div></div>';
    pasangFormBuilder(el);
    Bus.on('periodes', () => { if (A.cur === 'form') gambarFbHead(el); });
  }
  const kosong = !A.periodeId;
  $('#fbEmpty', el).hidden = !kosong; $('#fbMain', el).hidden = kosong;
  if (kosong) { $('#fbHead', el).innerHTML = pageHead('Form Builder PPDB', ''); $('#fbEmpty', el).innerHTML = '<div class="panel">' + emptyState('calendar-plus', 'Belum ada periode', 'Buat periode pendaftaran terlebih dahulu, lalu susun formulirnya di sini.', '<a class="btn btn-gold btn-sm" href="#/periode">' + ic('plus') + 'Buat periode</a>') + '</div>'; return; }
  if (!baru && A.dirty && A.dirty.page === 'form' && FB.pid === A.periodeId) gambarFb(el); else muatForm(el, A.periodeId);
}
function muatForm(el, pid) {
  FB.pid = pid; FB.sel = '';
  const ada = cacheGet('form:' + pid, true);
  if (!ada) { gambarFbHead(el); $('#fbCanvas', el).innerHTML = '<div class="panel panel-b stack">' + '<div class="sk" style="height:48px"></div><div class="sk" style="height:96px"></div><div class="sk" style="height:96px"></div></div>'; $('#fbPal', el).innerHTML = ''; $('#fbIns', el).innerHTML = ''; }
  swr('form:' + pid, 'form.get', { periode_id: pid }, (d) => { if (FB.pid !== pid || (A.dirty && A.dirty.page === 'form')) return; setFb(d); gambarFb(el); },
    { userKey: true, fresh: 60000, onError: (r) => { $('#fbCanvas', el).innerHTML = '<div class="panel">' + emptyState('circle-alert', 'Gagal memuat formulir', esc(r.message), '<button class="btn btn-soft btn-sm" onclick="muatForm(this.closest(\'.page\'),\'' + esc(pid) + '\')">Coba lagi</button>') + '</div>'; } });
}
function setFb(d) {
  FB.versi = d.versi || 0;
  FB.fields = JSON.parse(JSON.stringify(d.fields || []));
  FB.bagian = []; FB.fields.forEach(f => { if (!FB.bagian.includes(f.bagian)) FB.bagian.push(f.bagian); });
  if (!FB.bagian.length) FB.bagian = ['Data Calon Siswa'];
  fbNormal();
  FB.asli = JSON.stringify(FB.fields);
  if (!FB.bagian.includes(FB.step)) FB.step = FB.bagian[0];
  if (!FB.fields.some(f => f.id === FB.sel)) FB.sel = '';
}
function fbNormal() {
  const urut = FB.bagian.slice();
  FB.fields.forEach(f => { if (!urut.includes(f.bagian)) urut.push(f.bagian); });
  FB.bagian = urut;
  FB.fields = urut.flatMap(b => FB.fields.filter(f => f.bagian === b));
}
function fbSel() { return FB.fields.find(f => f.id === FB.sel) || null; }
function fbDirty() {
  const beda = JSON.stringify(FB.fields) !== FB.asli;
  A.dirty = beda ? { page: 'form', pesan: 'Perubahan formulir belum disimpan. Tinggalkan halaman dan buang perubahan?' } : null;
  gambarSaveBar();
}
function fbNewId() { let id; do { id = 'f' + Math.random().toString(36).slice(2, 8); } while (FB.fields.some(f => f.id === id)); return id; }
function fbBaru(tipe, preset) {
  const base = { id: fbNewId(), bagian: FB.step, label: tipe === 'info' ? 'Tulis informasi untuk pendaftar di sini.' : 'Pertanyaan baru', tipe, wajib: tipe !== 'info', opsi: ['dropdown', 'radio', 'checkbox'].includes(tipe) ? ['Pilihan 1', 'Pilihan 2'] : [],
    validasi: {}, bantuan: '', placeholder: '', peran: '', fileTipe: 'pdf,jpg,png', fileMaksMb: 2, lebar: 'penuh' };
  const f = Object.assign(base, preset ? JSON.parse(JSON.stringify(preset.f)) : {});
  if (f.peran) { const lain = FB.fields.find(x => x.peran === f.peran); if (lain) { toast('Peran "' + PERAN_LABEL[f.peran] + '" sudah dipakai oleh "' + lain.label + '". Pertanyaan baru ditambahkan tanpa peran.', 'warn'); f.peran = ''; } }
  return f;
}
function fbSisip(el, f, sebelumId) {
  if (sebelumId) { const i = FB.fields.findIndex(x => x.id === sebelumId); FB.fields.splice(i, 0, f); f.bagian = FB.fields[i + 1] ? FB.fields[i + 1].bagian : f.bagian; }
  else { let last = -1; FB.fields.forEach((x, i) => { if (x.bagian === f.bagian) last = i; }); if (last === -1) FB.fields.push(f); else FB.fields.splice(last + 1, 0, f); }
  fbNormal(); FB.step = f.bagian; FB.sel = f.id; fbDirty(); gambarCanvas(el); gambarIns(el);
  const c = $('.fb-card[data-fid="' + CSS.escape(f.id) + '"]', el); if (c) c.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  const lb = $('#fbIns [data-p=label]', el); if (lb && innerWidth > 1280) { lb.focus(); lb.select && lb.select(); }
}
function fbPindah(el, fid, sebelumId, keBagian) {
  const i = FB.fields.findIndex(x => x.id === fid); if (i < 0 || fid === sebelumId) return;
  const [f] = FB.fields.splice(i, 1);
  if (sebelumId) { const j = FB.fields.findIndex(x => x.id === sebelumId); f.bagian = FB.fields[j].bagian; FB.fields.splice(j, 0, f); }
  else { f.bagian = keBagian || f.bagian; let last = -1; FB.fields.forEach((x, k) => { if (x.bagian === f.bagian) last = k; }); FB.fields.splice(last + 1, 0, f); }
  fbNormal(); FB.step = f.bagian; FB.sel = f.id; fbDirty(); gambarCanvas(el); gambarIns(el);
}

function gambarFb(el) { gambarFbHead(el); gambarPal(el); gambarCanvas(el); gambarIns(el); gambarSaveBar(); }
function gambarFbHead(el) {
  const p = periodeById(FB.pid || A.periodeId);
  $('#fbHead', el).innerHTML = pageHead('Form Builder PPDB', 'Susun pertanyaan formulir pendaftaran. Simpan untuk menerbitkan versi baru — portal langsung memakai versi terbaru.',
    periodeSelect('fbPer', FB.pid || A.periodeId) + '<span class="chip">' + ic('git-branch') + 'Versi ' + (FB.versi || 0) + '</span>' +
    (p ? '<span class="chip">' + sw('fbBuka', p.status_manual === 'BUKA', p.status_manual === 'BUKA' ? 'Dibuka' : 'Ditutup', 'aria-label="Formulir dibuka"') + '</span>' : '') +
    '<button class="btn btn-soft" data-fb="preview">' + ic('eye') + 'Pratinjau</button><button class="btn btn-icon btn-soft" data-fb="json" title="Salin skema JSON" aria-label="Salin skema JSON">' + ic('braces') + '</button>' +
    '<button class="btn btn-gold" data-fb="save">' + ic('save') + 'Simpan</button>');
}
function gambarPal(el) {
  $('#fbPal', el).innerHTML = '<h4>Tipe Pertanyaan</h4><div class="pal-list">' + Object.keys(FormKit.TIPE).map(t => '<button type="button" class="pal-item" draggable="true" data-pal="' + t + '">' + ic(FormKit.TIPE[t].icon) + '<span>' + esc(FormKit.TIPE[t].label) + '</span>' + ic('plus') + '</button>').join('') + '</div>' +
    '<h4>Templat Cepat</h4><div class="pal-list">' + PRESET.map((p, i) => '<button type="button" class="pal-item" draggable="true" data-preset="' + i + '">' + ic(p.icon) + '<span>' + esc(p.label) + '</span>' + ic('plus') + '</button>').join('') + '</div>' +
    '<p class="xs muted mt-16 hide-m">Klik untuk menambah ke bagian aktif, atau seret ke posisi yang diinginkan.</p>';
}
function fakeCtl(f) {
  const T = FormKit.TIPE[f.tipe] || {};
  if (f.tipe === 'info') return '';
  if (f.tipe === 'dropdown') return '<div class="fake row between"><span>' + esc(f.placeholder || '— Pilih —') + ' · ' + f.opsi.length + ' pilihan</span>' + ic('chevron-down') + '</div>';
  if (f.tipe === 'radio' || f.tipe === 'checkbox') return '<div class="row wrap" style="gap:6px">' + f.opsi.slice(0, 6).map(o => '<span class="fake" style="padding:6px 10px">' + (f.tipe === 'radio' ? '○ ' : '☐ ') + esc(o.length > 60 ? o.slice(0, 60) + '…' : o) + '</span>').join('') + (f.opsi.length > 6 ? '<span class="fake" style="padding:6px 10px">+' + (f.opsi.length - 6) + '</span>' : '') + '</div>';
  if (f.tipe === 'file') return '<div class="fake">' + ic('upload') + ' ' + esc(String(f.fileTipe || '').toUpperCase().replace(/,/g, ', ')) + ' · maks ' + (f.fileMaksMb || 2) + ' MB</div>';
  return '<div class="fake">' + esc(f.placeholder || T.label + '…') + '</div>';
}
function fbCard(f, i, n) {
  const T = FormKit.TIPE[f.tipe] || {};
  return '<div class="fb-card' + (f.id === FB.sel ? ' on' : '') + '" data-fid="' + esc(f.id) + '" draggable="true" tabindex="0" aria-label="Pertanyaan ' + (i + 1) + ': ' + esc(f.label) + '">' +
    '<span class="handle" aria-hidden="true">' + ic('grip-vertical') + '</span><div class="body"><div class="lb">' + (f.tipe === 'info' ? ic('info') + '<span style="font-weight:500">' + nl2br(f.label) + '</span>' : '<span>' + esc(f.label || '(tanpa label)') + '</span>') +
    (f.wajib && f.tipe !== 'info' ? '<span class="req" aria-label="wajib">*</span>' : '') + '<span class="tchip">' + esc(T.label || f.tipe) + '</span>' +
    (f.peran ? '<span class="tchip" style="background:var(--st-ok-bg);color:var(--st-ok-fg)">' + esc(PERAN_LABEL[f.peran]) + '</span>' : '') + (f.lebar === 'setengah' ? '<span class="tchip" title="Lebar setengah">½</span>' : '') + '</div>' +
    fakeCtl(f) + (f.bantuan ? '<span class="xs muted">' + esc(f.bantuan) + '</span>' : '') + '</div>' +
    '<div class="tools"><button type="button" class="btn btn-icon sm btn-ghost" data-fc="up" aria-label="Naikkan"' + (i === 0 ? ' disabled' : '') + '>' + ic('chevron-up') + '</button>' +
    '<button type="button" class="btn btn-icon sm btn-ghost" data-fc="down" aria-label="Turunkan"' + (i === n - 1 ? ' disabled' : '') + '>' + ic('chevron-down') + '</button>' +
    '<button type="button" class="btn btn-icon sm btn-ghost" data-fc="dup" aria-label="Duplikat">' + ic('copy') + '</button>' +
    '<button type="button" class="btn btn-icon sm btn-ghost" data-fc="del" aria-label="Hapus" style="color:var(--danger)">' + ic('trash-2') + '</button></div></div>';
}
function gambarCanvas(el) {
  const di = FB.fields.filter(f => f.bagian === FB.step), idx = FB.bagian.indexOf(FB.step);
  $('#fbCanvas', el).innerHTML = '<div class="fb-steps" role="tablist" aria-label="Bagian formulir">' + FB.bagian.map((b, i) => '<button type="button" class="fb-step' + (b === FB.step ? ' on' : '') + '" data-step="' + esc(b) + '" role="tab" aria-selected="' + (b === FB.step) + '"><span class="n">' + (i + 1) + '</span>' + esc(b) + ' <small style="opacity:.7">(' + FB.fields.filter(f => f.bagian === b).length + ')</small></button>').join('') +
    '<button type="button" class="btn btn-sm btn-ghost" data-fb="addStep">' + ic('plus') + 'Bagian</button></div>' +
    '<div class="row between wrap" style="margin-bottom:12px;gap:8px"><div class="row" style="gap:4px;min-width:0"><h2 style="font-size:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(FB.step) + '</h2>' +
    '<button type="button" class="btn btn-icon sm btn-ghost" data-fb="renStep" aria-label="Ganti nama bagian">' + ic('pencil') + '</button>' +
    (FB.bagian.length > 1 ? '<button type="button" class="btn btn-icon sm btn-ghost" data-fb="stepL" aria-label="Pindah bagian ke kiri"' + (idx === 0 ? ' disabled' : '') + '>' + ic('arrow-left') + '</button><button type="button" class="btn btn-icon sm btn-ghost" data-fb="stepR" aria-label="Pindah bagian ke kanan"' + (idx === FB.bagian.length - 1 ? ' disabled' : '') + '>' + ic('arrow-right') + '</button><button type="button" class="btn btn-icon sm btn-ghost" data-fb="delStep" aria-label="Hapus bagian" style="color:var(--danger)">' + ic('trash-2') + '</button>' : '') +
    '</div><span class="small muted">Langkah ' + (idx + 1) + ' dari ' + FB.bagian.length + ' · ' + di.length + ' pertanyaan</span></div>' +
    '<div id="fbList">' + di.map((f, i) => fbCard(f, i, di.length)).join('') + '</div>' +
    '<button type="button" class="fb-drop" data-fb="addHere">' + ic('plus') + ' Seret tipe pertanyaan ke sini, atau klik untuk memilih</button>' +
    (!di.length ? '<p class="xs muted mt-8">Bagian kosong tidak ikut tersimpan — tambahkan minimal satu pertanyaan.</p>' : '');
}
function ruasIns(label, html, help) { return '<div class="field"><span class="label">' + label + '</span>' + html + (help ? '<p class="help">' + help + '</p>' : '') + '</div>'; }
function gambarIns(el) {
  const ins = $('#fbIns', el), f = fbSel();
  if (!f) {
    ins.innerHTML = '<div class="panel-b">' + emptyState('mouse-pointer-click', 'Pilih pertanyaan', 'Klik salah satu pertanyaan untuk mengubah label, validasi, dan pilihan jawabannya.') +
      '<div class="info-box">' + ic('lightbulb') + '<div class="small"><b>Tips peran:</b> tandai pertanyaan Nama, Email, Nomor WA, Jenjang, dan Jalur dengan <b>Peran</b> agar notifikasi & tabel pendaftar terisi otomatis.</div></div></div>';
    return;
  }
  const v = f.validasi || {}, pilihan = ['dropdown', 'radio', 'checkbox'].includes(f.tipe), teksLike = ['teks', 'angka', 'email', 'telepon'].includes(f.tipe);
  const bisaSetengah = ['teks', 'angka', 'email', 'telepon', 'tanggal', 'dropdown'].includes(f.tipe) || (f.tipe === 'radio' && !v.kartu);
  const opsiRows = () => f.opsi.map((o, i) => '<div class="opt-row"><span class="muted" aria-hidden="true">' + (f.tipe === 'checkbox' ? '☐' : f.tipe === 'radio' ? '○' : (i + 1) + '.') + '</span><input class="input sm grow" data-opi="' + i + '" value="' + esc(o) + '" maxlength="200" aria-label="Pilihan ' + (i + 1) + '"><button type="button" class="btn btn-icon sm btn-ghost" data-op="up" data-i="' + i + '" aria-label="Naikkan pilihan"' + (i ? '' : ' disabled') + '>' + ic('chevron-up') + '</button><button type="button" class="btn btn-icon sm btn-ghost" data-op="del" data-i="' + i + '" aria-label="Hapus pilihan" style="color:var(--danger)">' + ic('x') + '</button></div>').join('');
  ins.innerHTML = '<div class="panel-h"><div style="min-width:0"><h2>Properti Pertanyaan</h2><p class="mono xs muted">ID: ' + esc(f.id) + '</p></div><button type="button" class="btn btn-icon sm btn-ghost" data-fb="unsel" aria-label="Tutup properti">' + ic('x') + '</button></div><div class="panel-b stack" style="gap:14px">' +
    ruasIns(f.tipe === 'info' ? 'Isi teks informasi' : 'Label pertanyaan <span class="req">*</span>', '<textarea class="textarea" data-p="label" rows="' + (f.tipe === 'info' ? 4 : 2) + '" maxlength="' + (f.tipe === 'info' ? 1000 : 200) + '" style="min-height:0" aria-label="Label">' + esc(f.label) + '</textarea>') +
    '<div class="form-grid" style="gap:12px">' + ruasIns('Tipe', '<select class="select sm" data-p="tipe" aria-label="Tipe pertanyaan">' + Object.keys(FormKit.TIPE).map(t => '<option value="' + t + '"' + (t === f.tipe ? ' selected' : '') + '>' + esc(FormKit.TIPE[t].label) + '</option>').join('') + '</select>') +
    ruasIns('Bagian', '<select class="select sm" data-p="bagian" aria-label="Bagian">' + FB.bagian.map(b => '<option' + (b === f.bagian ? ' selected' : '') + '>' + esc(b) + '</option>').join('') + '</select>') + '</div>' +
    (f.tipe !== 'info' ? '<div class="row between"><b class="small" style="color:var(--heading)">Wajib diisi</b>' + sw('ins_wajib', f.wajib, '', 'data-p="wajib" aria-label="Wajib diisi"') + '</div>' : '') +
    (bisaSetengah ? ruasIns('Lebar kolom', '<div class="seg" role="group" aria-label="Lebar"><button type="button" data-lebar="penuh" class="' + (f.lebar !== 'setengah' ? 'on' : '') + '">Penuh</button><button type="button" data-lebar="setengah" class="' + (f.lebar === 'setengah' ? 'on' : '') + '">Setengah</button></div>', 'Dua kolom setengah tampil berdampingan di layar lebar.') : '') +
    (teksLike || f.tipe === 'paragraf' || f.tipe === 'dropdown' ? ruasIns('Placeholder', '<input class="input sm" data-p="placeholder" maxlength="200" value="' + esc(f.placeholder) + '" aria-label="Placeholder">') : '') +
    (f.tipe !== 'info' ? ruasIns('Teks bantuan', '<input class="input sm" data-p="bantuan" maxlength="500" value="' + esc(f.bantuan) + '" placeholder="Petunjuk singkat di bawah isian" aria-label="Teks bantuan">') : '') +
    (f.tipe !== 'info' && f.tipe !== 'file' ? ruasIns('Peran data', '<select class="select sm" data-p="peran" aria-label="Peran data"><option value="">— Tidak ada —</option>' + Object.keys(PERAN_LABEL).map(k => '<option value="' + k + '"' + (k === f.peran ? ' selected' : '') + '>' + PERAN_LABEL[k] + '</option>').join('') + '</select>', 'Mengisi kolom ringkas pendaftar & tujuan notifikasi. Satu peran hanya untuk satu pertanyaan.') : '') +
    (pilihan ? '<div class="field"><span class="label">Pilihan jawaban <span class="xs muted">' + f.opsi.length + '</span></span><div id="insOpsi">' + opsiRows() + '</div><div class="row wrap" style="gap:8px"><button type="button" class="btn btn-sm btn-soft" data-op="add">' + ic('plus') + 'Tambah pilihan</button><button type="button" class="btn btn-sm btn-ghost" data-op="bulk">' + ic('clipboard-paste') + 'Tempel daftar</button></div></div>' : '') +
    (f.tipe === 'radio' ? '<div class="row between"><div><b class="small" style="color:var(--heading)">Tampilan kartu</b><p class="xs muted">Pilihan besar berikon, cocok untuk Jenjang.</p></div>' + sw('ins_kartu', !!v.kartu, '', 'data-v="kartu" aria-label="Tampilan kartu"') + '</div>' : '') +
    (f.tipe === 'file' ? ruasIns('Format diizinkan', '<div class="row wrap" style="gap:14px">' + FT_OPSI.map(x => '<label class="row small" style="gap:6px"><input type="checkbox" class="chk" data-ft="' + x + '"' + (String(f.fileTipe).split(',').includes(x) ? ' checked' : '') + '>' + x.toUpperCase() + '</label>').join('') + '</div>') +
      ruasIns('Ukuran maksimal (MB)', '<input class="input sm tabular" type="number" min="1" max="10" step="1" data-v="fileMaksMb" value="' + esc(f.fileMaksMb || 2) + '" aria-label="Ukuran maksimal">', 'Gambar dikompres otomatis di HP sebelum diunggah. Berkas disimpan privat di Google Drive.') : '') +
    (['teks', 'paragraf', 'angka'].includes(f.tipe) ? '<details class="ins-adv"' + (v.panjang || v.maks || v.min !== undefined || v.max !== undefined || v.pola ? ' open' : '') + '><summary>' + ic('shield-check') + 'Aturan validasi</summary><div class="stack" style="gap:12px;margin-top:12px">' +
      (f.tipe !== 'paragraf' ? ruasIns('Jumlah digit tepat', '<input class="input sm tabular" type="number" min="0" max="30" data-v="panjang" value="' + esc(v.panjang || '') + '" placeholder="mis. 10 untuk NISN" aria-label="Jumlah digit">') : '') +
      (f.tipe === 'angka' ? '<div class="form-grid" style="gap:12px">' + ruasIns('Nilai minimal', '<input class="input sm tabular" type="number" data-v="min" value="' + esc(v.min ?? '') + '" aria-label="Nilai minimal">') + ruasIns('Nilai maksimal', '<input class="input sm tabular" type="number" data-v="max" value="' + esc(v.max ?? '') + '" aria-label="Nilai maksimal">') + '</div>' : '') +
      (f.tipe !== 'angka' ? ruasIns('Maksimal karakter', '<input class="input sm tabular" type="number" min="0" max="3000" data-v="maks" value="' + esc(v.maks || '') + '" aria-label="Maksimal karakter">') : '') +
      (f.tipe === 'teks' ? ruasIns('Pola (regex) — lanjutan', '<input class="input sm mono" data-v="pola" value="' + esc(v.pola || '') + '" placeholder="^[A-Za-z .\']+$" aria-label="Pola regex">') + ruasIns('Pesan bila pola tidak cocok', '<input class="input sm" data-v="pesanPola" value="' + esc(v.pesanPola || '') + '" placeholder="Hanya huruf dan spasi." aria-label="Pesan pola">') : '') +
      '</div></details>' : '') +
    '<div class="row wrap" style="gap:8px;padding-top:12px;border-top:1px solid var(--border)"><button type="button" class="btn btn-sm btn-soft" data-fc-sel="dup">' + ic('copy') + 'Duplikat</button><button type="button" class="btn btn-sm btn-danger" data-fc-sel="del">' + ic('trash-2') + 'Hapus</button></div></div>';
}
function updCard(el, f) {
  const c = $('.fb-card[data-fid="' + CSS.escape(f.id) + '"]', el); if (!c) return;
  const di = FB.fields.filter(x => x.bagian === f.bagian), i = di.indexOf(f);
  c.outerHTML = fbCard(f, i, di.length);
}
function gambarSaveBar() {
  const bar = $('#fbSave'); if (!bar) return;
  const dirty = A.dirty && A.dirty.page === 'form';
  bar.hidden = !dirty;
  if (dirty) bar.innerHTML = '<span class="icon-pocket" style="background:rgba(255,255,255,.1);color:var(--gold);width:40px;height:40px">' + ic('pencil-line') + '</span><div class="grow"><b>Perubahan belum disimpan</b><span>' + FB.fields.length + ' pertanyaan · ' + FB.bagian.length + ' bagian · tersimpan sebagai versi ' + (FB.versi + 1) + '</span></div>' +
    '<button type="button" class="btn btn-ghost" style="color:#fff" data-fb="undo">Batalkan</button><button type="button" class="btn btn-gold" data-fb="save">' + ic('save') + 'Simpan &amp; Terbitkan</button>';
}
function pasangFormBuilder(el) {
  el.addEventListener('click', async (e) => {
    const t = e.target;
    const fb = t.closest('[data-fb]'), pal = t.closest('[data-pal]'), pre = t.closest('[data-preset]'), step = t.closest('[data-step]');
    const fc = t.closest('[data-fc]'), fcs = t.closest('[data-fc-sel]'), op = t.closest('[data-op]'), leb = t.closest('[data-lebar]'), card = t.closest('.fb-card');
    if (pal) return fbSisip(el, fbBaru(pal.dataset.pal));
    if (pre) return fbSisip(el, fbBaru(PRESET[pre.dataset.preset].f.tipe, PRESET[pre.dataset.preset]));
    if (step) { FB.step = step.dataset.step; gambarCanvas(el); return; }
    if (fc || fcs) {
      const k = (fc || fcs).dataset.fc || (fcs && fcs.dataset.fcSel), fid = fc ? card.dataset.fid : FB.sel, i = FB.fields.findIndex(x => x.id === fid), f = FB.fields[i];
      if (!f) return;
      if (k === 'del') {
        if (!(await confirmDlg({ title: 'Hapus pertanyaan?', body: '"' + f.label.slice(0, 80) + '" akan dihapus dari formulir. Jawaban pendaftar lama tetap tersimpan.', ok: 'Hapus', danger: true }))) return;
        FB.fields.splice(i, 1); if (FB.sel === fid) FB.sel = '';
      } else if (k === 'dup') { const c = JSON.parse(JSON.stringify(f)); c.id = fbNewId(); c.label = f.label + ' (salinan)'; c.peran = ''; FB.fields.splice(i + 1, 0, c); FB.sel = c.id; }
      else if (k === 'up' || k === 'down') {
        const di = FB.fields.filter(x => x.bagian === f.bagian), j = di.indexOf(f) + (k === 'up' ? -1 : 1);
        if (j < 0 || j >= di.length) return;
        const a = FB.fields.indexOf(di[j]); [FB.fields[i], FB.fields[a]] = [FB.fields[a], FB.fields[i]];
      }
      fbNormal(); fbDirty(); gambarCanvas(el); gambarIns(el);
      if (k === 'up' || k === 'down') { const b = $('.fb-card[data-fid="' + CSS.escape(fid) + '"] [data-fc="' + k + '"]', el); b && !b.disabled && b.focus(); }
      return;
    }
    if (op) {
      const f = fbSel(); if (!f) return;
      const i = Number(op.dataset.i);
      if (op.dataset.op === 'add') f.opsi.push('Pilihan ' + (f.opsi.length + 1));
      else if (op.dataset.op === 'del') { if (f.opsi.length <= 1) return toast('Minimal satu pilihan.', 'warn'); f.opsi.splice(i, 1); }
      else if (op.dataset.op === 'up' && i > 0) [f.opsi[i - 1], f.opsi[i]] = [f.opsi[i], f.opsi[i - 1]];
      else if (op.dataset.op === 'bulk') {
        const v = await promptDlg({ title: 'Tempel daftar pilihan', body: 'Satu pilihan per baris. Daftar ini menggantikan pilihan yang ada.', label: 'Pilihan', area: true, value: f.opsi.join('\n'), ok: 'Terapkan' });
        if (v == null) return; f.opsi = lines(v).slice(0, 100); if (!f.opsi.length) f.opsi = ['Pilihan 1'];
      }
      fbDirty(); updCard(el, f); gambarIns(el);
      if (op.dataset.op === 'add') { const last = $$('#insOpsi [data-opi]', el).pop(); last && (last.focus(), last.select()); }
      return;
    }
    if (leb) { const f = fbSel(); if (!f) return; f.lebar = leb.dataset.lebar; fbDirty(); updCard(el, f); gambarIns(el); return; }
    if (fb) {
      const k = fb.dataset.fb;
      if (k === 'save') return fbSimpan(el, fb);
      if (k === 'undo') { if (!(await confirmDlg({ title: 'Batalkan semua perubahan?', body: 'Formulir dikembalikan ke versi ' + FB.versi + ' yang tersimpan.', ok: 'Batalkan perubahan', danger: true }))) return; setFb(cacheGet('form:' + FB.pid, true) || { versi: FB.versi, fields: JSON.parse(FB.asli) }); A.dirty = null; gambarFb(el); return; }
      if (k === 'preview') return fbPratinjau();
      if (k === 'json') { const p = periodeById(FB.pid) || {}; return copyText(JSON.stringify({ periode: p.nama_periode, versi: FB.versi, fields: FB.fields }, null, 2)); }
      if (k === 'unsel') { FB.sel = ''; gambarCanvas(el); gambarIns(el); return; }
      if (k === 'addHere') return pilihTipe(el);
      if (k === 'addStep') {
        const n = await promptDlg({ title: 'Tambah bagian', body: 'Bagian menjadi satu langkah (step) di formulir publik.', label: 'Nama bagian', ph: 'mis. Data Orang Tua', ok: 'Tambah', maks: 80 });
        if (!n) return; if (FB.bagian.includes(n)) return toast('Nama bagian sudah ada.', 'warn');
        FB.bagian.push(n); FB.step = n; gambarCanvas(el); gambarIns(el); toast('Bagian ditambahkan. Isi dengan pertanyaan agar ikut tersimpan.', 'ok'); return;
      }
      if (k === 'renStep') {
        const n = await promptDlg({ title: 'Ganti nama bagian', label: 'Nama bagian', value: FB.step, ok: 'Simpan', maks: 80 });
        if (!n || n === FB.step) return; if (FB.bagian.includes(n)) return toast('Nama bagian sudah ada.', 'warn');
        FB.fields.forEach(f => { if (f.bagian === FB.step) f.bagian = n; }); FB.bagian[FB.bagian.indexOf(FB.step)] = n; FB.step = n;
        fbDirty(); gambarCanvas(el); gambarIns(el); return;
      }
      if (k === 'stepL' || k === 'stepR') {
        const i = FB.bagian.indexOf(FB.step), j = i + (k === 'stepL' ? -1 : 1); if (j < 0 || j >= FB.bagian.length) return;
        [FB.bagian[i], FB.bagian[j]] = [FB.bagian[j], FB.bagian[i]]; fbNormal(); fbDirty(); gambarCanvas(el); return;
      }
      if (k === 'delStep') {
        const n = FB.fields.filter(f => f.bagian === FB.step).length;
        if (n && !(await confirmDlg({ title: 'Hapus bagian "' + FB.step + '"?', body: n + ' pertanyaan di bagian ini ikut terhapus.', ok: 'Hapus bagian', danger: true }))) return;
        FB.fields = FB.fields.filter(f => f.bagian !== FB.step); FB.bagian = FB.bagian.filter(b => b !== FB.step); FB.step = FB.bagian[0]; if (!fbSel()) FB.sel = '';
        fbDirty(); gambarCanvas(el); gambarIns(el); return;
      }
    }
    if (card && !t.closest('button')) { FB.sel = card.dataset.fid; $$('.fb-card', el).forEach(c => c.classList.toggle('on', c === card)); gambarIns(el); if (innerWidth <= 1280) $('#fbIns', el).scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });
  el.addEventListener('keydown', (e) => { const card = e.target.closest && e.target.closest('.fb-card'); if (card && e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); card.click(); } });
  el.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.id === 'fbPer') {
      if (A.dirty && A.dirty.page === 'form' && !(await confirmDlg({ title: 'Ganti periode?', body: 'Perubahan formulir saat ini belum disimpan dan akan dibuang.', ok: 'Buang & ganti', danger: true }))) { t.value = FB.pid; return; }
      A.dirty = null; A.periodeId = t.value; muatForm(el, t.value); return;
    }
    if (t.name === 'fbBuka') {
      const p = periodeById(FB.pid); if (!p) return;
      await kunciPeriode(p.id, t.checked); gambarFbHead(el); return;
    }
  });
  const ins = (e) => {
    const t = e.target, f = fbSel(); if (!f || !t.closest('#fbIns')) return;
    const pilihan = t.tagName === 'SELECT' || t.type === 'checkbox';
    if (e.type === 'input' && pilihan) return;
    if (e.type === 'change' && !pilihan) return;
    let ulang = false;
    if (t.dataset.p) {
      const k = t.dataset.p;
      if (k === 'wajib') f.wajib = t.checked;
      else if (k === 'tipe') {
        f.tipe = t.value; ulang = true;
        if (['dropdown', 'radio', 'checkbox'].includes(f.tipe) && !f.opsi.length) f.opsi = ['Pilihan 1', 'Pilihan 2'];
        if (f.tipe === 'file' || f.tipe === 'info') f.peran = '';
        if (f.tipe === 'info') f.wajib = false;
        if (f.tipe !== 'radio' && f.validasi) delete f.validasi.kartu;
      } else if (k === 'bagian') { f.bagian = t.value; fbNormal(); FB.step = f.bagian; fbDirty(); gambarCanvas(el); return; }
      else if (k === 'peran') {
        const lain = FB.fields.find(x => x !== f && x.peran === t.value && t.value);
        if (lain) { lain.peran = ''; updCard(el, lain); toast('Peran "' + PERAN_LABEL[t.value] + '" dipindahkan dari "' + lain.label + '".', 'info'); }
        f.peran = t.value;
      } else f[k] = t.value;
    } else if (t.dataset.v) {
      f.validasi = f.validasi || {};
      const k = t.dataset.v;
      if (k === 'kartu') { f.validasi.kartu = t.checked; if (t.checked) f.lebar = 'penuh'; ulang = true; }
      else if (k === 'fileMaksMb') f.fileMaksMb = Math.min(10, Math.max(1, Number(t.value) || 2));
      else if (t.value === '') delete f.validasi[k];
      else f.validasi[k] = t.type === 'number' ? Number(t.value) : t.value;
    } else if (t.dataset.ft) {
      const ft = $$('#fbIns [data-ft]', el).filter(x => x.checked).map(x => x.dataset.ft);
      if (!ft.length) { t.checked = true; return toast('Pilih minimal satu format berkas.', 'warn'); }
      f.fileTipe = ft.join(',');
    } else if (t.dataset.opi !== undefined) f.opsi[Number(t.dataset.opi)] = t.value;
    else return;
    fbDirty(); updCard(el, f);
    if (ulang) gambarIns(el);
  };
  el.addEventListener('input', ins); el.addEventListener('change', ins);
  // Seret-lepas: dari palet (tambah) dan antar kartu (urutkan / pindah bagian)
  el.addEventListener('dragstart', (e) => {
    const pal = e.target.closest && e.target.closest('[data-pal],[data-preset]'), card = e.target.closest && e.target.closest('.fb-card');
    if (pal) FB.drag = pal.dataset.pal ? { tipe: pal.dataset.pal } : { preset: Number(pal.dataset.preset) };
    else if (card) { FB.drag = { fid: card.dataset.fid }; card.classList.add('drag'); }
    else return;
    e.dataTransfer.effectAllowed = 'copyMove'; try { e.dataTransfer.setData('text/plain', 'fb'); } catch (x) { }
  });
  el.addEventListener('dragend', () => { FB.drag = null; $$('.drag,.over', el).forEach(x => x.classList.remove('drag', 'over')); });
  el.addEventListener('dragover', (e) => {
    if (!FB.drag) return;
    const tgt = e.target.closest('.fb-card,.fb-drop,.fb-step'); if (!tgt) return;
    e.preventDefault(); $$('.over', el).forEach(x => x !== tgt && x.classList.remove('over')); tgt.classList.add('over');
  });
  el.addEventListener('drop', (e) => {
    if (!FB.drag) return;
    const tgt = e.target.closest('.fb-card,.fb-drop,.fb-step'); if (!tgt) return;
    e.preventDefault();
    const d = FB.drag; FB.drag = null; $$('.over,.drag', el).forEach(x => x.classList.remove('over', 'drag'));
    const sebelum = tgt.classList.contains('fb-card') ? tgt.dataset.fid : null, keBagian = tgt.classList.contains('fb-step') ? tgt.dataset.step : FB.step;
    if (d.fid) { if (d.fid !== sebelum) fbPindah(el, d.fid, sebelum, keBagian); return; }
    const f = d.preset !== undefined ? fbBaru(PRESET[d.preset].f.tipe, PRESET[d.preset]) : fbBaru(d.tipe);
    f.bagian = keBagian; fbSisip(el, f, sebelum);
  });
}
function pilihTipe(el) {
  const d = openDialog('<h3 class="h-card">Tambah pertanyaan ke "' + esc(FB.step) + '"</h3><div class="tipe-grid">' + Object.keys(FormKit.TIPE).map(t => '<button type="button" class="pal-item" data-t="' + t + '">' + ic(FormKit.TIPE[t].icon) + '<span>' + esc(FormKit.TIPE[t].label) + '</span></button>').join('') + '</div><div class="dialog-actions"><button class="btn btn-soft" data-x>Tutup</button></div>', { size: 'wide' });
  $('[data-x]', d.el).onclick = () => d.close();
  $('.tipe-grid', d.el).addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; d.close(); fbSisip(el, fbBaru(b.dataset.t)); });
}
async function fbSimpan(el, btn) {
  if (!FB.fields.length) return toast('Formulir minimal memiliki satu pertanyaan.', 'warn');
  const salah = FB.fields.find(f => !String(f.label).trim()) || FB.fields.find(f => ['dropdown', 'radio', 'checkbox'].includes(f.tipe) && !f.opsi.filter(o => o.trim()).length);
  if (salah) { FB.step = salah.bagian; FB.sel = salah.id; gambarCanvas(el); gambarIns(el); return toast(!String(salah.label).trim() ? 'Ada pertanyaan tanpa label.' : 'Pertanyaan "' + salah.label + '" membutuhkan daftar pilihan.', 'warn'); }
  const p = periodeById(FB.pid);
  if (p && p.terisi && !(await confirmDlg({ title: 'Terbitkan versi ' + (FB.versi + 1) + '?', body: 'Periode ini sudah memiliki ' + p.terisi + ' pendaftar. Jawaban lama tetap tersimpan; pertanyaan yang dihapus muncul sebagai "versi lama" di ekspor Excel.', ok: 'Terbitkan', icon: 'git-branch' }))) return;
  const fields = FB.fields.map(f => Object.assign({}, f, { opsi: (f.opsi || []).map(o => o.trim()).filter(Boolean) }));
  const tombol = $$('[data-fb=save]', el);
  tombol.forEach(b => btnLoading(b, true, 'Menyimpan…'));
  const r = await api('form.save', { periode_id: FB.pid, fields });
  tombol.forEach(b => btnLoading(b, false));
  if (!r.success) return toast(r.message, 'err', 'Gagal menyimpan formulir');
  cacheSet('form:' + FB.pid, { versi: r.data.versi, fields: r.data.fields }, true);
  A.dirty = null; setFb(r.data); gambarFb(el);
  toast(r.message, 'ok');
  (r.data.peringatan || []).forEach(w => toast(w, 'warn', 'Perhatian'));
}
function fbPratinjau() {
  const steps = FormKit.steps(FB.fields); let i = 0;
  if (!steps.length) return toast('Formulir masih kosong.', 'warn');
  const d = openDialog('<div class="row between"><h3 class="h-card">Pratinjau Formulir</h3><button class="btn btn-icon sm btn-ghost" data-x aria-label="Tutup">' + ic('x') + '</button></div>' +
    '<div class="row between wrap" style="gap:10px"><div class="seg" id="pvTabs" style="flex-wrap:wrap">' + steps.map((s, k) => '<button type="button" data-k="' + k + '" class="' + (k ? '' : 'on') + '">' + (k + 1) + '. ' + esc(s.nama) + '</button>').join('') + '</div>' +
    '<div class="seg" id="pvVw"><button type="button" data-vw="hp">' + ic('smartphone') + ' HP</button><button type="button" data-vw="pc" class="on">' + ic('monitor') + ' Desktop</button></div></div>' +
    '<div class="preview-frame"><div id="pvBody" class="pv"></div></div><p class="xs muted">Pratinjau memakai mesin formulir yang sama dengan portal. Validasi bisa dicoba — data tidak dikirim.</p>', { size: 'xwide' });
  const gambar = () => {
    $('#pvBody', d.el).innerHTML = '<form class="fgrid" novalidate>' + steps[i].fields.map(f => FormKit.field(f, '')).join('') + '</form><div class="row" style="justify-content:flex-end;margin-top:18px"><button type="button" class="btn btn-navy" data-cek>' + ic('shield-check') + 'Uji validasi bagian ini</button></div>';
    $('[data-cek]', d.el).onclick = () => { const form = $('#pvBody form', d.el); let n = 0; steps[i].fields.forEach(f => { const m = FormKit.validate(f, FormKit.read(form, f)); FormKit.showErr(form, f.id, m); if (m) n++; }); toast(n ? n + ' isian perlu diperbaiki.' : 'Semua isian valid.', n ? 'warn' : 'ok'); };
  };
  $('[data-x]', d.el).onclick = () => d.close();
  $('#pvTabs', d.el).onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; i = Number(b.dataset.k); $$('#pvTabs button', d.el).forEach(x => x.classList.toggle('on', x === b)); gambar(); };
  $('#pvVw', d.el).onclick = (e) => { const b = e.target.closest('[data-vw]'); if (!b) return; $$('#pvVw button', d.el).forEach(x => x.classList.toggle('on', x === b)); $('#pvBody', d.el).classList.toggle('hp', b.dataset.vw === 'hp'); };
  gambar();
}

// ==========================================================================
//  HALAMAN: DATA PENDAFTAR
// ==========================================================================

const PD = { status: '', q: '', jenjang: '', sort: 'baru', hal: 1, per: 25, sel: new Set(), dr: null, drId: '', blob: {} };
regPage('pendaftar', { title: 'Data Pendaftar', group: 'PPDB Online', render: renderPendaftar });

function renderPendaftar(el, param, baru) {
  if (baru) {
    el.innerHTML = '<div id="pdHead"></div><div class="chips" id="pdChips" style="margin-bottom:14px"></div><div class="panel"><div style="padding:14px 16px;border-bottom:1px solid var(--border)"><div class="toolbar"><div class="input-ic">' + ic('search') + '<input class="input" id="pdQ" type="search" placeholder="Cari nama, token, email, atau nomor WA…" aria-label="Cari pendaftar"></div>' +
      '<select class="select" id="pdJ" aria-label="Filter jenjang"></select><select class="select" id="pdSort" aria-label="Urutkan"><option value="baru">Terbaru</option><option value="lama">Terlama</option><option value="nama">Nama A–Z</option><option value="update">Terakhir diperbarui</option></select></div>' +
      '<div id="pdBulk" class="bulk" style="margin-top:12px" hidden></div></div><div class="tbl-wrap" id="pdTbl"></div><div class="pager" id="pdPager"></div></div>';
    pasangPendaftar(el);
    Bus.on('pendaftar', (x) => { if (A.cur === 'pendaftar' && x.pid === A.periodeId) gambarPd(el); });
    Bus.on('periodes', () => { if (A.cur === 'pendaftar') gambarPdHead(el); });
  }
  if (param.indexOf('status=') === 0) { PD.status = decodeURIComponent(param.slice(7)); PD.hal = 1; PD.sel.clear(); history.replaceState(null, '', '#/pendaftar'); }
  const detId = param && param.indexOf('status=') !== 0 ? param : '';
  if (!detId && PD.dr) PD.dr.close(true);
  gambarPdHead(el); gambarPd(el);
  muatPendaftar(A.periodeId, () => gambarPd(el));
  if (detId) bukaDetail(el, detId);
  mulaiPoll(async () => { const lama = JSON.stringify(cacheGet('pdf:' + A.periodeId, true) || []); await muatPendaftar(A.periodeId, () => gambarPd(el), true); return lama !== JSON.stringify(cacheGet('pdf:' + A.periodeId, true) || []); });
}
function gambarPdHead(el) {
  $('#pdHead', el).innerHTML = pageHead('Data Pendaftar', 'Verifikasi berkas, tetapkan hasil seleksi, dan kirim notifikasi ke orang tua — semua dari satu layar.',
    periodeSelect('pdPer', A.periodeId) + '<button class="btn btn-gold" id="pdXls">' + ic('file-spreadsheet') + 'Ekspor Excel</button><button class="btn btn-icon btn-soft" id="pdRef" aria-label="Muat ulang data">' + ic('refresh-cw') + '</button>');
  $('#pdPer', el).onchange = (e) => { A.periodeId = e.target.value; PD.sel.clear(); PD.hal = 1; gambarPd(el); muatPendaftar(A.periodeId, () => gambarPd(el)); };
  $('#pdXls', el).onclick = (e) => { const q = PD.q.toLowerCase(); eksporExcel(A.periodeId, (x) => (!PD.status || x.status === PD.status) && (!PD.jenjang || x.jenjang === PD.jenjang) && (!q || x.cells.join(' ').toLowerCase().includes(q)), e.currentTarget); };
  $('#pdRef', el).onclick = async (e) => { btnLoading(e.currentTarget, true, ''); await muatPendaftar(A.periodeId, () => gambarPd(el), true); btnLoading(e.currentTarget, false); toast('Data pendaftar diperbarui.', 'ok'); };
}
function pdList() { return cacheGet('pdf:' + A.periodeId, true) || []; }
function pdTersaring(list, tanpaStatus) {
  const q = PD.q.toLowerCase();
  let r = list.filter(p => (tanpaStatus || !PD.status || p.status === PD.status) && (!PD.jenjang || p.jenjang === PD.jenjang) && (!q || (p.nama + ' ' + p.token + ' ' + p.email + ' ' + p.no_wa + ' ' + (p.jalur || '')).toLowerCase().includes(q)));
  if (PD.sort === 'lama') r = r.slice().reverse();
  else if (PD.sort === 'nama') r = r.slice().sort((a, b) => String(a.nama).localeCompare(String(b.nama), 'id'));
  else if (PD.sort === 'update') r = r.slice().sort((a, b) => (toDate(b.diperbarui_pada) || 0) - (toDate(a.diperbarui_pada) || 0));
  return r;
}
function waBadge(s) { return s === 'Terdaftar' ? '<span class="wa-badge ya" title="Nomor terdaftar di WhatsApp">' + ic('check') + 'WA</span>' : s === 'Tidak Terdaftar' ? '<span class="wa-badge tidak" title="Nomor tidak terdaftar di WhatsApp">Bukan WA</span>' : ''; }
function gambarPd(el) {
  const list = pdList(), dasar = pdTersaring(list, true), rows = pdTersaring(list);
  const hit = { '': dasar.length }; STATUS.forEach(s => hit[s] = 0); dasar.forEach(p => hit[p.status] = (hit[p.status] || 0) + 1);
  $('#pdChips', el).innerHTML = [''].concat(STATUS).map(s => '<button type="button" class="chip' + (PD.status === s ? ' on' : '') + '" data-st="' + s + '">' + (s ? '<span class="status-dot c-' + s + '" style="width:8px;height:8px"></span>' : '') + esc(s || 'Semua') + ' <span class="n">' + fmtAngka(hit[s]) + '</span></button>').join('');
  const jj = [...new Set(list.map(p => p.jenjang).filter(Boolean))].sort();
  if (PD.jenjang && !jj.includes(PD.jenjang)) PD.jenjang = '';
  $('#pdJ', el).innerHTML = '<option value="">Semua jenjang</option>' + jj.map(j => '<option' + (j === PD.jenjang ? ' selected' : '') + '>' + esc(j) + '</option>').join('');
  const maxHal = Math.max(1, Math.ceil(rows.length / PD.per)); PD.hal = Math.min(PD.hal, maxHal);
  const awal = (PD.hal - 1) * PD.per, hal = rows.slice(awal, awal + PD.per);
  [...PD.sel].forEach(id => { if (!list.some(p => p.id === id)) PD.sel.delete(id); });
  const semua = hal.length && hal.every(p => PD.sel.has(p.id));
  $('#pdTbl', el).innerHTML = !list.length ? emptyState('inbox', 'Belum ada pendaftar', 'Data muncul otomatis begitu formulir pertama dikirim dari portal.', '<a class="btn btn-soft btn-sm" href="index.html#/daftar" target="_blank" rel="noopener">' + ic('external-link') + 'Buka formulir publik</a>')
    : !rows.length ? emptyState('search-x', 'Tidak ada yang cocok', 'Ubah kata kunci atau filter.', '<button class="btn btn-soft btn-sm" data-pd="reset">Hapus filter</button>')
    : '<table class="tbl cards pd-tbl"><thead><tr><th style="width:44px"><input type="checkbox" class="chk" id="pdAll" aria-label="Pilih semua di halaman ini"' + (semua ? ' checked' : '') + '></th><th>Pendaftar</th><th>Kontak</th><th>Jenjang / Jalur</th><th>Berkas</th><th>Tanggal Daftar</th><th>Status</th><th></th></tr></thead><tbody>' +
      hal.map(p => '<tr class="click' + (PD.sel.has(p.id) ? ' sel' : '') + '" data-pid="' + esc(p.id) + '"><td data-m="chk"><input type="checkbox" class="chk" data-sel="' + esc(p.id) + '" aria-label="Pilih ' + esc(p.nama) + '"' + (PD.sel.has(p.id) ? ' checked' : '') + '></td>' +
        '<td data-m="main" class="nm"><b>' + esc(p.nama) + (p.dummy ? ' <span class="badge b-soft nodot" style="font-size:10px;padding:1px 7px">Contoh</span>' : '') + '</b><span class="mono">' + esc(p.token) + '</span><span class="m-only xs muted"> · ' + esc(p.jenjang || '') + ' · ' + esc(relatif(p.tanggal_daftar)) + '</span></td>' +
        '<td data-m="hide" class="small"><div class="row" style="gap:6px">' + esc(p.no_wa || '—') + waBadge(p.StatusWA) + '</div><div class="xs muted" style="max-width:220px;overflow:hidden;text-overflow:ellipsis">' + esc(p.email || '') + '</div></td>' +
        '<td data-m="hide"><span class="badge b-soft nodot">' + esc(p.jenjang || '—') + '</span><div class="xs muted" style="margin-top:4px">' + esc(p.jalur || '') + '</div></td>' +
        '<td data-m="hide" class="small tabular">' + ic('paperclip') + ' ' + (p.berkas || 0) + '</td>' +
        '<td data-m="hide" class="small">' + esc(fmtTgl(p.tanggal_daftar)) + '<div class="xs muted">' + esc(relatif(p.tanggal_daftar)) + '</div></td>' +
        '<td data-m="end">' + statusBadge(p.status) + '</td><td data-m="hide" class="muted">' + ic('chevron-right') + '</td></tr>').join('') + '</tbody></table>';
  $('#pdPager', el).innerHTML = rows.length ? '<span>Menampilkan ' + (awal + 1) + '–' + Math.min(rows.length, awal + PD.per) + ' dari ' + fmtAngka(rows.length) + (rows.length !== list.length ? ' (total ' + fmtAngka(list.length) + ')' : '') + '</span>' +
    '<div class="row"><select class="select sm" id="pdPer2" aria-label="Baris per halaman" style="width:auto">' + [25, 50, 100].map(n => '<option value="' + n + '"' + (n === PD.per ? ' selected' : '') + '>' + n + ' / hal</option>').join('') + '</select>' +
    '<button type="button" data-hal="' + (PD.hal - 1) + '" aria-label="Halaman sebelumnya"' + (PD.hal <= 1 ? ' disabled' : '') + '>' + ic('chevron-left') + '</button>' + halNomor(PD.hal, maxHal).map(n => n === '…' ? '<span class="muted" style="padding:0 4px">…</span>' : '<button type="button" data-hal="' + n + '" class="' + (n === PD.hal ? 'on' : '') + '"' + (n === PD.hal ? ' aria-current="page"' : '') + '>' + n + '</button>').join('') +
    '<button type="button" data-hal="' + (PD.hal + 1) + '" aria-label="Halaman berikutnya"' + (PD.hal >= maxHal ? ' disabled' : '') + '>' + ic('chevron-right') + '</button></div>' : '';
  gambarBulk(el);
}
function halNomor(cur, max) { if (max <= 7) return Array.from({ length: max }, (_, i) => i + 1); const s = new Set([1, max, cur - 1, cur, cur + 1].filter(n => n >= 1 && n <= max)); const a = [...s].sort((x, y) => x - y), out = []; a.forEach((n, i) => { if (i && n - a[i - 1] > 1) out.push('…'); out.push(n); }); return out; }
function gambarBulk(el) {
  const b = $('#pdBulk', el), n = PD.sel.size; b.hidden = !n;
  if (!n) return;
  b.innerHTML = '<span>' + ic('square-check') + ' ' + n + ' dipilih</span><select class="select sm" id="pdBulkSt" aria-label="Status baru" style="width:auto;min-width:170px"><option value="">Ubah status ke…</option>' + STATUS.map(s => '<option>' + s + '</option>').join('') + '</select>' +
    '<button type="button" class="btn btn-sm btn-navy" data-pd="bulkSt">Terapkan</button><button type="button" class="btn btn-sm btn-soft" data-pd="bulkWa">' + ic('message-circle') + 'Kirim WA</button>' +
    '<button type="button" class="btn btn-sm btn-danger" data-pd="bulkDel">' + ic('trash-2') + 'Hapus</button><button type="button" class="btn btn-sm btn-ghost" data-pd="bulkX" style="margin-left:auto">Batal pilih</button>';
}
function pasangPendaftar(el) {
  const q = $('#pdQ', el);
  q.addEventListener('input', debounce(() => { PD.q = q.value.trim(); PD.hal = 1; gambarPd(el); }, 200));
  $('#pdJ', el).onchange = (e) => { PD.jenjang = e.target.value; PD.hal = 1; gambarPd(el); };
  $('#pdSort', el).onchange = (e) => { PD.sort = e.target.value; gambarPd(el); };
  el.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'pdAll') { const list = pdTersaring(pdList()), awal = (PD.hal - 1) * PD.per; list.slice(awal, awal + PD.per).forEach(p => t.checked ? PD.sel.add(p.id) : PD.sel.delete(p.id)); gambarPd(el); }
    else if (t.dataset.sel) { t.checked ? PD.sel.add(t.dataset.sel) : PD.sel.delete(t.dataset.sel); t.closest('tr').classList.toggle('sel', t.checked); gambarBulk(el); const all = $('#pdAll', el); if (all) all.checked = $$('[data-sel]', el).every(x => x.checked); }
    else if (t.id === 'pdPer2') { PD.per = Number(t.value); PD.hal = 1; gambarPd(el); }
  });
  el.addEventListener('click', async (e) => {
    const t = e.target, st = t.closest('[data-st]'), hal = t.closest('[data-hal]'), act = t.closest('[data-pd]'), tr = t.closest('tr[data-pid]');
    if (st) { PD.status = st.dataset.st; PD.hal = 1; gambarPd(el); return; }
    if (hal && !hal.disabled) { PD.hal = Number(hal.dataset.hal); gambarPd(el); $('#pdTbl', el).scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    if (act) return aksiMassal(el, act.dataset.pd, act);
    if (tr && !t.closest('td[data-m=chk]')) go('pendaftar', encodeURIComponent(tr.dataset.pid));
  });
}
async function aksiMassal(el, k, btn) {
  const pid = A.periodeId, list = pdList(), ids = [...PD.sel], pilih = list.filter(p => PD.sel.has(p.id));
  if (k === 'reset') { PD.q = ''; PD.status = ''; PD.jenjang = ''; $('#pdQ', el).value = ''; gambarPd(el); return; }
  if (k === 'bulkX') { PD.sel.clear(); gambarPd(el); return; }
  if (k === 'bulkWa') {
    A.blastPre = { judul: 'Pendaftar terpilih (' + pilih.length + ')', rows: pilih.map(p => ({ id: p.id, nama: p.nama, hp: p.no_wa, statusWA: p.StatusWA || '', vars: { token: p.token, jenjang: p.jenjang || '', status: p.status } })) };
    go('notifikasi', 'blast'); return;
  }
  if (k === 'bulkDel') {
    if (!(await confirmDlg({ title: 'Hapus ' + ids.length + ' pendaftar?', body: 'Data dan folder berkas di Google Drive dipindah ke Sampah. Tindakan ini tercatat di Audit Log.', ok: 'Hapus permanen', danger: true }))) return;
    btnLoading(btn, true, 'Menghapus…');
    const r = await api('pendaftar.delete', { ids });
    btnLoading(btn, false);
    if (!r.success) return toast(r.message, 'err');
    PD.sel.clear(); setPendaftarLokal(pid, list.filter(p => !ids.includes(p.id))); toast(r.message, 'ok'); return;
  }
  if (k === 'bulkSt') {
    const status = $('#pdBulkSt', el).value;
    if (!status) return toast('Pilih status tujuan terlebih dahulu.', 'warn');
    const ada = status !== 'Baru' && notifEventAda('STATUS_' + status.toUpperCase());
    const d = openDialog('<div class="row top"><span class="icon-pocket round">' + ic(ST_IKON[status]) + '</span><div class="grow"><h3 class="h-card">Ubah ' + ids.length + ' pendaftar → ' + esc(status) + '</h3><p class="small muted mt-8">' + esc(ST_DESK[status]) + '</p></div></div>' +
      '<div class="field"><label class="label" for="bkCat">Catatan untuk pendaftar (opsional)</label><textarea class="textarea" id="bkCat" rows="3" maxlength="1000" placeholder="Kosongkan untuk mempertahankan catatan masing-masing."></textarea></div>' +
      (ada ? '<div class="stack" style="gap:8px"><label class="row small" style="gap:10px"><input type="checkbox" class="chk" id="bkWa" checked>Kirim WhatsApp</label><label class="row small" style="gap:10px"><input type="checkbox" class="chk" id="bkEm" checked>Kirim email</label><p class="xs muted">Notifikasi masuk antrean & terkirim bertahap (anti-banned). Kanal yang dimatikan di Konfigurasi tidak dikirim.</p></div>' : '<p class="xs muted">Status "' + esc(status) + '" tidak memiliki notifikasi otomatis.</p>') +
      '<div class="dialog-actions"><button class="btn btn-soft" data-x>Batal</button><button class="btn btn-navy" data-ok>' + ic('check') + 'Terapkan</button></div>');
    $('[data-x]', d.el).onclick = () => d.close();
    $('[data-ok]', d.el).onclick = async (ev) => {
      const cat = $('#bkCat', d.el).value.trim(), b = ev.currentTarget;
      const body = { ids, status, kirimWa: !!(ada && $('#bkWa', d.el).checked), kirimEmail: !!(ada && $('#bkEm', d.el).checked) };
      if (cat) body.catatan = cat;
      btnLoading(b, true, 'Menyimpan…');
      const lama = list, baruL = list.map(p => PD.sel.has(p.id) ? Object.assign({}, p, { status }) : p);
      setPendaftarLokal(pid, baruL);
      const r = await api('pendaftar.status', body);
      btnLoading(b, false); d.close();
      if (!r.success) { setPendaftarLokal(pid, lama); return toast(r.message, 'err'); }
      PD.sel.clear(); setPendaftarLokal(pid, r.data); toast(r.message, 'ok');
    };
  }
}
function notifCfg() { return cacheGet('notif:cfg', true); }
function notifEventAda(ev) { const c = notifCfg(); if (!c) return true; const m = c.matriks && c.matriks[ev]; return !!m && (m.wa || m.email); }

// ---------- Detail pendaftar (laci lebar) ----------
function bukaDetail(el, id) {
  if (PD.dr && PD.drId === id) return;
  if (PD.dr) PD.dr.close(true);
  const slim = pdList().find(p => p.id === id) || {};
  PD.drId = id; PD.tab = 'jawaban';
  const dr = drawer({
    judul: slim.nama || 'Detail Pendaftar', sub: slim.token ? '<span class="mono">' + esc(slim.token) + '</span> · ' + esc(fmtWaktu(slim.tanggal_daftar)) : 'Memuat…', badge: slim.status ? statusBadge(slim.status) : '', wide: true, fokus: false,
    body: '<div class="det-grid"><div class="stack"><div class="sk" style="height:140px"></div><div class="sk" style="height:46px"></div><div class="sk" style="height:260px"></div></div><div class="sk" style="height:420px"></div></div>',
    foot: '<button class="btn btn-danger left" data-dt="del">' + ic('trash-2') + '<span class="hide-m">Hapus</span></button><a class="btn btn-wa" data-dt="wa" target="_blank" rel="noopener" href="' + esc(waLink(slim.no_wa, '')) + '">' + ic('message-circle') + 'Chat WhatsApp</a><button class="btn btn-soft" data-dt="tutup">Tutup</button>',
    onClose: () => { PD.dr = null; PD.drId = ''; if (/^#\/pendaftar\/./.test(location.hash)) history.replaceState(null, '', '#/pendaftar'); }
  });
  PD.dr = dr;
  $('[data-dt=tutup]', dr.el).onclick = () => dr.close();
  if (!notifCfg()) api('notif.config', {}).then(r => { if (r.success) { cacheSet('notif:cfg', r.data, true); const d = cacheGet('pdet:' + id, true); if (d && PD.drId === id) gambarDetail(el, dr, d); } });
  swr('pdet:' + id, 'pendaftar.detail', { id }, (d) => { if (PD.drId === id) gambarDetail(el, dr, d); }, { userKey: true, fresh: 15000, onError: (r) => { if (PD.drId === id) dr.body.innerHTML = emptyState('circle-alert', 'Gagal memuat detail', esc(r.message)); } });
}
function gambarDetail(el, dr, d) {
  const p = d.pendaftar, per = periodeById(p.periode_id) || {}, cfg = notifCfg() || {}, s = (A.boot && A.boot.settings) || {};
  $('.drawer-h h2', dr.el).textContent = p.nama;
  const hb = $('.drawer-h .badge', dr.el); if (hb) hb.outerHTML = statusBadge(p.status); else $('.drawer-h > div', dr.el).insertAdjacentHTML('afterbegin', statusBadge(p.status));
  $('.drawer-h p', dr.el).innerHTML = '<span class="mono">' + esc(p.token) + '</span> · ' + esc(fmtWaktu(p.tanggal_daftar));
  const wa = $('[data-dt=wa]', dr.el); wa.href = waLink(p.no_wa, 'Halo Bapak/Ibu orang tua/wali ' + p.nama + ', kami dari panitia PPDB ' + (s.nama_sekolah || '') + '. '); wa.hidden = !p.no_wa;
  $('[data-dt=del]', dr.el).onclick = () => hapusSatu(el, dr, p);
  const scrollY = dr.body.scrollTop;
  dr.body.innerHTML = '<div class="det-grid"><div class="stack" style="gap:16px;min-width:0">' +
    '<section class="dsec" style="gap:14px"><div class="row" style="gap:14px"><span class="avatar lg">' + esc(initials(p.nama)) + '</span><div class="grow"><b style="font-size:18px;color:var(--heading);display:block">' + esc(p.nama) + '</b>' +
    '<div class="row wrap small muted" style="gap:4px 12px"><span class="mono">' + esc(p.token) + '</span><button class="btn btn-icon sm btn-ghost" data-a="copy" data-text="' + esc(p.token) + '" aria-label="Salin token">' + ic('copy') + '</button>' + (p.is_dummy === true || String(p.is_dummy) === 'true' ? '<span class="badge b-soft nodot">Data contoh</span>' : '') + '</div></div></div>' +
    '<div class="kvs"><div><span>Jenjang</span><b>' + esc(p.jenjang || '—') + '</b></div><div><span>Jalur</span><b>' + esc(p.jalur || '—') + '</b></div>' +
    '<div><span>WhatsApp</span><b>' + esc(p.no_wa || '—') + ' ' + waBadge(p.StatusWA) + '</b></div><div><span>Email</span><b>' + esc(p.email || '—') + '</b></div>' +
    '<div><span>Periode</span><b>' + esc(per.nama_periode || p.periode_id) + '</b></div><div><span>Diperbarui</span><b>' + esc(relatif(p.diperbarui_pada)) + '</b></div></div></section>' +
    '<div class="tabs" id="dtTabs" role="tablist" style="margin-bottom:0"><button type="button" data-t="jawaban" role="tab">' + ic('file-text') + 'Data Formulir</button><button type="button" data-t="berkas" role="tab">' + ic('paperclip') + 'Berkas <span class="badge b-soft nodot">' + d.berkas.length + '</span></button><button type="button" data-t="riwayat" role="tab">' + ic('history') + 'Riwayat <span class="badge b-soft nodot">' + (d.log.length + d.notif.length) + '</span></button></div><div id="dtTab" class="stack" style="gap:14px"></div></div>' +
    '<aside class="stack" style="gap:16px;min-width:0">' + panelKeputusan(p, cfg) + '</aside></div>';
  const tab = (k) => { PD.tab = k; $$('#dtTabs button', dr.body).forEach(b => { b.classList.toggle('on', b.dataset.t === k); b.setAttribute('aria-selected', b.dataset.t === k); }); $('#dtTab', dr.body).innerHTML = k === 'berkas' ? tabBerkas(d) : k === 'riwayat' ? tabRiwayat(d) : tabJawaban(d); };
  $('#dtTabs', dr.body).onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) tab(b.dataset.t); };
  tab(PD.tab || 'jawaban');
  dr.body.scrollTop = scrollY;
  $('#dtTab', dr.body).addEventListener('click', (e) => { const b = e.target.closest('[data-bk]'); if (b) bukaBerkas(p, d.berkas.find(x => x.fileId === b.dataset.fid), b.dataset.bk, b); });
  pasangKeputusan(el, dr, d, cfg);
}
function tabJawaban(d) {
  if (!d.jawaban.length) return emptyState('file-question', 'Tidak ada jawaban', 'Pendaftar ini tidak memiliki data formulir.');
  const grup = {}, urut = [];
  d.jawaban.forEach(j => { const b = j.bagian || 'Lainnya'; if (!grup[b]) { grup[b] = []; urut.push(b); } grup[b].push(j); });
  const tampil = (v) => { if (Array.isArray(v)) return v.join(', '); if (/^\d{4}-\d{2}-\d{2}$/.test(String(v))) return fmtTgl(v, true); return v === '' || v == null ? '—' : String(v); };
  return urut.map(b => '<section class="dsec"><h3>' + ic(/orang tua|wali/i.test(b) ? 'users' : /berkas|dokumen/i.test(b) ? 'paperclip' : 'id-card') + esc(b) + '</h3><div class="kvs">' +
    grup[b].map(j => { const t = tampil(j.nilai); return '<div' + (t.length > 46 ? ' class="full"' : '') + '><span>' + esc(j.label) + '</span><b>' + nl2br(t) + '</b></div>'; }).join('') + '</div></section>').join('');
}
function tabBerkas(d) {
  if (!d.berkas.length) return emptyState('paperclip', 'Tidak ada berkas', 'Pendaftar ini tidak mengunggah berkas.');
  const p = d.pendaftar;
  return '<div class="stack" style="gap:10px">' + d.berkas.map(b => { const im = /^image\//.test(b.mime); return '<div class="berkas-row"><span class="fi' + (im ? ' img' : '') + '">' + ic(im ? 'image' : 'file-text') + '</span><div class="grow"><b style="color:var(--heading);display:block">' + esc(b.label) + '</b><span class="xs muted">' + esc(b.name) + ' · ' + esc(fmtUkuran(b.size)) + '</span></div>' +
    '<button type="button" class="btn btn-sm btn-soft" data-bk="lihat" data-fid="' + esc(b.fileId) + '">' + ic('eye') + 'Lihat</button><button type="button" class="btn btn-icon sm btn-ghost" data-bk="unduh" data-fid="' + esc(b.fileId) + '" aria-label="Unduh ' + esc(b.name) + '">' + ic('download') + '</button></div>'; }).join('') + '</div>' +
    '<p class="xs muted">' + ic('lock') + ' Berkas disimpan privat di Google Drive dan hanya bisa dibuka dari dashboard ini.' + (p.folder_id ? ' <a href="https://drive.google.com/drive/folders/' + encodeURIComponent(p.folder_id) + '" target="_blank" rel="noopener">Buka folder di Drive</a> (khusus akun pemilik).' : '') + '</p>';
}
function tabRiwayat(d) {
  const p = d.pendaftar, NAMA = { 'pendaftar.status': 'Status diubah', 'pendaftar.delete': 'Dihapus', 'crm.save': 'Kontak diperbarui' };
  const it = [{ w: p.tanggal_daftar, i: 'send', t: 'Formulir pendaftaran dikirim', s: 'Melalui portal publik' }]
    .concat(d.log.map(l => ({ w: l.waktu, i: 'user-cog', t: NAMA[l.aksi] || l.aksi, s: (l.detail || '') + ' · oleh ' + l.aktor })))
    .concat(d.notif.map(n => ({ w: n.waktu, i: n.kanal === 'WA' ? 'message-circle' : 'mail', t: (n.kanal === 'WA' ? 'WhatsApp' : 'Email') + ' · ' + String(n.event || '').replace(/_/g, ' ').toLowerCase(), s: n.status + ' → ' + n.tujuan + (n.status === 'Gagal' && n.respon ? ' (' + n.respon + ')' : ''), st: n.status })))
    .sort((a, b) => (toDate(b.w) || 0) - (toDate(a.w) || 0));
  return '<section class="dsec"><div class="tl-mini">' + it.map(x => '<div class="it"><span class="dt"' + (x.st === 'Gagal' ? ' style="background:var(--st-tol-bg);color:var(--danger)"' : x.st === 'Terkirim' ? ' style="background:var(--st-ok-bg);color:var(--st-ok-fg)"' : '') + '>' + ic(x.i) + '</span><div class="grow"><b class="small" style="color:var(--heading);display:block">' + esc(x.t) + '</b><span class="xs muted">' + esc(x.s) + '</span><div class="xs muted">' + esc(fmtWaktu(x.w)) + '</div></div></div>').join('') + '</div></section>';
}
function panelKeputusan(p, cfg) {
  return '<section class="dsec decision" style="gap:10px"><h3>' + ic('gavel') + 'Keputusan Panitia</h3>' + STATUS.map(s => '<label class="dec"><input type="radio" name="dSt" value="' + s + '"' + (p.status === s ? ' checked' : '') + '><div><b style="color:var(--heading)">' + ic(ST_IKON[s]) + ' ' + s + (p.status === s ? ' <span class="xs muted">(saat ini)</span>' : '') + '</b><p class="xs muted">' + esc(ST_DESK[s]) + '</p></div></label>').join('') +
    '<div class="field" style="margin-top:4px"><label class="label" for="dCat">Catatan untuk pendaftar</label><textarea class="textarea" id="dCat" rows="3" maxlength="1000" placeholder="Mis. Mohon bawa berkas asli saat daftar ulang.">' + esc(p.catatan || '') + '</textarea><p class="help">Tampil di halaman cek status &amp; ikut dalam notifikasi.</p></div>' +
    '<div class="stack" style="gap:8px" id="dKanal"></div><div><span class="xs muted" style="font-weight:800;letter-spacing:.06em">PRATINJAU PESAN WHATSAPP</span><div class="wa-preview" id="dPrev" style="margin-top:8px"></div></div>' +
    '<button type="button" class="btn btn-gold btn-block" id="dSave">' + ic('check') + 'Simpan Keputusan</button><button type="button" class="btn btn-soft btn-block" id="dNext">' + ic('skip-forward') + 'Simpan &amp; Berikutnya</button></section>';
}
function pasangKeputusan(el, dr, d, cfg) {
  const p = d.pendaftar, box = $('.decision', dr.body), s = (A.boot && A.boot.settings) || {};
  const upd = () => {
    const st = ($('[name=dSt]:checked', box) || {}).value || p.status, m = (cfg.matriks || {})['STATUS_' + st.toUpperCase()];
    const waOk = cfg.waAktif && cfg.tokenAda && m && m.wa && p.no_wa, emOk = cfg.emailAktif && m && m.email && p.email;
    const alasan = (kanal) => !m ? 'tidak ada notifikasi untuk status ini' : kanal === 'wa' ? (!cfg.waAktif || !cfg.tokenAda ? 'WhatsApp nonaktif' : !m.wa ? 'dimatikan di matriks' : 'tanpa nomor') : (!cfg.emailAktif ? 'email nonaktif' : !m.email ? 'dimatikan di matriks' : 'tanpa email');
    const awalWa = $('#dWa', box), awalEm = $('#dEm', box);
    $('#dKanal', box).innerHTML = '<label class="row small" style="gap:10px' + (waOk ? '' : ';opacity:.6') + '"><input type="checkbox" class="chk" id="dWa"' + (waOk && (!awalWa || awalWa.checked) ? ' checked' : '') + (waOk ? '' : ' disabled') + '>Kirim WhatsApp' + (waOk ? '' : ' <span class="xs muted">(' + alasan('wa') + ')</span>') + '</label>' +
      '<label class="row small" style="gap:10px' + (emOk ? '' : ';opacity:.6') + '"><input type="checkbox" class="chk" id="dEm"' + (emOk && (!awalEm || awalEm.checked) ? ' checked' : '') + (emOk ? '' : ' disabled') + '>Kirim email' + (emOk ? '' : ' <span class="xs muted">(' + alasan('em') + ')</span>') + '</label>';
    const link = (cfg.appUrl || '').replace(/[#?].*$/, '').replace(/\/?$/, '/') + '#/status/' + p.token;
    const per = periodeById(p.periode_id) || {};
    $('#dPrev', box).innerHTML = m ? waHtml(isiTemplate(m.pesan, { nama: p.nama, token: p.token, link: cfg.appUrl ? link : '(isi APP_URL di Konfigurasi)', periode: per.nama_periode || '', tahun: per.tahun_ajaran || '', status: st, catatan: $('#dCat', box).value.trim(), jenjang: p.jenjang || '', institusi: s.nama_sekolah || '' }).replace(/\n{3,}/g, '\n\n'))
      : esc('Status "' + st + '" tidak mengirim notifikasi.');
  };
  box.addEventListener('change', (e) => { if (e.target.name === 'dSt') upd(); });
  $('#dCat', box).addEventListener('input', debounce(upd, 150));
  upd();
  const simpan = async (btn, lanjut) => {
    const st = ($('[name=dSt]:checked', box) || {}).value, cat = $('#dCat', box).value.trim();
    const kirimWa = !!($('#dWa', box) || {}).checked, kirimEmail = !!($('#dEm', box) || {}).checked;
    const berikut = () => { const list = pdTersaring(pdList()), i = list.findIndex(x => x.id === p.id); return list.slice(i + 1).find(x => x.status === 'Baru') || list[i + 1] || null; };
    if (st === p.status && cat === (p.catatan || '')) { if (lanjut) { const n = berikut(); return n ? go('pendaftar', encodeURIComponent(n.id)) : toast('Tidak ada pendaftar berikutnya.', 'info'); } return toast('Tidak ada perubahan.', 'info'); }
    btnLoading(btn, true, 'Menyimpan…');
    const pid = p.periode_id, lamaList = cacheGet('pdf:' + pid, true) || [];
    if (lamaList.length) setPendaftarLokal(pid, lamaList.map(x => x.id === p.id ? Object.assign({}, x, { status: st }) : x));
    const r = await api('pendaftar.status', { ids: [p.id], status: st, catatan: cat, kirimWa, kirimEmail });
    btnLoading(btn, false);
    if (!r.success) { if (lamaList.length) setPendaftarLokal(pid, lamaList); return toast(r.message, 'err', 'Gagal menyimpan'); }
    setPendaftarLokal(pid, r.data);
    const n = berikut();
    p.status = st; p.catatan = cat; p.diperbarui_pada = new Date().toISOString();
    d.log.unshift({ waktu: p.diperbarui_pada, aktor: A.me.email, aksi: 'pendaftar.status', detail: 'Status → ' + st + (cat ? ' · ' + cat : '') });
    cacheSet('pdet:' + p.id, d, true);
    toast(r.message, 'ok');
    if (lanjut && n) { go('pendaftar', encodeURIComponent(n.id)); return; }
    if (PD.drId === p.id) gambarDetail(el, dr, d);
    if (kirimWa || kirimEmail) setTimeout(() => { if (PD.drId === p.id) swr('pdet:' + p.id, 'pendaftar.detail', { id: p.id }, (x) => { if (PD.drId === p.id) gambarDetail(el, dr, x); }, { userKey: true, force: true }); }, 2500);
  };
  $('#dSave', box).onclick = (e) => simpan(e.currentTarget, false);
  $('#dNext', box).onclick = (e) => simpan(e.currentTarget, true);
}
async function hapusSatu(el, dr, p) {
  if (!(await confirmDlg({ title: 'Hapus pendaftar ini?', body: p.nama + ' (' + p.token + ') beserta folder berkasnya akan dipindah ke Sampah Drive.', ok: 'Hapus', danger: true }))) return;
  const r = await api('pendaftar.delete', { ids: [p.id] });
  if (!r.success) return toast(r.message, 'err');
  const list = cacheGet('pdf:' + p.periode_id, true) || [];
  setPendaftarLokal(p.periode_id, list.filter(x => x.id !== p.id));
  cacheDel('pdet:' + p.id, true);
  dr.close(true); toast(r.message, 'ok');
}
async function ambilBerkas(p, b) {
  if (PD.blob[b.fileId]) return PD.blob[b.fileId];
  const r = await api('pendaftar.file', { id: p.id, fileId: b.fileId }, { timeout: 60000 });
  if (!r.success) throw new Error(r.message);
  const bin = atob(r.data.data), arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  const blob = new Blob([arr], { type: r.data.mime });
  return (PD.blob[b.fileId] = { blob, url: URL.createObjectURL(blob), name: r.data.name, mime: r.data.mime });
}
async function bukaBerkas(p, b, aksi, btn) {
  if (!b) return;
  btnLoading(btn, true, aksi === 'lihat' ? 'Memuat…' : '');
  try {
    const x = await ambilBerkas(p, b);
    if (aksi === 'unduh') return unduh(x.name, x.blob);
    const isi = /^image\//.test(x.mime) ? '<img src="' + x.url + '" alt="' + esc(b.label) + '" style="max-width:100%;max-height:72vh;display:block;margin:auto;border-radius:12px">'
      : x.mime === 'application/pdf' ? '<iframe src="' + x.url + '" title="' + esc(b.label) + '" style="width:100%;height:72vh;border:0;border-radius:12px;background:#fff"></iframe>' : '<p class="muted">Pratinjau tidak tersedia untuk tipe berkas ini.</p>';
    const d = openDialog('<div class="row between"><div style="min-width:0"><h3 class="h-card">' + esc(b.label) + '</h3><p class="xs muted">' + esc(x.name) + ' · ' + esc(fmtUkuran(b.size)) + '</p></div><div class="row" style="gap:6px"><button class="btn btn-sm btn-soft" data-un>' + ic('download') + 'Unduh</button><button class="btn btn-icon sm btn-ghost" data-x aria-label="Tutup">' + ic('x') + '</button></div></div>' + isi, { size: 'xwide' });
    $('[data-x]', d.el).onclick = () => d.close();
    $('[data-un]', d.el).onclick = () => unduh(x.name, x.blob);
  } catch (e) { toast(e.message || 'Berkas gagal dimuat.', 'err'); }
  finally { btnLoading(btn, false); }
}
