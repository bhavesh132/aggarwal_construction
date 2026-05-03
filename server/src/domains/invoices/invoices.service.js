'use strict';

const db = require('../../config/db');
const audit = require('../../services/auditLog');
const numGen = require('../../services/numberGen');
const storage = require('../../services/r2');
const env = require('../../config/env');
const { withActive, softDelete, stripUndefined } = require('../../utils/dbHelpers');
const { parsePagination, paginationMeta } = require('../../utils/paginate');
const { notFound, badRequest } = require('../../utils/errors');
const { invalidateFinanceCache } = require('../insights/insights.service');

async function list(query) {
  const { page, limit, offset } = parsePagination(query);

  let qb = withActive(db('invoices as i'), 'i')
    .leftJoin('tenders as t', 't.id', 'i.tender_id')
    .leftJoin('work_orders as wo', 'wo.id', 'i.work_order_id')
    .select(
      'i.id', 'i.invoice_number', 'i.running_bill_number', 'i.client_name',
      'i.invoice_date', 'i.due_date', 'i.amount', 'i.gross_amount', 'i.net_payable',
      'i.amount_received', 'i.status', 'i.drive_file_id', 'i.created_at',
      't.tender_ref', 'wo.wo_number'
    );

  if (query.status) qb = qb.where('i.status', query.status);
  if (query.tender_id) qb = qb.where('i.tender_id', query.tender_id);
  if (query.work_order_id) qb = qb.where('i.work_order_id', query.work_order_id);
  if (query.from) qb = qb.where('i.invoice_date', '>=', query.from);
  if (query.to) qb = qb.where('i.invoice_date', '<=', query.to);
  if (query.overdue) qb = qb.where('i.due_date', '<', db.fn.now()).whereNotIn('i.status', ['paid', 'cancelled']);
  if (query.search) {
    qb = qb.where((b) =>
      b.whereILike('i.invoice_number', `%${query.search}%`)
       .orWhereILike('i.client_name', `%${query.search}%`)
    );
  }

  const [{ count }] = await qb.clone().clearSelect().count('i.id as count');
  const data = await qb.orderBy('i.invoice_date', 'desc').limit(limit).offset(offset);

  return paginationMeta(parseInt(count), page, limit, data);
}

async function getById(id) {
  const invoice = await withActive(db('invoices as i'), 'i')
    .leftJoin('tenders as t', 't.id', 'i.tender_id')
    .leftJoin('work_orders as wo', 'wo.id', 'i.work_order_id')
    .leftJoin('users as creator', 'creator.id', 'i.created_by')
    .where('i.id', id)
    .select('i.*',
      't.tender_ref', 't.title as tender_title',
      'wo.wo_number', 'wo.title as wo_title',
      db.raw('creator.full_name AS created_by_name')
    )
    .first();

  if (!invoice) throw notFound('Invoice not found');
  return invoice;
}

async function create(payload, actorId, requestId, ip) {
  return db.transaction(async (trx) => {
    const invoice_number = await numGen.next('INV', trx);
    const [invoice] = await trx('invoices')
      .insert({ ...payload, invoice_number, created_by: actorId })
      .returning('*');

    await audit.log(trx, {
      table_name: 'invoices', record_id: invoice.id, action: 'INSERT',
      changed_by: actorId, new_values: invoice, request_id: requestId, ip_address: ip,
    });

    await invalidateFinanceCache();
    return invoice;
  });
}

async function update(id, payload, actorId, requestId, ip) {
  const existing = await getById(id);
  if (existing.status === 'paid') throw badRequest('Cannot edit a paid invoice');

  const updates = stripUndefined({ ...payload, updated_at: db.fn.now() });

  return db.transaction(async (trx) => {
    const [updated] = await trx('invoices').where({ id }).update(updates).returning('*');

    await audit.log(trx, {
      table_name: 'invoices', record_id: id, action: 'UPDATE',
      changed_by: actorId, old_values: existing, new_values: updated,
      request_id: requestId, ip_address: ip,
    });

    await invalidateFinanceCache();
    return updated;
  });
}

async function recordPayment(id, payload, actorId, requestId, ip) {
  const existing = await getById(id);
  if (['paid', 'cancelled'].includes(existing.status)) {
    throw badRequest(`Invoice is already ${existing.status}`);
  }

  const totalReceived = Number(existing.amount_received || 0) + Number(payload.amount_received);
  const newStatus = totalReceived >= Number(existing.net_payable) ? 'paid' : 'partially_paid';

  return db.transaction(async (trx) => {
    const updates = {
      amount_received: totalReceived,
      payment_date: payload.payment_date,
      payment_mode: payload.payment_mode,
      payment_reference: payload.payment_reference || null,
      status: newStatus,
      updated_at: db.fn.now(),
    };

    const [updated] = await trx('invoices').where({ id }).update(updates).returning('*');

    await audit.log(trx, {
      table_name: 'invoices', record_id: id, action: 'STATUS_CHANGE',
      changed_by: actorId,
      old_values: { status: existing.status, amount_received: existing.amount_received },
      new_values: { status: newStatus, amount_received: totalReceived },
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
      .where({ entity_type: 'invoice', entity_id: id })
      .whereNull('deleted_at')
      .update({ deleted_at: trx.fn.now(), updated_at: trx.fn.now() });

    await softDelete(trx, 'invoices', id);
    await audit.log(trx, {
      table_name: 'invoices', record_id: id, action: 'SOFT_DELETE',
      changed_by: actorId,
      old_values: { id, invoice_number: existing.invoice_number, status: existing.status },
      request_id: requestId, ip_address: ip,
    });

    await invalidateFinanceCache();
  });
}

async function attachFile(id, file, actorId, requestId, ip) {
  const existing = await getById(id);
  if (!env.r2.bucket) throw badRequest('R2 storage not configured');

  if (existing.drive_file_id) await storage.deleteFile(existing.drive_file_id);

  const key = storage.buildKey('invoices', `${existing.invoice_number}_${file.originalname}`);
  await storage.uploadFile({ key, mimeType: file.mimetype, buffer: file.buffer });

  return db.transaction(async (trx) => {
    const [updated] = await trx('invoices')
      .where({ id })
      .update({ drive_file_id: key, updated_at: trx.fn.now() })
      .returning('*');

    await audit.log(trx, {
      table_name: 'invoices', record_id: id, action: 'UPDATE',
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
    const [updated] = await trx('invoices')
      .where({ id })
      .update({ drive_file_id: null, updated_at: trx.fn.now() })
      .returning('*');

    await audit.log(trx, {
      table_name: 'invoices', record_id: id, action: 'UPDATE',
      changed_by: actorId,
      old_values: { drive_file_id: existing.drive_file_id },
      new_values: { drive_file_id: null },
      request_id: requestId, ip_address: ip,
    });

    return updated;
  });
}

module.exports = { list, getById, create, update, recordPayment, remove, attachFile, detachFile };
