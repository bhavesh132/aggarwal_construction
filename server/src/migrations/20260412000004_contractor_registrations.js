'use strict';

exports.up = async (knex) => {
  await knex.schema.createTable('contractor_registrations', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('department_name', 255).notNullable();
    t.string('authority_type', 50);
    // central_govt | state_govt | municipal_corporation | psu | semi_govt | private
    t.string('registration_number', 100).notNullable();
    t.string('contractor_class', 20);
    t.text('categories'); // Civil, Electrical, etc.
    t.date('valid_from');
    t.date('valid_to');
    t.integer('renewal_alert_days').defaultTo(30);
    t.text('drive_file_id');
    t.text('notes');

    t.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('updated_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('deleted_at', { useTz: true });
  });

  await knex.raw('CREATE INDEX idx_contractor_reg_authority_type ON contractor_registrations (authority_type)');
  await knex.raw('CREATE INDEX idx_contractor_reg_valid_to ON contractor_registrations (valid_to) WHERE deleted_at IS NULL');
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('contractor_registrations');
};
