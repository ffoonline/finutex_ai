import Script from "next/script";

/**
 * FINUTEX live chat. The widget and all AI processing are served by the FINUTEX AI
 * Business Agent; this site only loads its script. Renders nothing until
 * NEXT_PUBLIC_FINUTEX_CHAT_URL is set, and the widget stays hidden until the
 * "Website live chat" channel is switched on in the agent dashboard.
 */
export function FinutexChat() {
  const base = process.env.NEXT_PUBLIC_FINUTEX_CHAT_URL?.trim().replace(/\/$/, "");
  if (!base) return null;
  return <Script src={`${base}/widget.js`} strategy="lazyOnload" data-privacy-url="https://www.finutex.com/privacy-policy" />;
}
