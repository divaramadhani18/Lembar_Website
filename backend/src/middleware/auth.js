const jwt = require('jsonwebtoken');
const pool = require('../config/database');
const { HttpError } = require('../utils/http');

async function requireAuth(req, res, next) {
  const authorization = req.get('authorization') || '';
  const [scheme, token] = authorization.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(new HttpError(401, 'Token autentikasi diperlukan.'));
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const [users] = await pool.execute(
      'SELECT id, name, email, `role` FROM users WHERE id = ?',
      [payload.sub]
    );

    if (!users.length) {
      return next(new HttpError(401, 'Token tidak valid.'));
    }

    req.user = users[0];
    return next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return next(new HttpError(401, 'Token tidak valid atau sudah kedaluwarsa.'));
    }

    return next(error);
  }
}

function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    return next(new HttpError(403, 'Akses hanya untuk admin.'));
  }

  return next();
}

module.exports = { requireAuth, requireAdmin };
