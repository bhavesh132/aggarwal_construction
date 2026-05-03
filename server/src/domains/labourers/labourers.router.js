'use strict';

const express = require('express');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/rbac');
const schema = require('./labourers.schema');
const service = require('./labourers.service');
const upload = require('../../middleware/upload');

const router = express.Router();

router.get('/', validate(schema.listQuery, 'query'), async (req, res, next) => {
  try {
    const result = await service.list(req.query);
    res.json({ success: true, ...result });
  } catch (err) { next(err); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const lab = await service.getById(req.params.id);
    res.json({ success: true, data: lab });
  } catch (err) { next(err); }
});

router.post('/', requireRole('admin', 'manager'), validate(schema.create), async (req, res, next) => {
  try {
    const lab = await service.create(req.body, req.user.id, req.id, req.ip);
    res.status(201).json({ success: true, data: lab });
  } catch (err) { next(err); }
});

router.patch('/:id', requireRole('admin', 'manager'), validate(schema.update), async (req, res, next) => {
  try {
    const lab = await service.update(req.params.id, req.body, req.user.id, req.id, req.ip);
    res.json({ success: true, data: lab });
  } catch (err) { next(err); }
});

router.delete('/:id', requireRole('admin'), async (req, res, next) => {
  try {
    await service.remove(req.params.id, req.user.id, req.id, req.ip);
    res.json({ success: true, data: { message: 'Labourer deleted' } });
  } catch (err) { next(err); }
});

// POST /api/v1/labourers/:id/upload?doc_type=photo|aadhar
router.post('/:id/upload', requireRole('admin', 'manager'), upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return next(require('../../utils/errors').badRequest('No file uploaded'));
    const data = await service.attachFile(req.params.id, req.file, req.query.doc_type, req.user.id, req.id, req.ip);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// DELETE /api/v1/labourers/:id/file?doc_type=photo|aadhar
router.delete('/:id/file', requireRole('admin', 'manager'), async (req, res, next) => {
  try {
    const data = await service.detachFile(req.params.id, req.query.doc_type, req.user.id, req.id, req.ip);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

module.exports = router;
