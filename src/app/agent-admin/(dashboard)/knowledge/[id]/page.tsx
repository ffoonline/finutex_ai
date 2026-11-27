import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { getKnowledge } from "@/lib/repo/knowledge";
import { deleteKnowledgeAction } from "@/app/agent-admin/actions";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/admin/page-header";
import { SubmitButton } from "@/components/admin/submit-button";
import { Panel, PanelBody } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { KnowledgeForm } from "../knowledge-form";

export const metadata: Metadata = { title: "Edit knowledge entry" };

export default async function EditKnowledgePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const entry = await getKnowledge(id);
  if (!entry) notFound();
  const { saved } = await searchParams;

  return (
    <>
      <Link href="/agent-admin/knowledge" className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" /> Knowledge base</Link>
      <PageHeader
        eyebrow="Knowledge"
        title={entry.title}
        description={<span className="flex flex-wrap items-center gap-2">Updated {formatDateTime(entry.updated_at)} {entry.slug ? <Badge tone="outline">from finutex.com</Badge> : null} {entry.embedded_at ? <Badge tone="success">Semantic-indexed</Badge> : <Badge>Keyword only</Badge>}</span>}
        actions={
          <form action={deleteKnowledgeAction}>
            <input type="hidden" name="id" value={entry.id} />
            <SubmitButton variant="danger" confirm="Delete this knowledge entry? The AI will no longer use it."><Trash2 /> Delete</SubmitButton>
          </form>
        }
      />
      <Panel className="max-w-3xl"><PanelBody className="py-6"><KnowledgeForm entry={entry} saved={saved === "1"} /></PanelBody></Panel>
    </>
  );
}
