'use strict';

/**
 * Factory: returns middleware that validates req[source] against a Joi schema.
 * @param {import('joi').Schema} schema
 * @param {'body'|'query'|'params'} source
 */
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[source], {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });

    if (error) {
      // Mark as Joi error so errorHandler formats it correctly
      error.isJoi = true;
      return next(error);
    }

    req[source] = value;
    next();
  };
}

module.exports = validate;
