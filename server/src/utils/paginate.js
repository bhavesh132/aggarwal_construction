'use strict';

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 25;

/**
 * Parse pagination params from query string.
 * @param {object} query  req.query
 * @returns {{ page: number, limit: number, offset: number }}
 */
function parsePagination(query) {
  const page = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(query.limit) || DEFAULT_LIMIT));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

/**
 * Build the pagination envelope returned to the client.
 * @param {number} total  Total matching rows
 * @param {number} page
 * @param {number} limit
 * @param {Array}  data
 */
function paginationMeta(total, page, limit, data) {
  return {
    data,
    pagination: {
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
      has_next: page * limit < total,
      has_prev: page > 1,
    },
  };
}

module.exports = { parsePagination, paginationMeta };
