function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: `İstenen endpoint bulunamadı: ${req.method} ${req.originalUrl}`
  });
}

function errorHandler(err, req, res, next) {
  console.error('[Sunucu Hatası]:', err);
  const statusCode = Number.isInteger(err.statusCode) ? err.statusCode : 500;
  res.status(statusCode).json({
    success: false,
    error: statusCode === 500
      ? 'Sunucu tarafında beklenmeyen bir hata oluştu.'
      : err.message,
    details: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
