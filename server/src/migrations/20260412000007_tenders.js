'use strict';

exports.up = async (knex) => {
  await knex.schema.createTable('tenders', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    // System-generated sequential reference (TND-2026-0001)
    t.string('tender_ref', 50).unique();

    // User-entered mandatory identifiers
    t.string('tender_id', 50).unique().notNullable();       // Internal ref e.g. AGCON-T-2026-001
    t.string('tender_number', 200).notNullable();           // Official NIT number from authority
    t.string('nit_number', 200);                            // Notice Inviting Tender (may differ)

    // Work description
    t.string('title', 1000).notNullable();
    t.text('description_of_work');
    t.text('scope_notes');

    // Classification
    t.string('type', 50).notNullable();
    // open | limited | single_source | rate_contract | turnkey | epc | ppp
    t.string('category', 100).notNullable();
    // civil | electrical | mechanical | plumbing | hvac | interior | roads |
    // bridges | flyover | water_supply | sewerage | drainage | railway |
    // irrigation | building | others
    t.string('sub_category', 100);

    // Authority / client details
    t.string('authority_name', 255).notNullable();
    t.string('authority_type', 50);
    // central_govt | state_govt | municipal_corporation | psu | semi_govt | private
    t.string('department', 255);
    t.string('circle_division', 255);
    t.string('authority_contact_person', 255);
    t.string('authority_contact_phone', 20);
    t.string('authority_contact_email', 255);

    // Location
    t.string('location_name', 255);
    t.text('location_address');
    t.string('location_city', 100);
    t.string('location_district', 100);
    t.string('location_state', 100).notNullable();
    t.string('location_pincode', 10);
    t.decimal('location_latitude', 10, 7);
    t.decimal('location_longitude', 10, 7);

    // Financial
    t.decimal('tender_value', 15, 2).notNullable();
    t.decimal('bid_value', 15, 2);
    t.decimal('emd_amount', 12, 2);
    t.boolean('emd_exemption').defaultTo(false);
    t.string('emd_form', 30);          // dd | bank_guarantee | online | exempted
    t.string('emd_reference_number', 100);
    t.text('emd_drive_file_id');
    t.decimal('performance_guarantee_pct', 5, 2);
    t.decimal('mobilization_advance_pct', 5, 2);
    t.decimal('retention_pct', 5, 2);

    // Dates
    t.date('bid_start_date');
    t.date('bid_end_date').notNullable();
    t.date('pre_bid_meeting_date');
    t.date('technical_bid_opening_date');
    t.date('financial_bid_opening_date');

    // Period
    t.integer('period_of_work_days');
    t.integer('dl_period_months');

    // Status & result
    t.string('status', 30).notNullable().defaultTo('draft');
    // draft | enquiry | pre_bid | bidding | under_evaluation | won | lost | withdrawn | cancelled
    t.date('result_date');
    t.boolean('is_won');
    t.string('allotted_to_company', 500);
    t.decimal('allotted_value', 15, 2);
    t.decimal('l1_value', 15, 2);
    t.decimal('l2_value', 15, 2);
    t.integer('our_rank');

    // Post-award (if won)
    t.string('work_order_number', 100);
    t.date('work_order_date');
    t.date('work_start_date');
    t.date('work_end_date');
    t.string('agreement_number', 100);
    t.date('agreement_date');
    t.text('agreement_drive_file_id');

    // Assignment
    t.uuid('assigned_manager_id').references('id').inTable('users').onDelete('SET NULL');
    t.uuid('bid_prepared_by').references('id').inTable('users').onDelete('SET NULL');
    t.uuid('created_by').notNullable().references('id').inTable('users');

    t.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('updated_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('deleted_at', { useTz: true });
  });

  await knex.raw('CREATE INDEX idx_tenders_tender_id ON tenders (tender_id)');
  await knex.raw('CREATE INDEX idx_tenders_status ON tenders (status) WHERE deleted_at IS NULL');
  await knex.raw('CREATE INDEX idx_tenders_category ON tenders (category)');
  await knex.raw('CREATE INDEX idx_tenders_authority_type ON tenders (authority_type)');
  await knex.raw('CREATE INDEX idx_tenders_location_state ON tenders (location_state)');
  await knex.raw('CREATE INDEX idx_tenders_bid_end_date ON tenders (bid_end_date)');
  await knex.raw('CREATE INDEX idx_tenders_manager ON tenders (assigned_manager_id)');
  await knex.raw('CREATE INDEX idx_tenders_is_won ON tenders (is_won) WHERE deleted_at IS NULL');
  await knex.raw(`CREATE INDEX idx_tenders_authority_name ON tenders
    USING GIN (to_tsvector('simple', authority_name))`);
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('tenders');
};
