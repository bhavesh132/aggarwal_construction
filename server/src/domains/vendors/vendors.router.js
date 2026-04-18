'use strict';

const express = require('express');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/rbac');
const schema = require('./vendors.schema');
const service = require('./vendors.service');

const router = express.Router();

// GET /api/v1/vendors
router.get('/', validate(schema.listQuery, 'query'), async (req, res, next) => {
  try {
    const result = await service.list(req.query);
    res.json({ success: true, ...result });
  } catch (err) { next(err); }
});

// GET /api/v1/vendors/:id
router.get('/:id', async (req, res, next) => {
  try {
    const data = await service.getById(req.params.id);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// POST /api/v1/vendors
router.post('/', requireRole('admin', 'manager', 'accountant'), validate(schema.create), async (req, res, next) => {
  try {
    const data = await service.create(req.body, req.user.id, req.id, req.ip);
    res.status(201).json({ success: true, data });
  } catch (err) { next(err); }
});

// PATCH /api/v1/vendors/:id
router.patch('/:id', requireRole('admin', 'manager', 'accountant'), validate(schema.update), async (req, res, next) => {
  try {
    const data = await service.update(req.params.id, req.body, req.user.id, req.id, req.ip);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// DELETE /api/v1/vendors/:id
router.delete('/:id', requireRole('admin'), async (req, res, next) => {
  try {
    await service.remove(req.params.id, req.user.id, req.id, req.ip);
    res.json({ success: true, data: { message: 'Vendor deleted' } });
  } catch (err) { next(err); }
});

module.exports = router;
