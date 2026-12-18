do $$
begin
  if to_regclass('public.debts') is not null and (
    not exists (
      select 1
      from pg_attribute
      where attrelid = to_regclass('public.debts')
        and attname = 'customer_phone'
        and not attisdropped
    )
    or exists (
      select 1
      from pg_attribute
      where attrelid = to_regclass('public.debts')
        and attname in ('paid_amount', 'remaining_amount')
        and not attisdropped
    )
  ) then
    raise exception
      'Mavjud public.debts eski sxemada. Avval zaxira oling va eski qarz jadvalini alohida migratsiya qiling.';
  end if;

  if to_regclass('public.debt_items') is not null and not exists (
    select 1
    from pg_attribute
    where attrelid = to_regclass('public.debt_items')
      and attname = 'name'
      and not attisdropped
  ) then
    raise exception
      'Mavjud public.debt_items eski sxemada. Avval zaxira oling va mahsulot jadvalini alohida migratsiya qiling.';
  end if;
end;
$$;

create or replace function public.normalize_uz_phone(p_phone text)
returns text
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select case
    when length(digits) = 12 and left(digits, 3) = '998'
      then substring(digits from 4)
    when length(digits) = 9
      then digits
    else null
  end
  from (
    select regexp_replace(p_phone, '[^0-9]', '', 'g') as digits
  ) normalized;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'customer'
    check (role in ('admin', 'customer')),
  name text not null check (length(btrim(name)) > 0),
  phone text not null check (public.normalize_uz_phone(phone) is not null),
  address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists profiles_phone_normalized_uidx
  on public.profiles (public.normalize_uz_phone(phone));

create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check (length(btrim(customer_name)) > 0),
  customer_phone text not null
    check (public.normalize_uz_phone(customer_phone) is not null),
  total_amount numeric(15, 0) not null
    check (total_amount > 0 and total_amount <= 1000000000000),
  note text,
  due_date date,
  customer_confirmed boolean not null default false,
  customer_confirmed_at timestamptz,
  customer_comment text check (length(customer_comment) <= 2000),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists debts_customer_phone_normalized_idx
  on public.debts (public.normalize_uz_phone(customer_phone), created_at desc);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  debt_id uuid not null references public.debts(id) on delete cascade,
  amount numeric(15, 0) not null
    check (amount > 0 and amount <= 1000000000000),
  note text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists payments_debt_created_idx
  on public.payments (debt_id, created_at desc);

create table if not exists public.debt_items (
  id uuid primary key default gen_random_uuid(),
  debt_id uuid not null references public.debts(id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  quantity integer not null check (quantity > 0),
  unit_price numeric(15, 0) not null
    check (unit_price > 0 and unit_price <= 1000000000000),
  total numeric(15, 0) generated always as (quantity * unit_price) stored
    check (total <= 1000000000000),
  created_at timestamptz not null default now()
);

create index if not exists debt_items_debt_id_idx
  on public.debt_items (debt_id);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null check (length(btrim(action)) > 0),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_log_created_at_idx
  on public.audit_log (created_at desc);

create table if not exists public.settings (
  key text primary key check (length(btrim(key)) > 0),
  value jsonb not null default '{}'::jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.guard_customer_profile_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('postgres', 'service_role') then
    if new.id is distinct from old.id or new.role is distinct from old.role then
      raise exception 'Foydalanuvchi rolini faqat server tomoni o‘zgartirishi mumkin'
        using errcode = '42501';
    end if;

    if not public.is_admin()
       and public.normalize_uz_phone(new.phone) is distinct from
         public.normalize_uz_phone(old.phone) then
      raise exception 'Mijoz tasdiqlangan telefon raqamini o‘zgartira olmaydi'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_guard_customer_update on public.profiles;
create trigger profiles_guard_customer_update
before update on public.profiles
for each row execute function public.guard_customer_profile_update();

create or replace function public.create_customer_profile_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  profile_phone text;
  profile_name text;
begin
  profile_phone := new.phone;
  if new.phone_confirmed_at is null
     or public.normalize_uz_phone(profile_phone) is null then
    return new;
  end if;

  profile_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    'Mijoz'
  );

  insert into public.profiles (id, role, name, phone, address)
  values (
    new.id,
    'customer',
    profile_name,
    profile_phone,
    nullif(btrim(new.raw_user_meta_data ->> 'address'), '')
  )
  on conflict (id) do update
  set name = excluded.name,
      phone = excluded.phone,
      address = excluded.address;

  return new;
end;
$$;

drop trigger if exists create_customer_profile_after_auth_signup on auth.users;
create trigger create_customer_profile_after_auth_signup
after insert or update of phone, phone_confirmed_at on auth.users
for each row execute function public.create_customer_profile_for_auth_user();

create or replace function public.validate_payment_total()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  debt_total numeric(15, 0);
  paid_total numeric(15, 0);
begin
  if tg_op = 'UPDATE' and old.debt_id is distinct from new.debt_id then
    perform id
    from public.debts
    where id in (old.debt_id, new.debt_id)
    order by id
    for update;
  else
    perform id
    from public.debts
    where id = new.debt_id
    for update;
  end if;

  select total_amount
  into debt_total
  from public.debts
  where id = new.debt_id;

  if debt_total is null then
    raise exception 'Qarz yozuvi topilmadi'
      using errcode = '23503';
  end if;

  if tg_op = 'UPDATE' then
    select coalesce(sum(amount), 0)
    into paid_total
    from public.payments
    where debt_id = new.debt_id
      and id <> old.id;
  else
    select coalesce(sum(amount), 0)
    into paid_total
    from public.payments
    where debt_id = new.debt_id;
  end if;

  if paid_total + new.amount > debt_total then
    raise exception 'To‘lov qarz qoldig‘idan oshib ketadi'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists payments_validate_total on public.payments;
create trigger payments_validate_total
before insert or update of debt_id, amount on public.payments
for each row execute function public.validate_payment_total();

create or replace function public.prevent_debt_total_below_paid()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  paid_total numeric(15, 0);
begin
  if new.total_amount is distinct from old.total_amount then
    select coalesce(sum(amount), 0)
    into paid_total
    from public.payments
    where debt_id = old.id;

    if new.total_amount < paid_total then
      raise exception 'Qarz summasi avval qabul qilingan to‘lovlardan kam bo‘lolmaydi'
        using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists debts_prevent_total_below_paid on public.debts;
create trigger debts_prevent_total_below_paid
before update of total_amount on public.debts
for each row execute function public.prevent_debt_total_below_paid();

create or replace function public.guard_customer_debt_feedback()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if (
      to_jsonb(new) - array[
        'customer_confirmed',
        'customer_confirmed_at',
        'customer_comment',
        'updated_at'
      ]::text[]
    ) is distinct from (
      to_jsonb(old) - array[
        'customer_confirmed',
        'customer_confirmed_at',
        'customer_comment',
        'updated_at'
      ]::text[]
    ) then
      raise exception 'Mijoz faqat tasdiq va izoh maydonlarini yangilashi mumkin'
        using errcode = '42501';
    end if;

    if not exists (
      select 1
      from public.profiles
      where id = auth.uid()
        and role = 'customer'
        and public.normalize_uz_phone(phone) =
          public.normalize_uz_phone(new.customer_phone)
    ) then
      raise exception 'Bu qarz mijoz profiliga tegishli emas'
        using errcode = '42501';
    end if;

    new.customer_confirmed_at :=
      case
        when new.customer_confirmed then coalesce(old.customer_confirmed_at, now())
        else null
      end;
  end if;

  return new;
end;
$$;

drop trigger if exists debts_guard_customer_feedback on public.debts;
create trigger debts_guard_customer_feedback
before update on public.debts
for each row execute function public.guard_customer_debt_feedback();

create or replace function public.update_debt_customer_feedback(
  p_debt_id uuid,
  p_confirmed boolean,
  p_comment text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer_phone text;
begin
  if auth.uid() is null then
    raise exception 'Kirish talab qilinadi'
      using errcode = '42501';
  end if;

  select public.normalize_uz_phone(phone)
  into customer_phone
  from public.profiles
  where id = auth.uid()
    and role = 'customer';

  if customer_phone is null then
    raise exception 'Mijoz profili topilmadi'
      using errcode = '42501';
  end if;

  update public.debts
  set customer_confirmed = coalesce(p_confirmed, false),
      customer_comment = nullif(btrim(p_comment), '')
  where id = p_debt_id
    and public.normalize_uz_phone(debts.customer_phone) = customer_phone;

  if not found then
    raise exception 'Qarz topilmadi yoki mijozga tegishli emas'
      using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.update_debt_customer_feedback(uuid, boolean, text)
  from public;
grant execute on function public.update_debt_customer_feedback(uuid, boolean, text)
  to authenticated;

create or replace function public.admin_update_debt(
  p_debt_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_total_amount numeric,
  p_note text,
  p_due_date date
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_paid_amount numeric(15, 0);
begin
  if not public.is_admin() then
    raise exception 'Faqat admin bu amalni bajarishi mumkin'
      using errcode = '42501';
  end if;

  if nullif(btrim(p_customer_name), '') is null
     or public.normalize_uz_phone(p_customer_phone) is null
     or p_total_amount <= 0
     or p_total_amount <> trunc(p_total_amount)
     or p_total_amount > 1000000000000 then
    raise exception 'Qarz ma’lumotlari noto‘g‘ri'
      using errcode = '23514';
  end if;

  perform 1
  from public.debts
  where id = p_debt_id
  for update;

  if not found then
    raise exception 'Qarz yozuvi topilmadi'
      using errcode = 'P0002';
  end if;

  select coalesce(sum(amount), 0)
  into v_paid_amount
  from public.payments
  where debt_id = p_debt_id;

  if p_total_amount < v_paid_amount then
    raise exception 'Yangi qarz summasi qabul qilingan to‘lovlardan kam bo‘lolmaydi'
      using errcode = '23514';
  end if;

  update public.debts
  set customer_name = btrim(p_customer_name),
      customer_phone = p_customer_phone,
      total_amount = p_total_amount,
      note = p_note,
      due_date = p_due_date
  where id = p_debt_id;
end;
$$;

revoke all on function public.admin_update_debt(uuid, text, text, numeric, text, date)
  from public;
grant execute on function public.admin_update_debt(uuid, text, text, numeric, text, date)
  to authenticated;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists debts_set_updated_at on public.debts;
create trigger debts_set_updated_at
before update on public.debts
for each row execute function public.set_updated_at();

drop trigger if exists settings_set_updated_at on public.settings;
create trigger settings_set_updated_at
before update on public.settings
for each row execute function public.set_updated_at();

create or replace view public.debts_view
with (security_invoker = true)
as
select
  d.id,
  d.customer_name,
  d.customer_phone,
  d.total_amount,
  totals.paid_amount,
  greatest(d.total_amount - totals.paid_amount, 0) as remaining_amount,
  case
    when d.total_amount - totals.paid_amount <= 0 then 'paid'
    when totals.paid_amount > 0 then 'partial'
    else 'active'
  end as status,
  d.note,
  d.due_date,
  d.customer_confirmed,
  d.customer_confirmed_at,
  d.customer_comment,
  d.created_by,
  d.created_at,
  d.updated_at
from public.debts as d
cross join lateral (
  select coalesce(sum(p.amount), 0)::numeric(15, 0) as paid_amount
  from public.payments as p
  where p.debt_id = d.id
) as totals;

alter table public.profiles enable row level security;
alter table public.debts enable row level security;
alter table public.payments enable row level security;
alter table public.debt_items enable row level security;
alter table public.audit_log enable row level security;
alter table public.settings enable row level security;

drop policy if exists profiles_select_self_or_admin on public.profiles;
create policy profiles_select_self_or_admin
on public.profiles for select to authenticated
using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_insert_customer_or_admin on public.profiles;

drop policy if exists profiles_update_self_or_admin on public.profiles;
create policy profiles_update_self_or_admin
on public.profiles for update to authenticated
using (id = auth.uid() or public.is_admin())
with check (
  public.is_admin()
  or (id = auth.uid() and role = 'customer')
);

drop policy if exists profiles_delete_admin on public.profiles;
create policy profiles_delete_admin
on public.profiles for delete to authenticated
using (public.is_admin());

drop policy if exists debts_select_customer_or_admin on public.debts;
create policy debts_select_customer_or_admin
on public.debts for select to authenticated
using (
  public.is_admin()
  or exists (
    select 1
    from public.profiles as profile
    where profile.id = auth.uid()
      and profile.role = 'customer'
      and public.normalize_uz_phone(profile.phone) =
        public.normalize_uz_phone(debts.customer_phone)
  )
);

drop policy if exists debts_insert_admin on public.debts;
create policy debts_insert_admin
on public.debts for insert to authenticated
with check (public.is_admin());

drop policy if exists debts_update_customer_feedback_or_admin on public.debts;
create policy debts_update_customer_feedback_or_admin
on public.debts for update to authenticated
using (
  public.is_admin()
  or exists (
    select 1
    from public.profiles as profile
    where profile.id = auth.uid()
      and profile.role = 'customer'
      and public.normalize_uz_phone(profile.phone) =
        public.normalize_uz_phone(debts.customer_phone)
  )
)
with check (
  public.is_admin()
  or exists (
    select 1
    from public.profiles as profile
    where profile.id = auth.uid()
      and profile.role = 'customer'
      and public.normalize_uz_phone(profile.phone) =
        public.normalize_uz_phone(debts.customer_phone)
  )
);

drop policy if exists debts_delete_admin on public.debts;
create policy debts_delete_admin
on public.debts for delete to authenticated
using (public.is_admin());

drop policy if exists payments_select_customer_or_admin on public.payments;
create policy payments_select_customer_or_admin
on public.payments for select to authenticated
using (
  public.is_admin()
  or exists (
    select 1
    from public.debts as debt
    join public.profiles as profile
      on profile.id = auth.uid()
    where debt.id = payments.debt_id
      and profile.role = 'customer'
      and public.normalize_uz_phone(profile.phone) =
        public.normalize_uz_phone(debt.customer_phone)
  )
);

drop policy if exists payments_admin_all on public.payments;
create policy payments_admin_all
on public.payments for all to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists debt_items_select_customer_or_admin on public.debt_items;
create policy debt_items_select_customer_or_admin
on public.debt_items for select to authenticated
using (
  public.is_admin()
  or exists (
    select 1
    from public.debts as debt
    join public.profiles as profile
      on profile.id = auth.uid()
    where debt.id = debt_items.debt_id
      and profile.role = 'customer'
      and public.normalize_uz_phone(profile.phone) =
        public.normalize_uz_phone(debt.customer_phone)
  )
);

drop policy if exists debt_items_admin_all on public.debt_items;
create policy debt_items_admin_all
on public.debt_items for all to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists audit_log_admin_all on public.audit_log;
drop policy if exists audit_log_admin_read on public.audit_log;
create policy audit_log_admin_read
on public.audit_log for select to authenticated
using (public.is_admin());

drop policy if exists settings_admin_all on public.settings;
create policy settings_admin_all
on public.settings for all to authenticated
using (public.is_admin())
with check (public.is_admin());

revoke all on public.profiles, public.debts, public.payments,
  public.debt_items, public.audit_log, public.settings
  from anon, authenticated;

grant select, update (name, address) on public.profiles to authenticated;
grant select, insert, delete on public.debts to authenticated;
grant select, insert, delete on public.payments to authenticated;
grant select, insert, update, delete on public.debt_items to authenticated;
grant select on public.audit_log to authenticated;
grant select, insert, update, delete on public.settings to authenticated;
grant select on public.debts_view to authenticated;
