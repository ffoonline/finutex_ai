export type Platform = "telegram" | "whatsapp" | "website";
export const PLATFORM_LABEL: Record<Platform, string> = { telegram: "Telegram", whatsapp: "WhatsApp", website: "Website chat" };
export type ConversationStatus = "open" | "needs_human" | "resolved";
export type MessageSender = "customer" | "ai" | "admin" | "system";
export type DeliveryStatus = "received" | "pending" | "sent" | "delivered" | "read" | "failed" | "skipped";
export type LanguageCode = "en" | "fa" | "ps" | "other";

export const KNOWLEDGE_CATEGORIES = [
  { id: "finutex_info", label: "FINUTEX Information" },
  { id: "services", label: "Services" },
  { id: "youtube_services", label: "YouTube Services" },
  { id: "website_services", label: "Website Services" },
  { id: "software_development", label: "Software & Development" },
  { id: "faq", label: "Frequently Asked Questions" },
  { id: "pricing", label: "Pricing" },
  { id: "policies", label: "Policies" },
  { id: "customer_support", label: "Customer Support" },
  { id: "custom", label: "Custom Knowledge" },
] as const;
export type KnowledgeCategory = (typeof KNOWLEDGE_CATEGORIES)[number]["id"];

export const KNOWLEDGE_KINDS = [
  { id: "info", label: "Business information" },
  { id: "faq", label: "FAQ" },
  { id: "service", label: "Service description" },
  { id: "pricing", label: "Pricing information" },
  { id: "policy", label: "Policy" },
  { id: "link", label: "Website links" },
  { id: "instruction", label: "Instruction" },
  { id: "guidance", label: "Response guidance" },
] as const;
export type KnowledgeKind = (typeof KNOWLEDGE_KINDS)[number]["id"];

export const ESCALATION_REASONS = [
  { id: "customer_requested_human", label: "Customer asked for a human" },
  { id: "complaint", label: "Complaint" },
  { id: "billing_dispute", label: "Payment or billing dispute" },
  { id: "low_confidence", label: "AI could not answer confidently" },
  { id: "legal_or_sensitive", label: "Legal or sensitive issue" },
  { id: "quotation_request", label: "Quotation needs human assessment" },
  { id: "technical_or_account_issue", label: "Technical or account issue" },
  { id: "validation_blocked", label: "Reply blocked by safety checks" },
  { id: "ai_error", label: "AI provider error" },
] as const;
export type EscalationReason = (typeof ESCALATION_REASONS)[number]["id"];

export const CUSTOMER_INTENTS = [
  { id: "business_owner", label: "Business owner" },
  { id: "website_owner", label: "Website owner" },
  { id: "youtube_creator", label: "YouTube creator" },
  { id: "software_client", label: "Software-development client" },
  { id: "existing_customer", label: "Existing customer" },
  { id: "general_question", label: "General question" },
  { id: "job_or_income_seeker", label: "Job / online-income request" },
  { id: "other", label: "Other" },
] as const;
export type CustomerIntent = (typeof CUSTOMER_INTENTS)[number]["id"];

export type KnowledgeEntry = {
  id: string;
  slug: string | null;
  category: KnowledgeCategory;
  kind: KnowledgeKind;
  title: string;
  content: string;
  keywords: string[];
  language: "any" | "en" | "fa" | "ps";
  source_url: string | null;
  is_active: boolean;
  pinned: boolean;
  priority: number;
  embedded_at: Date | null;
  updated_at: Date;
  created_at: Date;
};

export type AiConfig = {
  master_instruction: string;
  personality: string;
  tone: string;
  languages: string[];
  response_length: string;
  business_rules: string;
  restricted_topics: string;
  escalation_rules: string;
  custom_instructions: string;
  greeting_message: string;
  pause_on_escalation: boolean;
  max_history: number;
  updated_at: Date;
};

export type Conversation = {
  id: string;
  platform: Platform;
  external_chat_id: string;
  customer_name: string | null;
  customer_handle: string | null;
  language: string | null;
  intent: string | null;
  status: ConversationStatus;
  ai_paused: boolean;
  human_takeover: boolean;
  takeover_by: string | null;
  unread_count: number;
  last_message_at: Date;
  last_inbound_at: Date | null;
  last_message_preview: string | null;
  created_at: Date;
  customer_email: string | null;
  tags: string[];
  summary: string | null;
  summary_at: Date | null;
  rating: number | null;
  rating_comment: string | null;
  rated_at: Date | null;
};

/** Fixed vocabulary for automatic tags; admins can add any tag by hand. */
export const SUGGESTED_TAGS = ["youtube", "website", "software", "ai-automation", "ecommerce", "llc", "banking", "pricing", "billing", "complaint", "technical", "job-request", "partnership", "other"] as const;

export type Message = {
  id: string;
  conversation_id: string;
  direction: "inbound" | "outbound";
  sender: MessageSender;
  content: string;
  content_type: "text" | "unsupported" | "template" | "notice";
  external_id: string | null;
  delivery_status: DeliveryStatus;
  error: string | null;
  admin_id: string | null;
  metadata: Record<string, unknown>;
  created_at: Date;
};

export function categoryLabel(id: string) {
  return KNOWLEDGE_CATEGORIES.find((c) => c.id === id)?.label ?? id;
}
export function kindLabel(id: string) {
  return KNOWLEDGE_KINDS.find((c) => c.id === id)?.label ?? id;
}
export function reasonLabel(id: string) {
  return ESCALATION_REASONS.find((c) => c.id === id)?.label ?? id;
}
export function intentLabel(id: string | null) {
  if (!id) return "—";
  return CUSTOMER_INTENTS.find((c) => c.id === id)?.label ?? id;
}
