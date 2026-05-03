'use strict';

const db = require('../../config/db');
const audit = require('../../services/auditLog');
const storage = require('../../services/r2');
const env = require('../../config/env');
const { withActive, softDelete, stripUndefined } = require('../../utils/dbHelpers');
const { parsePagination, paginationMeta } = require('../../utils/paginate');
const { notFound, badRequest } = require('../../utils/errors');

async function list(query) {
  const { page, limit, offset } = parsePagination(query);

  let qb = withActive(db('hardware_tools as h'), 'h')
    .select(
      'h.id', 'h.asset_code', 'h.name', 'h.category', 'h.make', 'h.model',
      'h.condition', 'h.status', 'h.current_location',
      'h.insurance_expiry_date', 'h.next_service_due', 'h.created_at'
    );

  if (query.category) qb = qb.where('h.category', query.category);
  if (query.status) qb = qb.where('h.status', query.status);
  if (query.condition) qb = qb.where('h.condition', query.condition);
  if (query.search) {
    qb = qb.where((b) =>
      b.whereILike('h.name', `%${query.search}%`)
       .orWhereILike('h.asset_code', `%${query.search}%`)
    );
  }

  const [{ count }] = await qb.clone().clearSelect().count('h.id as count');
  const data = await qb.orderBy('h.created_at', 'desc').limit(limit).offset(offset);

  return paginationMeta(parseInt(count), page, limit, data);
}

async function getById(id) {
  const tool = await withActive(db('hardware_tools as h'), 'h')
    .where('h.id', id)
    .select('h.*')
    .first();

  if (!tool) throw notFound('Hardware tool not found');
  return tool;
}

async function create(payload, actorId, requestId, ip) {
  return db.transaction(async (trx) => {
    const [tool] = await trx('hardware_tools')
      .insert(payload)
      .returning('*');

    await audit.log(trx, {
      table_name: 'hardware_tools', record_id: tool.id, action: 'INSERT',
      changed_by: actorId, new_values: tool, request_id: requestId, ip_address: ip,
    });

    return tool;
  });
}

async function update(id, payload, actorId, requestId, ip) {
  const existing = await getById(id);
  if (existing.status === 'scrapped') throw badRequest('Cannot edit a scrapped tool');

  const updates = stripUndefined({ ...payload, updated_at: db.fn.now() });

  return db.transaction(async (trx) => {
    const [updated] = await trx('hardware_tools').where({ id }).update(updates).returning('*');

    await audit.log(trx, {
      table_name: 'hardware_tools', record_id: id, action: 'UPDATE',
      changed_by: actorId, old_values: existing, new_values: updated,
      request_id: requestId, ip_address: ip,
    });

    return updated;
  });
}

async function remove(id, actorId, requestId, ip) {
  const existing = await getById(id);
  if (existing.status === 'assigned') throw badRequest('Cannot delete an assigned tool — return it first');

  return db.transaction(async (trx) => {
    await softDelete(trx, 'hardware_tools', id);
    await audit.log(trx, {
      table_name: 'hardware_tools', record_id: id, action: 'SOFT_DELETE',
      changed_by: actorId,
      old_values: { id, asset_code: existing.asset_code, status: existing.status },
      request_id: requestId, ip_address: ip,
    });
  });
}

async function assign(id, payload, actorId, requestId, ip) {
  const existing = await getById(id);
  if (!['available', 'in_maintenance'].includes(existing.status)) {
    throw badRequest(`Tool cannot be assigned from status "${existing.status}"`);
  }

  return db.transaction(async (trx) => {
    await trx('hardware_assignments').insert({
      hardware_id: id,
      entity_type: payload.entity_type,
      entity_id: payload.entity_id,
      assigned_by: actorId,
      remarks: payload.remarks || null,
    });

    const updates = {
      status: 'assigned',
      assigned_to_entity_type: payload.entity_type,
      assigned_to_entity_id: payload.entity_id,
      assigned_since: db.fn.now(),
      updated_at: db.fn.now(),
    };

    const [updated] = await trx('hardware_tools').where({ id }).update(updates).returning('*');

    await audit.log(trx, {
      table_name: 'hardware_tools', record_id: id, action: 'STATUS_CHANGE',
      changed_by: actorId,
      old_values: { status: existing.status },
      new_values: { status: 'assigned', entity_type: payload.entity_type, entity_id: payload.entity_id },
      request_id: requestId, ip_address: ip,
    });

    return updated;
  });
}

async function returnTool(id, payload, actorId, requestId, ip) {
  const existing = await getById(id);
  if (existing.status !== 'assigned') {
    throw badRequest(`Tool is not currently assigned (status: "${existing.status}")`);
  }

  return db.transaction(async (trx) => {
    await trx('hardware_assignments')
      .where({ hardware_id: id })
      .whereNull('returned_at')
      .update({
        returned_at: db.fn.now(),
        return_condition: payload.return_condition,
        remarks: payload.remarks || null,
      });

    const updates = {
      status: 'available',
      assigned_to_entity_type: null,
      assigned_to_entity_id: null,
      assigned_since: null,
      updated_at: db.fn.now(),
    };

    const [updated] = await trx('hardware_tools').where({ id }).update(updates).returning('*');

    await audit.log(trx, {
      table_name: 'hardware_tools', record_id: id, action: 'STATUS_CHANGE',
      changed_by: actorId,
      old_values: { status: 'assigned' },
      new_values: { status: 'available', return_condition: payload.return_condition },
      request_id: requestId, ip_address: ip,
    });

    return updated;
  });
}

async function getHistory(id, query) {
  await getById(id); // ensures tool exists

  const { page, limit, offset } = parsePagination(query);

  const qb = db('hardware_assignments as ha')
    .where('ha.hardware_id', id)
    .leftJoin('users as u', 'u.id', 'ha.assigned_by')
    .select(
      'ha.*',
      db.raw('u.full_name AS assigned_by_name')
    )
    .orderBy('ha.assigned_at', 'desc');

  const [{ count }] = await qb.clone().clearSelect().count('ha.id as count');
  const data = await qb.limit(limit).offset(offset);

  return paginationMeta(parseInt(count), page, limit, data);
}

async function attachFile(id, file, actorId, requestId, ip) {
  const existing = await getById(id);
  if (!env.r2.bucket) throw badRequest('R2 storage not configured');

  if (existing.photo_drive_file_id) await storage.deleteFile(existing.photo_drive_file_id);

  const key = storage.buildKey('hardware', `${id}_${file.originalname}`);
  await storage.uploadFile({ key, mimeType: file.mimetype, buffer: file.buffer });

  return db.transaction(async (trx) => {
    const [updated] = await trx('hardware_tools')
      .where({ id })
      .update({ photo_drive_file_id: key, updated_at: trx.fn.now() })
      .returning('*');

    await audit.log(trx, {
      table_name: 'hardware_tools', record_id: id, action: 'UPDATE',
      changed_by: actorId,
      old_values: { photo_drive_file_id: existing.photo_drive_file_id },
      new_values: { photo_drive_file_id: key },
      request_id: requestId, ip_address: ip,
    });

    return updated;
  });
}

async function detachFile(id, actorId, requestId, ip) {
  const existing = await getById(id);
  if (!existing.photo_drive_file_id) throw badRequest('No file attached');

  await storage.deleteFile(existing.photo_drive_file_id);

  return db.transaction(async (trx) => {
    const [updated] = await trx('hardware_tools')
      .where({ id })
      .update({ photo_drive_file_id: null, updated_at: trx.fn.now() })
      .returning('*');

    await audit.log(trx, {
      table_name: 'hardware_tools', record_id: id, action: 'UPDATE',
      changed_by: actorId,
      old_values: { photo_drive_file_id: existing.photo_drive_file_id },
      new_values: { photo_drive_file_id: null },
      request_id: requestId, ip_address: ip,
    });

    return updated;
  });
}

module.exports = { list, getById, create, update, remove, assign, returnTool, getHistory, attachFile, detachFile };
