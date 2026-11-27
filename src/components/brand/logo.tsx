import Image from "next/image";
import { cn } from "@/lib/cn";

/** The FinuTex mark + wordmark, identical to the public website's BrandLogo. */
export function BrandLogo({ className, size = "default", inverted = false }: { className?: string; size?: "default" | "large"; inverted?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <Image
        src={inverted ? "/brand/finutex-logo-v3-transparent-dark.png" : "/brand/finutex-logo-v3-transparent.png"}
        alt=""
        width={800}
        height={800}
        priority
        className={size === "large" ? "size-12" : "size-9"}
      />
      <span className={cn("font-serif leading-none font-semibold tracking-[-0.035em]", size === "large" ? "text-3xl" : "text-[17px]", inverted ? "text-white" : "text-foreground")}>
        Finu<span className={inverted ? "text-palette-cyan-light" : "text-brand"}>T</span>ex
      </span>
    </span>
  );
}
