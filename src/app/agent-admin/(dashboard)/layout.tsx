import { LogOut } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { logoutAction } from "@/app/agent-admin/auth-actions";
import { MobileNav, Sidebar } from "@/components/admin/nav";
import { sql } from "@/lib/db";

async function attentionCounts() {
  try {
    const [row] = await sql<{ conversations: number; escalations: number }[]>`
      select (select count(*)::int from conversations where status = 'needs_human') as conversations,
             (select count(*)::int from escalations where status <> 'resolved') as escalations`;
    return row;
  } catch {
    return { conversations: 0, escalations: 0 };
  }
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();
  const counts = await attentionCounts();
  const footer = (
    <div className="flex items-center gap-2 px-1.5">
      <div className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-[12px] font-semibold text-primary-foreground uppercase">{session.email.slice(0, 1)}</div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium">{session.email}</p>
        <p className="text-[11px] text-muted-foreground">Administrator</p>
      </div>
      <form action={logoutAction}>
        <button type="submit" className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Sign out" title="Sign out">
          <LogOut className="size-4" />
        </button>
      </form>
    </div>
  );
  return (
    <div className="flex min-h-screen">
      <Sidebar counts={counts} footer={footer} />
      <div className="min-w-0 flex-1">
        <MobileNav counts={counts} footer={footer} />
        <main className="mx-auto w-full max-w-[1240px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9">{children}</main>
      </div>
    </div>
  );
}
