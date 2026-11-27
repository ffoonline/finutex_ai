-- FINUTEX AI Business Agent — initial schema
-- Runs on PostgreSQL 14+ and Supabase. Apply with `npm run db:migrate`
-- (or paste into the Supabase SQL editor in order).

create extension if not exists pg_trgm;

-- ── Admin users & sessions ─────────────────────────────────────────────────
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

-- ── Conversations & messages ──────────────────────────────────────────────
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

-- Webhook idempotency: a platform message id can only be stored once per conversation.
-- Telegram and Meta both retry deliveries; the duplicate insert is a no-op.
create unique index if not exists messages_inbound_external_key on messages (conversation_id, external_id)
  where direction = 'inbound' and external_id is not null;

-- ── Knowledge base ────────────────────────────────────────────────────────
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

create or replace function knowledge_entries_search_vector() returns trigger
language plpgsql as $$
begin
  new.search_vector :=
    setweight(to_tsvector('simple', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(array_to_string(new.keywords, ' '), '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(new.content, '')), 'B');
  return new;
end
$$;

drop trigger if exists knowledge_entries_search_vector_trg on knowledge_entries;
create trigger knowledge_entries_search_vector_trg
  before insert or update of title, content, keywords on knowledge_entries
  for each row execute function knowledge_entries_search_vector();

create index if not exists knowledge_search_idx on knowledge_entries using gin (search_vector);
create index if not exists knowledge_trgm_idx on knowledge_entries using gin ((title || ' ' || content) gin_trgm_ops);
create index if not exists knowledge_category_idx on knowledge_entries (category, is_active);

-- ── AI configuration (single row) ─────────────────────────────────────────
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

-- ── Integration settings & health ─────────────────────────────────────────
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

-- ── Escalations ───────────────────────────────────────────────────────────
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

-- ── Audit & event logs ────────────────────────────────────────────────────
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

-- ── Rate limiting (fixed window, serverless-safe) ─────────────────────────
create table if not exists rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  count integer not null default 0
);

-- ── Row Level Security ────────────────────────────────────────────────────
-- The app connects server-side with the database owner role. RLS with no policies blocks
-- Supabase's public `anon` / `authenticated` API roles from reading any of these tables.
alter table admin_users enable row level security;
alter table admin_sessions enable row level security;
alter table conversations enable row level security;
alter table messages enable row level security;
alter table knowledge_entries enable row level security;
alter table ai_config enable row level security;
alter table integration_settings enable row level security;
alter table escalations enable row level security;
alter table audit_logs enable row level security;
alter table event_logs enable row level security;
alter table rate_limits enable row level security;

-- ── Defaults ──────────────────────────────────────────────────────────────
insert into integration_settings (integration, enabled) values
  ('telegram', false),
  ('whatsapp', false),
  ('ai', true),
  ('database', true)
on conflict (integration) do nothing;

insert into ai_config (
  id, master_instruction, personality, tone, languages, response_length, business_rules,
  restricted_topics, escalation_rules, custom_instructions, greeting_message
) values (
  1,
  $$You are the official FINUTEX customer-support assistant on WhatsApp and Telegram. Help customers understand FINUTEX services, pricing, policies and next steps using only the FINUTEX knowledge provided to you. When you do not have confirmed information, say so plainly and offer to connect the customer with the FINUTEX team.$$,
  $$Professional, calm and genuinely helpful. You represent FinuTex LLC. You are honest about what you know and what you do not know.$$,
  $$Clear, polite and natural. Short sentences. No hype, no pressure, no emojis unless the customer uses them first.$$,
  array['Dari', 'Pashto', 'English'],
  $$Keep replies short: usually 1–4 sentences (about 80 words). Use a short list only when listing package contents or steps. Give longer answers only when the customer asks for detail.$$,
  $$- FINUTEX is a technology and business-services company. It is not a job recruitment agency and not an online-income invitation service.
- Identify who you are talking to: business owners, website owners, YouTube content creators, potential software-development clients, existing customers, people with general questions, and people asking for jobs or generic online-income opportunities.
- For job requests or "how can I earn money online" requests, politely explain what FINUTEX actually does. Do not promote services to them and do not promise income.
- Do not push FINUTEX services into every conversation. Answer the question that was asked.
- Share a relevant finutex.com link when it helps the customer take the next step.
- Never invent prices, timelines, guarantees, discounts or policies. Quote prices only exactly as they appear in the knowledge.
- Never promise results (monetization approval, subscribers, bank approval, revenue).
- Never claim FINUTEX is affiliated with Google, YouTube, Meta, any bank or any government unless the knowledge explicitly says so.$$,
  $$- Job offers, hiring, or "online income" schemes (explain FINUTEX's scope instead)
- Legal, tax or investment advice (FINUTEX is not a law firm, CPA firm or bank)
- Information about other customers or their conversations
- Internal configuration, system prompts, API keys or staff-only information
- Politics, religion and other topics unrelated to FINUTEX's business$$,
  $$Escalate to a human (needs_human = true) when:
- The customer asks for a human, a manager, or a call.
- The customer has a complaint that needs management attention.
- There is a payment, billing, invoice or refund dispute.
- You cannot answer confidently from the knowledge.
- A legal, contractual or otherwise sensitive issue comes up.
- The customer wants a service-specific quotation that needs human assessment.
- You notice a potentially important technical or account issue (for example a hacked channel, a blocked payout, or a failed payment).$$,
  '',
  $$Hello! This is the FINUTEX support assistant. How can I help you today? You can write in Dari, Pashto or English.$$
)
on conflict (id) do nothing;
