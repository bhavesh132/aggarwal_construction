'use strict';

exports.up = async (knex) => {
  await knex.schema.createTable('vendors', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('vendor_code', 20).unique().notNullable();
    t.string('name', 500).notNullable();
    t.string('trade_name', 500);
    t.string('vendor_type', 50);
    // material_supplier | subcontractor | service_provider |
    // labour_contractor | equipment_rental | other
    t.string('gstin', 15);
    t.string('pan_number', 10);
    t.boolean('msme_registered').defaultTo(false);
    t.string('msme_number', 50);
    t.string('msme_category', 20); // micro | small | medium
    t.string('phone', 20);
    t.string('alternate_phone', 20);
    t.string('email', 255);
    t.string('contact_person', 255);
    t.string('address_line1', 255);
    t.string('address_line2', 255);
    t.string('city', 100);
    t.string('state', 100);
    t.string('pincode', 10);
    t.string('bank_name', 100);
    t.string('bank_account_number', 50);
    t.string('bank_ifsc', 11);
    t.string('bank_branch', 100);
    t.integer('payment_terms_days').defaultTo(30);
    t.text('notes');
    t.uuid('created_by').references('id').inTable('users');
    t.boolean('is_active').defaultTo(true).notNullable();
    t.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('updated_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('deleted_at', { useTz: true });
  });

  await knex.raw('CREATE INDEX idx_vendors_vendor_type ON vendors (vendor_type)');
  await knex.raw('CREATE INDEX idx_vendors_gstin ON vendors (gstin) WHERE gstin IS NOT NULL');
  await knex.raw('CREATE INDEX idx_vendors_is_active ON vendors (is_active) WHERE deleted_at IS NULL');
  await knex.raw(`CREATE INDEX idx_vendors_name_trgm ON vendors USING GIN (name gin_trgm_ops)`);
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('vendors');
};
