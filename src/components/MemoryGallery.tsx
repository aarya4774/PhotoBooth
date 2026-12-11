"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDownUp,
  Camera,
  Check,
  Download,
  Heart,
  Lock,
  LogOut,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import type { AuthUser, MemoryRecord } from "@/lib/types";
import { LiquidGlass } from "./LiquidGlass";
import { Navbar } from "./Navbar";

export function MemoryGallery() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [provider, setProvider] = useState<"supabase" | "local-vault">("local-vault");
  const [memories, setMemories] = useState<MemoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const [selectedMemory, setSelectedMemory] = useState<MemoryRecord | null>(null);
  const [editingCaptionId, setEditingCaptionId] = useState<string | null>(null);
  const [captionDraft, setCaptionDraft] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadMemories = useCallback(async () => {
    setLoading(true);
    try {
      const meRes = await fetch("/api/auth/me");
      const meData = (await meRes.json()) as {
        user?: AuthUser | null;
        provider?: "supabase" | "local-vault";
      };
      if (meData.provider) setProvider(meData.provider);

      if (!meData.user) {
        setUser(null);
        setMemories([]);
        setLoading(false);
        return;
      }

      setUser(meData.user);
      const res = await fetch(
        `/api/memories?sort=${sort}&favorites=${favoritesOnly ? "true" : "false"}`
      );
      if (res.ok) {
        const data = (await res.json()) as { memories: MemoryRecord[] };
        setMemories(data.memories);
      }
    } finally {
      setLoading(false);
    }
  }, [favoritesOnly, sort]);

  useEffect(() => {
    void loadMemories();
  }, [loadMemories]);

  const handleToggleFavorite = async (mem: MemoryRecord) => {
    const nextFav = !mem.isFavorite;
    setMemories((prev) =>
      prev.map((m) => (m.id === mem.id ? { ...m, isFavorite: nextFav } : m))
    );
    if (selectedMemory?.id === mem.id) {
      setSelectedMemory({ ...selectedMemory, isFavorite: nextFav });
    }
    await fetch(`/api/memories/${encodeURIComponent(mem.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isFavorite: nextFav }),
    });
    if (favoritesOnly && !nextFav) {
      setMemories((prev) => prev.filter((m) => m.id !== mem.id));
    }
  };

  const handleSaveCaption = async (id: string) => {
    const res = await fetch(`/api/memories/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ caption: captionDraft }),
    });
    if (res.ok) {
      const data = (await res.json()) as { memory: MemoryRecord };
      setMemories((prev) =>
        prev.map((m) =>
          m.id === id ? { ...m, caption: data.memory.caption } : m
        )
      );
      if (selectedMemory?.id === id) {
        setSelectedMemory({ ...selectedMemory, caption: data.memory.caption });
      }
      setEditingCaptionId(null);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/memories/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setMemories((prev) => prev.filter((m) => m.id !== id));
      if (selectedMemory?.id === id) setSelectedMemory(null);
      setConfirmDeleteId(null);
    }
  };

  const handleSignOut = async () => {
    await fetch("/api/auth/signout", { method: "POST" });
    setUser(null);
    setMemories([]);
    router.refresh();
  };

  const downloadUrl = (url: string, filename: string) => {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="min-h-screen text-graphite">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        {loading ? (
          <div className="py-24 text-center text-base font-light text-muted-brown">
            Loading private memories...
          </div>
        ) : !user ? (
          <LiquidGlass className="mx-auto max-w-lg rounded-[32px] p-8 text-center sm:p-12">
            <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-white/85 text-graphite shadow-sm">
              <Lock className="h-5 w-5" strokeWidth={1.6} />
            </div>
            <h1 className="text-3xl font-light tracking-[-0.025em] text-graphite">
              Our Private Memories
            </h1>
            <p className="mt-2.5 text-sm font-light leading-relaxed text-muted-brown">
              Your photo strips are private. Sign in or create an account to view, caption, favourite, and download strips from your sessions together.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                href="/auth"
                className="rounded-full bg-graphite px-6 py-3 text-xs font-medium text-ivory shadow-tactile"
              >
                Sign In / Create Account
              </Link>
              <Link
                href="/booth"
                className="liquid-glass-pill rounded-full px-6 py-3 text-xs font-medium text-graphite hover:bg-white"
              >
                Enter the Booth
              </Link>
            </div>
          </LiquidGlass>
        ) : (
          <div className="space-y-8">
            <div className="flex flex-col justify-between gap-4 border-b border-graphite/10 pb-6 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-brown">
                  Private Archive ·{" "}
                  {provider === "supabase" ? "Supabase Secured" : "Private Vault"}
                </p>
                <h1 className="mt-1 text-3xl font-light tracking-[-0.025em] text-graphite sm:text-4xl">
                  Our Memories
                </h1>
                <p className="mt-1 text-sm font-light text-muted-brown">
                  Signed in as{" "}
                  <span className="font-medium text-graphite">{user.displayName}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFavoritesOnly((f) => !f)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition-all ${
                    favoritesOnly
                      ? "bg-graphite text-ivory"
                      : "liquid-glass-pill text-graphite hover:bg-white"
                  }`}
                >
                  <Heart
                    className={`h-3.5 w-3.5 ${favoritesOnly ? "fill-ivory" : ""}`}
                  />
                  Favourites
                </button>

                <button
                  type="button"
                  onClick={() => setSort((s) => (s === "newest" ? "oldest" : "newest"))}
                  className="liquid-glass-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-graphite hover:bg-white"
                >
                  <ArrowDownUp className="h-3.5 w-3.5" />
                  {sort === "newest" ? "Newest First" : "Oldest First"}
                </button>

                <button
                  type="button"
                  onClick={handleSignOut}
                  className="liquid-glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs text-muted-brown hover:text-graphite"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            </div>

            {memories.length === 0 ? (
              <LiquidGlass className="rounded-[30px] px-6 py-16 text-center">
                <Camera className="mx-auto mb-3 h-7 w-7 text-muted-brown" strokeWidth={1.4} />
                <h2 className="text-2xl font-light text-graphite">
                  {favoritesOnly
                    ? "No favourite strips yet"
                    : "Your album is waiting for its first strip"}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm font-light text-muted-brown">
                  {favoritesOnly
                    ? "Heart any saved photobooth strip to keep it pinned here."
                    : "Open a private booth room with your person, capture four frames, and save your strip here."}
                </p>
                <Link
                  href="/booth"
                  className="mt-6 inline-block rounded-full bg-graphite px-6 py-3 text-xs font-medium text-ivory shadow-tactile"
                >
                  Start a Photobooth Session
                </Link>
              </LiquidGlass>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {memories.map((mem) => (
                  <LiquidGlass
                    key={mem.id}
                    className="flex flex-col justify-between rounded-[26px] p-4 transition-transform duration-300 hover:-translate-y-1"
                  >
                    <div>
                      <div className="mb-3 flex items-center justify-between text-xs">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                          {new Date(mem.capturedAt).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleFavorite(mem)}
                          aria-label="Favourite memory"
                          className="rounded-full p-1.5 text-graphite hover:bg-white/75"
                        >
                          <Heart
                            className={`h-4 w-4 ${
                              mem.isFavorite ? "fill-graphite text-graphite" : ""
                            }`}
                          />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedMemory(mem)}
                        className="flex h-72 w-full items-center justify-center overflow-hidden rounded-2xl border border-white/80 bg-white/55 p-3 transition-colors hover:bg-white/80"
                      >
                        <img
                          src={mem.stripUrl}
                          alt={mem.coupleNames}
                          className="max-h-full w-auto rounded-[4px] shadow-paper"
                        />
                      </button>

                      <div className="mt-4">
                        <h2 className="text-lg font-medium tracking-tight text-graphite">
                          {mem.coupleNames}
                        </h2>
                        {mem.locationLabel && (
                          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                            {mem.locationLabel}
                          </p>
                        )}

                        {editingCaptionId === mem.id ? (
                          <div className="mt-2.5 flex gap-1.5">
                            <input
                              type="text"
                              value={captionDraft}
                              onChange={(e) => setCaptionDraft(e.target.value)}
                              placeholder="Write a memory caption..."
                              className="flex-1 rounded-xl border border-graphite/15 bg-white/85 px-2.5 py-1.5 text-xs focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveCaption(mem.id)}
                              className="rounded-xl bg-graphite px-2.5 text-ivory"
                              aria-label="Save caption"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingCaptionId(null)}
                              className="rounded-xl bg-white/80 px-2 text-muted-brown"
                              aria-label="Cancel caption edit"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="mt-2 flex items-start justify-between gap-2">
                            <p className="text-xs font-light italic text-graphite/80">
                              {mem.caption || mem.customMessage || "No caption yet"}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCaptionId(mem.id);
                                setCaptionDraft(mem.caption || "");
                              }}
                              title="Edit caption"
                              className="shrink-0 p-1 text-muted-brown hover:text-graphite"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-graphite/10 pt-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            downloadUrl(
                              mem.stripUrl,
                              `${mem.coupleNames
                                .toLowerCase()
                                .replace(/[^a-z0-9]+/g, "-")}-strip.png`
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-full bg-white/80 px-3 py-1.5 text-[11px] font-medium text-graphite hover:bg-white"
                        >
                          <Download className="h-3 w-3" />
                          Download
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedMemory(mem)}
                          className="text-[11px] font-medium text-graphite underline underline-offset-4"
                        >
                          Frames ({mem.frameUrls.length})
                        </button>
                      </div>

                      {confirmDeleteId === mem.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDelete(mem.id)}
                            className="rounded-full bg-graphite px-2.5 py-1 text-[10px] text-ivory"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-[10px] text-muted-brown"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(mem.id)}
                          title="Delete memory"
                          className="p-1 text-muted-brown hover:text-graphite"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </LiquidGlass>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Detail Modal */}
      <AnimatePresence>
        {selectedMemory && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-graphite/40 p-4 backdrop-blur-xl"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-[28px] bg-ivory/95 p-5 shadow-glass-lg sm:p-7"
            >
              <button
                type="button"
                onClick={() => setSelectedMemory(null)}
                aria-label="Close memory modal"
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white text-graphite shadow-sm"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="grid gap-6 md:grid-cols-12">
                <div className="flex items-center justify-center rounded-2xl bg-parchment/50 p-4 md:col-span-5">
                  <img
                    src={selectedMemory.stripUrl}
                    alt={selectedMemory.coupleNames}
                    className="max-h-[70vh] w-auto rounded-[4px] shadow-paper"
                  />
                </div>

                <div className="space-y-5 md:col-span-7">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-widest text-muted-brown">
                      {new Date(selectedMemory.capturedAt).toLocaleString("en-US", {
                        dateStyle: "long",
                        timeStyle: "short",
                      })}
                    </span>
                    <h2 className="mt-1 text-3xl font-light text-graphite">
                      {selectedMemory.coupleNames}
                    </h2>
                    {selectedMemory.locationLabel && (
                      <p className="font-mono text-xs text-muted-brown">
                        {selectedMemory.locationLabel}
                      </p>
                    )}
                    {(selectedMemory.caption || selectedMemory.customMessage) && (
                      <p className="mt-2 text-sm font-light italic text-graphite">
                        &ldquo;{selectedMemory.caption || selectedMemory.customMessage}&rdquo;
                      </p>
                    )}
                  </div>

                  <div>
                    <h3 className="mb-2.5 font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                      Individual Photographs ({selectedMemory.frameUrls.length})
                    </h3>
                    {selectedMemory.frameUrls.length === 0 ? (
                      <p className="text-xs font-light text-muted-brown">
                        Individual frame files were not saved for this strip.
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 gap-3">
                        {selectedMemory.frameUrls.map((url, idx) => (
                          <div
                            key={idx}
                            className="overflow-hidden rounded-2xl border border-white/80 bg-white p-2 shadow-sm"
                          >
                            <img
                              src={url}
                              alt={`Individual frame ${idx + 1}`}
                              className="aspect-[3/2] w-full rounded-xl object-cover"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                downloadUrl(url, `memory-frame-${idx + 1}.png`)
                              }
                              className="mt-1.5 inline-flex w-full items-center justify-center gap-1 rounded-full bg-ivory py-1.5 text-[10px] font-medium text-graphite hover:bg-silver/60"
                            >
                              <Download className="h-3 w-3" />
                              Frame #{idx + 1}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2.5 border-t border-graphite/10 pt-4">
                    <button
                      type="button"
                      onClick={() =>
                        downloadUrl(
                          selectedMemory.stripUrl,
                          `together-booth-strip.png`
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-full bg-graphite px-5 py-2.5 text-xs font-medium text-ivory"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download Full Strip
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(selectedMemory)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-xs font-medium text-graphite shadow-sm"
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${
                          selectedMemory.isFavorite ? "fill-graphite" : ""
                        }`}
                      />
                      {selectedMemory.isFavorite ? "Favourited" : "Add to Favourites"}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
