'use strict';

const Joi = require('joi');

const SKILL_TYPES = ['mason', 'carpenter', 'electrician', 'plumber', 'painter', 'helper', 'other'];

const create = Joi.object({
  full_name: Joi.string().max(255).required(),
  phone: Joi.string().pattern(/^\+?\d{10,15}$/).required(),
  skill_type: Joi.string().valid(...SKILL_TYPES).default('helper'),
  daily_rate: Joi.number().min(0).required(),
  contractor_id: Joi.string().uuid().allow('', null),
  date_of_birth: Joi.date().iso().max('now').allow(null),
  gender: Joi.string().valid('male', 'female', 'other', 'prefer_not_to_say').allow(null),
  blood_group: Joi.string().max(5).allow('', null),
  aadhar_number: Joi.string().pattern(/^\d{12}$/).allow('', null).messages({ 'string.pattern.base': 'Aadhar must be 12 digits' }),
  alternate_phone: Joi.string().pattern(/^\+?\d{10,15}$/).allow('', null),
  curr_address_line1: Joi.string().max(255).allow('', null),
  curr_address_line2: Joi.string().max(255).allow('', null),
  curr_address_city: Joi.string().max(100).allow('', null),
  curr_address_state: Joi.string().max(100).allow('', null),
  curr_address_pincode: Joi.string().pattern(/^\d{6}$/).allow('', null),
  emergency_contact_name: Joi.string().max(255).allow('', null),
  emergency_contact_phone: Joi.string().pattern(/^\+?\d{10,15}$/).allow('', null),
  emergency_contact_relation: Joi.string().max(100).allow('', null),
  hourly_rate: Joi.number().min(0).allow(null),
  ot_multiplier: Joi.number().min(1).max(5).allow(null),
});

const update = create.fork(
  ['full_name', 'phone', 'daily_rate'],
  (f) => f.optional()
).append({
  is_active: Joi.boolean(),
  hourly_rate: Joi.number().min(0).allow(null),
  ot_multiplier: Joi.number().min(1).max(5).allow(null),
});

const listQuery = Joi.object({
  page: Joi.number().integer().min(1),
  limit: Joi.number().integer().min(1).max(100),
  search: Joi.string().max(100),
  skill_type: Joi.string().valid(...SKILL_TYPES),
  is_active: Joi.boolean(),
  contractor_id: Joi.string().uuid(),
});

module.exports = { create, update, listQuery, SKILL_TYPES };
