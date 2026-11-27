"use client";

import { useActionState } from "react";
import { RefreshCw } from "lucide-react";
import { reindexKnowledgeAction, type ActionState } from "@/app/agent-admin/actions";
import { initialActionState } from "@/lib/action-state";
import { Button } from "@/components/ui/button";

export function ReindexButton() {
  const [state, action, pending] = useActionState<ActionState>(reindexKnowledgeAction, initialActionState);
  return (
    <form action={action} className="flex items-center gap-2">
      {state.error || state.message ? (
        <span role="status" className={state.error ? "max-w-64 text-xs text-destructive" : "text-xs text-success"}>{state.error ?? state.message}</span>
      ) : null}
      <Button type="submit" variant="outline" disabled={pending}><RefreshCw className={pending ? "animate-spin" : undefined} /> {pending ? "Indexing…" : "Re-index knowledge"}</Button>
    </form>
  );
}
