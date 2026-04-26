'use strict';

const express = require('express');
const Joi = require('joi');
const validate = require('../../middleware/validate');
const service = require('./insights.service');

const router = express.Router();

const rangeQuery = Joi.object({
  from: Joi.string().isoDate().allow('', null),
  to:   Joi.string().isoDate().allow('', null),
});

const attendanceQuery = rangeQuery.keys({
  person_type: Joi.string().valid('employee', 'labourer').allow('', null),
});

// GET /api/v1/insights/dashboard
router.get('/dashboard', async (req, res, next) => {
  try {
    const data = await service.getDashboardKpis();
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// GET /api/v1/insights/tender-pipeline
router.get('/tender-pipeline', async (req, res, next) => {
  try {
    const data = await service.getTenderPipeline();
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// GET /api/v1/insights/stock-valuation
router.get('/stock-valuation', async (req, res, next) => {
  try {
    const data = await service.getStockValuation();
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// GET /api/v1/insights/vendor-spend?from=&to=
router.get('/vendor-spend', validate(rangeQuery, 'query'), async (req, res, next) => {
  try {
    const data = await service.getVendorSpend(req.query.from || null, req.query.to || null);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// GET /api/v1/insights/finance?from=&to=
router.get('/finance', validate(rangeQuery, 'query'), async (req, res, next) => {
  try {
    const data = await service.getFinanceInsights(req.query.from || null, req.query.to || null);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// GET /api/v1/insights/attendance?from=&to=&person_type=
router.get('/attendance', validate(attendanceQuery, 'query'), async (req, res, next) => {
  try {
    const { from, to, person_type } = req.query;
    const data = await service.getAttendanceInsights(from || null, to || null, person_type || null);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// GET /api/v1/insights/users
router.get('/users', async (req, res, next) => {
  try {
    const data = await service.getUsersInsights();
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

module.exports = router;
