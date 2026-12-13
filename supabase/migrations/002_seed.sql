-- ============================================================================
-- MediConnect — 002_seed.sql  (OPTIONAL demo data)
--
-- Demo doctors (directory profiles with user_id = null) and demo blood
-- donors so a fresh Supabase project is not empty during a demo.
--
-- SAFE TO SKIP. Do NOT run this in production with real patients — these
-- are fictional people with placeholder phone numbers and @mediconnect.demo
-- emails. A demo doctor becomes a real login only if someone registers as
-- DOCTOR with that exact email (which links the profile); delete rows you
-- do not want from the admin screens or the Table Editor.
--
-- Idempotent: fixed UUIDs + ON CONFLICT DO NOTHING, so re-running is a no-op.
-- Run AFTER 001_init.sql.
-- ============================================================================

insert into public.doctors
  (doctor_id, user_id, full_name, email, specialization, qualification,
   experience, phone, consultation_fee, is_available)
values
  ('00000000-0000-4000-8000-000000000101', null, 'Dr. Ananya Rao (Demo)',
   'dr.ananya.rao@mediconnect.demo', 'General Medicine', 'MBBS, MD',
   12, '+91 90000 00101', 500, true),
  ('00000000-0000-4000-8000-000000000102', null, 'Dr. Vikram Shetty (Demo)',
   'dr.vikram.shetty@mediconnect.demo', 'Cardiology', 'MBBS, MD, DM',
   18, '+91 90000 00102', 1000, true),
  ('00000000-0000-4000-8000-000000000103', null, 'Dr. Priya Nair (Demo)',
   'dr.priya.nair@mediconnect.demo', 'Pediatrics', 'MBBS, MD',
   9, '+91 90000 00103', 600, true),
  ('00000000-0000-4000-8000-000000000104', null, 'Dr. Rohan Patil (Demo)',
   'dr.rohan.patil@mediconnect.demo', 'Orthopedics', 'MBBS, MS',
   14, '+91 90000 00104', 800, true),
  ('00000000-0000-4000-8000-000000000105', null, 'Dr. Sneha Kulkarni (Demo)',
   'dr.sneha.kulkarni@mediconnect.demo', 'Dermatology', 'MBBS, MD',
   7, '+91 90000 00105', 700, true),
  ('00000000-0000-4000-8000-000000000106', null, 'Dr. Arjun Menon (Demo)',
   'dr.arjun.menon@mediconnect.demo', 'Neurology', 'MBBS, MD, DM',
   16, '+91 90000 00106', 1200, false)
on conflict (email) do nothing;

-- Mix of contact_consent true/false on purpose: donors without consent show
-- a masked (null) phone in the directory, which is a good live RLS demo.
insert into public.blood_donors
  (donor_id, user_id, donor_name, blood_group, phone, city,
   is_available, contact_consent)
values
  ('00000000-0000-4000-8000-000000000201', null, 'Kiran Kumar (Demo)',
   'O+', '+91 90000 00201', 'Chikkamagaluru', true, true),
  ('00000000-0000-4000-8000-000000000202', null, 'Divya S (Demo)',
   'A+', '+91 90000 00202', 'Bengaluru', true, false),
  ('00000000-0000-4000-8000-000000000203', null, 'Manjunath R (Demo)',
   'B+', '+91 90000 00203', 'Mysuru', true, true),
  ('00000000-0000-4000-8000-000000000204', null, 'Aisha Khan (Demo)',
   'AB+', '+91 90000 00204', 'Mangaluru', true, false),
  ('00000000-0000-4000-8000-000000000205', null, 'Rahul Verma (Demo)',
   'O-', '+91 90000 00205', 'Hubballi', false, true),
  ('00000000-0000-4000-8000-000000000206', null, 'Lakshmi Devi (Demo)',
   'A-', '+91 90000 00206', 'Shivamogga', true, true),
  ('00000000-0000-4000-8000-000000000207', null, 'Nikhil Gowda (Demo)',
   'B-', '+91 90000 00207', 'Tumakuru', true, false),
  ('00000000-0000-4000-8000-000000000208', null, 'Farah Sheikh (Demo)',
   'AB-', '+91 90000 00208', 'Belagavi', true, true)
on conflict (donor_id) do nothing;
