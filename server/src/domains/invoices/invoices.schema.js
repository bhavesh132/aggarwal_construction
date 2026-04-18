'use strict';

const Joi = require('joi');

const STATUSES = ['draft', 'submitted', 'approved', 'partially_paid', 'paid', 'overdue', 'disputed', 'cancelled'];
const PAYMENT_MODES = ['cash', 'cheque', 'neft', 'rtgs', 'imps', 'upi', 'dd'];

const create = Joi.object({
  running_bill_number: Joi.number().integer().min(1).allow(null),
  tender_id: Joi.string().uuid().allow(null),
  work_order_id: Joi.string().uuid().allow(null),
  client_name: Joi.string().max(500).required(),
  client_gstin: Joi.string().max(15).allow('', null),
  client_pan: Joi.string().max(10).allow('', null),
  billing_address: Joi.string().allow('', null),
  invoice_date: Joi.date().iso().required(),
  due_date: Joi.date().iso().allow(null),
  period_from: Joi.date().iso().allow(null),
  period_to: Joi.date().iso().allow(null),
  measurement_book_number: Joi.string().max(100).allow('', null),
  joint_measurement_date: Joi.date().iso().allow(null),
  amount: Joi.number().positive().required(),
  cgst_rate: Joi.number().min(0).max(100).default(0),
  cgst_amount: Joi.number().min(0).default(0),
  sgst_rate: Joi.number().min(0).max(100).default(0),
  sgst_amount: Joi.number().min(0).default(0),
  igst_rate: Joi.number().min(0).max(100).default(0),
  igst_amount: Joi.number().min(0).default(0),
  tds_rate: Joi.number().min(0).max(100).default(0),
  tds_amount: Joi.number().min(0).default(0),
  retention_pct: Joi.number().min(0).max(100).default(0),
  retention_amount: Joi.number().min(0).default(0),
  mob_advance_deduction: Joi.number().min(0).default(0),
  other_deductions: Joi.number().min(0).default(0),
  other_deductions_narration: Joi.string().max(500).allow('', null),
  gross_amount: Joi.number().positive().required(),
  net_payable: Joi.number().min(0).required(),
  status: Joi.string().valid(...STATUSES).default('draft'),
  drive_file_id: Joi.string().max(255).allow('', null),
});

const update = create.fork(
  ['client_name', 'invoice_date', 'amount', 'gross_amount', 'net_payable'],
  (f) => f.optional()
);

const recordPayment = Joi.object({
  amount_received: Joi.number().positive().required(),
  payment_date: Joi.date().iso().required(),
  payment_mode: Joi.string().valid(...PAYMENT_MODES).required(),
  payment_reference: Joi.string().max(200).allow('', null),
});

const listQuery = Joi.object({
  page: Joi.number().integer().min(1),
  limit: Joi.number().integer().min(1).max(100),
  status: Joi.string().valid(...STATUSES),
  tender_id: Joi.string().uuid(),
  work_order_id: Joi.string().uuid(),
  from: Joi.date().iso(),
  to: Joi.date().iso(),
  overdue: Joi.boolean(),
  search: Joi.string().max(200),
});

module.exports = { create, update, recordPayment, listQuery };
