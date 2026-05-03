'use strict';

const express = require('express');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/rbac');
const schema = require('./work-orders.schema');
const service = require('./work-orders.service');
const upload = require('../../middleware/upload');

const router = express.Router();

// GET /api/v1/work-orders
router.get('/', validate(schema.listQuery, 'query'), async (req, res, next) => {
  try {
    const result = await service.list(req.query);
    res.json({ success: true, ...result });
  } catch (err) { next(err); }
});

// GET /api/v1/work-orders/:id/summary
router.get('/:id/summary', async (req, res, next) => {
  try {
    const data = await service.getSummary(req.params.id);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// GET /api/v1/work-orders/:id
router.get('/:id', async (req, res, next) => {
  try {
    const data = await service.getById(req.params.id);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// POST /api/v1/work-orders
router.post('/', requireRole('admin', 'manager'), validate(schema.create), async (req, res, next) => {
  try {
    const data = await service.create(req.body, req.user.id, req.id, req.ip);
    res.status(201).json({ success: true, data });
  } catch (err) { next(err); }
});

// PATCH /api/v1/work-orders/:id
router.patch('/:id', requireRole('admin', 'manager', 'engineer'), validate(schema.update), async (req, res, next) => {
  try {
    const data = await service.update(req.params.id, req.body, req.user.id, req.id, req.ip);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// POST /api/v1/work-orders/:id/upload
router.post('/:id/upload', requireRole('admin', 'manager'), upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return next(require('../../utils/errors').badRequest('No file uploaded'));
    const data = await service.attachFile(req.params.id, req.file, req.user.id, req.id, req.ip);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// DELETE /api/v1/work-orders/:id/file
router.delete('/:id/file', requireRole('admin', 'manager'), async (req, res, next) => {
  try {
    const data = await service.detachFile(req.params.id, req.user.id, req.id, req.ip);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// DELETE /api/v1/work-orders/:id
router.delete('/:id', requireRole('admin'), async (req, res, next) => {
  try {
    await service.remove(req.params.id, req.user.id, req.id, req.ip);
    res.json({ success: true, data: { message: 'Work order deleted' } });
  } catch (err) { next(err); }
});

// GET /api/v1/work-orders/:id/bills
router.get('/:id/bills', async (req, res, next) => {
  try {
    const db = require('../../config/db');
    const { withActive } = require('../../utils/dbHelpers');
    await service.getById(req.params.id);
    const data = await withActive(db('bills'))
      .where({ work_order_id: req.params.id })
      .orderBy('bill_date', 'desc');
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// GET /api/v1/work-orders/:id/invoices
router.get('/:id/invoices', async (req, res, next) => {
  try {
    const db = require('../../config/db');
    const { withActive } = require('../../utils/dbHelpers');
    await service.getById(req.params.id);
    const data = await withActive(db('invoices'))
      .where({ work_order_id: req.params.id })
      .orderBy('invoice_date', 'desc');
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

module.exports = router;
