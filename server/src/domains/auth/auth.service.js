"use strict";

const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { v4: uuidv4 } = require("uuid");
const db = require("../../config/db");
const redis = require("../../config/redis");
const env = require("../../config/env");
const { unauthorized } = require("../../utils/errors");

const REFRESH_TTL_SEC = 7 * 24 * 60 * 60; // 7 days

function signAccessToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role, jti: uuidv4() },
    env.jwt.privateKey,
    { algorithm: "RS256", expiresIn: env.jwt.accessExpiresIn },
  );
}

function signRefreshToken(userId) {
  const jti = uuidv4();
  const token = jwt.sign(
    { sub: userId, jti, type: "refresh" },
    env.jwt.privateKey,
    { algorithm: "RS256", expiresIn: env.jwt.refreshExpiresIn },
  );
  return { token, jti };
}

async function login(email, password) {
  const user = await db("users")
    .where({ email })
    .whereNull("deleted_at")
    .first();

  if (!user || !user.is_active) throw unauthorized("Invalid email or password");

  const match = await bcrypt.compare(password, user.password_hash);
  if (!match) throw unauthorized("Invalid email or password");

  // Update last login
  await db("users")
    .where({ id: user.id })
    .update({ last_login_at: db.fn.now() });

  const accessToken = signAccessToken(user);
  const { token: refreshToken, jti: refreshJti } = signRefreshToken(user.id);

  // Store refresh JTI in Redis so it can be revoked on logout
  await redis.setex(`refresh:${refreshJti}`, REFRESH_TTL_SEC, user.id);

  return {
    access_token: accessToken,
    refresh_token: refreshToken,
    refresh_jti: refreshJti,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      full_name: user.full_name,
    },
  };
}

async function refresh(refreshToken) {
  let payload;
  try {
    payload = jwt.verify(refreshToken, env.jwt.publicKey, {
      algorithms: ["RS256"],
    });
  } catch {
    throw unauthorized("Invalid or expired refresh token");
  }

  if (payload.type !== "refresh") throw unauthorized("Invalid token type");

  const stored = await redis.get(`refresh:${payload.jti}`);
  if (!stored) throw unauthorized("Refresh token revoked or expired");

  const user = await db("users")
    .where({ id: payload.sub })
    .whereNull("deleted_at")
    .first();
  if (!user || !user.is_active)
    throw unauthorized("User not found or inactive");

  // Rotate: revoke old refresh token, issue new pair
  await redis.del(`refresh:${payload.jti}`);

  const accessToken = signAccessToken(user);
  const { token: newRefresh, jti: newJti } = signRefreshToken(user.id);
  await redis.setex(`refresh:${newJti}`, REFRESH_TTL_SEC, user.id);

  return {
    access_token: accessToken,
    refresh_token: newRefresh,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      full_name: user.full_name,
    },
  };
}

async function logout(accessJti, refreshJti) {
  const promises = [];

  if (accessJti) {
    // Blacklist the access token until it would naturally expire (~15m)
    promises.push(redis.setex(`blacklist:${accessJti}`, 900, "1"));
  }
  if (refreshJti) {
    promises.push(redis.del(`refresh:${refreshJti}`));
  }

  await Promise.all(promises);
}

async function getMe(userId) {
  return db("users")
    .where({ id: userId })
    .whereNull("deleted_at")
    .select(
      "id",
      "username",
      "email",
      "role",
      "full_name",
      "phone",
      "is_active",
      "last_login_at",
      "created_at",
    )
    .first();
}

module.exports = { login, refresh, logout, getMe };
