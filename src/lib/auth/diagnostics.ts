import "server-only";

/** Keep database/auth diagnostics useful without logging credentials or request data. */
export function safeAuthErrorCode(error: unknown): string {
  if (!error || typeof error !== "object" || !("code" in error)) return "UNKNOWN";
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" && /^[A-Z0-9_]{1,48}$/.test(code) ? code : "UNKNOWN";
}

export async function authStage<T>(stage: string, operation: () => Promise<T>): Promise<T> {
  const startedAt = Date.now();
  try {
    return await operation();
  } catch (error) {
    console.error("[auth] operation failed", {
      stage,
      durationMs: Date.now() - startedAt,
      errorCode: safeAuthErrorCode(error),
    });
    throw error;
  }
}
