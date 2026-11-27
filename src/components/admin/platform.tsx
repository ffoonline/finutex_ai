import { MessageCircle, Send } from "lucide-react";
import { cn } from "@/lib/cn";

export function PlatformBadge({ platform, className, compact = false }: { platform: string; className?: string; compact?: boolean }) {
  const isTelegram = platform === "telegram";
  const Icon = isTelegram ? Send : MessageCircle;
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full border px-2 text-[11px] font-medium",
        isTelegram ? "border-brand/25 bg-accent-soft text-accent-ink" : "border-success/25 bg-success-soft text-success",
        className,
      )}
      title={isTelegram ? "Telegram" : "WhatsApp"}
    >
      <Icon className="size-3" aria-hidden />
      {compact ? <span className="sr-only">{isTelegram ? "Telegram" : "WhatsApp"}</span> : isTelegram ? "Telegram" : "WhatsApp"}
    </span>
  );
}
