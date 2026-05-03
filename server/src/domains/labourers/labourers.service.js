'use strict';

const db = require('../../config/db');
const audit = require('../../services/auditLog');
const numberGen = require('../../services/numberGen');
const storage = require('../../services/r2');
const env = require('../../config/env');
const { withActive, softDelete, stripUndefined } = require('../../utils/dbHelpers');
const { parsePagination, paginationMeta } = require('../../utils/paginate');
const { notFound, badRequest } = require('../../utils/errors');

const COLUMNS = [
  'id', 'labourer_code', 'full_name', 'phone', 'alternate_phone', 'skill_type', 'daily_rate',
  'contractor_id', 'hourly_rate', 'ot_multiplier', 'date_of_birth', 'gender', 'blood_group', 'aadhar_number',
  'curr_address_line1', 'curr_address_line2', 'curr_address_city', 'curr_address_state', 'curr_address_pincode',
  'emergency_contact_name', 'emergency_contact_phone', 'emergency_contact_relation',
  'photo_drive_file_id', 'aadhar_drive_file_id',
  'is_active', 'created_at', 'updated_at',
];

const DOC_TYPE_FIELDS = {
  photo: 'photo_drive_file_id',
  aadhar: 'aadhar_drive_file_id',
};

async function list(query) {
  const { page, limit, offset } = parsePagination(query);
  let qb = withActive(db('labourers'));

  if (query.skill_type) qb = qb.where({ skill_type: query.skill_type });
  if (query.contractor_id) qb = qb.where({ contractor_id: query.contractor_id });
  if (query.is_active !== undefined) qb = qb.where({ is_active: query.is_active });
  if (query.search) {
    qb = qb.where((b) =>
      b.whereILike('full_name', `%${query.search}%`)
       .orWhereILike('labourer_code', `%${query.search}%`)
       .orWhereILike('phone', `%${query.search}%`)
    );
  }

  const [{ count }] = await qb.clone().count('id as count');
  const data = await qb.select(COLUMNS).orderBy('full_name').limit(limit).offset(offset);
  return paginationMeta(parseInt(count), page, limit, data);
}

async function getById(id) {
  const lab = await withActive(db('labourers')).where({ id }).select(COLUMNS).first();
  if (!lab) throw notFound('Labourer not found');
  return lab;
}

async function create(payload, actorId, requestId, ip) {
  return db.transaction(async (trx) => {
    const labourer_code = await numberGen.next('LAB', trx);
    const [lab] = await trx('labourers')
      .insert({ ...payload, labourer_code })
      .returning(COLUMNS);

    await audit.log(trx, {
      table_name: 'labourers',
      record_id: lab.id,
      action: 'INSERT',
      changed_by: actorId,
      new_values: lab,
      request_id: requestId,
      ip_address: ip,
    });

    return lab;
  });
}

async function update(id, payload, actorId, requestId, ip) {
  const existing = await getById(id);
  const updates = stripUndefined({ ...payload, updated_at: db.fn.now() });

  return db.transaction(async (trx) => {
    const [updated] = await trx('labourers').where({ id }).update(updates).returning(COLUMNS);

    await audit.log(trx, {
      table_name: 'labourers',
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

async function remove(id, actorId, requestId, ip) {
  const existing = await getById(id);

  return db.transaction(async (trx) => {
    await trx('notes')
      .where({ entity_type: 'labourer', entity_id: id })
      .whereNull('deleted_at')
      .update({ deleted_at: trx.fn.now(), updated_at: trx.fn.now() });

    await softDelete(trx, 'labourers', id);

    await audit.log(trx, {
      table_name: 'labourers',
      record_id: id,
      action: 'SOFT_DELETE',
      changed_by: actorId,
      old_values: { id, labourer_code: existing.labourer_code, full_name: existing.full_name },
      request_id: requestId,
      ip_address: ip,
    });
  });
}

async function attachFile(id, file, docType, actorId, requestId, ip) {
  const fieldName = DOC_TYPE_FIELDS[docType];
  if (!fieldName) throw badRequest(`Invalid doc_type. Allowed: ${Object.keys(DOC_TYPE_FIELDS).join(', ')}`);
  if (!env.r2.bucket) throw badRequest('R2 storage not configured');

  const existing = await getById(id);
  if (existing[fieldName]) await storage.deleteFile(existing[fieldName]);

  const key = storage.buildKey(`labourers/${id}`, `${docType}_${file.originalname}`);
  await storage.uploadFile({ key, mimeType: file.mimetype, buffer: file.buffer });

  return db.transaction(async (trx) => {
    const [updated] = await trx('labourers')
      .where({ id })
      .update({ [fieldName]: key, updated_at: trx.fn.now() })
      .returning('*');

    await audit.log(trx, {
      table_name: 'labourers', record_id: id, action: 'UPDATE',
      changed_by: actorId,
      old_values: { [fieldName]: existing[fieldName] },
      new_values: { [fieldName]: key },
      request_id: requestId, ip_address: ip,
    });

    return updated;
  });
}

async function detachFile(id, docType, actorId, requestId, ip) {
  const fieldName = DOC_TYPE_FIELDS[docType];
  if (!fieldName) throw badRequest(`Invalid doc_type. Allowed: ${Object.keys(DOC_TYPE_FIELDS).join(', ')}`);

  const existing = await getById(id);
  if (!existing[fieldName]) throw badRequest('No file attached for this doc_type');

  await storage.deleteFile(existing[fieldName]);

  return db.transaction(async (trx) => {
    const [updated] = await trx('labourers')
      .where({ id })
      .update({ [fieldName]: null, updated_at: trx.fn.now() })
      .returning('*');

    await audit.log(trx, {
      table_name: 'labourers', record_id: id, action: 'UPDATE',
      changed_by: actorId,
      old_values: { [fieldName]: existing[fieldName] },
      new_values: { [fieldName]: null },
      request_id: requestId, ip_address: ip,
    });

    return updated;
  });
}

module.exports = { list, getById, create, update, remove, attachFile, detachFile };
