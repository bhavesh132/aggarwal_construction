'use strict';

const multer = require('multer');
const { badRequest } = require('../utils/errors');

const ALLOWED_TYPES = new Set([
  'application/pdf',
  'image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
  fileFilter(_req, file, cb) {
    if (ALLOWED_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(badRequest(`Unsupported file type: ${file.mimetype}. Allowed: PDF, images, Word, Excel.`));
    }
  },
});

// Wraps multer single-field upload to propagate errors through Express next()
function single(fieldName) {
  const multerMiddleware = upload.single(fieldName);
  return (req, res, next) => {
    multerMiddleware(req, res, (err) => {
      if (!err) return next();
      if (err.code === 'LIMIT_FILE_SIZE') return next(badRequest('File too large. Maximum size is 20 MB.'));
      return next(err);
    });
  };
}

module.exports = { single };
