# School Profile & PPDB Hub — Frontend

Situs profil sekolah + portal **PPDB online** + **dashboard admin** dalam satu paket statis (HTML/CSS/JavaScript murni, tanpa build). Data disimpan di Google Sheets melalui backend **Google Apps Script** (REST API, dipasang terpisah).

## Isi folder

```
index.html            Situs publik: landing page, formulir PPDB, cek status, berita
admin.html            Dashboard admin (login Google OAuth 2.0 + akses darurat)
.nojekyll             Agar GitHub Pages menyajikan berkas apa adanya
css/app.css           Sistem desain (terang/gelap) + halaman publik
css/admin.css         Tampilan dashboard
js/config.js          ⚙️ URL backend Apps Script (satu-satunya yang wajib diubah)
js/core.js            Klien API (cache SWR, retry, idempotensi), utilitas, tema
js/formkit.js         Mesin formulir dinamis (dipakai portal & Form Builder)
js/public.js          Situs publik (SPA)
js/admin*.js          Halaman dashboard
js/icons.js           Ikon Lucide (subset)
assets/favicon.svg
```

## Memasang

1. Pasang backend Apps Script dan salin URL Web App (`…/exec`).
2. Isi `GAS_URL` di `js/config.js`.
3. Terbitkan folder ini (folder yang berisi `index.html`) ke GitHub Pages lewat terminal.

Langkah lengkap untuk pemula ada di **[PANDUAN-INSTALASI.md](PANDUAN-INSTALASI.md)**.

## Alamat penting

| Halaman | Alamat |
|---|---|
| Situs publik | `https://USERNAME.github.io/REPO/` |
| Formulir PPDB | `https://USERNAME.github.io/REPO/#/daftar` |
| Cek status | `https://USERNAME.github.io/REPO/#/status` |
| Dashboard | `https://USERNAME.github.io/REPO/admin.html` |

## Catatan teknis

- Tanpa *framework* dan tanpa langkah *build*; pustaka eksternal hanya dimuat saat dibutuhkan (Google Identity Services saat login, SheetJS saat ekspor/impor Excel).
- Navigasi SPA berbasis hash dengan halaman yang tetap tersimpan di DOM, data tampil dari cache lokal lalu diperbarui di latar (*stale-while-revalidate*) — perpindahan menu terasa instan.
- Semua permintaan memakai `fetch` POST `text/plain` ke Apps Script (tanpa *preflight* CORS). Penulisan membawa ID permintaan unik agar aman dicoba ulang.
- Tidak ada rahasia di frontend. Token dan kunci tersimpan di Script Properties backend.
