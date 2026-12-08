const express = require('express');
const { z } = require('zod');
const pool = require('../config/database');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { asyncHandler, success, HttpError } = require('../utils/http');

const router = express.Router();
const listSchema = z.object({
  q: z.string().trim().max(120).optional(),
  genre: z.coerce.number().int().positive().optional(),
  category: z.enum(['novel', 'komik']).optional(),
  sort: z.enum(['newest', 'oldest', 'price_asc', 'price_desc', 'title_asc']).default('newest'),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(10)
});
const idSchema = z.object({ id: z.coerce.number().int().positive() });
const bookSchema = z.object({
  title: z.string().trim().min(1).max(180),
  author: z.string().trim().min(1).max(120),
  genre_id: z.coerce.number().int().positive(),
  category: z.enum(['novel', 'komik']).default('novel'),
  synopsis: z.string().trim().min(1),
  price: z.coerce.number().positive().max(99999999.99),
  stock: z.coerce.number().int().min(0).max(4294967295),
  cover_url: z.union([z.string().url(), z.literal('')]).nullable().optional()
}).strict();
const orderBy = {
  newest: 'b.created_at DESC, b.id DESC',
  oldest: 'b.created_at ASC, b.id ASC',
  price_asc: 'b.price ASC, b.id ASC',
  price_desc: 'b.price DESC, b.id DESC',
  title_asc: 'b.title ASC, b.id ASC'
};
const selectFields = `b.id, b.title, b.author, b.category, b.genre_id,
  g.name AS genre, b.synopsis, b.price, b.stock, b.cover_url,
  b.created_at, b.updated_at`;

async function assertGenreExists(genreId) {
  const [genres] = await pool.execute('SELECT id FROM genres WHERE id = ?', [genreId]);
  if (!genres.length) {
    throw new HttpError(422, 'Genre tidak ditemukan.', [
      { field: 'genre_id', message: 'Pilih genre yang tersedia.' }
    ]);
  }
}

router.get('/', validate(listSchema, 'query'), asyncHandler(async (req, res) => {
  const { q, genre, category, sort, page, limit } = req.validatedQuery;
  const conditions = [];
  const values = [];

  if (q) {
    conditions.push('(b.title LIKE ? OR b.author LIKE ?)');
    values.push(`%${q}%`, `%${q}%`);
  }
  if (genre) {
    conditions.push('b.genre_id = ?');
    values.push(genre);
  }
  if (category) {
    conditions.push('b.category = ?');
    values.push(category);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM books b ${where}`,
    values
  );
  const total = Number(countRows[0].total);
  const offset = (page - 1) * limit;
  const [books] = await pool.execute(
    `SELECT ${selectFields} FROM books b
     JOIN genres g ON g.id = b.genre_id
     ${where}
     ORDER BY ${orderBy[sort]}
     LIMIT ? OFFSET ?`,
    [...values, limit, offset]
  );

  return success(res, 200, 'Daftar buku berhasil diambil.', books, {
    pagination: { page, limit, total, total_page: Math.ceil(total / limit) }
  });
}));

router.get('/:id', validate(idSchema, 'params'), asyncHandler(async (req, res) => {
  const [books] = await pool.execute(
    `SELECT ${selectFields} FROM books b
     JOIN genres g ON g.id = b.genre_id
     WHERE b.id = ?`,
    [req.params.id]
  );
  if (!books.length) throw new HttpError(404, 'Buku tidak ditemukan.');
  return success(res, 200, 'Detail buku berhasil diambil.', books[0]);
}));

router.post('/', requireAuth, requireAdmin, validate(bookSchema), asyncHandler(async (req, res) => {
  const book = req.body;
  await assertGenreExists(book.genre_id);
  const [result] = await pool.execute(
    `INSERT INTO books (title, author, genre_id, category, synopsis, price, stock, cover_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      book.title, book.author, book.genre_id, book.category, book.synopsis,
      book.price, book.stock, book.cover_url || null
    ]
  );
  const [createdBooks] = await pool.execute(
    `SELECT ${selectFields} FROM books b
     JOIN genres g ON g.id = b.genre_id
     WHERE b.id = ?`,
    [result.insertId]
  );
  return success(res, 201, 'Buku berhasil ditambahkan.', createdBooks[0]);
}));

router.put('/:id', requireAuth, requireAdmin, validate(idSchema, 'params'),
  validate(bookSchema), asyncHandler(async (req, res) => {
    const book = req.body;
    await assertGenreExists(book.genre_id);
    await pool.execute(
      `UPDATE books
       SET title = ?, author = ?, genre_id = ?, category = ?, synopsis = ?,
           price = ?, stock = ?, cover_url = ?
       WHERE id = ?`,
      [
        book.title, book.author, book.genre_id, book.category, book.synopsis,
        book.price, book.stock, book.cover_url || null, req.params.id
      ]
    );
    const [updatedBooks] = await pool.execute(
      `SELECT ${selectFields} FROM books b
       JOIN genres g ON g.id = b.genre_id
       WHERE b.id = ?`,
      [req.params.id]
    );
    if (!updatedBooks.length) throw new HttpError(404, 'Buku tidak ditemukan.');
    return success(res, 200, 'Buku berhasil diperbarui.', updatedBooks[0]);
  }));

router.delete('/:id', requireAuth, requireAdmin, validate(idSchema, 'params'),
  asyncHandler(async (req, res) => {
    const [result] = await pool.execute('DELETE FROM books WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) throw new HttpError(404, 'Buku tidak ditemukan.');
    return success(res, 200, 'Buku berhasil dihapus.', { id: req.params.id });
  }));

module.exports = router;
