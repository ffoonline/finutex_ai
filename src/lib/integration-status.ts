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
  const shownError = lastError > lastOk ? row?.last_error ?? null : null;
  return { id, missing, enabled, state, lastOkAt: row?.last_ok_at ?? null, lastErrorAt: row?.last_error_at ?? null, lastError: shownError, hint: errorHint(id, shownError) };
}

/** Plain-language next step for the provider errors that need an owner to act outside this app. */
export function errorHint(id: IntegrationId, error: string | null) {
  if (!error) return null;
  if (id === "whatsapp" && /\(code 190\)|access token|session is invalid|session has expired/i.test(error)) {
    return "The WhatsApp access token is no longer valid (temporary or personal tokens stop working when they expire or when that Facebook user logs out). Create a permanent System User token in Meta Business Settings → Users → System users (assign the app and the WhatsApp account, permissions whatsapp_business_messaging and whatsapp_business_management, expiry Never), put it in WHATSAPP_ACCESS_TOKEN in Vercel, redeploy, then press Test.";
  }
  if (id === "whatsapp" && /\(code 131030\)|not in allowed list/i.test(error)) {
    return "Meta's test number can only message phone numbers added under WhatsApp → API Setup → To. Add the number there, or register your real business number.";
  }
  if (id === "telegram" && /401|unauthorized/i.test(error)) {
    return "The Telegram bot token was rejected. Copy the current token from @BotFather into TELEGRAM_BOT_TOKEN in Vercel, redeploy, then press Test.";
  }
  return null;
}

export const STATE_LABEL: Record<IntegrationState, { label: string; tone: "neutral" | "warning" | "danger" | "success" | "blue" }> = {
  not_configured: { label: "Needs credentials", tone: "warning" },
  disabled: { label: "Switched off", tone: "neutral" },
  error: { label: "Error", tone: "danger" },
  ready: { label: "Configured · not yet verified", tone: "blue" },
  connected: { label: "Connected", tone: "success" },
};
