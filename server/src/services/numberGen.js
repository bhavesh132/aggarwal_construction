'use strict';

const db = require('../config/db');

/**
 * Generate the next sequential number for a given prefix.
 * Uses SELECT FOR UPDATE to prevent race conditions.
 *
 * @param {string} prefix  e.g. 'TND', 'WO', 'BILL', 'INV'
 * @param {import('knex').Knex.Transaction} [trx]  Pass an existing transaction if available
 * @returns {string}  e.g. 'TND-2026-0001'
 */
async function next(prefix, trx = null) {
  const qb = trx || db;
  const year = new Date().getFullYear();

  // Ensure a row exists for this year
  await qb.raw(
    `INSERT INTO number_sequences (prefix, year, last_value)
     VALUES (?, ?, 0)
     ON CONFLICT (prefix, year) DO NOTHING`,
    [prefix, year]
  );

  // Atomically increment and return
  const [row] = await qb('number_sequences')
    .where({ prefix, year })
    .forUpdate()
    .increment('last_value', 1)
    .returning('last_value');

  const seq = String(row.last_value).padStart(4, '0');
  return `${prefix}-${year}-${seq}`;
}

module.exports = { next };
