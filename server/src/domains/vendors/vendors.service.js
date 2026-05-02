'use strict';

const db = require('../../config/db');
const audit = require('../../services/auditLog');
const numGen = require('../../services/numberGen');
const { withActive, softDelete, stripUndefined } = require('../../utils/dbHelpers');
const { parsePagination, paginationMeta } = require('../../utils/paginate');
const { notFound, conflict } = require('../../utils/errors');

async function list(query) {
  const { page, limit, offset } = parsePagination(query);

  let qb = withActive(db('vendors')).select('*');

  if (query.vendor_type) qb = qb.where({ vendor_type: query.vendor_type });
  if (query.state) qb = qb.where({ state: query.state });
  if (query.msme_registered !== undefined) qb = qb.where({ msme_registered: query.msme_registered });
  if (query.search) {
    qb = qb.where((b) =>
      b.whereILike('name', `%${query.search}%`)
       .orWhereILike('gstin', `%${query.search}%`)
       .orWhereILike('vendor_code', `%${query.search}%`)
       .orWhereILike('contact_person', `%${query.search}%`)
    );
  }

  const [{ count }] = await qb.clone().clearSelect().count('id as count');
  const data = await qb.orderBy('name', 'asc').limit(limit).offset(offset);

  return paginationMeta(parseInt(count), page, limit, data);
}

async function getById(id) {
  const vendor = await withActive(db('vendors')).where({ id }).first();
  if (!vendor) throw notFound('Vendor not found');
  return vendor;
}

async function create(payload, actorId, requestId, ip) {
  if (payload.gstin) {
    const existing = await db('vendors').whereILike('gstin', payload.gstin).whereNull('deleted_at').first();
    if (existing) throw conflict(`Vendor with GSTIN "${payload.gstin}" already exists`);
  }

  return db.transaction(async (trx) => {
    const vendor_code = await numGen.next('VND', trx);
    const [vendor] = await trx('vendors')
      .insert({ ...payload, vendor_code, created_by: actorId })
      .returning('*');

    await audit.log(trx, {
      table_name: 'vendors', record_id: vendor.id, action: 'INSERT',
      changed_by: actorId, new_values: vendor, request_id: requestId, ip_address: ip,
    });

    return vendor;
  });
}

async function update(id, payload, actorId, requestId, ip) {
  const existing = await getById(id);
  const updates = stripUndefined({ ...payload, updated_at: db.fn.now() });

  return db.transaction(async (trx) => {
    const [updated] = await trx('vendors').where({ id }).update(updates).returning('*');

    await audit.log(trx, {
      table_name: 'vendors', record_id: id, action: 'UPDATE',
      changed_by: actorId, old_values: existing, new_values: updated,
      request_id: requestId, ip_address: ip,
    });

    return updated;
  });
}

async function remove(id, actorId, requestId, ip) {
  const existing = await getById(id);

  return db.transaction(async (trx) => {
    await trx('notes')
      .where({ entity_type: 'vendor', entity_id: id })
      .whereNull('deleted_at')
      .update({ deleted_at: trx.fn.now(), updated_at: trx.fn.now() });

    await softDelete(trx, 'vendors', id);
    await audit.log(trx, {
      table_name: 'vendors', record_id: id, action: 'SOFT_DELETE',
      changed_by: actorId,
      old_values: { id, name: existing.name, vendor_code: existing.vendor_code },
      request_id: requestId, ip_address: ip,
    });
  });
}

module.exports = { list, getById, create, update, remove };
