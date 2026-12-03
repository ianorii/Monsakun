# Integrasi Supabase PostgreSQL — Monsakun

Dokumen ini menjelaskan seluruh perubahan yang dilakukan untuk menghubungkan aplikasi **Monsakun** ke cloud database **Supabase (PostgreSQL)**, cara kerjanya, serta alasan teknis terkait arsitektur koneksi dan penyimpanan gambar.

---

## 1. Arsitektur & Cara Kerja

Monsakun tetap mempertahankan pola **3-Layered Architecture** di folder `src/`:
- **Layer 1 (Presentation)**: `src/presentation/` (REST API, middleware sesi cookie `monsakun_sid`, RBAC halaman HTML, dan SSR state hydration `window.__MONSAKUN_STATE__`).
- **Layer 2 (Business Logic)**: `src/business/services/` (autentikasi, evaluasi 3 kartu cerita, diagnosis miskonsepsi, perhitungan poin, dan leaderboard).
- **Layer 3 (Data Access)**: `src/data/` — bagian ini yang ditingkatkan agar mendukung **dua mode database** secara otomatis:
  - **Mode Cloud (Supabase PostgreSQL)**: Aktif otomatis ketika variabel `DATABASE_URL` diisi di file `.env`.
  - **Mode Lokal (SQLite `sql.js`)**: Aktif sebagai fallback ketika `DATABASE_URL` kosong (berguna untuk testing offline atau `npm test` dengan `:memory:`).

Setiap aksi pengguna (daftar akun, gabung kelas, ganti avatar, mengerjakan soal, atau guru mengelola paket soal & menyetujui siswa) dikirim ke server Express, lalu server menjalankan query SQL langsung ke Supabase PostgreSQL sehingga data antar-perangkat langsung tersinkronisasi di cloud.

---

## 2. Ringkasan Perubahan File

1. **Dependency & Environment**
   - `package.json`: Menambahkan `pg` (PostgreSQL client) dan `dotenv` (pembaca `.env`).
   - `.env.example`: Template konfigurasi `DATABASE_URL` dan `PORT`.
   - `.gitignore`: Menambahkan `.env` agar kredensial database tidak ikut ter-push ke GitHub.

2. **Bootstrap Aplikasi**
   - `server.js`: Memuat `dotenv`, meneruskan `process.env.DATABASE_URL` ke `createMonsakunApp()`, dan menutup koneksi database secara asinkron saat shutdown.
   - `src/app.js`: Menginisialisasi `createDatabase({ dbPath, databaseUrl })` dan menjalankan `await seedIfEmpty(db)`.

3. **Data Access Layer (`src/data/`)**
   - `src/data/database.js`:
     - Menambahkan `MonsakunPgDatabase` berbasis `pg.Pool` dengan SSL otomatis untuk koneksi cloud Supabase.
     - Menambahkan konversi placeholder parameter `?` menjadi `$1, $2, ...` (`convertPlaceholders`) agar query repository tetap bersih dan seragam.
     - Menggunakan `AsyncLocalStorage` agar `db.transaction(...)` menjalankan seluruh query transaksi ACID (`BEGIN` / `COMMIT` / `ROLLBACK`) pada koneksi pool yang sama.
     - Menyediakan `PG_SCHEMA_SQL` (`CREATE TABLE IF NOT EXISTS ...`) dengan penyesuaian tipe PostgreSQL: `BIGINT` untuk kolom epoch milidetik (`created_at`, `updated_at`) dan `BIGSERIAL PRIMARY KEY` untuk `attempt_history.id`.
     - Menjadikan `MonsakunDatabase` (SQLite) sepenuhnya `async` agar interface-nya identik dengan `MonsakunPgDatabase`.
   - `src/data/seed.js`: Diubah menjadi `async`, mengganti `INSERT OR IGNORE` menjadi `ON CONFLICT DO NOTHING`, dan mengonversi hasil `COUNT(*)` dengan `Number(...)`.
   - `src/data/repositories/*.js` (`session`, `class`, `teacher`, `pack`, `meta`, `student`): Seluruh method query diubah menjadi `async/await`.

4. **Business Logic & Presentation Layer**
   - `src/business/services/*.js` (`auth`, `state`, `student`, `pack`, `leaderboard`, `puzzle`): Diubah menjadi `async/await`.
   - `src/presentation/middleware/auth.middleware.js` (`attachSession`) dan seluruh controller di `src/presentation/controllers/*.js` (`auth`, `student`, `pack`, `leaderboard`, `state`): Diubah menjadi `async/await`.

5. **Pengujian**
   - `tests/three-layer.test.js`: Disesuaikan dengan pemanggilan `async/await` dan telah terverifikasi lulus **9/9 test** lewat `npm test`.

---

## 3. Data yang Tersimpan di Supabase (9 Tabel)

1. `classes`: Daftar kelas (`id`, `code`, `label`).
2. `teachers`: Data akun guru (`id`, `email`, `password_hash`, `name`, `default_class_id`).
3. `students`: Profil siswa, kredensial, avatar (`avatar_type`, `avatar_src`, `avatar_bg`), progres, skor (`weekly_points`, `total_points`), miskonsepsi, dan `teacher_note`.
4. `student_classes`: Relasi keanggotaan siswa ke satu atau lebih kelas beserta statusnya (`pending`, `approved`, `rejected`).
5. `packs`: Paket soal cerita Monsakun (`eq`, `eq_html`, `pattern`, `instruction`, `hint`, `correct_order_json`, `cards_json`, `decoys_json`).
6. `student_pack_stats`: Statistik siswa per paket soal (`points`, `accuracy`, `best_time_sec`, `attempts`, `solved`).
7. `attempt_history`: Riwayat setiap percobaan siswa menyusun kartu cerita.
8. `sessions`: Sesi login pengguna aktif berbasis cookie `monsakun_sid`.
9. `app_meta`: Metadata sistem (seperti `weekKey` untuk reset poin mingguan otomatis).

---

## 4. Alasan Tidak Menggunakan API Key Supabase (`anon` / `service_role`)

Koneksi dari server Express ke Supabase menggunakan **driver `pg` langsung ke PostgreSQL** melalui `DATABASE_URL` (Session Pooler URI), bukan lewat REST SDK `@supabase/supabase-js`. Keuntungannya:
- Mendukung transaksi SQL multi-tabel (`BEGIN`/`COMMIT`/`ROLLBACK`) secara langsung di server (misalnya saat menyimpan skor, statistik paket, dan riwayat percobaan sekaligus di `PuzzleService`).
- Tidak ada API key Supabase yang perlu diekspos ke sisi browser/frontend.
- Row Level Security (RLS) di Supabase dapat tetap diaktifkan tanpa policy publik sehingga database hanya bisa diakses melalui server Express.

---

## 5. Alasan Tidak Menggunakan Supabase Cloud Storage

Untuk kondisi saat ini, Monsakun **belum memerlukan Supabase Storage** karena cara aplikasi menangani gambar adalah sebagai berikut:
- **Aset soal & avatar `preset`**: Sudah tersedia sebagai file gambar statis di folder `images/` pada project.
- **Foto profil `upload` siswa**: Di `src/business/services/student.service.js`, foto yang diunggah siswa dari halaman profil dikonversi oleh browser menjadi string **Base64** (`data:image/...;base64,...`, dibatasi maksimal ~1.5 MB / 2 juta karakter) dan disimpan langsung di kolom `avatar_src` (`TEXT`) pada tabel `students`.

Pendekatan ini membuat fitur unggah foto profil tetap berfungsi penuh dan tersimpan permanen di Supabase PostgreSQL tanpa perlu konfigurasi bucket storage atau API key tambahan.

**Kapan perlu beralih ke Supabase Storage?**
Jika di kemudian hari jumlah pengguna sudah sangat besar atau aplikasi ditambah fitur unggah file berukuran besar (seperti gambar soal resolusi tinggi atau dokumen), file unggahan dapat dipindahkan ke bucket Supabase Storage dan hanya menyimpan URL publiknya di database.

---

## 6. Cara Menjalankan untuk Tim

1. Tarik perubahan terbaru dan install dependency baru:
   ```bash
   git pull
   npm install
   ```
2. Salin `.env.example` menjadi `.env`:
   - Untuk terhubung ke **Supabase bersama**, isi `DATABASE_URL` dengan Connection String URI (mode **Session pooler**) dari Supabase Dashboard.
   - Untuk **uji coba lokal tanpa Supabase**, biarkan `DATABASE_URL=` kosong (otomatis memakai SQLite lokal).
3. Jalankan server:
   ```bash
   npm start
   ```
4. Jalankan automated test (menggunakan SQLite `:memory:`):
   ```bash
   npm test
   ```
