'use strict';

const db = require('../../config/db');
const redis = require('../../config/redis');

const CACHE_TTL = 300; // 5 minutes

async function cacheGet(key) {
  try {
    const val = await redis.get(key);
    return val ? JSON.parse(val) : null;
  } catch { return null; }
}

async function cacheSet(key, data) {
  try {
    await redis.setex(key, CACHE_TTL, JSON.stringify(data));
  } catch { /* non-fatal */ }
}

function dateRange(from, to) {
  const f = from || new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);
  const t = to   || new Date().toISOString().slice(0, 10);
  return { from: f, to: t };
}

// ── Dashboard KPIs ────────────────────────────────────────────────────────────
async function getDashboardKpis() {
  const cacheKey = 'insights:dashboard:kpis';
  const cached = await cacheGet(cacheKey);
  if (cached) return cached;

  const today = new Date().toISOString().slice(0, 10);

  const [
    activeTenders,
    pendingBills,
    outstandingInvoices,
    todayLabour,
    lowStockItems,
    expiringInsurance,
  ] = await Promise.all([
    // Active tenders (not done/cancelled)
    db('tenders').whereNull('deleted_at')
      .whereIn('status', ['enquiry', 'pre_bid', 'bidding', 'under_evaluation'])
      .count('id as count').first(),

    // Bills awaiting approval
    db('bills').whereNull('deleted_at').where('status', 'pending')
      .select(db.raw('COUNT(*)::int as count, COALESCE(SUM(total_amount),0)::float as total'))
      .first(),

    // Outstanding invoices (billed but not fully collected)
    db('invoices').whereNull('deleted_at')
      .whereIn('status', ['submitted', 'approved', 'partially_paid', 'overdue'])
      .select(db.raw('COUNT(*)::int as count, COALESCE(SUM(net_payable - amount_received),0)::float as total'))
      .first(),

    // Today's marked attendance
    db('attendance').where('attendance_date', today)
      .select(db.raw(
        'COUNT(*) FILTER (WHERE status = \'present\')::int as present, ' +
        'COUNT(*) FILTER (WHERE status = \'absent\')::int  as absent, ' +
        'COUNT(*)::int as total, ' +
        'COALESCE(SUM(computed_cost),0)::float as total_cost'
      )).first(),

    // Low-stock items
    db('stock_items').whereNull('deleted_at').where('is_active', true)
      .whereRaw('current_stock < reorder_level AND reorder_level > 0')
      .count('id as count').first(),

    // Hardware insurance expiring within 30 days
    db('hardware_tools').whereNull('deleted_at')
      .whereNotNull('insurance_expiry_date')
      .where('insurance_expiry_date', '<=', db.raw("CURRENT_DATE + INTERVAL '30 days'"))
      .where('insurance_expiry_date', '>=', db.raw('CURRENT_DATE'))
      .count('id as count').first(),
  ]);

  const data = {
    activeTenders:      parseInt(activeTenders?.count  || 0),
    pendingBills:       { count: pendingBills?.count || 0,  total: pendingBills?.total || 0 },
    outstandingInvoices:{ count: outstandingInvoices?.count || 0, total: outstandingInvoices?.total || 0 },
    todayLabour:        {
      present:   todayLabour?.present   || 0,
      absent:    todayLabour?.absent    || 0,
      total:     todayLabour?.total     || 0,
      totalCost: todayLabour?.total_cost || 0,
    },
    lowStockItems:      parseInt(lowStockItems?.count  || 0),
    expiringInsurance:  parseInt(expiringInsurance?.count || 0),
  };

  await cacheSet(cacheKey, data);
  return data;
}

// ── Tender pipeline ───────────────────────────────────────────────────────────
async function getTenderPipeline() {
  const cacheKey = 'insights:tender-pipeline';
  const cached = await cacheGet(cacheKey);
  if (cached) return cached;

  const [pipeline, winRate, recentWon, recentLost] = await Promise.all([
    // Try MV first, fallback to live query
    db.raw(`
      SELECT status, count, total_tender_value, total_bid_value, avg_bid_value, won_count, lost_count
      FROM mv_tender_pipeline
      ORDER BY count DESC
    `).then(r => r.rows).catch(() =>
      db('tenders').whereNull('deleted_at')
        .select(db.raw('status, COUNT(*)::int as count, COALESCE(SUM(tender_value),0)::float as total_tender_value, COALESCE(SUM(bid_value),0)::float as total_bid_value'))
        .groupBy('status').orderBy('count', 'desc')
    ),

    // Overall win/loss rate
    db('tenders').whereNull('deleted_at')
      .whereNotNull('is_won')
      .select(db.raw(
        'COUNT(*)::int as total, ' +
        'COUNT(*) FILTER (WHERE is_won = true)::int as won, ' +
        'COUNT(*) FILTER (WHERE is_won = false)::int as lost'
      )).first(),

    // Recently won (last 5)
    db('tenders').whereNull('deleted_at').where('is_won', true)
      .select('tender_ref', 'title', 'bid_value', 'result_date', 'authority_name')
      .orderBy('result_date', 'desc').limit(5),

    // Recently lost (last 5)
    db('tenders').whereNull('deleted_at').where('is_won', false)
      .select('tender_ref', 'title', 'bid_value', 'result_date', 'allotted_to_company', 'allotted_value')
      .orderBy('result_date', 'desc').limit(5),
  ]);

  const data = { pipeline, winRate, recentWon, recentLost };
  await cacheSet(cacheKey, data);
  return data;
}

// ── Stock valuation ───────────────────────────────────────────────────────────
async function getStockValuation() {
  const cacheKey = 'insights:stock-valuation';
  const cached = await cacheGet(cacheKey);
  if (cached) return cached;

  const [items, summary, byCategory] = await Promise.all([
    db.raw(`
      SELECT id, item_code, name, category, unit, current_stock, unit_cost, stock_value,
             is_low_stock, preferred_vendor_name, reorder_level
      FROM mv_stock_valuation
      ORDER BY stock_value DESC
      LIMIT 50
    `).then(r => r.rows).catch(() =>
      db('stock_items').whereNull('deleted_at').where('is_active', true)
        .select('id', 'item_code', 'name', 'category', 'unit', 'current_stock', 'unit_cost', 'reorder_level')
        .select(db.raw('(current_stock * unit_cost)::float as stock_value'))
        .select(db.raw('current_stock < reorder_level AND reorder_level > 0 as is_low_stock'))
        .orderBy('stock_value', 'desc').limit(50)
    ),

    // Total valuation summary
    db('stock_items').whereNull('deleted_at').where('is_active', true)
      .select(db.raw(
        'COUNT(*)::int as total_items, ' +
        'COALESCE(SUM(current_stock * unit_cost),0)::float as total_value, ' +
        'COUNT(*) FILTER (WHERE current_stock < reorder_level AND reorder_level > 0)::int as low_stock_count'
      )).first(),

    // By category
    db('stock_items').whereNull('deleted_at').where('is_active', true)
      .select(db.raw(
        'category, COUNT(*)::int as item_count, ' +
        'COALESCE(SUM(current_stock * unit_cost),0)::float as category_value'
      ))
      .groupBy('category').orderBy('category_value', 'desc'),
  ]);

  const data = { items, summary, byCategory };
  await cacheSet(cacheKey, data);
  return data;
}

// ── Vendor spend ──────────────────────────────────────────────────────────────
async function getVendorSpend(from, to) {
  const { from: f, to: t } = dateRange(from, to);
  const cacheKey = `insights:vendor-spend:${f}:${t}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return cached;

  const [topVendors, byCategory, monthly] = await Promise.all([
    // Top vendors by spend in date range
    db('bills').whereNull('deleted_at')
      .where('bill_date', '>=', f).where('bill_date', '<=', t)
      .select(db.raw(
        'vendor_name, COUNT(*)::int as bill_count, ' +
        'COALESCE(SUM(total_amount),0)::float as total_spend, ' +
        'COALESCE(SUM(total_amount) FILTER (WHERE status = \'paid\'),0)::float as paid_spend'
      ))
      .groupBy('vendor_name').orderBy('total_spend', 'desc').limit(15),

    // Spend by category
    db('bills').whereNull('deleted_at')
      .where('bill_date', '>=', f).where('bill_date', '<=', t)
      .select(db.raw('category, COALESCE(SUM(total_amount),0)::float as total'))
      .groupBy('category').orderBy('total', 'desc'),

    // Monthly spend trend
    db('bills').whereNull('deleted_at')
      .where('bill_date', '>=', f).where('bill_date', '<=', t)
      .select(db.raw(
        "TO_CHAR(bill_date,'YYYY-MM') as month, " +
        'COALESCE(SUM(total_amount),0)::float as total'
      ))
      .groupBy(db.raw("TO_CHAR(bill_date,'YYYY-MM')")).orderBy('month'),
  ]);

  const data = { range: { from: f, to: t }, topVendors, byCategory, monthly };
  await cacheSet(cacheKey, data);
  return data;
}

// ── Finance insights (existing, with caching) ─────────────────────────────────
async function getFinanceInsights(from, to) {
  const { from: f, to: t } = dateRange(from, to);
  const cacheKey = `insights:finance:${f}:${t}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return cached;

  const [billsByStatus, billsByCategory, invoicesByStatus, billsTrend, invoicesTrend, topVendors] = await Promise.all([
    db('bills').whereNull('deleted_at')
      .where('bill_date', '>=', f).where('bill_date', '<=', t)
      .select(db.raw('status, COUNT(*)::int as count, COALESCE(SUM(total_amount),0)::float as total'))
      .groupBy('status'),

    db('bills').whereNull('deleted_at')
      .where('bill_date', '>=', f).where('bill_date', '<=', t)
      .select(db.raw('category, COUNT(*)::int as count, COALESCE(SUM(total_amount),0)::float as total'))
      .groupBy('category').orderBy('total', 'desc'),

    db('invoices').whereNull('deleted_at')
      .where('invoice_date', '>=', f).where('invoice_date', '<=', t)
      .select(db.raw(
        'status, COUNT(*)::int as count, ' +
        'COALESCE(SUM(gross_amount),0)::float as gross, ' +
        'COALESCE(SUM(net_payable),0)::float as net, ' +
        'COALESCE(SUM(amount_received),0)::float as received'
      )).groupBy('status'),

    db('bills').whereNull('deleted_at')
      .where('bill_date', '>=', f).where('bill_date', '<=', t)
      .select(db.raw(
        "TO_CHAR(bill_date,'YYYY-MM') as month, COUNT(*)::int as count, COALESCE(SUM(total_amount),0)::float as total"
      ))
      .groupBy(db.raw("TO_CHAR(bill_date,'YYYY-MM')")).orderBy('month'),

    db('invoices').whereNull('deleted_at')
      .where('invoice_date', '>=', f).where('invoice_date', '<=', t)
      .select(db.raw(
        "TO_CHAR(invoice_date,'YYYY-MM') as month, COUNT(*)::int as count, " +
        'COALESCE(SUM(net_payable),0)::float as net, COALESCE(SUM(amount_received),0)::float as received'
      ))
      .groupBy(db.raw("TO_CHAR(invoice_date,'YYYY-MM')")).orderBy('month'),

    db('bills').whereNull('deleted_at')
      .where('bill_date', '>=', f).where('bill_date', '<=', t)
      .select(db.raw('vendor_name, COUNT(*)::int as bill_count, COALESCE(SUM(total_amount),0)::float as total'))
      .groupBy('vendor_name').orderBy('total', 'desc').limit(10),
  ]);

  const data = { range: { from: f, to: t }, billsByStatus, billsByCategory, invoicesByStatus, billsTrend, invoicesTrend, topVendors };
  await cacheSet(cacheKey, data);
  return data;
}

// ── Attendance insights (existing, with caching) ──────────────────────────────
async function getAttendanceInsights(from, to, personType) {
  const { from: f, to: t } = dateRange(from, to);
  const cacheKey = `insights:attendance:${f}:${t}:${personType || 'all'}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return cached;

  let qb = db('attendance').where('attendance_date', '>=', f).where('attendance_date', '<=', t);
  if (personType) qb = qb.where('person_type', personType);

  const [statsByType, dailyTrend, topAbsent, dailyCostTrend, costByType, topCostRaw] = await Promise.all([
    qb.clone().select(db.raw('person_type, status, COUNT(*)::int as count')).groupBy('person_type', 'status').orderBy(['person_type', 'status']),
    qb.clone().select(db.raw('attendance_date::text, person_type, status, COUNT(*)::int as count')).groupBy('attendance_date', 'person_type', 'status').orderBy('attendance_date'),
    qb.clone().where('status', 'absent').select(db.raw('person_id, person_type, COUNT(*)::int as absent_days')).groupBy('person_id', 'person_type').orderBy('absent_days', 'desc').limit(10),
    qb.clone().select(db.raw("attendance_date::text, person_type, COALESCE(SUM(computed_cost),0)::float as total_cost, COALESCE(SUM(overtime_hours),0)::float as total_ot_hours")).groupBy('attendance_date', 'person_type').orderBy('attendance_date'),
    qb.clone().select(db.raw("person_type, COALESCE(SUM(computed_cost),0)::float as total_cost, COALESCE(SUM(overtime_hours),0)::float as total_ot_hours, COUNT(*)::int as record_count")).groupBy('person_type').orderBy('person_type'),
    qb.clone().whereNotNull('computed_cost').select(db.raw("person_id, person_type, COALESCE(SUM(computed_cost),0)::float as total_cost, COALESCE(SUM(overtime_hours),0)::float as total_ot_hours, COUNT(*)::int as days_present")).groupBy('person_id', 'person_type').orderBy('total_cost', 'desc').limit(10),
  ]);

  const allEmployeeIds = [...new Set([...topAbsent.filter(r => r.person_type === 'employee').map(r => r.person_id), ...topCostRaw.filter(r => r.person_type === 'employee').map(r => r.person_id)])];
  const allLabourerIds = [...new Set([...topAbsent.filter(r => r.person_type === 'labourer').map(r => r.person_id), ...topCostRaw.filter(r => r.person_type === 'labourer').map(r => r.person_id)])];

  const [empNames, labNames] = await Promise.all([
    allEmployeeIds.length ? db('employees').whereIn('id', allEmployeeIds).select('id', 'full_name') : [],
    allLabourerIds.length ? db('labourers').whereIn('id', allLabourerIds).select('id', 'full_name') : [],
  ]);

  const nameMap = {};
  [...empNames, ...labNames].forEach(p => { nameMap[p.id] = p.full_name; });
  topAbsent.forEach(r => { r.name = nameMap[r.person_id] || 'Unknown'; });
  const topCost = topCostRaw.map(r => ({ ...r, name: nameMap[r.person_id] || 'Unknown' }));

  const data = { range: { from: f, to: t }, statsByType, dailyTrend, dailyCostTrend, costByType, topAbsent, topCost };
  await cacheSet(cacheKey, data);
  return data;
}

// ── Users insights (existing, with caching) ───────────────────────────────────
async function getUsersInsights() {
  const cacheKey = 'insights:users';
  const cached = await cacheGet(cacheKey);
  if (cached) return cached;

  const [roleStats, recentLogins, totals, registrationTrend] = await Promise.all([
    db('users').whereNull('deleted_at').select(db.raw('role, is_active, COUNT(*)::int as count')).groupBy('role', 'is_active').orderBy('role'),
    db('users').whereNull('deleted_at').whereNotNull('last_login_at').select('id', 'full_name', 'role', 'last_login_at', 'is_active').orderBy('last_login_at', 'desc').limit(10),
    db('users').whereNull('deleted_at').select(db.raw('COUNT(*)::int as total, COUNT(*) FILTER (WHERE is_active)::int as active')).first(),
    db('users').whereNull('deleted_at').where('created_at', '>=', db.raw("NOW() - INTERVAL '12 months'")).select(db.raw("TO_CHAR(created_at,'YYYY-MM') as month, COUNT(*)::int as count")).groupBy(db.raw("TO_CHAR(created_at,'YYYY-MM')")).orderBy('month'),
  ]);

  const data = { roleStats, recentLogins, totals: totals[0] || totals, registrationTrend };
  await cacheSet(cacheKey, data);
  return data;
}

async function invalidateFinanceCache() {
  try {
    const keys = await redis.keys('insights:finance:*');
    if (keys.length) await redis.del(...keys);
    await redis.del('insights:dashboard:kpis');
  } catch { /* non-fatal */ }
}

module.exports = {
  getDashboardKpis,
  getTenderPipeline,
  getStockValuation,
  getVendorSpend,
  getFinanceInsights,
  getAttendanceInsights,
  getUsersInsights,
  invalidateFinanceCache,
};
