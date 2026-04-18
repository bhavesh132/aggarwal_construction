'use strict';

exports.up = async (knex) => {
  await knex.schema.createTable('work_orders', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('wo_number', 50).unique().notNullable(); // System-generated e.g. WO-2026-0001
    t.string('wo_reference', 200);                   // Authority-issued WO reference
    t.uuid('tender_id').references('id').inTable('tenders').onDelete('SET NULL');
    // nullable — standalone WO allowed

    t.string('title', 1000).notNullable();
    t.text('scope_of_work');
    t.text('boq_reference');

    t.decimal('wo_value', 15, 2).notNullable();
    t.decimal('mobilization_advance_amount', 15, 2).defaultTo(0);
    t.decimal('mobilization_advance_recovered', 15, 2).defaultTo(0);

    // Timeline
    t.date('start_date');
    t.date('end_date');
    t.date('actual_start_date');
    t.date('actual_completion_date');
    t.date('extended_date');
    t.text('extension_reason');
    t.decimal('completion_percentage', 5, 2).defaultTo(0);

    // Status & priority
    t.string('status', 30).notNullable().defaultTo('draft');
    // draft | in_progress | on_hold | completed | cancelled
    t.string('priority', 20).defaultTo('medium');
    // low | medium | high | critical

    // People
    t.uuid('assigned_engineer_id').references('id').inTable('users').onDelete('SET NULL');
    t.uuid('site_engineer_id').references('id').inTable('users').onDelete('SET NULL');
    t.string('foreman_name', 255);

    // Location
    t.string('location_name', 255);
    t.text('location_address');
    t.string('location_state', 100);

    // File
    t.text('wo_drive_file_id');

    t.uuid('created_by').notNullable().references('id').inTable('users');
    t.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('updated_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('deleted_at', { useTz: true });
  });

  await knex.raw('CREATE INDEX idx_wo_tender_id ON work_orders (tender_id)');
  await knex.raw('CREATE INDEX idx_wo_status ON work_orders (status) WHERE deleted_at IS NULL');
  await knex.raw('CREATE INDEX idx_wo_priority ON work_orders (priority)');
  await knex.raw('CREATE INDEX idx_wo_engineer ON work_orders (assigned_engineer_id)');
  await knex.raw('CREATE INDEX idx_wo_dates ON work_orders (start_date, end_date)');
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('work_orders');
};
