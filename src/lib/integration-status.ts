import "server-only";
import { missingConfig, type IntegrationId } from "@/lib/env";
import type { IntegrationRow } from "@/lib/repo/config";

export type IntegrationState = "not_configured" | "disabled" | "error" | "ready" | "connected";

export function integrationState(id: IntegrationId, row: IntegrationRow | undefined) {
  const missing = missingConfig(id);
  const enabled = id === "database" ? true : Boolean(row?.enabled);
  const lastOk = row?.last_ok_at ? new Date(row.last_ok_at).getTime() : 0;
  const lastError = row?.last_error_at ? new Date(row.last_error_at).getTime() : 0;
  let state: IntegrationState;
  if (missing.length) state = "not_configured";
  else if (!enabled) state = "disabled";
  else if (lastError > lastOk) state = "error";
  else if (lastOk) state = "connected";
  else state = "ready";
  return { id, missing, enabled, state, lastOkAt: row?.last_ok_at ?? null, lastErrorAt: row?.last_error_at ?? null, lastError: lastError > lastOk ? row?.last_error ?? null : null };
}

export const STATE_LABEL: Record<IntegrationState, { label: string; tone: "neutral" | "warning" | "danger" | "success" | "blue" }> = {
  not_configured: { label: "Needs credentials", tone: "warning" },
  disabled: { label: "Switched off", tone: "neutral" },
  error: { label: "Error", tone: "danger" },
  ready: { label: "Configured · not yet verified", tone: "blue" },
  connected: { label: "Connected", tone: "success" },
};
