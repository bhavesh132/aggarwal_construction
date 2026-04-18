'use strict';

const Joi = require('joi');

const ENTITY_TYPES = [
  'tender', 'work_order', 'bill', 'invoice',
  'employee', 'wage_labour', 'stock_item',
  'hardware_tool', 'user', 'attendance', 'vendor',
];

const create = Joi.object({
  content: Joi.string().min(1).max(10000).required(),
  is_internal: Joi.boolean().default(true),
  parent_note_id: Joi.string().uuid().allow(null),
});

const update = Joi.object({
  content: Joi.string().min(1).max(10000).required(),
});

const listQuery = Joi.object({
  is_internal: Joi.boolean(),
  parent_note_id: Joi.string().uuid().allow(null),
});

module.exports = { create, update, listQuery, ENTITY_TYPES };
