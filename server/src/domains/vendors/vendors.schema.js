'use strict';

const Joi = require('joi');

const VENDOR_TYPES = [
  'supplier', 'subcontractor', 'labour_contractor', 'equipment_provider',
  'consultant', 'service_provider', 'transporter', 'other',
];

const create = Joi.object({
  name: Joi.string().max(500).required(),
  vendor_type: Joi.string().valid(...VENDOR_TYPES).required(),
  gstin: Joi.string().max(15).allow('', null),
  pan_number: Joi.string().max(10).allow('', null),
  msme_registered: Joi.boolean().default(false),
  msme_number: Joi.string().max(50).allow('', null),
  msme_category: Joi.string().valid('micro', 'small', 'medium').allow(null),
  contact_person: Joi.string().max(255).allow('', null),
  trade_name: Joi.string().max(500).allow('', null),
  phone: Joi.string().max(20).allow('', null),
  alternate_phone: Joi.string().max(20).allow('', null),
  email: Joi.string().email().max(255).allow('', null),
  address_line1: Joi.string().max(500).allow('', null),
  address_line2: Joi.string().max(500).allow('', null),
  city: Joi.string().max(100).allow('', null),
  state: Joi.string().max(100).allow('', null),
  pincode: Joi.string().pattern(/^\d{6}$/).allow('', null),
  bank_account_number: Joi.string().max(50).allow('', null),
  bank_ifsc: Joi.string().max(20).allow('', null),
  bank_name: Joi.string().max(255).allow('', null),
  bank_branch: Joi.string().max(255).allow('', null),
  payment_terms_days: Joi.number().integer().min(0).allow(null),
  notes: Joi.string().allow('', null),
});

const update = create.fork(
  ['name', 'vendor_type'],
  (f) => f.optional()
);

const listQuery = Joi.object({
  page: Joi.number().integer().min(1),
  limit: Joi.number().integer().min(1).max(100),
  vendor_type: Joi.string().valid(...VENDOR_TYPES),
  search: Joi.string().max(200),
  state: Joi.string().max(100),
  msme_registered: Joi.boolean(),
});

module.exports = { create, update, listQuery };
