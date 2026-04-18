'use strict';

const Joi = require('joi');

const STATUS_VALUES = ['present', 'absent', 'half_day', 'leave'];
const PERSON_TYPES = ['employee', 'labourer'];

const record = Joi.object({
  person_id: Joi.string().uuid().required(),
  status: Joi.string().valid(...STATUS_VALUES).required(),
  check_in: Joi.string().pattern(/^\d{2}:\d{2}(:\d{2})?$/).allow('', null),
  check_out: Joi.string().pattern(/^\d{2}:\d{2}(:\d{2})?$/).allow('', null),
  overtime_hours: Joi.number().min(0).max(24).allow(null),
  computed_cost: Joi.number().min(0).allow(null),
  remarks: Joi.string().max(500).allow('', null),
});

const bulk = Joi.object({
  date: Joi.string().isoDate().required(),
  person_type: Joi.string().valid(...PERSON_TYPES).required(),
  records: Joi.array().items(record).min(1).required(),
});

const sheetQuery = Joi.object({
  date: Joi.string().isoDate().required(),
  person_type: Joi.string().valid(...PERSON_TYPES).required(),
});

const summaryQuery = Joi.object({
  person_id: Joi.string().uuid().required(),
  person_type: Joi.string().valid(...PERSON_TYPES).required(),
  year: Joi.number().integer().min(2000).max(2100).required(),
  month: Joi.number().integer().min(1).max(12).required(),
});

module.exports = { bulk, sheetQuery, summaryQuery };
