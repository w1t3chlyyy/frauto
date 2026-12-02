-- Выполните один раз в Supabase: SQL Editor -> New query -> Run
create table if not exists sessions (target text primary key, state jsonb not null, updated_at timestamptz default now());
create table if not exists platform_status (target text primary key, logged_in boolean, checked_at timestamptz, note text);
alter table jobs add column if not exists kind text default 'publish';
alter table jobs add column if not exists title text;
alter table jobs add column if not exists started_at timestamptz;
alter table jobs add column if not exists finished_at timestamptz;
alter table sessions enable row level security;
alter table platform_status enable row level security;
grant all on sessions to service_role;
grant all on platform_status to service_role;
