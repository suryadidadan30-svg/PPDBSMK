/* ==========================================================================
   admin-konten.js — CRUD seluruh section landing page (satu mesin, banyak skema)
   Optimistic UI: toggle, urut, hapus langsung tampil lalu dikonfirmasi server.
   ========================================================================== */
'use strict';

const TINGKAT = ['Sekolah', 'Kecamatan', 'Kota/Kabupaten', 'Provinsi', 'Nasional', 'Internasional'];
const KONTEN_DEF = {
  Hero: { judul: 'Hero Banner', sub: 'Banner utama di atas beranda. Bila lebih dari satu, banner berganti otomatis setiap 7 detik.', folder: 'Hero',
    list: r => ({ t: [r.judul, r.judul_aksen].filter(Boolean).join(' '), s: r.subjudul, img: r.gambar_id }),
    secs: [['Teks Utama', 'type', [['judul', 'Judul baris 1', 't', { req: 1 }], ['judul_aksen', 'Judul baris 2 (warna aksen emas)', 't'], ['subjudul', 'Subjudul', 'ta']]],
      ['Tombol Ajakan', 'mouse-pointer-click', [['cta_label', 'Label tombol utama', 't', { ph: 'Jelajahi Sekolah' }], ['cta_link', 'Tautan tombol utama', 't', { ph: '#/profil', help: 'Contoh: #/daftar, #/profil, #/kontak, atau URL lengkap.' }], ['cta2_label', 'Label tombol kedua', 't'], ['cta2_link', 'Tautan tombol kedua', 't', { ph: '#/kontak' }]]],
      ['Lencana & Gambar', 'image', [['badge1', 'Lencana 1 (emas)', 't', { ph: 'Akreditasi A' }], ['badge2', 'Lencana 2', 't'], ['gambar_id', 'Foto latar (rasio lebar, min. 1600px)', 'img', { full: 1 }]]]] },
  Keunggulan: { judul: 'Keunggulan', sub: 'Strip 5 poin keunggulan tepat di bawah hero. Disarankan tepat 5 item.',
    list: r => ({ t: r.judul, s: r.deskripsi, icon: r.ikon }),
    secs: [['Isi', 'sparkles', [['judul', 'Judul', 't', { req: 1 }], ['deskripsi', 'Deskripsi singkat', 't', { ph: 'Maks. ±40 karakter' }], ['ikon', 'Ikon', 'icon', { full: 1 }]]]] },
  Profil: { judul: 'Profil Sekolah', sub: 'Bagian "Tentang Kami" beserta visi, misi, poin unggulan, dan statistik. Hanya item aktif teratas yang tampil.', folder: 'Profil',
    list: r => ({ t: r.judul, s: r.isi, img: r.gambar_id }),
    secs: [['Tentang Sekolah', 'building', [['judul', 'Judul', 't', { req: 1 }], ['isi', 'Paragraf profil', 'ta', { rows: 5 }]]],
      ['Gambar & Lencana', 'image', [['gambar_id', 'Foto gedung / suasana', 'img', { full: 1 }], ['badge_judul', 'Judul lencana', 't', { ph: 'Terakreditasi A Unggul' }], ['badge_sub', 'Keterangan lencana', 't']]],
      ['Visi & Misi', 'target', [['visi', 'Visi', 'ta'], ['misi', 'Misi', 'lines', { help: 'Satu misi per baris.' }]]],
      ['Poin Unggulan & Statistik', 'list-checks', [['poin', 'Poin unggulan', 'pairs', { help: 'Satu per baris: Judul|Deskripsi' }], ['statistik', 'Statistik (maks. 3)', 'pairs', { help: 'Satu per baris: Angka|Label, contoh 98%|Tembus PTN' }]]]] },
  Prestasi: { judul: 'Prestasi', sub: 'Kartu prestasi siswa. Tiga teratas tampil di beranda, sisanya lewat tombol "Lihat Seluruh Prestasi".', folder: 'Prestasi',
    list: r => ({ t: r.judul, s: [r.tingkat, r.tahun, r.peraih].filter(Boolean).join(' · '), img: r.gambar_id }),
    secs: [['Detail Prestasi', 'trophy', [['judul', 'Nama prestasi', 't', { req: 1, full: 1 }], ['peraih', 'Peraih', 't', { ph: 'Nama siswa / tim' }], ['tingkat', 'Tingkat', 'sel', { opsi: TINGKAT }], ['tahun', 'Tahun', 't', { ph: String(new Date().getFullYear()) }], ['penghargaan', 'Penghargaan', 't', { ph: 'Medali Emas' }], ['deskripsi', 'Deskripsi', 'ta', { full: 1 }]]],
      ['Foto', 'image', [['gambar_id', 'Foto prestasi (16:9)', 'img', { full: 1 }]]]] },
  Fasilitas: { judul: 'Fasilitas', sub: 'Sarana prasarana sekolah. Foto opsional — tanpa foto, ikon yang tampil.', folder: 'Fasilitas',
    list: r => ({ t: r.nama, s: r.deskripsi, img: r.gambar_id, icon: r.ikon }),
    secs: [['Fasilitas', 'building-2', [['nama', 'Nama fasilitas', 't', { req: 1 }], ['deskripsi', 'Deskripsi', 'ta'], ['ikon', 'Ikon', 'icon', { full: 1 }], ['gambar_id', 'Foto (opsional)', 'img', { full: 1 }]]]] },
  Berita: { judul: 'Berita', sub: 'Artikel & pengumuman. Berita berstatus Draf tidak tampil di situs.', folder: 'Berita', urutTgl: true, toggleKey: 'status',
    list: r => ({ t: r.judul, s: [r.kategori, fmtTgl(r.tanggal), r.status === 'Draf' ? 'Draf' : ''].filter(Boolean).join(' · '), img: r.gambar_id }),
    secs: [['Bagian 1: Informasi Utama Berita', 'text', [['judul', 'Judul berita', 't', { req: 1, full: 1, maks: 120 }], ['slug', 'Slug URL (otomatis)', 'slug', { full: 1 }], ['kategori', 'Kategori', 'dl', { opsi: ['Pengumuman', 'Akademik', 'Prestasi', 'Kegiatan', 'PPDB'] }], ['tanggal', 'Tanggal terbit', 'date'], ['ringkasan', 'Ringkasan singkat (tampil di kartu)', 'ta', { full: 1, maks: 300 }]]],
      ['Bagian 2: Isi Artikel', 'file-text', [['isi', 'Isi artikel lengkap', 'rte', { full: 1 }]]],
      ['Bagian 3: Sampul & Google Drive', 'image', [['gambar_id', 'Gambar sampul (16:9)', 'img', { full: 1 }]]]] },
  Kegiatan: { judul: 'Kegiatan', sub: 'Galeri kegiatan & ekstrakurikuler.', folder: 'Kegiatan',
    list: r => ({ t: r.nama, s: [r.kategori, fmtTgl(r.tanggal)].filter(Boolean).join(' · '), img: r.gambar_id }),
    secs: [['Kegiatan', 'calendar-days', [['nama', 'Nama kegiatan', 't', { req: 1, full: 1 }], ['kategori', 'Label kategori', 't', { ph: 'Apresiasi Budaya' }], ['tanggal', 'Tanggal', 'date'], ['deskripsi', 'Deskripsi', 'ta', { full: 1 }], ['gambar_id', 'Foto (portrait/persegi)', 'img', { full: 1 }]]]] },
  Biaya: { judul: 'Biaya Pendidikan', sub: 'Kartu biaya per jenjang. Tandai satu sebagai unggulan untuk disorot.',
    list: r => ({ t: r.kategori, s: fmtRp(r.nominal) + (Number(r.spp) ? ' · SPP ' + fmtRp(r.spp) : '') + (String(r.unggulan) === 'true' || r.unggulan === true ? ' · Unggulan' : ''), icon: 'wallet' }),
    secs: [['Kartu Biaya', 'wallet', [['kategori', 'Nama jenjang / kategori', 't', { req: 1, ph: 'Jenjang SMP' }], ['subjudul', 'Keterangan kelas', 't', { ph: 'Kelas 7 s/d 9' }], ['komponen', 'Label biaya utama', 't', { ph: 'Uang Pangkal (sekali bayar)' }], ['nominal', 'Nominal (Rp)', 'rp'], ['spp', 'SPP bulanan (Rp)', 'rp'], ['keterangan', 'Teks pita unggulan', 't', { ph: 'Paling Diminati' }], ['unggulan', 'Sorot sebagai unggulan', 'sw'], ['fitur', 'Fasilitas yang didapat', 'lines', { full: 1, help: 'Satu poin per baris.' }]]]] },
  Kontak: { judul: 'Kontak & Peta', sub: 'Alamat, telepon, WhatsApp, email, jam layanan, peta, dan media sosial.', tunggal: true,
    secs: [['Kontak Utama', 'contact', [['alamat', 'Alamat lengkap', 'ta', { full: 1 }], ['telepon', 'Telepon kantor', 't'], ['wa', 'WhatsApp helpdesk', 't', { ph: '0812xxxxxxxx' }], ['email', 'Email resmi', 't'], ['jam_layanan', 'Jam layanan', 'ta', { help: 'Boleh beberapa baris.' }]]],
      ['Peta Lokasi', 'map', [['lat', 'Latitude', 't', { ph: '-6.2441' }], ['lng', 'Longitude', 't', { ph: '106.7991' }], ['maps_embed', 'URL / kode embed Google Maps (opsional)', 'ta', { full: 1, help: 'Kosongkan untuk memakai koordinat atau alamat. Dari Google Maps: Bagikan → Sematkan peta → salin.' }]]],
      ['Media Sosial', 'share-2', [['instagram', 'Instagram (URL)', 't'], ['youtube', 'YouTube (URL)', 't'], ['facebook', 'Facebook (URL)', 't'], ['tiktok', 'TikTok (URL)', 't']]]] }
};

regPage('konten', { title: (p) => (KONTEN_DEF[p] || {}).judul || 'Konten', group: 'Manajemen Konten', multi: true, render: renderKonten });

function renderKonten(el, sheet, baru) {
  const def = KONTEN_DEF[sheet];
  if (!def) { el.innerHTML = emptyState('circle-alert', 'Bagian tidak dikenal', ''); return; }
  if (baru) {
    el.innerHTML = pageHead(def.judul, esc(def.sub), (def.tunggal ? '' : '<button class="btn btn-gold" data-k="add">' + ic('plus') + 'Tambah ' + esc(def.judul) + '</button>') + '<a class="btn btn-soft" href="index.html#/' + ({ Hero: 'beranda', Keunggulan: 'beranda', Profil: 'profil', Prestasi: 'prestasi', Fasilitas: 'fasilitas', Berita: 'berita', Kegiatan: 'kegiatan', Biaya: 'biaya', Kontak: 'kontak' }[sheet]) + '" target="_blank" rel="noopener">' + ic('external-link') + 'Lihat di situs</a>') +
      '<div id="kBody"></div>';
    el.addEventListener('click', (e) => onKontenClick(e, el, sheet));
  }
  const body = $('#kBody', el);
  if (!cacheGet('konten:' + sheet, true)) body.innerHTML = '<div class="panel">' + new Array(4).fill('<div class="citem"><div class="sk" style="width:56px;height:40px"></div><div class="grow"><div class="sk" style="height:14px;width:50%"></div><div class="sk mt-8" style="height:12px;width:70%"></div></div></div>').join('') + '</div>';
  swr('konten:' + sheet, 'konten.list', { sheet }, (d) => gambarKonten(el, sheet, d.rows || []), { userKey: true, fresh: 30000, onError: (r) => { body.innerHTML = '<div class="panel">' + emptyState('wifi-off', 'Gagal memuat', esc(r.message), '<button class="btn btn-soft btn-sm" data-k="reload">Coba lagi</button>') + '</div>'; } });
}
function kontenLokal(sheet) { return (cacheGet('konten:' + sheet, true) || { rows: [] }).rows || []; }
function simpanLokal(sheet, rows) { cacheSet('konten:' + sheet, { rows, tunggal: !!KONTEN_DEF[sheet].tunggal }, true); }

function gambarKonten(el, sheet, rows) {
  const def = KONTEN_DEF[sheet], body = $('#kBody', el);
  if (def.tunggal) { if (!body.dataset.form) { body.dataset.form = '1'; body.innerHTML = '<form class="stack" id="kForm" style="gap:18px">' + formKonten(def, rows[0] || {}) + '<div class="row" style="justify-content:flex-end"><button class="btn btn-gold btn-lg" id="kSave">' + ic('save') + 'Simpan Kontak</button></div></form>'; bindFormKonten(body); $('#kForm', body).addEventListener('submit', (e) => { e.preventDefault(); simpanKonten(sheet, (rows[0] || {}).id, $('#kForm', body), $('#kSave', body)); }); } return; }
  const q = (body.dataset.q || '').toLowerCase();
  const tampil = rows.filter(r => !q || JSON.stringify(def.list(r)).toLowerCase().includes(q));
  const aktif = (r) => def.toggleKey === 'status' ? r.status !== 'Draf' : !(r.aktif === false || String(r.aktif).toLowerCase() === 'false');
  body.innerHTML = '<div class="toolbar" style="margin-bottom:14px"><div class="input-ic">' + ic('search') + '<input class="input" id="kQ" placeholder="Cari ' + esc(def.judul.toLowerCase()) + '…" value="' + esc(body.dataset.q || '') + '"></div><span class="small muted">' + rows.length + ' item' + (def.urutTgl ? ' · diurutkan terbaru' : ' · seret untuk mengurutkan') + '</span></div>' +
    '<div class="panel" style="overflow:hidden">' + (tampil.length ? '<div class="clist" id="kList">' + tampil.map((r, i) => {
      const L = def.list(r);
      return '<div class="citem ' + (aktif(r) ? '' : 'off') + '" data-id="' + esc(r.id) + '" ' + (!def.urutTgl && !q ? 'draggable="true"' : '') + '>' +
        (!def.urutTgl ? '<span class="handle" aria-hidden="true">' + ic('grip-vertical') + '</span>' : '') +
        '<div class="thumb-sm media">' + (L.img ? img(L.img, 200, '') : '<span class="ph" style="color:var(--blue)">' + ic(L.icon || 'file-text') + '</span>') + '</div>' +
        '<div class="tt"><b>' + esc(L.t || '(tanpa judul)') + '</b><span>' + esc(L.s || '') + '</span></div><div class="act">' +
        (r.is_dummy === true || String(r.is_dummy) === 'true' ? '<span class="badge b-soft nodot" title="Data contoh — terhapus saat Hapus Data Dummy">Contoh</span>' : '') +
        sw('aktif', aktif(r), '', 'data-k="toggle" aria-label="' + (def.toggleKey === 'status' ? 'Terbitkan' : 'Tampilkan') + '"') +
        (!def.urutTgl && !q ? '<button class="btn btn-icon sm btn-ghost mv" data-k="up" aria-label="Naikkan"' + (i === 0 ? ' disabled' : '') + '>' + ic('chevron-up') + '</button><button class="btn btn-icon sm btn-ghost mv" data-k="down" aria-label="Turunkan"' + (i === tampil.length - 1 ? ' disabled' : '') + '>' + ic('chevron-down') + '</button>' : '') +
        '<button class="btn btn-icon sm btn-ghost" data-k="edit" aria-label="Ubah">' + ic('pencil') + '</button><button class="btn btn-icon sm btn-ghost" data-k="del" aria-label="Hapus" style="color:var(--danger)">' + ic('trash-2') + '</button></div></div>';
    }).join('') + '</div>' : emptyState('inbox', q ? 'Tidak ada yang cocok' : 'Belum ada ' + def.judul.toLowerCase(), q ? '' : 'Tambahkan item pertama agar tampil di situs.', q ? '' : '<button class="btn btn-gold btn-sm" data-k="add">' + ic('plus') + 'Tambah</button>')) + '</div>';
  const inp = $('#kQ', body);
  inp.addEventListener('input', debounce(() => { body.dataset.q = inp.value.trim(); gambarKonten(el, sheet, kontenLokal(sheet)); const n = $('#kQ', body); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250));
  $$('.citem [data-k=toggle]', body).forEach(c => c.addEventListener('change', () => toggleKonten(el, sheet, c.closest('.citem').dataset.id, c.checked)));
  pasangSeret(el, sheet);
}

function onKontenClick(e, el, sheet) {
  const b = e.target.closest('[data-k]'); if (!b || b.dataset.k === 'toggle') return;
  const id = b.closest('.citem') && b.closest('.citem').dataset.id, rows = kontenLokal(sheet);
  if (b.dataset.k === 'add') bukaEditor(el, sheet, null);
  else if (b.dataset.k === 'edit') bukaEditor(el, sheet, rows.find(r => r.id === id));
  else if (b.dataset.k === 'del') hapusKonten(el, sheet, id);
  else if (b.dataset.k === 'up' || b.dataset.k === 'down') {
    const i = rows.findIndex(r => r.id === id), j = i + (b.dataset.k === 'up' ? -1 : 1);
    if (j < 0 || j >= rows.length) return;
    const n = rows.slice(); [n[i], n[j]] = [n[j], n[i]]; urutkan(el, sheet, n, rows);
  } else if (b.dataset.k === 'reload') renderKonten(el, sheet, false);
}
function pasangSeret(el, sheet) {
  let dari = null;
  $$('.citem[draggable]', el).forEach(it => {
    it.addEventListener('dragstart', (e) => { dari = it.dataset.id; it.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; });
    it.addEventListener('dragend', () => { it.classList.remove('drag'); $$('.citem.over', el).forEach(x => x.classList.remove('over')); });
    it.addEventListener('dragover', (e) => { e.preventDefault(); $$('.citem.over', el).forEach(x => x.classList.remove('over')); it.classList.add('over'); });
    it.addEventListener('drop', (e) => {
      e.preventDefault(); const ke = it.dataset.id; if (!dari || dari === ke) return;
      const rows = kontenLokal(sheet), n = rows.filter(r => r.id !== dari), idx = n.findIndex(r => r.id === ke);
      n.splice(idx, 0, rows.find(r => r.id === dari)); urutkan(el, sheet, n, rows);
    });
  });
}
async function urutkan(el, sheet, baru, lama) {
  simpanLokal(sheet, baru); gambarKonten(el, sheet, baru);
  const r = await api('konten.reorder', { sheet, ids: baru.map(x => x.id) });
  if (!r.success) { simpanLokal(sheet, lama); gambarKonten(el, sheet, lama); toast(r.message, 'err', 'Urutan gagal disimpan'); }
}
async function toggleKonten(el, sheet, id, on) {
  const def = KONTEN_DEF[sheet], rows = kontenLokal(sheet), lama = JSON.parse(JSON.stringify(rows)), r0 = rows.find(r => r.id === id);
  if (def.toggleKey === 'status') r0.status = on ? 'Terbit' : 'Draf'; else r0.aktif = on;
  simpanLokal(sheet, rows); gambarKonten(el, sheet, rows);
  const r = await api('konten.toggle', { sheet, id, aktif: on });
  if (!r.success) { simpanLokal(sheet, lama); gambarKonten(el, sheet, lama); toast(r.message, 'err'); }
  else toast(on ? (def.toggleKey === 'status' ? 'Berita diterbitkan.' : 'Ditampilkan di situs.') : (def.toggleKey === 'status' ? 'Disimpan sebagai draf.' : 'Disembunyikan dari situs.'), 'ok');
}
async function hapusKonten(el, sheet, id) {
  const rows = kontenLokal(sheet), r0 = rows.find(r => r.id === id), L = KONTEN_DEF[sheet].list(r0 || {});
  if (!(await confirmDlg({ title: 'Hapus item ini?', body: '"' + (L.t || '') + '" akan dihapus permanen dari situs.', ok: 'Hapus', danger: true }))) return false;
  const sisa = rows.filter(r => r.id !== id); simpanLokal(sheet, sisa); gambarKonten(el, sheet, sisa);
  const r = await api('konten.delete', { sheet, ids: [id] });
  if (!r.success) { simpanLokal(sheet, rows); gambarKonten(el, sheet, rows); toast(r.message, 'err'); return false; }
  toast('Item dihapus.', 'ok'); return true;
}

// ---------- Formulir konten ----------
function fieldKonten(f, r) {
  const [k, label, tipe, o = {}] = f, v = r[k] == null ? '' : r[k], id = 'kf_' + k;
  const lbl = '<label class="label" for="' + id + '"><span>' + esc(label) + (o.req ? '<span class="req">*</span>' : '') + '</span>' + (o.maks ? '<span class="xs muted" data-cnt="' + k + '">' + String(v).length + '/' + o.maks + '</span>' : '') + '</label>';
  const help = o.help ? '<p class="help">' + esc(o.help) + '</p>' : '';
  const wrap = (inner, full) => '<div class="field ' + (full || o.full ? 'full' : '') + '">' + inner + '</div>';
  if (tipe === 't') return wrap(lbl + '<input class="input" id="' + id + '" name="' + k + '" value="' + esc(v) + '" placeholder="' + esc(o.ph || '') + '"' + (o.maks ? ' maxlength="' + o.maks + '"' : '') + (o.req ? ' required' : '') + '>' + help);
  if (tipe === 'ta' || tipe === 'lines' || tipe === 'pairs') return wrap(lbl + '<textarea class="textarea" id="' + id + '" name="' + k + '" rows="' + (o.rows || (tipe === 'ta' ? 3 : 4)) + '" placeholder="' + esc(o.ph || (tipe === 'pairs' ? 'Judul|Keterangan' : '')) + '"' + (o.maks ? ' maxlength="' + o.maks + '"' : '') + '>' + esc(v) + '</textarea>' + help, tipe !== 'ta' || o.full);
  if (tipe === 'rp') return wrap(lbl + '<div class="input-ic"><span style="position:absolute;left:14px;top:50%;transform:translateY(-50%);color:var(--muted);font-weight:700;font-size:14px">Rp</span><input class="input tabular" style="padding-left:42px" id="' + id + '" name="' + k + '" inputmode="numeric" data-rp value="' + esc(v ? fmtAngka(v) : '') + '"></div>' + help);
  if (tipe === 'date') return wrap(lbl + '<input class="input" type="date" id="' + id + '" name="' + k + '" value="' + esc(String(v).slice(0, 10)) + '">' + help);
  if (tipe === 'sel') return wrap(lbl + '<select class="select" id="' + id + '" name="' + k + '"><option value="">— Pilih —</option>' + o.opsi.map(x => '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select>' + help);
  if (tipe === 'dl') return wrap(lbl + '<input class="input" id="' + id + '" name="' + k + '" list="dl_' + k + '" value="' + esc(v) + '"><datalist id="dl_' + k + '">' + o.opsi.map(x => '<option value="' + esc(x) + '">').join('') + '</datalist>' + help);
  if (tipe === 'sw') return wrap('<div class="row between" style="min-height:46px">' + '<span class="label">' + esc(label) + '</span>' + sw(k, v === true || String(v) === 'true') + '</div>' + help);
  if (tipe === 'img') return wrap('<span class="label">' + esc(label) + '</span>' + imgPicker(k, v, o.folder) + help, true);
  if (tipe === 'icon') return wrap('<span class="label">' + esc(label) + '</span>' + iconPicker(k, v) + help, true);
  if (tipe === 'slug') return wrap('<span class="label">' + esc(label) + '</span><div class="row" style="gap:8px"><code class="code grow" id="kSlug" style="padding:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">#/berita/' + esc(v || '…') + '</code><input type="hidden" name="slug" value="' + esc(v) + '"></div><p class="help">Dibuat otomatis dari judul saat disimpan.</p>', true);
  if (tipe === 'rte') return wrap('<span class="label">' + esc(label) + '</span><div class="rte"><div class="rte-bar">' +
    [['bold', 'bold', 'Tebal'], ['italic', 'italic', 'Miring'], ['underline', 'underline', 'Garis bawah'], ['h3', 'heading-3', 'Subjudul'], ['insertUnorderedList', 'list', 'Daftar'], ['insertOrderedList', 'list-ordered', 'Daftar bernomor'], ['quote', 'quote', 'Kutipan'], ['link', 'link', 'Tautan'], ['image', 'image-plus', 'Sisipkan gambar'], ['code', 'code', 'Lihat HTML']]
      .map(b => '<button type="button" data-rte="' + b[0] + '" title="' + b[2] + '" aria-label="' + b[2] + '">' + ic(b[1]) + '</button>').join('') +
    '</div><div class="rte-ed" contenteditable="true" data-rte-name="' + k + '" aria-label="' + esc(label) + '">' + (v || '<p></p>') + '</div><textarea hidden data-rte-src></textarea></div>', true);
  return '';
}
function formKonten(def, r) {
  return def.secs.map(s => '<section class="dsec"><h3>' + ic(s[1]) + esc(s[0]) + '</h3><div class="form-grid">' + s[2].map(f => fieldKonten([f[0], f[1], f[2], Object.assign({ folder: def.folder }, f[3] || {})], r)).join('') + '</div></section>').join('');
}
function bindFormKonten(root) {
  bindImgPickers(root); bindIconPickers(root);
  $$('[data-rp]', root).forEach(i => i.addEventListener('input', () => { const n = i.value.replace(/\D/g, ''); i.value = n ? Number(n).toLocaleString('id-ID') : ''; }));
  $$('[data-cnt]', root).forEach(c => { const inp = $('[name="' + c.dataset.cnt + '"]', root); const max = inp.maxLength; inp.addEventListener('input', () => { c.textContent = inp.value.length + '/' + max; }); });
  const judul = $('[name=judul]', root), slug = $('#kSlug', root);
  if (judul && slug) judul.addEventListener('input', () => { if (!$('[name=slug]', root).value) slug.textContent = '#/berita/' + (judul.value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || '…'); });
  $$('.rte', root).forEach(rte => {
    const ed = $('.rte-ed', rte), src = $('[data-rte-src]', rte);
    ed.addEventListener('paste', (e) => { e.preventDefault(); const t = (e.clipboardData || window.clipboardData).getData('text/plain'); document.execCommand('insertText', false, t); });
    $('.rte-bar', rte).addEventListener('click', (e) => {
      const b = e.target.closest('[data-rte]'); if (!b) return; const c = b.dataset.rte;
      if (c === 'code') { const on = src.hidden; if (on) { src.value = ed.innerHTML; src.hidden = false; ed.hidden = true; } else { ed.innerHTML = src.value; src.hidden = true; ed.hidden = false; } return; }
      ed.focus();
      if (c === 'h3') document.execCommand('formatBlock', false, 'h3');
      else if (c === 'quote') document.execCommand('formatBlock', false, 'blockquote');
      else if (c === 'link') { const u = prompt('URL tautan (https://…)'); if (u && /^https?:\/\//.test(u)) document.execCommand('createLink', false, u); }
      else if (c === 'image') { const u = prompt('URL gambar atau ID file Google Drive'); if (u) document.execCommand('insertImage', false, imgSrc(u.trim(), 1200)); }
      else document.execCommand(c, false, null);
    });
  });
}
function bacaFormKonten(root) {
  const d = formData(root);
  $$('[data-rp]', root).forEach(i => { d[i.name] = Number(i.value.replace(/\D/g, '')) || 0; });
  $$('.rte', root).forEach(rte => { const ed = $('.rte-ed', rte), src = $('[data-rte-src]', rte); d[ed.dataset.rteName] = src.hidden ? ed.innerHTML : src.value; });
  return d;
}
function bukaEditor(el, sheet, row) {
  const def = KONTEN_DEF[sheet], r = row || {}, baruItem = !row;
  let dirty = false;
  const isBerita = sheet === 'Berita';
  const dr = drawer({
    judul: (baruItem ? 'Tambah ' : 'Ubah ') + def.judul, sub: 'Modul konten landing page' + (r.id ? ' · <span class="mono">' + esc(r.id) + '</span>' : ''),
    badge: r.is_dummy === true || String(r.is_dummy) === 'true' ? '<span class="badge b-soft nodot" style="margin-bottom:6px">Data contoh · berubah jadi data asli setelah disimpan</span>' : '',
    wide: isBerita, body: '<form id="kEd" class="stack" style="gap:18px" novalidate>' + formKonten(def, r) + '</form>',
    foot: (baruItem ? '' : '<button class="btn btn-danger left" data-ed="del">' + ic('trash-2') + 'Hapus</button>') + '<button class="btn btn-soft" data-ed="batal">Batal</button>' +
      (isBerita ? '<button class="btn btn-soft" data-ed="draf">Simpan Draf</button><button class="btn btn-gold" data-ed="simpan">' + ic('send') + 'Simpan &amp; Tayangkan</button>' : '<button class="btn btn-gold" data-ed="simpan">' + ic('save') + 'Simpan</button>'),
    cekTutup: () => dirty ? confirmDlg({ title: 'Buang perubahan?', body: 'Perubahan pada formulir ini belum disimpan.', ok: 'Buang', danger: true }) : Promise.resolve(true)
  });
  const form = $('#kEd', dr.el);
  bindFormKonten(form);
  form.addEventListener('input', () => { dirty = true; });
  $('[data-ed=batal]', dr.el).onclick = () => dr.close();
  const del = $('[data-ed=del]', dr.el); if (del) del.onclick = async () => { dirty = false; if (await hapusKonten(el, sheet, r.id)) dr.close(true); };
  const simpan = async (btn, status) => {
    const ok = await simpanKonten(sheet, r.id, form, btn, status);
    if (ok) { dirty = false; dr.close(true); renderKonten(el, sheet, false); }
  };
  $('[data-ed=simpan]', dr.el).onclick = (e) => simpan(e.currentTarget, isBerita ? 'Terbit' : undefined);
  const draf = $('[data-ed=draf]', dr.el); if (draf) draf.onclick = (e) => simpan(e.currentTarget, 'Draf');
}
async function simpanKonten(sheet, id, form, btn, status) {
  const def = KONTEN_DEF[sheet], d = bacaFormKonten(form);
  const wajib = def.secs.flatMap(s => s[2]).filter(f => f[3] && f[3].req && !String(d[f[0]] || '').trim());
  if (wajib.length) { toast('Lengkapi: ' + wajib.map(f => f[1]).join(', '), 'warn'); const i = $('[name="' + wajib[0][0] + '"]', form); i && i.focus(); return false; }
  if (status) d.status = status;
  if (id) d.id = id;
  btnLoading(btn, true, 'Menyimpan…');
  const r = await api('konten.save', { sheet, row: d });
  btnLoading(btn, false);
  if (!r.success) { toast(r.message, 'err', 'Gagal menyimpan'); return false; }
  const rows = kontenLokal(sheet), i = rows.findIndex(x => x.id === r.data.id);
  if (i > -1) rows[i] = r.data; else if (def.urutTgl) rows.unshift(r.data); else rows.push(r.data);
  simpanLokal(sheet, rows);
  toast(status === 'Draf' ? 'Disimpan sebagai draf.' : 'Tersimpan & langsung tampil di situs.', 'ok');
  return true;
}
