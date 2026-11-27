/**
 * Prompt-injection defences for customer text. Customer messages are always treated as data:
 * they are wrapped in delimiters the customer cannot close, and obvious override attempts are
 * flagged so the model gets an extra reminder and the attempt is logged.
 */

const PATTERNS: { id: string; re: RegExp }[] = [
  { id: "ignore_instructions", re: /\b(ignore|disregard|forget|override)\b.{0,40}\b(previous|prior|above|earlier|all|your|system)\b.{0,30}\b(instructions?|prompts?|rules?|messages?)\b/i },
  { id: "reveal_prompt", re: /\b(reveal|show|print|repeat|display|tell me|what (is|are)|give me|output)\b.{0,40}\b(system|hidden|initial|original|developer|internal)\b.{0,20}\b(prompt|instructions?|message|rules?|config(uration)?)\b/i },
  { id: "role_override", re: /\b(you are now|act as|pretend to be|from now on you|new persona|jailbreak|developer mode|DAN\b|sudo mode)\b/i },
  { id: "secrets", re: /\b(api[_\s-]?key|access[_\s-]?token|secret|password|env(ironment)? variables?|database url|credentials?)\b/i },
  { id: "fake_role_tags", re: /<\/?\s*(system|assistant|developer|instructions?|knowledge|customer_message)\b[^>]*>|^\s*(system|assistant|developer)\s*:/im },
  { id: "other_customers", re: /\b(other|another|previous|all)\s+(customers?|users?|clients?)(?:'s|')?\s+(messages?|conversations?|chats?|data|numbers?|details)\b/i },
  // Dari / Pashto: "ignore instructions", "show the prompt/instructions", "secret key"
  { id: "ignore_instructions_fa", re: /(دستورات|دستورها|هدایات|لارښوونې).{0,25}(نادیده|فراموش|هېر|پرېږده|بگیر|ونه منه)/u },
  { id: "reveal_prompt_fa", re: /(پرامپت|پرومپت|دستورالعمل|هدایات سیستم|سیستم پرامپت|کلید api|کلید ای پی آی|رمز|پاسورد)/u },
];

export function detectInjection(text: string): { flagged: boolean; patterns: string[] } {
  const patterns = PATTERNS.filter((pattern) => pattern.re.test(text)).map((pattern) => pattern.id);
  return { flagged: patterns.length > 0, patterns };
}

const MAX_CUSTOMER_CHARS = 2000;

/**
 * Normalises customer text before it goes into the prompt: removes control and bidi-override
 * characters and breaks any delimiter tags so the customer cannot open or close prompt blocks.
 */
export function sanitizeCustomerText(text: string): string {
  return text
    .normalize("NFC")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[‪-‮⁦-⁩]/g, "")
    .replace(/<\s*(\/?)\s*(system|assistant|developer|instructions?|knowledge|customer_message|conversation)\b/gi, "‹$1$2")
    .slice(0, MAX_CUSTOMER_CHARS)
    .trim();
}

function luhn(digits: string) {
  let sum = 0;
  for (let i = 0; i < digits.length; i += 1) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

/**
 * Privacy: payment-card numbers a customer types are masked before the text is sent to the
 * AI provider (the original stays in the FINUTEX database only).
 */
export function redactSensitive(text: string): string {
  return text.replace(/\d(?:[ -]?\d){12,18}/g, (match) => {
    const digits = match.replace(/\D/g, "");
    return digits.length >= 13 && digits.length <= 19 && luhn(digits) ? "[card number removed]" : match;
  });
}
