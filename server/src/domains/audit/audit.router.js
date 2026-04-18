'use strict';

const express = require('express');
const { requireRole } = require('../../middleware/rbac');
const db = require('../../config/db');
const { parsePagination, paginationMeta } = require('../../utils/paginate');

const router = express.Router();

// GET /api/v1/audit  (admin only)
router.get('/', requireRole('admin'), async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination(req.query);

    let qb = db('audit_logs');

    if (req.query.table_name) qb = qb.where({ table_name: req.query.table_name });
    if (req.query.record_id)  qb = qb.where({ record_id: req.query.record_id });
    if (req.query.changed_by) qb = qb.where({ changed_by: req.query.changed_by });
    if (req.query.action)     qb = qb.where({ action: req.query.action });
    if (req.query.from)       qb = qb.where('changed_at', '>=', req.query.from);
    if (req.query.to)         qb = qb.where('changed_at', '<=', req.query.to);

    const [{ count }] = await qb.clone().count('id as count');
    const data = await qb
      .select('id', 'table_name', 'record_id', 'action', 'changed_by', 'changed_at',
              'old_values', 'new_values', 'ip_address', 'request_id')
      .orderBy('changed_at', 'desc')
      .limit(limit)
      .offset(offset);

    res.json({ success: true, ...paginationMeta(parseInt(count), page, limit, data) });
  } catch (err) { next(err); }
});

module.exports = router;
