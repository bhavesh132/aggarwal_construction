'use strict';

const db = require('../../config/db');
const audit = require('../../services/auditLog');
const { withActive, softDelete, stripUndefined } = require('../../utils/dbHelpers');
const { parsePagination, paginationMeta } = require('../../utils/paginate');
const { notFound, badRequest } = require('../../utils/errors');

const INBOUND_TYPES  = ['receipt', 'transfer_in', 'return', 'adjustment'];
const OUTBOUND_TYPES = ['issue', 'transfer_out', 'write_off'];

async function listItems(query) {
  const { page, limit, offset } = parsePagination(query);

  let qb = withActive(db('stock_items as si'), 'si')
    .leftJoin('vendors as v', 'v.id', 'si.preferred_vendor_id')
    .select(
      'si.id', 'si.item_code', 'si.name', 'si.category', 'si.sub_category', 'si.brand',
      'si.unit', 'si.unit_cost', 'si.hsn_code',
      'si.cgst_rate', 'si.sgst_rate', 'si.igst_rate',
      'si.current_stock', 'si.reorder_level', 'si.max_stock_level',
      'si.storage_location', 'si.preferred_vendor_id', 'si.is_active',
      'si.created_at', 'si.updated_at',
      db.raw('v.name AS preferred_vendor_name')
    );

  if (query.category) qb = qb.where('si.category', query.category);
  if (query.is_active !== undefined) qb = qb.where('si.is_active', query.is_active);
  if (query.low_stock) qb = qb.whereRaw('si.current_stock < si.reorder_level AND si.reorder_level > 0');
  if (query.search) {
    qb = qb.where((b) =>
      b.whereILike('si.name', `%${query.search}%`)
       .orWhereILike('si.item_code', `%${query.search}%`)
    );
  }

  const [{ count }] = await qb.clone().clearSelect().count('si.id as count');
  const data = await qb.orderBy('si.name', 'asc').limit(limit).offset(offset);

  return paginationMeta(parseInt(count), page, limit, data);
}

async function getItemById(id) {
  const item = await withActive(db('stock_items as si'), 'si')
    .leftJoin('vendors as v', 'v.id', 'si.preferred_vendor_id')
    .where('si.id', id)
    .select('si.*', db.raw('v.name AS preferred_vendor_name'))
    .first();

  if (!item) throw notFound('Stock item not found');
  return item;
}

async function createItem(payload, actorId, requestId, ip) {
  return db.transaction(async (trx) => {
    const [item] = await trx('stock_items').insert(payload).returning('*');

    await audit.log(trx, {
      table_name: 'stock_items', record_id: item.id, action: 'INSERT',
      changed_by: actorId, new_values: item, request_id: requestId, ip_address: ip,
    });

    return item;
  });
}

async function updateItem(id, payload, actorId, requestId, ip) {
  const existing = await getItemById(id);
  const updates = stripUndefined({ ...payload, updated_at: db.fn.now() });

  return db.transaction(async (trx) => {
    const [updated] = await trx('stock_items').where({ id }).update(updates).returning('*');

    await audit.log(trx, {
      table_name: 'stock_items', record_id: id, action: 'UPDATE',
      changed_by: actorId, old_values: existing, new_values: updated,
      request_id: requestId, ip_address: ip,
    });

    return updated;
  });
}

async function removeItem(id, actorId, requestId, ip) {
  const existing = await getItemById(id);

  if (Number(existing.current_stock) > 0) {
    throw badRequest('Cannot delete a stock item with existing stock. Adjust stock to zero first.');
  }

  return db.transaction(async (trx) => {
    await softDelete(trx, 'stock_items', id);

    await audit.log(trx, {
      table_name: 'stock_items', record_id: id, action: 'SOFT_DELETE',
      changed_by: actorId,
      old_values: { id, item_code: existing.item_code, name: existing.name },
      request_id: requestId, ip_address: ip,
    });
  });
}

async function listTransactions(query) {
  const { page, limit, offset } = parsePagination(query);

  let qb = db('stock_transactions as st')
    .leftJoin('stock_items as si', 'si.id', 'st.stock_item_id')
    .leftJoin('users as u', 'u.id', 'st.created_by')
    .select(
      'st.*',
      db.raw('si.name AS item_name'),
      db.raw('si.item_code AS item_code'),
      db.raw('u.full_name AS created_by_name')
    );

  if (query.stock_item_id)    qb = qb.where('st.stock_item_id', query.stock_item_id);
  if (query.transaction_type) qb = qb.where('st.transaction_type', query.transaction_type);
  if (query.tender_id)        qb = qb.where('st.tender_id', query.tender_id);
  if (query.work_order_id)    qb = qb.where('st.work_order_id', query.work_order_id);
  if (query.from)             qb = qb.where('st.transaction_date', '>=', query.from);
  if (query.to)               qb = qb.where('st.transaction_date', '<=', query.to);

  const [{ count }] = await qb.clone().clearSelect().count('st.id as count');
  const data = await qb.orderBy('st.transaction_date', 'desc').limit(limit).offset(offset);

  return paginationMeta(parseInt(count), page, limit, data);
}

async function createTransaction(payload, actorId, requestId, ip) {
  return db.transaction(async (trx) => {
    const item = await withActive(trx('stock_items as si'), 'si')
      .where('si.id', payload.stock_item_id)
      .first();

    if (!item) throw notFound('Stock item not found');

    const { transaction_type, quantity } = payload;

    let stockDelta;
    if (INBOUND_TYPES.includes(transaction_type)) {
      stockDelta = db.raw('current_stock + ?', [quantity]);
    } else if (OUTBOUND_TYPES.includes(transaction_type)) {
      if (Number(item.current_stock) < quantity) {
        throw badRequest(
          `Insufficient stock. Available: ${item.current_stock}, requested: ${quantity}`
        );
      }
      stockDelta = db.raw('current_stock - ?', [quantity]);
    } else {
      throw badRequest(`Unknown transaction type: ${transaction_type}`);
    }

    const [transaction] = await trx('stock_transactions')
      .insert({ ...payload, created_by: actorId })
      .returning('*');

    await trx('stock_items')
      .where({ id: payload.stock_item_id })
      .update({ current_stock: stockDelta, updated_at: trx.fn.now() });

    await audit.log(trx, {
      table_name: 'stock_transactions', record_id: transaction.id, action: 'INSERT',
      changed_by: actorId, new_values: transaction, request_id: requestId, ip_address: ip,
    });

    return transaction;
  });
}

module.exports = {
  listItems, getItemById, createItem, updateItem, removeItem,
  listTransactions, createTransaction,
};
