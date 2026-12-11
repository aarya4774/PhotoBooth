import { BoothEntryPanel } from "@/components/BoothEntryPanel";
import { Navbar } from "@/components/Navbar";

export default function BoothIndexPage() {
  return (
    <div className="min-h-screen text-graphite">
      <Navbar />
      <main className="mx-auto max-w-xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="mb-8 text-center">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-brown">
            Private Invitation
          </p>
          <h1 className="mt-2 text-3xl font-light tracking-[-0.025em] text-graphite sm:text-4xl">
            Enter Together Booth
          </h1>
          <p className="mt-2 text-sm font-light text-muted-brown">
            Create a private room for just the two of you, or paste an invitation link you received.
          </p>
        </div>
        <BoothEntryPanel />
      </main>
    </div>
  );
}
