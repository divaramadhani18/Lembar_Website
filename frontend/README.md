# Frontend LEMBAR

Frontend ini menggunakan HTML, CSS, dan JavaScript tanpa framework UI. Vite menyediakan server pengembangan, build produksi, serta konfigurasi alamat API.

## Persiapan

1. Pastikan backend dan MySQL sudah berjalan.
2. Dari folder `frontend`, salin `.env.example` menjadi `.env`.
3. Sesuaikan `VITE_API_BASE_URL` jika backend tidak berjalan di `http://localhost:3000/api`.
4. Instal dependency dan jalankan server:

   ```powershell
   npm ci
   npm run dev
   ```

5. Buka `http://localhost:5173`.

## Perintah

```powershell
npm run dev       # server pengembangan
npm test          # tes helper API dan escaping HTML
npm run build     # build ke folder dist
npm run preview   # pratinjau build
```

Server Vite hanya menyajikan frontend. Jalankan backend secara terpisah dari folder `backend` dengan `npm run dev`. Origin Vite `http://localhost:5173` harus diizinkan oleh konfigurasi CORS backend.
