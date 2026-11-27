import Link from "next/link";
import { BrandLogo } from "@/components/brand/logo";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-6">
      <div className="text-center">
        <BrandLogo className="justify-center" />
        <p className="eyebrow mt-8">404</p>
        <h1 className="mt-2 text-2xl font-medium">Page not found</h1>
        <Link href="/agent-admin" className={buttonClass("outline", "md", "mt-6")}>Back to dashboard</Link>
      </div>
    </main>
  );
}
