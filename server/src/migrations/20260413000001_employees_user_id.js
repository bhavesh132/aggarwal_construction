'use strict';

exports.up = async (knex) => {
  await knex.schema.alterTable('employees', (t) => {
    t.uuid('user_id').references('id').inTable('users').onDelete('SET NULL').nullable();
  });
  await knex.raw('CREATE INDEX idx_employees_user_id ON employees (user_id) WHERE user_id IS NOT NULL AND deleted_at IS NULL');
};

exports.down = async (knex) => {
  await knex.schema.alterTable('employees', (t) => {
    t.dropColumn('user_id');
  });
};
