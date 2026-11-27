import type { Metadata } from "next";
import Script from "next/script";
import { headers } from "next/headers";

export const metadata: Metadata = {
  title: "Chat with FINUTEX",
  description: "Ask the FINUTEX AI assistant about our services, or request a team member.",
};

/**
 * Hosted, full-screen version of the live chat (same widget as on www.finutex.com).
 * Useful as a direct link — e.g. from social profiles — and for testing.
 */
export default async function ChatPage() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <>
      <noscript>
        <p style={{ padding: 24 }}>The FINUTEX chat needs JavaScript. You can also reach us at https://www.finutex.com/contact.</p>
      </noscript>
      <Script src="/widget.js" strategy="afterInteractive" nonce={nonce} data-mode="page" />
    </>
  );
}
