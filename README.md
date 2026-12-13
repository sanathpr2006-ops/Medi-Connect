# MediConnect

**Live demo:** https://medi-connect-blue-theta.vercel.app

**Healthcare, connected — appointments, medical records, blood donors, and
payments in one place for patients, doctors, and administrators.**

MediConnect is a healthcare management web app built with plain
**JavaScript** (React + JSX). Patients book appointments and follow their
medical records and payments; doctors manage their schedule and write
records for their patients; admins oversee doctors, appointments,
payments, blood donors, and site settings.

## Project mind map

```mermaid
mindmap
  root((MediConnect))
    Patient
      Register and login
      Book appointment
        Doctor and specialization
        Date and time slot
        Rust slot engine
      My appointments
      Medical records
      Blood donors
        Register as donor
        Search by group and city
        Rust donor matching
      Profile
    Doctor
      Dashboard
        Today appointments
        Pending and completed
      Confirm or reject
      Patient details
      Write medical records
      Profile and availability
    Admin
      Dashboard statistics
      Patient management
      Doctor management
      Appointment management
      Payment management
      Revenue reports
        Rust stats aggregation
      Blood donor management
      System settings
    AI Assistant
      Healthcare and website scope
      Data answers exact
      General answers AI
      NVIDIA Nemotron
      Role privacy
    Technology
      JavaScript 81 percent
        React and Vite
        Tailwind CSS
      Rust 11 percent
        WebAssembly core
        Slots donors stats
      Supabase
        PostgreSQL
        Auth and RLS
      Vercel deployment
```

## Dataset

All demo data is visible in the **[dataset/](dataset/)** folder —
profiles, doctors, appointments, medical records, blood donors, and
payments as JSON + CSV, generated from the app's real seed by
`npm run export:dataset` (never hand-typed). See
[dataset/README.md](dataset/README.md) for row counts and schema.

## Features by role

### Patient
- Register / sign in, manage own profile
- Browse doctors by specialization and book an appointment in an
  available time slot (double-booking is prevented by the database)
- View, and cancel, own appointments
- View own medical records (diagnosis, prescription, notes)
- Track own payments
- Search the blood donor directory by blood group and city, and register
  as a donor (your phone number is shown only if you consent)

### Doctor
- Register as a doctor, or claim a directory profile an admin created for
  your email
- See appointments assigned to you; confirm, reject, complete, or cancel
- See your patient list (only patients who booked with you)
- Create medical records for your patients and review records you wrote
- Update your profile, specialization, fee, and availability

### Admin
- Dashboard with platform overview
- Manage doctor directory profiles and activate/deactivate accounts
- Oversee all appointments and patients
- Record and confirm payments (manual records — see Security notes)
- Manage blood donors, read contact-form messages
- Edit system settings: app name, contact details, appointment slot times

### Public
- Home, about, doctor listing, and contact pages
- Contact form (works signed out; messages go to the admin inbox)

## Tech stack

- **JavaScript (ES modules) + JSX** — no TypeScript; shared shapes are
  documented with JSDoc in `src/lib/types.js`
- **Rust → WebAssembly core engine** (`crates/mediconnect-core`) for the
  appointment slot engine, blood donor matching/ranking, revenue and
  statistics aggregation, status transitions and shared validation —
  called from `src/services/coreEngine.js` with an identical pure-JS
  fallback if WebAssembly is unavailable
- **React 19** + **React Router** for the UI
- **Vite** for dev server and builds
- **Tailwind CSS** for styling (original hospital-portal look: dark navy + neon cyan public pages, light login, Sky Blue + White dashboards)
- **Lucide** icons
- **Supabase** (Postgres + Auth + Row Level Security) for the real
  backend — optional, see below
- **Vitest** for tests, **ESLint** for linting

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`). With no
configuration the app starts in **demo mode** — nothing else to set up.

## Demo mode (no backend needed)

Without Supabase env vars, MediConnect runs entirely in your browser:

- Accounts and data are stored in `localStorage` on that browser only.
- The app is seeded with **sample data** (fictional doctors, patients,
  appointments, donors) so every screen has something to show, and a
  banner marks the app as demo mode.
- Registering creates a local account; signing in later with the same
  email + password on the same browser restores it. Data does **not**
  sync across devices or browsers, and clearing site data erases it.

Seeded demo accounts (demo mode only):

| Role    | Email                    | Password    |
|---------|--------------------------|-------------|
| Admin   | `admin@mediconnect.demo`   | `Admin@9480`   |
| Doctor  | `doctor@mediconnect.demo`  | `Doctor@9480`  |
| Patient | `patient@mediconnect.demo` | `Patient@9480` |

> Honesty note: these are browser-local demo accounts over seeded sample
> data, not real accounts on a server. They exist so anyone can explore
> all three roles instantly. They do not exist in Supabase mode — there,
> you register real accounts and promote the first admin yourself.

## Supabase mode (real backend)

Set two environment variables and the same app switches to a real
backend: Supabase Auth for accounts and Postgres with Row Level Security
for data, so the same login works on any device and each user can only
reach their own data.

```bash
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-public-key>
```

Full step-by-step instructions — creating the project, running
[`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql)
(and the optional demo seed `002_seed.sql`), enabling email auth,
promoting the first admin, doctor account linking, and an RLS
verification checklist — are in **[SUPABASE_SETUP.md](SUPABASE_SETUP.md)**.

## AI assistant (MediConnect Assistant)

A floating chatbot (bottom-right, on every page) is scoped to
**healthcare/hospitality and this MediConnect website only**:

- **MediConnect data questions** — "my next appointment", "which
  doctors are available?", "find O+ blood donors in Bengaluru",
  doctor: "my appointments today", admin: "total revenue" — are
  answered **exactly from app data** by a deterministic engine
  (`src/services/chatbot.js`), scoped to the signed-in user: patients
  only see their own data, doctors only their assigned patients,
  admin aggregates only. These work in demo mode too, with no AI key.
- **Patient report by name** — "Akshith report", "report of Priya",
  "show Rahul", "Priya appointments", or "my report" — returns exact
  appointment counts (total/upcoming/completed/cancelled), the latest
  appointment, medical-record count with latest diagnosis, and a
  payments summary. Admins can report any patient; doctors only
  patients under their care; patients only themselves (asking about
  anyone else gets a privacy redirect that does not confirm whether
  that person exists). Unknown names get an honest "not found".
- **Healthcare / website questions** — "what is hypertension?",
  "which specialization treats knee pain?", "how does booking
  work?" — go to a real AI (NVIDIA Nemotron via the serverless proxy
  in `api/nvidia.js`) with a strict scope prompt grounded in
  **public website facts only** (platform services, how
  booking/login/doctor approval works, and the current public doctor
  list with specializations and fees). **Zero personal or medical
  data** is ever put in the prompt, and replies are labelled
  **AI-generated**. Health answers carry a "not medical advice"
  disclaimer; emergencies are directed to emergency services first.
- **Unrelated questions** — recipes, movies, homework, coding, etc.
  — are politely refused in chat without an AI call. Data questions
  the engine cannot match get an honest fallback and are **never**
  sent to the AI.

### Enabling the AI (one manual step)

Set these **server-side** environment variables in your hosting
project (Vercel: Settings → Environment Variables; Netlify: Site
settings → Environment variables), then **redeploy**:

| Variable | Required | Notes |
|----------|----------|-------|
| `NVIDIA_API_KEY` | Yes, for AI answers | Server-side only. **Never** prefix with `VITE_` and never put it in frontend code. The same NVIDIA key already used by another of your projects can be reused here — both projects then share that key's quota/rate limit. |
| `AI_TOKEN_SECRET` | Optional | At least 16 characters. When set, the app must fetch a short-lived server-issued token before AI calls (stops direct scripted calls to the endpoint; it is not user authentication). Unset = open demo mode. |
| `NVIDIA_MODEL` | Optional | Overrides the default model `nvidia/nemotron-3.5-bolt-e4b`. |

Without `NVIDIA_API_KEY` the assistant is honest about it ("AI is not
set up yet…") and data questions keep working. The proxy enforces
same-host origin checks, JSON-only bodies with a size cap, a field
allowlist, per-IP rate limiting, a 30s timeout, one retry on
5xx/network, and never retries a 429 quota response. On Netlify,
`netlify.toml` rewrites `/api/nvidia` and `/api/token` to the
function twins in `netlify/functions/`.

## Scripts

| Command         | What it does                          |
|-----------------|---------------------------------------|
| `npm run dev`   | Start the Vite dev server             |
| `npm run build` | Production build into `dist/`         |
| `npm run preview` | Preview the production build locally |
| `npm test`      | Run the Vitest test suite             |
| `npm run lint`  | Run ESLint                            |
| `./scripts/build-wasm.sh` | Rebuild the Rust core to WebAssembly |
| `cargo test` (in `crates/mediconnect-core`) | Run the Rust tests |

## Rust core engine

Part of MediConnect's logic is written in **Rust**
(`crates/mediconnect-core`) and compiled to **WebAssembly**:

- **Appointment slot engine** — generates a doctor's slots, marks
  booked/break/past conflicts, validates booking requests.
- **Blood donor matching** — compatibility matrix (O- universal donor,
  AB+ universal recipient) and donor ranking for a needed group.
- **Revenue/statistics aggregation** — admin dashboard numbers, with
  only PAID payments counting as collected revenue.
- **Status transitions + input validation** — shared rules for forms
  and the data layer.

The frontend calls it through `src/services/coreEngine.js` (JSON in/out).
If WebAssembly cannot load, the same functions run as a pure-JavaScript
fallback, so the app never breaks. The compiled output in `src/wasm/`
is committed, so deployment builds do not need a Rust toolchain; run
`./scripts/build-wasm.sh` only when the Rust code changes.

Language split by hand-written source lines: **JavaScript ≈ 81%**,
**Rust ≈ 11%**, SQL/CSS/HTML the rest.

## Project structure

```
mediconnect/
├── crates/
│   └── mediconnect-core/    Rust core engine (slots, donors, stats…)
├── scripts/
│   └── build-wasm.sh        Rebuild Rust → WebAssembly into src/wasm/
├── public/                  Static assets (logo, favicon)
├── src/
│   ├── components/          Shared UI components
│   ├── context/             App/auth context providers
│   ├── services/
│   │   └── coreEngine.js    Rust/WASM bridge + JavaScript fallback
│   ├── wasm/                Compiled Rust core (committed)
│   ├── lib/
│   │   ├── types.js         Shared shapes (JSDoc) + data-layer contract
│   │   ├── domain.js        Pure business rules (booking, transitions…)
│   │   ├── localService.js  Demo-mode data layer (localStorage)
│   │   └── supabaseService.js  Supabase data layer (Auth + RLS queries)
│   └── pages/
│       ├── public/          Home, about, doctors, contact, auth pages
│       ├── patient/         Patient dashboard, booking, records…
│       ├── doctor/          Doctor dashboard, schedule, records…
│       └── admin/           Admin dashboard, management, settings…
├── supabase/
│   └── migrations/
│       ├── 001_init.sql     Tables, triggers, RLS policies, donor view
│       └── 002_seed.sql     Optional demo doctors/donors
├── SUPABASE_SETUP.md        Backend setup guide
└── README.md
```

Pages never talk to `localStorage` or Supabase directly — they use one
data-layer contract (`src/lib/types.js`) with two implementations, which
is how demo mode and Supabase mode share the exact same UI.

## Deployment (Vercel)

1. Import this repository in Vercel.
2. **Root Directory:** the repository root (this folder).
3. **Framework Preset:** Vite (build command `npm run build`, output
   `dist/` — Vercel detects these automatically).
4. For Supabase mode, add `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_ANON_KEY` under **Settings → Environment Variables**,
   then deploy. Without them, the deployment runs in demo mode.
5. After changing env vars, always **redeploy** — Vite embeds `VITE_*`
   values at build time.

## Security notes

- **Row Level Security is the boundary.** In Supabase mode every table has
  RLS enabled: patients see only their own appointments/records/payments,
  doctors only their assigned appointments and patients, donor phone
  numbers are masked unless the donor consents, and signed-out visitors
  can only submit the contact form.
- **Only the anon key ships to the browser.** It is safe to expose
  because RLS decides access per signed-in user. The Supabase
  **service-role key must never** appear in frontend code or `VITE_*`
  env vars — it bypasses all security rules.
- **Admin cannot be self-assigned.** Signup roles are clamped to
  PATIENT/DOCTOR in the database; the first admin is promoted manually in
  the SQL Editor (see SUPABASE_SETUP.md).
- **Payments are manual records, not a payment gateway.** Booking creates
  a `PENDING` payment record; an admin marks it paid/failed/refunded with
  a method and reference. No money moves through MediConnect, and
  patients cannot mark their own payments as paid.
- **No SMS.** There are no SMS or email appointment reminders; the
  `reminder_logs` table is reserved for a possible future feature.
- **Demo mode is not secure storage.** Browser-local accounts are for
  demonstration only — never enter real patient data in demo mode.

Ready.
