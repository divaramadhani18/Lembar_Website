require('dotenv').config();

const bcrypt = require('bcryptjs');
const pool = require('./config/database');

const genres = [
  'Romance',
  'Fantasy',
  'Mystery',
  'Thriller',
  'Action',
  'Horror',
  'Slice of Life',
  'Comedy',
  'Science Fiction'
];

const books = [
  ['Senja di Peron Tujuh', 'Nara Wijaya', 'Romance', 'Dua penumpang rutin bertemu saat senja dan perlahan saling mengenal.', 78000, 12, 'novel'],
  ['Peta untuk Langit Kedua', 'Raka Anindya', 'Fantasy', 'Seorang pembuat peta menemukan negeri yang hanya muncul dalam mimpi.', 92000, 8, 'novel'],
  ['Surat dari Rumah Kaca', 'Mira Pradipta', 'Mystery', 'Surat tanpa nama membawa seorang penjaga rumah kaca pada rahasia lama.', 85000, 10, 'novel'],
  ['Jam yang Berhenti Pukul Tiga', 'Dimas Aruna', 'Thriller', 'Sebuah jam rusak menjadi petunjuk dalam rangkaian kejadian ganjil.', 89000, 7, 'novel'],
  ['Penjaga Mercusuar Utara', 'Sena Mahardika', 'Action', 'Penjaga mercusuar berusaha menyelamatkan kota pesisir dari ancaman.', 97000, 9, 'novel'],
  ['Lorong Tanpa Jendela', 'Alya Paramita', 'Horror', 'Renovasi sebuah gedung tua membuka lorong yang tidak ada di denah.', 81000, 6, 'novel'],
  ['Kedai Roti Hari Minggu', 'Tara Kusuma', 'Slice of Life', 'Kisah hangat para pelanggan yang singgah di kedai roti kecil.', 72000, 14, 'novel'],
  ['Klub Detektif Kucing', 'Bima Satya', 'Comedy', 'Sekelompok tetangga membentuk klub penyelidikan yang selalu kacau.', 68000, 16, 'komik'],
  ['Hutan yang Mengingat Nama', 'Laras Wening', 'Fantasy', 'Dua saudara mencari jalan pulang di hutan yang menyimpan ingatan.', 94000, 5, 'novel'],
  ['Toko Musik Tengah Malam', 'Reno Baskara', 'Mystery', 'Piringan hitam langka mengungkap jejak pemilik toko sebelumnya.', 88000, 11, 'novel'],
  ['Operasi Pulau Kecil', 'Niko Prasetya', 'Action', 'Tim penyelamat berpacu dengan waktu di pulau terpencil.', 90000, 10, 'komik'],
  ['Rumah di Ujung Gang', 'Sari Laksmi', 'Horror', 'Penghuni baru mendengar suara langkah dari rumah yang kosong.', 76000, 8, 'novel'],
  ['Kopi, Hujan, dan Kita', 'Intan Pertiwi', 'Romance', 'Dua sahabat lama bertemu kembali di sebuah kedai saat musim hujan.', 83000, 13, 'novel'],
  ['Robot Penjaga Kebun', 'Galih Pramana', 'Science Fiction', 'Robot perawat tanaman belajar memahami arti merawat kehidupan.', 99000, 7, 'komik'],
  ['Festival Layang-Layang', 'Dewi Anggara', 'Slice of Life', 'Persiapan festival menyatukan warga dari berbagai generasi.', 70000, 18, 'komik'],
  ['Pencuri Bayangan', 'Arman Satria', 'Thriller', 'Seorang fotografer menemukan bayangan asing di setiap hasil fotonya.', 86000, 6, 'novel'],
  ['Akademi Penyihir Pemula', 'Tio Mahesa', 'Fantasy', 'Murid baru belajar sihir sambil menghadapi ujian yang tak terduga.', 96000, 9, 'komik'],
  ['Misi: Menyelamatkan Bekal', 'Citra Nirmala', 'Comedy', 'Tiga teman menjalankan misi besar untuk menemukan kotak makan hilang.', 65000, 15, 'komik'],
  ['Bintang di Atas Kota', 'Rafi Kurnia', 'Science Fiction', 'Sinyal dari observatorium kecil mengubah kehidupan seorang teknisi.', 91000, 8, 'novel'],
  ['Kamar Nomor Delapan', 'Nadia Putri', 'Mystery', 'Penginapan keluarga menyimpan daftar tamu dengan satu nama yang sama.', 84000, 7, 'novel']
];

async function seed() {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  const hasAdminCredentials = Boolean(ADMIN_EMAIL || ADMIN_PASSWORD);
  if (hasAdminCredentials && (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 8)) {
    throw new Error('Isi ADMIN_EMAIL dan ADMIN_PASSWORD bersama-sama (minimal 8 karakter) pada file .env.');
  }

  const passwordHash = hasAdminCredentials ? await bcrypt.hash(ADMIN_PASSWORD, 12) : null;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    if (hasAdminCredentials) {
      await connection.execute(
        `INSERT INTO users (name, email, password_hash, \`role\`)
         VALUES (?, ?, ?, 'admin')
         ON DUPLICATE KEY UPDATE
           name = VALUES(name), password_hash = VALUES(password_hash), \`role\` = 'admin'`,
        [ADMIN_NAME || 'LEMBAR Admin', ADMIN_EMAIL.toLowerCase(), passwordHash]
      );
    }

    for (const name of genres) {
      await connection.execute('INSERT IGNORE INTO genres (name) VALUES (?)', [name]);
    }

    const [[count]] = await connection.execute('SELECT COUNT(*) AS total FROM books');
    if (Number(count.total) === 0) {
      const [genreRows] = await connection.execute('SELECT id, name FROM genres');
      const genreIds = new Map(genreRows.map((genre) => [genre.name, genre.id]));
      for (const [title, author, genre, synopsis, price, stock, category] of books) {
        await connection.execute(
          `INSERT INTO books (title, author, genre_id, category, synopsis, price, stock)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [title, author, genreIds.get(genre), category, synopsis, price, stock]
        );
      }
    }

    await connection.execute(
      `INSERT INTO merch_rules (min_quantity, merch_name, stock)
       VALUES (3, 'Bookmark', 100), (5, 'Tote bag', 100)
       ON DUPLICATE KEY UPDATE merch_name = VALUES(merch_name)`
    );
    await connection.commit();
    const adminStatus = hasAdminCredentials
      ? `admin: ${ADMIN_EMAIL.toLowerCase()}`
      : 'admin dilewati (isi ADMIN_EMAIL dan ADMIN_PASSWORD di .env untuk membuat akun)';
    console.log(`Seed berhasil. ${adminStatus}; buku demo: ${books.length} (buku tidak ditambahkan ulang jika katalog sudah terisi).`);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
    await pool.end();
  }
}

seed().catch((error) => {
  console.error('Seed gagal:', error.message);
  process.exitCode = 1;
});
