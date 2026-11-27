# FINUTEX AI Business Agent

The central AI customer-support engine for **FinuTex LLC**. It answers customers on
**WhatsApp (Business Cloud API)**, **Telegram (Bot API)** and **live chat on www.finutex.com**
with **one AI engine, one knowledge base, one set of business rules, one conversation history
and one admin dashboard** (`/agent-admin`).

It lives in its own repository and deploys as its own Vercel project (for example
`agent.finutex.com`), so the public website `ffoonline/finutex` (Official Release V7) is not
touched. It reuses the website's brand system: the same `--palette-*` colour tokens, Inter + Space
Grotesk typography, the FinuTex logo and wordmark, rounded-full navy buttons and cyan accents.

```
WhatsApp ──► /api/webhooks/whatsapp ─┐  verify signature → store (idempotent) → 200 OK
Telegram ──► /api/webhooks/telegram ─┤
Website  ──► /api/chat/messages ─────┤  signed visitor session · CORS allow-list · spam checks
 (widget.js on www.finutex.com)      ▼
                         AI engine (src/lib/ai/engine.ts)
   conversation context → knowledge retrieval → business rules → OpenAI (JSON schema)
   → safety validation (retry once → safe fallback) → escalation record → send on the
     original platform → store message + delivery status → event log
                                     ▼
                    PostgreSQL / Supabase  ◄──  Admin dashboard /agent-admin
```

---

## What's included

| Area | Details |
|---|---|
| **Admin dashboard** | Overview (conversation and message counts per platform, AI activity, integration status, 14-day chart), Conversations (search, filters, full history, manual reply, take over, pause/resume AI, resolve), Human assistance queue, Knowledge base CRUD, AI instructions, Integrations, Test console, Activity and audit log. Responsive on mobile. |
| **Knowledge base** | 10 categories (FINUTEX Information, Services, YouTube Services, Website Services, Software & Development, FAQ, Pricing, Policies, Customer Support, Custom), 8 entry types (business info, FAQ, service, pricing, policy, links, instruction, response guidance), keywords, source link, priority, pinning, activation. **Seeded with 49 entries taken word-for-word from the finutex.com source code**, nothing invented. |
| **Retrieval** | Hybrid: multilingual OpenAI embeddings (so a Dari or Pashto question finds English entries) + Postgres full-text + trigram similarity, which keep working without any AI key. Pinned core entries are always included. |
| **AI engine** | Fixed core safety rules + admin-editable personality, tone, languages, length, business rules, restricted topics, escalation rules and custom instructions. Strict JSON-schema output with language, customer type, escalation decision, confidence and the knowledge it cited. |
| **Safety checks on every reply** | Blocks prices/percentages not in the knowledge used, unknown emails/phones/links, claimed affiliation with Google/YouTube/Meta/banks/governments, guaranteed results, leaked keys or instructions, and "a human was notified" claims that are not true. Retries once with the problems listed, then sends a safe "no confirmed information" reply and escalates. |
| **Human handoff** | Escalates on request, complaints, billing disputes, low confidence, legal/sensitive issues, quotation requests, technical/account issues, blocked replies and provider errors. The customer is told the team was notified **only after the escalation record is stored**. Optional Telegram alert to an admin chat (contains a dashboard link, not the customer's message). AI pauses in that conversation by default. |
| **Telegram** | Secret-token webhook check, private chats only, `/start` greeting, `/help` in the user's language, typing indicator, text-only notice for photos/voice/stickers, duplicate protection, per-customer rate limit, on/off switch. |
| **WhatsApp** | Official Cloud API only. GET verification handshake, `X-Hub-Signature-256` check on the raw body, read receipts, delivery statuses (sent → delivered → read, never downgraded; failures logged), 24-hour customer-service window enforced, approved template sending outside the window, duplicate protection, on/off switch. |
| **Website live chat** | Embeddable `widget.js` (no dependencies, Shadow DOM so it can't clash with site styles): floating button, mobile full-screen, FINUTEX palette with light/dark, Dari/Pashto/English interface with right-to-left layout, AI disclosure and privacy notice, typing indicator, history that survives reloads, team replies arriving live, "talk to a person" (name/email only asked there, optional), 1–5 rating, "start a new chat". Backend: signed visitor sessions (nothing is stored until the first message), CORS allow-list, honeypot, per-IP and per-visitor rate limits, duplicate-send protection. Also available full-screen at `/chat`. |
| **Customers & categorisation** | Per-channel customer identity (Telegram id/username, WhatsApp number, website session + optional name/email), tags with a suggested vocabulary and filtering, staff-only conversation summaries (automatic after an escalation or on demand), customer ratings. |
| **Languages** | Dari, Pashto and English (Arabic or Latin script). Replies follow the customer's language; system messages (fallback, escalation, rate limit, unsupported type, `/help`) are pre-written in all three. |

---

## Tech stack

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS 4 · PostgreSQL /
Supabase via `postgres` (no ORM) · Zod · OpenAI REST API (no SDK) · Vercel. Fonts are
self-hosted (`@fontsource-variable/*`, including Vazirmatn for Dari/Pashto), so the CSP allows no
third-party origins.

```
src/
  app/
    agent-admin/login/            sign-in page
    agent-admin/(dashboard)/      overview, conversations, escalations, knowledge,
                                  instructions, integrations, test-console, activity
    agent-admin/actions.ts        every admin mutation (server actions, all re-check the session)
    api/webhooks/telegram|whatsapp  platform webhooks
    api/health, api/cron/maintenance
  lib/
    ai/        engine, prompt, retrieval, validation, injection guard, language, OpenAI client
    channels/  webhook parsers, Telegram & WhatsApp clients, delivery, ingest
    auth/      sessions, login, scrypt hashing
    repo/      SQL for conversations, knowledge, config, escalations, audit, events, stats
    security/  HMAC/signature checks, Postgres rate limiter
  styles/finutex-theme.css        shared FINUTEX palette (keep in sync with the website)
  proxy.ts                        route guard + per-request nonce CSP
db/migrations/                    0001 schema, RLS, defaults · 0002 website chat, tags, summaries, ratings
db/setup/                         the same SQL split for the Supabase SQL Editor (01–04, or one file)
public/widget.js                  embeddable live chat widget
integrations/finutex-website/     ready-made patch + guide for adding the chat to www.finutex.com
db/seed/knowledge.json            starting knowledge extracted from finutex.com
scripts/                          migrate, seed, Telegram webhook, knowledge extraction
tests/unit, tests/e2e             38 unit tests, 42 end-to-end checks
```

---

## Setup

You need: a Supabase project (or any PostgreSQL 14+), an OpenAI API key, a Telegram bot, a Meta
WhatsApp Business app, and a Vercel account. Nothing works with fake credentials, and every
integration stays **switched off** until you turn it on in the dashboard.

### 1. Database (Supabase)

1. Create a Supabase project. In **Project → Connect**, copy the **Transaction pooler** URI
   (port `6543`). Use it as `DATABASE_URL` and keep `DATABASE_SSL=require`.
2. Create the schema and the starting knowledge, either:
   - **no terminal needed:** in Supabase **SQL Editor → New query**, paste the whole of
     [`db/setup/supabase-setup.sql`](db/setup/supabase-setup.sql) and click **Run**
     (tables, security, default AI instructions and the 49 knowledge entries in one go), or
   - locally: `cp .env.example .env.local`, set `DATABASE_URL`, then
     `npm install && npm run db:migrate && npm run db:seed`.
   Both are safe to re-run; they never duplicate data or overwrite dashboard edits.
   Already set up from files 01–03? Run [`db/setup/04_website_chat.sql`](db/setup/04_website_chat.sql) for the website chat update.
3. Once `OPENAI_API_KEY` is set, click **Knowledge base → Re-index knowledge** to build the
   semantic (cross-language) index.

Row Level Security is enabled on every table with no policies, so Supabase's public `anon` /
`authenticated` keys cannot read anything. The app connects server-side only.

### 2. Environment variables

All variables are listed with comments in [`.env.example`](.env.example).

| Variable | Required | Notes |
|---|---|---|
| `APP_BASE_URL` | yes | Public https URL of this deployment, e.g. `https://agent.finutex.com` |
| `DATABASE_URL` | yes* | Supabase transaction pooler URI. *Not needed when the Vercel × Supabase integration created `POSTGRES_URL`: the app reads that too and strips its extra parameters. `DATABASE_SSL` is optional (SSL is on by default). |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | yes | Owner login. Password ≥ 12 characters. Changing it in Vercel rotates it. |
| `AUTH_SECRET` | yes | ≥ 32 random characters (`openssl rand -base64 48`) |
| `OPENAI_API_KEY` | for AI replies | `OPENAI_MODEL` (default `gpt-6-luna`, OpenAI's listed replacement for GPT-4.1 mini, which leaves the API on 14 Jan 2027; any model with structured outputs works), `OPENAI_EMBEDDING_MODEL` (default `text-embedding-3-small`) |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` | for Telegram | `TELEGRAM_ADMIN_CHAT_ID` optional, for escalation alerts |
| `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET` | for WhatsApp | `META_GRAPH_API_VERSION` (default `v23.0`) |
| `CRON_SECRET` | recommended | Protects the daily maintenance job |
| `CHAT_ALLOWED_ORIGINS` | optional | Sites allowed to embed the chat. Default `https://www.finutex.com,https://finutex.com` |

Secrets exist only as server environment variables. They are never stored in the database, never
sent to the browser, never placed in the AI prompt, and the dashboard shows only their last four
characters.

### 3. Run locally

```bash
npm install
cp .env.example .env.local     # fill in at least DATABASE_URL, DATABASE_SSL, ADMIN_*, AUTH_SECRET
npm run db:migrate && npm run db:seed
npm run dev                    # http://localhost:3000/agent-admin
```

Webhooks need a public https URL; for local webhook testing use a tunnel and set `APP_BASE_URL`
to it.

### 4. Deploy on Vercel

1. **Add New → Project** → import `ffoonline/finutex_ai`. Framework: Next.js (detected).
2. Add every variable from step 2 under **Settings → Environment Variables** (Production).
3. Deploy, then add a domain such as `agent.finutex.com` under **Settings → Domains** and set
   `APP_BASE_URL` to it (redeploy after changing variables).
4. Open `https://agent.finutex.com/agent-admin`, sign in, and check **Integrations**.

`vercel.json` registers a daily maintenance cron (expired sessions, old rate-limit windows, event
logs older than 90 days). Webhook routes declare `maxDuration = 60`; they answer the platform
immediately and do the AI work with `after()`.

### 5. Telegram

1. In Telegram, talk to **@BotFather** → `/newbot` → copy the token into `TELEGRAM_BOT_TOKEN`.
2. Set `TELEGRAM_WEBHOOK_SECRET` to a random string (letters, digits, `_`, `-`).
3. Redeploy, then **Integrations → Telegram → Register webhook with Telegram** (or
   `npm run telegram:webhook`). Use **Test connection** to confirm the bot and webhook.
4. Optional: put your own chat id in `TELEGRAM_ADMIN_CHAT_ID` to get escalation alerts.
5. Click **Switch on**.

### 6. WhatsApp Business Cloud API

1. In [Meta for Developers](https://developers.facebook.com/), create a **Business** app and add
   the **WhatsApp** product. Add and verify your business phone number.
2. From **WhatsApp → API Setup** copy the **Phone number ID** → `WHATSAPP_PHONE_NUMBER_ID`.
3. Create a **System User** in Business Settings with the `whatsapp_business_messaging`
   permission and generate a permanent token → `WHATSAPP_ACCESS_TOKEN`.
4. **App Settings → Basic → App Secret** → `WHATSAPP_APP_SECRET`.
5. Choose any random `WHATSAPP_VERIFY_TOKEN` and redeploy.
6. **WhatsApp → Configuration → Webhook**: callback URL
   `https://agent.finutex.com/api/webhooks/whatsapp`, verify token = `WHATSAPP_VERIFY_TOKEN`,
   then subscribe to the **messages** field.
7. **Test connection** in the dashboard, then **Switch on**.

WhatsApp rules the agent follows: it only replies to people who messaged first; free-form replies
are sent only within 24 hours of the customer's last message; after that the conversation page
offers an **approved template** (create templates in WhatsApp Manager). There is no WhatsApp Web
automation, scraping or QR-code login anywhere in this project.

### 7. Website live chat

1. Switch on **Integrations → Website live chat**. Try it at `https://<agent-host>/chat`.
2. To show the chat button on www.finutex.com, follow
   [`integrations/finutex-website/README.md`](integrations/finutex-website/README.md): one new
   component, two small edits and `NEXT_PUBLIC_FINUTEX_CHAT_URL` in the website's Vercel project.
   The patch is prepared but not applied to the website repository.

### 8. Before going live

1. Review **Knowledge base**: the seeded entries mirror finutex.com. Add anything customers ask
   that the site doesn't cover. Add Dari/Pashto keywords for important entries.
2. Review **AI instructions** (defaults already contain the FINUTEX business rules, customer
   filtering and escalation rules from the brief).
3. Use **Test console** with real questions in all three languages: it shows the reply, the
   escalation decision and exactly which knowledge was used, and sends nothing.
4. Switch on Telegram, WhatsApp and/or website live chat.

---

## How a message is handled

| Step | Code |
|---|---|
| 1–3 Receive, identify platform and conversation | `api/webhooks/*`, `lib/channels/parse.ts`, `lib/channels/ingest.ts` |
| 4 Conversation context (last N messages, team replies included) | `repo/conversations.ts → historyForAi` |
| 5 Relevant knowledge | `lib/ai/retrieval.ts`, `lib/ai/retrieval-score.ts` |
| 6 Business rules | `lib/ai/prompt.ts` (fixed `CORE_RULES` + `ai_config`) |
| 7 Generate | `lib/ai/openai.ts` (structured outputs) |
| 8 Validate | `lib/ai/validate.ts` (retry once → safe fallback + escalation) |
| 9 Send on the original platform (website: returned to the widget / picked up by its poll) | `lib/channels/deliver.ts` |
| 10 Store conversation and reply (with real delivery status) | `repo/conversations.ts` |
| 11 Record errors and events | `repo/events.ts`, Activity log page |

Before step 4 the engine checks: AI and platform switched on, conversation not paused or taken
over, no newer message from the same customer (bursts get one combined answer), and the
per-customer rate limit (12 messages / 5 min; one polite notice, then silence).

## Security

- Dashboard behind email + password; scrypt hashes; DB-backed sessions (HMAC-hashed tokens,
  12-hour expiry, revoked on sign-out); `__Host-` cookie, `HttpOnly`, `Secure`, `SameSite=Lax`.
- Every page and every server action re-validates the session against the database; `proxy.ts`
  is only the first gate.
- Server actions reject cross-origin requests (CSRF); login is rate-limited per IP and per email.
- Webhooks: Telegram secret token and Meta HMAC-SHA256 signature compared in constant time;
  body-size limits; invalid attempts rate-limited and logged.
- Per-request nonce CSP with `strict-dynamic`, `frame-ancestors 'none'`, HSTS, `nosniff`,
  `no-referrer`, `noindex`, `no-store` on admin pages.
- Prompt-injection defence: customer text is sanitised and fenced, override attempts are flagged
  to the model and logged, and outgoing replies are checked for leaked instructions or secrets.
- Privacy: payment-card numbers are masked before text is sent to the AI provider; logs record
  message types and event names, not message content; the website chat asks for a name or email
  only when the visitor requests a person.
- Website chat API: visitor tokens are HMAC-signed and only open their own conversation; only
  allow-listed origins get CORS access; visitors never see internal metadata.
- Audit log of every admin action; event log of webhook, AI, delivery and safety events.
- Minimal personal data: platform id, display name/username or phone number, and messages.

## Testing

```bash
npm run typecheck && npm run lint && npm test     # 46 unit tests
npm run build
E2E_DATABASE_URL=postgres://…/throwaway_db npm run test:e2e   # wipes that database!
```

The end-to-end suite runs the production build against a real PostgreSQL database with local
mocks standing in for OpenAI, Telegram and Meta, connecting through a Supabase-style
`POSTGRES_URL`. Its 60 checks cover authentication, route
protection, CSRF, security headers, webhook verification, duplicates, knowledge-grounded replies,
Dari replies, invented-price correction, safety fallback, prompt injection, escalation and pause,
manual replies, take over/resume/resolve, provider outage, failed delivery, rate limiting, the
WhatsApp 24-hour window and templates, platform switches, knowledge CRUD, AI instructions,
connection tests, the cron secret, sign-out, `/help`, card-number masking, token usage,
escalation summaries, and the website chat (offline state, CORS allow-list, signed sessions,
forged tokens, AI replies, duplicate sends, spam, history isolation between visitors, team
replies, "talk to a person", ratings, rate limits, tags). Real-provider behaviour still needs your
credentials: use **Test connection** and the **Test console** after configuring them.

## Maintenance notes

- **Keep the palette in sync**: if the website's `--palette-*` values change, copy them into
  `src/styles/finutex-theme.css`.
- **Refresh knowledge from the website**: with `ffoonline/finutex` cloned next to this repo, run
  `npm run knowledge:extract && npm run db:seed` (adds new entries only).
- **Scale**: retrieval scores all active entries per message, which is fast for hundreds of
  entries. Past ~1,000 entries, move embeddings to `pgvector`.
- **Known limitation**: if a serverless instance dies after acknowledging a webhook but before the
  AI finished, the customer's message is stored and visible in the dashboard but gets no automatic
  reply; reply manually from the conversation page.
