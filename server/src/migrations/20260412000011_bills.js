'use strict';

exports.up = async (knex) => {
  await knex.schema.createTable('bills', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('bill_number', 50).unique().notNullable(); // System-generated e.g. BILL-2026-0001

    // Links (all optional — personal bill has none)
    t.uuid('tender_id').references('id').inTable('tenders').onDelete('SET NULL');
    t.uuid('work_order_id').references('id').inTable('work_orders').onDelete('SET NULL');
    t.uuid('vendor_id').references('id').inTable('vendors').onDelete('SET NULL');

    // Vendor details (denormalized for quick entry)
    t.string('vendor_name', 500).notNullable();
    t.string('vendor_gstin', 15);
    t.string('vendor_pan', 10);
    t.string('vendor_invoice_number', 200);

    // Dates
    t.date('bill_date').notNullable();
    t.date('due_date');
    t.date('receipt_date');

    // Classification
    t.string('category', 100).notNullable();
    // material | labour | equipment | subcontract | professional_service |
    // overhead | transport | utility | other
    t.text('narration');

    // Amounts
    t.decimal('amount', 15, 2).notNullable();
    t.decimal('cgst_rate', 5, 2).defaultTo(0);
    t.decimal('cgst_amount', 12, 2).defaultTo(0);
    t.decimal('sgst_rate', 5, 2).defaultTo(0);
    t.decimal('sgst_amount', 12, 2).defaultTo(0);
    t.decimal('igst_rate', 5, 2).defaultTo(0);
    t.decimal('igst_amount', 12, 2).defaultTo(0);
    t.decimal('tds_rate', 5, 2).defaultTo(0);
    t.decimal('tds_amount', 12, 2).defaultTo(0);
    t.decimal('other_deductions', 12, 2).defaultTo(0);
    t.string('other_deductions_narration', 500);
    t.decimal('total_amount', 15, 2).notNullable();
    // total = amount + cgst + sgst + igst - tds - other_deductions

    // Workflow
    t.string('status', 30).notNullable().defaultTo('pending');
    // pending | approved | paid | disputed | cancelled
    t.uuid('approved_by').references('id').inTable('users').onDelete('SET NULL');
    t.timestamp('approved_at', { useTz: true });

    // Payment
    t.date('payment_date');
    t.string('payment_mode', 30);
    // cash | cheque | neft | rtgs | upi | dd | bank_transfer
    t.string('payment_reference', 200);
    t.string('payment_bank_name', 100);

    // File
    t.text('drive_file_id');

    t.uuid('created_by').notNullable().references('id').inTable('users');
    t.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('updated_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('deleted_at', { useTz: true });
  });

  await knex.raw('CREATE INDEX idx_bills_tender_id ON bills (tender_id)');
  await knex.raw('CREATE INDEX idx_bills_work_order_id ON bills (work_order_id)');
  await knex.raw('CREATE INDEX idx_bills_vendor_id ON bills (vendor_id)');
  await knex.raw('CREATE INDEX idx_bills_status ON bills (status) WHERE deleted_at IS NULL');
  await knex.raw('CREATE INDEX idx_bills_bill_date ON bills (bill_date)');
  await knex.raw('CREATE INDEX idx_bills_due_date ON bills (due_date) WHERE deleted_at IS NULL');
  await knex.raw('CREATE INDEX idx_bills_category ON bills (category)');
  await knex.raw('CREATE INDEX idx_bills_tender_status ON bills (tender_id, status)');
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('bills');
};
