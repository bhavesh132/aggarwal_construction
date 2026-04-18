#!/usr/bin/env node
'use strict';

/**
 * Interactive first-run admin setup.
 * Usage: node scripts/create-admin.js
 *
 * Prompts for email, full name, and password, then inserts the admin user.
 * Safe to re-run — exits gracefully if that email already exists.
 */

require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });

const readline = require('readline');
const bcrypt = require('bcrypt');
const knex = require('knex');
const knexConfig = require('../knexfile');

const db = knex(knexConfig[process.env.NODE_ENV || 'development']);

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

function ask(question, opts = {}) {
  return new Promise((resolve) => {
    if (opts.hidden) {
      // Hide password input
      process.stdout.write(question);
      process.stdin.setRawMode(true);
      let input = '';
      process.stdin.resume();
      process.stdin.setEncoding('utf8');

      const onData = (ch) => {
        if (ch === '\n' || ch === '\r' || ch === '\u0003') {
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdin.removeListener('data', onData);
          process.stdout.write('\n');
          resolve(input);
        } else if (ch === '\u007f') {
          // Backspace
          if (input.length > 0) input = input.slice(0, -1);
        } else {
          input += ch;
          process.stdout.write('*');
        }
      };
      process.stdin.on('data', onData);
    } else {
      rl.question(question, resolve);
    }
  });
}

async function main() {
  console.log('\n  ┌─────────────────────────────────────────┐');
  console.log('  │  Aggarwal Construction — Admin Setup    │');
  console.log('  └─────────────────────────────────────────┘\n');

  const email = (await ask('  Admin email    : ')).trim().toLowerCase();
  const full_name = (await ask('  Full name      : ')).trim();
  const username = (await ask('  Username       : ')).trim();
  const phone = (await ask('  Phone number   : ')).trim();

  let password = '';
  let confirm = '';
  let attempts = 0;

  while (true) {
    if (attempts >= 3) {
      console.error('\n  Too many mismatches. Exiting.');
      process.exit(1);
    }
    password = await ask('  Password       : ', { hidden: true });
    confirm  = await ask('  Confirm password: ', { hidden: true });

    if (password !== confirm) {
      console.log('  Passwords do not match — try again.\n');
      attempts++;
      continue;
    }
    if (password.length < 8) {
      console.log('  Password must be at least 8 characters.\n');
      attempts++;
      continue;
    }
    break;
  }

  rl.close();

  // Check for existing user
  const existing = await db('users').where({ email }).orWhere({ username }).first();
  if (existing) {
    const conflict = existing.email === email ? `email (${email})` : `username (${username})`;
    console.error(`\n  A user with that ${conflict} already exists. No changes made.\n`);
    await db.destroy();
    process.exit(1);
  }

  const password_hash = await bcrypt.hash(password, 12);

  const [user] = await db('users')
    .insert({ username, email, password_hash, role: 'admin', full_name, phone, is_active: true })
    .returning(['id', 'email', 'role', 'full_name']);

  console.log('\n  Admin user created successfully:');
  console.log(`    ID       : ${user.id}`);
  console.log(`    Email    : ${user.email}`);
  console.log(`    Name     : ${user.full_name}`);
  console.log(`    Role     : ${user.role}`);
  console.log('\n  You can now log in at POST /api/v1/auth/login\n');

  await db.destroy();
}

main().catch((err) => {
  console.error('\n  Error:', err.message);
  process.exit(1);
});
