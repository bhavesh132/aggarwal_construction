'use strict';

const express = require('express');
const storage = require('../../services/r2');
const { badRequest } = require('../../utils/errors');

const router = express.Router();

// GET /api/v1/files/download?key=<r2_key_or_stored_drive_file_id>
// Returns a short-lived presigned URL that forces a file download.
// Requires authentication (handled by the app-level authenticate middleware).
router.get('/download', async (req, res, next) => {
  try {
    const { key } = req.query;
    if (!key) return next(badRequest('key query parameter is required'));
    const url = await storage.getSignedDownloadUrl(key);
    res.json({ success: true, data: { url } });
  } catch (err) { next(err); }
});

module.exports = router;
