/**
 * Builds db/seed/knowledge.json from the public FINUTEX website source code, so the
 * agent's starting knowledge is exactly what finutex.com already publishes — nothing invented.
 *
 * Usage (from this repo):
 *   TSX_TSCONFIG_PATH=../finutex/tsconfig.json npx tsx scripts/extract-site-knowledge.ts ../finutex
 *
 * Re-run it whenever the website's data files change, then `npm run db:seed` (it only inserts
 * entries whose slug is not already in the database, so admin edits are never overwritten).
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";

type Category =
  | "finutex_info"
  | "services"
  | "youtube_services"
  | "website_services"
  | "software_development"
  | "faq"
  | "pricing"
  | "policies"
  | "customer_support"
  | "custom";

type Kind = "info" | "faq" | "service" | "pricing" | "policy" | "link" | "instruction" | "guidance";

type Entry = {
  slug: string;
  category: Category;
  kind: Kind;
  title: string;
  content: string;
  keywords: string[];
  source_url: string | null;
  pinned?: boolean;
  priority?: number;
};

const SITE = "https://www.finutex.com";

/** Search aids in Dari and Pashto so lexical retrieval works even without embeddings. */
const KW = {
  price: ["price", "cost", "fee", "قیمت", "نرخ", "هزینه", "بیه", "فیس", "پول", "پیسې", "دالر"],
  youtube: ["youtube", "channel", "monetization", "adsense", "یوتیوب", "یوټیوب", "کانال", "چینل", "مونیتایز", "درآمد", "عاید", "ادسنس"],
  website: ["website", "site", "web", "ویبسایت", "وب سایت", "سایت", "ویب پاڼه"],
  software: ["software", "app", "application", "نرم افزار", "نرم‌افزار", "اپلیکیشن", "اپ", "برنامه", "سافټویر"],
  policy: ["policy", "refund", "contract", "agreement", "پالیسی", "بازپرداخت", "قرارداد", "تړون", "شرایط"],
  contact: ["contact", "office", "address", "phone", "whatsapp", "email", "دفتر", "آدرس", "پته", "تماس", "اړیکه", "شماره", "واتساپ", "ایمیل"],
  company: ["llc", "company", "registration", "شرکت", "ثبت شرکت", "امریکا", "کمپنی"],
  community: ["community", "telegram", "training", "تلگرام", "ټلګرام", "جامعه", "آموزش", "زده کړه"],
  ai: ["ai", "automation", "agent", "هوش مصنوعی", "اتوماسیون"],
};

function list(items: readonly string[]) {
  return items.map((item) => `- ${item}`).join("\n");
}

async function main() {
  const siteRoot = resolve(process.argv[2] ?? "../finutex");
  const load = async (rel: string) => import(pathToFileURL(join(siteRoot, "src", rel)).href);

  const [services, faq, content, policies, community, agreements, site] = await Promise.all([
    load("data/services.ts"),
    load("data/faq.ts"),
    load("data/content.ts"),
    load("data/policies.ts"),
    load("data/community.ts"),
    load("data/creator-agreements.ts"),
    load("lib/site.ts"),
  ]);

  const entries: Entry[] = [];
  const { SITE_CONFIG, CORPORATE_STRUCTURE, PARTNERSHIP, BRAND_STORY, CREATOR_MISSION, PLATFORM_DISCLAIMER, OFFICE_STATEMENT } = site;

  // ── FINUTEX Information ───────────────────────────────────────────────
  entries.push({
    slug: "finutex-overview",
    category: "finutex_info",
    kind: "info",
    title: "What FINUTEX is",
    content: [
      `${SITE_CONFIG.legalName} (brand: ${SITE_CONFIG.name}) — ${SITE_CONFIG.tagline}.`,
      SITE_CONFIG.description,
      SITE_CONFIG.disclaimer,
      `Website: ${SITE}`,
    ].join("\n"),
    keywords: ["finutex", "about", "فینوتکس", "درباره", ...KW.company],
    source_url: `${SITE}/about`,
    pinned: true,
    priority: 10,
  });

  entries.push({
    slug: "finutex-contact-and-offices",
    category: "customer_support",
    kind: "info",
    title: "Official contact details and offices",
    content: [
      OFFICE_STATEMENT,
      ...SITE_CONFIG.offices.map(
        (office: { title: string; badge: string; lines: string[]; note: string }) =>
          `${office.title} (${office.badge}): ${office.lines.join(", ")}. ${office.note}`,
      ),
      `Email: ${SITE_CONFIG.email}`,
      `WhatsApp and phone: ${SITE_CONFIG.whatsappDisplay}`,
      `Google Maps listing: ${site.OFFICE_MAP_URL}`,
      `Contact page: ${SITE}/contact`,
    ].join("\n"),
    keywords: KW.contact,
    source_url: `${SITE}/contact`,
    pinned: true,
    priority: 9,
  });

  entries.push({
    slug: "finutex-leadership",
    category: "finutex_info",
    kind: "info",
    title: "Founder and leadership",
    content: `${SITE_CONFIG.founder.name} (${SITE_CONFIG.founder.nameFa}) — ${SITE_CONFIG.founder.role}. ${SITE_CONFIG.founder.bio}`,
    keywords: ["founder", "ceo", "ferdous", "mujaddedi", "فردوس", "مجددی", "رئیس", "بنیانگذار"],
    source_url: `${SITE}/about`,
  });

  entries.push({
    slug: "finutex-corporate-structure",
    category: "finutex_info",
    kind: "info",
    title: "Corporate structure and KAMA GROUP partnership",
    content: [
      CORPORATE_STRUCTURE.summary,
      `${CORPORATE_STRUCTURE.usEntity.name} — ${CORPORATE_STRUCTURE.usEntity.role}: ${CORPORATE_STRUCTURE.usEntity.body}`,
      `${CORPORATE_STRUCTURE.partner.name} — ${CORPORATE_STRUCTURE.partner.role} (${CORPORATE_STRUCTURE.partner.leaderTitle}: ${CORPORATE_STRUCTURE.partner.leader}): ${CORPORATE_STRUCTURE.partner.body}`,
      `Partnership date: ${PARTNERSHIP.date}. Status: ${PARTNERSHIP.agreementStatus}. ${PARTNERSHIP.agreementNote}`,
    ].join("\n"),
    keywords: ["kama", "kama group", "license", "partnership", "کاما", "جواز", "مشارکت", "لایسنس"],
    source_url: `${SITE}/legal`,
  });

  entries.push({
    slug: "finutex-brand-story",
    category: "finutex_info",
    kind: "info",
    title: "Brand history and name meaning",
    content: [
      BRAND_STORY.summary,
      `Name meaning: ${BRAND_STORY.nameMeaning.map((item: { letter: string; word: string }) => `${item.letter} = ${item.word}`).join(", ")}.`,
    ].join("\n"),
    keywords: ["ffo global service", "name", "meaning", "history", "نام", "معنی", "تاریخچه"],
    source_url: `${SITE}/about`,
  });

  entries.push({
    slug: "finutex-platform-independence",
    category: "policies",
    kind: "policy",
    title: "Independence from YouTube, Google and other platforms",
    content: [PLATFORM_DISCLAIMER, CREATOR_MISSION].join("\n"),
    keywords: ["google", "youtube", "partner", "official", "affiliated", "گوگل", "همکار رسمی", "نماینده", ...KW.youtube],
    source_url: `${SITE}/legal`,
    pinned: true,
    priority: 8,
  });

  // ── Services ──────────────────────────────────────────────────────────
  type Service = (typeof services.SERVICES)[number];
  const categoryForService = (slug: string): Category => {
    if (["software-development", "ai-automation", "api-cloud"].includes(slug)) return "software_development";
    if (["web-mobile-apps", "ecommerce", "brand-ui-ux"].includes(slug)) return "website_services";
    return "services";
  };
  const keywordsForService = (slug: string) => {
    if (slug === "ai-automation") return [...KW.ai, ...KW.software];
    if (categoryForService(slug) === "software_development") return KW.software;
    if (categoryForService(slug) === "website_services") return [...KW.website, ...KW.software];
    return KW.company;
  };

  for (const service of services.SERVICES as Service[]) {
    entries.push({
      slug: `service-${service.slug}`,
      category: categoryForService(service.slug),
      kind: "service",
      title: service.title,
      content: [
        service.summary,
        `Problem: ${service.problem}`,
        `Approach: ${service.solution}`,
        `Includes:\n${list(service.features)}`,
        `Process: ${service.process.map((step: { title: string; body: string }) => `${step.title} — ${step.body}`).join(" ")}`,
        `Who it is for:\n${list(service.whoFor)}`,
        ...service.faq.map((item: { question: string; answer: string }) => `Q: ${item.question}\nA: ${item.answer}`),
      ].join("\n"),
      keywords: [service.shortTitle.toLowerCase(), ...keywordsForService(service.slug)],
      source_url: `${SITE}/services/${service.slug}`,
    });
  }

  entries.push({
    slug: "services-overview",
    category: "services",
    kind: "service",
    title: "Overview of FINUTEX services",
    content: (services.SERVICE_CATEGORIES as { title: string; description: string; id: string }[])
      .map((group) => {
        const names = (services.SERVICES as Service[]).filter((s) => s.category === group.id).map((s) => s.title);
        return `${group.title}: ${group.description}\n${list(names)}`;
      })
      .concat([`YouTube creator services: see ${SITE}/creators-hub`, `All services: ${SITE}/services`])
      .join("\n\n"),
    keywords: ["services", "what do you do", "خدمات", "خدمتونه", ...KW.website, ...KW.software],
    source_url: `${SITE}/services`,
    priority: 5,
  });

  // ── YouTube Services ──────────────────────────────────────────────────
  for (const pkg of content.YOUTUBE_PACKAGES as readonly { id: string; title: string; price: string; summary: string; includes: readonly string[]; note: string }[]) {
    entries.push({
      slug: `youtube-package-${pkg.id}`,
      category: "youtube_services",
      kind: "pricing",
      title: `YouTube ${pkg.title} package — ${pkg.price}`,
      content: [`Price: ${pkg.price}.`, pkg.summary, `Includes:\n${list(pkg.includes)}`, `Note: ${pkg.note}`].join("\n"),
      keywords: [pkg.title.toLowerCase(), "package", "پکیج", "بسته", ...KW.youtube, ...KW.price],
      source_url: `${SITE}/creators-hub`,
    });
  }

  entries.push({
    slug: "youtube-content-rates",
    category: "youtube_services",
    kind: "pricing",
    title: "YouTube video content rates",
    content: (content.YOUTUBE_CONTENT_RATES as readonly { format: string; duration: string; price: string }[])
      .map((rate) => `${rate.format}: ${rate.price} (duration: ${rate.duration})`)
      .join("\n"),
    keywords: ["video", "shorts", "long video", "ویدیو", "ویډیو", ...KW.youtube, ...KW.price],
    source_url: `${SITE}/creators-hub`,
  });

  for (const agreement of agreements.CREATOR_AGREEMENTS as readonly { id: string; service: string; title: string; subtitle: string; summary: string; keyTerms: readonly string[]; files: { en: { href: string }; fa: { href: string } | null } }[]) {
    entries.push({
      slug: `youtube-agreement-${agreement.id}`,
      category: "youtube_services",
      kind: "policy",
      title: agreement.title,
      content: [
        `${agreement.service}: ${agreement.subtitle}.`,
        agreement.summary,
        `Key terms:\n${list(agreement.keyTerms)}`,
        `English agreement: ${SITE}${agreement.files.en.href}`,
        agreement.files.fa ? `Dari agreement: ${SITE}${agreement.files.fa.href}` : "",
        agreements.AGREEMENT_LANGUAGE_NOTE,
      ]
        .filter(Boolean)
        .join("\n"),
      keywords: ["agreement", "contract", "commission", "seo", "revenue", ...KW.youtube, ...KW.policy],
      source_url: `${SITE}/creators-hub#${agreement.id}`,
    });
  }

  // ── Pricing ───────────────────────────────────────────────────────────
  for (const tier of content.PRICING_CATEGORIES as readonly { id: string; title: string; kicker: string; price: string; summary: string; timeline: string; includes: readonly string[]; note: string }[]) {
    entries.push({
      slug: `pricing-${tier.id}`,
      category: "pricing",
      kind: "pricing",
      title: `${tier.title} plan — ${tier.price} (${tier.kicker.toLowerCase()})`,
      content: [
        `${tier.kicker}: ${tier.price}.`,
        tier.summary,
        `Timeline: ${tier.timeline}.`,
        `Includes:\n${list(tier.includes)}`,
        tier.note,
        content.PRICING_NOTE,
      ].join("\n"),
      keywords: [tier.title.toLowerCase(), "plan", "package", "پلان", ...KW.price, ...KW.company, ...KW.website],
      source_url: `${SITE}/pricing`,
    });
  }

  // Official fixed-price offers (website /build, /creators-hub and /pricing), from src/lib/catalog/offers.ts.
  const offers = await load("lib/catalog/offers.ts");
  const usd = offers.usd as (c: number) => string;
  const payNote = `Payment: only via ${(offers.PAYMENT_METHODS as { name: string }[]).map((m) => m.name).join(" or ")} to FinuTex's official number ${offers.PAYMENT_CONTACT.display}, quoting the request reference; confirm on the same number (call or WhatsApp).`;
  entries.push({
    slug: "package-lets-build",
    category: "website_services",
    kind: "pricing",
    title: "Let's BUILD — Business Website, Online Store and add-ons (fixed prices)",
    content: [
      `${offers.BUSINESS_WEBSITE.title}: ${usd(offers.BUSINESS_WEBSITE.cents)}, ${offers.BUSINESS_WEBSITE.delivery} delivery. Includes: ${offers.BUSINESS_WEBSITE.features.join("; ")}.`,
      `${offers.ONLINE_STORE.title}: ${usd(offers.ONLINE_STORE.cents)}, ${offers.ONLINE_STORE.delivery} delivery. Includes: ${offers.ONLINE_STORE.features.join("; ")}.`,
      `Online Store add-ons: ${(offers.STORE_ADDONS as { title: string; cents: number }[]).map((a) => `${a.title} +${usd(a.cents)}`).join("; ")}.`,
      `${offers.BUILD_UPFRONT_PERCENT}% of the one-time total is paid before work starts, the balance before handover. Domain, email and hosting are included for the first year.`,
      payNote,
      `Build and order: ${SITE}/build`,
    ].join("\n"),
    keywords: ["website", "store", "online store", "ecommerce", "package", "build", "stripe", "پکیج", "فروشگاه", ...KW.price, ...KW.website],
    source_url: `${SITE}/build`,
    priority: 7,
  });
  entries.push({
    slug: "package-ai-agents",
    category: "pricing",
    kind: "pricing",
    title: "Business AI Agents — Website, Telegram and WhatsApp (fixed prices)",
    content: [
      `Setup: ${(offers.AI_AGENTS as { title: string; cents: number }[]).map((a) => `${a.title} ${usd(a.cents)}`).join("; ")}. All three (All-in-One Bundle): ${usd(offers.AGENT_BUNDLE.cents)}.`,
      `Ongoing fee: ${usd(offers.AGENT_MONTHLY_CENTS)} per month per active agent, starting after delivery.`,
      `${offers.AGENT_PROCESSING} processing (for one or all agents) and ${offers.AGENT_FREE_SUPPORT} of free support.`,
      payNote,
      `Build and order: ${SITE}/build`,
    ].join("\n"),
    keywords: ["ai agent", "chatbot", "bot", "whatsapp", "telegram", "live chat", "ربات", "چت بات", "واتساپ", "تلگرام", ...KW.price, ...KW.ai],
    source_url: `${SITE}/build`,
    priority: 7,
  });
  for (const svc of offers.CREATOR_SERVICES as { code: string; title: string; titleFa: string; priceHeadline: string; priceDetail: string; summary: string; deliverables: string[]; conditions: string[] }[]) {
    entries.push({
      slug: `creator-service-${svc.code}`,
      category: "youtube_services",
      kind: "pricing",
      title: `${svc.title} (${svc.titleFa}) — ${svc.priceHeadline}`,
      content: [`${svc.title} — ${svc.priceHeadline} ${svc.priceDetail}.`, svc.summary, `Includes:\n${list(svc.deliverables)}`, `Conditions:\n${list(svc.conditions)}`, payNote, `Request: ${SITE}/creators-hub#${svc.code}`].join("\n"),
      keywords: [svc.title.toLowerCase(), "creator", "service", ...KW.price, ...KW.youtube],
      source_url: `${SITE}/creators-hub#${svc.code}`,
      priority: 7,
    });
  }
  entries.push({
    slug: "creators-hub-free-trial",
    category: "youtube_services",
    kind: "guidance",
    title: "Creators Hub tools — one free use, unlimited for clients",
    content: `Anyone can use ONE Creators Hub tool once for free (Channel Analyzer, Media Studio, Thumbnail Studio or AI Content Assistant). After that, a plan is needed: the Tools + Weekly PDF Reports subscription (${offers.TOOLS_BILLING.month.label} or ${offers.TOOLS_BILLING.week.label}) or Revenue Cashout. Active FinuTex clients use all tools free. Tools: ${SITE}/hub`,
    keywords: ["creators hub", "tools", "free trial", "analyzer", "thumbnail", "ابزار", ...KW.youtube],
    source_url: `${SITE}/hub`,
    priority: 6,
  });

  entries.push({
    slug: "pricing-general-rules",
    category: "pricing",
    kind: "guidance",
    title: "How FINUTEX quotes prices",
    content: [
      content.PRICING_NOTE,
      ...(faq.FAQ_ITEMS as { category: string; question: string; answer: string }[])
        .filter((item) => item.category === "Pricing" && item.question !== "What if I don’t like the final work?")
        .map((item) => `Q: ${item.question}\nA: ${item.answer}`),
      `Pricing page: ${SITE}/pricing`,
    ].join("\n"),
    keywords: KW.price,
    source_url: `${SITE}/pricing`,
    priority: 6,
  });

  // ── Policies ──────────────────────────────────────────────────────────
  entries.push({
    slug: "policy-payment-refund-redo",
    category: "policies",
    kind: "policy",
    title: "Payment, refund and redo policy (project work)",
    content: [
      `Policy last updated: ${policies.POLICY_UPDATED}.`,
      `Payment: ${policies.PAYMENT_TERMS.summary}`,
      `Refund: ${policies.REFUND_POLICY.summary}`,
      `Redo: ${policies.REDO_POLICY.summary}`,
      "YouTube creator services are covered by their signed creator agreements instead of this project payment policy.",
      `Full policy: ${SITE}/policies`,
    ].join("\n"),
    keywords: ["payment", "upfront", "65%", "redo", "پرداخت", "پیش پرداخت", ...KW.policy],
    source_url: `${SITE}/policies`,
  });

  entries.push({
    slug: "policy-legal-pages",
    category: "policies",
    kind: "link",
    title: "Legal pages and official documents",
    content: [
      `Legal: ${SITE}/legal`,
      `Policies: ${SITE}/policies`,
      `Privacy policy: ${SITE}/privacy-policy`,
      `Terms of service: ${SITE}/terms-of-service`,
      `Cookie policy: ${SITE}/cookie-policy`,
    ].join("\n"),
    keywords: ["privacy", "terms", "legal", "حریم خصوصی", "شرایط", "قانونی", ...KW.policy],
    source_url: `${SITE}/legal`,
  });

  // ── FAQ ───────────────────────────────────────────────────────────────
  for (const item of faq.FAQ_ITEMS as { id: string; category: string; question: string; answer: string }[]) {
    entries.push({
      slug: `faq-${item.id}`,
      category: "faq",
      kind: "faq",
      title: item.question,
      content: item.answer,
      keywords: [item.category.toLowerCase(), "سوال", "پوښتنه"],
      source_url: `${SITE}/faq`,
    });
  }

  // ── Customer Support & links ──────────────────────────────────────────
  entries.push({
    slug: "community-telegram",
    category: "customer_support",
    kind: "info",
    title: community.COMMUNITY.title,
    content: [
      `${community.COMMUNITY.subtitle}`,
      community.COMMUNITY.description,
      community.COMMUNITY.supporting,
      `Topics:\n${list(community.COMMUNITY.topics.map((topic: { label: string }) => topic.label))}`,
      `Launched: ${community.COMMUNITY_LAUNCH.date}.`,
      `Telegram channel: ${community.COMMUNITY_TELEGRAM_URL}`,
      `Community page: ${community.COMMUNITY_SHARE_URL}`,
    ].join("\n"),
    keywords: KW.community,
    source_url: community.COMMUNITY_SHARE_URL,
  });

  entries.push({
    slug: "how-to-get-started",
    category: "customer_support",
    kind: "guidance",
    title: "How a new client gets started",
    content: [
      `Process: ${(content.PROCESS_STEPS as readonly { title: string; body: string }[]).map((step) => `${step.title} — ${step.body}`).join(" ")}`,
      `Get started form: ${SITE}/get-started`,
      `Contact form: ${SITE}/contact`,
      `How it works: ${SITE}/how-it-works`,
    ].join("\n"),
    keywords: ["start", "begin", "order", "شروع", "سفارش", "پیل"],
    source_url: `${SITE}/how-it-works`,
  });

  entries.push({
    slug: "website-links",
    category: "customer_support",
    kind: "link",
    title: "Main FINUTEX website pages",
    content: [
      `Home: ${SITE}`,
      `Solutions / services: ${SITE}/services`,
      `How it works: ${SITE}/how-it-works`,
      `Work / success stories: ${SITE}/success-stories`,
      `About: ${SITE}/about`,
      `Pricing: ${SITE}/pricing`,
      `Let's BUILD — website, online store and AI agent builder: ${SITE}/build`,
      `Creators Hub tools (one free use): ${SITE}/hub`,
      `Creators Hub (YouTube services): ${SITE}/creators-hub`,
      `FAQ: ${SITE}/faq`,
      `Contact: ${SITE}/contact`,
      `Get started: ${SITE}/get-started`,
    ].join("\n"),
    keywords: ["link", "page", "لینک", "صفحه", ...KW.website],
    source_url: SITE,
  });

  // Validate and write.
  const slugs = new Set<string>();
  for (const entry of entries) {
    if (slugs.has(entry.slug)) throw new Error(`Duplicate slug ${entry.slug}`);
    slugs.add(entry.slug);
    entry.keywords = [...new Set(entry.keywords.map((k) => k.trim()).filter(Boolean))];
  }

  const out = resolve("db/seed/knowledge.json");
  mkdirSync(resolve("db/seed"), { recursive: true });
  writeFileSync(
    out,
    JSON.stringify({ source: SITE, generatedFrom: "ffoonline/finutex website data files", entries }, null, 2) + "\n",
  );
  console.log(`Wrote ${entries.length} knowledge entries to ${out}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
