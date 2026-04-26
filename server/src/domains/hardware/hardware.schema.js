'use strict';

const Joi = require('joi');

const CATEGORIES = [
  'hand_tool', 'power_tool', 'heavy_equipment', 'measuring_instrument',
  'safety_equipment', 'vehicle', 'lifting_equipment', 'formwork', 'scaffolding', 'other',
];
const CONDITIONS = ['new', 'good', 'fair', 'poor', 'scrapped'];
const STATUSES = ['available', 'assigned', 'in_maintenance', 'scrapped'];
const ENTITY_TYPES = ['user', 'employee', 'work_order'];
const RETURN_CONDITIONS = ['good', 'fair', 'poor', 'damaged', 'lost'];

const createTool = Joi.object({
  asset_code: Joi.string().max(50).required(),
  name: Joi.string().max(255).required(),
  description: Joi.string().allow('', null),
  category: Joi.string().valid(...CATEGORIES).required(),
  make: Joi.string().max(100).allow('', null),
  model: Joi.string().max(100).allow('', null),
  serial_number: Joi.string().max(100).allow('', null),
  purchase_date: Joi.date().iso().allow(null),
  purchase_cost: Joi.number().positive().allow(null),
  vendor_name: Joi.string().max(255).allow('', null),
  vendor_invoice_number: Joi.string().max(100).allow('', null),
  depreciation_rate_pct: Joi.number().min(0).max(100).allow(null),
  current_value: Joi.number().min(0).allow(null),
  insurance_policy_number: Joi.string().max(100).allow('', null),
  insurance_company: Joi.string().max(200).allow('', null),
  insurance_expiry_date: Joi.date().iso().allow(null),
  last_service_date: Joi.date().iso().allow(null),
  next_service_due: Joi.date().iso().allow(null),
  service_interval_days: Joi.number().integer().min(1).allow(null),
  service_notes: Joi.string().allow('', null),
  condition: Joi.string().valid(...CONDITIONS).default('good'),
  status: Joi.string().valid(...STATUSES).default('available'),
  current_location: Joi.string().max(255).allow('', null),
  photo_drive_file_id: Joi.string().allow('', null),
});

const updateTool = createTool.fork(Object.keys(createTool.describe().keys), (f) => f.optional());

const assign = Joi.object({
  entity_type: Joi.string().valid(...ENTITY_TYPES).required(),
  entity_id: Joi.string().uuid().required(),
  remarks: Joi.string().allow('', null),
});

const returnTool = Joi.object({
  return_condition: Joi.string().valid(...RETURN_CONDITIONS).required(),
  remarks: Joi.string().allow('', null),
});

const listQuery = Joi.object({
  page: Joi.number().integer().min(1),
  limit: Joi.number().integer().min(1).max(100),
  category: Joi.string().valid(...CATEGORIES),
  status: Joi.string().valid(...STATUSES),
  condition: Joi.string().valid(...CONDITIONS),
  search: Joi.string().max(200),
});

const historyQuery = Joi.object({
  page: Joi.number().integer().min(1),
  limit: Joi.number().integer().min(1).max(100),
});

module.exports = { createTool, updateTool, assign, returnTool, listQuery, historyQuery };
