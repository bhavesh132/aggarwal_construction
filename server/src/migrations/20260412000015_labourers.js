'use strict';

exports.up = async (knex) => {
  await knex.schema.createTable('labourers', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('labourer_code', 30).unique().notNullable();

    // Personal
    t.string('full_name', 255).notNullable();
    t.date('date_of_birth');
    t.string('gender', 20);
    t.string('blood_group', 5);
    t.string('aadhar_number', 12);
    t.string('phone', 20).notNullable();
    t.string('alternate_phone', 20);

    // Work
    t.string('skill_type', 30).notNullable().defaultTo('helper');
    // skill_type: mason | carpenter | electrician | plumber | painter | helper | other
    t.decimal('daily_rate', 10, 2).notNullable();
    t.uuid('contractor_id').references('id').inTable('vendors').onDelete('SET NULL');

    // Current address
    t.string('curr_address_line1', 255);
    t.string('curr_address_line2', 255);
    t.string('curr_address_city', 100);
    t.string('curr_address_state', 100);
    t.string('curr_address_pincode', 10);

    // Emergency contact
    t.string('emergency_contact_name', 255);
    t.string('emergency_contact_phone', 20);
    t.string('emergency_contact_relation', 100);

    t.boolean('is_active').defaultTo(true).notNullable();

    t.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('updated_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('deleted_at', { useTz: true });
  });

  await knex.raw('CREATE INDEX idx_labourers_active ON labourers (is_active) WHERE deleted_at IS NULL');
  await knex.raw('CREATE INDEX idx_labourers_skill ON labourers (skill_type) WHERE deleted_at IS NULL');
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('labourers');
};
