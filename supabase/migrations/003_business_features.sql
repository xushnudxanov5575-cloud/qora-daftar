alter table public.profiles
  add column if not exists credit_limit numeric(15, 0)
    check (credit_limit >= 0 and credit_limit <= 1000000000000),
  add column if not exists trust_score text
    check (trust_score in ('Ishonchli', 'Diqqat', 'Xavfli')),
  add column if not exists credit_limit_override boolean not null default false;

alter table public.debts
  add column if not exists installment_type text
    check (installment_type in ('none', 'weekly', 'monthly')),
  add column if not exists installment_count integer
    check (installment_count > 0 and installment_count <= 60),
  add column if not exists installment_status text not null default 'none'
    check (installment_status in ('none', 'planned', 'active', 'completed')),
  add column if not exists portal_token text,
  add column if not exists portal_pin_hash text;

alter table public.payments
  add column if not exists payment_method text not null default 'cash'
    check (payment_method in ('cash', 'card', 'transfer'));

create table if not exists public.installment_items (
  id uuid primary key default gen_random_uuid(),
  debt_id uuid not null references public.debts(id) on delete cascade,
  sequence_number integer not null check (sequence_number > 0),
  amount numeric(15, 0) not null check (amount > 0),
  due_date date not null,
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'overdue')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  unique(debt_id, sequence_number)
);

create index if not exists installment_items_due_status_idx
  on public.installment_items (due_date, status);

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('admin', 'seller', 'customer'));

create or replace function public.is_seller()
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
      and role in ('admin', 'seller')
  );
$$;

drop policy if exists debts_insert_admin on public.debts;
create policy debts_insert_admin_or_seller on public.debts
for insert to authenticated
with check (public.is_seller());

drop policy if exists debts_update_customer_feedback_or_admin on public.debts;
create policy debts_update_customer_feedback_or_admin_or_seller on public.debts
for update to authenticated
using (
  public.is_seller()
  or exists (
    select 1
    from public.profiles as profile
    where profile.id = auth.uid()
      and profile.role = 'customer'
      and public.normalize_uz_phone(profile.phone) =
        public.normalize_uz_phone(debts.customer_phone)
  )
)
with check (public.is_seller());

drop policy if exists payments_admin_all on public.payments;
create policy payments_admin_or_seller_all on public.payments
for all to authenticated
using (public.is_seller())
with check (public.is_seller());
