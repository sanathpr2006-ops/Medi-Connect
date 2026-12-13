-- ============================================================================
-- MediConnect — 001_init.sql
-- Complete Supabase schema: tables, constraints, indexes, triggers,
-- helper functions, Row Level Security (RLS) policies, and the
-- phone-masking blood donor directory view.
--
-- How to run: Supabase Dashboard -> SQL Editor -> paste this whole file -> Run.
-- Safe to re-run: tables/indexes use IF NOT EXISTS, functions/triggers/view
-- use CREATE OR REPLACE, policies are dropped and recreated, and the
-- settings seed uses ON CONFLICT DO NOTHING. (Column/constraint changes to
-- an already-existing table are NOT applied by re-running; write a new
-- migration for those.)
--
-- Security model in one paragraph:
--   * The browser only ever holds the anon key. RLS is the security
--     boundary; the service-role key must never ship in frontend code.
--   * Role comes from public.profiles, never from the client. The signup
--     trigger clamps self-registered roles to PATIENT/DOCTOR, so ADMIN can
--     never be self-assigned (promote the first admin in the SQL Editor —
--     see SUPABASE_SETUP.md).
--   * anon (signed-out) can do exactly one thing: INSERT a contact message.
--   * Helper functions are SECURITY DEFINER so policies can ask "what role
--     is the caller?" without RLS recursion on profiles/doctors.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- Tables
-- Column names/types match exactly what src/lib/supabaseService.ts queries.
-- ----------------------------------------------------------------------------

create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  email       text not null unique check (email = lower(email)),
  phone       text not null default '',
  role        text not null default 'PATIENT'
                check (role in ('PATIENT', 'DOCTOR', 'ADMIN')),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.profiles is
  'One row per auth user, created by the on_auth_user_created trigger. Role is authoritative here, never on the client.';

create table if not exists public.doctors (
  doctor_id        uuid primary key default gen_random_uuid(),
  -- Null until the doctor registers with the same email and links the row
  -- (admin-created directory profiles start unlinked).
  user_id          uuid unique references public.profiles (id) on delete set null,
  full_name        text not null,
  email            text not null unique check (email = lower(email)),
  specialization   text not null default 'General Medicine',
  qualification    text not null default '',
  experience       integer not null default 0 check (experience >= 0),
  phone            text not null default '',
  consultation_fee numeric(10, 2) not null default 0 check (consultation_fee >= 0),
  is_available     boolean not null default true,
  created_at       timestamptz not null default now()
);
comment on table public.doctors is
  'Doctor directory. user_id links to the doctor''s login profile; null for admin-created profiles awaiting registration.';

create table if not exists public.appointments (
  appointment_id   uuid primary key default gen_random_uuid(),
  patient_id       uuid not null references public.profiles (id) on delete cascade,
  doctor_id        uuid not null references public.doctors (doctor_id) on delete cascade,
  appointment_date date not null,
  appointment_time time not null,
  reason           text not null default '',
  status           text not null default 'PENDING'
                     check (status in ('PENDING', 'CONFIRMED', 'REJECTED', 'COMPLETED', 'CANCELLED')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- One ACTIVE appointment per doctor slot. Cancelled/rejected/completed rows
-- do not block the slot, so a cancelled slot can be rebooked. This index is
-- the real double-booking guard: under RLS a patient cannot see other
-- patients'' appointments, so the frontend pre-check alone cannot see every
-- clash — a racing insert fails here with SQLSTATE 23505, which the
-- frontend turns into "That time slot was just booked."
create unique index if not exists appointments_one_active_per_slot
  on public.appointments (doctor_id, appointment_date, appointment_time)
  where status in ('PENDING', 'CONFIRMED');

create table if not exists public.medical_records (
  record_id      uuid primary key default gen_random_uuid(),
  patient_id     uuid not null references public.profiles (id) on delete cascade,
  doctor_id      uuid not null references public.doctors (doctor_id) on delete cascade,
  appointment_id uuid references public.appointments (appointment_id) on delete set null,
  diagnosis      text not null default '',
  prescription   text not null default '',
  notes          text not null default '',
  record_date    date not null default current_date,
  created_at     timestamptz not null default now()
);
comment on table public.medical_records is
  'Clinical notes. Doctors create records only for their own patients; admins may read for oversight but cannot create/edit/delete records.';

create table if not exists public.blood_donors (
  donor_id        uuid primary key default gen_random_uuid(),
  -- Null for admin-entered donors; unique so a user has one donor profile.
  user_id         uuid unique references public.profiles (id) on delete set null,
  donor_name      text not null,
  blood_group     text not null
                    check (blood_group in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  phone           text not null default '',
  city            text not null default '',
  is_available    boolean not null default true,
  -- Phone is shown in the directory only when this is true (see the view).
  contact_consent boolean not null default false,
  created_at      timestamptz not null default now()
);

create table if not exists public.payments (
  payment_id            uuid primary key default gen_random_uuid(),
  appointment_id        uuid not null references public.appointments (appointment_id) on delete cascade,
  patient_id            uuid not null references public.profiles (id) on delete cascade,
  amount                numeric(10, 2) not null default 0 check (amount >= 0),
  payment_status        text not null default 'PENDING'
                          check (payment_status in ('PENDING', 'PAID', 'FAILED', 'REFUNDED')),
  payment_method        text not null default '',
  transaction_reference text not null default '',
  paid_at               timestamptz,
  created_at            timestamptz not null default now()
);
comment on table public.payments is
  'Manual payment records only — MediConnect has no payment gateway. Admins record/confirm payments; patients can only create a PENDING record for their own appointment.';

create table if not exists public.reminder_logs (
  reminder_id    uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (appointment_id) on delete cascade,
  reminder_type  text not null default '',
  delivery_status text not null default '',
  sent_at        timestamptz,
  created_at     timestamptz not null default now()
);
comment on table public.reminder_logs is
  'Reserved for a future reminder feature. No SMS/email reminders are sent today; admin read-only.';

create table if not exists public.contact_messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 120),
  email      text not null check (char_length(email) between 3 and 254),
  subject    text not null default '' check (char_length(subject) <= 200),
  message    text not null check (char_length(message) between 1 and 5000),
  created_at timestamptz not null default now()
);
comment on table public.contact_messages is
  'Public contact form. Anyone may insert; only admins may read/delete. Consider a CAPTCHA/rate limit before heavy public use.';

create table if not exists public.system_settings (
  id            integer primary key,
  app_name      text not null default 'MediConnect',
  contact_email text not null default '',
  contact_phone text not null default '',
  address       text not null default '',
  slot_times    jsonb not null default '[]'::jsonb
);

insert into public.system_settings (id, app_name, contact_email, contact_phone, address, slot_times)
values (
  1,
  'MediConnect',
  'support@mediconnect.example',
  '+91 90000 00000',
  'MediConnect, Karnataka, India',
  '["09:00","09:30","10:00","10:30","11:00","11:30","14:00","14:30","15:00","15:30","16:00","16:30"]'::jsonb
)
on conflict (id) do nothing;

-- Indexes on foreign keys and the columns the frontend filters/sorts by.
create index if not exists profiles_role_idx            on public.profiles (role);
create index if not exists doctors_user_id_idx          on public.doctors (user_id);
create index if not exists appointments_patient_idx     on public.appointments (patient_id);
create index if not exists appointments_doctor_idx      on public.appointments (doctor_id);
create index if not exists appointments_date_idx        on public.appointments (appointment_date);
create index if not exists appointments_status_idx      on public.appointments (status);
create index if not exists medical_records_patient_idx  on public.medical_records (patient_id);
create index if not exists medical_records_doctor_idx   on public.medical_records (doctor_id);
create index if not exists medical_records_appt_idx     on public.medical_records (appointment_id);
create index if not exists blood_donors_user_id_idx     on public.blood_donors (user_id);
create index if not exists blood_donors_group_idx       on public.blood_donors (blood_group);
create index if not exists payments_appointment_idx     on public.payments (appointment_id);
create index if not exists payments_patient_idx         on public.payments (patient_id);
create index if not exists payments_status_idx          on public.payments (payment_status);
create index if not exists reminder_logs_appointment_idx on public.reminder_logs (appointment_id);

-- ----------------------------------------------------------------------------
-- Helper functions (SECURITY DEFINER, fixed empty search_path, fully
-- qualified names). Definer rights let them read profiles/doctors/appointments
-- without triggering those tables'' RLS policies, which avoids policy
-- recursion. They only ever answer questions about the CALLER (auth.uid()),
-- so they leak nothing about other users.
-- ----------------------------------------------------------------------------

create or replace function public.current_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.id = auth.uid()
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_role() = 'ADMIN', false)
$$;

create or replace function public.current_doctor_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select d.doctor_id from public.doctors d where d.user_id = auth.uid()
$$;

create or replace function public.current_email()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.email from public.profiles p where p.id = auth.uid()
$$;

-- True when the signed-in doctor has at least one appointment with this
-- patient. Used so a doctor can see the names/profiles of their own
-- patients (appointment lists, patient list) and nobody else''s.
create or replace function public.doctor_has_patient(p_patient_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.appointments a
    join public.doctors d on d.doctor_id = a.doctor_id
    where d.user_id = auth.uid()
      and a.patient_id = p_patient_id
  )
$$;

-- True when this patient has an appointment with this doctor (any status).
-- Gates medical-record creation so a doctor cannot write records for
-- patients they have never seen.
create or replace function public.has_appointment(p_patient_id uuid, p_doctor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.appointments a
    where a.patient_id = p_patient_id and a.doctor_id = p_doctor_id
  )
$$;

-- True when the appointment belongs to the caller (payment creation gate).
create or replace function public.owns_appointment(p_appointment_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.appointments a
    where a.appointment_id = p_appointment_id and a.patient_id = auth.uid()
  )
$$;

revoke all on function public.current_role() from public;
revoke all on function public.is_admin() from public;
revoke all on function public.current_doctor_id() from public;
revoke all on function public.current_email() from public;
revoke all on function public.doctor_has_patient(uuid) from public;
revoke all on function public.has_appointment(uuid, uuid) from public;
revoke all on function public.owns_appointment(uuid) from public;
grant execute on function public.current_role() to authenticated, service_role;
grant execute on function public.is_admin() to authenticated, service_role;
grant execute on function public.current_doctor_id() to authenticated, service_role;
grant execute on function public.current_email() to authenticated, service_role;
grant execute on function public.doctor_has_patient(uuid) to authenticated, service_role;
grant execute on function public.has_appointment(uuid, uuid) to authenticated, service_role;
grant execute on function public.owns_appointment(uuid) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Triggers
-- ----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace trigger trg_appointments_updated_at
  before update on public.appointments
  for each row execute function public.set_updated_at();

-- Signup: create the profile row from auth metadata. The role is CLAMPED —
-- only the exact value 'DOCTOR' stays DOCTOR; 'ADMIN' (or anything else a
-- crafted signup sends) becomes PATIENT. Admins are promoted only from the
-- SQL Editor / service role. See SUPABASE_SETUP.md.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    lower(new.email),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    case when new.raw_user_meta_data ->> 'role' = 'DOCTOR' then 'DOCTOR' else 'PATIENT' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Profile protection: a signed-in non-admin can never change their own (or
-- anyone''s) role or is_active, and nobody signed in can change id/email.
-- Updates from the SQL Editor or service role have auth.uid() = null and
-- pass — that is exactly how the first admin is promoted, and it is safe
-- because only project owners hold those credentials.
create or replace function public.protect_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    if new.id <> old.id or new.email <> old.email then
      raise exception 'Profile id and email cannot be changed from the app.';
    end if;
    if not public.is_admin() then
      if new.role <> old.role then
        raise exception 'Role cannot be changed from the app.';
      end if;
      if new.is_active <> old.is_active then
        raise exception 'Account active status cannot be changed by a non-admin.';
      end if;
    end if;
  end if;
  return new;
end;
$$;

create or replace trigger trg_profiles_protect
  before update on public.profiles
  for each row execute function public.protect_profile();

-- ----------------------------------------------------------------------------
-- Blood donor directory view
--
-- security_invoker = false (the default) means the view runs with the
-- VIEW OWNER''s rights, so it can read every donor row even though the
-- blood_donors table itself only lets users see their own row. The phone
-- column is masked inside the view: it is visible only when the donor gave
-- contact consent, or the viewer is the donor, or the viewer is an admin.
-- This is the standard Supabase pattern for a public directory with one
-- private column. The frontend reads the directory ONLY through this view;
-- direct table access stays own-row/admin. Select is granted to
-- authenticated users only — signed-out visitors get nothing.
-- ----------------------------------------------------------------------------

create or replace view public.blood_donor_directory
with (security_invoker = false) as
select
  d.donor_id,
  d.user_id,
  d.donor_name,
  d.blood_group,
  case
    when d.contact_consent or d.user_id = auth.uid() or public.is_admin()
    then d.phone
    else null
  end as phone,
  d.city,
  d.is_available,
  d.contact_consent,
  d.created_at
from public.blood_donors d;

comment on view public.blood_donor_directory is
  'Definer-rights directory view: all donors, phone masked unless consent/owner/admin. Authenticated select only.';

-- ----------------------------------------------------------------------------
-- Row Level Security
-- Enabled on every table. No policy = no access. anon gets nothing except
-- INSERT on contact_messages.
-- ----------------------------------------------------------------------------

alter table public.profiles         enable row level security;
alter table public.doctors          enable row level security;
alter table public.appointments     enable row level security;
alter table public.medical_records  enable row level security;
alter table public.blood_donors     enable row level security;
alter table public.payments         enable row level security;
alter table public.reminder_logs    enable row level security;
alter table public.contact_messages enable row level security;
alter table public.system_settings  enable row level security;

-- Table privileges (RLS still decides row-by-row on top of these grants).
revoke all on public.profiles, public.doctors, public.appointments,
  public.medical_records, public.blood_donors, public.payments,
  public.reminder_logs, public.contact_messages, public.system_settings
  from public, anon;
revoke all on public.blood_donor_directory from public, anon;

grant select, update                       on public.profiles         to authenticated;
grant select, insert, update, delete       on public.doctors          to authenticated;
grant select, insert, update, delete       on public.appointments     to authenticated;
grant select, insert                       on public.medical_records  to authenticated;
grant select, insert, update, delete       on public.blood_donors     to authenticated;
grant select, insert, update               on public.payments         to authenticated;
grant select                               on public.reminder_logs    to authenticated;
grant select, insert, delete               on public.contact_messages to authenticated;
grant select, insert, update               on public.system_settings  to authenticated;
grant insert                               on public.contact_messages to anon;
grant select                               on public.blood_donor_directory to authenticated;

-- Service role bypasses RLS by design; grant explicitly for clarity.
-- This key must only ever be used server-side / in the dashboard.
grant all on public.profiles, public.doctors, public.appointments,
  public.medical_records, public.blood_donors, public.payments,
  public.reminder_logs, public.contact_messages, public.system_settings
  to service_role;
grant select on public.blood_donor_directory to service_role;

-- ---- profiles ---------------------------------------------------------------
-- Select: own row; a doctor may also see profiles of patients who have an
-- appointment with them (needed for names in appointment/patient lists);
-- admin sees all. Update: own row (trigger guards role/is_active/email/id)
-- or admin any row. No client INSERT (signup trigger creates rows) and no
-- DELETE policy for anyone.
drop policy if exists profiles_select_own    on public.profiles;
drop policy if exists profiles_select_doctor on public.profiles;
drop policy if exists profiles_select_admin  on public.profiles;
drop policy if exists profiles_update_own    on public.profiles;
drop policy if exists profiles_update_admin  on public.profiles;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = auth.uid());

create policy profiles_select_doctor on public.profiles
  for select to authenticated
  using (public.current_role() = 'DOCTOR' and public.doctor_has_patient(id));

create policy profiles_select_admin on public.profiles
  for select to authenticated
  using (public.is_admin());

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy profiles_update_admin on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---- doctors ----------------------------------------------------------------
-- Select: any signed-in user (the directory is needed for booking).
-- Insert: a DOCTOR creating their own row, or an admin creating any row
-- (user_id null = directory profile the doctor later claims by registering
-- with the same email). Update: own row; claiming an unlinked row whose
-- email matches the signed-in doctor''s profile email; or admin.
-- Delete: admin only.
drop policy if exists doctors_select_authenticated on public.doctors;
drop policy if exists doctors_insert_own           on public.doctors;
drop policy if exists doctors_insert_admin         on public.doctors;
drop policy if exists doctors_update_own           on public.doctors;
drop policy if exists doctors_update_claim         on public.doctors;
drop policy if exists doctors_update_admin         on public.doctors;
drop policy if exists doctors_delete_admin         on public.doctors;

create policy doctors_select_authenticated on public.doctors
  for select to authenticated
  using (true);

create policy doctors_insert_own on public.doctors
  for insert to authenticated
  with check (user_id = auth.uid() and public.current_role() = 'DOCTOR');

create policy doctors_insert_admin on public.doctors
  for insert to authenticated
  with check (public.is_admin());

create policy doctors_update_own on public.doctors
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Doctor linking: registering as DOCTOR with the email an admin used for a
-- directory profile claims that profile (sets user_id to the new login).
create policy doctors_update_claim on public.doctors
  for update to authenticated
  using (
    user_id is null
    and public.current_role() = 'DOCTOR'
    and email = public.current_email()
  )
  with check (user_id = auth.uid());

create policy doctors_update_admin on public.doctors
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy doctors_delete_admin on public.doctors
  for delete to authenticated
  using (public.is_admin());

-- ---- appointments -----------------------------------------------------------
-- Patient: see/insert own; update own ONLY to cancel, and only while the
-- appointment is still PENDING/CONFIRMED (the app also checks transitions,
-- but the database does not rely on it). Doctor: see/update appointments
-- assigned to them (confirm/reject/complete/cancel). Admin: everything.
drop policy if exists appointments_select_patient on public.appointments;
drop policy if exists appointments_insert_patient on public.appointments;
drop policy if exists appointments_update_patient on public.appointments;
drop policy if exists appointments_select_doctor  on public.appointments;
drop policy if exists appointments_update_doctor  on public.appointments;
drop policy if exists appointments_all_admin      on public.appointments;

create policy appointments_select_patient on public.appointments
  for select to authenticated
  using (patient_id = auth.uid());

create policy appointments_insert_patient on public.appointments
  for insert to authenticated
  with check (patient_id = auth.uid() and status = 'PENDING');

create policy appointments_update_patient on public.appointments
  for update to authenticated
  using (patient_id = auth.uid() and status in ('PENDING', 'CONFIRMED'))
  with check (patient_id = auth.uid() and status = 'CANCELLED');

create policy appointments_select_doctor on public.appointments
  for select to authenticated
  using (doctor_id = public.current_doctor_id());

create policy appointments_update_doctor on public.appointments
  for update to authenticated
  using (doctor_id = public.current_doctor_id())
  with check (doctor_id = public.current_doctor_id());

create policy appointments_all_admin on public.appointments
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---- medical_records --------------------------------------------------------
-- Patient: read own. Doctor: read records they wrote; insert only for
-- themselves AND only for a patient who has an appointment with them (and
-- if an appointment is referenced, it must be that patient+doctor''s).
-- Admin: read-only oversight — deliberately no insert/update/delete, so
-- clinical records cannot be created or altered by an admin account.
drop policy if exists medical_records_select_patient on public.medical_records;
drop policy if exists medical_records_select_doctor  on public.medical_records;
drop policy if exists medical_records_insert_doctor  on public.medical_records;
drop policy if exists medical_records_select_admin   on public.medical_records;

create policy medical_records_select_patient on public.medical_records
  for select to authenticated
  using (patient_id = auth.uid());

create policy medical_records_select_doctor on public.medical_records
  for select to authenticated
  using (doctor_id = public.current_doctor_id());

create policy medical_records_insert_doctor on public.medical_records
  for insert to authenticated
  with check (
    doctor_id = public.current_doctor_id()
    and public.has_appointment(patient_id, doctor_id)
    and (
      appointment_id is null
      or exists (
        select 1 from public.appointments a
        where a.appointment_id = medical_records.appointment_id
          and a.patient_id = medical_records.patient_id
          and a.doctor_id = medical_records.doctor_id
      )
    )
  );

create policy medical_records_select_admin on public.medical_records
  for select to authenticated
  using (public.is_admin());

-- ---- blood_donors -----------------------------------------------------------
-- Direct table access is own-row or admin; the shared directory (with phone
-- masking) goes through blood_donor_directory. Insert own (or admin, incl.
-- user_id null for walk-in donors); update/delete own or admin.
drop policy if exists blood_donors_select_own   on public.blood_donors;
drop policy if exists blood_donors_select_admin on public.blood_donors;
drop policy if exists blood_donors_insert_own   on public.blood_donors;
drop policy if exists blood_donors_insert_admin on public.blood_donors;
drop policy if exists blood_donors_update_own   on public.blood_donors;
drop policy if exists blood_donors_update_admin on public.blood_donors;
drop policy if exists blood_donors_delete_own   on public.blood_donors;
drop policy if exists blood_donors_delete_admin on public.blood_donors;

create policy blood_donors_select_own on public.blood_donors
  for select to authenticated
  using (user_id = auth.uid());

create policy blood_donors_select_admin on public.blood_donors
  for select to authenticated
  using (public.is_admin());

create policy blood_donors_insert_own on public.blood_donors
  for insert to authenticated
  with check (user_id = auth.uid());

create policy blood_donors_insert_admin on public.blood_donors
  for insert to authenticated
  with check (public.is_admin());

create policy blood_donors_update_own on public.blood_donors
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy blood_donors_update_admin on public.blood_donors
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy blood_donors_delete_own on public.blood_donors
  for delete to authenticated
  using (user_id = auth.uid());

create policy blood_donors_delete_admin on public.blood_donors
  for delete to authenticated
  using (public.is_admin());

-- ---- payments ---------------------------------------------------------------
-- Patient: read own; create a PENDING record only for their own
-- appointment (they cannot mark themselves PAID — no patient update policy).
-- Admin: read/insert/update all (manual payment confirmation).
-- Doctor: no access.
drop policy if exists payments_select_patient on public.payments;
drop policy if exists payments_insert_patient on public.payments;
drop policy if exists payments_select_admin   on public.payments;
drop policy if exists payments_insert_admin   on public.payments;
drop policy if exists payments_update_admin   on public.payments;

create policy payments_select_patient on public.payments
  for select to authenticated
  using (patient_id = auth.uid());

create policy payments_insert_patient on public.payments
  for insert to authenticated
  with check (
    patient_id = auth.uid()
    and payment_status = 'PENDING'
    and public.owns_appointment(appointment_id)
  );

create policy payments_select_admin on public.payments
  for select to authenticated
  using (public.is_admin());

create policy payments_insert_admin on public.payments
  for insert to authenticated
  with check (public.is_admin());

create policy payments_update_admin on public.payments
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---- reminder_logs ----------------------------------------------------------
-- Reserved table (no reminders are sent). Admin read-only.
drop policy if exists reminder_logs_select_admin on public.reminder_logs;

create policy reminder_logs_select_admin on public.reminder_logs
  for select to authenticated
  using (public.is_admin());

-- ---- contact_messages -------------------------------------------------------
-- The one thing signed-out visitors may do: submit the contact form.
-- Reading/deleting is admin-only. No update policy for anyone.
drop policy if exists contact_messages_insert_public on public.contact_messages;
drop policy if exists contact_messages_select_admin  on public.contact_messages;
drop policy if exists contact_messages_delete_admin  on public.contact_messages;

create policy contact_messages_insert_public on public.contact_messages
  for insert to anon, authenticated
  with check (true);

create policy contact_messages_select_admin on public.contact_messages
  for select to authenticated
  using (public.is_admin());

create policy contact_messages_delete_admin on public.contact_messages
  for delete to authenticated
  using (public.is_admin());

-- ---- system_settings --------------------------------------------------------
-- Signed-in users read settings (slot times, contact details).
-- Admin inserts/updates (the frontend upserts row id = 1, which needs both).
drop policy if exists system_settings_select_authenticated on public.system_settings;
drop policy if exists system_settings_insert_admin         on public.system_settings;
drop policy if exists system_settings_update_admin         on public.system_settings;

create policy system_settings_select_authenticated on public.system_settings
  for select to authenticated
  using (true);

create policy system_settings_insert_admin on public.system_settings
  for insert to authenticated
  with check (public.is_admin());

create policy system_settings_update_admin on public.system_settings
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ============================================================================
-- End of 001_init.sql
-- Next (optional): 002_seed.sql for demo doctors/donors.
-- Then follow SUPABASE_SETUP.md to wire env vars and promote the first admin.
-- ============================================================================
