class HttpError extends Error {
  constructor(status, message, errors = []) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

function success(res, status, message, data, extra = {}) {
  return res.status(status).json({
    success: true,
    message,
    data,
    ...extra
  });
}

function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Format JSON tidak valid.',
      errors: []
    });
  }

  if (error.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      message: 'Ukuran request terlalu besar.',
      errors: []
    });
  }

  if (error.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      success: false,
      message: 'Data sudah terdaftar.',
      errors: []
    });
  }

  if (error.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(409).json({
      success: false,
      message: 'Relasi data berubah saat permintaan diproses. Muat ulang data dan coba lagi.',
      errors: []
    });
  }

  if (error instanceof HttpError) {
    return res.status(error.status).json({
      success: false,
      message: error.message,
      errors: error.errors
    });
  }

  console.error(error);
  return res.status(500).json({
    success: false,
    message: 'Terjadi kesalahan pada server.',
    errors: []
  });
}

module.exports = { HttpError, success, asyncHandler, errorHandler };
