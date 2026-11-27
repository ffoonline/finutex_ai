"use client";

import { useActionState, useState } from "react";
import { Check, Copy, PlugZap, Webhook } from "lucide-react";
import { registerTelegramWebhookAction, testIntegrationAction, type ActionState } from "@/app/agent-admin/actions";
import { initialActionState } from "@/lib/action-state";
import { Button } from "@/components/ui/button";

function Result({ state }: { state: ActionState }) {
  if (!state.error && !state.message) return null;
  return <p role="status" className={`text-xs leading-5 ${state.error ? "text-destructive" : "text-success"}`}>{state.error ?? state.message}</p>;
}

export function TestButton({ integration, disabled }: { integration: string; disabled?: boolean }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(testIntegrationAction, initialActionState);
  return (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="integration" value={integration} />
      <Button type="submit" variant="outline" size="sm" disabled={pending || disabled} className="justify-self-start">
        <PlugZap /> {pending ? "Testing…" : disabled ? "Add credentials to test" : "Test connection"}
      </Button>
      <Result state={state} />
    </form>
  );
}

export function TelegramWebhookButton({ disabled }: { disabled?: boolean }) {
  const [state, action, pending] = useActionState<ActionState>(registerTelegramWebhookAction, initialActionState);
  return (
    <form action={action} className="grid gap-2">
      <Button type="submit" size="sm" disabled={pending || disabled} className="justify-self-start"><Webhook /> {pending ? "Registering…" : "Register webhook with Telegram"}</Button>
      <Result state={state} />
    </form>
  );
}

export function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="grid gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5">
        <code className="min-w-0 flex-1 truncate text-[12px]">{value}</code>
        <button
          type="button"
          className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label={`Copy ${label}`}
          onClick={async () => {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        </button>
      </div>
    </div>
  );
}
