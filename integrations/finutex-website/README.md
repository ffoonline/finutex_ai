# Adding FINUTEX live chat to www.finutex.com

The chat widget, its API and all AI processing live in **this** project (the FINUTEX AI
Business Agent). The website only loads one script. No AI keys, database access or customer
data ever touch the website.

These changes are **not applied** to `ffoonline/finutex`. Apply them when you are ready
(for example as part of website Release V8). The patch was checked against the website's
current `main` (Release V7): it applies cleanly and the site type-checks with it.

## What changes in the website repository

| File | Change |
|---|---|
| `src/components/layout/finutex-chat.tsx` | **New.** Loads `<agent>/widget.js` with `next/script` (lazy, after the page is interactive). Renders nothing while `NEXT_PUBLIC_FINUTEX_CHAT_URL` is empty. |
| `src/app/layout.tsx` | Imports `FinutexChat` and renders `<FinutexChat />` right after `<AppShell>`. |
| `next.config.ts` | Adds the agent's origin to the Content-Security-Policy `script-src` and `connect-src` (only when the variable is set). Nothing else in the policy changes. |
| `.env.example` | Documents `NEXT_PUBLIC_FINUTEX_CHAT_URL`. |

## Apply it

From a clone of `ffoonline/finutex`, with this repository checked out next to it:

```bash
git apply ../finutex_ai/integrations/finutex-website/finutex-website-live-chat.patch
```

or copy `finutex-chat.tsx` into `src/components/layout/` and make the three small edits by hand
(see the patch for the exact lines).

Then in **Vercel → the website project → Settings → Environment Variables** add:

| Name | Value |
|---|---|
| `NEXT_PUBLIC_FINUTEX_CHAT_URL` | The agent's public URL, e.g. `https://agent.finutex.com` (no trailing slash) |

and redeploy the website.

## In the agent project

- `CHAT_ALLOWED_ORIGINS` must list the website origins. The default is
  `https://www.finutex.com,https://finutex.com`, so nothing is needed unless you add other domains.
- Switch on **Integrations → Website live chat** in `/agent-admin`. Until then the widget hides
  itself, so deploying the website change first is safe.

## Without changing the website

The same chat is available full-screen at `https://<agent-host>/chat`. You can link to it from
the website, social profiles or email signatures today.

## Options

Set as `data-` attributes on the script tag (in `finutex-chat.tsx`):

| Attribute | Default | Meaning |
|---|---|---|
| `data-lang` | browser language | `en`, `fa` (Dari) or `ps` (Pashto) interface text |
| `data-position` | `right` | `left` to place the button on the left |
| `data-privacy-url` | `https://www.finutex.com/privacy-policy` | Link shown in the privacy notice |
| `data-open` | — | `true` opens the chat automatically |

The widget follows the site's light/dark theme (`.dark` on `<html>`), sits below the site's mobile
menu (z-index 60), and can be opened from code with `window.FinutexChat.open()`.
