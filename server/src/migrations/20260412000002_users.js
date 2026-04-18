'use strict';

exports.up = async (knex) => {
  await knex.schema.createTable('users', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('username', 50).unique().notNullable();
    t.string('email', 255).unique().notNullable();
    t.string('password_hash', 255).notNullable();
    t.string('role', 30).notNullable().defaultTo('viewer');
    // role values: admin | manager | engineer | accountant | viewer

    // Personal details
    t.string('full_name', 255).notNullable();
    t.date('date_of_birth');
    t.string('gender', 20);
    t.string('blood_group', 5);
    t.string('aadhar_number', 12);
    t.string('pan_number', 10);
    t.string('phone', 20);
    t.string('alternate_phone', 20);

    // Current address
    t.string('curr_address_line1', 255);
    t.string('curr_address_line2', 255);
    t.string('curr_address_city', 100);
    t.string('curr_address_state', 100);
    t.string('curr_address_pincode', 10);

    // Permanent address
    t.string('perm_address_line1', 255);
    t.string('perm_address_line2', 255);
    t.string('perm_address_city', 100);
    t.string('perm_address_state', 100);
    t.string('perm_address_pincode', 10);
    t.boolean('is_perm_same_as_curr').defaultTo(false);

    // Emergency contact
    t.string('emergency_contact_name', 255);
    t.string('emergency_contact_phone', 20);
    t.string('emergency_contact_relation', 100);

    // File references
    t.text('photo_drive_file_id');

    // Status
    t.boolean('is_active').defaultTo(true).notNullable();
    t.timestamp('last_login_at', { useTz: true });

    t.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('updated_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('deleted_at', { useTz: true });
  });

  // Indexes
  await knex.raw('CREATE INDEX idx_users_role ON users (role)');
  await knex.raw('CREATE INDEX idx_users_aadhar ON users (aadhar_number) WHERE aadhar_number IS NOT NULL');
  await knex.raw('CREATE INDEX idx_users_active ON users (is_active) WHERE deleted_at IS NULL');
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('users');
};
