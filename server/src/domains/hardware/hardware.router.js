'use strict';

const express = require('express');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/rbac');
const schema = require('./hardware.schema');
const service = require('./hardware.service');
const upload = require('../../middleware/upload');

const router = express.Router();

// GET /api/v1/hardware
router.get('/', validate(schema.listQuery, 'query'), async (req, res, next) => {
  try {
    const result = await service.list(req.query);
    res.json({ success: true, ...result });
  } catch (err) { next(err); }
});

// GET /api/v1/hardware/:id
router.get('/:id', async (req, res, next) => {
  try {
    const data = await service.getById(req.params.id);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// GET /api/v1/hardware/:id/history
router.get('/:id/history', validate(schema.historyQuery, 'query'), async (req, res, next) => {
  try {
    const result = await service.getHistory(req.params.id, req.query);
    res.json({ success: true, ...result });
  } catch (err) { next(err); }
});

// POST /api/v1/hardware
router.post('/', requireRole('admin', 'manager', 'engineer'), validate(schema.createTool), async (req, res, next) => {
  try {
    const data = await service.create(req.body, req.user.id, req.id, req.ip);
    res.status(201).json({ success: true, data });
  } catch (err) { next(err); }
});

// PATCH /api/v1/hardware/:id
router.patch('/:id', requireRole('admin', 'manager', 'engineer'), validate(schema.updateTool), async (req, res, next) => {
  try {
    const data = await service.update(req.params.id, req.body, req.user.id, req.id, req.ip);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// POST /api/v1/hardware/:id/assign
router.post('/:id/assign', requireRole('admin', 'manager', 'engineer'), validate(schema.assign), async (req, res, next) => {
  try {
    const data = await service.assign(req.params.id, req.body, req.user.id, req.id, req.ip);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// POST /api/v1/hardware/:id/return
router.post('/:id/return', requireRole('admin', 'manager', 'engineer'), validate(schema.returnTool), async (req, res, next) => {
  try {
    const data = await service.returnTool(req.params.id, req.body, req.user.id, req.id, req.ip);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// POST /api/v1/hardware/:id/upload
router.post('/:id/upload', requireRole('admin', 'manager', 'engineer'), upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return next(require('../../utils/errors').badRequest('No file uploaded'));
    const data = await service.attachFile(req.params.id, req.file, req.user.id, req.id, req.ip);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// DELETE /api/v1/hardware/:id/file
router.delete('/:id/file', requireRole('admin', 'manager', 'engineer'), async (req, res, next) => {
  try {
    const data = await service.detachFile(req.params.id, req.user.id, req.id, req.ip);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// DELETE /api/v1/hardware/:id
router.delete('/:id', requireRole('admin'), async (req, res, next) => {
  try {
    await service.remove(req.params.id, req.user.id, req.id, req.ip);
    res.json({ success: true, data: { message: 'Hardware tool deleted' } });
  } catch (err) { next(err); }
});

module.exports = router;
