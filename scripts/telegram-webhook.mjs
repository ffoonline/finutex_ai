#!/usr/bin/env node
// Registers (or shows) the Telegram webhook from the command line:
//   npm run telegram:webhook          → register APP_BASE_URL/api/webhooks/telegram
//   npm run telegram:webhook -- info  → show the current webhook status
// The dashboard (Integrations → Telegram) has the same button.
import { loadEnvFiles } from "./_db.mjs";

loadEnvFiles();
const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const base = (process.env.APP_BASE_URL || "").replace(/\/$/, "");
if (!token || !secret) {
  console.error("Set TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET first.");
  process.exit(1);
}
const api = (method, body) =>
  fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  }).then((r) => r.json());

if (process.argv[2] === "info") {
  const info = await api("getWebhookInfo");
  console.log(JSON.stringify(info.result ?? info, null, 2));
} else {
  if (!/^https:\/\//.test(base)) {
    console.error("Set APP_BASE_URL to the deployment's public https:// URL.");
    process.exit(1);
  }
  const url = `${base}/api/webhooks/telegram`;
  const res = await api("setWebhook", { url, secret_token: secret, allowed_updates: ["message"], max_connections: 20 });
  console.log(res.ok ? `Webhook registered: ${url}` : `Failed: ${res.description}`);
  process.exitCode = res.ok ? 0 : 1;
}
