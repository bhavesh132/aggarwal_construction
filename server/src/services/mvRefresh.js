'use strict';

const db = require('../config/db');
const logger = require('../config/logger');

const VIEWS = [
  'mv_tender_financials',
  'mv_tender_pipeline',
  'mv_vendor_spend',
  'mv_stock_valuation',
  'mv_monthly_attendance_summary',
];

async function refresh(viewName) {
  try {
    await db.raw(`REFRESH MATERIALIZED VIEW CONCURRENTLY ${viewName}`);
    logger.debug({ view: viewName }, 'MV refreshed');
  } catch (err) {
    logger.error({ err, view: viewName }, 'MV refresh failed');
  }
}

// Fire-and-forget: call without await to avoid blocking the request
function refreshAsync(viewName) {
  refresh(viewName).catch(() => {});
}

async function refreshAll() {
  await Promise.allSettled(VIEWS.map((v) => refresh(v)));
}

module.exports = { refresh, refreshAsync, refreshAll };
