# APG StockTrack

**Sistem Manajemen Inventaris dan Penyewaan Perlengkapan Event**

APG StockTrack merupakan aplikasi berbasis web yang dikembangkan untuk membantu pengelolaan inventaris, pemantauan ketersediaan stok barang, pencatatan transaksi, serta pengelolaan penyewaan perlengkapan untuk kebutuhan event.

Aplikasi ini menyediakan pengelolaan inventaris secara terpusat sehingga proses pemantauan stok, pencatatan transaksi, dan pengelolaan perlengkapan event dapat dilakukan dengan lebih terorganisir dan transparan.

## Fitur Utama

### 1. Dashboard
- Menampilkan ringkasan data inventaris.
- Memantau ketersediaan stok barang.
- Menampilkan informasi barang dengan stok menipis dan habis.

### 2. Manajemen Data Barang
- Menambahkan data barang baru.
- Melihat dan memperbarui informasi barang.
- Mengaktifkan dan menonaktifkan barang.
- Menghapus barang secara permanen khusus Admin.

### 3. Manajemen Transaksi
- Mencatat transaksi barang masuk dan keluar.
- Melihat riwayat transaksi.
- Melihat detail transaksi dan pengguna yang melakukan transaksi.

### 4. Manajemen Rental Event
- Menambahkan dan mengelola data event.
- Mencatat informasi event dan klien.
- Mengelola jumlah perlengkapan yang dipesan dan dikeluarkan.
- Mencatat pengembalian barang dalam kondisi baik, rusak, maupun hilang.
- Memantau status setiap event.

### 5. Riwayat Aktivitas (Audit Trail)
- Mencatat aktivitas pengguna di dalam aplikasi.
- Memantau aktivitas terkait barang dan transaksi.
- Menampilkan waktu aktivitas dan informasi pengguna.
- Menyaring riwayat berdasarkan kata kunci, kategori, dan rentang tanggal.

### 6. Notifikasi Stok
- Menampilkan notifikasi barang dengan stok menipis atau habis.
- Menampilkan jumlah stok saat ini dan batas minimum stok.
- Menandai notifikasi sebagai sudah dibaca atau belum dibaca.

### 7. Manajemen Pengguna dan Hak Akses
- Autentikasi pengguna menggunakan Supabase.
- Pembagian hak akses berdasarkan peran pengguna:
  - **Admin:** Memiliki akses penuh terhadap aplikasi.
  - **Staff:** Memiliki akses untuk menjalankan operasional inventaris dan transaksi.
  - **Viewer:** Memiliki akses untuk melihat data tanpa melakukan perubahan.

## Teknologi yang Digunakan

| Teknologi | Kegunaan |
|---|---|
| React | Pengembangan antarmuka aplikasi |
| Vite | Development server dan proses build |
| JavaScript | Logika aplikasi |
| CSS | Pengaturan tampilan aplikasi |
| Supabase | Backend, database, dan autentikasi |
| Vercel | Deployment aplikasi |
| Git & GitHub | Pengelolaan kode dan kolaborasi |

## Struktur Proyek

```text
apg-stocktrack/
├── public/
├── src/
│   ├── assets/
│   ├── App.jsx
│   ├── App.css
│   ├── main.jsx
│   └── ...
├── .gitignore
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
└── README.md
```

## Instalasi dan Menjalankan Aplikasi

### Persyaratan
Pastikan perangkat sudah memiliki:
- Node.js
- npm
- Git

### 1. Clone Repository

```bash
git clone https://github.com/zerlintyaa/apg-stocktrack.git
```

### 2. Masuk ke Direktori Proyek

```bash
cd apg-stocktrack
```

### 3. Instal Dependensi

```bash
npm install
```

### 4. Konfigurasi Environment Variable

Buat file `.env` di direktori utama proyek, kemudian tambahkan konfigurasi berikut:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Ganti nilai tersebut dengan URL dan anon key dari proyek Supabase yang digunakan.

**Catatan:** Jangan mengunggah kredensial pribadi, service role key, atau informasi sensitif lainnya ke repository publik.

### 5. Jalankan Aplikasi

```bash
npm run dev
```

Buka alamat lokal yang ditampilkan oleh Vite melalui browser.

### 6. Build untuk Production

```bash
npm run build
```

Untuk menjalankan preview hasil build:

```bash
npm run preview
```

## Deployment

Aplikasi APG StockTrack menggunakan **Vercel** sebagai platform deployment frontend.

Repository GitHub dapat dihubungkan ke Vercel agar perubahan pada branch production dapat memicu proses deployment secara otomatis.

Pastikan environment variable Supabase telah dikonfigurasi pada pengaturan proyek Vercel.

## Pengelolaan Branch

Pengembangan aplikasi menggunakan Git dan GitHub dengan beberapa branch utama:

| Branch | Keterangan |
|---|---|
| `main` | Versi stabil dan production |
| `integration` | Penggabungan dan pengujian fitur |
| `frontend` | Pengembangan antarmuka aplikasi |
| `backend` | Pengembangan backend aplikasi |

## Lisensi

Proyek APG StockTrack dikembangkan untuk keperluan akademik dan pembelajaran.

---

**APG StockTrack**

*Pengelolaan Inventaris Lebih Mudah, Operasional Event Lebih Terorganisir.*
