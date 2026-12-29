/* ==========================================================================
   formkit.js — perender & validator formulir dinamis (dipakai portal PPDB
   dan pratinjau Form Builder). Aturan validasi sama dengan server.
   ========================================================================== */
'use strict';

const FormKit = (function () {
  const TIPE = {
    teks: { label: 'Teks Singkat', icon: 'type' }, paragraf: { label: 'Paragraf', icon: 'align-left' }, angka: { label: 'Angka', icon: 'hash' },
    email: { label: 'Alamat Email', icon: 'at-sign' }, telepon: { label: 'Nomor WhatsApp', icon: 'phone' }, tanggal: { label: 'Tanggal', icon: 'calendar' },
    dropdown: { label: 'Dropdown', icon: 'chevron-down' }, radio: { label: 'Pilihan Tunggal', icon: 'circle-dot' }, checkbox: { label: 'Kotak Centang', icon: 'square-check' },
    file: { label: 'Unggah Berkas', icon: 'upload' }, info: { label: 'Teks Informasi', icon: 'info' }
  };
  const IKON_KARTU = ['school', 'book-open', 'graduation-cap', 'star', 'award', 'users'];

  function steps(fields) {
    const urut = [], map = {};
    (fields || []).forEach(f => { const b = f.bagian || 'Data Calon Siswa'; if (!map[b]) { map[b] = []; urut.push(b); } map[b].push(f); });
    return urut.map(n => ({ nama: n, fields: map[n] }));
  }
  function inputAttrs(f) {
    const v = f.validasi || {};
    let a = '';
    if (f.placeholder) a += ' placeholder="' + esc(f.placeholder) + '"';
    if (v.panjang) a += ' inputmode="numeric" maxlength="' + Number(v.panjang) + '"';
    if (v.maks && !v.panjang) a += ' maxlength="' + Number(v.maks) + '"';
    if (f.tipe === 'angka') a += ' inputmode="decimal"';
    if (f.tipe === 'telepon') a += ' inputmode="tel" autocomplete="tel"';
    if (f.tipe === 'email') a += ' autocomplete="email" autocapitalize="off"';
    if (f.peran === 'nama') a += ' autocomplete="name"';
    return a;
  }
  function labelHtml(f, forId) {
    return '<label class="label" ' + (forId ? 'for="' + forId + '"' : '') + '><span>' + esc(f.label) + (f.wajib ? '<span class="req" aria-hidden="true">*</span>' : '') + '</span><span class="xs muted" data-ok-' + esc(f.id) + '></span></label>';
  }
  /** HTML satu pertanyaan. opt.fileSlot(f) → isi khusus kolom unggah. */
  function field(f, val, opt) {
    opt = opt || {};
    const id = 'fk_' + f.id, full = f.lebar !== 'setengah' || ['paragraf', 'checkbox', 'file', 'info'].includes(f.tipe) || (f.tipe === 'radio' && f.validasi && f.validasi.kartu);
    const help = f.bantuan ? '<p class="help" id="' + id + '_h">' + esc(f.bantuan) + '</p>' : '';
    const desc = 'aria-describedby="' + id + '_e' + (f.bantuan ? ' ' + id + '_h' : '') + '"';
    let ctl = '';
    if (f.tipe === 'info') return '<div class="full info-box" data-fid="' + esc(f.id) + '">' + ic('info') + '<div>' + nl2br(f.label) + '</div></div>';
    if (['teks', 'angka', 'email', 'telepon', 'tanggal'].includes(f.tipe)) {
      const type = { teks: 'text', angka: 'text', email: 'email', telepon: 'tel', tanggal: 'date' }[f.tipe];
      ctl = '<input class="input" id="' + id + '" name="' + esc(f.id) + '" type="' + type + '" value="' + esc(val || '') + '"' + inputAttrs(f) + ' ' + desc + (f.wajib ? ' aria-required="true"' : '') + '>';
    } else if (f.tipe === 'paragraf') {
      ctl = '<textarea class="textarea" id="' + id + '" name="' + esc(f.id) + '" rows="3"' + inputAttrs(f) + ' ' + desc + '>' + esc(val || '') + '</textarea>';
    } else if (f.tipe === 'dropdown') {
      ctl = '<select class="select" id="' + id + '" name="' + esc(f.id) + '" ' + desc + '><option value="">' + esc(f.placeholder || '— Pilih —') + '</option>' +
        (f.opsi || []).map(o => '<option' + (o === val ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>';
    } else if (f.tipe === 'radio' && f.validasi && f.validasi.kartu) {
      ctl = '<div class="cards-opt" role="radiogroup" aria-label="' + esc(f.label) + '">' + (f.opsi || []).map((o, i) =>
        '<label class="card-opt"><input type="radio" name="' + esc(f.id) + '" value="' + esc(o) + '"' + (o === val ? ' checked' : '') + '><span class="ci">' + ic(IKON_KARTU[i % IKON_KARTU.length]) + '</span><span class="rd"></span><b>' + esc(o) + '</b></label>').join('') + '</div>';
    } else if (f.tipe === 'radio') {
      ctl = '<div class="opts ' + ((f.opsi || []).length === 2 ? 'grid2' : (f.opsi || []).length > 3 ? 'col' : '') + '" role="radiogroup" aria-label="' + esc(f.label) + '">' + (f.opsi || []).map(o =>
        '<label class="opt"><input type="radio" name="' + esc(f.id) + '" value="' + esc(o) + '"' + (o === val ? ' checked' : '') + '>' + esc(o) + '</label>').join('') + '</div>';
    } else if (f.tipe === 'checkbox') {
      const arr = [].concat(val || []);
      ctl = '<div class="opts col">' + (f.opsi || []).map(o => '<label class="opt"><input type="checkbox" name="' + esc(f.id) + '" value="' + esc(o) + '"' + (arr.includes(o) ? ' checked' : '') + '><span>' + esc(o) + '</span></label>').join('') + '</div>';
    } else if (f.tipe === 'file') {
      ctl = opt.fileSlot ? opt.fileSlot(f) : '<div class="drop">' + ic('upload') + '<span class="small">Unggah berkas (' + esc((f.fileTipe || '').toUpperCase()) + ', maks ' + (f.fileMaksMb || 2) + ' MB)</span></div>';
    }
    return '<div class="field ' + (full ? 'full' : '') + '" data-fid="' + esc(f.id) + '">' + (f.tipe === 'file' || f.tipe === 'radio' || f.tipe === 'checkbox' ? labelHtml(f) : labelHtml(f, id)) + ctl + help +
      '<p class="err" id="' + id + '_e" role="alert" hidden></p></div>';
  }
  function read(root, f) {
    const el = root.querySelector('[name="' + CSS.escape(f.id) + '"]');
    if (!el) return undefined;
    if (f.tipe === 'radio') { const c = root.querySelector('[name="' + CSS.escape(f.id) + '"]:checked'); return c ? c.value : ''; }
    if (f.tipe === 'checkbox') return $$('[name="' + CSS.escape(f.id) + '"]:checked', root).map(x => x.value);
    return String(el.value || '').trim();
  }
  function validate(f, v) {
    const kosong = Array.isArray(v) ? !v.length : !v;
    if (f.tipe === 'info') return '';
    if (kosong) return f.wajib ? (f.tipe === 'file' ? 'Berkas wajib diunggah.' : f.tipe === 'checkbox' || f.tipe === 'radio' || f.tipe === 'dropdown' ? 'Silakan pilih salah satu.' : 'Wajib diisi.') : '';
    if (f.tipe === 'file') return '';
    const val = f.validasi || {};
    if (f.tipe === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return 'Format email tidak valid (contoh: nama@email.com).';
    if (f.tipe === 'telepon' && !/^08\d{8,12}$/.test(hp08(v))) return 'Nomor tidak valid (contoh: 0812xxxxxxxx).';
    if (f.tipe === 'angka') {
      if (!/^-?\d+([.,]\d+)?$/.test(v)) return 'Harus berupa angka.';
      const n = Number(String(v).replace(',', '.'));
      if (val.min !== undefined && val.min !== '' && n < Number(val.min)) return 'Minimal ' + val.min + '.';
      if (val.max !== undefined && val.max !== '' && n > Number(val.max)) return 'Maksimal ' + val.max + '.';
    }
    if (val.panjang && String(v).replace(/\D/g, '').length !== Number(val.panjang)) return 'Harus ' + val.panjang + ' digit angka.';
    if (val.pola) { try { if (!new RegExp(val.pola).test(v)) return val.pesanPola || 'Format tidak sesuai.'; } catch (e) { } }
    if (val.maks && String(v).length > Number(val.maks)) return 'Maksimal ' + val.maks + ' karakter.';
    return '';
  }
  function showErr(root, fid, msg) {
    const w = root.querySelector('.field[data-fid="' + CSS.escape(fid) + '"]'); if (!w) return;
    const e = w.querySelector('.err');
    w.classList.toggle('invalid', !!msg);
    if (e) { e.hidden = !msg; e.innerHTML = msg ? ic('circle-alert') + esc(msg) : ''; }
    const c = w.querySelector('.input,.select,.textarea'); if (c) c.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }
  function markValid(root, fid, ok) {
    const w = root.querySelector('.field[data-fid="' + CSS.escape(fid) + '"]'); if (!w) return;
    w.classList.toggle('valid', !!ok);
  }
  function display(f, v) { if (Array.isArray(v)) return v.join(', '); if (f && f.tipe === 'tanggal' && v) return fmtTgl(v, true); return v == null || v === '' ? '—' : String(v); }
  return { TIPE, steps, field, read, validate, showErr, markValid, display };
})();
