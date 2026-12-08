const express = require('express');
const { z } = require('zod');
const pool = require('../config/database');
const { requireAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { asyncHandler, success, HttpError } = require('../utils/http');
const { selectMerchandise, toMoneyString } = require('../utils/merchandise');

const router = express.Router();
const addItemSchema = z.object({
  book_id: z.coerce.number().int().positive(),
  quantity: z.coerce.number().int().positive().max(1000).default(1)
}).strict();
const quantitySchema = z.object({
  quantity: z.coerce.number().int().positive().max(1000)
}).strict();
const itemIdSchema = z.object({ itemId: z.coerce.number().int().positive() });

router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  const [items] = await pool.execute(
    `SELECT ci.id AS item_id, ci.book_id, ci.quantity, b.title, b.author, b.category,
            b.genre_id, g.name AS genre, b.price, b.stock, b.cover_url
     FROM cart_items ci
     JOIN books b ON b.id = ci.book_id
     JOIN genres g ON g.id = b.genre_id
     WHERE ci.user_id = ?
     ORDER BY ci.created_at DESC`,
    [req.user.id]
  );
  const totalQuantity = items.reduce((total, item) => total + Number(item.quantity), 0);
  const totalCents = items.reduce(
    (total, item) => total + Math.round(Number(item.price) * 100) * Number(item.quantity),
    0
  );
  const [rules] = await pool.execute(
    'SELECT id, min_quantity, merch_name, stock FROM merch_rules ORDER BY min_quantity ASC'
  );
  const merchandise = selectMerchandise(totalQuantity, rules);

  return success(res, 200, 'Keranjang berhasil diambil.', {
    items,
    total_quantity: totalQuantity,
    total_price: toMoneyString(totalCents),
    merchandise: merchandise
      ? { id: merchandise.id, min_quantity: merchandise.min_quantity, merch_name: merchandise.merch_name }
      : null
  });
}));

router.post('/', validate(addItemSchema), asyncHandler(async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [books] = await connection.execute(
      'SELECT id, stock FROM books WHERE id = ? FOR UPDATE',
      [req.body.book_id]
    );
    if (!books.length) throw new HttpError(404, 'Buku tidak ditemukan.');
    const book = books[0];
    const [items] = await connection.execute(
      'SELECT id, quantity FROM cart_items WHERE user_id = ? AND book_id = ? FOR UPDATE',
      [req.user.id, book.id]
    );
    const currentQuantity = items.length ? Number(items[0].quantity) : 0;
    const newQuantity = currentQuantity + req.body.quantity;
    if (newQuantity > Number(book.stock)) {
      throw new HttpError(409, 'Jumlah melebihi stok buku yang tersedia.');
    }

    if (items.length) {
      await connection.execute(
        'UPDATE cart_items SET quantity = ? WHERE id = ?',
        [newQuantity, items[0].id]
      );
    } else {
      await connection.execute(
        'INSERT INTO cart_items (user_id, book_id, quantity) VALUES (?, ?, ?)',
        [req.user.id, book.id, newQuantity]
      );
    }
    await connection.commit();
    return success(res, 201, 'Buku berhasil ditambahkan ke keranjang.', {
      book_id: book.id,
      quantity: newQuantity
    });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

router.patch('/:itemId', validate(itemIdSchema, 'params'), validate(quantitySchema),
  asyncHandler(async (req, res) => {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [items] = await connection.execute(
        `SELECT ci.id, ci.book_id, b.stock
         FROM cart_items ci
         JOIN books b ON b.id = ci.book_id
         WHERE ci.id = ? AND ci.user_id = ?
         FOR UPDATE`,
        [req.params.itemId, req.user.id]
      );
      if (!items.length) throw new HttpError(404, 'Item keranjang tidak ditemukan.');
      if (req.body.quantity > Number(items[0].stock)) {
        throw new HttpError(409, 'Jumlah melebihi stok buku yang tersedia.');
      }
      await connection.execute(
        'UPDATE cart_items SET quantity = ? WHERE id = ?',
        [req.body.quantity, items[0].id]
      );
      await connection.commit();
      return success(res, 200, 'Jumlah item keranjang berhasil diperbarui.', {
        item_id: items[0].id,
        book_id: items[0].book_id,
        quantity: req.body.quantity
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }));

router.delete('/:itemId', validate(itemIdSchema, 'params'), asyncHandler(async (req, res) => {
  const [result] = await pool.execute(
    'DELETE FROM cart_items WHERE id = ? AND user_id = ?',
    [req.params.itemId, req.user.id]
  );
  if (!result.affectedRows) throw new HttpError(404, 'Item keranjang tidak ditemukan.');
  return success(res, 200, 'Item berhasil dihapus dari keranjang.', {
    item_id: req.params.itemId
  });
}));

module.exports = router;
