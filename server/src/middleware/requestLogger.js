'use strict';

const pino = require('pino');
const pinoHttp = require('pino-http');
const { v4: uuidv4 } = require('uuid');
const logger = require('../config/logger');

const requestLogger = pinoHttp({
  logger,
  genReqId: () => uuidv4(),

  customLogLevel: (_req, res, err) => {
    if (err || res.statusCode >= 500) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },

  customSuccessMessage: (req, res) =>
    `${req.method} ${req.url} → ${res.statusCode}`,

  customErrorMessage: (req, res, err) =>
    `${req.method} ${req.url} → ${res.statusCode} | ${err.message}`,

  // Include full error details (type + stack) on 5xx
  customAttributeKeys: {
    err: 'err',
    req: 'req',
    res: 'res',
    responseTime: 'ms',
  },

  serializers: {
    err: pino.stdSerializers.err,
    req: (req) => ({
      method: req.method,
      url: req.url,
      query: req.query,
      id: req.id,
    }),
    res: (res) => ({
      statusCode: res.statusCode,
    }),
  },

  redact: {
    paths: ['req.headers.authorization', 'req.headers.cookie'],
    censor: '[REDACTED]',
  },
});

// Expose req.id to downstream handlers
function attachRequestId(req, res, next) {
  requestLogger(req, res, next);
}

module.exports = attachRequestId;
