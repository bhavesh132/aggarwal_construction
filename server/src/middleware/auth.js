"use strict";

const jwt = require("jsonwebtoken");
const env = require("../config/env");
const redis = require("../config/redis");
const { unauthorized } = require("../utils/errors");

/**
 * Verifies the Bearer access token and attaches req.user.
 * Rejects if the token JTI is blacklisted (logged-out).
 */
async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      return next(unauthorized("No token provided"));
    }

    const token = header.slice(7);
    let payload;

    try {
      payload = jwt.verify(token, env.jwt.publicKey, { algorithms: ["RS256"] });
    } catch (err) {
      const msg =
        err.name === "TokenExpiredError" ? "Token expired" : "Invalid token";
      return next(unauthorized(msg));
    }

    // Check token is not blacklisted
    if (payload.jti) {
      const blacklisted = await redis.get(`blacklist:${payload.jti}`);
      if (blacklisted) return next(unauthorized("Token revoked"));
    }

    req.user = {
      id: payload.sub,
      role: payload.role,
      email: payload.email,
      jti: payload.jti,
    };

    next();
  } catch (err) {
    next(err);
  }
}

module.exports = authenticate;
