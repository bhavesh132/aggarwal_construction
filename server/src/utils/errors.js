'use strict';

class AppError extends Error {
  /**
   * @param {number} statusCode
   * @param {string} message
   * @param {object|null} details  Field-level validation details
   */
  constructor(statusCode, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
  }
}

const notFound = (msg = 'Not found') => new AppError(404, msg);
const badRequest = (msg, details = null) => new AppError(400, msg, details);
const unauthorized = (msg = 'Unauthorized') => new AppError(401, msg);
const forbidden = (msg = 'Forbidden') => new AppError(403, msg);
const conflict = (msg) => new AppError(409, msg);
const unprocessable = (msg, details) => new AppError(422, msg, details);

module.exports = { AppError, notFound, badRequest, unauthorized, forbidden, conflict, unprocessable };
