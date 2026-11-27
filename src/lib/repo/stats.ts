import "server-only";
import { sql } from "@/lib/db";

export async function overviewStats() {
  const [conversations] = await sql<{ total: number; telegram: number; whatsapp: number; website: number; needs_human: number; open: number; resolved: number; paused: number; active_24h: number; rated: number; avg_rating: number | null }[]>`
    select count(*)::int as total,
           count(*) filter (where platform = 'telegram')::int as telegram,
           count(*) filter (where platform = 'whatsapp')::int as whatsapp,
           count(*) filter (where platform = 'website')::int as website,
           count(rating)::int as rated,
           round(avg(rating)::numeric, 1)::float as avg_rating,
           count(*) filter (where status = 'needs_human')::int as needs_human,
           count(*) filter (where status = 'open')::int as open,
           count(*) filter (where status = 'resolved')::int as resolved,
           count(*) filter (where ai_paused or human_takeover)::int as paused,
           count(*) filter (where last_message_at > now() - interval '24 hours')::int as active_24h
    from conversations`;
  const [messages] = await sql<{ received: number; answered_ai: number; answered_admin: number; failed: number; received_24h: number; ai_24h: number; tokens_24h: number }[]>`
    select count(*) filter (where direction = 'inbound')::int as received,
           count(*) filter (where sender = 'ai' and delivery_status in ('sent', 'delivered', 'read'))::int as answered_ai,
           count(*) filter (where sender = 'admin' and delivery_status in ('sent', 'delivered', 'read'))::int as answered_admin,
           count(*) filter (where direction = 'outbound' and delivery_status = 'failed')::int as failed,
           count(*) filter (where direction = 'inbound' and created_at > now() - interval '24 hours')::int as received_24h,
           count(*) filter (where sender = 'ai' and created_at > now() - interval '24 hours')::int as ai_24h,
           coalesce(sum((metadata->'usage'->>'total')::int) filter (where sender = 'ai' and created_at > now() - interval '24 hours'), 0)::int as tokens_24h
    from messages`;
  const [escalations] = await sql<{ open: number }[]>`select count(*) filter (where status <> 'resolved')::int as open from escalations`;
  const [lastAi] = await sql<{ at: Date | null }[]>`select max(created_at) as at from messages where sender = 'ai'`;
  const [errors] = await sql<{ errors_24h: number }[]>`
    select count(*)::int as errors_24h from event_logs where level = 'error' and created_at > now() - interval '24 hours'`;
  const daily = await sql<{ day: string; inbound: number; outbound: number }[]>`
    select to_char(d.day, 'YYYY-MM-DD') as day,
           count(m.*) filter (where m.direction = 'inbound')::int as inbound,
           count(m.*) filter (where m.direction = 'outbound' and m.delivery_status in ('sent','delivered','read'))::int as outbound
    from generate_series((now() at time zone 'utc')::date - 13, (now() at time zone 'utc')::date, interval '1 day') as d(day)
    left join messages m on (m.created_at at time zone 'utc')::date = d.day
    group by d.day order by d.day`;
  return { conversations, messages, escalations, lastAiAt: lastAi?.at ?? null, errors24h: errors?.errors_24h ?? 0, daily };
}
