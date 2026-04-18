'use strict';

const express = require('express');
const validate = require('../../middleware/validate');
const schema = require('./notes.schema');
const service = require('./notes.service');
const { badRequest } = require('../../utils/errors');

const router = express.Router();

// GET /api/v1/notes/:entityType/:entityId
router.get('/:entityType/:entityId', validate(schema.listQuery, 'query'), async (req, res, next) => {
  try {
    if (!schema.ENTITY_TYPES.includes(req.params.entityType)) {
      return next(badRequest(`Invalid entity type. Must be one of: ${schema.ENTITY_TYPES.join(', ')}`));
    }
    const data = await service.list(req.params.entityType, req.params.entityId, req.query);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// POST /api/v1/notes/:entityType/:entityId
router.post('/:entityType/:entityId', validate(schema.create), async (req, res, next) => {
  try {
    if (!schema.ENTITY_TYPES.includes(req.params.entityType)) {
      return next(badRequest(`Invalid entity type. Must be one of: ${schema.ENTITY_TYPES.join(', ')}`));
    }
    const data = await service.create(
      req.params.entityType, req.params.entityId,
      req.body, req.user.id
    );
    res.status(201).json({ success: true, data });
  } catch (err) { next(err); }
});

// PATCH /api/v1/notes/:id
router.patch('/:id', validate(schema.update), async (req, res, next) => {
  try {
    const data = await service.update(req.params.id, req.body, req.user.id, req.user.role);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// DELETE /api/v1/notes/:id
router.delete('/:id', async (req, res, next) => {
  try {
    await service.remove(req.params.id, req.user.id, req.user.role);
    res.json({ success: true, data: { message: 'Note deleted' } });
  } catch (err) { next(err); }
});

module.exports = router;
