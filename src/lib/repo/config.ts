import "server-only";
import { sql } from "@/lib/db";
import type { AiConfig } from "@/lib/types";

export async function getAiConfig(): Promise<AiConfig> {
  const rows = await sql<AiConfig[]>`
    select master_instruction, personality, tone, languages, response_length, business_rules,
           restricted_topics, escalation_rules, custom_instructions, greeting_message,
           pause_on_escalation, max_history, updated_at
    from ai_config where id = 1`;
  if (!rows[0]) throw new Error("ai_config row is missing — run `npm run db:migrate`.");
  return rows[0];
}

export async function updateAiConfig(values: Omit<AiConfig, "updated_at">, adminId: string) {
  await sql`
    update ai_config set
      master_instruction = ${values.master_instruction},
      personality = ${values.personality},
      tone = ${values.tone},
      languages = ${values.languages},
      response_length = ${values.response_length},
      business_rules = ${values.business_rules},
      restricted_topics = ${values.restricted_topics},
      escalation_rules = ${values.escalation_rules},
      custom_instructions = ${values.custom_instructions},
      greeting_message = ${values.greeting_message},
      pause_on_escalation = ${values.pause_on_escalation},
      max_history = ${values.max_history},
      updated_at = now(),
      updated_by = ${adminId}
    where id = 1`;
}

export type IntegrationRow = {
  integration: "telegram" | "whatsapp" | "website" | "ai" | "database";
  enabled: boolean;
  last_ok_at: Date | null;
  last_error_at: Date | null;
  last_error: string | null;
  settings: Record<string, unknown>;
  updated_at: Date;
};

export async function getIntegrations(): Promise<Record<IntegrationRow["integration"], IntegrationRow>> {
  const rows = await sql<IntegrationRow[]>`select integration, enabled, last_ok_at, last_error_at, last_error, settings, updated_at from integration_settings`;
  return Object.fromEntries(rows.map((row) => [row.integration, row])) as Record<IntegrationRow["integration"], IntegrationRow>;
}

export async function isEnabled(integration: IntegrationRow["integration"]) {
  const rows = await sql<{ enabled: boolean }[]>`select enabled from integration_settings where integration = ${integration}`;
  return rows[0]?.enabled ?? false;
}

export async function setIntegrationEnabled(integration: IntegrationRow["integration"], enabled: boolean, adminId: string) {
  await sql`update integration_settings set enabled = ${enabled}, updated_at = now(), updated_by = ${adminId} where integration = ${integration}`;
}

export async function updateIntegrationSettings(integration: IntegrationRow["integration"], patch: Record<string, unknown>) {
  await sql`update integration_settings set settings = settings || ${sql.json(patch as never)}, updated_at = now() where integration = ${integration}`;
}
