import "server-only";
import { sql } from "@/lib/db";

type Level = "info" | "warn" | "error";
export type EventSource = "telegram" | "whatsapp" | "website" | "ai" | "auth" | "system" | "knowledge";

/** Records an operational event. Never throws — logging must not break message handling. */
export async function logEvent(
  level: Level,
  source: EventSource,
  event: string,
  message?: string,
  options: { conversationId?: string | null; details?: Record<string, unknown> } = {},
) {
  try {
    await sql`
      insert into event_logs (level, source, event, message, conversation_id, details)
      values (${level}, ${source}, ${event}, ${message?.slice(0, 2000) ?? null}, ${options.conversationId ?? null},
              ${sql.json((options.details ?? {}) as never)})`;
  } catch (error) {
    console.error("[event-log] failed to record", event, error instanceof Error ? error.message : error);
  }
  if (level === "error") console.error(`[${source}] ${event}: ${message ?? ""}`);
}

export async function markIntegration(integration: "telegram" | "whatsapp" | "website" | "ai" | "database", ok: boolean, error?: string) {
  try {
    if (ok) {
      await sql`update integration_settings set last_ok_at = now() where integration = ${integration}`;
    } else {
      await sql`update integration_settings set last_error_at = now(), last_error = ${(error ?? "Unknown error").slice(0, 500)} where integration = ${integration}`;
    }
  } catch {
    // ignore — health tracking is best-effort
  }
}

export async function recentEvents(options: { limit?: number; source?: string; level?: string } = {}) {
  const limit = Math.min(options.limit ?? 50, 200);
  return sql<{ id: number; level: Level; source: string; event: string; message: string | null; conversation_id: string | null; details: Record<string, unknown>; created_at: Date }[]>`
    select id, level, source, event, message, conversation_id, details, created_at
    from event_logs
    where (${options.source ?? null}::text is null or source = ${options.source ?? null})
      and (${options.level ?? null}::text is null or level = ${options.level ?? null})
    order by created_at desc
    limit ${limit}`;
}
