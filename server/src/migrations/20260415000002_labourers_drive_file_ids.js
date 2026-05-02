'use strict';

exports.up = async (knex) => {
  await knex.schema.alterTable('labourers', (t) => {
    t.text('photo_drive_file_id').nullable();
    t.text('aadhar_drive_file_id').nullable();
  });
};

exports.down = async (knex) => {
  await knex.schema.alterTable('labourers', (t) => {
    t.dropColumn('photo_drive_file_id');
    t.dropColumn('aadhar_drive_file_id');
  });
};
