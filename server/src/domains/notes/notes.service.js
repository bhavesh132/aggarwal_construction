'use strict';

const db = require('../../config/db');
const { withActive } = require('../../utils/dbHelpers');
const { notFound, forbidden } = require('../../utils/errors');

async function list(entityType, entityId, query) {
  let qb = withActive(db('notes as n'), 'n')
    .leftJoin('users as author', 'author.id', 'n.author_id')
    .where({ 'n.entity_type': entityType, 'n.entity_id': entityId })
    .select('n.*', db.raw('author.full_name AS author_name'));

  if (query.is_internal !== undefined) qb = qb.where('n.is_internal', query.is_internal);
  if (query.parent_note_id !== undefined) {
    qb = query.parent_note_id
      ? qb.where('n.parent_note_id', query.parent_note_id)
      : qb.whereNull('n.parent_note_id');
  }

  return qb.orderBy('n.created_at', 'asc');
}

async function getById(id) {
  const note = await withActive(db('notes as n'), 'n')
    .leftJoin('users as author', 'author.id', 'n.author_id')
    .where('n.id', id)
    .select('n.*', db.raw('author.full_name AS author_name'))
    .first();

  if (!note) throw notFound('Note not found');
  return note;
}

async function create(entityType, entityId, payload, actorId) {
  if (payload.parent_note_id) {
    const parent = await db('notes').where({ id: payload.parent_note_id }).whereNull('deleted_at').first();
    if (!parent) throw notFound('Parent note not found');
  }

  const [note] = await db('notes')
    .insert({
      entity_type: entityType,
      entity_id: entityId,
      content: payload.content,
      is_internal: payload.is_internal !== undefined ? payload.is_internal : true,
      parent_note_id: payload.parent_note_id || null,
      author_id: actorId,
    })
    .returning('*');

  return note;
}

async function update(id, payload, actorId, userRole) {
  const existing = await getById(id);

  if (existing.author_id !== actorId && userRole !== 'admin') {
    throw forbidden('You can only edit your own notes');
  }

  const [updated] = await db('notes')
    .where({ id })
    .update({ content: payload.content, updated_at: db.fn.now() })
    .returning('*');

  return updated;
}

async function remove(id, actorId, userRole) {
  const existing = await getById(id);

  if (existing.author_id !== actorId && userRole !== 'admin') {
    throw forbidden('You can only delete your own notes');
  }

  await db('notes').where({ id }).update({ deleted_at: db.fn.now() });
}

module.exports = { list, getById, create, update, remove };
