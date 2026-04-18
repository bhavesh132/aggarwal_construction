'use strict';

const Joi = require('joi');

const DOCUMENT_TYPES = [
  'nit', 'tender_document', 'corrigendum', 'pre_bid_query', 'addendum',
  'technical_bid', 'financial_bid', 'emd_receipt', 'work_order',
  'agreement', 'drawing', 'completion_certificate', 'other',
];

const create = Joi.object({
  document_type: Joi.string().valid(...DOCUMENT_TYPES).required(),
  document_name: Joi.string().max(500).required(),
  drive_file_id: Joi.string().max(255).required(),
  drive_view_link: Joi.string().uri().max(2000).allow('', null),
  file_size_bytes: Joi.number().integer().min(0).allow(null),
  notes: Joi.string().max(1000).allow('', null),
});

const update = Joi.object({
  document_type: Joi.string().valid(...DOCUMENT_TYPES),
  document_name: Joi.string().max(500),
  drive_file_id: Joi.string().max(255),
  drive_view_link: Joi.string().uri().max(2000).allow('', null),
  file_size_bytes: Joi.number().integer().min(0).allow(null),
  notes: Joi.string().max(1000).allow('', null),
});

module.exports = { create, update, DOCUMENT_TYPES };
