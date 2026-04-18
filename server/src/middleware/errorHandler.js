'use strict';

const logger = require('../config/logger');

/**
 * Central error handler. Must be registered last in Express.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Joi validation errors
  if (err.isJoi) {
    const details = err.details.map((d) => ({
      field: d.path.join('.'),
      message: d.message.replace(/['"]/g, ''),
    }));
    return res.status(422).json({
      success: false,
      error: { message: 'Validation failed', details },
      request_id: req.id,
    });
  }

  const statusCode = err.isOperational ? err.statusCode : 500;
  const message = err.isOperational ? err.message : 'Internal server error';

  if (!err.isOperational) {
    logger.error({ err, request_id: req.id }, 'Unhandled error');
  }

  return res.status(statusCode).json({
    success: false,
    error: {
      message,
      ...(err.details ? { details: err.details } : {}),
    },
    request_id: req.id,
  });
}

module.exports = errorHandler;
