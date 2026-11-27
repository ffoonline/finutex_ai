import { Globe, MessageCircle, Send } from "lucide-react";
import { cn } from "@/lib/cn";

const STYLES = {
  telegram: { label: "Telegram", Icon: Send, className: "border-brand/25 bg-accent-soft text-accent-ink" },
  whatsapp: { label: "WhatsApp", Icon: MessageCircle, className: "border-success/25 bg-success-soft text-success" },
  website: { label: "Website", Icon: Globe, className: "border-primary/20 bg-muted text-foreground" },
} as const;

export function PlatformBadge({ platform, className, compact = false }: { platform: string; className?: string; compact?: boolean }) {
  const style = STYLES[platform as keyof typeof STYLES] ?? STYLES.website;
  const Icon = style.Icon;
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full border px-2 text-[11px] font-medium", style.className, className)} title={style.label}>
      <Icon className="size-3" aria-hidden />
      {compact ? <span className="sr-only">{style.label}</span> : style.label}
    </span>
  );
}
