# MediConnect Dataset

All demo data used by MediConnect, visible in one folder. Generated from
the app's real seed code (`src/lib/localService.js`) by
`npm run export:dataset` — never hand-typed, so it always matches what
the app actually runs on. **Demo data only:** fictional people, for
demonstration and evaluation. Password hashes are never exported.

| Table | Rows | Files |
| --- | ---: | --- |
| profiles | 5 | [profiles.json](profiles.json) · [profiles.csv](profiles.csv) |
| doctors | 5 | [doctors.json](doctors.json) · [doctors.csv](doctors.csv) |
| appointments | 7 | [appointments.json](appointments.json) · [appointments.csv](appointments.csv) |
| medical_records | 2 | [medical_records.json](medical_records.json) · [medical_records.csv](medical_records.csv) |
| blood_donors | 5 | [blood_donors.json](blood_donors.json) · [blood_donors.csv](blood_donors.csv) |
| payments | 7 | [payments.json](payments.json) · [payments.csv](payments.csv) |

Combined file: [mediconnect-dataset.json](mediconnect-dataset.json)
(all tables + system settings in one JSON).

## What each table holds

- **profiles** — user accounts (admin, doctors, patients) with role and
  active flag. Demo logins: `admin@mediconnect.demo`,
  `doctor@mediconnect.demo`, `patient@mediconnect.demo` (passwords in the
  main README).
- **doctors** — doctor profiles: specialization, qualification,
  experience, consultation fee, availability.
- **appointments** — bookings with patient, doctor, date, time slot,
  reason, and status (PENDING / CONFIRMED / REJECTED / COMPLETED /
  CANCELLED).
- **medical_records** — diagnosis, prescription, and notes written by
  doctors for completed appointments.
- **blood_donors** — donor directory: blood group, city, availability,
  and contact consent (phone shown only with consent).
- **payments** — payment records per appointment (PENDING / PAID /
  FAILED / REFUNDED); revenue counts PAID only.

Regenerate after changing the seed: `npm run export:dataset`.
