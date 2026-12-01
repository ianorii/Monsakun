'use strict';

const { AppError } = require('../../business/errors');

/**
 * Layer 1 (Presentation): Translates domain errors into structured HTTP JSON responses.
 */
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code
    });
  }

  console.error('[Monsakun Error]', err);
  return res.status(500).json({
    error: 'Terjadi kesalahan pada server.',
    code: 'INTERNAL_SERVER_ERROR'
  });
}

module.exports = errorHandler;
