'use strict';

exports.up = async (knex) => {
  await knex.schema.alterTable('labourers', (t) => {
    t.decimal('hourly_rate', 10, 2).nullable();
    t.decimal('ot_multiplier', 4, 2).defaultTo(1.5);
  });
};

exports.down = async (knex) => {
  await knex.schema.alterTable('labourers', (t) => {
    t.dropColumn('hourly_rate');
    t.dropColumn('ot_multiplier');
  });
};
