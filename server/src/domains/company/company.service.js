'use strict';

const db = require('../../config/db');
const audit = require('../../services/auditLog');
const storage = require('../../services/r2');
const env = require('../../config/env');
const { withActive, softDelete, stripUndefined } = require('../../utils/dbHelpers');
const { notFound, badRequest } = require('../../utils/errors');

// ── Company Profile ───────────────────────────────────────────

async function getProfile() {
  // Always exactly one row
  return db('company_profile').first();
}

async function updateProfile(payload, actorId, requestId, ip) {
  const existing = await getProfile();

  const updates = stripUndefined({ ...payload, updated_at: db.fn.now() });

  return db.transaction(async (trx) => {
    const [updated] = await trx('company_profile')
      .where({ id: existing.id })
      .update(updates)
      .returning('*');

    await audit.log(trx, {
      table_name: 'company_profile',
      record_id: existing.id,
      action: 'UPDATE',
      changed_by: actorId,
      old_values: existing,
      new_values: updated,
      request_id: requestId,
      ip_address: ip,
    });

    return updated;
  });
}

// ── Contractor Registrations ──────────────────────────────────

async function listRegistrations() {
  return withActive(db('contractor_registrations')).orderBy('valid_to', 'asc');
}

async function getRegistration(id) {
  const reg = await withActive(db('contractor_registrations')).where({ id }).first();
  if (!reg) throw notFound('Registration not found');
  return reg;
}

async function createRegistration(payload, actorId, requestId, ip) {
  return db.transaction(async (trx) => {
    const [reg] = await trx('contractor_registrations').insert(payload).returning('*');

    await audit.log(trx, {
      table_name: 'contractor_registrations',
      record_id: reg.id,
      action: 'INSERT',
      changed_by: actorId,
      new_values: reg,
      request_id: requestId,
      ip_address: ip,
    });

    return reg;
  });
}

async function updateRegistration(id, payload, actorId, requestId, ip) {
  const existing = await getRegistration(id);
  const updates = stripUndefined({ ...payload, updated_at: db.fn.now() });

  return db.transaction(async (trx) => {
    const [updated] = await trx('contractor_registrations')
      .where({ id })
      .update(updates)
      .returning('*');

    await audit.log(trx, {
      table_name: 'contractor_registrations',
      record_id: id,
      action: 'UPDATE',
      changed_by: actorId,
      old_values: existing,
      new_values: updated,
      request_id: requestId,
      ip_address: ip,
    });

    return updated;
  });
}

async function deleteRegistration(id, actorId, requestId, ip) {
  const existing = await getRegistration(id);

  return db.transaction(async (trx) => {
    await softDelete(trx, 'contractor_registrations', id);

    await audit.log(trx, {
      table_name: 'contractor_registrations',
      record_id: id,
      action: 'SOFT_DELETE',
      changed_by: actorId,
      old_values: { id, department_name: existing.department_name },
      request_id: requestId,
      ip_address: ip,
    });
  });
}

// Registrations expiring within N days
async function getExpiringRegistrations(days = 30) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + days);
  return withActive(db('contractor_registrations'))
    .where('valid_to', '<=', cutoff.toISOString().split('T')[0])
    .orderBy('valid_to', 'asc');
}

const COMPANY_DOC_FIELDS = {
  logo: 'logo_drive_file_id',
  seal: 'seal_drive_file_id',
};

async function attachProfileFile(file, docType, actorId, requestId, ip) {
  const fieldName = COMPANY_DOC_FIELDS[docType];
  if (!fieldName) throw badRequest(`Invalid doc_type. Allowed: ${Object.keys(COMPANY_DOC_FIELDS).join(', ')}`);
  if (!env.r2.bucket) throw badRequest('R2 storage not configured');

  const existing = await getProfile();
  if (existing[fieldName]) await storage.deleteFile(existing[fieldName]);

  const key = storage.buildKey('company', `${docType}_${file.originalname}`);
  await storage.uploadFile({ key, mimeType: file.mimetype, buffer: file.buffer });

  return db.transaction(async (trx) => {
    const [updated] = await trx('company_profile')
      .where({ id: existing.id })
      .update({ [fieldName]: key, updated_at: trx.fn.now() })
      .returning('*');

    await audit.log(trx, {
      table_name: 'company_profile', record_id: existing.id, action: 'UPDATE',
      changed_by: actorId,
      old_values: { [fieldName]: existing[fieldName] },
      new_values: { [fieldName]: key },
      request_id: requestId, ip_address: ip,
    });

    return updated;
  });
}

async function detachProfileFile(docType, actorId, requestId, ip) {
  const fieldName = COMPANY_DOC_FIELDS[docType];
  if (!fieldName) throw badRequest(`Invalid doc_type. Allowed: ${Object.keys(COMPANY_DOC_FIELDS).join(', ')}`);

  const existing = await getProfile();
  if (!existing[fieldName]) throw badRequest('No file attached for this doc_type');

  await storage.deleteFile(existing[fieldName]);

  return db.transaction(async (trx) => {
    const [updated] = await trx('company_profile')
      .where({ id: existing.id })
      .update({ [fieldName]: null, updated_at: trx.fn.now() })
      .returning('*');

    await audit.log(trx, {
      table_name: 'company_profile', record_id: existing.id, action: 'UPDATE',
      changed_by: actorId,
      old_values: { [fieldName]: existing[fieldName] },
      new_values: { [fieldName]: null },
      request_id: requestId, ip_address: ip,
    });

    return updated;
  });
}

module.exports = {
  getProfile, updateProfile, attachProfileFile, detachProfileFile,
  listRegistrations, getRegistration, createRegistration,
  updateRegistration, deleteRegistration, getExpiringRegistrations,
};
