import type { NextRequest } from "next/server";
import { chatJson, chatOrigin, chatPreflight } from "@/lib/chat/http";
import { env } from "@/lib/env";
import { isEnabled } from "@/lib/repo/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public: tells the widget whether to show itself. Reveals no configuration details. */
export async function GET(request: NextRequest) {
  if (!chatOrigin(request).allowed) return chatJson(request, { enabled: false }, 403);
  const enabled = env.authSecret().length >= 32 && (await isEnabled("website").catch(() => false));
  return chatJson(request, { enabled });
}

export function OPTIONS(request: NextRequest) {
  return chatPreflight(request);
}
