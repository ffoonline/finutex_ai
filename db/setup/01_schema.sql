-- FINUTEX AI Business Agent — database setup, file 1 of 3: extensions, tables and indexes
-- Run the three files in order in Supabase → SQL Editor → New query → paste → Run:
--   1) 01_schema.sql   2) 02_security.sql   3) 03_seed.sql
-- This file creates the pg_trgm extension and every table and index.
-- Safe to run again: nothing is dropped, deleted or duplicated.

begin;

create extension if not exists pg_trgm;

create table if not exists admin_users (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  password_hash text not null,
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);

create unique index if not exists admin_users_email_key on admin_users (lower(email));

create table if not exists admin_sessions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references admin_users (id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  last_seen_at timestamptz not null default now(),
  ip text,
  user_agent text,
  revoked_at timestamptz
);

create index if not exists admin_sessions_admin_idx on admin_sessions (admin_id);

create index if not exists admin_sessions_expires_idx on admin_sessions (expires_at);

create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (platform in ('telegram', 'whatsapp')),
  external_chat_id text not null,
  customer_name text,
  customer_handle text,
  language text,
  intent text,
  status text not null default 'open' check (status in ('open', 'needs_human', 'resolved')),
  ai_paused boolean not null default false,
  human_takeover boolean not null default false,
  takeover_by uuid references admin_users (id) on delete set null,
  unread_count integer not null default 0,
  last_message_at timestamptz not null default now(),
  last_inbound_at timestamptz,
  last_message_preview text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (platform, external_chat_id)
);

create index if not exists conversations_last_message_idx on conversations (last_message_at desc);

create index if not exists conversations_status_idx on conversations (status, last_message_at desc);

create index if not exists conversations_platform_idx on conversations (platform, last_message_at desc);

create index if not exists conversations_search_idx on conversations
  using gin ((coalesce(customer_name, '') || ' ' || coalesce(customer_handle, '') || ' ' || external_chat_id) gin_trgm_ops);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations (id) on delete cascade,
  direction text not null check (direction in ('inbound', 'outbound')),
  sender text not null check (sender in ('customer', 'ai', 'admin', 'system')),
  content text not null,
  content_type text not null default 'text' check (content_type in ('text', 'unsupported', 'template', 'notice')),
  external_id text,
  delivery_status text not null default 'received'
    check (delivery_status in ('received', 'pending', 'sent', 'delivered', 'read', 'failed', 'skipped')),
  error text,
  admin_id uuid references admin_users (id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists messages_conversation_idx on messages (conversation_id, created_at);

create index if not exists messages_external_idx on messages (external_id) where external_id is not null;

create index if not exists messages_created_idx on messages (created_at desc);

create index if not exists messages_content_search_idx on messages using gin (content gin_trgm_ops);

create unique index if not exists messages_inbound_external_key on messages (conversation_id, external_id)
  where direction = 'inbound' and external_id is not null;

create table if not exists knowledge_entries (
  id uuid primary key default gen_random_uuid(),
  slug text unique,
  category text not null check (category in (
    'finutex_info', 'services', 'youtube_services', 'website_services', 'software_development',
    'faq', 'pricing', 'policies', 'customer_support', 'custom'
  )),
  kind text not null default 'info' check (kind in (
    'info', 'faq', 'service', 'pricing', 'policy', 'link', 'instruction', 'guidance'
  )),
  title text not null,
  content text not null,
  keywords text[] not null default '{}',
  language text not null default 'any' check (language in ('any', 'en', 'fa', 'ps')),
  source_url text,
  is_active boolean not null default true,
  pinned boolean not null default false,
  priority integer not null default 0,
  embedding real[],
  embedding_model text,
  embedded_at timestamptz,
  search_vector tsvector,
  created_by uuid references admin_users (id) on delete set null,
  updated_by uuid references admin_users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists knowledge_search_idx on knowledge_entries using gin (search_vector);

create index if not exists knowledge_trgm_idx on knowledge_entries using gin ((title || ' ' || content) gin_trgm_ops);

create index if not exists knowledge_category_idx on knowledge_entries (category, is_active);

create table if not exists ai_config (
  id integer primary key default 1 check (id = 1),
  master_instruction text not null default '',
  personality text not null default '',
  tone text not null default '',
  languages text[] not null default array['Dari', 'Pashto', 'English'],
  response_length text not null default '',
  business_rules text not null default '',
  restricted_topics text not null default '',
  escalation_rules text not null default '',
  custom_instructions text not null default '',
  greeting_message text not null default '',
  pause_on_escalation boolean not null default true,
  max_history integer not null default 16 check (max_history between 2 and 50),
  updated_at timestamptz not null default now(),
  updated_by uuid references admin_users (id) on delete set null
);

create table if not exists integration_settings (
  integration text primary key check (integration in ('telegram', 'whatsapp', 'ai', 'database')),
  enabled boolean not null default false,
  last_ok_at timestamptz,
  last_error_at timestamptz,
  last_error text,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references admin_users (id) on delete set null
);

create table if not exists escalations (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations (id) on delete cascade,
  message_id uuid references messages (id) on delete set null,
  reason text not null,
  details text,
  status text not null default 'open' check (status in ('open', 'acknowledged', 'resolved')),
  dashboard_notified boolean not null default true,
  external_notified boolean,
  notify_error text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references admin_users (id) on delete set null
);

create index if not exists escalations_status_idx on escalations (status, created_at desc);

create index if not exists escalations_conversation_idx on escalations (conversation_id);

create table if not exists audit_logs (
  id bigint generated always as identity primary key,
  admin_id uuid references admin_users (id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  ip text,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_created_idx on audit_logs (created_at desc);

create table if not exists event_logs (
  id bigint generated always as identity primary key,
  level text not null check (level in ('info', 'warn', 'error')),
  source text not null,
  event text not null,
  message text,
  conversation_id uuid references conversations (id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists event_logs_created_idx on event_logs (created_at desc);

create index if not exists event_logs_source_idx on event_logs (source, level, created_at desc);

create table if not exists rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  count integer not null default 0
);

create table if not exists schema_migrations (version text primary key, applied_at timestamptz not null default now());

commit;
