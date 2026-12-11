"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Lock, Sparkles } from "lucide-react";
import type { RoomPublicSummary } from "@/lib/types";
import { LiquidGlass } from "./LiquidGlass";
import { Navbar } from "./Navbar";

interface InvitationScreenProps {
  roomId: string;
  inviteToken: string;
}

export function InvitationScreen({ roomId, inviteToken }: InvitationScreenProps) {
  const router = useRouter();
  const [summary, setSummary] = useState<RoomPublicSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(
      `/api/rooms/${encodeURIComponent(roomId)}?invite=${encodeURIComponent(
        inviteToken
      )}`
    )
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Unable to verify invitation.");
        }
        if (active) setSummary(data.room as RoomPublicSummary);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "This private invitation is invalid or has expired."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [roomId, inviteToken]);

  const handleOpenSurprise = () => {
    setRevealed(true);
    setTimeout(() => {
      router.push(
        `/booth/${encodeURIComponent(roomId)}?invite=${encodeURIComponent(inviteToken)}`
      );
    }, 850);
  };

  return (
    <div className="min-h-screen text-graphite">
      <Navbar compact />

      <main className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden px-4 py-12">
        {/* Frosted Liquid Glass Reveal Doors */}
        <AnimatePresence>
          {revealed && (
            <div className="pointer-events-none fixed inset-0 z-50 flex">
              <motion.div
                initial={{ x: 0, opacity: 0.95 }}
                animate={{ x: "-100%", opacity: 0.3 }}
                transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                className="h-full w-1/2 border-r border-white/60 bg-white/75 backdrop-blur-2xl"
              />
              <motion.div
                initial={{ x: 0, opacity: 0.95 }}
                animate={{ x: "100%", opacity: 0.3 }}
                transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                className="h-full w-1/2 border-l border-white/60 bg-white/75 backdrop-blur-2xl"
              />
            </div>
          )}
        </AnimatePresence>

        {loading ? (
          <div className="text-center text-base font-light text-muted-brown">
            Preparing your invitation...
          </div>
        ) : error ? (
          <LiquidGlass className="max-w-md rounded-[28px] p-8 text-center">
            <Lock className="mx-auto mb-4 h-6 w-6 text-graphite/70" strokeWidth={1.5} />
            <h1 className="text-2xl font-light tracking-tight text-graphite">
              Private Booth Locked
            </h1>
            <p className="mt-2 text-sm font-light leading-relaxed text-muted-brown">
              {error}
            </p>
            <button
              type="button"
              onClick={() => router.push("/booth")}
              className="mt-6 rounded-full bg-graphite px-6 py-2.5 text-xs font-medium text-ivory"
            >
              Go to Together Booth
            </button>
          </LiquidGlass>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            transition={{ type: "spring", stiffness: 220, damping: 24 }}
            className="w-full max-w-lg"
          >
            <LiquidGlass sweep className="rounded-[34px] p-8 text-center shadow-glass-lg sm:p-12">
              <div className="mx-auto mb-6 flex h-12 w-12 items-center justify-center rounded-full bg-white/85 text-graphite shadow-sm">
                <Sparkles className="h-5 w-5" strokeWidth={1.5} />
              </div>

              <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted-brown">
                Private Invitation
              </p>

              <h1 className="mt-4 text-3xl font-light leading-tight tracking-[-0.025em] text-graphite sm:text-4xl">
                Someone has saved you a seat.
              </h1>

              <p className="mt-2.5 text-lg font-light text-muted-brown">
                Your photobooth is waiting.
              </p>

              {summary?.teaserNote && (
                <div className="mx-auto mt-6 max-w-sm rounded-2xl border border-white/80 bg-white/60 px-4 py-3 text-sm font-light italic text-graphite">
                  &ldquo;{summary.teaserNote}&rdquo;
                </div>
              )}

              {summary?.hostName && (
                <p className="mt-5 font-mono text-[11px] text-muted-brown">
                  {summary.hostName}
                  {summary.hostCity ? ` in ${summary.hostCity}` : ""} is inside right now.
                </p>
              )}

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={handleOpenSurprise}
                className="mt-8 inline-flex items-center gap-2.5 rounded-full bg-graphite px-7 py-3.5 text-sm font-medium text-ivory shadow-tactile"
              >
                Open your surprise
                <ArrowRight className="h-4 w-4" />
              </motion.button>
            </LiquidGlass>
          </motion.div>
        )}
      </main>
    </div>
  );
}
