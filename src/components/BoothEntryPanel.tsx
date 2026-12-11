"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Copy,
  Gift,
  KeyRound,
  Lock,
  Sparkles,
} from "lucide-react";
import { LiquidGlass } from "./LiquidGlass";

interface CreatedRoomInfo {
  roomId: string;
  inviteToken: string;
  boothPath: string;
  surprisePath: string;
  shareUrl: string;
  boothUrl: string;
  surpriseUrl: string;
}

export function BoothEntryPanel() {
  const router = useRouter();
  const [mode, setMode] = useState<"create" | "join">("create");

  const [creatorName, setCreatorName] = useState("");
  const [creatorCity, setCreatorCity] = useState("");
  const [surpriseMode, setSurpriseMode] = useState(false);
  const [teaserNote, setTeaserNote] = useState("");
  const [passcode, setPasscode] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedRoomInfo | null>(null);
  const [copiedType, setCopiedType] = useState<"main" | "surprise" | null>(null);

  const [joinInput, setJoinInput] = useState("");
  const [joinToken, setJoinToken] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!creatorName.trim()) {
      setCreateError("Please enter your name so your partner knows who is inside.");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          surpriseMode,
          teaserNote: teaserNote.trim(),
          passcode: passcode.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error || "Unable to create booth room.");
        return;
      }

      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(
          `tb_prefill_${data.roomId}`,
          JSON.stringify({
            displayName: creatorName.trim(),
            city: creatorCity.trim(),
            preferredRole: "host",
            passcode: passcode.trim(),
          })
        );
      }

      setCreated(data as CreatedRoomInfo);
    } catch {
      setCreateError("Network error while creating your private room.");
    } finally {
      setCreating(false);
    }
  };

  const copyLink = async (url: string, type: "main" | "surprise") => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // ignore
    }
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    const raw = joinInput.trim();
    if (!raw) {
      setJoinError("Paste the invitation URL or enter the Room ID.");
      return;
    }

    try {
      if (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("/")) {
        const parsed = new URL(raw, window.location.origin);
        const path = `${parsed.pathname}${parsed.search}`;
        if (!parsed.pathname.includes("/booth/") && !parsed.pathname.includes("/invite/")) {
          setJoinError("That link does not look like a Together Booth invitation.");
          return;
        }
        router.push(path);
        return;
      }

      const token = joinToken.trim();
      if (!token) {
        setJoinError(
          "Private rooms require both the Room ID and the Invitation Key from your link."
        );
        return;
      }
      router.push(`/booth/${encodeURIComponent(raw)}?invite=${encodeURIComponent(token)}`);
    } catch {
      setJoinError("Please check the invitation link format and try again.");
    }
  };

  return (
    <LiquidGlass className="rounded-[28px] p-6 sm:p-8">
      {/* Segmented Liquid Pill Switcher */}
      <div className="mb-6 grid grid-cols-2 rounded-full bg-graphite/[0.06] p-1">
        <button
          type="button"
          onClick={() => setMode("create")}
          className={`rounded-full py-2 text-xs font-medium transition-all ${
            mode === "create"
              ? "bg-white text-graphite shadow-sm"
              : "text-muted-brown hover:text-graphite"
          }`}
        >
          Open Private Booth
        </button>
        <button
          type="button"
          onClick={() => setMode("join")}
          className={`rounded-full py-2 text-xs font-medium transition-all ${
            mode === "join"
              ? "bg-white text-graphite shadow-sm"
              : "text-muted-brown hover:text-graphite"
          }`}
        >
          Join Invitation
        </button>
      </div>

      {mode === "create" ? (
        created ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-5"
          >
            <div className="rounded-2xl border border-white/80 bg-white/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-brown">
                  Private Room Ready
                </span>
                <span className="rounded-full bg-blush px-2.5 py-0.5 font-mono text-[10px] font-medium text-graphite">
                  {created.roomId}
                </span>
              </div>
              <p className="mt-2 text-lg font-light tracking-tight text-graphite">
                Send this invitation to your person, then step inside.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                  {surpriseMode ? "Surprise Invitation Link" : "Direct Booth Invitation Link"}
                </label>
                <div className="flex items-stretch gap-2">
                  <input
                    readOnly
                    value={created.shareUrl}
                    className="w-full rounded-xl border border-graphite/10 bg-white/75 px-3.5 py-2.5 font-mono text-xs text-graphite focus:outline-none"
                  />
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    type="button"
                    onClick={() => copyLink(created.shareUrl, "main")}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-graphite px-4 py-2 text-xs font-medium text-ivory transition-colors hover:bg-burgundy-dark"
                  >
                    {copiedType === "main" ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </motion.button>
                </div>
              </div>

              {!surpriseMode && (
                <div className="flex items-center justify-between rounded-xl border border-white/70 bg-white/50 px-3.5 py-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-graphite/75">
                    <Gift className="h-3.5 w-3.5" />
                    Wrap as a surprise reveal?
                  </span>
                  <button
                    type="button"
                    onClick={() => copyLink(created.surpriseUrl, "surprise")}
                    className="font-mono text-[11px] font-medium text-graphite underline underline-offset-4"
                  >
                    {copiedType === "surprise" ? "Copied Surprise Link" : "Copy Surprise URL"}
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => router.push(created.boothPath)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-graphite px-5 py-3 text-sm font-medium text-ivory shadow-tactile"
              >
                Step Inside Booth
                <ArrowRight className="h-4 w-4" />
              </motion.button>
              <button
                type="button"
                onClick={() => setCreated(null)}
                className="rounded-full border border-graphite/15 bg-white/70 px-4 py-3 text-xs font-medium text-graphite hover:bg-white"
              >
                New Room
              </button>
            </div>
          </motion.div>
        ) : (
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                  Your Display Name *
                </label>
                <input
                  type="text"
                  value={creatorName}
                  onChange={(e) => setCreatorName(e.target.value)}
                  placeholder="e.g. Bhargavi"
                  maxLength={40}
                  className="w-full rounded-xl border border-graphite/10 bg-white/75 px-3.5 py-2.5 text-sm text-graphite placeholder:text-muted-brown/60 focus:border-graphite/35 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                  Your City (optional)
                </label>
                <input
                  type="text"
                  value={creatorCity}
                  onChange={(e) => setCreatorCity(e.target.value)}
                  placeholder="e.g. Sangli"
                  maxLength={40}
                  className="w-full rounded-xl border border-graphite/10 bg-white/75 px-3.5 py-2.5 text-sm text-graphite placeholder:text-muted-brown/60 focus:border-graphite/35 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-white/80 bg-white/55 p-3.5">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={surpriseMode}
                  onChange={(e) => setSurpriseMode(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-graphite"
                />
                <div className="flex-1">
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-graphite">
                    <Sparkles className="h-3.5 w-3.5" />
                    Surprise Invitation Mode
                  </span>
                  <p className="mt-0.5 text-xs text-muted-brown">
                    Greet your partner with “Someone has saved you a seat” and a frosted glass reveal.
                  </p>
                </div>
              </label>

              {surpriseMode && (
                <div className="mt-3 border-t border-graphite/10 pt-3">
                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                    Envelope Teaser Note (optional)
                  </label>
                  <input
                    type="text"
                    value={teaserNote}
                    onChange={(e) => setTeaserNote(e.target.value)}
                    placeholder="e.g. Meet me inside at 10:30 PM — from Sangli"
                    maxLength={140}
                    className="w-full rounded-xl border border-graphite/10 bg-white/80 px-3 py-2 text-xs text-graphite placeholder:text-muted-brown/60 focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                <Lock className="h-3 w-3" />
                Extra Secret Passcode (optional)
              </label>
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Leave blank for link-only privacy"
                maxLength={20}
                className="w-full rounded-xl border border-graphite/10 bg-white/75 px-3.5 py-2.5 text-sm text-graphite placeholder:text-muted-brown/60 focus:border-graphite/35 focus:bg-white focus:outline-none"
              />
            </div>

            {createError && (
              <p className="rounded-xl bg-blush/70 px-3.5 py-2 text-xs text-graphite">
                {createError}
              </p>
            )}

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={creating}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-graphite px-5 py-3 text-sm font-medium text-ivory shadow-tactile transition-colors hover:bg-burgundy-dark disabled:opacity-60"
            >
              {creating ? "Preparing Private Booth..." : "Generate Private Invitation"}
              <ArrowRight className="h-4 w-4" />
            </motion.button>
          </form>
        )
      ) : (
        <form onSubmit={handleJoin} className="space-y-4">
          <div>
            <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-muted-brown">
              Paste Invitation Link or Room ID
            </label>
            <input
              type="text"
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value)}
              placeholder="https://.../booth/tb-... or tb-xxxx-xxxx"
              className="w-full rounded-xl border border-graphite/10 bg-white/75 px-3.5 py-2.5 font-mono text-xs text-graphite placeholder:text-muted-brown/60 focus:border-graphite/35 focus:bg-white focus:outline-none"
            />
          </div>

          {!joinInput.includes("invite=") && (
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                <KeyRound className="h-3 w-3" />
                Invitation Key (if entering Room ID manually)
              </label>
              <input
                type="text"
                value={joinToken}
                onChange={(e) => setJoinToken(e.target.value)}
                placeholder="Paste the secret invite key"
                className="w-full rounded-xl border border-graphite/10 bg-white/75 px-3.5 py-2.5 font-mono text-xs text-graphite placeholder:text-muted-brown/60 focus:outline-none"
              />
            </div>
          )}

          {joinError && (
            <p className="rounded-xl bg-blush/70 px-3.5 py-2 text-xs text-graphite">
              {joinError}
            </p>
          )}

          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-graphite px-5 py-3 text-sm font-medium text-ivory shadow-tactile"
          >
            Open Invitation
            <ArrowRight className="h-4 w-4" />
          </motion.button>
        </form>
      )}
    </LiquidGlass>
  );
}
