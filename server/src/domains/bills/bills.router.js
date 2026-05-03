'use strict';

const express = require('express');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/rbac');
const schema = require('./bills.schema');
const service = require('./bills.service');
const upload = require('../../middleware/upload');

const router = express.Router();

// GET /api/v1/bills
router.get('/', validate(schema.listQuery, 'query'), async (req, res, next) => {
  try {
    const result = await service.list(req.query);
    res.json({ success: true, ...result });
  } catch (err) { next(err); }
});

// GET /api/v1/bills/:id
router.get('/:id', async (req, res, next) => {
  try {
    const data = await service.getById(req.params.id);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// POST /api/v1/bills
router.post('/', requireRole('admin', 'manager', 'accountant'), validate(schema.create), async (req, res, next) => {
  try {
    const data = await service.create(req.body, req.user.id, req.id, req.ip);
    res.status(201).json({ success: true, data });
  } catch (err) { next(err); }
});

// PATCH /api/v1/bills/:id
router.patch('/:id', requireRole('admin', 'manager', 'accountant'), validate(schema.update), async (req, res, next) => {
  try {
    const data = await service.update(req.params.id, req.body, req.user.id, req.id, req.ip);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// POST /api/v1/bills/:id/approve
router.post('/:id/approve', requireRole('admin', 'manager'), validate(schema.approve), async (req, res, next) => {
  try {
    const data = await service.approve(req.params.id, req.user.id, req.id, req.ip);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// POST /api/v1/bills/:id/mark-paid
router.post('/:id/mark-paid', requireRole('admin', 'manager', 'accountant'), validate(schema.markPaid), async (req, res, next) => {
  try {
    const data = await service.markPaid(req.params.id, req.body, req.user.id, req.id, req.ip);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// POST /api/v1/bills/:id/upload
router.post('/:id/upload', requireRole('admin', 'manager', 'accountant'), upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return next(require('../../utils/errors').badRequest('No file uploaded'));
    const data = await service.attachFile(req.params.id, req.file, req.user.id, req.id, req.ip);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// DELETE /api/v1/bills/:id/file
router.delete('/:id/file', requireRole('admin', 'manager', 'accountant'), async (req, res, next) => {
  try {
    const data = await service.detachFile(req.params.id, req.user.id, req.id, req.ip);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// DELETE /api/v1/bills/:id
router.delete('/:id', requireRole('admin'), async (req, res, next) => {
  try {
    await service.remove(req.params.id, req.user.id, req.id, req.ip);
    res.json({ success: true, data: { message: 'Bill deleted' } });
  } catch (err) { next(err); }
});

module.exports = router;
