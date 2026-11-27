import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/security/crypto";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Daily housekeeping (Vercel Cron): expired sessions, old rate-limit windows, old event logs. */
export async function GET(request: NextRequest) {
  const secret = env.cronSecret();
  const header = request.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(header, `Bearer ${secret}`)) return NextResponse.json({ ok: false }, { status: 401 });

  const sessions = await sql`delete from admin_sessions where expires_at < now() - interval '1 day' or revoked_at < now() - interval '1 day'`;
  const limits = await sql`delete from rate_limits where window_start < now() - interval '1 day'`;
  const events = await sql`delete from event_logs where created_at < now() - interval '90 days'`;
  return NextResponse.json({ ok: true, removed: { sessions: sessions.count, rateLimits: limits.count, events: events.count } });
}
