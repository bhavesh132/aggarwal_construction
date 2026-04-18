'use strict';

const Joi = require('joi');

const TYPES = ['open', 'limited', 'single_source', 'rate_contract', 'turnkey', 'epc', 'ppp'];
const CATEGORIES = [
  'civil', 'electrical', 'mechanical', 'plumbing', 'hvac', 'interior',
  'roads', 'bridges', 'flyover', 'water_supply', 'sewerage', 'drainage',
  'railway', 'irrigation', 'building', 'others',
];
const AUTHORITY_TYPES = ['central_govt', 'state_govt', 'municipal_corporation', 'psu', 'semi_govt', 'private'];
const STATUSES = ['draft', 'enquiry', 'pre_bid', 'bidding', 'under_evaluation', 'won', 'lost', 'withdrawn', 'cancelled'];
const EMD_FORMS = ['dd', 'bank_guarantee', 'online', 'exempted'];

const create = Joi.object({
  tender_id: Joi.string().max(50).required(),
  tender_number: Joi.string().max(200).required(),
  nit_number: Joi.string().max(200).allow('', null),
  title: Joi.string().max(1000).required(),
  description_of_work: Joi.string().allow('', null),
  scope_notes: Joi.string().allow('', null),
  type: Joi.string().valid(...TYPES).required(),
  category: Joi.string().valid(...CATEGORIES).required(),
  sub_category: Joi.string().max(100).allow('', null),
  authority_name: Joi.string().max(255).required(),
  authority_type: Joi.string().valid(...AUTHORITY_TYPES),
  department: Joi.string().max(255).allow('', null),
  circle_division: Joi.string().max(255).allow('', null),
  authority_contact_person: Joi.string().max(255).allow('', null),
  authority_contact_phone: Joi.string().max(20).allow('', null),
  authority_contact_email: Joi.string().email().allow('', null),
  location_name: Joi.string().max(255).allow('', null),
  location_address: Joi.string().allow('', null),
  location_city: Joi.string().max(100).allow('', null),
  location_district: Joi.string().max(100).allow('', null),
  location_state: Joi.string().max(100).required(),
  location_pincode: Joi.string().pattern(/^\d{6}$/).allow('', null),
  location_latitude: Joi.number().min(-90).max(90).allow(null),
  location_longitude: Joi.number().min(-180).max(180).allow(null),
  tender_value: Joi.number().positive().required(),
  bid_value: Joi.number().positive().allow(null),
  emd_amount: Joi.number().min(0).allow(null),
  emd_exemption: Joi.boolean().default(false),
  emd_form: Joi.string().valid(...EMD_FORMS).allow(null),
  emd_reference_number: Joi.string().max(100).allow('', null),
  performance_guarantee_pct: Joi.number().min(0).max(100).allow(null),
  mobilization_advance_pct: Joi.number().min(0).max(100).allow(null),
  retention_pct: Joi.number().min(0).max(100).allow(null),
  bid_start_date: Joi.date().iso().allow(null),
  bid_end_date: Joi.date().iso().required(),
  pre_bid_meeting_date: Joi.date().iso().allow(null),
  technical_bid_opening_date: Joi.date().iso().allow(null),
  financial_bid_opening_date: Joi.date().iso().allow(null),
  period_of_work_days: Joi.number().integer().min(1).allow(null),
  dl_period_months: Joi.number().integer().min(0).allow(null),
  status: Joi.string().valid(...STATUSES).default('draft'),
  assigned_manager_id: Joi.string().uuid().allow(null),
  bid_prepared_by: Joi.string().uuid().allow(null),
});

const update = create.fork(
  ['tender_id', 'tender_number', 'title', 'type', 'category',
   'authority_name', 'location_state', 'tender_value', 'bid_end_date'],
  (f) => f.optional()
).append({
  result_date: Joi.date().iso().allow(null),
  is_won: Joi.boolean().allow(null),
  allotted_to_company: Joi.string().max(500).allow('', null),
  allotted_value: Joi.number().positive().allow(null),
  l1_value: Joi.number().positive().allow(null),
  l2_value: Joi.number().positive().allow(null),
  our_rank: Joi.number().integer().min(1).allow(null),
  work_order_number: Joi.string().max(100).allow('', null),
  work_order_date: Joi.date().iso().allow(null),
  work_start_date: Joi.date().iso().allow(null),
  work_end_date: Joi.date().iso().allow(null),
  agreement_number: Joi.string().max(100).allow('', null),
  agreement_date: Joi.date().iso().allow(null),
});

const listQuery = Joi.object({
  page: Joi.number().integer().min(1),
  limit: Joi.number().integer().min(1).max(100),
  status: Joi.string().valid(...STATUSES),
  category: Joi.string().valid(...CATEGORIES),
  authority_type: Joi.string().valid(...AUTHORITY_TYPES),
  location_state: Joi.string().max(100),
  is_won: Joi.boolean(),
  assigned_manager_id: Joi.string().uuid(),
  search: Joi.string().max(200),
  bid_end_from: Joi.date().iso(),
  bid_end_to: Joi.date().iso(),
});

module.exports = { create, update, listQuery };
