'use strict';

exports.up = async (knex) => {
  await knex.schema.createTable('stock_transactions', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('stock_item_id').notNullable().references('id').inTable('stock_items').onDelete('RESTRICT');
    t.string('transaction_type', 20).notNullable();
    // receipt / issue / transfer_out / transfer_in / adjustment / return / write_off
    t.decimal('quantity', 12, 4).notNullable(); // always positive; type determines direction
    t.decimal('unit_cost', 12, 4);
    t.decimal('total_value', 15, 2);
    t.uuid('tender_id').references('id').inTable('tenders').onDelete('SET NULL');
    t.uuid('work_order_id').references('id').inTable('work_orders').onDelete('SET NULL');
    t.uuid('bill_id').references('id').inTable('bills').onDelete('SET NULL');
    t.string('reference_number', 200);
    t.date('transaction_date').notNullable();
    t.text('remarks');
    t.uuid('created_by').notNullable().references('id').inTable('users');
    t.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    // Append-only: no updated_at, no deleted_at
  });

  await knex.raw('CREATE INDEX idx_stock_tx_item_date ON stock_transactions (stock_item_id, transaction_date)');
  await knex.raw('CREATE INDEX idx_stock_tx_work_order ON stock_transactions (work_order_id)');
  await knex.raw('CREATE INDEX idx_stock_tx_tender ON stock_transactions (tender_id)');
  await knex.raw('CREATE INDEX idx_stock_tx_type ON stock_transactions (transaction_type)');
  await knex.raw('CREATE INDEX idx_stock_tx_date ON stock_transactions (transaction_date)');
  await knex.raw('CREATE INDEX idx_stock_tx_bill ON stock_transactions (bill_id)');
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('stock_transactions');
};
