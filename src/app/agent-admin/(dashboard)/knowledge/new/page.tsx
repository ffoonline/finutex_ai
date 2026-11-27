import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { PageHeader } from "@/components/admin/page-header";
import { Panel, PanelBody } from "@/components/ui/panel";
import { KnowledgeForm } from "../knowledge-form";

export const metadata: Metadata = { title: "New knowledge entry" };

export default async function NewKnowledgePage() {
  await requireAdmin();
  return (
    <>
      <Link href="/agent-admin/knowledge" className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" /> Knowledge base</Link>
      <PageHeader eyebrow="Knowledge" title="New entry" />
      <Panel className="max-w-3xl"><PanelBody className="py-6"><KnowledgeForm /></PanelBody></Panel>
    </>
  );
}
