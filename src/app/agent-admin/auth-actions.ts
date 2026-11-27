"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { checkCredentials, touchLogin } from "@/lib/auth/login";
import { createSession, destroySession, getSession, requestMeta } from "@/lib/auth/session";
import { authStage, safeAuthErrorCode } from "@/lib/auth/diagnostics";
import { rateLimit, resetRateLimit } from "@/lib/security/rate-limit";
import { audit } from "@/lib/repo/audit";
import { logEvent } from "@/lib/repo/events";

export type LoginState = { error: string | null };

const schema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(1).max(200),
  next: z.string().max(500).optional(),
});

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = schema.safeParse({ email: formData.get("email"), password: formData.get("password"), next: formData.get("next") ?? undefined });
  if (!parsed.success) return { error: "Enter a valid email and password." };

  const { ip } = await requestMeta();
  const email = parsed.data.email.toLowerCase();
  try {
    const byIp = await authStage("login.rate_limit_ip", () => rateLimit(`login-ip:${ip ?? "unknown"}`, 10, 900));
    const byEmail = await authStage("login.rate_limit_email", () => rateLimit(`login-email:${email}`, 5, 900));
    if (!byIp.allowed || !byEmail.allowed) {
      await authStage("login.rate_limited_event", () => logEvent("warn", "auth", "login_rate_limited", "Too many login attempts", { details: {} }));
      return { error: "Too many sign-in attempts. Wait 15 minutes and try again." };
    }

    const result = await checkCredentials(email, parsed.data.password);
    if (!result.ok) {
      await authStage("login.failed_audit", () => audit(null, "login_failed", { type: "admin", id: email }, {}, ip));
      return { error: result.reason === "not_configured" ? "Admin login is not configured on the server." : "Invalid email or password." };
    }

    await createSession(result.adminId);
    await touchLogin(result.adminId);
    await authStage("login.rate_limit_reset", () => resetRateLimit(`login-email:${email}`));
    await authStage("login.success_audit", () => audit(result.adminId, "login", { type: "admin", id: result.adminId }, {}, ip));
  } catch (error) {
    console.error("[auth] login request failed", { errorCode: safeAuthErrorCode(error) });
    return { error: "Sign-in is unavailable right now. Check the database connection." };
  }

  const next = parsed.data.next;
  redirect(next && next.startsWith("/agent-admin") && !next.startsWith("//") ? next : "/agent-admin");
}

export async function logoutAction() {
  const session = await getSession().catch(() => null);
  await destroySession();
  if (session) await audit(session.adminId, "logout", { type: "admin", id: session.adminId });
  redirect("/agent-admin/login");
}
