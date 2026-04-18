'use strict';

const pino = require('pino');
const env = require('./env');

const logger = pino({
  level: env.IS_PROD ? 'info' : 'debug',

  // Explicit error serializer — always include type, message, and full stack
  serializers: {
    err: pino.stdSerializers.err,
    error: pino.stdSerializers.err,
  },

  transport: env.IS_PROD
    ? undefined
    : {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:HH:MM:ss',
          ignore: 'pid,hostname',
          // Show full error stack inline
          errorLikeObjectKeys: ['err', 'error'],
          errorProps: 'type,message,stack,code,detail,hint',
          singleLine: false,
        },
      },
  base: { service: 'aggarwal-server' },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'body.password',
      'body.password_hash',
      'body.aadhar_number',
      'body.pan_number',
      'body.bank_account_number',
    ],
    censor: '[REDACTED]',
  },
});

module.exports = logger;
