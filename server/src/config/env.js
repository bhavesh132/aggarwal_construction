"use strict";

const fs = require("fs");
const path = require("path");

/**
 * Validated environment configuration.
 * Throws at startup if required variables are missing.
 */

function require_env(key) {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required env var: ${key}`);
  return val;
}

function optional_env(key, fallback = undefined) {
  return process.env[key] || fallback;
}

/**
 * Reads an RSA PEM key file.
 * Resolution order:
 *   1. Explicit env var path (JWT_PRIVATE_KEY_PATH / JWT_PUBLIC_KEY_PATH)
 *   2. Docker mount:  /app/<filename>
 *   3. Local dev:     ../deploy/<filename>  (relative to server cwd)
 */
function readPemFile(envVar, filename) {
  const candidates = [
    process.env[envVar],
    `/app/${filename}`,
    path.resolve(process.cwd(), `../deploy/${filename}`),
  ].filter(Boolean);

  for (const p of candidates) {
    try {
      return fs.readFileSync(p, "utf8");
    } catch {
      // try next
    }
  }

  throw new Error(
    `Cannot read PEM file "${filename}". Tried:\n  ${candidates.join("\n  ")}\n` +
    `Set ${envVar} env var to specify an explicit path.`
  );
}

const env = {
  NODE_ENV: optional_env("NODE_ENV", "development"),
  PORT: parseInt(optional_env("PORT", "3000")),
  IS_PROD: process.env.NODE_ENV === "production",

  db: {
    host: optional_env("DB_HOST", "localhost"),
    port: parseInt(optional_env("DB_PORT", "5432")),
    name: optional_env("DB_NAME", "aggarwal_elite_construction"),
    user: optional_env("DB_USER", "aggarwal"),
    password: require_env("DB_PASSWORD"),
    ssl: optional_env("DB_SSL", "false") === "true",
  },

  redis: {
    host: optional_env("REDIS_HOST", "localhost"),
    port: parseInt(optional_env("REDIS_PORT", "6379")),
    password: require_env("REDIS_PASSWORD"),
  },

  jwt: {
    privateKey: readPemFile("JWT_PRIVATE_KEY_PATH", "private.pem"),
    publicKey: readPemFile("JWT_PUBLIC_KEY_PATH", "public.pem"),
    accessExpiresIn: optional_env("JWT_ACCESS_EXPIRES_IN", "15m"),
    refreshExpiresIn: optional_env("JWT_REFRESH_EXPIRES_IN", "7d"),
  },

  cors: {
    origins: optional_env("CORS_ORIGINS", "http://localhost:5173")
      .split(",")
      .map((o) => o.trim()),
  },

  rateLimit: {
    windowMs: parseInt(optional_env("RATE_LIMIT_WINDOW_MS", "60000")),
    max: parseInt(optional_env("RATE_LIMIT_MAX", "200")),
    authMax: parseInt(optional_env("AUTH_RATE_LIMIT_MAX", "10")),
  },

  r2: {
    accountId:       optional_env("R2_ACCOUNT_ID"),
    accessKeyId:     optional_env("R2_ACCESS_KEY_ID"),
    secretAccessKey: optional_env("R2_SECRET_ACCESS_KEY"),
    bucket:          optional_env("R2_BUCKET_NAME"),
    publicUrl:       optional_env("R2_PUBLIC_URL"), // e.g. https://pub-abc123.r2.dev
  },
};

module.exports = env;
