"use strict";

const VALID_ENTITY_TYPES = [
  "tender",
  "work_order",
  "bill",
  "invoice",
  "employee",
  "wage_labour",
  "stock_item",
  "hardware_tool",
  "user",
  "attendance",
  "vendor",
];

exports.up = async (knex) => {
  await knex.schema.createTable("notes", (t) => {
    t.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    t.string("entity_type", 50).notNullable();
    t.uuid("entity_id").notNullable();
    t.text("content").notNullable();
    t.boolean("is_internal").defaultTo(true).notNullable();
    t.uuid("author_id").notNullable().references("id").inTable("users");
    t.uuid("parent_note_id")
      .references("id")
      .inTable("notes")
      .onDelete("SET NULL");
    t.timestamp("created_at", { useTz: true })
      .defaultTo(knex.fn.now())
      .notNullable();
    t.timestamp("updated_at", { useTz: true })
      .defaultTo(knex.fn.now())
      .notNullable();
    t.timestamp("deleted_at", { useTz: true });
  });

  // Enforce valid entity_type values at DB level
  const typesList = VALID_ENTITY_TYPES.map((type) => `'${type}'`).join(", ");

  await knex.raw(`
    ALTER TABLE notes ADD CONSTRAINT notes_entity_type_check
    CHECK (entity_type IN (${typesList}))
  `);

  await knex.raw(
    "CREATE INDEX idx_notes_entity ON notes (entity_type, entity_id)",
  );
  await knex.raw("CREATE INDEX idx_notes_author ON notes (author_id)");
  await knex.raw(
    "CREATE INDEX idx_notes_parent ON notes (parent_note_id) WHERE parent_note_id IS NOT NULL",
  );
  await knex.raw(
    "CREATE INDEX idx_notes_created_at ON notes (created_at DESC)",
  );
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists("notes");
};
