"use strict";

const knex = require("knex");
const env = require("./env");
const logger = require("./logger");

console.log(
  `Connecting to PostgreSQL at ${env.db.host}:${env.db.port}/${env.db.name} as ${env.db.user}`,
);
console.log(JSON.stringify({ db: env.db }));

const db = knex({
  client: "pg",
  connection: {
    host: env.db.host,
    port: env.db.port,
    database: env.db.name,
    user: env.db.user,
    password: env.db.password,
    ssl: env.db.ssl ? { rejectUnauthorized: false } : false,
  },
  pool: {
    min: 2,
    max: env.IS_PROD ? 20 : 10,
    afterCreate(conn, done) {
      // Set timezone to UTC for all connections
      conn.query('SET timezone = "UTC"', (err) => done(err, conn));
    },
  },
  acquireConnectionTimeout: 10000,
});

// Verify connectivity on startup
db.raw("SELECT 1")
  .then(() => logger.info("PostgreSQL connected"))
  .catch((err) => {
    logger.fatal({ err }, "PostgreSQL connection failed");
    process.exit(1);
  });

module.exports = db;
