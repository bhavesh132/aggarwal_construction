'use strict';

exports.up = async (knex) => {
  await knex.schema.createTable('audit_logs', (t) => {
    t.bigIncrements('id').primary();
    t.string('table_name', 100).notNullable();
    t.uuid('record_id').notNullable();
    t.string('action', 20).notNullable();
    // INSERT | UPDATE | SOFT_DELETE | STATUS_CHANGE
    t.uuid('changed_by').references('id').inTable('users').onDelete('SET NULL');
    t.timestamp('changed_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.jsonb('old_values');
    t.jsonb('new_values');
    t.specificType('ip_address', 'INET');
    t.uuid('request_id');
  });

  await knex.raw('CREATE INDEX idx_audit_table_record ON audit_logs (table_name, record_id)');
  await knex.raw('CREATE INDEX idx_audit_changed_by ON audit_logs (changed_by)');
  await knex.raw('CREATE INDEX idx_audit_changed_at ON audit_logs (changed_at DESC)');
  await knex.raw('CREATE INDEX idx_audit_old_values ON audit_logs USING GIN (old_values)');
  await knex.raw('CREATE INDEX idx_audit_new_values ON audit_logs USING GIN (new_values)');
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('audit_logs');
};
