'use strict';

const db = require('../../config/db');
const audit = require('../../services/auditLog');
const storage = require('../../services/r2');
const env = require('../../config/env');
const { notFound, badRequest } = require('../../utils/errors');

async function list(tenderId) {
  return db('tender_documents')
    .where({ tender_id: tenderId })
    .orderBy('created_at', 'desc');
}

async function getById(id) {
  const doc = await db('tender_documents').where({ id }).first();
  if (!doc) throw notFound('Document not found');
  return doc;
}

async function create(tenderId, payload, actorId, requestId, ip) {
  const [doc] = await db('tender_documents')
    .insert({ ...payload, tender_id: tenderId, uploaded_by: actorId })
    .returning('*');

  await audit.log(db, {
    table_name: 'tender_documents', record_id: doc.id, action: 'INSERT',
    changed_by: actorId, new_values: doc, request_id: requestId, ip_address: ip,
  });

  return doc;
}

async function update(id, payload, actorId, requestId, ip) {
  const existing = await getById(id);

  const [updated] = await db('tender_documents')
    .where({ id })
    .update({ ...payload, updated_at: db.fn.now() })
    .returning('*');

  await audit.log(db, {
    table_name: 'tender_documents', record_id: id, action: 'UPDATE',
    changed_by: actorId, old_values: existing, new_values: updated,
    request_id: requestId, ip_address: ip,
  });

  return updated;
}

async function remove(id, actorId, requestId, ip) {
  const existing = await getById(id);

  if (existing.drive_file_id) await storage.deleteFile(existing.drive_file_id);

  await db('tender_documents').where({ id }).delete();

  await audit.log(db, {
    table_name: 'tender_documents', record_id: id, action: 'SOFT_DELETE',
    changed_by: actorId,
    old_values: { id, document_name: existing.document_name },
    request_id: requestId, ip_address: ip,
  });
}

async function uploadDocument(tenderId, file, body, actorId, requestId, ip) {
  if (!body.document_type) throw badRequest('document_type is required');
  if (!body.document_name) throw badRequest('document_name is required');
  if (!env.r2.bucket) throw badRequest('R2 storage not configured');

  const key = storage.buildKey(`tenders/${tenderId}`, file.originalname);
  const { url, size } = await storage.uploadFile({ key, mimeType: file.mimetype, buffer: file.buffer });

  const [doc] = await db('tender_documents')
    .insert({
      tender_id: tenderId,
      document_type: body.document_type,
      document_name: body.document_name,
      drive_file_id: key,
      drive_view_link: null,
      file_size_bytes: size,
      notes: body.notes || null,
      uploaded_by: actorId,
    })
    .returning('*');

  await audit.log(db, {
    table_name: 'tender_documents', record_id: doc.id, action: 'INSERT',
    changed_by: actorId, new_values: doc, request_id: requestId, ip_address: ip,
  });

  return doc;
}

module.exports = { list, getById, create, update, remove, uploadDocument };
