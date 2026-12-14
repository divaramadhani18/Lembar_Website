# LEMBAR

LEMBAR adalah toko buku fiksi dengan frontend web dan backend REST API. API yang sama dapat digunakan oleh website dan aplikasi mobile.

## Deployment backend

Backend production berjalan di Railway. Frontend tidak termasuk dalam deployment layanan API ini.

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

## Dokumentasi dan pengembangan lokal

- [Backend: setup, endpoint, dan kontrak API](./backend/README.md)
- [Spesifikasi OpenAPI](./backend/openapi.json)
- [Frontend: setup dan perintah](./frontend/README.md)
