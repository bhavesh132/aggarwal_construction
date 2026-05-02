'use strict';

exports.up = async (knex) => {
  await knex.schema.alterTable('employees', (t) => {
    t.text('photo_drive_file_id').nullable();
    t.text('aadhar_drive_file_id').nullable();
    t.text('pan_drive_file_id').nullable();
    t.text('appointment_letter_drive_file_id').nullable();
  });
};

exports.down = async (knex) => {
  await knex.schema.alterTable('employees', (t) => {
    t.dropColumn('photo_drive_file_id');
    t.dropColumn('aadhar_drive_file_id');
    t.dropColumn('pan_drive_file_id');
    t.dropColumn('appointment_letter_drive_file_id');
  });
};
