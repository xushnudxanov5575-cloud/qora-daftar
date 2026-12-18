begin;

select set_config('qora_test.user_a', gen_random_uuid()::text, true);
select set_config('qora_test.user_b', gen_random_uuid()::text, true);
select set_config('qora_test.debt_a', gen_random_uuid()::text, true);
select set_config('qora_test.debt_b', gen_random_uuid()::text, true);

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  phone,
  phone_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
values
(
  '00000000-0000-0000-0000-000000000000',
  current_setting('qora_test.user_a')::uuid,
  'authenticated',
  'authenticated',
  current_setting('qora_test.user_a') || '@example.invalid',
  'disabled-test-password',
  now(),
  '+998 90 000 00 01',
  now(),
  '{"provider":"phone","providers":["phone"]}'::jsonb,
  '{"name":"RLS Test A"}'::jsonb,
  now(),
  now()
),
(
  '00000000-0000-0000-0000-000000000000',
  current_setting('qora_test.user_b')::uuid,
  'authenticated',
  'authenticated',
  current_setting('qora_test.user_b') || '@example.invalid',
  'disabled-test-password',
  now(),
  '+998 90 000 00 02',
  now(),
  '{"provider":"phone","providers":["phone"]}'::jsonb,
  '{"name":"RLS Test B"}'::jsonb,
  now(),
  now()
);

insert into public.debts (id, customer_name, customer_phone, total_amount)
values
(
  current_setting('qora_test.debt_a')::uuid,
  'RLS Test A',
  '+998 90 000 00 01',
  100
),
(
  current_setting('qora_test.debt_b')::uuid,
  'RLS Test B',
  '+998 90 000 00 02',
  200
);

insert into public.payments (debt_id, amount)
values
  (current_setting('qora_test.debt_a')::uuid, 10),
  (current_setting('qora_test.debt_b')::uuid, 25);

insert into public.audit_log (actor_id, action, details)
values (
  current_setting('qora_test.user_a')::uuid,
  'rls.test',
  '{"scope":"isolation"}'::jsonb
);

do $$
declare
  payment_rejected boolean := false;
begin
  begin
    insert into public.payments (debt_id, amount)
    values (current_setting('qora_test.debt_a')::uuid, 101);
  exception
    when check_violation then
      payment_rejected := true;
  end;

  if not payment_rejected then
    raise exception 'Qarz qoldig‘idan ortiq to‘lov qabul qilindi';
  end if;
end;
$$;

set local role authenticated;
select set_config(
  'request.jwt.claim.sub',
  current_setting('qora_test.user_a'),
  true
);
select set_config(
  'request.jwt.claims',
  json_build_object(
    'sub', current_setting('qora_test.user_a'),
    'role', 'authenticated'
  )::text,
  true
);

do $$
declare
  visible_debts integer;
  visible_payments integer;
  visible_view_rows integer;
  update_rejected boolean := false;
  profile_change_rejected boolean := false;
  profile_insert_rejected boolean := false;
begin
  select count(*) into visible_debts from public.debts;
  select count(*) into visible_payments from public.payments;
  select count(*) into visible_view_rows from public.debts_view;

  if visible_debts <> 1
     or visible_payments <> 1
     or visible_view_rows <> 1
     or (select count(*) from public.audit_log) <> 0 then
    raise exception 'Customer A ko‘rinish doirasi noto‘g‘ri';
  end if;

  perform public.update_debt_customer_feedback(
    current_setting('qora_test.debt_a')::uuid,
    true,
    'Qarz tasdiqlandi'
  );
  if not exists (
    select 1
    from public.debts
    where id = current_setting('qora_test.debt_a')::uuid
      and customer_confirmed
      and customer_confirmed_at is not null
      and customer_comment = 'Qarz tasdiqlandi'
  ) then
    raise exception 'Mijoz o‘z qarzi uchun tasdiq yoki izohni yangilay olmadi';
  end if;

  begin
    perform public.update_debt_customer_feedback(
      current_setting('qora_test.debt_b')::uuid,
      true,
      'Ruxsat bo‘lmasligi kerak'
    );
  exception
    when insufficient_privilege then
      update_rejected := true;
  end;
  if not update_rejected then
    raise exception 'Customer A mijoz B qarzini yangiladi';
  end if;

  update_rejected := false;
  begin
    update public.debts
    set customer_comment = 'RPC talab qilinadi'
    where id = current_setting('qora_test.debt_a')::uuid;
  exception
    when insufficient_privilege then
      update_rejected := true;
  end;

  if not update_rejected then
    raise exception 'Customer A qarz summasini o‘zgartira oldi';
  end if;

  begin
    update public.profiles
    set role = 'admin',
        phone = '+998 90 000 00 02'
    where id = auth.uid();
  exception
    when insufficient_privilege then
      profile_change_rejected := true;
  end;

  if not profile_change_rejected then
    raise exception 'Customer A profil roli yoki telefonini o‘zgartira oldi';
  end if;

  begin
    insert into public.profiles (id, role, name, phone)
    values (
      auth.uid(),
      'customer',
      'Soxta profil',
      '+998 90 000 00 02'
    );
  exception
    when insufficient_privilege then
      profile_insert_rejected := true;
  end;
  if not profile_insert_rejected then
    raise exception 'Customer A boshqa telefon bilan profil yaratdi';
  end if;
end;
$$;

reset role;
select set_config(
  'request.jwt.claim.sub',
  current_setting('qora_test.user_b'),
  true
);
select set_config(
  'request.jwt.claims',
  json_build_object(
    'sub', current_setting('qora_test.user_b'),
    'role', 'authenticated'
  )::text,
  true
);
set local role authenticated;

do $$
declare
  visible_debts integer;
  visible_payments integer;
  visible_remaining numeric;
begin
  select count(*) into visible_debts from public.debts;
  select count(*) into visible_payments from public.payments;
  select remaining_amount
  into visible_remaining
  from public.debts_view
  where id = current_setting('qora_test.debt_b')::uuid;

  if visible_debts <> 1 or visible_payments <> 1 or visible_remaining <> 175 then
    raise exception 'Customer B izolyatsiyasi yoki to‘lov ko‘rinishi noto‘g‘ri';
  end if;
end;
$$;

rollback;
