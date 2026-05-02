"use strict";

const db = require("../../config/db");
const audit = require("../../services/auditLog");
const numGen = require("../../services/numberGen");
const {
  withActive,
  softDelete,
  stripUndefined,
} = require("../../utils/dbHelpers");
const { parsePagination, paginationMeta } = require("../../utils/paginate");
const { notFound, conflict } = require("../../utils/errors");

async function list(query) {
  const { page, limit, offset } = parsePagination(query);

  let qb = withActive(db("tenders as t"), "t")
    .leftJoin("users as mgr", "mgr.id", "t.assigned_manager_id")
    .select(
      "t.id",
      "t.tender_ref",
      "t.tender_id",
      "t.tender_number",
      "t.title",
      "t.type",
      "t.category",
      "t.status",
      "t.is_won",
      "t.authority_name",
      "t.authority_type",
      "t.location_state",
      "t.tender_value",
      "t.bid_value",
      "t.bid_end_date",
      "t.created_at",
      "t.updated_at",
      db.raw("CONCAT(mgr.full_name) AS manager_name"),
    );

  if (query.status) qb = qb.where("t.status", query.status);
  if (query.category) qb = qb.where("t.category", query.category);
  if (query.authority_type)
    qb = qb.where("t.authority_type", query.authority_type);
  if (query.location_state)
    qb = qb.where("t.location_state", query.location_state);
  if (query.is_won !== undefined) qb = qb.where("t.is_won", query.is_won);
  if (query.assigned_manager_id)
    qb = qb.where("t.assigned_manager_id", query.assigned_manager_id);
  if (query.bid_end_from)
    qb = qb.where("t.bid_end_date", ">=", query.bid_end_from);
  if (query.bid_end_to) qb = qb.where("t.bid_end_date", "<=", query.bid_end_to);
  if (query.search) {
    qb = qb.where((b) =>
      b
        .whereILike("t.title", `%${query.search}%`)
        .orWhereILike("t.tender_id", `%${query.search}%`)
        .orWhereILike("t.tender_number", `%${query.search}%`)
        .orWhereILike("t.authority_name", `%${query.search}%`),
    );
  }

  const [{ count }] = await qb.clone().clearSelect().count("t.id as count");
  const data = await qb
    .orderBy("t.created_at", "desc")
    .limit(limit)
    .offset(offset);

  return paginationMeta(parseInt(count), page, limit, data);
}

async function getById(id) {
  const tender = await withActive(db("tenders as t"), "t")
    .leftJoin("users as mgr", "mgr.id", "t.assigned_manager_id")
    .leftJoin("users as bid", "bid.id", "t.bid_prepared_by")
    .leftJoin("users as creator", "creator.id", "t.created_by")
    .where("t.id", id)
    .select(
      "t.*",
      db.raw("mgr.full_name AS manager_name"),
      db.raw("bid.full_name AS bid_prepared_by_name"),
      db.raw("creator.full_name AS created_by_name"),
    )
    .first();

  if (!tender) throw notFound("Tender not found");
  return tender;
}

async function getByTenderId(tenderId) {
  const tender = await withActive(db("tenders"))
    .where({ tender_id: tenderId })
    .first();
  if (!tender) throw notFound("Tender not found");
  return tender;
}

async function create(payload, actorId, requestId, ip) {
  const existing = await db("tenders")
    .where({ tender_id: payload.tender_id })
    .whereNull("deleted_at")
    .first();
  if (existing)
    throw conflict(`Tender with ID "${payload.tender_id}" already exists`);

  return db.transaction(async (trx) => {
    const tender_ref = await numGen.next("TND", trx);
    const [tender] = await trx("tenders")
      .insert({ ...payload, tender_ref, created_by: actorId })
      .returning("*");

    await audit.log(trx, {
      table_name: "tenders",
      record_id: tender.id,
      action: "INSERT",
      changed_by: actorId,
      new_values: tender,
      request_id: requestId,
      ip_address: ip,
    });

    return tender;
  });
}

async function update(id, payload, actorId, requestId, ip) {
  const existing = await getById(id);
  const updates = stripUndefined({ ...payload, updated_at: db.fn.now() });

  return db.transaction(async (trx) => {
    const [updated] = await trx("tenders")
      .where({ id })
      .update(updates)
      .returning("*");

    await audit.log(trx, {
      table_name: "tenders",
      record_id: id,
      action: "UPDATE",
      changed_by: actorId,
      old_values: existing,
      new_values: updated,
      request_id: requestId,
      ip_address: ip,
    });

    return updated;
  });
}

async function remove(id, actorId, requestId, ip) {
  const existing = await getById(id);
  const now = db.fn.now();

  return db.transaction(async (trx) => {
    // Cascade to work orders
    const workOrders = await trx('work_orders').where({ tender_id: id }).whereNull('deleted_at').select('id');
    const woIds = workOrders.map((wo) => wo.id);

    if (woIds.length) {
      await trx('bills').whereIn('work_order_id', woIds).whereNull('deleted_at').update({ deleted_at: now, updated_at: now });
      await trx('invoices').whereIn('work_order_id', woIds).whereNull('deleted_at').update({ deleted_at: now, updated_at: now });
      await trx('notes').whereIn('entity_id', woIds).where('entity_type', 'work_order').whereNull('deleted_at').update({ deleted_at: now, updated_at: now });
      await trx('work_orders').whereIn('id', woIds).update({ deleted_at: now, updated_at: now });
    }

    // Cascade bills/invoices/notes directly under this tender
    await trx('bills').where({ tender_id: id }).whereNull('deleted_at').update({ deleted_at: now, updated_at: now });
    await trx('invoices').where({ tender_id: id }).whereNull('deleted_at').update({ deleted_at: now, updated_at: now });
    await trx('tender_documents').where({ tender_id: id }).update({ deleted_at: now });
    await trx('notes').where({ entity_type: 'tender', entity_id: id }).whereNull('deleted_at').update({ deleted_at: now, updated_at: now });

    await softDelete(trx, "tenders", id);
    await audit.log(trx, {
      table_name: "tenders",
      record_id: id,
      action: "SOFT_DELETE",
      changed_by: actorId,
      old_values: {
        id,
        tender_id: existing.tender_id,
        status: existing.status,
      },
      request_id: requestId,
      ip_address: ip,
    });
  });
}

async function getSummary(id) {
  await getById(id); // 404 if not found

  const { rows } = await db.raw(
    `
    SELECT
      t.id,
      t.tender_value,
      t.bid_value,
      COALESCE(SUM(b.total_amount) FILTER (WHERE b.deleted_at IS NULL), 0)       AS total_billed,
      COALESCE(SUM(i.gross_amount) FILTER (WHERE i.deleted_at IS NULL), 0)       AS total_invoiced,
      COALESCE(SUM(i.amount_received) FILTER (WHERE i.deleted_at IS NULL), 0)    AS total_received,
      COALESCE(SUM(b.total_amount) FILTER (WHERE b.status = 'paid' AND b.deleted_at IS NULL), 0) AS total_paid,
      t.bid_value - COALESCE(SUM(b.total_amount) FILTER (WHERE b.deleted_at IS NULL), 0) AS estimated_margin
    FROM tenders t
    LEFT JOIN bills b ON b.tender_id = t.id
    LEFT JOIN invoices i ON i.tender_id = t.id
    WHERE t.id = ?
    GROUP BY t.id, t.tender_value, t.bid_value
  `,
    [id],
  );

  const financials = rows[0];
  return financials;
}

module.exports = {
  list,
  getById,
  getByTenderId,
  create,
  update,
  remove,
  getSummary,
};
