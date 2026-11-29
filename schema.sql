-- DupiCheck database setup. Paste all of this in Supabase > SQL Editor > Run.

create table if not exists scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  file_name text, kind text,
  row_count int default 0, flag_count int default 0, confirmed_count int default 0,
  created_at timestamptz default now()
);

create table if not exists records (
  id bigint generated always as identity primary key,
  scan_id uuid references scans on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  row_no int, name text, phone text, amount numeric, rdate date, invoice text,
  expires_at timestamptz default now() + interval '24 hours'
);

create table if not exists flags (
  id bigint generated always as identity primary key,
  scan_id uuid references scans on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  record_id bigint references records on delete cascade,
  other_id bigint references records on delete cascade,
  rule text, reason text, confidence text,
  status text default 'new',            -- new, cf (confirmed), rj (not a duplicate), ig (ignored)
  expires_at timestamptz default now() + interval '24 hours'
);

create table if not exists settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  mappings jsonb default '{}', strictness text default 'normal', rule_stats jsonb default '{}'
);

create index if not exists records_user_exp on records (user_id, expires_at);
create index if not exists flags_scan on flags (scan_id);

-- Privacy: every user sees only their own rows.
alter table scans enable row level security;
alter table records enable row level security;
alter table flags enable row level security;
alter table settings enable row level security;
create policy own_scans on scans for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_records on records for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_flags on flags for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_settings on settings for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 24-hour erase: runs every hour and permanently deletes expired records and flags.
create extension if not exists pg_cron;
select cron.schedule('dupicheck-erase', '0 * * * *',
  $$ delete from flags where expires_at < now(); delete from records where expires_at < now(); $$);

-- Let logged-in users reach these tables through the Data API (needed if "Grant API access" was left off).
grant usage on schema public to authenticated;
grant select, insert, update, delete on scans, records, flags, settings to authenticated;
grant usage, select on all sequences in schema public to authenticated;
