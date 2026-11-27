/** CORS rules for the public chat API (pure, unit-tested). */

export function originOf(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.origin : null;
  } catch {
    return null;
  }
}

/**
 * A browser request is allowed when its Origin is on the allow-list (www.finutex.com by
 * default), is this deployment's own APP_BASE_URL, or is the same host serving the API
 * (the hosted /chat page). Requests without an Origin header are not browser cross-origin
 * calls; they still need a valid visitor token for anything that touches a conversation.
 */
export function isAllowedOrigin(origin: string | null, allowed: string[], selfOrigins: string[]): boolean {
  if (!origin) return true;
  const normalized = originOf(origin);
  if (!normalized) return false;
  return allowed.some((a) => originOf(a) === normalized) || selfOrigins.some((s) => originOf(s) === normalized);
}

export function corsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = { Vary: "Origin" };
  if (origin) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization";
    headers["Access-Control-Max-Age"] = "600";
  }
  return headers;
}
