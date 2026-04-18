'use strict';

exports.up = async (knex) => {
  await knex.raw('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');
  await knex.raw('CREATE EXTENSION IF NOT EXISTS "pg_trgm"');
  await knex.raw('CREATE EXTENSION IF NOT EXISTS "btree_gin"');
};

exports.down = async (knex) => {
  await knex.raw('DROP EXTENSION IF EXISTS "btree_gin"');
  await knex.raw('DROP EXTENSION IF EXISTS "pg_trgm"');
  await knex.raw('DROP EXTENSION IF EXISTS "pgcrypto"');
};
