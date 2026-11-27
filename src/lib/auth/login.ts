import "server-only";
import { sql } from "@/lib/db";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/security/crypto";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { authStage } from "@/lib/auth/diagnostics";

export type LoginCheck = { ok: true; adminId: string } | { ok: false; reason: "not_configured" | "invalid" };

export function loginConfigProblem(): string | null {
  if (!env.databaseUrl()) return "DATABASE_URL (or POSTGRES_URL from the Supabase integration) is not set.";
  if (!env.adminEmail() || !env.adminPassword()) return "ADMIN_EMAIL and ADMIN_PASSWORD are not set.";
  if (env.adminPassword().length < 12) return "ADMIN_PASSWORD must be at least 12 characters.";
  if (env.authSecret().length < 32) return "AUTH_SECRET must be at least 32 characters.";
  return null;
}

/**
 * The owner account is defined by ADMIN_EMAIL / ADMIN_PASSWORD. On a successful owner login the
 * account row is created (or its stored hash refreshed after a password rotation).
 */
export async function checkCredentials(emailInput: string, password: string): Promise<LoginCheck> {
  if (loginConfigProblem()) return { ok: false, reason: "not_configured" };
  const email = emailInput.trim().toLowerCase();
  const rows = await authStage("credentials.lookup", () => sql<{ id: string; password_hash: string }[]>`select id, password_hash from admin_users where lower(email) = ${email}`);
  const existing = rows[0];

  const isOwner = safeEqual(email, env.adminEmail()) && safeEqual(password, env.adminPassword());
  if (isOwner) {
    if (!existing) {
      const created = await authStage("credentials.owner_create", async () => {
        const passwordHash = await hashPassword(password);
        return sql<{ id: string }[]>`
          insert into admin_users (email, password_hash) values (${email}, ${passwordHash})
          on conflict (lower(email)) do update set password_hash = excluded.password_hash
          returning id`;
      });
      return { ok: true, adminId: created[0].id };
    }
    if (!(await authStage("credentials.owner_password_verify", () => verifyPassword(password, existing.password_hash)))) {
      await authStage("credentials.owner_hash_refresh", async () => {
        const passwordHash = await hashPassword(password);
        return sql`update admin_users set password_hash = ${passwordHash} where id = ${existing.id}`;
      });
    }
    return { ok: true, adminId: existing.id };
  }

  if (existing && !safeEqual(email, env.adminEmail()) && (await authStage("credentials.staff_password_verify", () => verifyPassword(password, existing.password_hash)))) {
    return { ok: true, adminId: existing.id };
  }
  // Spend similar time on failures so valid emails cannot be distinguished by timing.
  if (!existing) await authStage("credentials.failure_hash_work", () => hashPassword(password));
  return { ok: false, reason: "invalid" };
}

export async function touchLogin(adminId: string) {
  await authStage("login.last_login_update", () => sql`update admin_users set last_login_at = now() where id = ${adminId}`);
}
