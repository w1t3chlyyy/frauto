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
