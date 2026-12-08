const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');
const { z } = require('zod');
const pool = require('../config/database');
const { requireAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { asyncHandler, success, HttpError } = require('../utils/http');

const router = express.Router();
const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(190).transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(72)
}).strict();
const loginSchema = z.object({
  email: z.string().trim().email().max(190).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(72)
}).strict();
const profileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(190).transform((value) => value.toLowerCase())
}).strict();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({
    success: false,
    message: 'Terlalu banyak percobaan login. Coba lagi nanti.',
    errors: []
  })
});
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({
    success: false,
    message: 'Terlalu banyak pendaftaran dari jaringan ini. Coba lagi nanti.',
    errors: []
  })
});

router.post('/register', registerLimiter, validate(registerSchema), asyncHandler(async (req, res) => {
  const passwordHash = await bcrypt.hash(req.body.password, 12);
  const [result] = await pool.execute(
    'INSERT INTO users (name, email, password_hash, `role`) VALUES (?, ?, ?, ?)',
    [req.body.name, req.body.email, passwordHash, 'user']
  );

  return success(res, 201, 'Akun berhasil dibuat.', {
    id: result.insertId,
    name: req.body.name,
    email: req.body.email,
    role: 'user'
  });
}));

router.post('/login', loginLimiter, validate(loginSchema), asyncHandler(async (req, res) => {
  const [users] = await pool.execute(
    'SELECT id, name, email, password_hash, `role` FROM users WHERE email = ?',
    [req.body.email]
  );
  const user = users[0];

  if (!user || !(await bcrypt.compare(req.body.password, user.password_hash))) {
    throw new HttpError(401, 'Email atau kata sandi salah.');
  }

  const token = jwt.sign(
    { sub: String(user.id) },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '12h' }
  );

  return success(res, 200, 'Login berhasil.', {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  });
}));

router.post('/logout', requireAuth, (req, res) => {
  return success(res, 200, 'Logout berhasil. Hapus token dari penyimpanan klien.', null);
});

router.get('/me', requireAuth, (req, res) => {
  return success(res, 200, 'Profil berhasil diambil.', req.user);
});

router.put('/me', requireAuth, validate(profileSchema), asyncHandler(async (req, res) => {
  await pool.execute(
    'UPDATE users SET name = ?, email = ? WHERE id = ?',
    [req.body.name, req.body.email, req.user.id]
  );
  return success(res, 200, 'Profil berhasil diperbarui.', {
    id: req.user.id,
    name: req.body.name,
    email: req.body.email,
    role: req.user.role
  });
}));

module.exports = router;
