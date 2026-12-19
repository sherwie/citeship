-- ============================================================================
-- CiteMerge Supabase Postgres Schema
-- Tables: profiles, scans, pr_runs, crawler_hits, benchmark_insights (with RLS)
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. profiles (linked to auth.users, tracks Stripe plan & billing metadata)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  full_name text,
  plan text not null default 'free' check (plan in ('free', 'sprint_a', 'sprint_b', 'starter', 'pro')),
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  subscription_status text not null default 'inactive',
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. scans (stores AI visibility audits; user_id is nullable for zero-signup)
-- ----------------------------------------------------------------------------
create table if not exists public.scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  domain text not null,
  url text not null,
  brand_name text not null,
  niche text not null,
  visibility_score integer not null check (visibility_score >= 0 and visibility_score <= 100),
  status_label text not null,
  competitors jsonb not null default '[]'::jsonb,
  technical_readiness jsonb not null default '{}'::jsonb,
  social_footprint jsonb not null default '{}'::jsonb,
  prompt_results jsonb not null default '[]'::jsonb,
  data_sources jsonb not null default '{}'::jsonb,
  scan_payload jsonb,
  created_at timestamptz not null default now()
);

alter table public.scans add column if not exists scan_payload jsonb;

create index if not exists idx_scans_domain on public.scans (domain);
create index if not exists idx_scans_user_id on public.scans (user_id);
create index if not exists idx_scans_created_at on public.scans (created_at desc);

-- ----------------------------------------------------------------------------
-- 3. pr_runs (logs 1-Click GitHub PRs opened by CiteMerge)
-- ----------------------------------------------------------------------------
create table if not exists public.pr_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  scan_id uuid references public.scans(id) on delete set null,
  repo_owner text not null,
  repo_name text not null,
  framework text not null check (framework in ('nextjs', 'vite')),
  branch_name text not null,
  pr_number integer,
  pr_url text,
  files_committed jsonb not null default '[]'::jsonb,
  status text not null default 'opened' check (status in ('opened', 'merged', 'closed', 'failed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_pr_runs_user_id on public.pr_runs (user_id);
create index if not exists idx_pr_runs_repo on public.pr_runs (repo_owner, repo_name);

-- ----------------------------------------------------------------------------
-- 4. crawler_hits (tracks AI bot hits: GPTBot, PerplexityBot, ClaudeBot, etc.)
-- ----------------------------------------------------------------------------
create table if not exists public.crawler_hits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  domain text not null,
  bot_name text not null,
  user_agent text,
  path text not null,
  status_code integer not null default 200,
  hit_at timestamptz not null default now()
);

create index if not exists idx_crawler_hits_domain on public.crawler_hits (domain);
create index if not exists idx_crawler_hits_bot_name on public.crawler_hits (bot_name);
create index if not exists idx_crawler_hits_hit_at on public.crawler_hits (hit_at desc);

-- ----------------------------------------------------------------------------
-- Updated-at trigger helper
-- ----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- Row Level Security (RLS)
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.scans enable row level security;
alter table public.pr_runs enable row level security;
alter table public.crawler_hits enable row level security;

-- profiles policies
create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- scans policies (users can view own scans; service role handles anonymous writes)
create policy "Users can view their own scans"
  on public.scans for select
  using (auth.uid() = user_id);

create policy "Users can insert their own scans"
  on public.scans for insert
  with check (auth.uid() = user_id);

-- pr_runs policies
create policy "Users can view their own PR runs"
  on public.pr_runs for select
  using (auth.uid() = user_id);

create policy "Users can insert their own PR runs"
  on public.pr_runs for insert
  with check (auth.uid() = user_id);

-- crawler_hits policies
create policy "Users can view their own crawler hits"
  on public.crawler_hits for select
  using (auth.uid() = user_id);

create policy "Users can insert their own crawler hits"
  on public.crawler_hits for insert
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 5. benchmark_insights (daily self-learning GEO signal lift snapshots)
-- ----------------------------------------------------------------------------
create table if not exists public.benchmark_insights (
  id uuid primary key default gen_random_uuid(),
  snapshot_date date not null unique default current_date,
  sample_scans integer not null default 0,
  sample_pr_runs integer not null default 0,
  avg_visibility_score numeric(5,2) not null default 0,
  signal_deltas jsonb not null default '{}'::jsonb,
  top_cited_domains jsonb not null default '[]'::jsonb,
  insights jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_benchmark_insights_snapshot_date
  on public.benchmark_insights (snapshot_date desc);

drop trigger if exists set_benchmark_insights_updated_at on public.benchmark_insights;
create trigger set_benchmark_insights_updated_at
  before update on public.benchmark_insights
  for each row execute function public.handle_updated_at();

alter table public.benchmark_insights enable row level security;

create policy "Benchmark insights are readable by everyone"
  on public.benchmark_insights for select
  using (true);
