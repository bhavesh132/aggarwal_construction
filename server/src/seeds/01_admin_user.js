'use strict';

const bcrypt = require('bcrypt');

/**
 * Dev seed: creates a default admin user.
 * Safe to re-run — skips if the user already exists.
 */
exports.seed = async (knex) => {
  const email = 'admin@aggarwal.local';

  const existing = await knex('users').where({ email }).first();
  if (existing) {
    console.log(`Admin user already exists (${email}) — skipping seed.`);
    return;
  }

  const password_hash = await bcrypt.hash('Admin@1234', 12);

  await knex('users').insert({
    username: 'admin',
    email,
    password_hash,
    role: 'admin',
    full_name: 'System Administrator',
    phone: '9999999999',
    is_active: true,
  });

  console.log('');
  console.log('  Admin user created:');
  console.log(`    Email    : ${email}`);
  console.log('    Password : Admin@1234');
  console.log('  *** Change this password immediately after first login! ***');
  console.log('');
};
