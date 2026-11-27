"use client";

import { useActionState, useEffect, useRef } from "react";
import { SendHorizontal } from "lucide-react";
import { replyAction, sendTemplateAction, type ActionState } from "@/app/agent-admin/actions";
import { initialActionState } from "@/lib/action-state";
import { PLATFORM_LABEL, type Platform } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/panel";

export function Composer({ conversationId, platform, windowOpen }: { conversationId: string; platform: Platform; windowOpen: boolean }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(replyAction, initialActionState);
  const [tplState, tplAction, tplPending] = useActionState<ActionState, FormData>(sendTemplateAction, initialActionState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  if (!windowOpen) {
    return (
      <div className="grid gap-3">
        <Notice tone="warning" title="WhatsApp 24-hour window is closed">
          The customer last wrote more than 24 hours ago. Meta only allows an approved message template until they reply again.
        </Notice>
        <form action={tplAction} className="grid gap-3 sm:grid-cols-[1fr_160px_auto] sm:items-end">
          <input type="hidden" name="conversationId" value={conversationId} />
          <Field label="Approved template name" htmlFor="template"><Input id="template" name="template" placeholder="e.g. support_follow_up" required /></Field>
          <Field label="Language code" htmlFor="language"><Input id="language" name="language" defaultValue="en_US" required /></Field>
          <Button type="submit" disabled={tplPending}>{tplPending ? "Sending…" : "Send template"}</Button>
        </form>
        {tplState.error ? <Notice tone="danger">{tplState.error}</Notice> : tplState.message ? <Notice tone="success">{tplState.message}</Notice> : null}
      </div>
    );
  }

  return (
    <form
      ref={formRef}
      action={action}
      className="grid gap-2"
      onKeyDown={(event) => {
        if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) formRef.current?.requestSubmit();
      }}
    >
      <input type="hidden" name="conversationId" value={conversationId} />
      <label htmlFor="reply" className="sr-only">Reply as FINUTEX team</label>
      <Textarea id="reply" name="text" required maxLength={4000} rows={3} dir="auto" placeholder={`Reply on ${PLATFORM_LABEL[platform]} as the FINUTEX team…`} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {state.error ? <span className="text-destructive">{state.error}</span> : state.message ? <span className="text-success">{state.message}</span> : "Ctrl/⌘ + Enter to send"}
        </p>
        <Button type="submit" disabled={pending}><SendHorizontal /> {pending ? "Sending…" : "Send reply"}</Button>
      </div>
    </form>
  );
}
