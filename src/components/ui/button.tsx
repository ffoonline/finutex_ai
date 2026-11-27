import * as React from "react";
import { cn } from "@/lib/cn";

const variants = {
  primary: "border-primary bg-primary text-primary-foreground hover:bg-primary-hover hover:border-primary-hover [&_svg]:text-on-primary-accent",
  secondary: "border-secondary-brand bg-secondary-brand text-white hover:bg-secondary-brand-hover hover:border-secondary-brand-hover",
  outline: "border-primary/80 bg-surface text-primary hover:border-brand hover:bg-accent-soft [&_svg]:text-accent-ink",
  ghost: "border-transparent bg-transparent text-foreground hover:bg-muted [&_svg]:text-muted-foreground",
  danger: "border-destructive/30 bg-destructive-soft text-destructive hover:border-destructive/60",
} as const;

const sizes = {
  sm: "h-8 gap-1.5 px-3 text-[13px] [&_svg]:size-3.5",
  md: "h-9 gap-2 px-4 text-sm [&_svg]:size-4",
  lg: "h-11 gap-2 px-5 text-sm font-semibold [&_svg]:size-4",
  icon: "size-9 [&_svg]:size-4",
} as const;

export type ButtonProps = React.ComponentProps<"button"> & { variant?: keyof typeof variants; size?: keyof typeof sizes };

export function buttonClass(variant: keyof typeof variants = "primary", size: keyof typeof sizes = "md", className?: string) {
  return cn(
    "inline-flex shrink-0 items-center justify-center rounded-full border font-medium whitespace-nowrap transition-colors select-none",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0",
    variants[variant],
    sizes[size],
    className,
  );
}

export function Button({ className, variant = "primary", size = "md", type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}
