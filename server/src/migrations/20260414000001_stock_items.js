'use strict';

exports.up = async (knex) => {
  await knex.schema.createTable('stock_items', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('item_code', 50).unique().notNullable();
    t.string('name', 500).notNullable();
    t.text('description');
    t.string('category', 100).notNullable();
    // cement / steel / aggregate / bricks / sand / timber / pipes / electrical /
    // plumbing / paint / hardware / safety / consumable / others
    t.string('sub_category', 100);
    t.string('brand', 100);
    t.string('unit', 20).notNullable();
    // kg / MT / m / m2 / m3 / pcs / bag / litre / cubic_feet / running_metre
    t.decimal('unit_cost', 12, 4).notNullable();
    t.string('hsn_code', 10);
    t.decimal('cgst_rate', 5, 2).defaultTo(0);
    t.decimal('sgst_rate', 5, 2).defaultTo(0);
    t.decimal('igst_rate', 5, 2).defaultTo(0);
    t.decimal('current_stock', 12, 4).notNullable().defaultTo(0);
    t.decimal('reorder_level', 12, 4).defaultTo(0);
    t.decimal('max_stock_level', 12, 4);
    t.string('storage_location', 255);
    t.uuid('preferred_vendor_id').references('id').inTable('vendors').onDelete('SET NULL');
    t.boolean('is_active').defaultTo(true);
    t.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('updated_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('deleted_at', { useTz: true });
  });

  await knex.raw('CREATE INDEX idx_stock_items_item_code ON stock_items (item_code)');
  await knex.raw('CREATE INDEX idx_stock_items_category ON stock_items (category)');
  await knex.raw('CREATE INDEX idx_stock_items_is_active ON stock_items (is_active) WHERE deleted_at IS NULL');
  await knex.raw('CREATE INDEX idx_stock_items_low_stock ON stock_items (current_stock) WHERE deleted_at IS NULL');
  await knex.raw('CREATE INDEX idx_stock_items_name ON stock_items USING gin (name gin_trgm_ops)');
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('stock_items');
};
