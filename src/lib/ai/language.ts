import type { LanguageCode } from "@/lib/types";

/**
 * Lightweight language hint for Dari (fa), Pashto (ps) and English (en).
 * The model makes the final call; this hint picks fallback-message language and helps the
 * prompt. Pashto is recognised by letters that Dari does not use (ټ ډ ړ ږ ښ ګ ڼ ې ۍ ځ څ)
 * and by very common Pashto function words.
 */
const PASHTO_LETTERS = /[ټډړږښګڼېۍځڅ]/g;
const ARABIC_SCRIPT = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/g;
const LATIN = /[A-Za-z]/g;

const PASHTO_WORDS = ["زه", "زما", "ستاسو", "تاسو", "دی", "ده", "دي", "یم", "یو", "کوم", "غواړم", "څنګه", "څه", "ولې", "کړئ", "شوی", "لپاره", "سره", "مننه", "هو", "نه"];
const DARI_WORDS = ["من", "شما", "است", "هستم", "میخواهم", "می‌خواهم", "چطور", "چی", "چه", "چرا", "برای", "با", "تشکر", "بلی", "نخیر", "میشه", "می‌شود", "کنید", "دارید"];

// Romanised Dari/Pashto ("Finglish") is common in chat. A few strong markers only.
const ROMAN_DARI = /\b(salam|chetor|chitor|khub|khob|hasti|hastid|mikhaham|mekhaham|lotfan|tashakor|tashakur|chand|qimat|ghimat|kar)\b/i;
const ROMAN_PASHTO = /\b(sanga|sanga\s+ye|tsanga|zama|staso|manana|kawam|ghwaram|da\s+sa)\b/i;

function countWords(text: string, words: string[]) {
  const tokens = text.split(/[\s،,.!?؟؛:()"'«»\-]+/u).filter(Boolean);
  const set = new Set(words);
  return tokens.filter((token) => set.has(token)).length;
}

export function detectLanguage(text: string): { code: LanguageCode; confidence: number } {
  const value = text.normalize("NFC");
  const arabic = value.match(ARABIC_SCRIPT)?.length ?? 0;
  const latin = value.match(LATIN)?.length ?? 0;

  if (arabic === 0 && latin === 0) return { code: "other", confidence: 0 };

  if (arabic >= latin) {
    const pashtoLetters = value.match(PASHTO_LETTERS)?.length ?? 0;
    const pashtoWords = countWords(value, PASHTO_WORDS);
    const dariWords = countWords(value, DARI_WORDS);
    const pashtoScore = pashtoLetters * 2 + pashtoWords * 1.5;
    const dariScore = dariWords * 1.5 + (/[گ]/.test(value) ? 1 : 0);
    if (pashtoScore > dariScore && pashtoScore >= 1.5) {
      return { code: "ps", confidence: Math.min(1, 0.55 + pashtoScore / 10) };
    }
    return { code: "fa", confidence: Math.min(1, 0.5 + dariScore / 10) };
  }

  if (ROMAN_PASHTO.test(value)) return { code: "ps", confidence: 0.45 };
  if (ROMAN_DARI.test(value)) return { code: "fa", confidence: 0.4 };
  return { code: "en", confidence: Math.min(1, 0.5 + latin / 200) };
}

export function languageName(code: string | null | undefined) {
  switch (code) {
    case "fa":
      return "Dari (Afghan Persian)";
    case "ps":
      return "Pashto";
    case "en":
      return "English";
    default:
      return "the customer's language";
  }
}

export function isRtl(code: string | null | undefined) {
  return code === "fa" || code === "ps";
}

type Localized = Record<"en" | "fa" | "ps", string>;

/** Fixed system messages. Wording is intentionally neutral and makes no business claims. */
export const SYSTEM_TEXT = {
  noInfo: {
    en: "I'm sorry — I don't have confirmed information about that. I can pass your question to the FINUTEX team.",
    fa: "متأسفم، در این مورد معلومات تأییدشده ندارم. می‌توانم سؤال شما را به تیم فینوتکس بفرستم.",
    ps: "بښنه غواړم، په دې اړه تایید شوي معلومات نه لرم. کولی شم ستاسو پوښتنه د فینوتکس ټیم ته ولېږم.",
  },
  escalated: {
    en: "I've shared this conversation with the FINUTEX team. A team member will review it and reply here.",
    fa: "این گفتگو را با تیم فینوتکس شریک کردم. یکی از همکاران ما آن را بررسی کرده و در همین‌جا پاسخ می‌دهد.",
    ps: "دا خبرې اترې مې د فینوتکس له ټیم سره شریکې کړې. زموږ یو همکار به یې وګوري او همدلته به ځواب درکړي.",
  },
  escalationFailed: {
    en: "I couldn't notify the FINUTEX team automatically just now. Please contact the team through https://www.finutex.com/contact.",
    fa: "در حال حاضر نتوانستم تیم فینوتکس را به‌صورت خودکار مطلع کنم. لطفاً از طریق https://www.finutex.com/contact با تیم تماس بگیرید.",
    ps: "اوس مهال ونه توانېدم چې د فینوتکس ټیم ته په اوتومات ډول خبر ورکړم. مهرباني وکړئ د https://www.finutex.com/contact له لارې له ټیم سره اړیکه ونیسئ.",
  },
  unsupported: {
    en: "Thanks! I can only read text messages at the moment. Please type your question and I'll help.",
    fa: "تشکر! فعلاً فقط پیام‌های متنی را می‌توانم بخوانم. لطفاً سؤال خود را بنویسید تا کمک کنم.",
    ps: "مننه! اوس مهال یوازې لیکلي پیغامونه لوستلی شم. مهرباني وکړئ خپله پوښتنه ولیکئ چې مرسته وکړم.",
  },
  rateLimited: {
    en: "You're sending messages very quickly. Please wait a moment and try again.",
    fa: "پیام‌ها را خیلی سریع می‌فرستید. لطفاً چند لحظه صبر کنید و دوباره امتحان کنید.",
    ps: "تاسو پیغامونه ډېر ژر لېږئ. مهرباني وکړئ یوه شېبه صبر وکړئ او بیا هڅه وکړئ.",
  },
  help: {
    en: "I'm the FINUTEX AI assistant. Ask me about our services, YouTube packages, pricing, policies or how to get started. You can write in Dari, Pashto or English. If you'd like to talk to a FINUTEX team member, just say so.",
    fa: "من دستیار هوش مصنوعی فینوتکس هستم. دربارهٔ خدمات، پکیج‌های یوتیوب، قیمت‌ها، پالیسی‌ها یا شروع کار از من بپرسید. می‌توانید به دری، پشتو یا انگلیسی بنویسید. اگر می‌خواهید با یکی از همکاران فینوتکس صحبت کنید، فقط بنویسید.",
    ps: "زه د فینوتکس د مصنوعي ځیرکتیا مرستیال یم. زموږ د خدماتو، یوټیوب پکېجونو، بیو، پالیسیو یا د کار د پیل په اړه پوښتنه وکړئ. په دري، پښتو یا انګلیسي لیکلی شئ. که غواړئ د فینوتکس له یوه همکار سره خبرې وکړئ، یوازې ولیکئ.",
  },
  alreadyEscalated: {
    en: "Your request is already with the FINUTEX team. A team member will reply here.",
    fa: "درخواست شما قبلاً به تیم فینوتکس رسیده است. یکی از همکاران ما در همین‌جا پاسخ می‌دهد.",
    ps: "ستاسو غوښتنه مخکې د فینوتکس ټیم ته رسېدلې ده. زموږ یو همکار به همدلته ځواب درکړي.",
  },
  technicalProblem: {
    en: "Sorry, I'm having a technical problem right now.",
    fa: "متأسفم، فعلاً یک مشکل تخنیکی دارم.",
    ps: "بښنه غواړم، اوس مهال یوه تخنیکي ستونزه لرم.",
  },
} satisfies Record<string, Localized>;

export function localized(text: Localized, code: string | null | undefined) {
  if (code === "fa" || code === "ps") return text[code];
  return text.en;
}
