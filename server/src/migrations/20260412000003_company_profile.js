'use strict';

exports.up = async (knex) => {
  await knex.schema.createTable('company_profile', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    // Identity
    t.string('company_name', 255).notNullable();
    t.string('legal_name', 500).notNullable();
    t.string('entity_type', 50);
    // proprietorship | partnership | llp | pvt_ltd | public_ltd

    // Registrations
    t.string('registration_number', 100);
    t.string('cin_number', 21);
    t.string('pan_number', 10);
    t.string('gstin', 15);
    t.string('tan_number', 10);
    t.string('msme_registration_number', 50);
    t.string('msme_category', 20); // micro | small | medium
    t.string('epf_registration_number', 50);
    t.string('esic_registration_number', 50);
    t.string('labour_license_number', 100);
    t.string('contractor_grade', 20); // Class A/B/C/D

    // Registered address
    t.string('reg_address_line1', 255);
    t.string('reg_address_line2', 255);
    t.string('reg_address_city', 100);
    t.string('reg_address_state', 100);
    t.string('reg_address_pincode', 10);

    // Correspondence address
    t.string('corr_address_line1', 255);
    t.string('corr_address_line2', 255);
    t.string('corr_address_city', 100);
    t.string('corr_address_state', 100);
    t.string('corr_address_pincode', 10);

    // Contact
    t.string('primary_phone', 20);
    t.string('secondary_phone', 20);
    t.string('primary_email', 255);
    t.string('website', 255);

    // Bank details
    t.string('bank_name', 100);
    t.string('bank_account_number', 50);
    t.string('bank_ifsc', 11);
    t.string('bank_branch', 100);
    t.string('bank_account_type', 30); // current | savings | cc

    // Signatory
    t.string('authorized_signatory_name', 255);
    t.string('authorized_signatory_designation', 100);

    // Files
    t.text('logo_drive_file_id');
    t.text('seal_drive_file_id');

    t.date('established_date');

    t.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
    t.timestamp('updated_at', { useTz: true }).defaultTo(knex.fn.now()).notNullable();
  });

  // Insert a blank placeholder row so there is always exactly one row
  await knex('company_profile').insert({
    company_name: 'Aggarwal Construction',
    legal_name: 'Aggarwal Construction',
  });
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('company_profile');
};
