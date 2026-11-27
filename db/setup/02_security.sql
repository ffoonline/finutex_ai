-- FINUTEX AI Business Agent — database setup, file 2 of 3: triggers and Row Level Security
-- Run the three files in order in Supabase → SQL Editor → New query → paste → Run:
--   1) 01_schema.sql   2) 02_security.sql   3) 03_seed.sql
-- Run after 01_schema.sql. Adds the knowledge search trigger and turns on Row Level Security for every table.
-- Safe to run again: nothing is dropped, deleted or duplicated.

begin;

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

create or replace trigger knowledge_entries_search_vector_trg
  before insert or update of title, content, keywords on knowledge_entries
  for each row execute function knowledge_entries_search_vector();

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

alter table schema_migrations enable row level security;

commit;
