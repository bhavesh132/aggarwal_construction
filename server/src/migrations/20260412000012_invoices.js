'use strict';

exports.up = async (knex) => {
  await knex.schema.createTable('invoices', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('invoice_number', 50).unique().notNullable(); // System-generated e.g. INV-2026-0001
    t.integer('running_bill_number');                      // RA Bill No. for progressive billing

    // Links (all optional)
    t.uuid('tender_id').references('id').inTable('tenders').onDelete('SET NULL');
    t.uuid('work_order_id').references('id').inTable('work_orders').onDelete('SET NULL');

    // Client details
    t.string('client_name', 500).notNullable();
    t.string('client_gstin', 15);
    t.string('client_pan', 10);
    t.text('billing_address');

    // Dates
    t.date('invoice_date').notNullable();
    t.date('due_date');
    t.date('period_from');
    t.date('period_to');

    // Measurement
    t.string('measurement_book_number', 100);
    t.date('joint_measurement_date');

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
    t.decimal('retention_pct', 5, 2).defaultTo(0);
    t.decimal('retention_amount', 12, 2).defaultTo(0);
    t.decimal('mob_advance_deduction', 12, 2).defaultTo(0);
    t.decimal('other_deductions', 12, 2).defaultTo(0);
    t.string('other_deductions_narration', 500);
    t.decimal('gross_amount', 15, 2).notNullable(); // amount + all GST
    t.decimal('net_payable', 15, 2).notNullable();  // gross - all deductions

    // Status
    t.string('status', 30).notNullable().defaultTo('draft');
    // draft | submitted | approved | partially_paid | paid | overdue | disputed | cancelled

    // Payment
    t.decimal('amount_received', 15, 2).defaultTo(0);
    t.date('payment_date');
    t.string('payment_reference', 200);
    t.string('payment_mode', 30);

    // File
    t.text('drive_file_id');

    t.uuid('created_by').notNullable().references('id').inTable('users');
    t.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('updated_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('deleted_at', { useTz: true });
  });

  // Unique running bill per tender
  await knex.raw(`CREATE UNIQUE INDEX idx_invoices_tender_ra_bill
    ON invoices (tender_id, running_bill_number)
    WHERE tender_id IS NOT NULL AND running_bill_number IS NOT NULL`);

  await knex.raw('CREATE INDEX idx_invoices_tender_id ON invoices (tender_id)');
  await knex.raw('CREATE INDEX idx_invoices_work_order_id ON invoices (work_order_id)');
  await knex.raw('CREATE INDEX idx_invoices_status ON invoices (status) WHERE deleted_at IS NULL');
  await knex.raw('CREATE INDEX idx_invoices_invoice_date ON invoices (invoice_date)');
  await knex.raw('CREATE INDEX idx_invoices_due_date ON invoices (due_date) WHERE deleted_at IS NULL');
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('invoices');
};
