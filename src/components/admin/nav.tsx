"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BookOpen, FlaskConical, LayoutDashboard, LifeBuoy, Menu, MessagesSquare, Plug, ScrollText, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { BrandLogo } from "@/components/brand/logo";

const ITEMS = [
  { href: "/agent-admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/agent-admin/conversations", label: "Conversations", icon: MessagesSquare, badge: "conversations" as const },
  { href: "/agent-admin/escalations", label: "Human assistance", icon: LifeBuoy, badge: "escalations" as const },
  { href: "/agent-admin/knowledge", label: "Knowledge base", icon: BookOpen },
  { href: "/agent-admin/instructions", label: "AI instructions", icon: Sparkles },
  { href: "/agent-admin/integrations", label: "Integrations", icon: Plug },
  { href: "/agent-admin/test-console", label: "Test console", icon: FlaskConical },
  { href: "/agent-admin/activity", label: "Activity log", icon: ScrollText },
];

type Counts = { conversations: number; escalations: number };

function NavList({ counts, onNavigate }: { counts: Counts; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="grid gap-0.5">
      {ITEMS.map((item) => {
        const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const count = item.badge ? counts[item.badge] : 0;
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className="nav-link flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] text-foreground/80 transition-colors hover:bg-muted hover:text-foreground"
          >
            <Icon className="size-4 text-muted-foreground" aria-hidden />
            <span className="flex-1">{item.label}</span>
            {count > 0 ? (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground" aria-label={`${count} need attention`}>
                {count > 99 ? "99+" : count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

export function Sidebar({ counts, footer }: { counts: Counts; footer: React.ReactNode }) {
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border bg-surface/70 px-3 py-4 backdrop-blur lg:flex">
      <Link href="/agent-admin" className="mb-1 flex items-center gap-2 px-2 py-1" aria-label="FINUTEX Agent home">
        <BrandLogo />
      </Link>
      <p className="eyebrow mb-5 px-2.5">AI Business Agent</p>
      <NavList counts={counts} />
      <div className="mt-auto border-t border-border pt-3">{footer}</div>
    </aside>
  );
}

export function MobileNav({ counts, footer }: { counts: Counts; footer: React.ReactNode }) {
  // Closing happens in the link's onNavigate handler, so no effect is needed on route change.
  const [open, setOpen] = useState(false);
  return (
    <div className="lg:hidden">
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur">
        <Link href="/agent-admin" aria-label="FINUTEX Agent home"><BrandLogo /></Link>
        <button type="button" onClick={() => setOpen(true)} className="grid size-10 place-items-center rounded-full border border-border bg-surface" aria-label="Open menu" aria-expanded={open}>
          <Menu className="size-4" />
        </button>
      </div>
      <div className={cn("fixed inset-0 z-40 transition", open ? "visible" : "invisible")} aria-hidden={!open}>
        <div className={cn("absolute inset-0 bg-primary/30 transition-opacity", open ? "opacity-100" : "opacity-0")} onClick={() => setOpen(false)} />
        <div className={cn("absolute inset-y-0 left-0 flex w-72 flex-col bg-surface px-3 py-4 shadow-xl transition-transform", open ? "translate-x-0" : "-translate-x-full")}>
          <div className="mb-5 flex items-center justify-between px-2">
            <BrandLogo />
            <button type="button" onClick={() => setOpen(false)} className="grid size-9 place-items-center rounded-full hover:bg-muted" aria-label="Close menu">
              <X className="size-4" />
            </button>
          </div>
          <NavList counts={counts} onNavigate={() => setOpen(false)} />
          <div className="mt-auto border-t border-border pt-3">{footer}</div>
        </div>
      </div>
    </div>
  );
}
