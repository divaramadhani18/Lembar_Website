const express = require('express');
const pool = require('../config/database');
const { asyncHandler, success } = require('../utils/http');

const router = express.Router();

router.get('/', asyncHandler(async (req, res) => {
  const [rules] = await pool.execute(
    'SELECT id, min_quantity, merch_name, stock FROM merch_rules ORDER BY min_quantity ASC'
  );
  return success(res, 200, 'Aturan merchandise berhasil diambil.', rules);
}));

module.exports = router;
