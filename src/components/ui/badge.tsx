import * as React from "react";
import { cn } from "@/lib/cn";

const tones = {
  neutral: "border-border bg-muted text-muted-foreground",
  blue: "border-brand/20 bg-accent-soft text-accent-ink",
  navy: "border-primary bg-primary text-primary-foreground",
  success: "border-success/20 bg-success-soft text-success",
  warning: "border-warning/25 bg-warning-soft text-warning",
  danger: "border-destructive/25 bg-destructive-soft text-destructive",
  outline: "border-border bg-surface text-foreground",
} as const;

export type BadgeTone = keyof typeof tones;

export function Badge({ tone = "neutral", className, ...props }: React.ComponentProps<"span"> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn("inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium whitespace-nowrap [&_svg]:size-3", tones[tone], className)}
      {...props}
    />
  );
}

export function Dot({ tone = "neutral", pulse = false }: { tone?: "neutral" | "success" | "warning" | "danger" | "blue"; pulse?: boolean }) {
  const color = { neutral: "bg-muted-foreground/50", success: "bg-success", warning: "bg-warning", danger: "bg-destructive", blue: "bg-cyan" }[tone];
  return <span aria-hidden className={cn("inline-block size-2 rounded-full", color, pulse && "live-dot")} />;
}
