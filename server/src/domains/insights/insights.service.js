'use strict';

const db = require('../../config/db');

function dateRange(from, to) {
  const f = from || new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);
  const t = to || new Date().toISOString().slice(0, 10);
  return { from: f, to: t };
}

async function getFinanceInsights(from, to) {
  const { from: f, to: t } = dateRange(from, to);

  const [
    billsByStatus,
    billsByCategory,
    invoicesByStatus,
    billsTrend,
    invoicesTrend,
    topVendors,
  ] = await Promise.all([
    // Bills by status
    db('bills')
      .whereNull('deleted_at')
      .where('bill_date', '>=', f).where('bill_date', '<=', t)
      .select(db.raw('status, COUNT(*)::int as count, COALESCE(SUM(total_amount),0)::float as total'))
      .groupBy('status'),

    // Bills by category
    db('bills')
      .whereNull('deleted_at')
      .where('bill_date', '>=', f).where('bill_date', '<=', t)
      .select(db.raw('category, COUNT(*)::int as count, COALESCE(SUM(total_amount),0)::float as total'))
      .groupBy('category')
      .orderBy('total', 'desc'),

    // Invoices by status
    db('invoices')
      .whereNull('deleted_at')
      .where('invoice_date', '>=', f).where('invoice_date', '<=', t)
      .select(db.raw(
        'status, COUNT(*)::int as count, ' +
        'COALESCE(SUM(gross_amount),0)::float as gross, ' +
        'COALESCE(SUM(net_payable),0)::float as net, ' +
        'COALESCE(SUM(amount_received),0)::float as received'
      ))
      .groupBy('status'),

    // Bills monthly trend
    db('bills')
      .whereNull('deleted_at')
      .where('bill_date', '>=', f).where('bill_date', '<=', t)
      .select(db.raw(
        "TO_CHAR(bill_date, 'YYYY-MM') as month, " +
        'COUNT(*)::int as count, ' +
        'COALESCE(SUM(total_amount),0)::float as total'
      ))
      .groupBy(db.raw("TO_CHAR(bill_date, 'YYYY-MM')"))
      .orderBy('month'),

    // Invoices monthly trend
    db('invoices')
      .whereNull('deleted_at')
      .where('invoice_date', '>=', f).where('invoice_date', '<=', t)
      .select(db.raw(
        "TO_CHAR(invoice_date, 'YYYY-MM') as month, " +
        'COUNT(*)::int as count, ' +
        'COALESCE(SUM(net_payable),0)::float as net, ' +
        'COALESCE(SUM(amount_received),0)::float as received'
      ))
      .groupBy(db.raw("TO_CHAR(invoice_date, 'YYYY-MM')"))
      .orderBy('month'),

    // Top vendors by spend
    db('bills')
      .whereNull('deleted_at')
      .where('bill_date', '>=', f).where('bill_date', '<=', t)
      .select(db.raw(
        'vendor_name, COUNT(*)::int as bill_count, ' +
        'COALESCE(SUM(total_amount),0)::float as total'
      ))
      .groupBy('vendor_name')
      .orderBy('total', 'desc')
      .limit(10),
  ]);

  return {
    range: { from: f, to: t },
    billsByStatus,
    billsByCategory,
    invoicesByStatus,
    billsTrend,
    invoicesTrend,
    topVendors,
  };
}

async function getAttendanceInsights(from, to, personType) {
  const { from: f, to: t } = dateRange(from, to);

  let qb = db('attendance')
    .where('attendance_date', '>=', f)
    .where('attendance_date', '<=', t);

  if (personType) qb = qb.where('person_type', personType);

  const [statsByType, dailyTrend, topAbsent, dailyCostTrend, costByType, topCostRaw] = await Promise.all([
    qb.clone()
      .select(db.raw('person_type, status, COUNT(*)::int as count'))
      .groupBy('person_type', 'status')
      .orderBy(['person_type', 'status']),

    qb.clone()
      .select(db.raw('attendance_date::text, person_type, status, COUNT(*)::int as count'))
      .groupBy('attendance_date', 'person_type', 'status')
      .orderBy('attendance_date'),

    qb.clone()
      .where('status', 'absent')
      .select(db.raw('person_id, person_type, COUNT(*)::int as absent_days'))
      .groupBy('person_id', 'person_type')
      .orderBy('absent_days', 'desc')
      .limit(10),

    qb.clone()
      .select(db.raw(
        'attendance_date::text, person_type, ' +
        'COALESCE(SUM(computed_cost),0)::float as total_cost, ' +
        'COALESCE(SUM(overtime_hours),0)::float as total_ot_hours'
      ))
      .groupBy('attendance_date', 'person_type')
      .orderBy('attendance_date'),

    qb.clone()
      .select(db.raw(
        'person_type, ' +
        'COALESCE(SUM(computed_cost),0)::float as total_cost, ' +
        'COALESCE(SUM(overtime_hours),0)::float as total_ot_hours, ' +
        'COUNT(*)::int as record_count'
      ))
      .groupBy('person_type')
      .orderBy('person_type'),

    qb.clone()
      .whereNotNull('computed_cost')
      .select(db.raw(
        'person_id, person_type, ' +
        'COALESCE(SUM(computed_cost),0)::float as total_cost, ' +
        'COALESCE(SUM(overtime_hours),0)::float as total_ot_hours, ' +
        'COUNT(*)::int as days_present'
      ))
      .groupBy('person_id', 'person_type')
      .orderBy('total_cost', 'desc')
      .limit(10),
  ]);

  // Enrich topAbsent + topCost with names in one batch
  const allEmployeeIds = [...new Set([
    ...topAbsent.filter(r => r.person_type === 'employee').map(r => r.person_id),
    ...topCostRaw.filter(r => r.person_type === 'employee').map(r => r.person_id),
  ])];
  const allLabourerIds = [...new Set([
    ...topAbsent.filter(r => r.person_type === 'labourer').map(r => r.person_id),
    ...topCostRaw.filter(r => r.person_type === 'labourer').map(r => r.person_id),
  ])];

  const [empNames, labNames] = await Promise.all([
    allEmployeeIds.length ? db('employees').whereIn('id', allEmployeeIds).select('id', 'full_name') : [],
    allLabourerIds.length ? db('labourers').whereIn('id', allLabourerIds).select('id', 'full_name') : [],
  ]);

  const nameMap = {};
  [...empNames, ...labNames].forEach(p => { nameMap[p.id] = p.full_name; });
  topAbsent.forEach(r => { r.name = nameMap[r.person_id] || 'Unknown'; });
  const topCost = topCostRaw.map(r => ({ ...r, name: nameMap[r.person_id] || 'Unknown' }));

  return { range: { from: f, to: t }, statsByType, dailyTrend, dailyCostTrend, costByType, topAbsent, topCost };
}

async function getUsersInsights() {
  const [roleStats, recentLogins, totals, registrationTrend] = await Promise.all([
    db('users')
      .whereNull('deleted_at')
      .select(db.raw('role, is_active, COUNT(*)::int as count'))
      .groupBy('role', 'is_active')
      .orderBy('role'),

    db('users')
      .whereNull('deleted_at')
      .whereNotNull('last_login_at')
      .select('id', 'full_name', 'role', 'last_login_at', 'is_active')
      .orderBy('last_login_at', 'desc')
      .limit(10),

    db('users')
      .whereNull('deleted_at')
      .select(db.raw('COUNT(*)::int as total, COUNT(*) FILTER (WHERE is_active)::int as active')),

    // Registration trend — last 12 months
    db('users')
      .whereNull('deleted_at')
      .where('created_at', '>=', db.raw("NOW() - INTERVAL '12 months'"))
      .select(db.raw("TO_CHAR(created_at, 'YYYY-MM') as month, COUNT(*)::int as count"))
      .groupBy(db.raw("TO_CHAR(created_at, 'YYYY-MM')"))
      .orderBy('month'),
  ]);

  return { roleStats, recentLogins, totals: totals[0], registrationTrend };
}

module.exports = { getFinanceInsights, getAttendanceInsights, getUsersInsights };
