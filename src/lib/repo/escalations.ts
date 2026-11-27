import "server-only";
import { sql } from "@/lib/db";

export type EscalationRow = {
  id: string;
  conversation_id: string;
  message_id: string | null;
  reason: string;
  details: string | null;
  status: "open" | "acknowledged" | "resolved";
  dashboard_notified: boolean;
  external_notified: boolean | null;
  notify_error: string | null;
  created_at: Date;
  resolved_at: Date | null;
  platform: "telegram" | "whatsapp" | "website";
  customer_name: string | null;
  customer_handle: string | null;
  external_chat_id: string;
  summary: string | null;
};

/** Creates the dashboard notification. Returns the id only if it was actually stored. */
export async function createEscalation(input: { conversationId: string; messageId?: string | null; reason: string; details?: string | null }) {
  const rows = await sql<{ id: string }[]>`
    insert into escalations (conversation_id, message_id, reason, details)
    values (${input.conversationId}, ${input.messageId ?? null}, ${input.reason}, ${input.details?.slice(0, 1000) ?? null})
    returning id`;
  return rows[0]?.id ?? null;
}

export async function openEscalationFor(conversationId: string) {
  const rows = await sql<{ id: string }[]>`
    select id from escalations where conversation_id = ${conversationId} and status <> 'resolved' order by created_at desc limit 1`;
  return rows[0]?.id ?? null;
}

export async function setExternalNotified(id: string, ok: boolean, error?: string) {
  await sql`update escalations set external_notified = ${ok}, notify_error = ${error ?? null} where id = ${id}`;
}

export async function listEscalations(status: "open" | "resolved" | "all" = "open", conversationId?: string) {
  return sql<EscalationRow[]>`
    select e.id, e.conversation_id, e.message_id, e.reason, e.details, e.status, e.dashboard_notified, e.external_notified,
           e.notify_error, e.created_at, e.resolved_at, c.platform, c.customer_name, c.customer_handle, c.external_chat_id, c.summary
    from escalations e join conversations c on c.id = e.conversation_id
    where (${status} = 'all' or (${status} = 'open' and e.status <> 'resolved') or (${status} = 'resolved' and e.status = 'resolved'))
      and (${conversationId ?? null}::uuid is null or e.conversation_id = ${conversationId ?? null})
    order by e.created_at desc
    limit 200`;
}

export async function setEscalationStatus(id: string, status: "acknowledged" | "resolved", adminId: string) {
  await sql`
    update escalations set status = ${status},
      resolved_at = case when ${status} = 'resolved' then now() else resolved_at end,
      resolved_by = case when ${status} = 'resolved' then ${adminId}::uuid else resolved_by end
    where id = ${id}`;
}

export async function resolveEscalationsForConversation(conversationId: string, adminId: string) {
  await sql`
    update escalations set status = 'resolved', resolved_at = now(), resolved_by = ${adminId}
    where conversation_id = ${conversationId} and status <> 'resolved'`;
}
