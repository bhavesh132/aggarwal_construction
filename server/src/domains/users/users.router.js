'use strict';

const express = require('express');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/rbac');
const schema = require('./users.schema');
const service = require('./users.service');

const router = express.Router();

// GET /api/v1/users
router.get('/', validate(schema.listQuery, 'query'), async (req, res, next) => {
  try {
    const result = await service.list(req.query);
    res.json({ success: true, ...result });
  } catch (err) { next(err); }
});

// GET /api/v1/users/:id
router.get('/:id', async (req, res, next) => {
  try {
    const user = await service.getById(req.params.id);
    res.json({ success: true, data: user });
  } catch (err) { next(err); }
});

// POST /api/v1/users  (admin only)
router.post('/', requireRole('admin'), validate(schema.create), async (req, res, next) => {
  try {
    const user = await service.create(req.body, req.user.id, req.id, req.ip);
    res.status(201).json({ success: true, data: user });
  } catch (err) { next(err); }
});

// PATCH /api/v1/users/:id  (admin or self)
router.patch('/:id', validate(schema.update), async (req, res, next) => {
  try {
    const isSelf = req.params.id === req.user.id;
    const isAdmin = req.user.role === 'admin';

    // Only admin can change role; non-admins can only edit themselves
    if (!isAdmin && !isSelf) {
      return res.status(403).json({ success: false, error: { message: 'Forbidden' } });
    }
    if (!isAdmin && req.body.role) {
      return res.status(403).json({ success: false, error: { message: 'Cannot change own role' } });
    }

    const user = await service.update(req.params.id, req.body, req.user.id, req.id, req.ip);
    res.json({ success: true, data: user });
  } catch (err) { next(err); }
});

// DELETE /api/v1/users/:id  (admin only)
router.delete('/:id', requireRole('admin'), async (req, res, next) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ success: false, error: { message: 'Cannot delete your own account' } });
    }
    await service.remove(req.params.id, req.user.id, req.id, req.ip);
    res.json({ success: true, data: { message: 'User deleted' } });
  } catch (err) { next(err); }
});

module.exports = router;
