'use strict';

exports.up = async (knex) => {
  await knex.schema.alterTable('attendance', (t) => {
    // Snapshot of the rate active at time of recording — immutable for historical accuracy
    t.decimal('daily_rate_snapshot', 12, 2).nullable();
    t.decimal('hourly_rate_snapshot', 10, 2).nullable();
    t.decimal('ot_multiplier_snapshot', 4, 2).nullable();
    // Pre-computed cost: (status cost) + (overtime cost), captured at write time
    t.decimal('computed_cost', 12, 2).nullable();
  });
};

exports.down = async (knex) => {
  await knex.schema.alterTable('attendance', (t) => {
    t.dropColumn('daily_rate_snapshot');
    t.dropColumn('hourly_rate_snapshot');
    t.dropColumn('ot_multiplier_snapshot');
    t.dropColumn('computed_cost');
  });
};
