"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Download, Image as ImageIcon, Palette, Sparkles, X } from "lucide-react";
import {
  STICKER_OPTIONS,
  STRIP_PAPER_PALETTES,
  STRIP_TEMPLATES,
} from "@/lib/constants";
import { renderCompositeShotFrame, renderPhotoboothStrip } from "@/lib/stripRenderer";
import type {
  AuthUser,
  CapturedShotPair,
  ParticipantRole,
  RetakeConsentState,
  StickerId,
  StripCustomization,
  StripLayout,
  StripTemplateId,
} from "@/lib/types";
import { CinematicFilmReveal } from "./CinematicFilmReveal";
import { LiquidGlass } from "./LiquidGlass";

interface PhotoStripGeneratorProps {
  roomId: string;
  inviteToken: string;
  shots: (CapturedShotPair | null)[];
  hostName: string;
  guestName: string;
  hostCity?: string;
  guestCity?: string;
  partnerUserId?: string | null;
  myRole: ParticipantRole;
  hasPartner: boolean;
  pendingRetake: RetakeConsentState | null;
  onRequestRetakeSession: () => void;
  onRespondRetake: (approve: boolean) => void;
}

function getDefaultDateLabel(): string {
  const now = new Date();
  return now.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export function PhotoStripGenerator({
  roomId,
  inviteToken,
  shots,
  hostName,
  guestName,
  hostCity,
  guestCity,
  partnerUserId,
  myRole,
  hasPartner,
  pendingRetake,
  onRequestRetakeSession,
  onRespondRetake,
}: PhotoStripGeneratorProps) {
  const router = useRouter();

  const defaultNames = useMemo(() => {
    const a = hostName?.trim() || "Partner 1";
    const b = guestName?.trim() || "Partner 2";
    return `${a.toUpperCase()} + ${b.toUpperCase()}`;
  }, [hostName, guestName]);

  const defaultLocations = useMemo(() => {
    const parts = [hostCity?.trim(), guestCity?.trim()].filter(Boolean);
    return parts.join(" • ");
  }, [hostCity, guestCity]);

  const [customization, setCustomization] = useState<StripCustomization>({
    templateId: "editorial",
    layout: "portrait",
    coupleNames: defaultNames,
    dateLabel: getDefaultDateLabel(),
    customMessage: "One frame. Two cities. One memory.",
    locationLabel: defaultLocations,
    backgroundColor: "#F8F7F4",
    borderSize: "classic",
    grainAmount: 18,
    stickers: ["starburst"],
    handwrittenNotes: ["", "", "", ""],
    showTimestamps: true,
  });

  const [renderedStripUrl, setRenderedStripUrl] = useState<string>("");
  const [renderError, setRenderError] = useState<string | null>(null);
  const [renderNonce, setRenderNonce] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMemoryId, setSavedMemoryId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState<"signin" | "signup">("signup");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authName, setAuthName] = useState(myRole === "host" ? hostName : guestName);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d: { user?: AuthUser | null }) => {
        if (d.user) setUser(d.user);
      })
      .catch(() => undefined);
  }, []);

  const shotsSignature = useMemo(
    () =>
      shots
        .map((s, idx) =>
          s
            ? `${idx}:${s.capturedAt}:${s.hostFrameDataUrl?.length ?? 0}:${
                s.guestFrameDataUrl?.length ?? 0
              }:${s.hostFilterId}:${s.guestFilterId}`
            : `${idx}:empty`
        )
        .join("|"),
    [shots]
  );

  useEffect(() => {
    let cancelled = false;
    setRenderError(null);
    const timer = setTimeout(async () => {
      try {
        const url = await renderPhotoboothStrip(shots, customization);
        if (!cancelled) {
          if (url) setRenderedStripUrl(url);
          else setRenderError("Unable to compose photo strip on this device.");
        }
      } catch {
        try {
          const fallbackUrl = await renderPhotoboothStrip(shots, {
            ...customization,
            grainAmount: 0,
          });
          if (!cancelled && fallbackUrl) {
            setRenderedStripUrl(fallbackUrl);
            return;
          }
        } catch {
          // handled below
        }
        if (!cancelled) {
          setRenderError("Could not render photo strip. Tap Retry Print.");
        }
      }
    }, 60);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shotsSignature, customization, renderNonce]);

  const handleSelectTemplate = (templateId: StripTemplateId) => {
    const tpl = STRIP_TEMPLATES.find((t) => t.id === templateId);
    setCustomization((prev) => ({
      ...prev,
      templateId,
      backgroundColor: tpl?.defaultBg ?? prev.backgroundColor,
    }));
  };

  const toggleSticker = (id: StickerId) => {
    setCustomization((prev) => {
      const exists = prev.stickers.includes(id);
      return {
        ...prev,
        stickers: exists
          ? prev.stickers.filter((s) => s !== id)
          : [...prev.stickers, id].slice(0, 8),
      };
    });
  };

  const updateNote = (index: number, value: string) => {
    setCustomization((prev) => {
      const next = [...prev.handwrittenNotes];
      next[index] = value;
      return { ...prev, handwrittenNotes: next };
    });
  };

  const triggerDownload = (dataUrl: string, filename: string) => {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleDownloadStrip = () => {
    if (!renderedStripUrl) return;
    const slug = (customization.coupleNames || "together-booth")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    triggerDownload(renderedStripUrl, `${slug}-strip.png`);
  };

  const handleDownloadIndividual = async (shotIndex: number) => {
    const shot = shots[shotIndex];
    if (!shot) return;
    const dataUrl = await renderCompositeShotFrame(shot, 1200, 800);
    if (dataUrl) {
      triggerDownload(dataUrl, `together-booth-photo-${shotIndex + 1}.png`);
    }
  };

  const performSaveToMemories = useCallback(async () => {
    if (!renderedStripUrl) return;
    setSaving(true);
    setSaveError(null);

    try {
      await fetch(`/api/rooms/${encodeURIComponent(roomId)}/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteToken }),
      }).catch(() => undefined);

      const frameDataUrls: string[] = [];
      for (let i = 0; i < 4; i += 1) {
        const shot = shots[i];
        if (shot) {
          const url = await renderCompositeShotFrame(shot, 1000, 680);
          if (url) frameDataUrls.push(url);
        }
      }

      const res = await fetch("/api/memories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId,
          partnerUserId: partnerUserId ?? null,
          coupleNames: customization.coupleNames,
          locationLabel: customization.locationLabel,
          caption: customization.handwrittenNotes.filter(Boolean).join(" • "),
          customMessage: customization.customMessage,
          templateId: customization.templateId,
          layout: customization.layout,
          stripDataUrl: renderedStripUrl,
          frameDataUrls,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to save memory.");
      }

      setSavedMemoryId(data.memory.id);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save memory.");
    } finally {
      setSaving(false);
    }
  }, [
    customization.coupleNames,
    customization.customMessage,
    customization.handwrittenNotes,
    customization.layout,
    customization.locationLabel,
    customization.templateId,
    inviteToken,
    partnerUserId,
    renderedStripUrl,
    roomId,
    shots,
  ]);

  const handleSaveClick = async () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    await performSaveToMemories();
  };

  const handleInlineAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const endpoint =
        authTab === "signup" ? "/api/auth/signup" : "/api/auth/signin";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: authEmail,
          password: authPassword,
          displayName: authName,
          city: myRole === "host" ? hostCity : guestCity,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Authentication failed.");
      }
      if (data.needsEmailConfirmation) {
        throw new Error(
          "Account created! Check your email to confirm your address, then sign in."
        );
      }
      setUser(data.user as AuthUser);
      setAuthModalOpen(false);
      await performSaveToMemories();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Unable to authenticate.");
    } finally {
      setAuthSubmitting(false);
    }
  };

  return (
    <div className="relative">
      {/* Consent Banner if Partner requested session retake */}
      {pendingRetake && pendingRetake.shotIndex === -1 && (
        <div className="liquid-glass mx-auto mb-4 flex max-w-xl flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs text-graphite">
          <span>
            {pendingRetake.requestedBy === myRole
              ? "Waiting for your partner to confirm retaking the session..."
              : `${pendingRetake.requesterName} wants to retake all 4 photographs together.`}
          </span>
          {pendingRetake.requestedBy !== myRole && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onRespondRetake(true)}
                className="rounded-full bg-graphite px-3.5 py-1.5 font-medium text-ivory"
              >
                Approve Retake
              </button>
              <button
                type="button"
                onClick={() => onRespondRetake(false)}
                className="rounded-full bg-white/80 px-3.5 py-1.5 text-graphite"
              >
                Keep Strip
              </button>
            </div>
          )}
        </div>
      )}

      {saveError && (
        <div className="mx-auto mb-3 max-w-md rounded-full bg-blush px-4 py-2 text-center text-xs text-graphite">
          {saveError}
        </div>
      )}

      {/* Signature 5-Stage Cinematic Physical Film Reveal */}
      <CinematicFilmReveal
        stripDataUrl={renderedStripUrl}
        renderError={renderError}
        customization={customization}
        saving={saving}
        savedMemoryId={savedMemoryId}
        hasPartner={hasPartner}
        pendingRetake={Boolean(pendingRetake)}
        onRetryRender={() => setRenderNonce((n) => n + 1)}
        onSaveMemory={handleSaveClick}
        onDownload={handleDownloadStrip}
        onRetake={onRequestRetakeSession}
        onOpenZoom={() => setZoomOpen(true)}
        onOpenCustomize={() => setCustomizeOpen(true)}
        onOpenMemories={() => router.push("/memories")}
      />

      {/* Customize Glass Sheet */}
      <AnimatePresence>
        {customizeOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-graphite/25 p-3 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 30, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 20, opacity: 0, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 260, damping: 28 }}
              className="w-full max-w-2xl"
            >
              <LiquidGlass className="max-h-[86vh] overflow-y-auto rounded-[28px] p-5 shadow-glass-lg sm:p-7">
                <div className="mb-5 flex items-center justify-between border-b border-graphite/10 pb-3">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-brown">
                      Studio Controls
                    </p>
                    <h3 className="text-xl font-light text-graphite">
                      Customize Film Strip
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCustomizeOpen(false)}
                    aria-label="Close customize sheet"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-graphite"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-5">
                  {/* Templates & Layout */}
                  <div>
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                        Template
                      </span>
                      <div className="inline-flex rounded-full bg-graphite/[0.06] p-0.5 font-mono text-[10px]">
                        {(["portrait", "landscape"] as StripLayout[]).map((layout) => (
                          <button
                            key={layout}
                            type="button"
                            onClick={() => setCustomization((p) => ({ ...p, layout }))}
                            className={`rounded-full px-3 py-1 uppercase ${
                              customization.layout === layout
                                ? "bg-white text-graphite shadow-sm"
                                : "text-muted-brown"
                            }`}
                          >
                            {layout}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      {STRIP_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => handleSelectTemplate(tpl.id)}
                          className={`flex items-center gap-3 rounded-2xl border p-2.5 text-left transition-all ${
                            customization.templateId === tpl.id
                              ? "border-graphite/35 bg-white shadow-sm"
                              : "border-white/70 bg-white/50 hover:bg-white/75"
                          }`}
                        >
                          <span
                            className="flex h-9 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-[10px]"
                            style={{
                              backgroundColor: tpl.defaultBg,
                              color: tpl.textColor,
                              borderColor: tpl.frameBorderColor,
                            }}
                          >
                            {tpl.code}
                          </span>
                          <div>
                            <p className="text-xs font-medium text-graphite">{tpl.name}</p>
                            <p className="text-[11px] font-light text-muted-brown">
                              {tpl.subtitle}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Labels */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={customization.coupleNames}
                      onChange={(e) =>
                        setCustomization((p) => ({ ...p, coupleNames: e.target.value }))
                      }
                      placeholder="BHARGAVI + AARYA"
                      className="rounded-xl border border-graphite/10 bg-white/75 px-3 py-2 text-xs text-graphite focus:outline-none"
                    />
                    <input
                      type="text"
                      value={customization.dateLabel}
                      onChange={(e) =>
                        setCustomization((p) => ({ ...p, dateLabel: e.target.value }))
                      }
                      placeholder="December 2026"
                      className="rounded-xl border border-graphite/10 bg-white/75 px-3 py-2 text-xs text-graphite focus:outline-none"
                    />
                    <input
                      type="text"
                      value={customization.customMessage}
                      onChange={(e) =>
                        setCustomization((p) => ({ ...p, customMessage: e.target.value }))
                      }
                      placeholder="One frame. Two cities. One memory."
                      className="rounded-xl border border-graphite/10 bg-white/75 px-3 py-2 text-xs text-graphite focus:outline-none"
                    />
                    <input
                      type="text"
                      value={customization.locationLabel}
                      onChange={(e) =>
                        setCustomization((p) => ({ ...p, locationLabel: e.target.value }))
                      }
                      placeholder="Sangli • Pune"
                      className="rounded-xl border border-graphite/10 bg-white/75 px-3 py-2 text-xs text-graphite focus:outline-none"
                    />
                  </div>

                  {/* Paper Color & Grain */}
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white/55 p-3.5">
                    <div className="flex items-center gap-2">
                      <Palette className="h-3.5 w-3.5 text-muted-brown" />
                      {STRIP_PAPER_PALETTES.map((swatch) => (
                        <button
                          key={swatch.hex}
                          type="button"
                          title={swatch.name}
                          onClick={() =>
                            setCustomization((p) => ({ ...p, backgroundColor: swatch.hex }))
                          }
                          className={`h-6 w-6 rounded-full border ${
                            customization.backgroundColor.toLowerCase() ===
                            swatch.hex.toLowerCase()
                              ? "border-graphite ring-2 ring-graphite/25"
                              : "border-graphite/15"
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        />
                      ))}
                      <input
                        type="color"
                        aria-label="Custom paper color"
                        value={customization.backgroundColor}
                        onChange={(e) =>
                          setCustomization((p) => ({
                            ...p,
                            backgroundColor: e.target.value,
                          }))
                        }
                        className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-muted-brown">
                        Grain {customization.grainAmount}%
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={customization.grainAmount}
                        onChange={(e) =>
                          setCustomization((p) => ({
                            ...p,
                            grainAmount: Number(e.target.value),
                          }))
                        }
                        className="w-28 accent-graphite"
                      />
                    </div>
                  </div>

                  {/* Stickers */}
                  <div>
                    <span className="mb-2 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                      <Sparkles className="h-3 w-3" />
                      Stamps
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {STICKER_OPTIONS.map((sticker) => {
                        const active = customization.stickers.includes(sticker.id);
                        return (
                          <button
                            key={sticker.id}
                            type="button"
                            onClick={() => toggleSticker(sticker.id)}
                            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs ${
                              active
                                ? "bg-graphite text-ivory"
                                : "bg-white/75 text-graphite hover:bg-white"
                            }`}
                          >
                            <span>{sticker.glyph}</span>
                            <span>{sticker.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Handwritten Frame Captions */}
                  <div className="grid gap-2 sm:grid-cols-2">
                    {[0, 1, 2, 3].map((idx) => (
                      <input
                        key={idx}
                        type="text"
                        value={customization.handwrittenNotes[idx] ?? ""}
                        onChange={(e) => updateNote(idx, e.target.value)}
                        placeholder={`Frame ${idx + 1} handwritten note...`}
                        maxLength={44}
                        className="rounded-xl border border-graphite/10 bg-white/75 px-3 py-1.5 font-hand text-base text-graphite placeholder:font-sans placeholder:text-xs focus:outline-none"
                      />
                    ))}
                  </div>
                </div>
              </LiquidGlass>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Zoom & Individual Frame Lightbox */}
      <AnimatePresence>
        {zoomOpen && renderedStripUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-graphite/45 p-4 backdrop-blur-xl"
          >
            <div className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-[28px] bg-ivory/95 p-5 shadow-glass-lg sm:p-7">
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                aria-label="Close zoomed preview"
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white text-graphite shadow-sm"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="grid gap-6 md:grid-cols-12">
                <div className="flex justify-center rounded-2xl bg-parchment/50 p-4 md:col-span-5">
                  <img
                    src={renderedStripUrl}
                    alt="Full-resolution photobooth strip"
                    className="max-h-[75vh] w-auto rounded-[4px] shadow-paper"
                  />
                </div>
                <div className="space-y-4 md:col-span-7">
                  <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                    <ImageIcon className="h-3.5 w-3.5" />
                    Individual Photographs
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {shots.map((shot, idx) =>
                      shot ? (
                        <div
                          key={idx}
                          className="overflow-hidden rounded-2xl border border-white/80 bg-white p-2 shadow-sm"
                        >
                          <div className="grid aspect-[3/2] grid-cols-2 gap-[1px] overflow-hidden rounded-xl bg-silver">
                            {shot.hostFrameDataUrl && (
                              <img
                                src={shot.hostFrameDataUrl}
                                alt={`Frame ${idx + 1} left`}
                                className="h-full w-full object-cover"
                              />
                            )}
                            {shot.guestFrameDataUrl && (
                              <img
                                src={shot.guestFrameDataUrl}
                                alt={`Frame ${idx + 1} right`}
                                className="h-full w-full object-cover"
                              />
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDownloadIndividual(idx)}
                            className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-full bg-ivory py-1.5 text-[11px] font-medium text-graphite hover:bg-silver/60"
                          >
                            <Download className="h-3 w-3" />
                            Save Photo #{idx + 1}
                          </button>
                        </div>
                      ) : null
                    )}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Inline Sign In / Create Account Modal when saving memory */}
      <AnimatePresence>
        {authModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-graphite/30 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="w-full max-w-md"
            >
              <LiquidGlass className="rounded-[28px] p-6 shadow-glass-lg">
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(false)}
                  aria-label="Close sign in dialog"
                  className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-graphite"
                >
                  <X className="h-4 w-4" />
                </button>

                <h3 className="text-xl font-light text-graphite">
                  Save to Our Private Memories
                </h3>
                <p className="mt-1 text-xs font-light text-muted-brown">
                  Sign in or create an account so only you and your partner can access this strip.
                </p>

                <div className="my-4 grid grid-cols-2 rounded-full bg-graphite/[0.06] p-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setAuthTab("signup")}
                    className={`rounded-full py-1.5 font-medium ${
                      authTab === "signup"
                        ? "bg-white text-graphite shadow-sm"
                        : "text-muted-brown"
                    }`}
                  >
                    Create Account
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthTab("signin")}
                    className={`rounded-full py-1.5 font-medium ${
                      authTab === "signin"
                        ? "bg-white text-graphite shadow-sm"
                        : "text-muted-brown"
                    }`}
                  >
                    Sign In
                  </button>
                </div>

                <form onSubmit={handleInlineAuth} className="space-y-3">
                  {authTab === "signup" && (
                    <input
                      type="text"
                      required
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      placeholder="Your display name"
                      className="w-full rounded-xl border border-graphite/10 bg-white/80 px-3.5 py-2.5 text-sm text-graphite focus:outline-none"
                    />
                  )}
                  <input
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="Email address"
                    className="w-full rounded-xl border border-graphite/10 bg-white/80 px-3.5 py-2.5 text-sm text-graphite focus:outline-none"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="Password (8+ characters)"
                    className="w-full rounded-xl border border-graphite/10 bg-white/80 px-3.5 py-2.5 text-sm text-graphite focus:outline-none"
                  />

                  {authError && (
                    <p className="rounded-xl bg-blush/80 px-3 py-2 text-xs text-graphite">
                      {authError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full rounded-full bg-graphite py-2.5 text-sm font-medium text-ivory disabled:opacity-60"
                  >
                    {authSubmitting ? "Saving..." : "Continue & Save Strip"}
                  </button>
                </form>
              </LiquidGlass>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
