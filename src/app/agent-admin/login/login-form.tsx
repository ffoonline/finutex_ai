"use client";

import { useActionState } from "react";
import { LogIn } from "lucide-react";
import { loginAction, type LoginState } from "@/app/agent-admin/auth-actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/panel";

export function LoginForm({ next, configProblem }: { next: string; configProblem: string | null }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, { error: null });

  return (
    <form action={action} className="grid gap-4" noValidate>
      {configProblem ? (
        <Notice tone="warning" title="Admin login is not configured yet">
          {configProblem} Set the variables in <code>.env.local</code> or in Vercel, then redeploy.
        </Notice>
      ) : null}
      {state.error ? <Notice tone="danger">{state.error}</Notice> : null}
      <input type="hidden" name="next" value={next} />
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="username" required maxLength={200} disabled={Boolean(configProblem)} />
      </Field>
      <Field label="Password" htmlFor="password">
        <Input id="password" name="password" type="password" autoComplete="current-password" required maxLength={200} disabled={Boolean(configProblem)} />
      </Field>
      <Button type="submit" size="lg" disabled={pending || Boolean(configProblem)} className="mt-1 w-full">
        <LogIn /> {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
