const express = require('express');
const { z } = require('zod');
const pool = require('../config/database');
const { requireAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { asyncHandler, success, HttpError } = require('../utils/http');

const router = express.Router();
const idSchema = z.object({ bookId: z.coerce.number().int().positive() });
const favoriteSchema = z.object({
  book_id: z.coerce.number().int().positive()
}).strict();

router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  const [books] = await pool.execute(
    `SELECT b.id, b.title, b.author, b.category, b.genre_id, g.name AS genre,
            b.synopsis, b.price, b.stock, b.cover_url, f.created_at AS favorited_at
     FROM favorites f
     JOIN books b ON b.id = f.book_id
     JOIN genres g ON g.id = b.genre_id
     WHERE f.user_id = ?
     ORDER BY f.created_at DESC`,
    [req.user.id]
  );
  return success(res, 200, 'Daftar favorit berhasil diambil.', books);
}));

router.post('/', validate(favoriteSchema), asyncHandler(async (req, res) => {
  const [books] = await pool.execute('SELECT id FROM books WHERE id = ?', [req.body.book_id]);
  if (!books.length) throw new HttpError(404, 'Buku tidak ditemukan.');

  const [result] = await pool.execute(
    'INSERT INTO favorites (user_id, book_id) VALUES (?, ?)',
    [req.user.id, req.body.book_id]
  );
  return success(res, 201, 'Buku ditambahkan ke favorit.', {
    id: result.insertId,
    book_id: req.body.book_id
  });
}));

router.delete('/:bookId', validate(idSchema, 'params'), asyncHandler(async (req, res) => {
  const [result] = await pool.execute(
    'DELETE FROM favorites WHERE user_id = ? AND book_id = ?',
    [req.user.id, req.params.bookId]
  );
  if (!result.affectedRows) throw new HttpError(404, 'Buku tidak ditemukan di daftar favorit.');
  return success(res, 200, 'Buku dihapus dari favorit.', { book_id: req.params.bookId });
}));

module.exports = router;
