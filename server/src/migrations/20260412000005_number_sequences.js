'use strict';

exports.up = async (knex) => {
  await knex.schema.createTable('number_sequences', (t) => {
    t.increments('id').primary();
    t.string('prefix', 20).notNullable();
    t.integer('year').notNullable();
    t.integer('last_value').notNullable().defaultTo(0);
    t.unique(['prefix', 'year']);
  });

  const year = new Date().getFullYear();
  await knex('number_sequences').insert([
    { prefix: 'TND', year },
    { prefix: 'WO', year },
    { prefix: 'BILL', year },
    { prefix: 'INV', year },
  ]);
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('number_sequences');
};
