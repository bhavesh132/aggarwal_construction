'use strict';

const Joi = require('joi');

const CATEGORIES = [
  'cement', 'steel', 'aggregate', 'bricks', 'sand', 'timber',
  'pipes', 'electrical', 'plumbing', 'paint', 'hardware',
  'safety', 'consumable', 'others',
];
const UNITS = ['kg', 'MT', 'm', 'm2', 'm3', 'pcs', 'bag', 'litre', 'cubic_feet', 'running_metre'];
const TRANSACTION_TYPES = ['receipt', 'issue', 'transfer_out', 'transfer_in', 'adjustment', 'return', 'write_off'];

const createItem = Joi.object({
  item_code: Joi.string().max(50).required(),
  name: Joi.string().max(500).required(),
  description: Joi.string().allow('', null),
  category: Joi.string().valid(...CATEGORIES).required(),
  sub_category: Joi.string().max(100).allow('', null),
  brand: Joi.string().max(100).allow('', null),
  unit: Joi.string().valid(...UNITS).required(),
  unit_cost: Joi.number().positive().required(),
  hsn_code: Joi.string().max(10).allow('', null),
  cgst_rate: Joi.number().min(0).max(100).default(0),
  sgst_rate: Joi.number().min(0).max(100).default(0),
  igst_rate: Joi.number().min(0).max(100).default(0),
  reorder_level: Joi.number().min(0).default(0),
  max_stock_level: Joi.number().min(0).allow(null),
  storage_location: Joi.string().max(255).allow('', null),
  preferred_vendor_id: Joi.string().uuid().allow(null),
  is_active: Joi.boolean().default(true),
});

const updateItem = createItem.fork(
  ['item_code', 'name', 'category', 'unit', 'unit_cost'],
  (f) => f.optional()
);

const createTransaction = Joi.object({
  stock_item_id: Joi.string().uuid().required(),
  transaction_type: Joi.string().valid(...TRANSACTION_TYPES).required(),
  quantity: Joi.number().positive().required(),
  unit_cost: Joi.number().positive().allow(null),
  total_value: Joi.number().positive().allow(null),
  tender_id: Joi.string().uuid().allow(null),
  work_order_id: Joi.string().uuid().allow(null),
  bill_id: Joi.string().uuid().allow(null),
  reference_number: Joi.string().max(200).allow('', null),
  transaction_date: Joi.date().iso().required(),
  remarks: Joi.string().allow('', null),
});

const listItemsQuery = Joi.object({
  page: Joi.number().integer().min(1),
  limit: Joi.number().integer().min(1).max(100),
  category: Joi.string().valid(...CATEGORIES),
  search: Joi.string().max(200),
  is_active: Joi.boolean(),
  low_stock: Joi.boolean(),
});

const listTransactionsQuery = Joi.object({
  page: Joi.number().integer().min(1),
  limit: Joi.number().integer().min(1).max(100),
  stock_item_id: Joi.string().uuid(),
  transaction_type: Joi.string().valid(...TRANSACTION_TYPES),
  tender_id: Joi.string().uuid(),
  work_order_id: Joi.string().uuid(),
  from: Joi.date().iso(),
  to: Joi.date().iso(),
});

module.exports = { createItem, updateItem, createTransaction, listItemsQuery, listTransactionsQuery };
