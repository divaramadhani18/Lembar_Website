const express = require('express');
const { z } = require('zod');
const pool = require('../config/database');
const { requireAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { asyncHandler, success, HttpError } = require('../utils/http');

const router = express.Router();
const listSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(10)
});
const idSchema = z.object({ id: z.coerce.number().int().positive() });

router.use(requireAuth);

router.get('/', validate(listSchema, 'query'), asyncHandler(async (req, res) => {
  const { page, limit } = req.validatedQuery;
  const offset = (page - 1) * limit;
  const [[countRows], [orders]] = await Promise.all([
    pool.execute('SELECT COUNT(*) AS total FROM orders WHERE user_id = ?', [req.user.id]),
    pool.execute(
      `SELECT o.id, o.total_price, o.merch_name, o.created_at,
              COALESCE(SUM(oi.quantity), 0) AS total_quantity
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       WHERE o.user_id = ?
       GROUP BY o.id
       ORDER BY o.created_at DESC, o.id DESC
       LIMIT ? OFFSET ?`,
      [req.user.id, limit, offset]
    )
  ]);
  const total = Number(countRows[0].total);
  const normalizedOrders = orders.map((order) => ({
    ...order,
    total_quantity: Number(order.total_quantity)
  }));
  return success(res, 200, 'Riwayat pesanan berhasil diambil.', normalizedOrders, {
    pagination: { page, limit, total, total_page: Math.ceil(total / limit) }
  });
}));

router.get('/:id', validate(idSchema, 'params'), asyncHandler(async (req, res) => {
  const [[orders], [items]] = await Promise.all([
    pool.execute(
      `SELECT id, total_price, merch_name, created_at
       FROM orders WHERE id = ? AND user_id = ?`,
      [req.params.id, req.user.id]
    ),
    pool.execute(
      `SELECT oi.book_id, oi.book_title, oi.price, oi.quantity
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE oi.order_id = ? AND o.user_id = ?
       ORDER BY oi.id ASC`,
      [req.params.id, req.user.id]
    )
  ]);
  if (!orders.length) throw new HttpError(404, 'Pesanan tidak ditemukan.');
  return success(res, 200, 'Detail pesanan berhasil diambil.', {
    ...orders[0],
    items
  });
}));

module.exports = router;
