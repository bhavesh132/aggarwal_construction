'use strict';

exports.up = async (knex) => {
  await knex.schema.createTable('employees', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('employee_code', 30).unique().notNullable();

    // Personal
    t.string('full_name', 255).notNullable();
    t.date('date_of_birth');
    t.string('gender', 20);
    t.string('blood_group', 5);
    t.string('aadhar_number', 12);
    t.string('pan_number', 10);
    t.string('phone', 20).notNullable();
    t.string('alternate_phone', 20);
    t.string('email', 255);

    // Employment
    t.string('designation', 100).notNullable();
    t.string('department', 100);
    t.date('date_of_joining');
    t.string('employment_type', 20).defaultTo('full_time');
    // employment_type: full_time | part_time | contract
    t.decimal('monthly_salary', 12, 2);
    t.decimal('daily_rate', 10, 2);

    // Bank
    t.string('bank_account_number', 30);
    t.string('bank_ifsc', 20);
    t.string('bank_name', 100);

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

    t.boolean('is_active').defaultTo(true).notNullable();

    t.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('updated_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('deleted_at', { useTz: true });
  });

  await knex.raw('CREATE INDEX idx_employees_active ON employees (is_active) WHERE deleted_at IS NULL');
  await knex.raw('CREATE INDEX idx_employees_dept ON employees (department) WHERE deleted_at IS NULL');
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('employees');
};
