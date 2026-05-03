'use strict';

const db = require('../../config/db');
const audit = require('../../services/auditLog');
const numGen = require('../../services/numberGen');
const storage = require('../../services/r2');
const env = require('../../config/env');
const { withActive, softDelete, stripUndefined } = require('../../utils/dbHelpers');
const { parsePagination, paginationMeta } = require('../../utils/paginate');
const { notFound, badRequest } = require('../../utils/errors');

async function list(query) {
  const { page, limit, offset } = parsePagination(query);

  let qb = withActive(db('work_orders as wo'), 'wo')
    .leftJoin('tenders as t', 't.id', 'wo.tender_id')
    .leftJoin('users as eng', 'eng.id', 'wo.assigned_engineer_id')
    .select(
      'wo.id', 'wo.wo_number', 'wo.wo_reference', 'wo.title',
      'wo.status', 'wo.priority', 'wo.wo_value', 'wo.completion_percentage',
      'wo.start_date', 'wo.end_date', 'wo.extended_date',
      'wo.location_state', 'wo.created_at', 'wo.updated_at',
      't.tender_ref', 't.title as tender_title',
      db.raw('eng.full_name AS engineer_name')
    );

  if (query.status) qb = qb.where('wo.status', query.status);
  if (query.priority) qb = qb.where('wo.priority', query.priority);
  if (query.tender_id) qb = qb.where('wo.tender_id', query.tender_id);
  if (query.assigned_engineer_id) qb = qb.where('wo.assigned_engineer_id', query.assigned_engineer_id);
  if (query.location_state) qb = qb.where('wo.location_state', query.location_state);
  if (query.search) {
    qb = qb.where((b) =>
      b.whereILike('wo.title', `%${query.search}%`)
       .orWhereILike('wo.wo_number', `%${query.search}%`)
       .orWhereILike('wo.wo_reference', `%${query.search}%`)
    );
  }

  const [{ count }] = await qb.clone().clearSelect().count('wo.id as count');
  const data = await qb.orderBy('wo.created_at', 'desc').limit(limit).offset(offset);

  return paginationMeta(parseInt(count), page, limit, data);
}

async function getById(id) {
  const wo = await withActive(db('work_orders as wo'), 'wo')
    .leftJoin('tenders as t', 't.id', 'wo.tender_id')
    .leftJoin('users as eng', 'eng.id', 'wo.assigned_engineer_id')
    .leftJoin('users as site', 'site.id', 'wo.site_engineer_id')
    .leftJoin('users as creator', 'creator.id', 'wo.created_by')
    .where('wo.id', id)
    .select('wo.*',
      't.tender_ref', 't.title as tender_title',
      db.raw('eng.full_name AS engineer_name'),
      db.raw('site.full_name AS site_engineer_name'),
      db.raw('creator.full_name AS created_by_name')
    )
    .first();

  if (!wo) throw notFound('Work order not found');
  return wo;
}

async function create(payload, actorId, requestId, ip) {
  return db.transaction(async (trx) => {
    const wo_number = await numGen.next('WO', trx);
    const [wo] = await trx('work_orders')
      .insert({ ...payload, wo_number, created_by: actorId })
      .returning('*');

    await audit.log(trx, {
      table_name: 'work_orders', record_id: wo.id, action: 'INSERT',
      changed_by: actorId, new_values: wo, request_id: requestId, ip_address: ip,
    });

    return wo;
  });
}

async function update(id, payload, actorId, requestId, ip) {
  const existing = await getById(id);
  const updates = stripUndefined({ ...payload, updated_at: db.fn.now() });

  return db.transaction(async (trx) => {
    const [updated] = await trx('work_orders').where({ id }).update(updates).returning('*');

    await audit.log(trx, {
      table_name: 'work_orders', record_id: id, action: 'UPDATE',
      changed_by: actorId, old_values: existing, new_values: updated,
      request_id: requestId, ip_address: ip,
    });

    return updated;
  });
}

async function remove(id, actorId, requestId, ip) {
  const existing = await getById(id);
  const now = db.fn.now();

  return db.transaction(async (trx) => {
    await trx('bills').where({ work_order_id: id }).whereNull('deleted_at').update({ deleted_at: now, updated_at: now });
    await trx('invoices').where({ work_order_id: id }).whereNull('deleted_at').update({ deleted_at: now, updated_at: now });
    await trx('notes').where({ entity_type: 'work_order', entity_id: id }).whereNull('deleted_at').update({ deleted_at: now, updated_at: now });

    await softDelete(trx, 'work_orders', id);
    await audit.log(trx, {
      table_name: 'work_orders', record_id: id, action: 'SOFT_DELETE',
      changed_by: actorId,
      old_values: { id, wo_number: existing.wo_number, status: existing.status },
      request_id: requestId, ip_address: ip,
    });
  });
}

async function getSummary(id) {
  await getById(id);

  const [financials] = await db.raw(`
    SELECT
      wo.id,
      wo.wo_value,
      COALESCE(SUM(b.total_amount) FILTER (WHERE b.deleted_at IS NULL), 0)         AS total_billed,
      COALESCE(SUM(i.gross_amount) FILTER (WHERE i.deleted_at IS NULL), 0)         AS total_invoiced,
      COALESCE(SUM(i.amount_received) FILTER (WHERE i.deleted_at IS NULL), 0)      AS total_received,
      COALESCE(SUM(b.total_amount) FILTER (WHERE b.status = 'paid' AND b.deleted_at IS NULL), 0) AS total_paid,
      wo.wo_value - COALESCE(SUM(b.total_amount) FILTER (WHERE b.deleted_at IS NULL), 0) AS estimated_margin
    FROM work_orders wo
    LEFT JOIN bills b ON b.work_order_id = wo.id
    LEFT JOIN invoices i ON i.work_order_id = wo.id
    WHERE wo.id = ?
    GROUP BY wo.id, wo.wo_value
  `, [id]);

  return financials;
}

async function attachFile(id, file, actorId, requestId, ip) {
  const existing = await getById(id);
  if (!env.r2.bucket) throw badRequest('R2 storage not configured');

  if (existing.wo_drive_file_id) await storage.deleteFile(existing.wo_drive_file_id);

  const key = storage.buildKey('work-orders', `${existing.wo_number}_${file.originalname}`);
  await storage.uploadFile({ key, mimeType: file.mimetype, buffer: file.buffer });

  return db.transaction(async (trx) => {
    const [updated] = await trx('work_orders')
      .where({ id })
      .update({ wo_drive_file_id: key, updated_at: trx.fn.now() })
      .returning('*');

    await audit.log(trx, {
      table_name: 'work_orders', record_id: id, action: 'UPDATE',
      changed_by: actorId,
      old_values: { wo_drive_file_id: existing.wo_drive_file_id },
      new_values: { wo_drive_file_id: key },
      request_id: requestId, ip_address: ip,
    });

    return updated;
  });
}

async function detachFile(id, actorId, requestId, ip) {
  const existing = await getById(id);
  if (!existing.wo_drive_file_id) throw badRequest('No file attached');

  await storage.deleteFile(existing.wo_drive_file_id);

  return db.transaction(async (trx) => {
    const [updated] = await trx('work_orders')
      .where({ id })
      .update({ wo_drive_file_id: null, updated_at: trx.fn.now() })
      .returning('*');

    await audit.log(trx, {
      table_name: 'work_orders', record_id: id, action: 'UPDATE',
      changed_by: actorId,
      old_values: { wo_drive_file_id: existing.wo_drive_file_id },
      new_values: { wo_drive_file_id: null },
      request_id: requestId, ip_address: ip,
    });

    return updated;
  });
}

module.exports = { list, getById, create, update, remove, getSummary, attachFile, detachFile };
