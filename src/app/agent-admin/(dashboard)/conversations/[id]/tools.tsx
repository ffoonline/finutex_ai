"use client";

import { useActionState } from "react";
import { Sparkles, Tags } from "lucide-react";
import { saveTagsAction, summarizeAction, type ActionState } from "@/app/agent-admin/actions";
import { initialActionState } from "@/lib/action-state";
import { SUGGESTED_TAGS } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

function Status({ state }: { state: ActionState }) {
  if (!state.error && !state.message) return null;
  return <p role="status" className={`text-xs ${state.error ? "text-destructive" : "text-success"}`}>{state.error ?? state.message}</p>;
}

export function SummarizeButton({ conversationId, hasSummary }: { conversationId: string; hasSummary: boolean }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(summarizeAction, initialActionState);
  return (
    <form action={action} className="grid gap-1.5">
      <input type="hidden" name="conversationId" value={conversationId} />
      <Button type="submit" variant="outline" size="sm" disabled={pending} className="justify-self-start">
        <Sparkles /> {pending ? "Summarising…" : hasSummary ? "Refresh summary" : "Summarise conversation"}
      </Button>
      <Status state={state} />
    </form>
  );
}

export function TagsForm({ conversationId, tags }: { conversationId: string; tags: string[] }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveTagsAction, initialActionState);
  return (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="conversationId" value={conversationId} />
      <label htmlFor="tags" className="sr-only">Tags</label>
      <Input id="tags" name="tags" defaultValue={tags.join(", ")} placeholder="e.g. youtube, pricing" list="tag-suggestions" />
      <datalist id="tag-suggestions">
        {SUGGESTED_TAGS.map((tag) => <option key={tag} value={tag} />)}
      </datalist>
      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" variant="outline" disabled={pending}><Tags /> {pending ? "Saving…" : "Save tags"}</Button>
        <Status state={state} />
      </div>
    </form>
  );
}
