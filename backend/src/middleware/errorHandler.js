const { error: sendError } = require('../utils/apiResponse');

function notFoundHandler(req, res) {
  return sendError(res, 404, `Endpoint tidak ditemukan: ${req.method} ${req.originalUrl}`);
}

function globalErrorHandler(err, req, res, next) {
  console.error(`[ERROR] ${req.method} ${req.originalUrl} -`, err.message);

  if (err.code && err.code.startsWith('P')) {
    return sendError(res, 400, 'Data tidak valid atau melanggar aturan database', {
      code: err.code,
      detail: err.meta || err.message,
    });
  }

  if (err.name === 'MulterError') {
    return sendError(res, 400, `Upload gagal: ${err.message}`);
  }

  const statusCode = err.statusCode || 500;
  const message = statusCode === 500
    ? 'Terjadi kesalahan pada server'
    : err.message;

  return sendError(res, statusCode, message);
}

module.exports = { notFoundHandler, globalErrorHandler };
