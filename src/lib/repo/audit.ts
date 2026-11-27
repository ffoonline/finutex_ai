import "server-only";
import { sql } from "@/lib/db";

export async function audit(
  adminId: string | null,
  action: string,
  target: { type?: string; id?: string | null } = {},
  details: Record<string, unknown> = {},
  ip?: string | null,
) {
  try {
    await sql`
      insert into audit_logs (admin_id, action, target_type, target_id, details, ip)
      values (${adminId}, ${action}, ${target.type ?? null}, ${target.id ?? null}, ${sql.json(details as never)}, ${ip ?? null})`;
  } catch (error) {
    console.error("[audit] failed", action, error instanceof Error ? error.message : error);
  }
}

export async function recentAudit(limit = 100) {
  return sql<{ id: number; action: string; target_type: string | null; target_id: string | null; details: Record<string, unknown>; ip: string | null; created_at: Date; email: string | null }[]>`
    select a.id, a.action, a.target_type, a.target_id, a.details, a.ip, a.created_at, u.email
    from audit_logs a left join admin_users u on u.id = a.admin_id
    order by a.created_at desc
    limit ${Math.min(limit, 300)}`;
}
