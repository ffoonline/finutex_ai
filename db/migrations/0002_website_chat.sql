-- FINUTEX AI Business Agent — 0002: website live chat channel, customer tags,
-- conversation summaries and ratings.
-- Additive and idempotent: no table is dropped and no row is deleted or changed.
-- The two CHECK constraints are replaced with wider versions of themselves (every
-- existing value stays valid) so 'website' can be stored.

-- ── Website as a third channel ─────────────────────────────────────────────
alter table conversations drop constraint if exists conversations_platform_check;
alter table conversations add constraint conversations_platform_check
  check (platform in ('telegram', 'whatsapp', 'website'));

alter table integration_settings drop constraint if exists integration_settings_integration_check;
alter table integration_settings add constraint integration_settings_integration_check
  check (integration in ('telegram', 'whatsapp', 'website', 'ai', 'database'));

insert into integration_settings (integration, enabled) values ('website', false)
on conflict (integration) do nothing;

-- ── Customer profile, categorisation, summary and rating ──────────────────
alter table conversations add column if not exists customer_email text;
alter table conversations add column if not exists tags text[] not null default '{}';
alter table conversations add column if not exists summary text;
alter table conversations add column if not exists summary_at timestamptz;
alter table conversations add column if not exists rating smallint;
alter table conversations add column if not exists rating_comment text;
alter table conversations add column if not exists rated_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'conversations_rating_check') then
    alter table conversations add constraint conversations_rating_check check (rating between 1 and 5);
  end if;
end
$$;

create index if not exists conversations_tags_idx on conversations using gin (tags);

-- ── Hardening flagged by the Supabase security advisor ────────────────────
alter function knowledge_entries_search_vector() set search_path = public, pg_temp;
