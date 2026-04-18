'use strict';

exports.up = async (knex) => {
  await knex.schema.createTable('attendance', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.date('attendance_date').notNullable();
    t.string('person_type', 20).notNullable();
    // person_type: employee | labourer
    t.uuid('person_id').notNullable();
    t.string('status', 20).notNullable();
    // status: present | absent | half_day | leave
    t.time('check_in');
    t.time('check_out');
    t.decimal('overtime_hours', 5, 2);
    t.text('remarks');
    t.uuid('recorded_by').references('id').inTable('users').onDelete('SET NULL');

    t.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('updated_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();

    t.unique(['attendance_date', 'person_type', 'person_id']);
  });

  await knex.raw('CREATE INDEX idx_attendance_date ON attendance (attendance_date)');
  await knex.raw('CREATE INDEX idx_attendance_person ON attendance (person_type, person_id)');
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('attendance');
};
