import { Badge } from "@/components/ui/badge";

export function ConversationStatusBadge({ status }: { status: string }) {
  if (status === "needs_human") return <Badge tone="warning">Needs human</Badge>;
  if (status === "resolved") return <Badge tone="success">Resolved</Badge>;
  return <Badge tone="blue">Open</Badge>;
}

export function DeliveryLabel({ status, error }: { status: string; error?: string | null }) {
  const label: Record<string, string> = { received: "Received", pending: "Sending", sent: "Sent", delivered: "Delivered", read: "Read", failed: "Not delivered", skipped: "Skipped" };
  return (
    <span className={status === "failed" ? "text-destructive" : undefined} title={error ?? undefined}>
      {label[status] ?? status}
    </span>
  );
}
