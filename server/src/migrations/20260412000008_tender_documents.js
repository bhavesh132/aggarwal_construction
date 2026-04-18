'use strict';

exports.up = async (knex) => {
  await knex.schema.createTable('tender_documents', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('tender_id').notNullable().references('id').inTable('tenders').onDelete('CASCADE');
    t.string('document_type', 100).notNullable();
    // nit | drawing | boq | technical_spec | financial_bid | emd | agreement |
    // work_order | correspondence | other
    t.string('document_name', 500).notNullable();
    t.text('drive_file_id').notNullable();
    t.text('drive_view_link');
    t.bigInteger('file_size_bytes');
    t.uuid('uploaded_by').notNullable().references('id').inTable('users');
    t.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
  });

  await knex.raw('CREATE INDEX idx_tender_docs_tender_id ON tender_documents (tender_id)');
  await knex.raw('CREATE INDEX idx_tender_docs_type ON tender_documents (document_type)');
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('tender_documents');
};
