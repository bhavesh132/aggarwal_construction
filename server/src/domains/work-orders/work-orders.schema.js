'use strict';

const Joi = require('joi');

const STATUSES = ['draft', 'in_progress', 'on_hold', 'completed', 'cancelled'];
const PRIORITIES = ['low', 'medium', 'high', 'critical'];

const create = Joi.object({
  tender_id: Joi.string().uuid().allow(null),
  wo_reference: Joi.string().max(200).allow('', null),
  title: Joi.string().max(500).required(),
  scope_of_work: Joi.string().allow('', null),
  boq_reference: Joi.string().max(200).allow('', null),
  wo_value: Joi.number().positive().required(),
  mobilization_advance_amount: Joi.number().min(0).allow(null),
  mobilization_advance_pct: Joi.number().min(0).max(100).allow(null),
  mobilization_advance_recovered: Joi.number().min(0).allow(null),
  start_date: Joi.date().iso().allow(null),
  end_date: Joi.date().iso().allow(null),
  extended_date: Joi.date().iso().allow(null),
  extension_reason: Joi.string().allow('', null),
  completion_percentage: Joi.number().min(0).max(100).default(0),
  priority: Joi.string().valid(...PRIORITIES).default('medium'),
  status: Joi.string().valid(...STATUSES).default('draft'),
  assigned_engineer_id: Joi.string().uuid().allow(null),
  site_engineer_id: Joi.string().uuid().allow(null),
  foreman_name: Joi.string().max(255).allow('', null),
  location_name: Joi.string().max(255).allow('', null),
  location_address: Joi.string().allow('', null),
  location_city: Joi.string().max(100).allow('', null),
  location_state: Joi.string().max(100).allow('', null),
  wo_drive_file_id: Joi.string().max(255).allow('', null),
});

const update = create.fork(
  ['title', 'wo_value'],
  (f) => f.optional()
);

const listQuery = Joi.object({
  page: Joi.number().integer().min(1),
  limit: Joi.number().integer().min(1).max(100),
  status: Joi.string().valid(...STATUSES),
  priority: Joi.string().valid(...PRIORITIES),
  tender_id: Joi.string().uuid(),
  assigned_engineer_id: Joi.string().uuid(),
  location_state: Joi.string().max(100),
  search: Joi.string().max(200),
});

module.exports = { create, update, listQuery };
