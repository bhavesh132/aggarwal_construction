'use strict';

const Joi = require('joi');

const profileUpdate = Joi.object({
  company_name: Joi.string().max(255),
  legal_name: Joi.string().max(500),
  entity_type: Joi.string().valid('proprietorship', 'partnership', 'llp', 'pvt_ltd', 'public_ltd'),
  registration_number: Joi.string().max(100).allow('', null),
  cin_number: Joi.string().max(21).allow('', null),
  pan_number: Joi.string().pattern(/^[A-Z]{5}\d{4}[A-Z]$/).uppercase().allow('', null),
  gstin: Joi.string().max(15).allow('', null),
  tan_number: Joi.string().max(10).allow('', null),
  msme_registration_number: Joi.string().max(50).allow('', null),
  msme_category: Joi.string().valid('micro', 'small', 'medium').allow('', null),
  epf_registration_number: Joi.string().max(50).allow('', null),
  esic_registration_number: Joi.string().max(50).allow('', null),
  labour_license_number: Joi.string().max(100).allow('', null),
  contractor_grade: Joi.string().max(20).allow('', null),
  reg_address_line1: Joi.string().max(255).allow('', null),
  reg_address_line2: Joi.string().max(255).allow('', null),
  reg_address_city: Joi.string().max(100).allow('', null),
  reg_address_state: Joi.string().max(100).allow('', null),
  reg_address_pincode: Joi.string().pattern(/^\d{6}$/).allow('', null),
  corr_address_line1: Joi.string().max(255).allow('', null),
  corr_address_line2: Joi.string().max(255).allow('', null),
  corr_address_city: Joi.string().max(100).allow('', null),
  corr_address_state: Joi.string().max(100).allow('', null),
  corr_address_pincode: Joi.string().pattern(/^\d{6}$/).allow('', null),
  primary_phone: Joi.string().max(20).allow('', null),
  secondary_phone: Joi.string().max(20).allow('', null),
  primary_email: Joi.string().email().allow('', null),
  website: Joi.string().uri().allow('', null),
  bank_name: Joi.string().max(100).allow('', null),
  bank_account_number: Joi.string().max(50).allow('', null),
  bank_ifsc: Joi.string().max(11).allow('', null),
  bank_branch: Joi.string().max(100).allow('', null),
  bank_account_type: Joi.string().valid('current', 'savings', 'cc').allow('', null),
  authorized_signatory_name: Joi.string().max(255).allow('', null),
  authorized_signatory_designation: Joi.string().max(100).allow('', null),
  established_date: Joi.date().iso().allow('', null),
});

const createRegistration = Joi.object({
  department_name: Joi.string().max(255).required(),
  authority_type: Joi.string()
    .valid('central_govt', 'state_govt', 'municipal_corporation', 'psu', 'semi_govt', 'private')
    .required(),
  registration_number: Joi.string().max(100).required(),
  contractor_class: Joi.string().max(20).allow('', null),
  categories: Joi.string().max(500).allow('', null),
  valid_from: Joi.date().iso().allow(null),
  valid_to: Joi.date().iso().allow(null),
  renewal_alert_days: Joi.number().integer().min(1).max(365).default(30),
  notes: Joi.string().max(1000).allow('', null),
});

const updateRegistration = createRegistration.fork(
  ['department_name', 'authority_type', 'registration_number'],
  (f) => f.optional()
);

module.exports = { profileUpdate, createRegistration, updateRegistration };
