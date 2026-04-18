'use strict';

const Joi = require('joi');

const login = Joi.object({
  email: Joi.string().email().lowercase().trim().required(),
  password: Joi.string().min(6).required(),
});

const refresh = Joi.object({
  // refresh_token comes from HttpOnly cookie, not body — schema placeholder
});

module.exports = { login, refresh };
