import "server-only";
import { sql } from "@/lib/db";
import type { Conversation, ConversationStatus, DeliveryStatus, Message, MessageSender, Platform } from "@/lib/types";

const convColumns = () => sql`id, platform, external_chat_id, customer_name, customer_handle, language, intent, status, ai_paused,
  human_takeover, takeover_by, unread_count, last_message_at, last_inbound_at, last_message_preview, created_at,
  customer_email, tags, summary, summary_at, rating, rating_comment, rated_at`;
const msgColumns = () => sql`id, conversation_id, direction, sender, content, content_type, external_id, delivery_status, error, admin_id, metadata, created_at`;

function preview(text: string) {
  return text.replace(/\s+/g, " ").trim().slice(0, 140);
}

export async function upsertConversation(platform: Platform, externalChatId: string, customer: { name?: string | null; handle?: string | null }) {
  const rows = await sql<Conversation[]>`
    insert into conversations (platform, external_chat_id, customer_name, customer_handle)
    values (${platform}, ${externalChatId}, ${customer.name ?? null}, ${customer.handle ?? null})
    on conflict (platform, external_chat_id) do update set
      customer_name = coalesce(excluded.customer_name, conversations.customer_name),
      customer_handle = coalesce(excluded.customer_handle, conversations.customer_handle),
      updated_at = now()
    returning ${convColumns()}`;
  return rows[0];
}

export async function recordInbound(conversationId: string, input: { content: string; contentType: Message["content_type"]; externalId: string | null; metadata?: Record<string, unknown> }) {
  const rows = await sql<Message[]>`
    with inserted as (
      insert into messages (conversation_id, direction, sender, content, content_type, external_id, delivery_status, metadata)
      values (${conversationId}, 'inbound', 'customer', ${input.content}, ${input.contentType}, ${input.externalId}, 'received',
              ${sql.json((input.metadata ?? {}) as never)})
      on conflict (conversation_id, external_id) where direction = 'inbound' and external_id is not null do nothing
      returning ${msgColumns()}
    ), touched as (
      update conversations set
        last_message_at = now(), last_inbound_at = now(), last_message_preview = ${preview(input.content)},
        unread_count = unread_count + 1,
        status = case when status = 'resolved' then 'open' else status end,
        updated_at = now()
      where id = ${conversationId} and exists (select 1 from inserted)
    )
    select * from inserted`;
  // No row means this platform message was already stored: a duplicate webhook delivery.
  return rows[0] ?? null;
}

export async function recordOutbound(
  conversationId: string,
  input: {
    sender: Exclude<MessageSender, "customer">;
    content: string;
    contentType?: Message["content_type"];
    status: DeliveryStatus;
    externalId?: string | null;
    error?: string | null;
    adminId?: string | null;
    metadata?: Record<string, unknown>;
  },
) {
  const rows = await sql<Message[]>`
    with inserted as (
      insert into messages (conversation_id, direction, sender, content, content_type, external_id, delivery_status, error, admin_id, metadata)
      values (${conversationId}, 'outbound', ${input.sender}, ${input.content}, ${input.contentType ?? "text"}, ${input.externalId ?? null},
              ${input.status}, ${input.error ?? null}, ${input.adminId ?? null}, ${sql.json((input.metadata ?? {}) as never)})
      returning ${msgColumns()}
    ), touched as (
      update conversations set last_message_at = now(), last_message_preview = ${preview(input.content)}, updated_at = now()
      where id = ${conversationId}
    )
    select * from inserted`;
  return rows[0];
}

export async function updateMessageDelivery(id: string, status: DeliveryStatus, options: { externalId?: string | null; error?: string | null } = {}) {
  await sql`
    update messages set delivery_status = ${status},
      external_id = coalesce(${options.externalId ?? null}, external_id),
      error = ${options.error ?? null}
    where id = ${id}`;
}

const STATUS_RANK: Record<string, number> = { pending: 1, sent: 2, delivered: 3, read: 4, failed: 5 };

/** Applies a WhatsApp status callback without ever downgrading (e.g. read → delivered). */
export async function updateDeliveryByExternalId(externalId: string, status: DeliveryStatus, error?: string | null) {
  const rank = STATUS_RANK[status] ?? 0;
  await sql`
    update messages set delivery_status = ${status}, error = coalesce(${error ?? null}, error)
    where external_id = ${externalId} and direction = 'outbound'
      and (case delivery_status when 'pending' then 1 when 'sent' then 2 when 'delivered' then 3 when 'read' then 4 when 'failed' then 5 else 0 end) < ${rank}`;
}

export async function getConversation(id: string) {
  const rows = await sql<Conversation[]>`select ${convColumns()} from conversations where id = ${id}`;
  return rows[0] ?? null;
}

export async function getMessages(conversationId: string, limit = 200) {
  const rows = await sql<Message[]>`
    select * from (
      select ${msgColumns()} from messages where conversation_id = ${conversationId} order by created_at desc limit ${limit}
    ) m order by created_at asc`;
  return rows;
}

/** The most recent text messages, oldest first, for the AI prompt. */
export async function historyForAi(conversationId: string, limit: number) {
  return sql<Pick<Message, "id" | "sender" | "content" | "content_type" | "created_at">[]>`
    select * from (
      select id, sender, content, content_type, created_at from messages
      where conversation_id = ${conversationId} and content_type in ('text', 'template')
        and (direction = 'inbound' or delivery_status in ('sent', 'delivered', 'read', 'pending'))
      order by created_at desc limit ${limit}
    ) m order by created_at asc`;
}

export async function latestInboundId(conversationId: string) {
  const rows = await sql<{ id: string }[]>`
    select id from messages where conversation_id = ${conversationId} and direction = 'inbound' order by created_at desc limit 1`;
  return rows[0]?.id ?? null;
}

export async function setConversationState(
  id: string,
  patch: Partial<Pick<Conversation, "status" | "ai_paused" | "human_takeover" | "language" | "intent">> & { takeover_by?: string | null },
) {
  await sql`
    update conversations set
      status = coalesce(${patch.status ?? null}, status),
      ai_paused = coalesce(${patch.ai_paused ?? null}::boolean, ai_paused),
      human_takeover = coalesce(${patch.human_takeover ?? null}::boolean, human_takeover),
      takeover_by = case when ${patch.takeover_by === undefined} then takeover_by else ${patch.takeover_by ?? null}::uuid end,
      language = coalesce(${patch.language ?? null}, language),
      intent = coalesce(${patch.intent ?? null}, intent),
      updated_at = now()
    where id = ${id}`;
}

export async function markConversationRead(id: string) {
  await sql`update conversations set unread_count = 0 where id = ${id} and unread_count <> 0`;
}

export type ConversationListItem = Conversation & { open_escalations: number };

export async function listConversations(filters: { q?: string; platform?: string; status?: string; tag?: string; page?: number; pageSize?: number }) {
  const q = filters.q?.trim() || null;
  const like = `%${(q ?? "").replace(/[\\%_]/g, "\\$&")}%`;
  const platform = (["telegram", "whatsapp", "website"] as Platform[]).includes(filters.platform as Platform) ? filters.platform! : null;
  const tag = filters.tag?.trim().toLowerCase() || null;
  const status = (["open", "needs_human", "resolved"] as ConversationStatus[]).includes(filters.status as ConversationStatus) ? filters.status! : null;
  const paused = filters.status === "paused";
  const pageSize = Math.min(filters.pageSize ?? 30, 100);
  const page = Math.max(1, filters.page ?? 1);
  const rows = await sql<(ConversationListItem & { total: number })[]>`
    select ${sql`c.id, c.platform, c.external_chat_id, c.customer_name, c.customer_handle, c.language, c.intent, c.status, c.ai_paused,
      c.human_takeover, c.takeover_by, c.unread_count, c.last_message_at, c.last_inbound_at, c.last_message_preview, c.created_at,
      c.customer_email, c.tags, c.summary, c.summary_at, c.rating, c.rating_comment, c.rated_at`},
      (select count(*)::int from escalations e where e.conversation_id = c.id and e.status <> 'resolved') as open_escalations,
      count(*) over()::int as total
    from conversations c
    where (${platform}::text is null or c.platform = ${platform})
      and (${status}::text is null or c.status = ${status})
      and (${paused} = false or c.ai_paused or c.human_takeover)
      and (${tag}::text is null or ${tag} = any(c.tags))
      and (${q}::text is null
           or coalesce(c.customer_name, '') ilike ${like}
           or coalesce(c.customer_handle, '') ilike ${like}
           or c.external_chat_id ilike ${like}
           or exists (select 1 from messages m where m.conversation_id = c.id and m.content ilike ${like}))
    order by c.last_message_at desc
    limit ${pageSize} offset ${(page - 1) * pageSize}`;
  return { items: rows as ConversationListItem[], total: rows[0]?.total ?? 0, page, pageSize };
}

/** Customer-supplied contact details (website chat "talk to a person" form). */
export async function setCustomerContact(id: string, contact: { name?: string | null; email?: string | null }) {
  await sql`
    update conversations set
      customer_name = coalesce(${contact.name ?? null}, customer_name),
      customer_email = coalesce(${contact.email ?? null}, customer_email),
      updated_at = now()
    where id = ${id}`;
}

export async function setConversationTags(id: string, tags: string[]) {
  await sql`update conversations set tags = ${tags}, updated_at = now() where id = ${id}`;
}

export async function addConversationTags(id: string, tags: string[]) {
  if (!tags.length) return;
  await sql`
    update conversations set tags = (select array(select distinct unnest(tags || ${tags}::text[]) order by 1)), updated_at = now()
    where id = ${id}`;
}

export async function setConversationSummary(id: string, summary: string) {
  await sql`update conversations set summary = ${summary}, summary_at = now(), updated_at = now() where id = ${id}`;
}

export async function setConversationRating(id: string, rating: number, comment: string | null) {
  await sql`update conversations set rating = ${rating}, rating_comment = ${comment}, rated_at = now(), updated_at = now() where id = ${id}`;
}

export async function findConversation(platform: Platform, externalChatId: string) {
  const rows = await sql<Conversation[]>`select ${convColumns()} from conversations where platform = ${platform} and external_chat_id = ${externalChatId}`;
  return rows[0] ?? null;
}

export type PublicMessage = { id: string; from: "you" | "assistant" | "team" | "system"; text: string; at: string };

/**
 * Messages a website visitor may see in their own chat: their messages and replies that were
 * delivered. No metadata, no internal notes, never another conversation.
 */
export async function publicMessages(conversationId: string, after?: Date | null, limit = 100): Promise<PublicMessage[]> {
  const rows = await sql<{ id: string; sender: string; content: string; created_at: Date }[]>`
    select * from (
      select id, sender, content, created_at from messages
      where conversation_id = ${conversationId}
        and (direction = 'inbound' or delivery_status in ('sent', 'delivered', 'read'))
        and (${after ?? null}::timestamptz is null or created_at > ${after ?? null})
      order by created_at desc limit ${limit}
    ) m order by created_at asc`;
  const from = (sender: string): PublicMessage["from"] =>
    sender === "customer" ? "you" : sender === "admin" ? "team" : sender === "system" ? "system" : "assistant";
  return rows.map((row) => ({ id: row.id, from: from(row.sender), text: row.content, at: new Date(row.created_at).toISOString() }));
}
