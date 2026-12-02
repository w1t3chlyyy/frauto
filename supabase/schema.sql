create extension if not exists pgcrypto;
create table projects (id uuid primary key default gen_random_uuid(), name text not null, readme text not null, created_at timestamptz default now());
create table plan_items (id uuid primary key default gen_random_uuid(), project_id uuid references projects on delete cascade, day int not null, kind text check (kind in ('article','video','telegram')), title text not null, brief text, status text default 'planned');
create table articles (id uuid primary key default gen_random_uuid(), project_id uuid references projects on delete cascade, title text, body text, banner_url text, status text default 'draft');
create table videos (id uuid primary key default gen_random_uuid(), project_id uuid references projects on delete cascade, file_name text, title text, description text, hashtags text[], cover_url text, status text default 'draft');
-- очередь для локального воркера (Playwright)
create table jobs (id uuid primary key default gen_random_uuid(), target text not null, payload jsonb not null, status text default 'pending', result text, created_at timestamptz default now());
create table settings (key text primary key, value text);
alter table projects enable row level security; alter table plan_items enable row level security;
alter table articles enable row level security; alter table videos enable row level security;
alter table jobs enable row level security; alter table settings enable row level security;
-- доступ только через service key на сервере; добавьте политики при включении Supabase Auth

-- права для серверного ключа (иначе будет ошибка "permission denied")
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;

-- Статусы входа, сохранённые сеансы и статистика публикаций (то же, что migration_002.sql)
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
