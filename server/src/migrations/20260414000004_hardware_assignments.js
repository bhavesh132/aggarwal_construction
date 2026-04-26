'use strict';

exports.up = async (knex) => {
  await knex.schema.createTable('hardware_assignments', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('hardware_id').notNullable().references('id').inTable('hardware_tools').onDelete('RESTRICT');
    t.string('entity_type', 20).notNullable(); // user / employee / work_order
    t.uuid('entity_id').notNullable();
    t.timestamp('assigned_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.uuid('assigned_by').notNullable().references('id').inTable('users');
    t.timestamp('returned_at', { useTz: true });
    t.string('return_condition', 20); // good / fair / poor / damaged / lost
    t.text('remarks');
    // Append-only: no deleted_at
  });

  await knex.raw('CREATE INDEX idx_hw_assign_hardware ON hardware_assignments (hardware_id, assigned_at)');
  await knex.raw('CREATE INDEX idx_hw_assign_entity ON hardware_assignments (entity_type, entity_id)');
  await knex.raw('CREATE INDEX idx_hw_assign_active ON hardware_assignments (hardware_id) WHERE returned_at IS NULL');
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('hardware_assignments');
};
