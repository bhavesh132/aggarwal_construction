'use strict';

const bcrypt = require('bcrypt');
const db = require('../../config/db');
const audit = require('../../services/auditLog');
const { withActive, softDelete, stripUndefined } = require('../../utils/dbHelpers');
const { parsePagination, paginationMeta } = require('../../utils/paginate');
const { conflict, notFound } = require('../../utils/errors');

const SAFE_COLUMNS = [
  'id', 'username', 'email', 'role', 'full_name', 'date_of_birth', 'gender',
  'blood_group', 'aadhar_number', 'pan_number', 'phone', 'alternate_phone',
  'curr_address_line1', 'curr_address_line2', 'curr_address_city',
  'curr_address_state', 'curr_address_pincode',
  'perm_address_line1', 'perm_address_line2', 'perm_address_city',
  'perm_address_state', 'perm_address_pincode', 'is_perm_same_as_curr',
  'emergency_contact_name', 'emergency_contact_phone', 'emergency_contact_relation',
  'photo_drive_file_id', 'is_active', 'last_login_at', 'created_at', 'updated_at',
];

async function list(query) {
  const { page, limit, offset } = parsePagination(query);

  let qb = withActive(db('users'), 'users');

  if (query.role) qb = qb.where({ role: query.role });
  if (query.is_active !== undefined) qb = qb.where({ is_active: query.is_active });
  if (query.search) {
    qb = qb.where((b) =>
      b.whereILike('full_name', `%${query.search}%`)
       .orWhereILike('email', `%${query.search}%`)
       .orWhereILike('username', `%${query.search}%`)
    );
  }

  const [{ count }] = await qb.clone().count('users.id as count');
  const data = await qb
    .leftJoin('employees', function () {
      this.on('employees.user_id', '=', 'users.id')
          .andOn(db.raw('"employees"."deleted_at" IS NULL'));
    })
    .select([...SAFE_COLUMNS.map(c => `users.${c}`), 'employees.id as employee_id', 'employees.employee_code'])
    .orderBy('users.full_name')
    .limit(limit)
    .offset(offset);

  return paginationMeta(parseInt(count), page, limit, data);
}

async function getById(id) {
  const user = await withActive(db('users')).where({ id }).select(SAFE_COLUMNS).first();
  if (!user) throw notFound('User not found');
  return user;
}

async function create(payload, actorId, requestId, ip) {
  // Check uniqueness
  const existing = await db('users')
    .where(function () { this.where({ email: payload.email }).orWhere({ username: payload.username }); })
    .whereNull('deleted_at')
    .first();

  if (existing) {
    const field = existing.email === payload.email ? 'email' : 'username';
    throw conflict(`A user with that ${field} already exists`);
  }

  const password_hash = await bcrypt.hash(payload.password, 12);
  const { password: _pw, ...insertData } = payload;

  return db.transaction(async (trx) => {
    const [user] = await trx('users')
      .insert({ ...insertData, password_hash })
      .returning(SAFE_COLUMNS);

    await audit.log(trx, {
      table_name: 'users',
      record_id: user.id,
      action: 'INSERT',
      changed_by: actorId,
      new_values: { ...user, password_hash: undefined },
      request_id: requestId,
      ip_address: ip,
    });

    return user;
  });
}

async function update(id, payload, actorId, requestId, ip) {
  const existing = await getById(id);

  const updates = stripUndefined({
    ...payload,
    password: undefined,
    updated_at: db.fn.now(),
  });

  if (payload.password) {
    updates.password_hash = await bcrypt.hash(payload.password, 12);
  }

  return db.transaction(async (trx) => {
    const [updated] = await trx('users').where({ id }).update(updates).returning(SAFE_COLUMNS);

    await audit.log(trx, {
      table_name: 'users',
      record_id: id,
      action: 'UPDATE',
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

  return db.transaction(async (trx) => {
    await softDelete(trx, 'users', id);

    await audit.log(trx, {
      table_name: 'users',
      record_id: id,
      action: 'SOFT_DELETE',
      changed_by: actorId,
      old_values: { id, email: existing.email, role: existing.role },
      request_id: requestId,
      ip_address: ip,
    });
  });
}

module.exports = { list, getById, create, update, remove };
