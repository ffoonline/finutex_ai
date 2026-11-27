import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { env } from "@/lib/env";
import { hmacSha256Hex, randomToken } from "@/lib/security/crypto";
import { LOGIN_PATH, SESSION_COOKIE, SESSION_TTL_SECONDS } from "@/lib/auth/constants";
import { authStage } from "@/lib/auth/diagnostics";

export type AdminSession = { sessionId: string; adminId: string; email: string };

function tokenHash(token: string) {
  const secret = env.authSecret();
  if (secret.length < 32) throw new Error("AUTH_SECRET must be at least 32 characters");
  return hmacSha256Hex(secret, token);
}

export async function requestMeta() {
  const h = await headers();
  return {
    ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null,
    userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
  };
}

export async function createSession(adminId: string) {
  const token = randomToken(32);
  const meta = await requestMeta();
  await authStage("session.create_insert", () => sql`
    insert into admin_sessions (admin_id, token_hash, expires_at, ip, user_agent)
    values (${adminId}, ${tokenHash(token)}, now() + make_interval(secs => ${SESSION_TTL_SECONDS}), ${meta.ip}, ${meta.userAgent})`);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

/** Validates the session cookie against the database. Cached for the duration of a request. */
export const getSession = cache(async (): Promise<AdminSession | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 200) return null;
  let hash: string;
  try {
    hash = tokenHash(token);
  } catch {
    return null;
  }
  const rows = await authStage("session.lookup", () => sql<{ session_id: string; admin_id: string; email: string; last_seen_at: Date }[]>`
    select s.id as session_id, s.admin_id, u.email, s.last_seen_at
    from admin_sessions s join admin_users u on u.id = s.admin_id
    where s.token_hash = ${hash} and s.revoked_at is null and s.expires_at > now()`);
  const row = rows[0];
  if (!row) return null;
  if (Date.now() - new Date(row.last_seen_at).getTime() > 5 * 60_000) {
    await authStage("session.activity_update", () => sql`update admin_sessions set last_seen_at = now() where id = ${row.session_id}`);
  }
  return { sessionId: row.session_id, adminId: row.admin_id, email: row.email };
});

/** Use at the top of every admin page and every server action. */
export async function requireAdmin(): Promise<AdminSession> {
  const session = await getSession();
  if (!session) redirect(LOGIN_PATH);
  return session;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    try {
      await authStage("session.revoke", () => sql`update admin_sessions set revoked_at = now() where token_hash = ${tokenHash(token)}`);
    } catch {
      // ignore
    }
  }
  jar.delete(SESSION_COOKIE);
}
