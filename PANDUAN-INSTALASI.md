# Panduan Instalasi — School Profile & PPDB Hub

Panduan ini ditulis untuk Anda yang **belum pernah** memakai Apps Script maupun GitHub. Ikuti tahap demi tahap dari atas ke bawah — total waktu sekitar **45–60 menit**.

---

## Gambaran singkat

Aplikasi ini terdiri dari dua bagian yang dipasang di tempat berbeda:

```
 Pengunjung / Orang tua / Panitia
            │  (buka situs)
            ▼
 ┌──────────────────────────────┐        fetch (JSON)        ┌───────────────────────────────┐
 │  FRONTEND — GitHub Pages     │  ───────────────────────▶  │  BACKEND — Google Apps Script │
 │  index.html  (situs publik)  │  ◀───────────────────────  │  (Web App / REST API)         │
 │  admin.html  (dashboard)     │                            │   ├─ Google Sheets = database │
 └──────────────────────────────┘                            │   ├─ Google Drive  = berkas   │
                                                             │   ├─ Gmail         = email    │
                                                             │   └─ Fonnte        = WhatsApp │
                                                             └───────────────────────────────┘
```

**Berkas yang Anda terima:**

| Berkas | Untuk apa | Dipasang di |
|---|---|---|
| `Kode.gs`, `Konten.gs`, `PPDB.gs`, `Notifikasi.gs`, `CRM.gs`, `Migrasi.gs`, `Setup.gs` | Kode backend | Editor Apps Script (salin-tempel) |
| `appsscript.json` | Pengaturan izin backend | Editor Apps Script (salin-tempel) |
| `ppdb-hub-frontend.zip` | Situs publik + dashboard admin | GitHub Pages |
| `PANDUAN-INSTALASI.md` | Panduan ini (salinannya juga ada di dalam ZIP) | — |

**Yang perlu disiapkan:**
- Akun Google milik sekolah (disarankan akun khusus, mis. `ppdb.namasekolah@gmail.com` atau akun Google Workspace sekolah). Akun inilah yang menjadi **Superadmin** pertama dan pemilik semua data.
- Akun GitHub (gratis) — dibuat di Tahap C.
- (Opsional) Akun [Fonnte](https://fonnte.com) + satu nomor WhatsApp untuk notifikasi WA.

---

## Tahap A — Memasang backend (Google Apps Script)

> Lakukan seluruh Tahap A sambil masuk (login) dengan **akun Google sekolah**.

### A1. Buat proyek Apps Script
1. Buka **https://script.google.com** → klik **Proyek baru** (*New project*).
2. Klik judul "Proyek tanpa judul" di kiri atas → ganti menjadi `PPDB Hub Backend` → **Ganti nama**.

### A2. Tampilkan dan isi `appsscript.json`
1. Klik ikon **⚙️ Setelan Proyek** (*Project Settings*) di sidebar kiri.
2. Centang **"Tampilkan file manifes 'appsscript.json' di editor"**.
3. Kembali ke **Editor** (ikon `< >`). Klik berkas `appsscript.json`, **hapus seluruh isinya**, lalu tempel isi berkas `appsscript.json` yang Anda terima. Tekan **Ctrl+S**.

### A3. Masukkan 7 berkas kode
1. Klik berkas `Kode.gs` yang sudah ada, **hapus isinya** (`function myFunction() {}`), tempel isi `Kode.gs`. Simpan (**Ctrl+S**).
2. Untuk berkas berikutnya klik **＋** di sebelah tulisan *Berkas* → **Skrip** → ketik nama **tanpa** `.gs` (mis. `Konten`) → Enter → tempel isinya → simpan.
3. Ulangi sampai lengkap, urutannya: `Kode`, `Konten`, `PPDB`, `Notifikasi`, `CRM`, `Migrasi`, `Setup`.

> ✅ Periksa: di daftar berkas ada 7 berkas `.gs` + `appsscript.json`, tidak ada tanda error merah saat menyimpan.

### A4. Jalankan setup otomatis (sekali)
1. Buka berkas `Setup.gs`. Di bilah atas, pada pilihan fungsi, pilih **`setupAppEnvironment`** → klik **▶ Jalankan**.
2. Muncul **"Otorisasi diperlukan"** → **Tinjau izin** → pilih akun Google sekolah.
3. Muncul layar *"Google belum memverifikasi aplikasi ini"* — ini **normal** untuk skrip buatan sendiri. Klik **Lanjutan** → **Buka PPDB Hub Backend (tidak aman)** → **Izinkan**.
4. Tunggu 1–2 menit hingga **Log eksekusi** menampilkan `✅ SETUP SELESAI`.

Setup otomatis membuat: spreadsheet database, folder Drive (Branding, Konten, Berkas_Pendaftar *privat*, Backup), data contoh (agar situs langsung tampil lengkap), akun Superadmin (= akun Google Anda), serta trigger pengirim notifikasi (tiap 1 menit) dan pekerjaan harian (backup otomatis 02.00).

> 🔐 **PENTING — catat sekarang.** Di log ada blok **AKSES DARURAT** berisi *nama pengguna* `darurat` dan *kata sandi* acak. Kata sandi ini **hanya tampil sekali**. Simpan di tempat aman (mis. pengelola kata sandi). Anda membutuhkannya di Tahap D.
>
> Lupa mencatat? Jalankan fungsi **`resetAksesDarurat`** (di `Setup.gs`) untuk membuat kata sandi baru.

Setup **aman dijalankan ulang** kapan saja — tidak menggandakan data dan tidak menghapus apa pun.

### A5. Terbitkan sebagai Web App
1. Klik tombol biru **Terapkan** (*Deploy*) → **Deployment baru** (*New deployment*).
2. Klik ikon ⚙️ di samping "Pilih jenis" → pilih **Aplikasi web** (*Web app*).
3. Isi:

   | Kolom | Nilai |
   |---|---|
   | Deskripsi | `Versi 1` |
   | Jalankan sebagai (*Execute as*) | **Saya** (akun sekolah) |
   | Yang memiliki akses (*Who has access*) | **Siapa saja** (*Anyone*) — **bukan** "Siapa saja yang memiliki Akun Google" |

4. Klik **Terapkan** → salin **URL aplikasi web** (berakhiran **`/exec`**). Simpan di Notepad.

### A6. Uji backend
Tempel URL tadi di browser lalu tambahkan `?ping=1` di belakangnya, contoh:
`https://script.google.com/macros/s/AKfycb…/exec?ping=1`

Harus tampil: `{"success":true,"pong":…}` ✅

---

## Tahap B — Menyiapkan berkas frontend

1. Unduh `ppdb-hub-frontend.zip`, klik kanan → **Extract All / Ekstrak Semua**. Contoh hasilnya: `C:\Users\Anda\Documents\ppdb-hub-frontend\`
2. Buka folder hasil ekstrak. Isinya **harus langsung** seperti ini (tanpa folder pembungkus lain):

   ```
   ppdb-hub-frontend\        ← folder inilah yang nanti di-"git init"
   ├── index.html             ← situs publik
   ├── admin.html             ← dashboard admin
   ├── .nojekyll
   ├── README.md
   ├── PANDUAN-INSTALASI.md
   ├── assets\
   ├── css\
   └── js\
       └── config.js          ← SATU-SATUNYA berkas yang wajib diubah
   ```

3. Buka `js\config.js` dengan **Notepad** (klik kanan → *Open with* → Notepad). Ganti teks `https://script.google.com/macros/s/GANTI_DENGAN_ID_DEPLOYMENT/exec` dengan URL `/exec` dari Tahap A5. Simpan.

   ```js
   window.APP_CONFIG = {
     GAS_URL: 'https://script.google.com/macros/s/AKfycb…/exec'
   };
   ```

> Berkas ini **tidak berisi rahasia**. Token Fonnte, kata sandi darurat, dan Client ID Google tersimpan di *Script Properties* backend, tidak pernah di frontend.

---

## Tahap C — Menerbitkan frontend ke GitHub Pages (lewat terminal)

> ❗ Jangan memakai tombol **"Upload files"** di situs GitHub — cara itu meratakan semua berkas sehingga folder `css/` dan `js/` hilang dan situs tampil tanpa gaya. Selalu pakai terminal seperti di bawah.

### C1. Pasang Git
- **Windows:** unduh dari **https://git-scm.com/download/win**, pasang dengan pilihan bawaan (*Next* terus). Setelah itu buka **PowerShell** dari menu Start.
- **Mac:** buka **Terminal**, ketik `git --version` — bila belum ada, macOS menawarkan pemasangan otomatis.

Periksa:
```bash
git --version
```
Hasil normal: `git version 2.x.x`

### C2. Buat akun GitHub
Daftar di **https://github.com**. *Username* akan menjadi bagian alamat situs Anda: `https://USERNAME.github.io/...`, jadi pilih yang rapi (mis. `smpharapanbangsa`).

### C3. Atur identitas Git (sekali saja per komputer)
```bash
git config --global user.name "Nama Anda"
git config --global user.email "email-akun-github@contoh.com"
```
`user.name` hanyalah label riwayat (bebas), bukan username GitHub.

### C4. Buat repository di GitHub
Di github.com klik **＋** (kanan atas) → **New repository**:
- **Repository name:** mis. `ppdb` (alamat situs nanti `https://USERNAME.github.io/ppdb/`)
- Pilih **Public** (GitHub Pages gratis hanya untuk repository publik — aman, karena frontend tidak memuat rahasia apa pun)
- **JANGAN** centang *Add a README*, *.gitignore*, maupun *license*
- Klik **Create repository**. Biarkan halaman itu terbuka.

### C5. Masuk ke folder yang BENAR lalu periksa isinya
Folder kerja Anda adalah **folder hasil ekstrak ZIP** — yang di dalamnya **langsung** ada `index.html`. Contoh:

```powershell
cd "C:\Users\Anda\Documents\ppdb-hub-frontend"
dir
```
(Mac: `cd ~/Documents/ppdb-hub-frontend` lalu `ls -la`)

> 💡 Cara cepat di Windows: buka folder itu di File Explorer, klik *address bar*, ketik `powershell`, Enter — PowerShell langsung terbuka di folder tersebut.

**Gerbang wajib sebelum lanjut:** hasil `dir` harus menampilkan `index.html`, `admin.html`, folder `css`, `js`, dan `assets`. Bila yang terlihat hanya satu folder bernama `ppdb-hub-frontend`, Anda satu tingkat terlalu tinggi — jalankan `cd ppdb-hub-frontend` dulu. Git tidak akan memperingatkan bila foldernya salah; akibatnya situs 404.

### C6. Kirim (push) pertama kali — jalankan satu per satu
```bash
git init
git add .
git commit -m "Upload pertama"
git branch -M main
git remote add origin https://github.com/USERNAME/ppdb.git
git push -u origin main
```
- `git add .` — perhatikan **titik** di akhir.
- Ganti `USERNAME` dan `ppdb` sesuai milik Anda.
- Saat `git push` meminta **Username**, isi username GitHub. Saat meminta **Password**, isi **Personal Access Token** (lihat C7), **bukan** kata sandi akun. Saat menempel token, layar **tetap kosong** — itu normal, tekan Enter.

Tanda berhasil: muncul `Writing objects: 100%` dan `* [new branch] main -> main`.

### C7. Membuat Personal Access Token (bila diminta)
1. Buka **https://github.com/settings/tokens** → **Generate new token** → **Generate new token (classic)**.
2. *Note:* `ppdb-push` · *Expiration:* 90 days · centang scope **repo** → **Generate token**.
3. Salin token (`ghp_…`) — hanya tampil sekali. Jalankan lagi `git push -u origin main` dan tempel token sebagai password.

> Alternatif tanpa terminal untuk push: **GitHub Desktop** (https://desktop.github.com) → *Add Local Repository* → pilih folder `ppdb-hub-frontend` → *Publish repository*. Pastikan yang dipilih tetap folder yang berisi `index.html`.

### C8. Aktifkan GitHub Pages
Di halaman repository: **Settings** → **Pages** (menu kiri):

| Kolom | Nilai |
|---|---|
| Source | **Deploy from a branch** |
| Branch | **main** · **/ (root)** → **Save** |
| Enforce HTTPS | ✅ centang |

Tunggu 1–2 menit lalu muat ulang halaman Settings → muncul **"Your site is live at https://USERNAME.github.io/ppdb/"**.

### C9. Uji situs
- Situs publik: `https://USERNAME.github.io/ppdb/` → landing page sekolah tampil dengan data contoh.
- Dashboard admin: `https://USERNAME.github.io/ppdb/admin.html`

Bila tampil pita kuning *"Konfigurasi belum lengkap"*, berarti `js/config.js` belum berisi URL `/exec` yang benar — perbaiki lalu lakukan langkah **Update frontend** di bagian bawah.

---

## Tahap D — Mengaktifkan login Google untuk dashboard

Dashboard memakai **Login dengan Google (OAuth 2.0)**. Hanya email yang terdaftar di menu *Role & Pengguna* yang bisa masuk. Untuk itu diperlukan **Client ID** dari Google Cloud (gratis).

### D1. Buat Client ID
1. Buka **https://console.cloud.google.com** (dengan akun sekolah) → buat proyek baru, mis. `PPDB Hub`.
2. Menu **APIs & Services → OAuth consent screen** (*Layar izin OAuth*):
   - *User type:* **External** → isi nama aplikasi (mis. "PPDB SMP Harapan Bangsa"), email dukungan, email pengembang → simpan.
   - Pada *Publishing status*, klik **Publish app** → **In production**. (Login Google hanya meminta nama & email, jadi tidak perlu verifikasi Google.)
3. Menu **APIs & Services → Credentials** → **＋ Create credentials** → **OAuth client ID**:
   - *Application type:* **Web application**
   - *Authorized JavaScript origins* → **＋ Add URI** → `https://USERNAME.github.io`
     (tanpa `/ppdb`, tanpa garis miring di akhir)
   - Klik **Create** → salin **Client ID** (berakhiran `.apps.googleusercontent.com`).

### D2. Masukkan Client ID lewat akses darurat
1. Buka `https://USERNAME.github.io/ppdb/admin.html#/darurat`
2. Masuk dengan nama pengguna `darurat` dan kata sandi dari Tahap A4.
3. Menu **Pengaturan → Login & Keamanan** → tempel Client ID → **Simpan Client ID**.
4. Klik avatar (kanan atas) → **Keluar**.

### D3. Masuk dengan Google
Buka `https://USERNAME.github.io/ppdb/admin.html` → **Login dengan Google** → pilih **akun Google sekolah** (akun yang menjalankan setup). Anda masuk sebagai **Superadmin**. 🎉

### D4. Amankan akses darurat
Di **Pengaturan → Login & Keamanan → Akses Darurat**, klik ikon ✨ untuk membuat kata sandi acak → **Rotasi kredensial darurat** → simpan kata sandi baru di tempat aman. Alamat login darurat (`admin.html#/darurat`) tidak ditautkan dari mana pun — jangan dibagikan.

---

## Tahap E — Pengaturan awal di dashboard

| Urutan | Menu | Yang dilakukan |
|---|---|---|
| 1 | **Pengaturan → Identitas & Branding** | Nama sekolah, logo, warna utama & aksen, mode tampilan bawaan |
| 2 | **Pengaturan → Teks Situs** | Klik **Pakai URL ini** pada *URL portal publik* (dipakai di tautan cek status pada WA/email) |
| 3 | **Manajemen Konten** | Ubah Hero, Keunggulan, Profil, Prestasi, Fasilitas, Berita, Kegiatan, Biaya, Kontak. Gambar diunggah langsung (dikompres otomatis) ke Google Drive |
| 4 | **Periode Pendaftaran** | Ubah periode contoh atau buat periode baru: tanggal buka–tutup, kuota, alur seleksi |
| 5 | **Form Builder** | Susun pertanyaan formulir (seret-lepas). Tandai *Peran* untuk Nama, Email, Nomor WA, Jenjang, Jalur. Klik **Simpan** → langsung aktif di portal |
| 6 | **Backup & Migrasi → Buat Backup** | Buat backup sebelum langkah 7 |
| 7 | **Pengaturan → Data Contoh** | Ketik `HAPUS` untuk menghapus data contoh sekaligus. Data yang sudah Anda ubah sendiri tidak ikut terhapus |
| 8 | **Role & Pengguna** | Tambah email Google panitia. Role **Superadmin** = akses penuh; **Admin** = hanya Pengaturan & Pengguna |

---

## Tahap F — Notifikasi WhatsApp (Fonnte) & Email

### F1. Email
Aktif sejak awal. Email dikirim dari akun Google sekolah. Batas harian: **100 email** (Gmail biasa) atau **1.500** (Google Workspace). Sisa kuota tampil di dashboard.

### F2. WhatsApp lewat Fonnte
1. Daftar di **https://fonnte.com** → menu **Device** → tambah perangkat → pindai QR dengan WhatsApp nomor sekolah.
2. Salin **Token** perangkat.
3. Dashboard → **WhatsApp & Notifikasi → Konfigurasi** → tempel token → **Simpan** (token tersimpan tersamar di Script Properties).
4. Nyalakan saklar **WhatsApp** → **Simpan Konfigurasi** → klik **Cek perangkat** (harus *connect*) → **Kirim tes** ke nomor Anda.

### F3. Matriks notifikasi otomatis
Di tab **Konfigurasi**, tabel *Matriks Notifikasi* mengatur kejadian mana yang mengirim WA/email: pendaftaran diterima sistem, diverifikasi, diterima, cadangan, ditolak. Klik **Ubah** untuk menyunting templat pesan; variabel yang tersedia: `{nama} {token} {link} {periode} {tahun} {status} {catatan} {jenjang} {institusi}`.

Semua pesan masuk **antrean** dan dikirim bertahap tiap 1 menit oleh trigger — aksi di dashboard tetap instan. Pantau di tab **Antrean & Riwayat** (pesan gagal bisa diulang).

### F4. Blast WhatsApp per batch
Tab **Blast WhatsApp**: pilih penerima (segmen CRM, pendaftar per status, kontak terpilih, atau nomor manual) → **Deteksi nomor WA** → tulis pesan → pilih batch **10 / 20 / 50** dan jeda → **Mulai Blast**. Nomor tidak valid, ganda, dan *opt-out* dibuang otomatis.

> Tips anti-blokir: mulai dengan batch 10–20 dan jeda 5–10 detik, gunakan nomor yang sudah lama aktif, dan hindari mengirim tautan ke nomor yang belum pernah berinteraksi. Fonnte adalah gateway tidak resmi; risiko pemblokiran oleh WhatsApp tetap ada.

### F5. CRM Kontak
Menu **CRM Kontak** menghimpun kontak orang tua pendaftar & staf (sinkron otomatis tiap 30 menit, atau klik **Sinkron**). Bisa diberi tag, catatan interaksi, opt-out, impor CSV/Excel, gabung kontak ganda, ekspor Excel, dan langsung dipakai untuk blast.

---

## Tahap G — Backup, pemulihan & migrasi dari aplikasi lama

### Backup
- **Otomatis** setiap hari pukul 02.00 (bisa dimatikan); menyimpan 14 salinan terakhir (bisa diubah).
- **Manual:** *Backup & Migrasi → Buat Backup* (salinan spreadsheet di folder `Backup` Drive) dan **Unduh JSON** (arsip di luar Google).
- **Pulihkan:** klik **Pulihkan** pada salinan → pilih *Gabung (aman)* atau *Ganti penuh*. Sebelum memulihkan, sistem otomatis membuat salinan pengaman.

### Migrasi dari aplikasi/spreadsheet lama
1. Buat backup aplikasi baru.
2. *Backup & Migrasi → Migrasi dari App Lama* → tempel URL spreadsheet lama (harus bisa dibuka akun sekolah). Kolom dibaca **berdasarkan nama header**, sehingga urutan kolom boleh berbeda.
3. **Pindai (dry-run)** → periksa angka *Baru / Diperbarui / Dilewati*. Belum ada data yang ditulis.
4. **Jalankan Import**. Aman diulang tanpa duplikat — menjelang pindah, ulangi Pindai → Jalankan untuk menarik data yang masuk belakangan (*delta sync*).
5. Status pendaftar yang sudah diputuskan di aplikasi baru tidak akan ditimpa data lama.

### Impor pendaftar dari Google Form / Excel
*Backup & Migrasi → Impor Pendaftar (CSV/Excel)* → pilih periode → unggah berkas → periksa pemetaan kolom (ditebak otomatis) → **Pindai** → **Impor**. Format tanggal Indonesia (`15/07/2026 08:30`) dikenali.

---

## Cara memperbarui aplikasi

### Update backend (kode `.gs`)
1. Ganti isi berkas `.gs` yang berubah di editor Apps Script → **Ctrl+S**.
2. **Terapkan → Kelola deployment** → ikon ✏️ **Edit** → *Versi:* **Versi baru** → **Terapkan**.
   URL `/exec` **tetap sama**, frontend tidak perlu diubah.
3. Bila catatan rilis menyebut perubahan struktur data, jalankan sekali lagi `setupAppEnvironment` (aman diulang).

> Lupa langkah 2 adalah penyebab paling umum "perubahan tidak berlaku".

### Update frontend
Dari folder `ppdb-hub-frontend` (folder yang berisi `index.html`):
```bash
git add .
git commit -m "Perbarui tampilan"
git push
```
Tunggu 1–2 menit. Bila browser masih menampilkan versi lama, tekan **Ctrl+Shift+R**. (Untuk memaksa semua pengunjung memuat berkas baru, naikkan angka `?v=1.0.0` pada `index.html` dan `admin.html`.)

---

## Keamanan yang sudah diterapkan

- **Rahasia** (Client ID, token Fonnte, hash kata sandi darurat, kunci sesi, ID spreadsheet/folder) hanya disimpan di **Script Properties** — tidak di kode frontend maupun di Sheets.
- **Peran diperiksa di server** pada setiap permintaan (token sesi bertanda tangan HMAC, masa berlaku 12 jam, bisa dicabut dari menu Pengguna / "Keluar dari semua perangkat").
- **Berkas pendaftar privat** di Drive; hanya bisa dibuka Superadmin lewat dashboard.
- **Cek status publik** hanya menampilkan data tersamar dan dibatasi 5 pencarian/10 menit per perangkat.
- **Login darurat** dibatasi 5 percobaan lalu terkunci 15 menit; semua aksi tercatat di **Audit Log**.
- Masukan dibersihkan dari HTML berbahaya dan formula spreadsheet (`=`, `+`, `-`, `@`).
- Penulisan data memakai kunci (*LockService*) dan ID permintaan unik, sehingga klik ganda atau koneksi putus-sambung tidak menggandakan pendaftaran.

**Jangan** membagikan spreadsheet database atau folder `Berkas_Pendaftar` ke siapa pun. Kelola akses lewat menu *Role & Pengguna*.

## Batasan yang perlu diketahui

| Hal | Batas (akun Gmail biasa) | Catatan |
|---|---|---|
| Email per hari | 100 | Workspace: 1.500 |
| Waktu jalan trigger per hari | 90 menit | Pemakaian normal ±20–30 menit/hari. Workspace: 6 jam |
| Ukuran berkas unggahan | sesuai Form Builder (maks. 10 MB) | Foto dikompres otomatis di HP |
| Kapasitas data | nyaman hingga puluhan ribu baris | Arsipkan periode lama bila sudah sangat besar |
| Respons pertama setelah lama tidak dipakai | 1–3 detik (*cold start* Apps Script) | Tampilan memakai data tersimpan sehingga tetap terasa instan |

---

## Mengatasi masalah

| Gejala | Penyebab | Solusi |
|---|---|---|
| Pita kuning "Konfigurasi belum lengkap" | `GAS_URL` belum diisi / salah | Isi URL `/exec` di `js/config.js`, lalu push ulang |
| Situs 404 di GitHub Pages | Folder yang di-push salah atau Pages belum aktif | Di halaman repository harus terlihat `index.html` di root. Bila yang terlihat folder lain, push ulang dari folder yang berisi `index.html` (`git push -u origin main --force`) |
| Halaman tampil tanpa gaya/warna | Struktur folder rusak (upload lewat web) | Push lewat terminal dari folder hasil ekstrak ZIP |
| "Login Google belum dikonfigurasi" | Client ID belum diisi | Tahap D |
| Tombol Google menampilkan error *origin* / *not allowed* | Origin belum terdaftar | Tambahkan `https://USERNAME.github.io` di *Authorized JavaScript origins*, tunggu ±5 menit |
| "Akun … belum terdaftar" | Email belum didaftarkan | Superadmin menambahkannya di *Role & Pengguna* |
| Data tidak berubah setelah kode backend diganti | Belum membuat *Versi baru* deployment | Lihat *Update backend* langkah 2 |
| "Server sedang sibuk" | Banyak penulisan bersamaan | Otomatis dicoba ulang; bila berulang, tunggu sebentar |
| Gambar tidak tampil | Berkas Drive tidak publik / ID salah | Unggah ulang lewat tombol *Unggah gambar* di dashboard |
| WA tidak terkirim | Perangkat Fonnte *disconnect* / kuota habis | *Konfigurasi → Cek perangkat*, pindai ulang QR di Fonnte; ulangi pesan gagal di tab *Antrean* |
| Email tidak terkirim | Kuota harian habis | Tunggu esok hari atau gunakan akun Workspace |
| Lupa kata sandi darurat | — | Jalankan `resetAksesDarurat` di editor Apps Script, lihat log |

---

## Peta fitur

- **Situs publik:** landing page profil sekolah (hero, keunggulan, profil/visi-misi, fasilitas, prestasi, kegiatan, berita, biaya, kontak & peta), mode terang/gelap, responsif HP, formulir PPDB bertahap dengan simpan draf otomatis & unggah berkas, halaman sukses dengan token, cek status (token/email) dengan linimasa seleksi.
- **Dashboard:** ringkasan & grafik, ekspor Excel, CRUD seluruh konten, periode & kuota, Form Builder seret-lepas dengan pratinjau, data pendaftar (filter, cari, aksi massal, detail, berkas privat, keputusan + notifikasi), WhatsApp & Email (konfigurasi, matriks, templat, antrean, blast per batch, deteksi nomor WA), CRM Kontak, pengaturan & branding, keamanan login, hapus data contoh, role & pengguna, backup/pemulihan/migrasi/impor CSV, audit log.
