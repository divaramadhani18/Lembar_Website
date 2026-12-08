require('dotenv').config();

const app = require('./app');
const pool = require('./config/database');

const port = Number(process.env.PORT || 3000);

async function start() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET wajib diisi dengan minimal 32 karakter pada file .env.');
  }

  await pool.query('SELECT 1');
  app.listen(port, () => {
    console.log(`API LEMBAR berjalan di http://localhost:${port}`);
  });
}

start().catch((error) => {
  console.error('Gagal menjalankan API LEMBAR:', error.message);
  process.exitCode = 1;
});
