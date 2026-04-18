'use strict';

const Joi = require('joi');

const addressFields = {
  line1: Joi.string().max(255),
  line2: Joi.string().max(255).allow('', null),
  city: Joi.string().max(100),
  state: Joi.string().max(100),
  pincode: Joi.string().pattern(/^\d{6}$/).messages({ 'string.pattern.base': 'Pincode must be 6 digits' }),
};

const create = Joi.object({
  username: Joi.string().alphanum().min(3).max(50).required(),
  email: Joi.string().email().lowercase().trim().required(),
  password: Joi.string().min(8).required(),
  role: Joi.string().valid('admin', 'manager', 'engineer', 'accountant', 'viewer').required(),
  full_name: Joi.string().max(255).required(),
  date_of_birth: Joi.date().iso().max('now'),
  gender: Joi.string().valid('male', 'female', 'other', 'prefer_not_to_say'),
  blood_group: Joi.string().max(5),
  aadhar_number: Joi.string().pattern(/^\d{12}$/).messages({ 'string.pattern.base': 'Aadhar must be 12 digits' }),
  pan_number: Joi.string().pattern(/^[A-Z]{5}\d{4}[A-Z]$/).uppercase().messages({ 'string.pattern.base': 'Invalid PAN format' }),
  phone: Joi.string().pattern(/^\+?\d{10,15}$/).required(),
  alternate_phone: Joi.string().pattern(/^\+?\d{10,15}$/).allow('', null),
  curr_address_line1: addressFields.line1,
  curr_address_line2: addressFields.line2,
  curr_address_city: addressFields.city,
  curr_address_state: addressFields.state,
  curr_address_pincode: addressFields.pincode,
  perm_address_line1: addressFields.line1,
  perm_address_line2: addressFields.line2,
  perm_address_city: addressFields.city,
  perm_address_state: addressFields.state,
  perm_address_pincode: addressFields.pincode,
  is_perm_same_as_curr: Joi.boolean(),
  emergency_contact_name: Joi.string().max(255),
  emergency_contact_phone: Joi.string().pattern(/^\+?\d{10,15}$/),
  emergency_contact_relation: Joi.string().max(100),
});

const update = create.fork(
  ['username', 'email', 'password', 'role', 'full_name', 'phone'],
  (f) => f.optional()
).append({
  is_active: Joi.boolean(),
});

const listQuery = Joi.object({
  page: Joi.number().integer().min(1),
  limit: Joi.number().integer().min(1).max(100),
  role: Joi.string().valid('admin', 'manager', 'engineer', 'accountant', 'viewer'),
  is_active: Joi.boolean(),
  search: Joi.string().max(100),
});

module.exports = { create, update, listQuery };
