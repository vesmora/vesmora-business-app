-- VESMORA starter schema. Run in Supabase Dashboard > SQL Editor.
create extension if not exists pgcrypto;
create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'VESMORA',
  created_at timestamptz not null default now()
);
create table if not exists public.company_members (
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  role text not null default 'employee' check (role in ('owner','manager','sales','accountant','employee')),
  created_at timestamptz not null default now(),
  primary key(company_id,user_id)
);
create table if not exists public.business_records (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  module text not null,
  record_date date not null default current_date,
  payload jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists business_records_company_module_date_idx on public.business_records(company_id,module,record_date desc);
create or replace function public.is_company_member(cid uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.company_members m where m.company_id=cid and m.user_id=auth.uid()) $$;
create or replace function public.create_vesmora_company(company_name text default 'VESMORA')
returns uuid language plpgsql security definer set search_path=public
as $$
declare new_id uuid;
begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 if exists(select 1 from public.company_members where user_id=auth.uid()) then
   raise exception 'This account already belongs to a company';
 end if;
 insert into public.companies(name) values(coalesce(nullif(trim(company_name),''),'VESMORA')) returning id into new_id;
 insert into public.company_members(company_id,user_id,email,role)
 values(new_id,auth.uid(),coalesce(auth.jwt()->>'email',''), 'owner');
 return new_id;
end; $$;
alter table public.companies enable row level security;
alter table public.company_members enable row level security;
alter table public.business_records enable row level security;
drop policy if exists "members can read own company" on public.companies;
create policy "members can read own company" on public.companies for select using (public.is_company_member(id));
drop policy if exists "members can read own memberships" on public.company_members;
create policy "members can read own memberships" on public.company_members for select using (user_id=auth.uid() or public.is_company_member(company_id));
drop policy if exists "members can read records" on public.business_records;
create policy "members can read records" on public.business_records for select using (public.is_company_member(company_id));
drop policy if exists "members can add records" on public.business_records;
create policy "members can add records" on public.business_records for insert with check (public.is_company_member(company_id) and created_by=auth.uid());
drop policy if exists "members can delete records" on public.business_records;
create policy "members can delete records" on public.business_records for delete using (public.is_company_member(company_id));
-- Only owners should manage membership. Add employees using the SQL snippet in README after they sign up.
revoke all on function public.create_vesmora_company(text) from public;
grant execute on function public.create_vesmora_company(text) to authenticated;
