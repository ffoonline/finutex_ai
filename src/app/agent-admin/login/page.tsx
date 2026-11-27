import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BrandLogo } from "@/components/brand/logo";
import { getSession } from "@/lib/auth/session";
import { loginConfigProblem } from "@/lib/auth/login";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

function safeNext(value: string | string[] | undefined) {
  const next = Array.isArray(value) ? value[0] : value;
  return next && next.startsWith("/agent-admin") && !next.startsWith("//") ? next : "/agent-admin";
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const configProblem = loginConfigProblem();
  if (!configProblem && (await getSession().catch(() => null))) redirect(next);

  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden px-4 py-12">
      <div aria-hidden className="tech-grid absolute inset-0" />
      <div aria-hidden className="absolute inset-x-0 top-0 h-64 bg-[radial-gradient(520px_220px_at_50%_0%,color-mix(in_srgb,var(--glow)_12%,transparent),transparent_75%)]" />
      <div className="relative w-full max-w-[400px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <BrandLogo size="large" />
          <p className="eyebrow mt-6">AI Business Agent</p>
          <h1 className="mt-2 text-2xl font-medium">Admin sign in</h1>
          <div className="blue-rule mt-4 w-32" />
        </div>
        <div className="panel p-6">
          <LoginForm next={next} configProblem={configProblem} />
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">Private system. Access is logged.</p>
      </div>
    </main>
  );
}
