const express = require('express');
const pool = require('../config/database');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler, success, HttpError } = require('../utils/http');
const { selectMerchandise, toMoneyString } = require('../utils/merchandise');

const router = express.Router();

router.post('/', requireAuth, asyncHandler(async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [items] = await connection.execute(
      `SELECT ci.id AS item_id, ci.book_id, ci.quantity,
              b.title, b.price, b.stock
       FROM cart_items ci
       JOIN books b ON b.id = ci.book_id
       WHERE ci.user_id = ?
       FOR UPDATE`,
      [req.user.id]
    );

    if (!items.length) throw new HttpError(400, 'Keranjang kosong.');
    for (const item of items) {
      if (Number(item.quantity) > Number(item.stock)) {
        throw new HttpError(409, `Stok buku "${item.title}" tidak mencukupi.`);
      }
    }

    const totalQuantity = items.reduce((total, item) => total + Number(item.quantity), 0);
    const totalCents = items.reduce(
      (total, item) => total + Math.round(Number(item.price) * 100) * Number(item.quantity),
      0
    );
    const [rules] = await connection.execute(
      'SELECT id, min_quantity, merch_name, stock FROM merch_rules ORDER BY min_quantity DESC FOR UPDATE'
    );
    const merchandise = selectMerchandise(totalQuantity, rules);
    const totalPrice = toMoneyString(totalCents);
    if (merchandise) {
      await connection.execute(
        'UPDATE merch_rules SET stock = stock - 1 WHERE id = ? AND stock > 0',
        [merchandise.id]
      );
    }
    const [orderResult] = await connection.execute(
      'INSERT INTO orders (user_id, total_price, merch_name) VALUES (?, ?, ?)',
      [req.user.id, totalPrice, merchandise ? merchandise.merch_name : null]
    );
    const orderId = orderResult.insertId;

    for (const item of items) {
      const [stockResult] = await connection.execute(
        'UPDATE books SET stock = stock - ? WHERE id = ? AND stock >= ?',
        [item.quantity, item.book_id, item.quantity]
      );
      if (!stockResult.affectedRows) {
        throw new HttpError(409, `Stok buku "${item.title}" tidak mencukupi.`);
      }
      await connection.execute(
        `INSERT INTO order_items
           (order_id, book_id, book_title, price, quantity)
         VALUES (?, ?, ?, ?, ?)`,
        [orderId, item.book_id, item.title, item.price, item.quantity]
      );
    }

    await connection.execute('DELETE FROM cart_items WHERE user_id = ?', [req.user.id]);
    await connection.commit();
    return success(res, 201, 'Checkout simulasi berhasil.', {
      id: orderId,
      total_price: totalPrice,
      total_quantity: totalQuantity,
      merch_name: merchandise ? merchandise.merch_name : null,
      items: items.map((item) => ({
        book_id: item.book_id,
        book_title: item.title,
        price: item.price,
        quantity: item.quantity
      }))
    });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

module.exports = router;
