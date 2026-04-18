'use strict';

/**
 * Write one row to audit_logs inside a transaction (or standalone db).
 *
 * @param {import('knex').Knex | import('knex').Knex.Transaction} trx
 * @param {object} opts
 * @param {string} opts.table_name
 * @param {string} opts.record_id
 * @param {string} opts.action         INSERT | UPDATE | SOFT_DELETE | STATUS_CHANGE
 * @param {string|null} opts.changed_by  User UUID
 * @param {object|null} opts.old_values
 * @param {object|null} opts.new_values
 * @param {string|null} opts.ip_address
 * @param {string|null} opts.request_id
 */
async function log(trx, opts) {
  await trx('audit_logs').insert({
    table_name: opts.table_name,
    record_id: opts.record_id,
    action: opts.action,
    changed_by: opts.changed_by || null,
    old_values: opts.old_values ? JSON.stringify(opts.old_values) : null,
    new_values: opts.new_values ? JSON.stringify(opts.new_values) : null,
    ip_address: opts.ip_address || null,
    request_id: opts.request_id || null,
  });
}

module.exports = { log };
