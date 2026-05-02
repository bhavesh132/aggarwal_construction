'use strict';

const Joi = require('joi');

const STATUSES = ['pending', 'approved', 'paid', 'disputed', 'cancelled'];
const CATEGORIES = ['material', 'labour', 'equipment', 'overhead', 'professional_fee', 'utility', 'other'];
const PAYMENT_MODES = ['cash', 'cheque', 'neft', 'rtgs', 'imps', 'upi', 'dd'];

const create = Joi.object({
  tender_id: Joi.string().uuid().allow(null),
  work_order_id: Joi.string().uuid().allow(null),
  vendor_id: Joi.string().uuid().allow(null),
  vendor_name: Joi.string().max(500).when('vendor_id', {
    is: Joi.string().uuid().exist(),
    then: Joi.string().max(500).allow('', null).optional(),
    otherwise: Joi.string().max(500).required(),
  }),
  vendor_gstin: Joi.string().max(15).allow('', null),
  vendor_pan: Joi.string().max(10).allow('', null),
  vendor_invoice_number: Joi.string().max(100).allow('', null),
  bill_date: Joi.date().iso().required(),
  due_date: Joi.date().iso().allow(null),
  receipt_date: Joi.date().iso().allow(null),
  category: Joi.string().valid(...CATEGORIES).required(),
  narration: Joi.string().allow('', null),
  amount: Joi.number().positive().required(),
  cgst_rate: Joi.number().min(0).max(100).default(0),
  cgst_amount: Joi.number().min(0).default(0),
  sgst_rate: Joi.number().min(0).max(100).default(0),
  sgst_amount: Joi.number().min(0).default(0),
  igst_rate: Joi.number().min(0).max(100).default(0),
  igst_amount: Joi.number().min(0).default(0),
  tds_rate: Joi.number().min(0).max(100).default(0),
  tds_amount: Joi.number().min(0).default(0),
  other_deductions: Joi.number().min(0).default(0),
  other_deductions_narration: Joi.string().max(500).allow('', null),
  total_amount: Joi.number().positive().required(),
  status: Joi.string().valid(...STATUSES).default('pending'),
  drive_file_id: Joi.string().max(255).allow('', null),
});

const update = create.fork(
  ['vendor_name', 'bill_date', 'category', 'amount', 'total_amount'],
  (f) => f.optional()
);

const approve = Joi.object({
  notes: Joi.string().max(1000).allow('', null),
});

const markPaid = Joi.object({
  payment_date: Joi.date().iso().required(),
  payment_mode: Joi.string().valid(...PAYMENT_MODES).required(),
  payment_reference: Joi.string().max(200).allow('', null),
  bank_name: Joi.string().max(255).allow('', null),
  payment_amount: Joi.number().positive().allow(null),
});

const listQuery = Joi.object({
  page: Joi.number().integer().min(1),
  limit: Joi.number().integer().min(1).max(100),
  status: Joi.string().valid(...STATUSES),
  category: Joi.string().valid(...CATEGORIES),
  tender_id: Joi.string().uuid(),
  work_order_id: Joi.string().uuid(),
  vendor_id: Joi.string().uuid(),
  from: Joi.date().iso(),
  to: Joi.date().iso(),
  search: Joi.string().max(200),
});

module.exports = { create, update, approve, markPaid, listQuery };
