'use strict';

exports.up = async (knex) => {
  // ── mv_tender_financials ────────────────────────────────────────────────────
  await knex.raw(`
    CREATE MATERIALIZED VIEW mv_tender_financials AS
    SELECT
      t.id                                                            AS tender_id,
      t.tender_ref,
      t.tender_id                                                     AS tender_code,
      t.title,
      t.status,
      t.category,
      t.authority_name,
      t.tender_value,
      t.bid_value,
      COALESCE(inv.total_invoiced,   0)                               AS total_invoiced,
      COALESCE(inv.net_payable,      0)                               AS net_payable,
      COALESCE(inv.amount_received,  0)                               AS amount_received,
      COALESCE(bill.total_billed,    0)                               AS total_billed,
      COALESCE(bill.total_paid,      0)                               AS total_paid_out,
      COALESCE(inv.amount_received,  0) - COALESCE(bill.total_paid, 0) AS margin
    FROM tenders t
    LEFT JOIN (
      SELECT tender_id,
             SUM(gross_amount)    AS total_invoiced,
             SUM(net_payable)     AS net_payable,
             SUM(amount_received) AS amount_received
      FROM invoices WHERE deleted_at IS NULL
      GROUP BY tender_id
    ) inv  ON inv.tender_id  = t.id
    LEFT JOIN (
      SELECT tender_id,
             SUM(total_amount)                                                    AS total_billed,
             SUM(total_amount) FILTER (WHERE status = 'paid')                    AS total_paid
      FROM bills WHERE deleted_at IS NULL
      GROUP BY tender_id
    ) bill ON bill.tender_id = t.id
    WHERE t.deleted_at IS NULL
    WITH NO DATA
  `);
  await knex.raw('CREATE UNIQUE INDEX ON mv_tender_financials (tender_id)');
  await knex.raw('REFRESH MATERIALIZED VIEW mv_tender_financials');

  // ── mv_tender_pipeline ──────────────────────────────────────────────────────
  await knex.raw(`
    CREATE MATERIALIZED VIEW mv_tender_pipeline AS
    SELECT
      status,
      COUNT(*)                                         AS count,
      COALESCE(SUM(tender_value), 0)                   AS total_tender_value,
      COALESCE(SUM(bid_value),    0)                   AS total_bid_value,
      COALESCE(AVG(bid_value) FILTER (WHERE bid_value IS NOT NULL), 0) AS avg_bid_value,
      COUNT(*) FILTER (WHERE is_won = true)            AS won_count,
      COUNT(*) FILTER (WHERE is_won = false)           AS lost_count
    FROM tenders
    WHERE deleted_at IS NULL
    GROUP BY status
    WITH NO DATA
  `);
  await knex.raw('CREATE UNIQUE INDEX ON mv_tender_pipeline (status)');
  await knex.raw('REFRESH MATERIALIZED VIEW mv_tender_pipeline');

  // ── mv_vendor_spend ─────────────────────────────────────────────────────────
  await knex.raw(`
    CREATE MATERIALIZED VIEW mv_vendor_spend AS
    SELECT
      COALESCE(v.id::text, 'manual')                   AS vendor_key,
      b.vendor_name,
      v.vendor_code,
      v.vendor_type,
      COUNT(*)::int                                     AS bill_count,
      COALESCE(SUM(b.total_amount), 0)                  AS total_spend,
      COALESCE(SUM(b.total_amount) FILTER (WHERE b.status = 'paid'), 0) AS paid_spend,
      COALESCE(SUM(b.total_amount) FILTER (WHERE b.status = 'pending'), 0) AS pending_spend,
      MAX(b.bill_date)                                  AS last_bill_date
    FROM bills b
    LEFT JOIN vendors v ON v.id = b.vendor_id
    WHERE b.deleted_at IS NULL
    GROUP BY COALESCE(v.id::text, 'manual'), b.vendor_name, v.vendor_code, v.vendor_type
    WITH NO DATA
  `);
  await knex.raw('CREATE UNIQUE INDEX ON mv_vendor_spend (vendor_key, vendor_name)');
  await knex.raw('REFRESH MATERIALIZED VIEW mv_vendor_spend');

  // ── mv_stock_valuation ──────────────────────────────────────────────────────
  await knex.raw(`
    CREATE MATERIALIZED VIEW mv_stock_valuation AS
    SELECT
      si.id,
      si.item_code,
      si.name,
      si.category,
      si.unit,
      si.current_stock,
      si.unit_cost,
      si.reorder_level,
      (si.current_stock * si.unit_cost)                AS stock_value,
      si.current_stock < si.reorder_level AND si.reorder_level > 0 AS is_low_stock,
      v.name                                            AS preferred_vendor_name
    FROM stock_items si
    LEFT JOIN vendors v ON v.id = si.preferred_vendor_id
    WHERE si.deleted_at IS NULL AND si.is_active = true
    WITH NO DATA
  `);
  await knex.raw('CREATE UNIQUE INDEX ON mv_stock_valuation (id)');
  await knex.raw('REFRESH MATERIALIZED VIEW mv_stock_valuation');

  // ── mv_monthly_attendance_summary ───────────────────────────────────────────
  await knex.raw(`
    CREATE MATERIALIZED VIEW mv_monthly_attendance_summary AS
    SELECT
      TO_CHAR(attendance_date, 'YYYY-MM')              AS month,
      person_type,
      status,
      COUNT(*)::int                                     AS count,
      COALESCE(SUM(computed_cost), 0)                   AS total_cost,
      COALESCE(SUM(overtime_hours), 0)                  AS total_ot_hours
    FROM attendance
    GROUP BY TO_CHAR(attendance_date, 'YYYY-MM'), person_type, status
    WITH NO DATA
  `);
  await knex.raw('CREATE UNIQUE INDEX ON mv_monthly_attendance_summary (month, person_type, status)');
  await knex.raw('REFRESH MATERIALIZED VIEW mv_monthly_attendance_summary');
};

exports.down = async (knex) => {
  await knex.raw('DROP MATERIALIZED VIEW IF EXISTS mv_monthly_attendance_summary');
  await knex.raw('DROP MATERIALIZED VIEW IF EXISTS mv_stock_valuation');
  await knex.raw('DROP MATERIALIZED VIEW IF EXISTS mv_vendor_spend');
  await knex.raw('DROP MATERIALIZED VIEW IF EXISTS mv_tender_pipeline');
  await knex.raw('DROP MATERIALIZED VIEW IF EXISTS mv_tender_financials');
};
