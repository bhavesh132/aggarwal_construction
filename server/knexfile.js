"use strict";

require("dotenv").config({ path: "../.env" });

/** @type {import('knex').Knex.Config} */
const base = {
  client: "pg",
  migrations: {
    directory: "./src/migrations",
    tableName: "knex_migrations",
  },
  seeds: {
    directory: "./src/seeds",
  },
};

module.exports = {
  development: {
    ...base,
    connection: {
      host: process.env.DB_HOST || "localhost",
      port: parseInt(process.env.DB_PORT || "5432"),
      database: process.env.DB_NAME || "aggarwal_elite_construction",
      user: process.env.DB_USER || "aggarwal",
      password: process.env.DB_PASSWORD,
    },
    pool: { min: 2, max: 10 },
  },

  production: {
    ...base,
    connection: {
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || "5432"),
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      ssl:
        process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : false,
    },
    pool: { min: 2, max: 20 },
  },
};
