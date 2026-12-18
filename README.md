# LEMBAR

LEMBAR adalah toko buku fiksi dengan frontend web dan backend REST API. API yang sama dapat digunakan oleh website dan aplikasi mobile.

## Deployment backend

Backend dan frontend production berjalan di Railway sebagai service terpisah.

| Pengaturan | Nilai |
|---|---|
| Platform | Railway |
| Project | `empathetic-friendship` |
| Service | `lembar-api` |
| Repository | [`divaramadhani18/Lembar_Website`](https://github.com/divaramadhani18/Lembar_Website) |
| Branch | `main` |
| Root directory | `/backend` |
| Auto-deploy | Aktif untuk push ke branch `main` |
| API base URL | `https://lembar-api-production.up.railway.app/api` |
| Health check | `https://lembar-api-production.up.railway.app/health` |

Auto-deploy menggunakan integrasi GitHub bawaan Railway, bukan GitHub Actions. Setiap push ke `main` memicu build dan deployment service `lembar-api` dari folder `backend`.

### Memeriksa deployment

1. Buka project `empathetic-friendship` di Railway, lalu pilih service `lembar-api`.
2. Pada tab **Deployments**, periksa deployment terbaru. Deployment yang berhasil berstatus **Active** atau **Successful** dan menunjukkan sumber GitHub.
3. Periksa health check:

   ```text
   https://lembar-api-production.up.railway.app/health
   ```

4. Uji endpoint API, misalnya:

   ```text
   https://lembar-api-production.up.railway.app/api/books
   https://lembar-api-production.up.railway.app/api/genres
   ```

   `/api` adalah prefix endpoint, bukan endpoint mandiri.

Konfigurasi rahasia dan koneksi database disimpan sebagai Railway Variables, bukan di repository. Jangan commit file `.env`, kredensial database, atau secret JWT.

## Deployment frontend

Website frontend tersedia publik di Railway, terpisah dari service API.

| Pengaturan | Nilai |
|---|---|
| Service | `lembar-web-container` |
| URL publik | `https://lembar-web-container-production.up.railway.app` |
| Sumber deploy | Folder `frontend`, diunggah dengan Railway CLI |
| Auto-deploy | Tidak aktif; perubahan frontend perlu diunggah ulang |

Untuk deploy ulang dari root repository, gunakan Railway CLI yang sudah login dan terhubung ke project:

```powershell
railway up frontend --path-as-root --service lembar-web-container
```

Dockerfile frontend memakai `VITE_API_BASE_URL` untuk mengarah ke API production. Domain website saat ini sudah diizinkan oleh `CLIENT_ORIGIN` pada service `lembar-api`; perbarui allowlist itu jika domain frontend berubah.

## Dokumentasi dan pengembangan lokal

- [Backend: setup, endpoint, dan kontrak API](./backend/README.md)
- [Spesifikasi OpenAPI](./backend/openapi.json)
- [Frontend: setup dan perintah](./frontend/README.md)
