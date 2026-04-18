'use strict';

const db = require('../../config/db');
const { withActive } = require('../../utils/dbHelpers');

/**
 * Computes cost for a single attendance record given rate snapshots.
 * @param {string} status - present | half_day | absent | leave
 * @param {number} daily_rate - snapshot daily rate
 * @param {number|null} overtime_hours
 * @param {number|null} hourly_rate - snapshot hourly rate (labourers only)
 * @param {number} ot_multiplier - snapshot OT multiplier (labourers only)
 * @returns {number}
 */
function computeCost(status, daily_rate, overtime_hours, hourly_rate, ot_multiplier) {
  const dr = daily_rate || 0;
  let cost = 0;
  if (status === 'present')  cost = dr;
  if (status === 'half_day') cost = dr * 0.5;
  // absent and leave contribute 0 day cost

  if (overtime_hours && hourly_rate) {
    cost += parseFloat(overtime_hours) * (hourly_rate || 0) * (ot_multiplier || 1.5);
  }
  return Math.round(cost * 100) / 100; // round to 2 decimal places
}

/**
 * Returns an attendance sheet: all active people of the given type, merged with attendance for the date.
 * Includes rate snapshots and computed_cost if the record was already saved.
 */
async function getSheet(date, person_type) {
  const table = person_type === 'employee' ? 'employees' : 'labourers';
  const codeField = person_type === 'employee' ? 'employee_code' : 'labourer_code';

  const people = await withActive(db(table))
    .where({ is_active: true })
    .select('id', 'full_name', codeField)
    .orderBy('full_name');

  const records = await db('attendance')
    .where({ attendance_date: date, person_type })
    .select(
      'id', 'person_id', 'status', 'check_in', 'check_out', 'overtime_hours', 'remarks',
      'daily_rate_snapshot', 'hourly_rate_snapshot', 'ot_multiplier_snapshot', 'computed_cost'
    );

  const attMap = {};
  records.forEach((r) => { attMap[r.person_id] = r; });

  // Trim PostgreSQL TIME values to HH:MM so round-tripped values pass schema validation
  const trimTime = (t) => (t ? t.slice(0, 5) : null);

  return people.map((p) => ({
    person_id: p.id,
    person_name: p.full_name,
    person_code: p[codeField],
    attendance_id: attMap[p.id]?.id || null,
    status: attMap[p.id]?.status || null,
    check_in: trimTime(attMap[p.id]?.check_in),
    check_out: trimTime(attMap[p.id]?.check_out),
    overtime_hours: attMap[p.id]?.overtime_hours || null,
    remarks: attMap[p.id]?.remarks || null,
    daily_rate_snapshot: attMap[p.id]?.daily_rate_snapshot || null,
    hourly_rate_snapshot: attMap[p.id]?.hourly_rate_snapshot || null,
    ot_multiplier_snapshot: attMap[p.id]?.ot_multiplier_snapshot || null,
    computed_cost: attMap[p.id]?.computed_cost || null,
  }));
}

/**
 * Upsert bulk attendance records for a given date and person type.
 * Snapshots current rates and computes cost at write time so that
 * future rate changes do not affect historical records.
 */
async function bulkUpsert(date, person_type, records, actorId) {
  const table = person_type === 'employee' ? 'employees' : 'labourers';
  const personIds = [...new Set(records.map(r => r.person_id))];

  // Fetch current rates in one query — snapshot taken at this moment
  const rateFields = person_type === 'employee'
    ? ['id', 'daily_rate', 'monthly_salary']
    : ['id', 'daily_rate', 'hourly_rate', 'ot_multiplier'];

  const people = await db(table).whereIn('id', personIds).select(rateFields);
  const rateMap = {};
  people.forEach(p => { rateMap[p.id] = p; });

  await db.transaction(async (trx) => {
    for (const r of records) {
      const person = rateMap[r.person_id] || {};

      // Resolve daily rate — employees may only have monthly_salary
      let daily_rate_snapshot = person.daily_rate ? parseFloat(person.daily_rate) : null;
      if (!daily_rate_snapshot && person.monthly_salary) {
        // Standard Indian payroll: 26 paid working days per month
        daily_rate_snapshot = Math.round((parseFloat(person.monthly_salary) / 26) * 100) / 100;
      }

      const hourly_rate_snapshot = person_type === 'labourer' && person.hourly_rate
        ? parseFloat(person.hourly_rate)
        : null;
      const ot_multiplier_snapshot = person_type === 'labourer'
        ? (parseFloat(person.ot_multiplier) || 1.5)
        : null;

      // Use client-provided override when it is explicitly a number; auto-compute otherwise
      const computed_cost = typeof r.computed_cost === 'number'
        ? r.computed_cost
        : computeCost(r.status, daily_rate_snapshot, r.overtime_hours, hourly_rate_snapshot, ot_multiplier_snapshot);

      await trx.raw(
        `INSERT INTO attendance
           (attendance_date, person_type, person_id, status, check_in, check_out, overtime_hours, remarks, recorded_by,
            daily_rate_snapshot, hourly_rate_snapshot, ot_multiplier_snapshot, computed_cost, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
         ON CONFLICT (attendance_date, person_type, person_id)
         DO UPDATE SET
           status = EXCLUDED.status,
           check_in = EXCLUDED.check_in,
           check_out = EXCLUDED.check_out,
           overtime_hours = EXCLUDED.overtime_hours,
           remarks = EXCLUDED.remarks,
           recorded_by = EXCLUDED.recorded_by,
           daily_rate_snapshot = EXCLUDED.daily_rate_snapshot,
           hourly_rate_snapshot = EXCLUDED.hourly_rate_snapshot,
           ot_multiplier_snapshot = EXCLUDED.ot_multiplier_snapshot,
           computed_cost = EXCLUDED.computed_cost,
           updated_at = NOW()`,
        [
          date, person_type, r.person_id, r.status,
          r.check_in || null, r.check_out || null,
          r.overtime_hours || null, r.remarks || null,
          actorId,
          daily_rate_snapshot,
          hourly_rate_snapshot,
          ot_multiplier_snapshot,
          computed_cost != null ? computed_cost : null,
        ]
      );
    }
  });
}

/**
 * Monthly attendance summary for one person.
 * Costs are summed from stored computed_cost (historical snapshot values),
 * not re-derived from current rates.
 */
async function monthlySummary(person_id, person_type, year, month) {
  const rows = await db('attendance')
    .where({ person_id, person_type })
    .whereRaw('EXTRACT(YEAR FROM attendance_date) = ?', [year])
    .whereRaw('EXTRACT(MONTH FROM attendance_date) = ?', [month])
    .select(
      'attendance_date', 'status', 'check_in', 'check_out', 'overtime_hours', 'remarks',
      'daily_rate_snapshot', 'hourly_rate_snapshot', 'ot_multiplier_snapshot', 'computed_cost'
    )
    .orderBy('attendance_date');

  const counts = { present: 0, absent: 0, half_day: 0, leave: 0 };
  rows.forEach((r) => { if (counts[r.status] !== undefined) counts[r.status]++; });

  const total_computed_cost = rows.reduce((s, r) => s + (parseFloat(r.computed_cost) || 0), 0);
  const total_ot_hours = rows.reduce((s, r) => s + (parseFloat(r.overtime_hours) || 0), 0);

  // wage_cost is based entirely on stored snapshots — immune to rate changes
  const wage_cost = {
    total_cost: Math.round(total_computed_cost * 100) / 100,
    total_ot_hours,
  };

  return { records: rows, summary: counts, wage_cost };
}

module.exports = { getSheet, bulkUpsert, monthlySummary };
