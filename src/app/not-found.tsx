import Link from "next/link";
import { LiquidGlass } from "@/components/LiquidGlass";
import { Navbar } from "@/components/Navbar";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen text-graphite">
      <Navbar />
      <main className="mx-auto max-w-md px-4 py-20 text-center">
        <LiquidGlass className="rounded-[28px] p-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-brown">
            404 · Frame Not Found
          </p>
          <h1 className="mt-3 text-2xl font-light text-graphite">
            This booth door isn&apos;t here.
          </h1>
          <p className="mt-2 text-sm font-light text-muted-brown">
            Head back home or open a private photobooth invitation.
          </p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-full bg-graphite px-6 py-2.5 text-xs font-medium text-ivory"
          >
            Back to Together Booth
          </Link>
        </LiquidGlass>
      </main>
    </div>
  );
}
