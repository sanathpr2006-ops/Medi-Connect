# MediConnect — Supabase Setup Guide

MediConnect runs in two modes:

- **Demo mode** (no env vars): everything lives in the browser
  (`localStorage`) with seeded sample data. Good for trying the UI.
- **Supabase mode** (this guide): real accounts, real Postgres database,
  Row Level Security (RLS) enforcing who can see what. The same
  email + password works on any device.

You need a free [Supabase](https://supabase.com) account. No credit card
is required for the free tier. The whole setup takes about 10 minutes.

> **The one rule that matters:** the frontend only ever uses the
> **anon (public) key**. Never put the **service-role key** in `.env`,
> Vercel frontend env vars, or any code that ships to the browser — it
> bypasses all security rules. The anon key is safe to expose because RLS
> policies in the database decide what each signed-in user can access.

---

## 1. Create the Supabase project

1. Sign in at [supabase.com](https://supabase.com) and click **New project**.
2. Pick your organization, name it `mediconnect` (any name works), and set
   a strong **database password**. Save that password in a password manager
   — you will rarely need it, but it cannot be recovered, only reset.
3. Choose the region closest to your users (for India, **Mumbai
   (ap-south-1)** if offered).
4. Click **Create new project** and wait for provisioning to finish
   (usually 1–2 minutes).

## 2. Create the tables and security rules

1. In the left sidebar, open **SQL Editor**.
2. Click **New query**, paste the entire contents of
   [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql),
   and click **Run**.
3. You should see "Success. No rows returned". This creates all tables
   (`profiles`, `doctors`, `appointments`, `medical_records`,
   `blood_donors`, `payments`, `reminder_logs`, `contact_messages`,
   `system_settings`), the phone-masking `blood_donor_directory` view, the
   signup trigger, and RLS policies on every table. It also seeds the
   default settings row (slot times, contact details).
4. **Optional demo data:** run
   [`supabase/migrations/002_seed.sql`](supabase/migrations/002_seed.sql)
   the same way to add fictional demo doctors and blood donors so the app
   is not empty during a demo. Skip it for a real deployment — see the
   warning at the top of that file.

Both files are safe to re-run; they will not duplicate data.

## 3. Enable email authentication

1. In the left sidebar, open **Authentication → Sign In / Providers**
   (labelled **Providers** in some dashboard versions).
2. Make sure **Email** is enabled. It is on by default.
3. Decide on **Confirm email**:
   - **Off (recommended for demos/class projects):** registration signs
     the user in immediately. Doctor profile linking (step 6) happens
     automatically during registration.
   - **On (recommended for real use):** users must click a confirmation
     link in their inbox before they can sign in. Note the doctor-linking
     caveat in step 6, and that Supabase's built-in email sender is
     rate-limited and meant for testing — configure custom SMTP under
     **Authentication → Emails** before real use.

No other providers (Google, phone, etc.) are needed. MediConnect does not
use SMS.

## 4. Connect the frontend

1. In the Supabase dashboard, open **Project Settings → API** (or
   **Settings → API Keys** in newer dashboards).
2. Copy two values:
   - **Project URL** — looks like `https://<project-ref>.supabase.co`
   - **anon public key** — the long key labelled `anon` / `public`.
     **Not** the `service_role` key.
3. For local development, create a `.env` file in the project root
   (next to `package.json`) — do not commit it:

   ```bash
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<your-anon-public-key>
   ```

4. Restart `npm run dev`. The "Demo mode" banner should be gone; the app
   is now talking to your Supabase project.
5. For the deployed site, add the **same two variables** in
   **Vercel → your project → Settings → Environment Variables**
   (Production, and Preview if you use it), then **redeploy** — Vite bakes
   `VITE_*` variables in at build time, so changing them without a
   redeploy has no effect.

## 5. Create the first admin

Nobody can register as ADMIN from the app — the database trigger clamps
every signup to PATIENT or DOCTOR. Promote the first admin manually:

1. Open the deployed (or local) app and **register** a normal account with
   the email you want as admin, e.g. `admin@yourhospital.example`.
   Confirm the email first if confirmation is enabled.
2. In the Supabase **SQL Editor**, run (replace the email):

   ```sql
   update public.profiles
   set role = 'ADMIN'
   where email = 'admin@yourhospital.example';
   ```

   This works from the SQL Editor because it runs with owner rights
   (`auth.uid()` is null there). The same update from the app is blocked
   by a trigger — that is deliberate.
3. Sign out of the app and sign back in. You now land on the admin
   dashboard. Check the row updated: **Table Editor → profiles** should
   show `role = ADMIN` for your email. If the update said "0 rows", the
   account has not registered yet, or the email differs (emails are stored
   lowercase).

## 6. How doctor accounts work

There are two paths, and they meet in the middle:

- **Doctor self-registers:** on the Register page they choose role
  **Doctor** and fill in specialization, qualification, experience, and
  consultation fee. Their login and directory profile are created and
  linked automatically.
- **Admin creates the profile first:** in the admin screens, add a doctor
  with their real email. This creates a *directory profile* with no login
  yet (`user_id` is null) — patients can already see and book them. When
  the doctor later **registers as Doctor with that exact email**, the app
  links the login to the existing profile, keeping its details and
  appointments.

  > Email-confirmation caveat: linking happens during registration, which
  > needs an active session. If **Confirm email** is ON, registration
  > returns "confirm your email" before linking can run. In that case,
  > after the doctor confirms and signs in once, link them manually in
  > the SQL Editor:
  >
  > ```sql
  > update public.doctors
  > set user_id = (select id from public.profiles where email = 'doctor@example.com')
  > where email = 'doctor@example.com' and user_id is null;
  > ```
  >
  > Also make sure their profile role is DOCTOR (they must have chosen
  > Doctor at registration; if they registered as Patient, fix it with
  > `update public.profiles set role = 'DOCTOR' where email = '...';`).

Creating an auth account *for* someone else from the browser would require
the service-role key, which must never ship in frontend code — that is why
admins create the directory profile and doctors claim it by registering.

## 7. Verify RLS with three accounts

Do this once after setup; it proves the security rules work. Register
three accounts (use different emails): one **patient**, one **doctor**
(with an appointment booked by the patient), and use your **admin** from
step 5. Then check:

| # | Signed in as | Check | Expected |
|---|--------------|-------|----------|
| 1 | Patient A | Book an appointment; open My Appointments | Only Patient A's appointments are listed |
| 2 | Patient B (second patient) | Open My Appointments / My Records | Patient A's data is **not** visible anywhere |
| 3 | Patient A | Try to book the same doctor slot Patient B already holds | Rejected: "That time slot was just booked" (database unique index) |
| 4 | Doctor | Open appointments / patients | Only appointments assigned to this doctor; only those patients |
| 5 | Doctor | Create a medical record for a patient with no appointment with them | Blocked by the database (RLS insert policy) |
| 6 | Patient | Open Blood Donors | Donors who did not consent to contact show **no phone number**; consenting donors show theirs |
| 7 | Patient | Look for admin screens / payment editing | Not available; a patient cannot mark their own payment PAID |
| 8 | Admin | Open dashboards, payments, contact messages | Full oversight; can confirm payments and manage doctors/settings |
| 9 | Signed out | Browse the site | Public pages + contact form work; no patient/doctor data is reachable |
| 10 | Anyone | Register with a crafted `role: ADMIN` (e.g. via API tools) | Profile is created as PATIENT — ADMIN cannot be self-assigned |

If every row matches, your backend is correctly locked down.

## 8. Troubleshooting

- **"Demo mode" banner still shows after adding env vars.**
  The variables must be named exactly `VITE_SUPABASE_URL` and
  `VITE_SUPABASE_ANON_KEY`, with no quotes or trailing spaces. Locally,
  restart `npm run dev` (Vite reads `.env` only at startup). On Vercel,
  redeploy after adding them. Also confirm `.env` is in the project root,
  not inside `src/`.
- **Registered but cannot sign in / "email not confirmed".**
  Email confirmation is ON. Click the link in the inbox (check spam), or
  turn confirmation off under **Authentication → Sign In / Providers →
  Email** for demos. Existing unconfirmed users can be confirmed manually
  under **Authentication → Users**.
- **Dashboard is empty / lists show nothing after login.**
  Usually RLS doing its job with a mismatched account: e.g. a doctor
  whose profile is not linked (`user_id` null — see step 6), a patient
  looking at a fresh account with no appointments, or `001_init.sql` was
  not run in *this* project. Check **Table Editor** to see what rows
  exist, and confirm the profile row's `role` is what you expect.
- **"Your profile could not be loaded" on login.**
  The auth user exists but has no `profiles` row — this happens if the
  user was created before `001_init.sql` was run (the signup trigger did
  not exist yet). Fix by inserting the profile in the SQL Editor, or
  delete the user under **Authentication → Users** and register again.
- **Admin screens missing after promotion.**
  Sign out and back in so the app reloads your profile role. Verify in
  **Table Editor → profiles** that `role` really is `ADMIN` (uppercase).
- **Doctor does not appear for booking.**
  Check `is_available` is true on their `doctors` row, and that the
  account is active (`profiles.is_active`). Deactivated doctors are
  hidden from booking.
- **Contact form fails while signed out.**
  `001_init.sql` grants anon INSERT on `contact_messages` only. If it
  errors, re-run `001_init.sql` — a partial earlier run may have missed
  the grants/policies section.
- **Free-tier project paused.**
  Supabase pauses free projects after about a week of inactivity. Open the
  dashboard and click **Restore**; data is kept. Before a demo, open the
  app once the day before to wake it up.

## What is intentionally not included

- **No payment gateway.** Payments are manual records: booking creates a
  `PENDING` record, an admin marks it `PAID`/`FAILED`/`REFUNDED` with a
  method and reference. No money moves through MediConnect.
- **No SMS/email reminders.** The `reminder_logs` table is reserved for a
  future feature; nothing sends reminders today.
- **Admins cannot create/edit medical records** (read-only oversight), and
  nobody can delete profiles from the app. These are deliberate safety
  choices in the RLS policies.
