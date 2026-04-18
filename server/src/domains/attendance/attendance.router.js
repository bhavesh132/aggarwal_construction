'use strict';

const express = require('express');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/rbac');
const schema = require('./attendance.schema');
const service = require('./attendance.service');

const router = express.Router();

// GET /api/v1/attendance?date=YYYY-MM-DD&person_type=employee
router.get('/', validate(schema.sheetQuery, 'query'), async (req, res, next) => {
  try {
    const { date, person_type } = req.query;
    const data = await service.getSheet(date, person_type);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// GET /api/v1/attendance/summary?person_id=...&person_type=...&year=...&month=...
router.get('/summary', validate(schema.summaryQuery, 'query'), async (req, res, next) => {
  try {
    const { person_id, person_type, year, month } = req.query;
    const data = await service.monthlySummary(person_id, person_type, parseInt(year), parseInt(month));
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// POST /api/v1/attendance/bulk
router.post('/bulk', requireRole('admin', 'manager', 'engineer'), validate(schema.bulk), async (req, res, next) => {
  try {
    const { date, person_type, records } = req.body;
    await service.bulkUpsert(date, person_type, records, req.user.id);
    res.json({ success: true, data: { message: `Saved ${records.length} attendance record(s)` } });
  } catch (err) { next(err); }
});

module.exports = router;
