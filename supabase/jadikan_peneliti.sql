update public.profiles set role = 'peneliti' where id = (select id from auth.users where email = 'ganti-dengan-email-peneliti@example.com' and email_confirmed_at is not null) returning id, role;
