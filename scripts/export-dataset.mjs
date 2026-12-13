// Export the MediConnect demo dataset to dataset/ as JSON + CSV.
// Generated from the app's real seed (src/lib/localService.js) — never
// hand-typed. Password hashes/salts are stripped. Demo data only:
// fictional people, for demonstration and evaluation.
import { mkdirSync, writeFileSync } from 'node:fs';
import { LocalDataService } from '../src/lib/localService.js';

const service = new LocalDataService();
const store = service.store;

const profiles = store.profiles.map(({ salt, passwordHash, ...rest }) => rest);
const tables = {
  profiles,
  doctors: store.doctors,
  appointments: store.appointments,
  medical_records: store.records,
  blood_donors: store.donors,
  payments: store.payments,
};

mkdirSync(new URL('../dataset', import.meta.url), { recursive: true });

function csvEscape(value) {
  if (value === null || value === undefined) return '';
  const text = Array.isArray(value) ? value.join('; ') : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const counts = {};
for (const [name, rows] of Object.entries(tables)) {
  counts[name] = rows.length;
  writeFileSync(new URL(`../dataset/${name}.json`, import.meta.url), `${JSON.stringify(rows, null, 2)}\n`);
  const headers = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => csvEscape(r[h])).join(','))].join('\n');
  writeFileSync(new URL(`../dataset/${name}.csv`, import.meta.url), `${csv}\n`);
}

writeFileSync(
  new URL('../dataset/mediconnect-dataset.json', import.meta.url),
  `${JSON.stringify({ generatedFrom: 'src/lib/localService.js seedStore()', demoData: true, counts, ...tables, settings: store.settings }, null, 2)}\n`,
);

const readme = `# MediConnect Dataset

All demo data used by MediConnect, visible in one folder. Generated from
the app's real seed code (\`src/lib/localService.js\`) by
\`npm run export:dataset\` — never hand-typed, so it always matches what
the app actually runs on. **Demo data only:** fictional people, for
demonstration and evaluation. Password hashes are never exported.

| Table | Rows | Files |
| --- | ---: | --- |
${Object.entries(counts).map(([n, c]) => `| ${n} | ${c} | [${n}.json](${n}.json) · [${n}.csv](${n}.csv) |`).join('\n')}

Combined file: [mediconnect-dataset.json](mediconnect-dataset.json)
(all tables + system settings in one JSON).

## What each table holds

- **profiles** — user accounts (admin, doctors, patients) with role and
  active flag. Demo logins: \`admin@mediconnect.demo\`,
  \`doctor@mediconnect.demo\`, \`patient@mediconnect.demo\` (passwords in the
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

Regenerate after changing the seed: \`npm run export:dataset\`.
`;
writeFileSync(new URL('../dataset/README.md', import.meta.url), readme);
console.log('Dataset exported:', counts);
