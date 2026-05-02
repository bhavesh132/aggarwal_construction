'use strict';

const express = require('express');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/rbac');
const schema = require('./tender-docs.schema');
const service = require('./tender-docs.service');
const tenderService = require('../tenders/tenders.service');
const upload = require('../../middleware/upload');

// Mounted at /api/v1/tenders/:tenderId/documents
const router = express.Router({ mergeParams: true });

// GET /api/v1/tenders/:tenderId/documents
router.get('/', async (req, res, next) => {
  try {
    await tenderService.getById(req.params.tenderId);
    const data = await service.list(req.params.tenderId);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// GET /api/v1/tenders/:tenderId/documents/:id
router.get('/:id', async (req, res, next) => {
  try {
    const data = await service.getById(req.params.id);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// POST /api/v1/tenders/:tenderId/documents
router.post('/', requireRole('admin', 'manager'), validate(schema.create), async (req, res, next) => {
  try {
    await tenderService.getById(req.params.tenderId);
    const data = await service.create(req.params.tenderId, req.body, req.user.id, req.id, req.ip);
    res.status(201).json({ success: true, data });
  } catch (err) { next(err); }
});

// PATCH /api/v1/tenders/:tenderId/documents/:id
router.patch('/:id', requireRole('admin', 'manager'), validate(schema.update), async (req, res, next) => {
  try {
    const data = await service.update(req.params.id, req.body, req.user.id, req.id, req.ip);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// DELETE /api/v1/tenders/:tenderId/documents/:id
router.delete('/:id', requireRole('admin', 'manager'), async (req, res, next) => {
  try {
    await service.remove(req.params.id, req.user.id, req.id, req.ip);
    res.json({ success: true, data: { message: 'Document deleted' } });
  } catch (err) { next(err); }
});

// POST /api/v1/tenders/:tenderId/documents/upload
// Accepts multipart form: file + document_type + document_name + notes?
router.post('/upload', requireRole('admin', 'manager'), upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return next(require('../../utils/errors').badRequest('No file uploaded'));
    await tenderService.getById(req.params.tenderId);
    const data = await service.uploadDocument(req.params.tenderId, req.file, req.body, req.user.id, req.id, req.ip);
    res.status(201).json({ success: true, data });
  } catch (err) { next(err); }
});

module.exports = router;
