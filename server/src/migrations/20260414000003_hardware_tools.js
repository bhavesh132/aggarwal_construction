'use strict';

exports.up = async (knex) => {
  await knex.schema.createTable('hardware_tools', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('asset_code', 50).unique().notNullable();
    t.string('name', 255).notNullable();
    t.text('description');
    t.string('category', 100).notNullable();
    // hand_tool / power_tool / heavy_equipment / measuring_instrument /
    // safety_equipment / vehicle / lifting_equipment / formwork / scaffolding / other
    t.string('make', 100);
    t.string('model', 100);
    t.string('serial_number', 100);
    t.date('purchase_date');
    t.decimal('purchase_cost', 12, 2);
    t.string('vendor_name', 255);
    t.string('vendor_invoice_number', 100);
    t.decimal('depreciation_rate_pct', 5, 2);
    t.decimal('current_value', 12, 2);
    t.string('insurance_policy_number', 100);
    t.string('insurance_company', 200);
    t.date('insurance_expiry_date');
    t.date('last_service_date');
    t.date('next_service_due');
    t.integer('service_interval_days');
    t.text('service_notes');
    t.string('condition', 20).notNullable().defaultTo('good');
    // new / good / fair / poor / scrapped
    t.string('status', 30).notNullable().defaultTo('available');
    // available / assigned / in_maintenance / scrapped
    t.string('assigned_to_entity_type', 20); // user / employee / work_order
    t.uuid('assigned_to_entity_id');
    t.date('assigned_since');
    t.string('current_location', 255);
    t.text('photo_drive_file_id');
    t.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('updated_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('deleted_at', { useTz: true });
  });

  await knex.raw('CREATE INDEX idx_hw_tools_asset_code ON hardware_tools (asset_code)');
  await knex.raw('CREATE INDEX idx_hw_tools_category ON hardware_tools (category)');
  await knex.raw('CREATE INDEX idx_hw_tools_status ON hardware_tools (status) WHERE deleted_at IS NULL');
  await knex.raw('CREATE INDEX idx_hw_tools_condition ON hardware_tools (condition) WHERE deleted_at IS NULL');
  await knex.raw('CREATE INDEX idx_hw_tools_assigned ON hardware_tools (assigned_to_entity_type, assigned_to_entity_id) WHERE assigned_to_entity_id IS NOT NULL');
  await knex.raw('CREATE INDEX idx_hw_tools_service_due ON hardware_tools (next_service_due) WHERE deleted_at IS NULL');
  await knex.raw('CREATE INDEX idx_hw_tools_insurance ON hardware_tools (insurance_expiry_date) WHERE deleted_at IS NULL');
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('hardware_tools');
};
