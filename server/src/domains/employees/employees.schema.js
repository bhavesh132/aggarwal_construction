'use strict';

const Joi = require('joi');

const EMPLOYMENT_TYPES = ['full_time', 'part_time', 'contract'];

const create = Joi.object({
  full_name: Joi.string().max(255).required(),
  designation: Joi.string().max(100).required(),
  phone: Joi.string().pattern(/^\+?\d{10,15}$/).required(),
  employment_type: Joi.string().valid(...EMPLOYMENT_TYPES).default('full_time'),
  department: Joi.string().max(100).allow('', null),
  date_of_joining: Joi.date().iso().allow(null),
  monthly_salary: Joi.number().min(0).allow(null),
  daily_rate: Joi.number().min(0).allow(null),
  date_of_birth: Joi.date().iso().max('now').allow(null),
  gender: Joi.string().valid('male', 'female', 'other', 'prefer_not_to_say').allow(null),
  blood_group: Joi.string().max(5).allow('', null),
  aadhar_number: Joi.string().pattern(/^\d{12}$/).allow('', null).messages({ 'string.pattern.base': 'Aadhar must be 12 digits' }),
  pan_number: Joi.string().pattern(/^[A-Z]{5}\d{4}[A-Z]$/).uppercase().allow('', null).messages({ 'string.pattern.base': 'Invalid PAN format' }),
  email: Joi.string().email().lowercase().allow('', null),
  alternate_phone: Joi.string().pattern(/^\+?\d{10,15}$/).allow('', null),
  bank_account_number: Joi.string().max(30).allow('', null),
  bank_ifsc: Joi.string().max(20).allow('', null),
  bank_name: Joi.string().max(100).allow('', null),
  curr_address_line1: Joi.string().max(255).allow('', null),
  curr_address_line2: Joi.string().max(255).allow('', null),
  curr_address_city: Joi.string().max(100).allow('', null),
  curr_address_state: Joi.string().max(100).allow('', null),
  curr_address_pincode: Joi.string().pattern(/^\d{6}$/).allow('', null),
  perm_address_line1: Joi.string().max(255).allow('', null),
  perm_address_line2: Joi.string().max(255).allow('', null),
  perm_address_city: Joi.string().max(100).allow('', null),
  perm_address_state: Joi.string().max(100).allow('', null),
  perm_address_pincode: Joi.string().pattern(/^\d{6}$/).allow('', null),
  is_perm_same_as_curr: Joi.boolean(),
  emergency_contact_name: Joi.string().max(255).allow('', null),
  emergency_contact_phone: Joi.string().pattern(/^\+?\d{10,15}$/).allow('', null),
  emergency_contact_relation: Joi.string().max(100).allow('', null),
  user_id: Joi.string().uuid().allow(null),
});

const update = create.fork(
  ['full_name', 'designation', 'phone'],
  (f) => f.optional()
).append({
  is_active: Joi.boolean(),
  user_id: Joi.string().uuid().allow(null),
});

const listQuery = Joi.object({
  page: Joi.number().integer().min(1),
  limit: Joi.number().integer().min(1).max(100),
  search: Joi.string().max(100),
  department: Joi.string().max(100),
  employment_type: Joi.string().valid(...EMPLOYMENT_TYPES),
  is_active: Joi.boolean(),
});

module.exports = { create, update, listQuery };
