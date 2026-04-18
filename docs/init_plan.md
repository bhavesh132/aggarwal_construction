# Aggarwal Construction — Internal Management App Plan

## Context

A mid-size construction company needs an internal management platform to replace manual tracking across spreadsheets and paper. The system centralizes tender management, financial flows (bills, invoices, work orders), workforce management (salaried employees + daily wage labourers), site inventory, and equipment — all with a shared notes/comments layer and a full audit trail. The stack is **Express.js + Svelte**, backed by **PostgreSQL**.

**Confirmed technical decisions:**

- Language: **JavaScript** (no TypeScript; JSDoc comments for key interfaces)
- Deployment: **Docker Compose** on a VPS (app + PostgreSQL + Redis containers)
- File storage: **Google Drive** (2 TB shared drive via Service Account; store Drive file ID in DB)
- Timeline: No hard deadline — build the complete product iteratively through all phases

---

## 1. Database Schema (Production-Grade PostgreSQL)

### Extensions Required

```sql
CREATE EXTENSION IF NOT EXISTS "pgcrypto";   -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "pg_trgm";    -- GIN trigram full-text search
CREATE EXTENSION IF NOT EXISTS "btree_gin";  -- composite GIN indexes
```

### Migration Tool: Knex.js

Order: extensions → enum types → `company_profile` → base person tables → `tenders` → dependent tables → junction/log tables → indexes → materialized views.

---

### Table 1: `company_profile`

The construction company's own registration and enterprise details. Single row.

| Column                           | Type                      | Notes                                                     |
| -------------------------------- | ------------------------- | --------------------------------------------------------- |
| id                               | UUID PK                   | gen_random_uuid()                                         |
| company_name                     | VARCHAR(255) NOT NULL     | Trading/brand name                                        |
| legal_name                       | VARCHAR(500) NOT NULL     | Full legal entity name                                    |
| entity_type                      | VARCHAR(50)               | proprietorship / partnership / llp / pvt_ltd / public_ltd |
| registration_number              | VARCHAR(100)              | ROC/firm registration                                     |
| cin_number                       | VARCHAR(21)               | Corporate Identity Number (companies only)                |
| pan_number                       | VARCHAR(10)               | Company PAN                                               |
| gstin                            | VARCHAR(15)               | GST registration                                          |
| tan_number                       | VARCHAR(10)               | TDS deduction account                                     |
| msme_registration_number         | VARCHAR(50)               | MSME/Udyam registration                                   |
| msme_category                    | VARCHAR(20)               | micro / small / medium                                    |
| epf_registration_number          | VARCHAR(50)               | Provident Fund registration                               |
| esic_registration_number         | VARCHAR(50)               | ESIC registration                                         |
| labour_license_number            | VARCHAR(100)              | Contract Labour Act license                               |
| contractor_grade                 | VARCHAR(20)               | Class A/B/C/D                                             |
| reg_address_line1                | VARCHAR(255)              | Registered address                                        |
| reg_address_line2                | VARCHAR(255)              |                                                           |
| reg_address_city                 | VARCHAR(100)              |                                                           |
| reg_address_state                | VARCHAR(100)              |                                                           |
| reg_address_pincode              | VARCHAR(10)               |                                                           |
| corr_address_line1               | VARCHAR(255)              | Correspondence address                                    |
| corr_address_line2               | VARCHAR(255)              |                                                           |
| corr_address_city                | VARCHAR(100)              |                                                           |
| corr_address_state               | VARCHAR(100)              |                                                           |
| corr_address_pincode             | VARCHAR(10)               |                                                           |
| primary_phone                    | VARCHAR(20)               |                                                           |
| secondary_phone                  | VARCHAR(20)               |                                                           |
| primary_email                    | VARCHAR(255)              |                                                           |
| website                          | VARCHAR(255)              |                                                           |
| bank_name                        | VARCHAR(100)              | Primary bank                                              |
| bank_account_number              | VARCHAR(50)               |                                                           |
| bank_ifsc                        | VARCHAR(11)               |                                                           |
| bank_branch                      | VARCHAR(100)              |                                                           |
| bank_account_type                | VARCHAR(30)               | current / savings / cc                                    |
| authorized_signatory_name        | VARCHAR(255)              |                                                           |
| authorized_signatory_designation | VARCHAR(100)              |                                                           |
| logo_drive_file_id               | TEXT                      | Company logo on Drive                                     |
| seal_drive_file_id               | TEXT                      | Company seal image                                        |
| established_date                 | DATE                      |                                                           |
| created_at                       | TIMESTAMPTZ DEFAULT now() |                                                           |
| updated_at                       | TIMESTAMPTZ DEFAULT now() |                                                           |

---

### Table 2: `contractor_registrations`

Multiple department-level contractor registrations (PWD, NHAI, CPWD, etc.).

| Column              | Type                  | Notes                                                 |
| ------------------- | --------------------- | ----------------------------------------------------- |
| id                  | UUID PK               |                                                       |
| department_name     | VARCHAR(255) NOT NULL | e.g. "PWD Rajasthan"                                  |
| authority_type      | VARCHAR(50)           | central_govt / state_govt / municipal / psu / private |
| registration_number | VARCHAR(100) NOT NULL |                                                       |
| contractor_class    | VARCHAR(20)           | Class A / B / C / D / Special                         |
| categories          | TEXT                  | Civil, Electrical, Mechanical, etc.                   |
| valid_from          | DATE                  |                                                       |
| valid_to            | DATE                  |                                                       |
| renewal_alert_days  | INTEGER DEFAULT 30    | Days before expiry to alert                           |
| drive_file_id       | TEXT                  | Scanned registration certificate                      |
| notes               | TEXT                  |                                                       |
| created_at          | TIMESTAMPTZ           |                                                       |
| updated_at          | TIMESTAMPTZ           |                                                       |
| deleted_at          | TIMESTAMPTZ           |                                                       |

Indexes: `(authority_type)`, `(valid_to)` for expiry alerts

---

### Table 3: `users`

Internal app users (login accounts). Expanded with full personal details.

| Column                     | Type                         | Notes                                            |
| -------------------------- | ---------------------------- | ------------------------------------------------ |
| id                         | UUID PK                      |                                                  |
| username                   | VARCHAR(50) UNIQUE NOT NULL  |                                                  |
| email                      | VARCHAR(255) UNIQUE NOT NULL |                                                  |
| password_hash              | VARCHAR(255) NOT NULL        | bcrypt                                           |
| role                       | VARCHAR(30) NOT NULL         | admin / manager / engineer / accountant / viewer |
| full_name                  | VARCHAR(255) NOT NULL        |                                                  |
| date_of_birth              | DATE                         |                                                  |
| gender                     | VARCHAR(20)                  | male / female / other / prefer_not_to_say        |
| blood_group                | VARCHAR(5)                   | A+, B-, O+, AB+, etc.                            |
| aadhar_number              | VARCHAR(12)                  | 12-digit Aadhar                                  |
| pan_number                 | VARCHAR(10)                  |                                                  |
| phone                      | VARCHAR(20)                  |                                                  |
| alternate_phone            | VARCHAR(20)                  |                                                  |
| curr_address_line1         | VARCHAR(255)                 | Current address                                  |
| curr_address_line2         | VARCHAR(255)                 |                                                  |
| curr_address_city          | VARCHAR(100)                 |                                                  |
| curr_address_state         | VARCHAR(100)                 |                                                  |
| curr_address_pincode       | VARCHAR(10)                  |                                                  |
| perm_address_line1         | VARCHAR(255)                 | Permanent address                                |
| perm_address_line2         | VARCHAR(255)                 |                                                  |
| perm_address_city          | VARCHAR(100)                 |                                                  |
| perm_address_state         | VARCHAR(100)                 |                                                  |
| perm_address_pincode       | VARCHAR(10)                  |                                                  |
| is_perm_same_as_curr       | BOOLEAN DEFAULT false        |                                                  |
| emergency_contact_name     | VARCHAR(255)                 |                                                  |
| emergency_contact_phone    | VARCHAR(20)                  |                                                  |
| emergency_contact_relation | VARCHAR(100)                 |                                                  |
| photo_drive_file_id        | TEXT                         | Passport-size photo                              |
| is_active                  | BOOLEAN DEFAULT true         |                                                  |
| last_login_at              | TIMESTAMPTZ                  |                                                  |
| created_at                 | TIMESTAMPTZ                  |                                                  |
| updated_at                 | TIMESTAMPTZ                  |                                                  |
| deleted_at                 | TIMESTAMPTZ                  |                                                  |

Indexes: `(email)`, `(role)`, `(aadhar_number)`, partial `WHERE deleted_at IS NULL`

---

### Table 4: `employees`

Salaried/contractual staff. Separate from `users` (employees may not have app login).

| Column                           | Type                        | Notes                                        |
| -------------------------------- | --------------------------- | -------------------------------------------- |
| id                               | UUID PK                     |                                              |
| employee_code                    | VARCHAR(20) UNIQUE NOT NULL |                                              |
| user_id                          | UUID FK → users             | nullable — if employee also has app login    |
| full_name                        | VARCHAR(255) NOT NULL       |                                              |
| date_of_birth                    | DATE                        |                                              |
| gender                           | VARCHAR(20)                 |                                              |
| blood_group                      | VARCHAR(5)                  |                                              |
| aadhar_number                    | VARCHAR(12)                 |                                              |
| pan_number                       | VARCHAR(10)                 |                                              |
| phone                            | VARCHAR(20) NOT NULL        |                                              |
| alternate_phone                  | VARCHAR(20)                 |                                              |
| email                            | VARCHAR(255)                |                                              |
| curr_address_line1               | VARCHAR(255)                |                                              |
| curr_address_line2               | VARCHAR(255)                |                                              |
| curr_address_city                | VARCHAR(100)                |                                              |
| curr_address_state               | VARCHAR(100)                |                                              |
| curr_address_pincode             | VARCHAR(10)                 |                                              |
| perm_address_line1               | VARCHAR(255)                |                                              |
| perm_address_line2               | VARCHAR(255)                |                                              |
| perm_address_city                | VARCHAR(100)                |                                              |
| perm_address_state               | VARCHAR(100)                |                                              |
| perm_address_pincode             | VARCHAR(10)                 |                                              |
| is_perm_same_as_curr             | BOOLEAN DEFAULT false       |                                              |
| emergency_contact_name           | VARCHAR(255)                |                                              |
| emergency_contact_phone          | VARCHAR(20)                 |                                              |
| emergency_contact_relation       | VARCHAR(100)                |                                              |
| designation                      | VARCHAR(100) NOT NULL       |                                              |
| department                       | VARCHAR(100)                |                                              |
| employment_type                  | VARCHAR(30)                 | permanent / contractual / probation / intern |
| join_date                        | DATE NOT NULL               |                                              |
| confirmation_date                | DATE                        | End of probation                             |
| resignation_date                 | DATE                        |                                              |
| leaving_date                     | DATE                        |                                              |
| leaving_reason                   | TEXT                        |                                              |
| monthly_basic                    | NUMERIC(12,2) NOT NULL      | Basic salary                                 |
| hra                              | NUMERIC(12,2) DEFAULT 0     | House Rent Allowance                         |
| da                               | NUMERIC(12,2) DEFAULT 0     | Dearness Allowance                           |
| conveyance_allowance             | NUMERIC(12,2) DEFAULT 0     |                                              |
| medical_allowance                | NUMERIC(12,2) DEFAULT 0     |                                              |
| special_allowance                | NUMERIC(12,2) DEFAULT 0     |                                              |
| other_allowance                  | NUMERIC(12,2) DEFAULT 0     |                                              |
| pf_applicable                    | BOOLEAN DEFAULT false       |                                              |
| pf_account_number                | VARCHAR(22)                 |                                              |
| uan_number                       | VARCHAR(12)                 | Universal Account Number (EPF)               |
| esic_applicable                  | BOOLEAN DEFAULT false       |                                              |
| esi_number                       | VARCHAR(17)                 |                                              |
| bank_name                        | VARCHAR(100)                |                                              |
| bank_account_number              | VARCHAR(50)                 |                                              |
| bank_ifsc                        | VARCHAR(11)                 |                                              |
| bank_branch                      | VARCHAR(100)                |                                              |
| education_qualification          | VARCHAR(255)                |                                              |
| experience_before_joining_years  | NUMERIC(4,1)                |                                              |
| previous_employer                | VARCHAR(255)                |                                              |
| nominee_name                     | VARCHAR(255)                | EPF/insurance nominee                        |
| nominee_relation                 | VARCHAR(100)                |                                              |
| nominee_dob                      | DATE                        |                                              |
| nominee_aadhar                   | VARCHAR(12)                 |                                              |
| photo_drive_file_id              | TEXT                        |                                              |
| aadhar_drive_file_id             | TEXT                        | Aadhar scan                                  |
| pan_drive_file_id                | TEXT                        | PAN scan                                     |
| appointment_letter_drive_file_id | TEXT                        |                                              |
| is_active                        | BOOLEAN DEFAULT true        |                                              |
| created_at                       | TIMESTAMPTZ                 |                                              |
| updated_at                       | TIMESTAMPTZ                 |                                              |
| deleted_at                       | TIMESTAMPTZ                 |                                              |

Indexes: `(employee_code)`, `(aadhar_number)`, `(department)`, `(employment_type)`, `(is_active)`, `(user_id)`

---

### Table 5: `wage_labours`

Daily/hourly site workers. Full PII capture.

| Column                     | Type                        | Notes                                                                        |
| -------------------------- | --------------------------- | ---------------------------------------------------------------------------- |
| id                         | UUID PK                     |                                                                              |
| labour_code                | VARCHAR(20) UNIQUE NOT NULL |                                                                              |
| full_name                  | VARCHAR(255) NOT NULL       |                                                                              |
| date_of_birth              | DATE                        |                                                                              |
| gender                     | VARCHAR(20)                 |                                                                              |
| blood_group                | VARCHAR(5)                  |                                                                              |
| aadhar_number              | VARCHAR(12)                 |                                                                              |
| pan_number                 | VARCHAR(10)                 | If available                                                                 |
| phone                      | VARCHAR(20)                 |                                                                              |
| alternate_phone            | VARCHAR(20)                 |                                                                              |
| curr_address_line1         | VARCHAR(255)                |                                                                              |
| curr_address_line2         | VARCHAR(255)                |                                                                              |
| curr_address_city          | VARCHAR(100)                |                                                                              |
| curr_address_state         | VARCHAR(100)                |                                                                              |
| curr_address_pincode       | VARCHAR(10)                 |                                                                              |
| perm_address_line1         | VARCHAR(255)                |                                                                              |
| perm_address_line2         | VARCHAR(255)                |                                                                              |
| perm_address_city          | VARCHAR(100)                |                                                                              |
| perm_address_state         | VARCHAR(100)                |                                                                              |
| perm_address_pincode       | VARCHAR(10)                 |                                                                              |
| is_perm_same_as_curr       | BOOLEAN DEFAULT false       |                                                                              |
| emergency_contact_name     | VARCHAR(255)                |                                                                              |
| emergency_contact_phone    | VARCHAR(20)                 |                                                                              |
| emergency_contact_relation | VARCHAR(100)                |                                                                              |
| trade                      | VARCHAR(100) NOT NULL       | mason, carpenter, electrician, plumber, painter, helper, welder, bar-bender… |
| skill_level                | VARCHAR(30)                 | unskilled / semi_skilled / skilled / highly_skilled                          |
| rate_type                  | VARCHAR(10) NOT NULL        | daily / hourly                                                               |
| daily_rate                 | NUMERIC(10,2)               |                                                                              |
| hourly_rate                | NUMERIC(10,2)               |                                                                              |
| ot_multiplier              | NUMERIC(4,2) DEFAULT 1.5    | Overtime rate multiplier                                                     |
| contractor_id              | UUID FK → self              | Gang master / sub-contractor link                                            |
| is_gang_leader             | BOOLEAN DEFAULT false       |                                                                              |
| pf_applicable              | BOOLEAN DEFAULT false       |                                                                              |
| pf_account_number          | VARCHAR(22)                 |                                                                              |
| uan_number                 | VARCHAR(12)                 |                                                                              |
| esic_applicable            | BOOLEAN DEFAULT false       |                                                                              |
| esi_number                 | VARCHAR(17)                 |                                                                              |
| bank_name                  | VARCHAR(100)                |                                                                              |
| bank_account_number        | VARCHAR(50)                 |                                                                              |
| bank_ifsc                  | VARCHAR(11)                 |                                                                              |
| safety_induction_done      | BOOLEAN DEFAULT false       |                                                                              |
| safety_induction_date      | DATE                        |                                                                              |
| medical_fitness_date       | DATE                        |                                                                              |
| medical_fitness_expiry     | DATE                        |                                                                              |
| photo_drive_file_id        | TEXT                        |                                                                              |
| aadhar_drive_file_id       | TEXT                        |                                                                              |
| is_active                  | BOOLEAN DEFAULT true        |                                                                              |
| created_at                 | TIMESTAMPTZ                 |                                                                              |
| updated_at                 | TIMESTAMPTZ                 |                                                                              |
| deleted_at                 | TIMESTAMPTZ                 |                                                                              |

Indexes: `(labour_code)`, `(trade)`, `(skill_level)`, `(contractor_id)`, `(aadhar_number)`

---

### Table 6: `tenders`

Core parent entity. Replaces "contracts". Tracks the full tender lifecycle from enquiry to award and execution.

| Column                     | Type                                 | Notes                                                                                                                                                                    |
| -------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| id                         | UUID PK                              | Internal system key                                                                                                                                                      |
| tender_id                  | VARCHAR(50) UNIQUE NOT NULL          | **User-entered, mandatory** — internal reference e.g. "AGCON-T-2026-001"                                                                                                 |
| tender_number              | VARCHAR(200) NOT NULL                | **User-entered, mandatory** — official NIT/tender notice number from authority                                                                                           |
| nit_number                 | VARCHAR(200)                         | Notice Inviting Tender number (may differ from tender_number)                                                                                                            |
| title                      | VARCHAR(1000) NOT NULL               | Short name of work                                                                                                                                                       |
| description_of_work        | TEXT                                 | Detailed description of scope                                                                                                                                            |
| scope_notes                | TEXT                                 | Internal scope breakdown, BOQ highlights                                                                                                                                 |
| type                       | VARCHAR(50) NOT NULL                 | open / limited / single_source / rate_contract / turnkey / epc / ppp                                                                                                     |
| category                   | VARCHAR(100) NOT NULL                | civil / electrical / mechanical / plumbing / hvac / interior / roads / bridges / flyover / water_supply / sewerage / drainage / railway / irrigation / building / others |
| sub_category               | VARCHAR(100)                         | More specific classification                                                                                                                                             |
| authority_name             | VARCHAR(255) NOT NULL                | Issuing authority e.g. "PWD Rajasthan", "NHAI", "NMMC"                                                                                                                   |
| authority_type             | VARCHAR(50)                          | central_govt / state_govt / municipal_corporation / psu / semi_govt / private                                                                                            |
| department                 | VARCHAR(255)                         | Specific department within authority                                                                                                                                     |
| circle_division            | VARCHAR(255)                         | PWD Circle, Division, Sub-Division                                                                                                                                       |
| authority_contact_person   | VARCHAR(255)                         |                                                                                                                                                                          |
| authority_contact_phone    | VARCHAR(20)                          |                                                                                                                                                                          |
| authority_contact_email    | VARCHAR(255)                         |                                                                                                                                                                          |
| location_name              | VARCHAR(255)                         | Friendly site name e.g. "NH-48 Bypass, Km 12-18"                                                                                                                         |
| location_address           | TEXT                                 | Full address                                                                                                                                                             |
| location_city              | VARCHAR(100)                         |                                                                                                                                                                          |
| location_district          | VARCHAR(100)                         |                                                                                                                                                                          |
| location_state             | VARCHAR(100) NOT NULL                |                                                                                                                                                                          |
| location_pincode           | VARCHAR(10)                          |                                                                                                                                                                          |
| location_latitude          | NUMERIC(10,7)                        | GPS coordinates                                                                                                                                                          |
| location_longitude         | NUMERIC(10,7)                        |                                                                                                                                                                          |
| tender_value               | NUMERIC(15,2) NOT NULL               | Official estimated cost                                                                                                                                                  |
| bid_value                  | NUMERIC(15,2)                        | Our submitted bid amount                                                                                                                                                 |
| emd_amount                 | NUMERIC(12,2)                        | Earnest Money Deposit required                                                                                                                                           |
| emd_exemption              | BOOLEAN DEFAULT false                |                                                                                                                                                                          |
| emd_form                   | VARCHAR(30)                          | dd / bank_guarantee / online / exempted                                                                                                                                  |
| emd_reference_number       | VARCHAR(100)                         | DD number / BG number                                                                                                                                                    |
| emd_drive_file_id          | TEXT                                 | Scanned EMD proof                                                                                                                                                        |
| performance_guarantee_pct  | NUMERIC(5,2)                         | % of contract value                                                                                                                                                      |
| mobilization_advance_pct   | NUMERIC(5,2)                         |                                                                                                                                                                          |
| retention_pct              | NUMERIC(5,2)                         |                                                                                                                                                                          |
| bid_start_date             | DATE                                 | Bidding opens (document download start)                                                                                                                                  |
| bid_end_date               | DATE NOT NULL                        | Submission deadline                                                                                                                                                      |
| pre_bid_meeting_date       | DATE                                 |                                                                                                                                                                          |
| technical_bid_opening_date | DATE                                 |                                                                                                                                                                          |
| financial_bid_opening_date | DATE                                 |                                                                                                                                                                          |
| period_of_work_days        | INTEGER                              | Total permitted construction period                                                                                                                                      |
| dl_period_months           | INTEGER                              | Defect Liability Period in months                                                                                                                                        |
| status                     | VARCHAR(30) NOT NULL DEFAULT 'draft' | draft / enquiry / pre_bid / bidding / under_evaluation / won / lost / withdrawn / cancelled                                                                              |
| result_date                | DATE                                 | When result was announced                                                                                                                                                |
| is_won                     | BOOLEAN                              | true = won, false = lost, null = pending                                                                                                                                 |
| allotted_to_company        | VARCHAR(500)                         | If lost: competitor company awarded the work                                                                                                                             |
| allotted_value             | NUMERIC(15,2)                        | Competitor's bid value                                                                                                                                                   |
| l1_value                   | NUMERIC(15,2)                        | Lowest bid (L1) value                                                                                                                                                    |
| l2_value                   | NUMERIC(15,2)                        | Second lowest bid                                                                                                                                                        |
| our_rank                   | INTEGER                              | Our rank among bidders (1 = L1)                                                                                                                                          |
| work_order_number          | VARCHAR(100)                         | Authority-issued WO number after winning                                                                                                                                 |
| work_order_date            | DATE                                 |                                                                                                                                                                          |
| work_start_date            | DATE                                 | Actual/planned start after award                                                                                                                                         |
| work_end_date              | DATE                                 | Scheduled completion                                                                                                                                                     |
| agreement_number           | VARCHAR(100)                         | Agreement/contract number                                                                                                                                                |
| agreement_date             | DATE                                 |                                                                                                                                                                          |
| agreement_drive_file_id    | TEXT                                 | Signed agreement on Drive                                                                                                                                                |
| assigned_manager_id        | UUID FK → users                      | Project/bid manager                                                                                                                                                      |
| bid_prepared_by            | UUID FK → users                      | Person who prepared the bid                                                                                                                                              |
| created_by                 | UUID NOT NULL FK → users             |                                                                                                                                                                          |
| created_at                 | TIMESTAMPTZ DEFAULT now()            |                                                                                                                                                                          |
| updated_at                 | TIMESTAMPTZ DEFAULT now()            |                                                                                                                                                                          |
| deleted_at                 | TIMESTAMPTZ                          |                                                                                                                                                                          |

Indexes: `(tender_id)`, `(tender_number)`, `(status)`, `(category)`, `(authority_name)` trigram, `(authority_type)`, `(location_state)`, `(bid_end_date)`, `(assigned_manager_id)`, `(is_won)`, compound `(status, bid_end_date)`

---

### Table 7: `tender_documents`

Multiple documents per tender (NIT PDF, drawings, BOQ, technical specs, bid submission, etc.).

| Column          | Type                       | Notes                                                                                                        |
| --------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------ |
| id              | UUID PK                    |                                                                                                              |
| tender_id       | UUID NOT NULL FK → tenders |                                                                                                              |
| document_type   | VARCHAR(100) NOT NULL      | nit / drawing / boq / technical_spec / financial_bid / emd / agreement / work_order / correspondence / other |
| document_name   | VARCHAR(500) NOT NULL      |                                                                                                              |
| drive_file_id   | TEXT NOT NULL              |                                                                                                              |
| drive_view_link | TEXT                       | Cached shareable link                                                                                        |
| file_size_bytes | BIGINT                     |                                                                                                              |
| uploaded_by     | UUID NOT NULL FK → users   |                                                                                                              |
| created_at      | TIMESTAMPTZ DEFAULT now()  |                                                                                                              |

Indexes: `(tender_id)`, `(document_type)`

---

### Table 8: `work_orders`

Scoped work items. Optionally linked to a tender; can be standalone.

| Column                         | Type                                 | Notes                                                 |
| ------------------------------ | ------------------------------------ | ----------------------------------------------------- |
| id                             | UUID PK                              |                                                       |
| wo_number                      | VARCHAR(50) UNIQUE NOT NULL          | System-generated e.g. WO-2026-0001                    |
| wo_reference                   | VARCHAR(200)                         | Authority-issued WO reference number                  |
| tender_id                      | UUID FK → tenders                    | **Nullable** — standalone WO allowed                  |
| title                          | VARCHAR(1000) NOT NULL               |                                                       |
| scope_of_work                  | TEXT                                 | Detailed scope                                        |
| boq_reference                  | TEXT                                 | Bill of Quantities reference/highlights               |
| wo_value                       | NUMERIC(15,2) NOT NULL               |                                                       |
| mobilization_advance_amount    | NUMERIC(15,2) DEFAULT 0              |                                                       |
| mobilization_advance_recovered | NUMERIC(15,2) DEFAULT 0              |                                                       |
| start_date                     | DATE                                 |                                                       |
| end_date                       | DATE                                 | Scheduled completion                                  |
| actual_start_date              | DATE                                 |                                                       |
| actual_completion_date         | DATE                                 |                                                       |
| extended_date                  | DATE                                 | Extension granted                                     |
| extension_reason               | TEXT                                 |                                                       |
| completion_percentage          | NUMERIC(5,2) DEFAULT 0               |                                                       |
| priority                       | VARCHAR(20) DEFAULT 'medium'         | low / medium / high / critical                        |
| status                         | VARCHAR(30) NOT NULL DEFAULT 'draft' | draft / in_progress / on_hold / completed / cancelled |
| assigned_engineer_id           | UUID FK → users                      | Primary engineer                                      |
| site_engineer_id               | UUID FK → users                      | On-site engineer                                      |
| foreman_name                   | VARCHAR(255)                         |                                                       |
| location_name                  | VARCHAR(255)                         |                                                       |
| location_address               | TEXT                                 |                                                       |
| location_state                 | VARCHAR(100)                         |                                                       |
| wo_drive_file_id               | TEXT                                 | WO document                                           |
| created_by                     | UUID NOT NULL FK → users             |                                                       |
| created_at                     | TIMESTAMPTZ                          |                                                       |
| updated_at                     | TIMESTAMPTZ                          |                                                       |
| deleted_at                     | TIMESTAMPTZ                          |                                                       |

Indexes: `(wo_number)`, `(tender_id)`, `(status)`, `(priority)`, `(assigned_engineer_id)`, `(start_date, end_date)`

---

### Table 9: `vendors`

Vendor master list (suppliers, subcontractors, service providers).

| Column              | Type                        | Notes                                                                                               |
| ------------------- | --------------------------- | --------------------------------------------------------------------------------------------------- |
| id                  | UUID PK                     |                                                                                                     |
| vendor_code         | VARCHAR(20) UNIQUE NOT NULL |                                                                                                     |
| name                | VARCHAR(500) NOT NULL       | GIN trigram index                                                                                   |
| trade_name          | VARCHAR(500)                | If different from legal name                                                                        |
| vendor_type         | VARCHAR(50)                 | material_supplier / subcontractor / service_provider / labour_contractor / equipment_rental / other |
| gstin               | VARCHAR(15)                 |                                                                                                     |
| pan_number          | VARCHAR(10)                 |                                                                                                     |
| msme_registered     | BOOLEAN DEFAULT false       |                                                                                                     |
| msme_number         | VARCHAR(50)                 |                                                                                                     |
| phone               | VARCHAR(20)                 |                                                                                                     |
| alternate_phone     | VARCHAR(20)                 |                                                                                                     |
| email               | VARCHAR(255)                |                                                                                                     |
| contact_person_name | VARCHAR(255)                |                                                                                                     |
| address_line1       | VARCHAR(255)                |                                                                                                     |
| address_line2       | VARCHAR(255)                |                                                                                                     |
| city                | VARCHAR(100)                |                                                                                                     |
| state               | VARCHAR(100)                |                                                                                                     |
| pincode             | VARCHAR(10)                 |                                                                                                     |
| bank_name           | VARCHAR(100)                |                                                                                                     |
| bank_account_number | VARCHAR(50)                 |                                                                                                     |
| bank_ifsc           | VARCHAR(11)                 |                                                                                                     |
| bank_branch         | VARCHAR(100)                |                                                                                                     |
| payment_terms_days  | INTEGER DEFAULT 30          | Credit period in days                                                                               |
| is_active           | BOOLEAN DEFAULT true        |                                                                                                     |
| created_at          | TIMESTAMPTZ                 |                                                                                                     |
| updated_at          | TIMESTAMPTZ                 |                                                                                                     |
| deleted_at          | TIMESTAMPTZ                 |                                                                                                     |

Indexes: `(vendor_code)`, `(vendor_type)`, `(gstin)`, `(name)` GIN trigram, `(is_active)`

---

### Table 10: `bills`

Payables (expenses). Optionally linked to a tender and/or work order.

| Column                     | Type                                   | Notes                                                                                                       |
| -------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| id                         | UUID PK                                |                                                                                                             |
| bill_number                | VARCHAR(50) UNIQUE NOT NULL            | System-generated e.g. BILL-2026-0001                                                                        |
| tender_id                  | UUID FK → tenders                      | **Nullable** — personal/standalone bill                                                                     |
| work_order_id              | UUID FK → work_orders                  | **Nullable**                                                                                                |
| vendor_id                  | UUID FK → vendors                      | **Nullable** — quick entry without vendor master                                                            |
| vendor_name                | VARCHAR(500) NOT NULL                  | Denormalized for quick entry                                                                                |
| vendor_gstin               | VARCHAR(15)                            |                                                                                                             |
| vendor_pan                 | VARCHAR(10)                            |                                                                                                             |
| vendor_invoice_number      | VARCHAR(200)                           | Vendor's own invoice/bill number                                                                            |
| bill_date                  | DATE NOT NULL                          |                                                                                                             |
| due_date                   | DATE                                   |                                                                                                             |
| receipt_date               | DATE                                   | When physical bill received                                                                                 |
| category                   | VARCHAR(100) NOT NULL                  | material / labour / equipment / subcontract / professional_service / overhead / transport / utility / other |
| narration                  | TEXT                                   | Detailed description of what was purchased                                                                  |
| amount                     | NUMERIC(15,2) NOT NULL                 | Pre-tax base amount                                                                                         |
| cgst_rate                  | NUMERIC(5,2) DEFAULT 0                 | %                                                                                                           |
| cgst_amount                | NUMERIC(12,2) DEFAULT 0                |                                                                                                             |
| sgst_rate                  | NUMERIC(5,2) DEFAULT 0                 | %                                                                                                           |
| sgst_amount                | NUMERIC(12,2) DEFAULT 0                |                                                                                                             |
| igst_rate                  | NUMERIC(5,2) DEFAULT 0                 | %                                                                                                           |
| igst_amount                | NUMERIC(12,2) DEFAULT 0                |                                                                                                             |
| tds_rate                   | NUMERIC(5,2) DEFAULT 0                 | % deducted at source                                                                                        |
| tds_amount                 | NUMERIC(12,2) DEFAULT 0                |                                                                                                             |
| other_deductions           | NUMERIC(12,2) DEFAULT 0                |                                                                                                             |
| other_deductions_narration | VARCHAR(500)                           |                                                                                                             |
| total_amount               | NUMERIC(15,2) NOT NULL                 | amount + GST - TDS - deductions                                                                             |
| status                     | VARCHAR(30) NOT NULL DEFAULT 'pending' | pending / approved / paid / disputed / cancelled                                                            |
| approved_by                | UUID FK → users                        |                                                                                                             |
| approved_at                | TIMESTAMPTZ                            |                                                                                                             |
| payment_date               | DATE                                   |                                                                                                             |
| payment_mode               | VARCHAR(30)                            | cash / cheque / neft / rtgs / upi / dd / bank_transfer                                                      |
| payment_reference          | VARCHAR(200)                           | Cheque no. / UTR / DD no.                                                                                   |
| payment_bank_name          | VARCHAR(100)                           | Our bank from which payment made                                                                            |
| drive_file_id              | TEXT                                   | Scanned bill/invoice                                                                                        |
| created_by                 | UUID NOT NULL FK → users               |                                                                                                             |
| created_at                 | TIMESTAMPTZ                            |                                                                                                             |
| updated_at                 | TIMESTAMPTZ                            |                                                                                                             |
| deleted_at                 | TIMESTAMPTZ                            |                                                                                                             |

Indexes: `(bill_number)`, `(tender_id)`, `(work_order_id)`, `(vendor_id)`, `(status)`, `(bill_date)`, `(due_date)`, `(category)`, compound `(tender_id, status)`, compound `(status, due_date)` for overdue detection

---

### Table 11: `invoices`

Receivables (billed to clients). Optionally linked to a tender/work order.

| Column                     | Type                                 | Notes                                                                                 |
| -------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------- |
| id                         | UUID PK                              |                                                                                       |
| invoice_number             | VARCHAR(50) UNIQUE NOT NULL          | System-generated e.g. INV-2026-0001                                                   |
| running_bill_number        | INTEGER                              | RA Bill No. for progressive billing (1, 2, 3…)                                        |
| tender_id                  | UUID FK → tenders                    | **Nullable** — standalone invoice                                                     |
| work_order_id              | UUID FK → work_orders                | **Nullable**                                                                          |
| client_name                | VARCHAR(500) NOT NULL                |                                                                                       |
| client_gstin               | VARCHAR(15)                          |                                                                                       |
| client_pan                 | VARCHAR(10)                          |                                                                                       |
| billing_address            | TEXT                                 |                                                                                       |
| invoice_date               | DATE NOT NULL                        |                                                                                       |
| due_date                   | DATE                                 |                                                                                       |
| measurement_book_number    | VARCHAR(100)                         | MB reference                                                                          |
| joint_measurement_date     | DATE                                 | Date of joint measurement                                                             |
| period_from                | DATE                                 | Work period covered                                                                   |
| period_to                  | DATE                                 |                                                                                       |
| amount                     | NUMERIC(15,2) NOT NULL               | Pre-tax amount                                                                        |
| cgst_rate                  | NUMERIC(5,2) DEFAULT 0               |                                                                                       |
| cgst_amount                | NUMERIC(12,2) DEFAULT 0              |                                                                                       |
| sgst_rate                  | NUMERIC(5,2) DEFAULT 0               |                                                                                       |
| sgst_amount                | NUMERIC(12,2) DEFAULT 0              |                                                                                       |
| igst_rate                  | NUMERIC(5,2) DEFAULT 0               |                                                                                       |
| igst_amount                | NUMERIC(12,2) DEFAULT 0              |                                                                                       |
| tds_rate                   | NUMERIC(5,2) DEFAULT 0               | Client deducts TDS                                                                    |
| tds_amount                 | NUMERIC(12,2) DEFAULT 0              |                                                                                       |
| retention_pct              | NUMERIC(5,2) DEFAULT 0               | Retention withheld by client                                                          |
| retention_amount           | NUMERIC(12,2) DEFAULT 0              |                                                                                       |
| mob_advance_deduction      | NUMERIC(12,2) DEFAULT 0              | Mobilization advance recovery                                                         |
| other_deductions           | NUMERIC(12,2) DEFAULT 0              |                                                                                       |
| other_deductions_narration | VARCHAR(500)                         |                                                                                       |
| gross_amount               | NUMERIC(15,2) NOT NULL               | amount + GST                                                                          |
| net_payable                | NUMERIC(15,2) NOT NULL               | After all deductions                                                                  |
| status                     | VARCHAR(30) NOT NULL DEFAULT 'draft' | draft / submitted / approved / partially_paid / paid / overdue / disputed / cancelled |
| payment_date               | DATE                                 |                                                                                       |
| payment_reference          | VARCHAR(200)                         |                                                                                       |
| payment_mode               | VARCHAR(30)                          |                                                                                       |
| amount_received            | NUMERIC(15,2) DEFAULT 0              | Cumulative received                                                                   |
| drive_file_id              | TEXT                                 |                                                                                       |
| created_by                 | UUID NOT NULL FK → users             |                                                                                       |
| created_at                 | TIMESTAMPTZ                          |                                                                                       |
| updated_at                 | TIMESTAMPTZ                          |                                                                                       |
| deleted_at                 | TIMESTAMPTZ                          |                                                                                       |

Indexes: `(invoice_number)`, `(tender_id)`, `(work_order_id)`, `(status)`, `(invoice_date)`, `(due_date)`, compound `(tender_id, running_bill_number)` unique

---

### Table 12: `attendance`

One record per person per day. Polymorphic across users, employees, wage_labours.

| Column              | Type                     | Notes                                                                       |
| ------------------- | ------------------------ | --------------------------------------------------------------------------- |
| id                  | UUID PK                  |                                                                             |
| attendance_date     | DATE NOT NULL            |                                                                             |
| entity_type         | VARCHAR(20) NOT NULL     | user / employee / wage_labour                                               |
| entity_id           | UUID NOT NULL            |                                                                             |
| tender_id           | UUID FK → tenders        | Which tender's site                                                         |
| work_order_id       | UUID FK → work_orders    | More specific site context                                                  |
| status              | VARCHAR(20) NOT NULL     | present / absent / half_day / leave / holiday / weekly_off                  |
| leave_type          | VARCHAR(50)              | casual / sick / earned / unpaid / maternity / paternity (if status = leave) |
| check_in            | TIME                     |                                                                             |
| check_out           | TIME                     |                                                                             |
| hours_worked        | NUMERIC(5,2)             |                                                                             |
| overtime_hours      | NUMERIC(5,2) DEFAULT 0   |                                                                             |
| daily_rate_override | NUMERIC(10,2)            | Overrides wage_labour rate for that day                                     |
| transport_allowance | NUMERIC(8,2) DEFAULT 0   | Daily site transport                                                        |
| food_allowance      | NUMERIC(8,2) DEFAULT 0   | Daily food/tea allowance                                                    |
| site_location       | VARCHAR(255)             | Physical site where attended                                                |
| remarks             | TEXT                     |                                                                             |
| marked_by           | UUID NOT NULL FK → users |                                                                             |
| created_at          | TIMESTAMPTZ              |                                                                             |
| updated_at          | TIMESTAMPTZ              |                                                                             |

**Unique constraint:** `(attendance_date, entity_type, entity_id)`
Indexes: `(entity_type, entity_id, attendance_date)`, `(work_order_id, attendance_date)`, `(tender_id, attendance_date)`, `(attendance_date)`

---

### Table 13: `stock_items`

Materials and consumables master.

| Column              | Type                             | Notes                                                                                                                                 |
| ------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| id                  | UUID PK                          |                                                                                                                                       |
| item_code           | VARCHAR(50) UNIQUE NOT NULL      |                                                                                                                                       |
| name                | VARCHAR(500) NOT NULL            | GIN trigram index                                                                                                                     |
| description         | TEXT                             |                                                                                                                                       |
| category            | VARCHAR(100) NOT NULL            | cement / steel / aggregate / bricks / sand / timber / pipes / electrical / plumbing / paint / hardware / safety / consumable / others |
| sub_category        | VARCHAR(100)                     |                                                                                                                                       |
| brand               | VARCHAR(100)                     |                                                                                                                                       |
| unit                | VARCHAR(20) NOT NULL             | kg / MT / m / m² / m³ / pcs / bag / litre / cubic_feet / running_metre                                                                |
| unit_cost           | NUMERIC(12,4) NOT NULL           | Current standard/last purchase cost                                                                                                   |
| hsn_code            | VARCHAR(10)                      | GST HSN code                                                                                                                          |
| cgst_rate           | NUMERIC(5,2) DEFAULT 0           | Default GST rate                                                                                                                      |
| sgst_rate           | NUMERIC(5,2) DEFAULT 0           |                                                                                                                                       |
| igst_rate           | NUMERIC(5,2) DEFAULT 0           |                                                                                                                                       |
| current_stock       | NUMERIC(12,4) NOT NULL DEFAULT 0 | Recomputed from transactions                                                                                                          |
| reorder_level       | NUMERIC(12,4) DEFAULT 0          | Alert threshold                                                                                                                       |
| max_stock_level     | NUMERIC(12,4)                    | Upper limit                                                                                                                           |
| storage_location    | VARCHAR(255)                     | Yard / godown location                                                                                                                |
| preferred_vendor_id | UUID FK → vendors                |                                                                                                                                       |
| is_active           | BOOLEAN DEFAULT true             |                                                                                                                                       |
| created_at          | TIMESTAMPTZ                      |                                                                                                                                       |
| updated_at          | TIMESTAMPTZ                      |                                                                                                                                       |
| deleted_at          | TIMESTAMPTZ                      |                                                                                                                                       |

Indexes: `(item_code)`, `(category)`, `(name)` GIN trigram, `(is_active)`, `(current_stock)` for low-stock queries

---

### Table 14: `stock_transactions`

Append-only stock ledger. Never updated or deleted.

| Column           | Type                           | Notes                                                                          |
| ---------------- | ------------------------------ | ------------------------------------------------------------------------------ |
| id               | UUID PK                        |                                                                                |
| stock_item_id    | UUID NOT NULL FK → stock_items |                                                                                |
| transaction_type | VARCHAR(20) NOT NULL           | receipt / issue / transfer_out / transfer_in / adjustment / return / write_off |
| quantity         | NUMERIC(12,4) NOT NULL         | Always positive; type determines direction                                     |
| unit_cost        | NUMERIC(12,4)                  | Cost at time of transaction                                                    |
| total_value      | NUMERIC(15,2)                  | quantity × unit_cost                                                           |
| tender_id        | UUID FK → tenders              | Which project this is for                                                      |
| work_order_id    | UUID FK → work_orders          |                                                                                |
| bill_id          | UUID FK → bills                | Links stock receipt to a bill                                                  |
| reference_number | VARCHAR(200)                   | Delivery challan / GRN number                                                  |
| transaction_date | DATE NOT NULL                  |                                                                                |
| remarks          | TEXT                           |                                                                                |
| created_by       | UUID NOT NULL FK → users       |                                                                                |
| created_at       | TIMESTAMPTZ DEFAULT now()      |                                                                                |

Indexes: `(stock_item_id, transaction_date)`, `(work_order_id)`, `(tender_id)`, `(transaction_type)`, `(transaction_date)`, `(bill_id)`

---

### Table 15: `hardware_tools`

Equipment and tools asset register.

| Column                  | Type                                     | Notes                                                                                                                                             |
| ----------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| id                      | UUID PK                                  |                                                                                                                                                   |
| asset_code              | VARCHAR(50) UNIQUE NOT NULL              |                                                                                                                                                   |
| name                    | VARCHAR(255) NOT NULL                    |                                                                                                                                                   |
| description             | TEXT                                     |                                                                                                                                                   |
| category                | VARCHAR(100) NOT NULL                    | hand_tool / power_tool / heavy_equipment / measuring_instrument / safety_equipment / vehicle / lifting_equipment / formwork / scaffolding / other |
| make                    | VARCHAR(100)                             | Manufacturer                                                                                                                                      |
| model                   | VARCHAR(100)                             |                                                                                                                                                   |
| serial_number           | VARCHAR(100)                             |                                                                                                                                                   |
| purchase_date           | DATE                                     |                                                                                                                                                   |
| purchase_cost           | NUMERIC(12,2)                            |                                                                                                                                                   |
| vendor_name             | VARCHAR(255)                             | Purchased from                                                                                                                                    |
| vendor_invoice_number   | VARCHAR(100)                             |                                                                                                                                                   |
| depreciation_rate_pct   | NUMERIC(5,2)                             | % per year (WDV method)                                                                                                                           |
| current_value           | NUMERIC(12,2)                            | Book value                                                                                                                                        |
| insurance_policy_number | VARCHAR(100)                             |                                                                                                                                                   |
| insurance_company       | VARCHAR(200)                             |                                                                                                                                                   |
| insurance_expiry_date   | DATE                                     |                                                                                                                                                   |
| last_service_date       | DATE                                     |                                                                                                                                                   |
| next_service_due        | DATE                                     |                                                                                                                                                   |
| service_interval_days   | INTEGER                                  |                                                                                                                                                   |
| service_notes           | TEXT                                     |                                                                                                                                                   |
| condition               | VARCHAR(20) NOT NULL DEFAULT 'good'      | new / good / fair / poor / scrapped                                                                                                               |
| status                  | VARCHAR(30) NOT NULL DEFAULT 'available' | available / assigned / in_maintenance / scrapped                                                                                                  |
| assigned_to_entity_type | VARCHAR(20)                              | user / employee / work_order — nullable                                                                                                           |
| assigned_to_entity_id   | UUID                                     | nullable                                                                                                                                          |
| assigned_since          | DATE                                     |                                                                                                                                                   |
| current_location        | VARCHAR(255)                             | Yard / site name                                                                                                                                  |
| photo_drive_file_id     | TEXT                                     |                                                                                                                                                   |
| created_at              | TIMESTAMPTZ                              |                                                                                                                                                   |
| updated_at              | TIMESTAMPTZ                              |                                                                                                                                                   |
| deleted_at              | TIMESTAMPTZ                              |                                                                                                                                                   |

Indexes: `(asset_code)`, `(category)`, `(status)`, `(condition)`, `(assigned_to_entity_type, assigned_to_entity_id)`, `(next_service_due)`, `(insurance_expiry_date)`

---

### Table 16: `hardware_assignments`

Append-only history of every assignment and return event.

| Column           | Type                               | Notes                               |
| ---------------- | ---------------------------------- | ----------------------------------- |
| id               | UUID PK                            |                                     |
| hardware_id      | UUID NOT NULL FK → hardware_tools  |                                     |
| entity_type      | VARCHAR(20) NOT NULL               | user / employee / work_order        |
| entity_id        | UUID NOT NULL                      |                                     |
| assigned_at      | TIMESTAMPTZ NOT NULL DEFAULT now() |                                     |
| assigned_by      | UUID NOT NULL FK → users           |                                     |
| returned_at      | TIMESTAMPTZ                        |                                     |
| return_condition | VARCHAR(20)                        | good / fair / poor / damaged / lost |
| remarks          | TEXT                               |                                     |

Indexes: `(hardware_id, assigned_at)`, `(entity_type, entity_id)`, `(returned_at)` WHERE returned_at IS NULL for active assignments

---

### Table 17: `notes`

Polymorphic comments — any entity can have threaded notes from any user.

```sql
CREATE TABLE notes (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type     VARCHAR(50) NOT NULL
                  CHECK (entity_type IN (
                    'tender','work_order','bill','invoice',
                    'employee','wage_labour','stock_item',
                    'hardware_tool','user','attendance','vendor'
                  )),
  entity_id       UUID NOT NULL,
  content         TEXT NOT NULL,
  is_internal     BOOLEAN NOT NULL DEFAULT true,
  author_id       UUID NOT NULL REFERENCES users(id),
  parent_note_id  UUID REFERENCES notes(id),   -- single-level threading
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at      TIMESTAMPTZ
);
```

Indexes: `(entity_type, entity_id)`, `(author_id)`, `(parent_note_id)`, `(created_at DESC)`

---

### Table 18: `audit_logs`

Immutable event log. Insert-only.

| Column     | Type                      | Notes                                         |
| ---------- | ------------------------- | --------------------------------------------- |
| id         | BIGSERIAL PK              | Sequential for insert performance             |
| table_name | VARCHAR(100) NOT NULL     |                                               |
| record_id  | UUID NOT NULL             |                                               |
| action     | VARCHAR(20) NOT NULL      | INSERT / UPDATE / SOFT_DELETE / STATUS_CHANGE |
| changed_by | UUID FK → users           | nullable for system actions                   |
| changed_at | TIMESTAMPTZ DEFAULT now() |                                               |
| old_values | JSONB                     | Snapshot before change                        |
| new_values | JSONB                     | Snapshot after change                         |
| ip_address | INET                      |                                               |
| request_id | UUID                      | Correlates to Pino request ID                 |

Indexes: `(table_name, record_id)`, `(changed_by)`, `(changed_at DESC)`, GIN `(old_values)`, GIN `(new_values)`
**Partition by month (RANGE on changed_at) once >1M rows. Never updated or deleted.**

---

### Table 19: `number_sequences`

Race-safe sequential ID generation.

```sql
CREATE TABLE number_sequences (
  id          SERIAL PRIMARY KEY,
  prefix      VARCHAR(20) UNIQUE NOT NULL,
  last_value  INTEGER NOT NULL DEFAULT 0,
  year        INTEGER NOT NULL,   -- reset per year
  UNIQUE (prefix, year)
);
-- Seed: ('TND', 2026), ('WO', 2026), ('BILL', 2026), ('INV', 2026)
```

`SELECT ... FOR UPDATE` in transaction. Generates: `TND-2026-0001`, `WO-2026-0001`, `BILL-2026-0001`, `INV-2026-0001`

---

### Materialized Views (Insights)

| View                            | Refresh Trigger                     | Purpose                                            |
| ------------------------------- | ----------------------------------- | -------------------------------------------------- |
| `mv_tender_financials`          | 15min + after bill/invoice mutation | Revenue, costs, margin per tender                  |
| `mv_monthly_attendance_summary` | 15min + after attendance bulk mark  | Counts and labour cost by month                    |
| `mv_labour_cost_by_workorder`   | 15min + after attendance mutation   | Wage aggregated per WO                             |
| `mv_stock_valuation`            | 15min + after stock transaction     | qty × unit_cost per item                           |
| `mv_tender_pipeline`            | 15min                               | Status distribution, win/loss rate, bid conversion |
| `mv_vendor_spend`               | 15min                               | Total spend per vendor (for top-vendor insight)    |

All refreshed with `REFRESH MATERIALIZED VIEW CONCURRENTLY`. pg_cron for schedule; Bull queue for on-demand post-mutation refresh.

---

### PII Notes

Aadhar numbers, PAN, bank account numbers, and addresses are stored as plaintext for operational use. **Recommended hardening** (Phase 6): encrypt these columns at rest using PostgreSQL `pgcrypto` (`pgp_sym_encrypt`) with a key stored in env config. Application decrypts on read. This is a conscious decision — flagged for security hardening phase.

---

## 2. Backend Architecture (Express.js)

### Directory Layout

```
/server/src/
  config/          db.js, redis.js, env.js, logger.js (Pino)
  migrations/      YYYYMMDDHHMMSS_name.js (19+ migration files)
  middleware/      auth.js, rbac.js, validate.js, errorHandler.js,
                   requestLogger.js, rateLimiter.js
  services/        googleDrive.js  -- Drive API (Service Account)
                   numberGen.js    -- Sequential ID generation
                   auditLog.js     -- Audit write helper
                   bullQueue.js    -- Bull queue for MV refresh jobs
  domains/
    auth/          router.js + service.js + schema.js (Joi)
    users/
    employees/
    wage-labours/
    attendance/
    tenders/       (was contracts)
    tender-docs/
    work-orders/
    vendors/
    bills/
    invoices/
    stock/
    hardware/
    notes/
    insights/
    audit/
    company/       company_profile + contractor_registrations
  utils/           paginate.js, dbHelpers.js, errors.js
  app.js
  server.js
```

### Middleware Stack (in order)

1. `helmet()` — security headers
2. `cors(whitelist)`
3. `express.json({ limit: '5mb' })`
4. Pino-HTTP request logger (assigns UUID request_id)
5. `rateLimiter.global` — 200 req/min per IP
6. `/api/v1/auth/*` — unprotected, stricter rate limit (10/min)
7. `authenticate` — verifies RS256 JWT, attaches `req.user`, checks Redis JTI blacklist
8. Domain routers
9. `notFoundHandler`
10. `errorHandler` — formats Joi errors to field-level 422 responses

### Auth Strategy

- RS256 JWT: access token (15min, in-memory on client) + refresh token (7 days, HttpOnly cookie)
- Redis JTI blacklist on logout
- RBAC: `requireRole('admin', 'manager')` middleware factory

### Service Layer Pattern

Thin controller → service (business rules + Knex + audit writes).
Multi-table ops wrapped in `db.transaction(async trx => { ... })`.

### API Routes (`/api/v1/...`)

```
auth/               login, logout, refresh, me
users/              CRUD
company/            GET/PATCH profile, GET/POST/PATCH registrations
employees/          CRUD, /:id/attendance
wage-labours/       CRUD, /:id/attendance
attendance/         list, single POST, bulk POST, PATCH/:id, DELETE/:id
tenders/            CRUD, /:id/work-orders, /:id/bills, /:id/invoices, /:id/summary, /:id/documents
tender-docs/        POST upload, DELETE/:docId
work-orders/        CRUD, /:id/attendance, /:id/stock-usage, /:id/bills, /:id/invoices
vendors/            CRUD, /:id/bills
bills/              CRUD, /:id/approve, /:id/mark-paid, /:id/upload
invoices/           CRUD, /:id/mark-paid, /:id/upload
stock/              CRUD, /:id/transactions, /low-stock, POST /transactions
hardware/           CRUD, /:id/assign, /:id/return, /:id/history
notes/              GET/POST /:entityType/:entityId, PATCH/:noteId, DELETE/:noteId
insights/           dashboard, tender-pipeline, tender-profitability, labour-costs,
                    attendance-summary, cash-flow, stock-valuation, vendor-spend
audit/              GET list (admin only)
```

### Insights Computation

- Materialized views for stable heavy aggregations (pg_cron 15min)
- Redis cache (5min TTL) for dynamic filtered reports
- Bull queue triggers CONCURRENT MV refresh after key mutations

---

## 3. Frontend Architecture (SvelteKit)

### Tech Choices

- SvelteKit 5 (SPA mode), Tailwind CSS v4 + shadcn-svelte
- Axios with auth interceptor + silent 401 refresh
- TanStack Table for sortable/filterable data grids
- Chart.js via svelte-chartjs
- Superforms for form handling, date-fns for formatting

### Route Structure

```
/login
/dashboard
/tenders                list with pipeline view, /new, /:id (tabs: Overview|Documents|WOs|Bills|Invoices|Notes|History), /:id/edit
/work-orders            list, /new, /:id, /:id/edit
/bills                  list, /new, /:id
/invoices               list, /new, /:id
/attendance             grid (people × days), /:entityType/:id history
/employees              list, /new, /:id
/wage-labours           list, /new, /:id
/vendors                list, /new, /:id
/stock                  list, /:id, /transactions
/hardware               list, /:id
/company                profile page + registrations tab (admin)
/users                  admin only
/insights               dashboard, /tenders, /labour, /cash-flow, /vendor-spend
/audit                  admin only
```

### Key UI Components

- **TenderKanban / TenderList** — switchable view: Kanban by status OR table
- **AttendanceGrid** — 2D matrix (people × days), virtualized, inline popover, bulk mark
- **NoteThread** — composer + threaded list, 30s polling, reply support
- **InsightsDashboard** — KPI cards, tender pipeline funnel, cash flow chart, attendance heatmap, low-stock + expiry alerts (contractor registrations, insurance), recent audit feed
- **Entity Detail** — consistent tab layout across all entities

---

## 4. Google Drive File Storage

**Setup:** Service Account + Drive API. Share target root folder with Service Account email. Key JSON in `.env`.

**Upload:** `POST /:entity/:id/upload` → Multer (memory, 20MB max) → `googleDrive.uploadFile()` → store `drive_file_id`.

**Folder structure:**

```
AggarwalConstruction/
  Tenders/ (sub-folders per tender_id)
  WorkOrders/
  Bills/
  Invoices/
  Employees/
  WageLabours/
  Hardware/
  Company/
```

**npm:** `googleapis` — Service Account auth via JWT, no user OAuth needed.

---

## 5. Docker Setup

```yaml
services:
  db:
    image: postgres:16-alpine
    environment: { POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD }
    volumes: [pgdata:/var/lib/postgresql/data]
  redis:
    image: redis:7-alpine
    volumes: [redisdata:/data]
  server:
    build: ./server
    env_file: .env
    depends_on: [db, redis]
    ports: ["3000:3000"]
  client:
    build: ./client
    ports: ["5173:5173"]
volumes: { pgdata, redisdata }
```

Production: Nginx reverse proxy + Certbot SSL + SvelteKit static build served from Nginx.

---

## 6. Implementation Phases

| Phase | Focus                                                                                                            | Key Deliverable                                    |
| ----- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| 1     | Auth, users, company profile, Docker, logging, error handling                                                    | Login + user CRUD + company setup page + audit log |
| 2     | Tenders (full), tender documents, work orders                                                                    | Full tender lifecycle from draft to award          |
| 3     | Vendors, Bills, Invoices, Notes, number sequences                                                                | Complete financial tracking                        |
| 4     | Employees, Wage Labours, Attendance grid                                                                         | Daily attendance + wage cost calculation           |
| 5     | Stock ledger, Hardware tracking                                                                                  | Inventory levels + tool assignment history         |
| 6     | Materialized views, insights dashboard, Redis caching                                                            | KPI dashboard + pipeline funnel + report pages     |
| 7     | Google Drive uploads (all entities), CSV/PDF export, audit viewer, E2E tests, PII encryption, security hardening | Production-ready                                   |

---

## 7. Key Technical Decisions

| Decision        | Choice                                            | Rationale                                                         |
| --------------- | ------------------------------------------------- | ----------------------------------------------------------------- |
| Query approach  | **Knex.js**                                       | Full SQL control for aggregations and MV management               |
| Notes           | **Polymorphic single table**                      | Covers all 11 entity types; future entities need no schema change |
| Real-time notes | **30s polling** (Phase 1), Socket.IO opt-in later | Zero infra overhead                                               |
| JWT             | **RS256 + HttpOnly refresh cookie**               | XSS-resistant; JTI Redis blacklist                                |
| Insights        | **Materialized views + Redis 5min cache**         | Non-blocking CONCURRENT refresh                                   |
| Money           | **NUMERIC(15,2)** everywhere                      | No floating-point rounding                                        |
| GST             | **Separate CGST/SGST/IGST columns**               | Required for Indian compliance and reporting                      |
| Soft deletes    | **`deleted_at`** on all business entities         | Audit-safe; recoverable                                           |
| Pagination      | **Offset-based, max 100/page**                    | Simple; sufficient for expected volumes                           |
| Validation      | **Joi** (server + mirrored frontend)              | Runtime-only, no build step for plain JS                          |
| File storage    | **Google Drive Service Account**                  | Existing 2TB; `googleapis` SDK; no infra cost                     |
| PII             | **Stored plaintext Phase 1, encrypt Phase 7**     | Operational necessity now; hardened later with `pgcrypto`         |

---

## 8. Critical Files (Implementation Order)

1. `server/knexfile.js` + `server/src/config/db.js` — connection pool foundation
2. `server/src/migrations/` — 19 migration files define the entire schema
3. `server/src/middleware/auth.js` — JWT gate for all protected routes
4. `server/src/utils/errors.js` + `server/src/middleware/errorHandler.js`
5. `server/src/services/googleDrive.js` — Drive Service Account wrapper
6. `server/src/services/numberGen.js` — `SELECT FOR UPDATE` sequential ID
7. `server/src/domains/insights/insights.service.js` — most complex service
8. `client/src/lib/stores/auth.store.js` — all API calls and route guards
9. `client/src/lib/components/attendance/AttendanceGrid.svelte` — most complex UI
10. `client/src/lib/components/tenders/TenderDetail.svelte` — master detail with 6 tabs

---

## 9. Verification Checklist

### Phase 1

- `POST /api/v1/auth/login` → access token + HttpOnly refresh cookie
- `GET /api/v1/auth/me` → `{ id, email, role, full_name }`
- `PATCH /api/v1/company/profile` updates company details; audit log captures `old_values`/`new_values`
- 429 returned after 10 rapid auth attempts

### Phase 2

- Creating a Tender requires both `tender_id` and `tender_number` (server rejects if either missing)
- `TND-2026-0001` auto-generated as the system reference number
- Tender status transitions: draft → bidding → won; `is_won = true`, `agreement_number` required
- If tender is lost, `allotted_to_company` is required
- Tender documents upload to `AggarwalConstruction/Tenders/<tender_id>/` on Drive
- Work Order with `tender_id: null` accepted (standalone WO)

### Phase 3

- Bill with `tender_id: null` AND `work_order_id: null` accepted (personal bill)
- GST split (CGST + SGST for intra-state, IGST for inter-state) stored separately
- `total_amount = amount + cgst + sgst + igst - tds - other_deductions` validated server-side
- Invoice `net_payable = gross - tds - retention - mob_advance_deduction`
- Notes visible on tender, WO, bill, invoice detail pages

### Phase 4

- Duplicate attendance for same person + date rejected by unique constraint
- Wage labour cost = `hours_worked × hourly_rate × ot_multiplier` for overtime
- Bulk attendance POST creates N rows atomically in one transaction
- Employee with `user_id` link visible on both Users and Employees pages

### Phase 5

- `stock_items.current_stock` correct after receipt (increases) and issue (decreases)
- `GET /api/v1/stock/low-stock` returns items where `current_stock < reorder_level`
- Hardware insurance expiry within 30 days appears in dashboard alert widget

### Phase 6

- `mv_tender_financials` CONCURRENT refresh does not block reads
- Dashboard KPI cards: active tenders, outstanding invoices, pending bills, today's labour
- Tender pipeline funnel shows count/value by status
- Redis cache hit on second insight call within 5 minutes

### Phase 7

- All file uploads routed to correct Drive subfolder based on entity type
- CSV attendance export includes `transport_allowance`, `food_allowance`, computed cost columns
- Aadhar / PAN columns encrypted with `pgcrypto` and decrypted transparently on read
- Contractor registration expiry alert fires for records expiring within `renewal_alert_days`
- Playwright E2E: create tender → add document → mark won → create WO → add bill → approve bill → verify `mv_tender_financials` margin
