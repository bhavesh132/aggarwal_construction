'use strict';

/**
 * Apply soft-delete filter. Call on any query that should exclude deleted rows.
 * @param {import('knex').Knex.QueryBuilder} query
 * @param {string|null} alias  Table alias to qualify the column (e.g. 't', 'wo').
 *   Required when the query JOINs other tables that also have deleted_at, otherwise
 *   PostgreSQL throws "column reference is ambiguous".
 */
function withActive(query, alias = null) {
  const col = alias ? `${alias}.deleted_at` : 'deleted_at';
  return query.whereNull(col);
}

/**
 * Soft delete a record by setting deleted_at to now().
 * @param {import('knex').Knex} db
 * @param {string} table
 * @param {string} id
 */
async function softDelete(db, table, id) {
  const [row] = await db(table)
    .where({ id })
    .whereNull('deleted_at')
    .update({ deleted_at: db.fn.now(), updated_at: db.fn.now() })
    .returning('id');
  return row;
}

/**
 * Strip undefined keys from an object (useful before .update()).
 * @param {object} obj
 */
function stripUndefined(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

module.exports = { withActive, softDelete, stripUndefined };
