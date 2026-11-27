import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/session";
import { PageHeader } from "@/components/admin/page-header";
import { TestConsole } from "./test-console";

export const metadata: Metadata = { title: "Test console" };

export default async function TestConsolePage() {
  await requireAdmin();
  return (
    <>
      <PageHeader
        eyebrow="Quality"
        title="Test console"
        description="Ask the agent anything as a customer would. It runs the full pipeline — retrieval, rules, model and safety checks — but sends nothing and stores no conversation."
      />
      <TestConsole />
    </>
  );
}
