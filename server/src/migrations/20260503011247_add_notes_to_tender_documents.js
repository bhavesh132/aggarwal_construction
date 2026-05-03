'use strict';

exports.up = async (knex) => {
  await knex.schema.alterTable('tender_documents', (t) => {
    t.text('notes'); // This fills the void your logs were complaining about
  });
};

exports.down = async (knex) => {
  await knex.schema.alterTable('tender_documents', (t) => {
    t.dropColumn('notes');
  });
};