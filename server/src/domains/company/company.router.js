'use strict';

const express = require('express');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/rbac');
const schema = require('./company.schema');
const service = require('./company.service');
const upload = require('../../middleware/upload');

const router = express.Router();

// ── Profile ───────────────────────────────────────────────────

// GET /api/v1/company/profile
router.get('/profile', async (req, res, next) => {
  try {
    const profile = await service.getProfile();
    res.json({ success: true, data: profile });
  } catch (err) { next(err); }
});

// PATCH /api/v1/company/profile  (admin only)
router.patch('/profile', requireRole('admin'), validate(schema.profileUpdate), async (req, res, next) => {
  try {
    const profile = await service.updateProfile(req.body, req.user.id, req.id, req.ip);
    res.json({ success: true, data: profile });
  } catch (err) { next(err); }
});

// POST /api/v1/company/profile/upload?doc_type=logo|seal
router.post('/profile/upload', requireRole('admin'), upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return next(require('../../utils/errors').badRequest('No file uploaded'));
    const data = await service.attachProfileFile(req.file, req.query.doc_type, req.user.id, req.id, req.ip);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// DELETE /api/v1/company/profile/file?doc_type=logo|seal
router.delete('/profile/file', requireRole('admin'), async (req, res, next) => {
  try {
    const data = await service.detachProfileFile(req.query.doc_type, req.user.id, req.id, req.ip);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// ── Contractor Registrations ──────────────────────────────────

// GET /api/v1/company/registrations
router.get('/registrations', async (req, res, next) => {
  try {
    const data = await service.listRegistrations();
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// GET /api/v1/company/registrations/expiring
router.get('/registrations/expiring', async (req, res, next) => {
  try {
    const days = parseInt(req.query.days) || 30;
    const data = await service.getExpiringRegistrations(days);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// GET /api/v1/company/registrations/:id
router.get('/registrations/:id', async (req, res, next) => {
  try {
    const reg = await service.getRegistration(req.params.id);
    res.json({ success: true, data: reg });
  } catch (err) { next(err); }
});

// POST /api/v1/company/registrations  (admin | manager)
router.post('/registrations', requireRole('admin', 'manager'), validate(schema.createRegistration), async (req, res, next) => {
  try {
    const reg = await service.createRegistration(req.body, req.user.id, req.id, req.ip);
    res.status(201).json({ success: true, data: reg });
  } catch (err) { next(err); }
});

// PATCH /api/v1/company/registrations/:id
router.patch('/registrations/:id', requireRole('admin', 'manager'), validate(schema.updateRegistration), async (req, res, next) => {
  try {
    const reg = await service.updateRegistration(req.params.id, req.body, req.user.id, req.id, req.ip);
    res.json({ success: true, data: reg });
  } catch (err) { next(err); }
});

// DELETE /api/v1/company/registrations/:id
router.delete('/registrations/:id', requireRole('admin'), async (req, res, next) => {
  try {
    await service.deleteRegistration(req.params.id, req.user.id, req.id, req.ip);
    res.json({ success: true, data: { message: 'Registration deleted' } });
  } catch (err) { next(err); }
});

module.exports = router;
