const express = require('express');
const { z } = require('zod');
const pool = require('../config/database');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { asyncHandler, success } = require('../utils/http');

const router = express.Router();
const genreSchema = z.object({
  name: z.string().trim().min(2).max(80)
}).strict();

router.get('/', asyncHandler(async (req, res) => {
  const [genres] = await pool.execute(
    'SELECT id, name, created_at, updated_at FROM genres ORDER BY name ASC'
  );
  return success(res, 200, 'Daftar genre berhasil diambil.', genres);
}));

router.post('/', requireAuth, requireAdmin, validate(genreSchema),
  asyncHandler(async (req, res) => {
    const [result] = await pool.execute('INSERT INTO genres (name) VALUES (?)', [req.body.name]);
    return success(res, 201, 'Genre berhasil ditambahkan.', {
      id: result.insertId,
      name: req.body.name
    });
  }));

module.exports = router;
