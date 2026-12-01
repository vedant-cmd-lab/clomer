-- Demo staff accounts for live demos, one per role, signed in with a password instead of an email code.
-- The password is not stored here: replace __DEMO_PASSWORD__ when running this, and set the same value
-- as PORTAL_DEMO_PASSWORD wherever the portal runs. Run after supabase/seed.sql.
-- Remove these accounts (and unset PORTAL_DEMO_LOGIN) before using the portal with real data.

delete from auth.users where email like '%@demo.ssl27.example';

with demo (id, email, display_name, role, sport, court, school) as (
  values
    ('d0000000-0000-4000-8000-000000000001'::uuid, 'organiser@demo.ssl27.example', 'Anjali Rao', 'organiser'::public.staff_role, null::text, null::text, null::text),
    ('d0000000-0000-4000-8000-000000000002'::uuid, 'coordinator@demo.ssl27.example', 'Farhan Siddiqui', 'coordinator', 'football', null, null),
    ('d0000000-0000-4000-8000-000000000003'::uuid, 'scorer@demo.ssl27.example', 'Deepa Nair', 'scorer', null, 'basketball-court-1', null),
    ('d0000000-0000-4000-8000-000000000004'::uuid, 'coach@demo.ssl27.example', 'Rahul Menon', 'coach', null, null, 'saffron-dunes-academy')
),
users as (
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, email_change, email_change_token_new, recovery_token)
  select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email,
         extensions.crypt('__DEMO_PASSWORD__', extensions.gen_salt('bf')), now(),
         '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('display_name', display_name), now(), now(),
         '', '', '', ''
    from demo
  returning id, email
),
identities as (
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  select gen_random_uuid(), u.id, u.id::text, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), 'email', now(), now(), now()
    from users u
  returning user_id
)
insert into public.staff (user_id, display_name, role, sport_id, court_id, school_id)
select d.id, d.display_name, d.role,
       (select id from public.sports where slug = d.sport),
       (select id from public.courts where slug = d.court),
       (select id from public.schools where slug = d.school)
  from demo d
  join identities i on i.user_id = d.id;
