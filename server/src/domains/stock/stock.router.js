'use strict';

const express = require('express');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/rbac');
const schema = require('./stock.schema');
const service = require('./stock.service');

const router = express.Router();

// GET /api/v1/stock
router.get('/', validate(schema.listItemsQuery, 'query'), async (req, res, next) => {
  try {
    const result = await service.listItems(req.query);
    res.json({ success: true, ...result });
  } catch (err) { next(err); }
});

// GET /api/v1/stock/low-stock
router.get('/low-stock', validate(schema.listItemsQuery, 'query'), async (req, res, next) => {
  try {
    const result = await service.listItems({ ...req.query, low_stock: true });
    res.json({ success: true, ...result });
  } catch (err) { next(err); }
});

// GET /api/v1/stock/transactions
router.get('/transactions', validate(schema.listTransactionsQuery, 'query'), async (req, res, next) => {
  try {
    const result = await service.listTransactions(req.query);
    res.json({ success: true, ...result });
  } catch (err) { next(err); }
});

// GET /api/v1/stock/:id
router.get('/:id', async (req, res, next) => {
  try {
    const data = await service.getItemById(req.params.id);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// GET /api/v1/stock/:id/transactions
router.get('/:id/transactions', validate(schema.listTransactionsQuery, 'query'), async (req, res, next) => {
  try {
    const result = await service.listTransactions({ ...req.query, stock_item_id: req.params.id });
    res.json({ success: true, ...result });
  } catch (err) { next(err); }
});

// POST /api/v1/stock
router.post('/', requireRole('admin', 'manager', 'engineer'), validate(schema.createItem), async (req, res, next) => {
  try {
    const data = await service.createItem(req.body, req.user.id, req.id, req.ip);
    res.status(201).json({ success: true, data });
  } catch (err) { next(err); }
});

// PATCH /api/v1/stock/:id
router.patch('/:id', requireRole('admin', 'manager', 'engineer'), validate(schema.updateItem), async (req, res, next) => {
  try {
    const data = await service.updateItem(req.params.id, req.body, req.user.id, req.id, req.ip);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// DELETE /api/v1/stock/:id
router.delete('/:id', requireRole('admin'), async (req, res, next) => {
  try {
    await service.removeItem(req.params.id, req.user.id, req.id, req.ip);
    res.json({ success: true, data: { message: 'Stock item deleted' } });
  } catch (err) { next(err); }
});

// POST /api/v1/stock/transactions
// Note: must be AFTER the specific static routes above to avoid /:id matching "transactions"
router.post('/transactions', requireRole('admin', 'manager', 'engineer'), validate(schema.createTransaction), async (req, res, next) => {
  try {
    const data = await service.createTransaction(req.body, req.user.id, req.id, req.ip);
    res.status(201).json({ success: true, data });
  } catch (err) { next(err); }
});

module.exports = router;
