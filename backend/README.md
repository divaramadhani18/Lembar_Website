# Backend LEMBAR

REST API Express.js + MySQL untuk toko buku fiksi LEMBAR. Implementasi memakai CommonJS JavaScript, respons JSON snake_case, JWT untuk autentikasi dan role `user`/`admin`.

## Persiapan di Laragon (Windows)

1. Pastikan Laragon/MySQL berjalan.
2. Dari folder `backend`, salin `.env.example` menjadi `.env`.
3. Sesuaikan `DB_USER`, `DB_PASSWORD`, dan `DB_PORT` dengan konfigurasi MySQL Laragon. Ganti `JWT_SECRET` dengan string acak minimal 32 karakter; ubah juga `ADMIN_PASSWORD`.
4. Import `database/schema.sql` melalui phpMyAdmin atau MySQL client. File ini membuat database `lembar_store` dan tabel-tabelnya.
5. Jalankan:

   ```powershell
   npm install
   npm run seed
   npm run dev
   ```

6. API berjalan di `http://localhost:3000`; cek `GET /health`.

Seed membuat genre dari `data/catalog-books.json`, 20 buku contoh, serta aturan merchandise. Buku contoh hanya ditambahkan saat tabel buku masih kosong, kecuali `SEED_RESET_BOOKS=1` disetel untuk mengganti katalog lama. Reset menghapus favorit dan isi keranjang lama; riwayat pesanan tetap tersimpan.

Untuk mengganti katalog lama di lingkungan development:

```powershell
$env:SEED_RESET_BOOKS="1"
npm run seed
Remove-Item Env:SEED_RESET_BOOKS
```

Akun admin dibuat hanya jika `ADMIN_EMAIL` dan `ADMIN_PASSWORD` (minimal 8 karakter) sudah diisi di `.env`; tanpa keduanya, data demo tetap di-seed dan akun admin dilewati. Simpan `.env` dengan aman dan jangan commit.

## Handoff ke frontend

Kontrak API yang bisa diimpor ke tools OpenAPI ada di [`openapi.json`](./openapi.json), dan koleksi untuk Postman ada di [`postman/LEMBAR-API.postman_collection.json`](./postman/LEMBAR-API.postman_collection.json). Ringkasan pola layanan tersedia di [API & Service Communication Contracts](../.github/modernize/assessment/engines/facts/api-service-contracts.md).

- Base URL lokal untuk frontend: `http://localhost:3000/api`. Untuk health check: `http://localhost:3000/health`.
- Base URL bersama untuk website dan aplikasi mobile: `https://lembar-api-production.up.railway.app/api`. Health check: `https://lembar-api-production.up.railway.app/health`.
- Aplikasi mobile native memakai URL publik di atas; jangan memakai `localhost`, karena itu menunjuk ke perangkat masing-masing.
- Setiap request dengan body memakai `Content-Type: application/json`.
- Simpan `data.token` dari login, lalu kirim `Authorization: Bearer <token>` untuk endpoint yang memerlukan login. Logout stateless: frontend harus menghapus token sendiri.
- Registrasi tidak mengirim `role`; server selalu membuat role `user`. Minta kredensial admin dari pemilik backend secara aman—jangan masukkan kredensial ke source frontend.
- Gunakan `genre_id` dari `GET /genres`; kategori buku yang didukung `novel` dan `komik`.
- Kirim hanya filter katalog yang memiliki nilai; parameter query kosong seperti `genre=` dianggap tidak valid.
- Nilai harga dari MySQL `DECIMAL` dikirim sebagai string desimal, misalnya `"75000.00"`. Frontend sebaiknya memformatnya saat ditampilkan.
- `PUT /books/:id` mengganti payload buku secara penuh. Gunakan seluruh field wajib pada contoh `BookWriteRequest`.
- Error validasi memakai HTTP 422 dan `errors: [{ field, message }]`; konflik email/favorit/stok memakai 409; 401 berarti token tidak ada/tidak valid, dan 403 berarti role tidak berhak.
- CORS mengizinkan origin dari `CLIENT_ORIGIN` (pisahkan beberapa origin dengan koma). Default lokal `http://localhost:5173`; ubah sesuai alamat frontend, jangan gunakan wildcard untuk deployment.

Urutan mencoba koleksi Postman: jalankan **List genres** untuk mengisi `genreId`; isi `adminEmail`/`adminPassword` dengan akun admin dari `.env`, lalu jalankan **Login admin**. Jalankan **Create book (admin)** sebelum update/delete. Jalankan **Register user** sekali, kemudian **Login user** sebelum endpoint pengguna. Tambahkan buku ke keranjang sebelum checkout.

Contoh login:

```json
{
  "email": "reader@example.test",
  "password": "reader-pass-123"
}
```

```json
{
  "success": true,
  "message": "Login berhasil.",
  "data": {
    "token": "<JWT>",
    "user": { "id": 1, "name": "Reader", "email": "reader@example.test", "role": "user" }
  }
}
```

Contoh daftar buku mengembalikan objek buku di `data` dan pagination di luar `data`:

```json
{
  "success": true,
  "message": "Daftar buku berhasil diambil.",
  "data": [{ "id": 1, "title": "Judul Buku", "author": "Penulis", "category": "novel", "genre_id": 1, "genre": "Fantasy", "synopsis": "Sinopsis", "price": "75000.00", "stock": 10, "cover_url": null }],
  "pagination": { "page": 1, "limit": 10, "total": 1, "total_page": 1 }
}
```

Untuk memakai Postman, impor collection JSON lalu sesuaikan variables `baseUrl`, `userEmail`, `userPassword`, `adminEmail`, dan `adminPassword`. Token login disimpan otomatis oleh collection. Import OpenAPI bila tim ingin melihat tipe request/response di tooling mereka.

## Endpoint

Semua endpoint memakai prefiks `/api`. Endpoint yang membutuhkan login memakai header `Authorization: Bearer <token>`. Endpoint pengelolaan katalog dan tambah genre memerlukan role admin. Registrasi hanya membuat role `user`.

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| POST | `/auth/register` | Publik | Daftar nama, email, kata sandi |
| POST | `/auth/login` | Publik | Login dan memperoleh JWT |
| POST | `/auth/logout` | Login | Logout stateless; klien menghapus token |
| GET, PUT | `/auth/me` | Login | Baca/perbarui profil |
| GET | `/books?q=&genre=&category=&sort=&page=&limit=` | Publik | Katalog, pencarian, filter, pagination |
| GET | `/books/:id` | Publik | Detail buku |
| POST, PUT, DELETE | `/books[/:id]` | Admin | Kelola buku |
| GET | `/genres` | Publik | Daftar genre |
| POST | `/genres` | Admin | Tambah genre |
| GET, POST | `/favorites` | Login | Daftar/tambah favorit |
| DELETE | `/favorites/:bookId` | Login | Hapus favorit |
| GET, POST | `/cart` | Login | Lihat/tambah keranjang |
| PATCH, DELETE | `/cart/:itemId` | Login | Ubah jumlah/hapus item |
| POST | `/checkout` | Login | Checkout simulasi atomik |
| GET | `/orders?page=&limit=` | Login | Riwayat pesanan milik sendiri |
| GET | `/orders/:id` | Login | Detail pesanan milik sendiri |
| GET | `/merch-rules` | Publik | Aturan bonus merchandise |

`sort` buku: `newest` (default), `oldest`, `price_asc`, `price_desc`, `title_asc`. `limit` default 10 dan maksimum 50.

Respons sukses berbentuk `{ "success": true, "message": "...", "data": ... }`; list berhalaman juga memuat `pagination`. Error berbentuk `{ "success": false, "message": "...", "errors": [] }`. Validasi mengembalikan HTTP 422 dan daftar field pada `errors`.

## Aturan database dan transaksi

Schema mencakup `users`, `genres`, `books`, `favorites`, `cart_items`, `merch_rules`, `orders`, dan `order_items`. Penghapusan buku menghapus baris favorit/keranjang terkait, tetapi item riwayat tetap ada dengan `book_id` menjadi `NULL`. Checkout mengunci dan memeriksa stok buku, membuat pesanan serta snapshot judul/harga, mengurangi stok buku, dan mengosongkan keranjang dalam satu transaksi. Jika stok buku kurang, seluruh perubahan dibatalkan.

Bonus merchandise dihitung berdasarkan total kuantitas; hanya hadiah ambang tertinggi yang diberikan: 3 item = Bookmark, 5 atau lebih = Tote bag. Jika hadiah yang memenuhi ambang habis, checkout tetap berhasil tanpa hadiah; stok hadiah berkurang satu saat diberikan.

## Uji

```powershell
npm test
```

Tes unit dan endpoint health berjalan tanpa koneksi MySQL. Tes alur database yang membersihkan akun, buku, pesanan, dan perubahan stok uji dapat dijalankan setelah schema dan seed tersedia:

```powershell
$env:RUN_DB_TESTS = '1'
npm run test:integration
Remove-Item Env:RUN_DB_TESTS
```

Tes integrasi memakai database yang ditentukan di `.env` dan memerlukan data seed. Jalankan hanya pada database development/test—jangan pada database production. Deployment backend production saat ini berjalan di Railway dengan database MySQL privat Railway. Database Laragon tetap untuk development. URL publik API tersedia di bagian handoff; gunakan konfigurasi environment Railway untuk rahasia dan koneksi database, jangan commit `.env`.
