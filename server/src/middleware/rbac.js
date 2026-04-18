'use strict';

const { forbidden } = require('../utils/errors');

/**
 * Factory: returns middleware that allows only specified roles.
 * @param {...string} roles
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(forbidden());
    if (!roles.includes(req.user.role)) {
      return next(forbidden(`Requires role: ${roles.join(' or ')}`));
    }
    next();
  };
}

const ROLES = {
  ADMIN: 'admin',
  MANAGER: 'manager',
  ENGINEER: 'engineer',
  ACCOUNTANT: 'accountant',
  VIEWER: 'viewer',
};

module.exports = { requireRole, ROLES };
