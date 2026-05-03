'use strict';

const db = require('../../config/db');
const audit = require('../../services/auditLog');
const numGen = require('../../services/numberGen');
const storage = require('../../services/r2');
const env = require('../../config/env');
const { withActive, softDelete, stripUndefined } = require('../../utils/dbHelpers');
const { parsePagination, paginationMeta } = require('../../utils/paginate');
const { notFound, conflict, badRequest } = require('../../utils/errors');
const { invalidateFinanceCache } = require('../insights/insights.service');

async function list(query) {
  const { page, limit, offset } = parsePagination(query);

  let qb = withActive(db('bills as b'), 'b')
    .leftJoin('vendors as v', 'v.id', 'b.vendor_id')
    .leftJoin('tenders as t', 't.id', 'b.tender_id')
    .leftJoin('work_orders as wo', 'wo.id', 'b.work_order_id')
    .select(
      'b.id', 'b.bill_number', 'b.vendor_name', 'b.vendor_invoice_number',
      'b.bill_date', 'b.due_date', 'b.category', 'b.amount', 'b.total_amount',
      'b.status', 'b.drive_file_id', 'b.created_at',
      't.tender_ref', 'wo.wo_number'
    );

  if (query.status) qb = qb.where('b.status', query.status);
  if (query.category) qb = qb.where('b.category', query.category);
  if (query.tender_id) qb = qb.where('b.tender_id', query.tender_id);
  if (query.work_order_id) qb = qb.where('b.work_order_id', query.work_order_id);
  if (query.vendor_id) qb = qb.where('b.vendor_id', query.vendor_id);
  if (query.from) qb = qb.where('b.bill_date', '>=', query.from);
  if (query.to) qb = qb.where('b.bill_date', '<=', query.to);
  if (query.search) {
    qb = qb.where((builder) =>
      builder.whereILike('b.vendor_name', `%${query.search}%`)
             .orWhereILike('b.bill_number', `%${query.search}%`)
             .orWhereILike('b.vendor_invoice_number', `%${query.search}%`)
    );
  }

  const [{ count }] = await qb.clone().clearSelect().count('b.id as count');
  const data = await qb.orderBy('b.bill_date', 'desc').limit(limit).offset(offset);

  return paginationMeta(parseInt(count), page, limit, data);
}

async function getById(id) {
  const bill = await withActive(db('bills as b'), 'b')
    .leftJoin('vendors as v', 'v.id', 'b.vendor_id')
    .leftJoin('tenders as t', 't.id', 'b.tender_id')
    .leftJoin('work_orders as wo', 'wo.id', 'b.work_order_id')
    .leftJoin('users as approver', 'approver.id', 'b.approved_by')
    .leftJoin('users as creator', 'creator.id', 'b.created_by')
    .where('b.id', id)
    .select('b.*',
      't.tender_ref', 't.title as tender_title',
      'wo.wo_number', 'wo.title as wo_title',
      db.raw('approver.full_name AS approved_by_name'),
      db.raw('creator.full_name AS created_by_name')
    )
    .first();

  if (!bill) throw notFound('Bill not found');
  return bill;
}

async function create(payload, actorId, requestId, ip) {
  if (payload.vendor_id && !payload.vendor_name) {
    const vendor = await db('vendors').where({ id: payload.vendor_id }).whereNull('deleted_at').first();
    if (vendor) payload.vendor_name = vendor.name;
  }

  return db.transaction(async (trx) => {
    const bill_number = await numGen.next('BILL', trx);
    const [bill] = await trx('bills')
      .insert({ ...payload, bill_number, created_by: actorId })
      .returning('*');

    await audit.log(trx, {
      table_name: 'bills', record_id: bill.id, action: 'INSERT',
      changed_by: actorId, new_values: bill, request_id: requestId, ip_address: ip,
    });

    await invalidateFinanceCache();
    return bill;
  });
}

async function update(id, payload, actorId, requestId, ip) {
  const existing = await getById(id);

  if (existing.status === 'paid') throw badRequest('Cannot edit a paid bill');

  const updates = stripUndefined({ ...payload, updated_at: db.fn.now() });

  return db.transaction(async (trx) => {
    const [updated] = await trx('bills').where({ id }).update(updates).returning('*');

    await audit.log(trx, {
      table_name: 'bills', record_id: id, action: 'UPDATE',
      changed_by: actorId, old_values: existing, new_values: updated,
      request_id: requestId, ip_address: ip,
    });

    await invalidateFinanceCache();
    return updated;
  });
}

async function approve(id, actorId, requestId, ip) {
  const existing = await getById(id);
  if (existing.status !== 'pending') throw badRequest(`Bill is already ${existing.status}`);

  return db.transaction(async (trx) => {
    const [updated] = await trx('bills')
      .where({ id })
      .update({ status: 'approved', approved_by: actorId, approved_at: db.fn.now(), updated_at: db.fn.now() })
      .returning('*');

    await audit.log(trx, {
      table_name: 'bills', record_id: id, action: 'STATUS_CHANGE',
      changed_by: actorId,
      old_values: { status: existing.status },
      new_values: { status: 'approved', approved_by: actorId },
      request_id: requestId, ip_address: ip,
    });

    return updated;
  });
}

async function markPaid(id, payload, actorId, requestId, ip) {
  const existing = await getById(id);
  if (!['approved', 'pending'].includes(existing.status)) {
    throw badRequest(`Bill cannot be marked paid from status "${existing.status}"`);
  }

  return db.transaction(async (trx) => {
    const updates = {
      status: 'paid',
      payment_date: payload.payment_date,
      payment_mode: payload.payment_mode,
      payment_reference: payload.payment_reference || null,
      payment_bank_name: payload.bank_name || null,
      updated_at: db.fn.now(),
    };

    const [updated] = await trx('bills').where({ id }).update(updates).returning('*');

    await audit.log(trx, {
      table_name: 'bills', record_id: id, action: 'STATUS_CHANGE',
      changed_by: actorId,
      old_values: { status: existing.status },
      new_values: { status: 'paid', ...updates },
      request_id: requestId, ip_address: ip,
    });

    await invalidateFinanceCache();
    return updated;
  });
}

async function remove(id, actorId, requestId, ip) {
  const existing = await getById(id);

  return db.transaction(async (trx) => {
    await trx('notes')
      .where({ entity_type: 'bill', entity_id: id })
      .whereNull('deleted_at')
      .update({ deleted_at: trx.fn.now(), updated_at: trx.fn.now() });

    await softDelete(trx, 'bills', id);
    await audit.log(trx, {
      table_name: 'bills', record_id: id, action: 'SOFT_DELETE',
      changed_by: actorId,
      old_values: { id, bill_number: existing.bill_number, status: existing.status },
      request_id: requestId, ip_address: ip,
    });

    await invalidateFinanceCache();
  });
}

async function attachFile(id, file, actorId, requestId, ip) {
  const existing = await getById(id);
  if (!env.r2.bucket) throw badRequest('R2 storage not configured');

  if (existing.drive_file_id) await storage.deleteFile(existing.drive_file_id);

  const key = storage.buildKey('bills', `${existing.bill_number}_${file.originalname}`);
  await storage.uploadFile({ key, mimeType: file.mimetype, buffer: file.buffer });

  return db.transaction(async (trx) => {
    const [updated] = await trx('bills')
      .where({ id })
      .update({ drive_file_id: key, updated_at: trx.fn.now() })
      .returning('*');

    await audit.log(trx, {
      table_name: 'bills', record_id: id, action: 'UPDATE',
      changed_by: actorId,
      old_values: { drive_file_id: existing.drive_file_id },
      new_values: { drive_file_id: key },
      request_id: requestId, ip_address: ip,
    });

    return updated;
  });
}

async function detachFile(id, actorId, requestId, ip) {
  const existing = await getById(id);
  if (!existing.drive_file_id) throw badRequest('No file attached');

  await storage.deleteFile(existing.drive_file_id);

  return db.transaction(async (trx) => {
    const [updated] = await trx('bills')
      .where({ id })
      .update({ drive_file_id: null, updated_at: trx.fn.now() })
      .returning('*');

    await audit.log(trx, {
      table_name: 'bills', record_id: id, action: 'UPDATE',
      changed_by: actorId,
      old_values: { drive_file_id: existing.drive_file_id },
      new_values: { drive_file_id: null },
      request_id: requestId, ip_address: ip,
    });

    return updated;
  });
}

module.exports = { list, getById, create, update, approve, markPaid, remove, attachFile, detachFile };
