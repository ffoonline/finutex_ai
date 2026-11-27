"use client";

import { useActionState } from "react";
import { Save } from "lucide-react";
import { saveKnowledgeAction, type ActionState } from "@/app/agent-admin/actions";
import { initialActionState } from "@/lib/action-state";
import { KNOWLEDGE_CATEGORIES, KNOWLEDGE_KINDS, type KnowledgeEntry } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/panel";

export function KnowledgeForm({ entry, saved }: { entry?: Pick<KnowledgeEntry, "id" | "category" | "kind" | "title" | "content" | "keywords" | "language" | "source_url" | "is_active" | "pinned" | "priority">; saved?: boolean }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveKnowledgeAction, initialActionState);
  return (
    <form action={action} className="grid gap-5">
      {entry ? <input type="hidden" name="id" value={entry.id} /> : null}
      {state.error ? <Notice tone="danger">{state.error}</Notice> : state.message ? <Notice tone="success">{state.message}</Notice> : saved ? <Notice tone="success">Entry created.</Notice> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" htmlFor="category">
          <Select id="category" name="category" defaultValue={entry?.category ?? "custom"}>
            {KNOWLEDGE_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </Select>
        </Field>
        <Field label="Type" htmlFor="kind" hint="“Instruction” and “Response guidance” entries tell the AI how to answer a topic.">
          <Select id="kind" name="kind" defaultValue={entry?.kind ?? "info"}>
            {KNOWLEDGE_KINDS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </Select>
        </Field>
      </div>

      <Field label="Title" htmlFor="title" hint="A clear question or topic name — it carries the most weight in search.">
        <Input id="title" name="title" required maxLength={200} defaultValue={entry?.title} dir="auto" />
      </Field>

      <Field label="Content" htmlFor="content" hint="Write facts exactly as the AI may state them. Prices and percentages here are the only ones the AI is allowed to quote.">
        <Textarea id="content" name="content" required maxLength={20000} rows={12} defaultValue={entry?.content} dir="auto" className="font-[450]" />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Search keywords" htmlFor="keywords" hint="Comma-separated. Add Dari and Pashto words customers use, e.g. قیمت, بیه, یوتیوب.">
          <Input id="keywords" name="keywords" defaultValue={entry?.keywords.join(", ")} dir="auto" />
        </Field>
        <Field label="Website link" htmlFor="source_url" hint="The finutex.com page the AI can share for this topic.">
          <Input id="source_url" name="source_url" type="url" placeholder="https://www.finutex.com/…" defaultValue={entry?.source_url ?? ""} />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_160px]">
        <Field label="Language of this entry" htmlFor="language">
          <Select id="language" name="language" defaultValue={entry?.language ?? "any"}>
            <option value="any">Any / English</option>
            <option value="en">English</option>
            <option value="fa">Dari</option>
            <option value="ps">Pashto</option>
          </Select>
        </Field>
        <div />
        <Field label="Priority (0–10)" htmlFor="priority">
          <Input id="priority" name="priority" type="number" min={0} max={10} defaultValue={entry?.priority ?? 0} />
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Checkbox name="is_active" defaultChecked={entry?.is_active ?? true} label="Active" description="Inactive entries are never given to the AI." />
        <Checkbox name="pinned" defaultChecked={entry?.pinned ?? false} label="Always include" description="Pinned entries are added to every answer (use for core company facts)." />
      </div>

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={pending}><Save /> {pending ? "Saving…" : entry ? "Save changes" : "Create entry"}</Button>
      </div>
    </form>
  );
}
