"use client";

import { useActionState } from "react";
import { Save } from "lucide-react";
import { saveConfigAction, type ActionState } from "@/app/agent-admin/actions";
import { initialActionState } from "@/lib/action-state";
import type { AiConfig } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/panel";

export function InstructionsForm({ config }: { config: AiConfig }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveConfigAction, initialActionState);
  return (
    <form action={action} className="grid gap-5">
      {state.error ? <Notice tone="danger">{state.error}</Notice> : state.message ? <Notice tone="success">{state.message}</Notice> : null}
      <Field label="Master instruction" htmlFor="master_instruction" hint="The agent's core job, in a few sentences.">
        <Textarea id="master_instruction" name="master_instruction" rows={5} defaultValue={config.master_instruction} required />
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="AI personality" htmlFor="personality"><Textarea id="personality" name="personality" rows={3} defaultValue={config.personality} /></Field>
        <Field label="Tone of voice" htmlFor="tone"><Textarea id="tone" name="tone" rows={3} defaultValue={config.tone} /></Field>
      </div>
      <div className="grid gap-4 md:grid-cols-[1fr_1fr]">
        <Field label="Languages" htmlFor="languages" hint="Comma-separated. The agent always replies in the customer's language.">
          <Input id="languages" name="languages" defaultValue={config.languages.join(", ")} required />
        </Field>
        <Field label="Conversation memory (messages)" htmlFor="max_history" hint="How many recent messages the AI reads (2–50).">
          <Input id="max_history" name="max_history" type="number" min={2} max={50} defaultValue={config.max_history} />
        </Field>
      </div>
      <Field label="Response length" htmlFor="response_length"><Textarea id="response_length" name="response_length" rows={2} defaultValue={config.response_length} /></Field>
      <Field label="Business rules" htmlFor="business_rules" hint="Who FINUTEX serves, what not to promise, how to treat job or income requests."><Textarea id="business_rules" name="business_rules" rows={9} defaultValue={config.business_rules} /></Field>
      <Field label="Restricted topics" htmlFor="restricted_topics"><Textarea id="restricted_topics" name="restricted_topics" rows={5} defaultValue={config.restricted_topics} /></Field>
      <Field label="Escalation rules" htmlFor="escalation_rules" hint="When the AI must hand the conversation to a person."><Textarea id="escalation_rules" name="escalation_rules" rows={8} defaultValue={config.escalation_rules} /></Field>
      <Field label="Custom instructions" htmlFor="custom_instructions" hint="Anything else — seasonal notes, campaign rules, wording to prefer."><Textarea id="custom_instructions" name="custom_instructions" rows={4} defaultValue={config.custom_instructions} /></Field>
      <Field label="Telegram /start greeting" htmlFor="greeting_message" hint="Sent when someone opens the bot. Leave empty to let the AI greet."><Textarea id="greeting_message" name="greeting_message" rows={2} defaultValue={config.greeting_message} dir="auto" /></Field>
      <Checkbox name="pause_on_escalation" defaultChecked={config.pause_on_escalation} label="Pause the AI after it escalates" description="Recommended: the AI stops replying in that conversation until a team member resumes it." />
      <div className="flex justify-end"><Button type="submit" size="lg" disabled={pending}><Save /> {pending ? "Saving…" : "Save instructions"}</Button></div>
    </form>
  );
}
