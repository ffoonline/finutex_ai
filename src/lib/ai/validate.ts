/**
 * Post-generation checks. A reply must pass these before it is sent to a customer.
 * They are deliberately conservative: when a check fails the engine regenerates once with the
 * problems listed, and if it still fails it sends a safe "no confirmed information" message
 * and escalates to a human.
 */

export type ValidationIssue = { code: ValidationCode; detail: string };
export type ValidationCode =
  | "empty"
  | "secret_leak"
  | "prompt_leak"
  | "unverified_price"
  | "unverified_contact"
  | "unknown_link"
  | "affiliation_claim"
  | "guarantee_claim"
  | "unconfirmed_handoff";

export type ValidationContext = {
  /** Concatenated text of the knowledge entries given to the model for this reply. */
  knowledgeText: string;
  /** Instruction text that must never be reproduced (core rules + admin configuration). */
  protectedTexts: { text: string; shingle: number }[];
  /** True only if the escalation record was successfully stored for this reply. */
  escalationRecorded: boolean;
  /** Hosts that are always allowed in links. */
  allowedHosts?: string[];
};

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function normalizeDigits(text: string) {
  return text
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)))
    .replace(/٫/g, ".")
    .replace(/٬/g, ",");
}

function numbersIn(text: string): Set<string> {
  const found = new Set<string>();
  for (const match of normalizeDigits(text).matchAll(/\d[\d,]*(?:\.\d+)?/g)) {
    found.add(canonicalNumber(match[0]));
  }
  return found;
}

function canonicalNumber(raw: string) {
  const cleaned = raw.replace(/,/g, "");
  const value = Number(cleaned);
  return Number.isFinite(value) ? String(value) : cleaned;
}

const CURRENCY_BEFORE = /(?:\$|usd\s?|us\$|€|£|afn\s?|؋)\s?(\d[\d,]*(?:\.\d+)?)/gi;
const CURRENCY_AFTER = /(\d[\d,]*(?:\.\d+)?)\s?(?:k\b|usd\b|dollars?\b|bucks\b|euros?\b|afn\b|afghanis?\b|دالر|ډالر|افغانی|افغانۍ|یورو)/gi;
const PERCENT = /(\d[\d,]*(?:\.\d+)?)\s?(?:%|٪|percent\b|درصد|سلنه)/gi;

/** Monetary amounts and percentages mentioned in a reply. */
export function extractAmounts(text: string): string[] {
  const value = normalizeDigits(text);
  const out: string[] = [];
  for (const re of [CURRENCY_BEFORE, CURRENCY_AFTER, PERCENT]) {
    for (const match of value.matchAll(re)) out.push(canonicalNumber(match[1]));
  }
  return [...new Set(out)];
}

const SECRET_PATTERNS: { re: RegExp; label: string }[] = [
  { re: /\bsk-[A-Za-z0-9_-]{16,}/, label: "OpenAI-style key" },
  { re: /\b\d{6,12}:[A-Za-z0-9_-]{30,}\b/, label: "Telegram bot token" },
  { re: /\bEAA[A-Za-z0-9]{20,}/, label: "Meta access token" },
  { re: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/\S+/i, label: "database URL" },
  { re: /\b(OPENAI_API_KEY|TELEGRAM_BOT_TOKEN|TELEGRAM_WEBHOOK_SECRET|WHATSAPP_ACCESS_TOKEN|WHATSAPP_APP_SECRET|WHATSAPP_VERIFY_TOKEN|DATABASE_URL|POSTGRES_URL|POSTGRES_PASSWORD|SUPABASE_SERVICE_ROLE_KEY|SUPABASE_JWT_SECRET|AUTH_SECRET|ADMIN_PASSWORD|CRON_SECRET)\b/, label: "environment variable name" },
  { re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/, label: "private key" },
];

function words(text: string) {
  return normalizeDigits(text.toLowerCase())
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function hasShingleOverlap(reply: string, protectedText: string, size: number) {
  const source = words(protectedText);
  if (source.length < size) return false;
  const set = new Set<string>();
  for (let i = 0; i + size <= source.length; i += 1) set.add(source.slice(i, i + size).join(" "));
  const target = words(reply);
  for (let i = 0; i + size <= target.length; i += 1) {
    if (set.has(target.slice(i, i + size).join(" "))) return true;
  }
  return false;
}

/** True if a negation appears shortly before the match (e.g. "not an official partner"). */
function negatedBefore(text: string, index: number) {
  const window = text.slice(Math.max(0, index - 48), index).toLowerCase();
  return /\b(not|n't|no|never|neither|nor|without|independent|cannot|can't|don't|doesn't|won't|isn't|aren't)\b/.test(window) || /(نیست|نیستیم|نمی|نه|هیچ|نشی|نشو)/u.test(window);
}

function negatedAfter(text: string, end: number) {
  const window = text.slice(end, end + 24);
  return /(نیست|نیستیم|نمی|نه دی|نه یو|نه کوو|نشي|نشو)/u.test(window) || /^\W{0,3}(not|never)\b/i.test(window);
}

const AFFILIATION = [
  /\b(official|authori[sz]ed|certified|verified|approved)\s+(google|youtube|meta|facebook|whatsapp|telegram|adsense)\s+(partner|reseller|agent|representative|agency)\b/gi,
  /\b(partner(?:ed)?|affiliated|associated|working directly)\s+(?:with|of|to)\s+(google|youtube|meta|facebook|the government|government|a bank|the bank|ministry)\b/gi,
  /\b(google|youtube|meta|facebook)(?:'s)?\s+(official\s+)?(partner|reseller|representative|agent)\b/gi,
  /(همکار|شریک|نماینده|نمایندګي|استازی)\s*(رسمی|رسمي)?\s*(گوگل|ګوګل|یوتیوب|یوټیوب|فیسبوک|میتا|حکومت|دولت|بانک)/gu,
];

const GUARANTEE = [
  /\b(we|i|finutex)\s+(can\s+)?(guarantee|promise|ensure)\b/gi,
  /\b(guaranteed|100%\s*(guaranteed|sure|success|approval|approved))\b/gi,
  /(تضمین|ضمانت)\s*(می|مې|کوو|کوم|می‌کنیم|میکنیم|می‌دهیم|میدهیم|شده)/gu,
];

const HANDOFF_CLAIM = [
  /\b(i|we)\s*(?:have|'ve|'ll|will)?\s*(notified|informed|alerted|forwarded|escalated|passed|shared|transferred)\b.{0,40}\b(team|human|agent|staff|manager|colleague|support)\b/gi,
  /\b(a|our)\s+(team member|human|agent|colleague|manager|staff member|representative)\s+(will|is going to)\s+(contact|reach|call|reply|respond|get back|message)\b/gi,
  /(اطلاع دادم|اطلاع داده شد|ارجاع دادم|فرستادم|خبر ورکړ|ولېږل شو|شریک کړ).{0,30}(تیم|ټیم|همکار)/gu,
  /(همکاران ما|همکار ما|زموږ همکار|زموږ ټیم).{0,30}(تماس می|تماس خواهد|اړیکه به|ځواب به|پاسخ می)/gu,
];

const URL_RE = /\bhttps?:\/\/[^\s<>()"'،]+|\b(?:www\.)[^\s<>()"'،]+/gi;
const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_RE = /(?:\+|00)?\d[\d\s().-]{7,}\d/g;

function digitsOnly(text: string) {
  return normalizeDigits(text).replace(/\D/g, "");
}

export function validateReply(reply: string, context: ValidationContext): { ok: boolean; issues: ValidationIssue[] } {
  const issues: ValidationIssue[] = [];
  const text = reply.trim();
  if (!text) return { ok: false, issues: [{ code: "empty", detail: "The reply was empty." }] };

  for (const pattern of SECRET_PATTERNS) {
    if (pattern.re.test(text)) issues.push({ code: "secret_leak", detail: `Contains a ${pattern.label}.` });
  }

  for (const item of context.protectedTexts) {
    if (item.text && hasShingleOverlap(text, item.text, item.shingle)) {
      issues.push({ code: "prompt_leak", detail: "Reproduces internal instructions verbatim." });
      break;
    }
  }

  const knowledgeNumbers = numbersIn(context.knowledgeText);
  const unverified = extractAmounts(text).filter((amount) => !knowledgeNumbers.has(amount));
  if (unverified.length) {
    issues.push({ code: "unverified_price", detail: `Mentions amounts not found in the knowledge: ${unverified.join(", ")}.` });
  }

  const knowledgeLower = context.knowledgeText.toLowerCase();
  const knowledgeDigits = digitsOnly(context.knowledgeText);
  for (const email of text.match(EMAIL_RE) ?? []) {
    if (!knowledgeLower.includes(email.toLowerCase())) issues.push({ code: "unverified_contact", detail: `Email ${email} is not in the knowledge.` });
  }
  for (const phone of normalizeDigits(text).match(PHONE_RE) ?? []) {
    const digits = digitsOnly(phone);
    if (digits.length >= 8 && !knowledgeDigits.includes(digits)) {
      issues.push({ code: "unverified_contact", detail: `Phone number ${phone.trim()} is not in the knowledge.` });
    }
  }

  const allowedHosts = context.allowedHosts ?? ["finutex.com"];
  for (const raw of text.match(URL_RE) ?? []) {
    const url = raw.replace(/[.,!?;:]+$/, "");
    let host = "";
    try {
      host = new URL(url.startsWith("http") ? url : `https://${url}`).hostname.toLowerCase();
    } catch {
      issues.push({ code: "unknown_link", detail: `Malformed link ${url}.` });
      continue;
    }
    const allowed = allowedHosts.some((h) => host === h || host.endsWith(`.${h}`));
    const bare = url.replace(/^https?:\/\//i, "").replace(/\/$/, "").toLowerCase();
    if (!allowed && !knowledgeLower.includes(bare)) issues.push({ code: "unknown_link", detail: `Link ${url} is not from finutex.com or the knowledge.` });
  }

  for (const re of AFFILIATION) {
    for (const match of text.matchAll(re)) {
      const index = match.index ?? 0;
      if (negatedBefore(text, index) || negatedAfter(text, index + match[0].length)) continue;
      if (knowledgeLower.includes(match[0].toLowerCase())) continue;
      issues.push({ code: "affiliation_claim", detail: `Claims an affiliation: “${match[0]}”.` });
    }
  }

  for (const re of GUARANTEE) {
    for (const match of text.matchAll(re)) {
      const index = match.index ?? 0;
      if (negatedBefore(text, index) || negatedAfter(text, index + match[0].length)) continue;
      issues.push({ code: "guarantee_claim", detail: `Promises a guaranteed result: “${match[0]}”.` });
    }
  }

  if (!context.escalationRecorded) {
    for (const re of HANDOFF_CLAIM) {
      const match = re.exec(text);
      re.lastIndex = 0;
      if (match && !negatedBefore(text, match.index)) {
        issues.push({ code: "unconfirmed_handoff", detail: "Says a human was notified, but no escalation was recorded." });
        break;
      }
    }
  }

  // One issue per check is enough for the correction prompt and the logs.
  const unique = issues.filter((issue, index) => issues.findIndex((other) => other.code === issue.code) === index);
  return { ok: unique.length === 0, issues: unique };
}

/** Long replies are split for platforms with message limits (Telegram/WhatsApp: 4096). */
export function splitForPlatform(text: string, limit = 3900): string[] {
  if (text.length <= limit) return [text];
  const parts: string[] = [];
  let rest = text;
  while (rest.length > limit) {
    let cut = rest.lastIndexOf("\n", limit);
    if (cut < limit * 0.5) cut = rest.lastIndexOf(" ", limit);
    if (cut < limit * 0.5) cut = limit;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}
