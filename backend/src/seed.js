require('dotenv').config();

const bcrypt = require('bcryptjs');
const pool = require('./config/database');
const catalogBooks = require('../data/catalog-books.json');

const genres = [...new Set(catalogBooks.map((book) => book.genre))];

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
    const resetCatalog = process.env.SEED_RESET_BOOKS === '1';
    if (resetCatalog) {
      await connection.execute('DELETE FROM favorites');
      await connection.execute('DELETE FROM cart_items');
      await connection.execute('DELETE FROM books');
    }

    if (resetCatalog || Number(count.total) === 0) {
      const [genreRows] = await connection.execute('SELECT id, name FROM genres');
      const genreIds = new Map(genreRows.map((genre) => [genre.name, genre.id]));
      for (const book of catalogBooks) {
        const genreId = genreIds.get(book.genre);
        if (!genreId) throw new Error(`Genre katalog tidak ditemukan: ${book.genre}`);
        await connection.execute(
          `INSERT INTO books (title, author, genre_id, category, synopsis, price, stock, cover_url)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            book.title,
            book.author,
            genreId,
            book.category,
            book.synopsis,
            book.price,
            book.stock,
            book.cover_url || null
          ]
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
    const catalogStatus = resetCatalog
      ? `katalog diganti: ${catalogBooks.length} buku`
      : `katalog: ${catalogBooks.length} buku (${Number(count.total) === 0 ? 'ditambahkan' : 'tetap ada; sudah terisi'})`;
    console.log(`Seed berhasil. ${adminStatus}; ${catalogStatus}.`);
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
