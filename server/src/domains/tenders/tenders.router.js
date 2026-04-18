'use strict';

const express = require('express');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/rbac');
const schema = require('./tenders.schema');
const service = require('./tenders.service');

const router = express.Router();

// GET /api/v1/tenders
router.get('/', validate(schema.listQuery, 'query'), async (req, res, next) => {
  try {
    const result = await service.list(req.query);
    res.json({ success: true, ...result });
  } catch (err) { next(err); }
});

// GET /api/v1/tenders/:id/summary
router.get('/:id/summary', async (req, res, next) => {
  try {
    const data = await service.getSummary(req.params.id);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// GET /api/v1/tenders/:id
router.get('/:id', async (req, res, next) => {
  try {
    const tender = await service.getById(req.params.id);
    res.json({ success: true, data: tender });
  } catch (err) { next(err); }
});

// POST /api/v1/tenders
router.post('/', requireRole('admin', 'manager'), validate(schema.create), async (req, res, next) => {
  try {
    const tender = await service.create(req.body, req.user.id, req.id, req.ip);
    res.status(201).json({ success: true, data: tender });
  } catch (err) { next(err); }
});

// PATCH /api/v1/tenders/:id
router.patch('/:id', requireRole('admin', 'manager'), validate(schema.update), async (req, res, next) => {
  try {
    const tender = await service.update(req.params.id, req.body, req.user.id, req.id, req.ip);
    res.json({ success: true, data: tender });
  } catch (err) { next(err); }
});

// DELETE /api/v1/tenders/:id
router.delete('/:id', requireRole('admin'), async (req, res, next) => {
  try {
    await service.remove(req.params.id, req.user.id, req.id, req.ip);
    res.json({ success: true, data: { message: 'Tender deleted' } });
  } catch (err) { next(err); }
});

// GET /api/v1/tenders/:id/work-orders — list WOs under this tender
router.get('/:id/work-orders', async (req, res, next) => {
  try {
    const db = require('../../config/db');
    const { withActive } = require('../../utils/dbHelpers');
    await service.getById(req.params.id); // 404 check
    const data = await withActive(db('work_orders'))
      .where({ tender_id: req.params.id })
      .orderBy('created_at', 'desc');
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// GET /api/v1/tenders/:id/bills
router.get('/:id/bills', async (req, res, next) => {
  try {
    const db = require('../../config/db');
    const { withActive } = require('../../utils/dbHelpers');
    await service.getById(req.params.id);
    const data = await withActive(db('bills'))
      .where({ tender_id: req.params.id })
      .orderBy('bill_date', 'desc');
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// GET /api/v1/tenders/:id/invoices
router.get('/:id/invoices', async (req, res, next) => {
  try {
    const db = require('../../config/db');
    const { withActive } = require('../../utils/dbHelpers');
    await service.getById(req.params.id);
    const data = await withActive(db('invoices'))
      .where({ tender_id: req.params.id })
      .orderBy('invoice_date', 'desc');
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// GET /api/v1/tenders/:id/documents
router.get('/:id/documents', async (req, res, next) => {
  try {
    const db = require('../../config/db');
    await service.getById(req.params.id);
    const data = await db('tender_documents')
      .where({ tender_id: req.params.id })
      .orderBy('created_at', 'desc');
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

module.exports = router;
