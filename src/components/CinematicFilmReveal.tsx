"use client";

import { useEffect, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import {
  BookmarkCheck,
  Check,
  Download,
  Heart,
  RotateCcw,
  RotateCw,
  Share2,
  SlidersHorizontal,
  ZoomIn,
} from "lucide-react";
import { boothAudio } from "@/lib/audio";
import type { StripCustomization } from "@/lib/types";

type RevealStage = "developing" | "emerging" | "revealed" | "interactive";

interface CinematicFilmRevealProps {
  stripDataUrl: string;
  renderError?: string | null;
  customization: StripCustomization;
  saving: boolean;
  savedMemoryId: string | null;
  hasPartner: boolean;
  pendingRetake: boolean;
  onRetryRender?: () => void;
  onSaveMemory: () => void;
  onDownload: () => void;
  onRetake: () => void;
  onOpenZoom: () => void;
  onOpenCustomize: () => void;
  onOpenMemories: () => void;
}

export function CinematicFilmReveal({
  stripDataUrl,
  renderError,
  customization,
  saving,
  savedMemoryId,
  hasPartner,
  pendingRetake,
  onRetryRender,
  onSaveMemory,
  onDownload,
  onRetake,
  onOpenZoom,
  onOpenCustomize,
  onOpenMemories,
}: CinematicFilmRevealProps) {
  const prefersReducedMotion = useReducedMotion();
  const [stage, setStage] = useState<RevealStage>(
    prefersReducedMotion ? "interactive" : "developing"
  );
  const [sequenceStarted, setSequenceStarted] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [manualTilt, setManualTilt] = useState(0);
  const [sharedCopied, setSharedCopied] = useState(false);

  // Drag motion values for shadow & tilt feedback
  const dragX = useMotionValue(0);
  const dragY = useMotionValue(0);
  const dynamicRotateZ = useTransform(dragX, [-160, 0, 160], [-4.5, manualTilt, 4.5]);

  useEffect(() => {
    if (prefersReducedMotion) {
      setStage("interactive");
      return;
    }
    if (stripDataUrl && !sequenceStarted) {
      setSequenceStarted(true);
    }
  }, [prefersReducedMotion, sequenceStarted, stripDataUrl]);

  // Separate timer effect from stripDataUrl updates so incoming snapshots never cancel emergence timers
  useEffect(() => {
    if (prefersReducedMotion || !sequenceStarted) return;

    boothAudio.playPrinterMechanism(4.2);

    const t1 = window.setTimeout(() => {
      setStage("emerging");
      boothAudio.playPaperEmergence(2.8);
    }, 2200);

    const t2 = window.setTimeout(() => {
      setStage("revealed");
      boothAudio.playCompletionChime();
    }, 5600);

    const t3 = window.setTimeout(() => {
      setStage("interactive");
    }, 6500);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [prefersReducedMotion, sequenceStarted]);

  const handleShare = async () => {
    try {
      if (navigator.share && stripDataUrl) {
        const blob = await (await fetch(stripDataUrl)).blob();
        const file = new File([blob], "together-booth-strip.png", {
          type: "image/png",
        });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `${customization.coupleNames} — Together Booth`,
            text: "Four little moments. One beautiful memory.",
            files: [file],
          });
          return;
        }
      }
      await navigator.clipboard.writeText(window.location.href);
      setSharedCopied(true);
      setTimeout(() => setSharedCopied(false), 2000);
    } catch {
      // User dismissed share sheet
    }
  };

  const isPortrait = customization.layout === "portrait";
  const showPrinter = stage === "developing" || stage === "emerging";

  return (
    <div className="relative flex min-h-[calc(100vh-5rem)] flex-col items-center justify-center px-3 py-6">
      {/* Soft Ambient Spotlight Glow Behind Strip */}
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{
          opacity: stage === "developing" ? 0.55 : 0.9,
          scale: stage === "developing" ? 0.9 : 1.08,
        }}
        transition={{ duration: 1.2 }}
        className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[440px] w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-tr from-blush/65 via-champagne/45 to-white/80 blur-[95px]"
      />

      {/* Stage 1 Subtitle */}
      {stage === "developing" && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="mb-6 text-center"
        >
          <p className="text-xl font-light tracking-tight text-graphite sm:text-2xl">
            {renderError ? "Film printer paused" : "Your memories are developing..."}
          </p>
          <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.22em] text-muted-brown">
            {renderError ? renderError : "Preparing physical print"}
          </p>
          {renderError && onRetryRender && (
            <button
              type="button"
              onClick={onRetryRender}
              className="mt-3 rounded-full bg-graphite px-4 py-1.5 text-xs font-medium text-ivory"
            >
              Retry Print
            </button>
          )}
        </motion.div>
      )}

      {/* Stage 2–3 Virtual Minimalist Metallic-White & Glass Printer */}
      <div className="relative flex w-full max-w-md flex-col items-center">
        {showPrinter && (
          <motion.div
            initial={{ y: 120, opacity: 0, scale: 0.95 }}
            animate={
              stage === "developing"
                ? { y: 40, opacity: 1, scale: 1 }
                : { y: 0, opacity: 1, scale: 1 }
            }
            exit={{ y: -40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 160, damping: 24 }}
            className="relative z-20 w-full max-w-[290px]"
          >
            {/* Printer Chassis */}
            <div className="relative overflow-hidden rounded-[24px] border border-white/90 bg-gradient-to-b from-[#FFFFFF] via-[#F3F2EE] to-[#E5E3DD] px-5 pb-4 pt-4 shadow-glass-lg">
              {/* Top Translucent Glass Lid */}
              <div className="mb-3 flex items-center justify-between rounded-2xl border border-white/80 bg-white/55 px-3.5 py-2 backdrop-blur-md">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2 w-2 rounded-full transition-colors ${
                      stage === "developing"
                        ? "animate-pulse bg-champagne"
                        : "animate-ping bg-[#72B289]"
                    }`}
                  />
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-graphite/75">
                    {stage === "developing" ? "Developing" : "Printing"}
                  </span>
                </div>
                <span className="font-mono text-[9px] text-muted-brown">
                  TOGETHER LAB
                </span>
              </div>

              {/* Narrow Recessed Film Output Slot */}
              <div className="mx-auto flex h-3.5 w-[86%] items-center justify-center rounded-full border border-white/70 bg-gradient-to-b from-[#1D1C1B] to-[#343230] shadow-inner">
                <div className="h-[1px] w-[92%] bg-white/15" />
              </div>
            </div>
          </motion.div>
        )}

        {/* Emerging / Revealed / Interactive Film Strip Container */}
        <div
          className={`relative w-full ${
            showPrinter ? "-mt-2 overflow-hidden pt-1" : "overflow-visible"
          }`}
        >
          {stripDataUrl && (
            <motion.div
              drag={stage === "interactive"}
              dragConstraints={{ left: -120, right: 120, top: -60, bottom: 60 }}
              dragElastic={0.2}
              dragSnapToOrigin
              style={
                stage === "interactive"
                  ? { x: dragX, y: dragY, rotateZ: dynamicRotateZ }
                  : undefined
              }
              initial={
                prefersReducedMotion
                  ? { opacity: 0, y: 0 }
                  : { y: "-104%", rotateZ: -1.8, rotateX: 8, opacity: 0.96 }
              }
              animate={
                stage === "developing"
                  ? { y: "-104%", opacity: 0 }
                  : stage === "emerging"
                  ? {
                      y: "0%",
                      rotateZ: [0, -1.4, 1.0, -0.4],
                      rotateX: [7, 2, 0],
                      opacity: 1,
                    }
                  : stage === "revealed"
                  ? {
                      y: "0%",
                      rotateZ: [-0.8, 0.4, 0],
                      rotateX: 0,
                      scale: [0.99, 1.01, 1],
                      opacity: 1,
                    }
                  : {
                      y: "0%",
                      rotateX: 0,
                      scale: 1,
                      opacity: 1,
                    }
              }
              transition={
                stage === "emerging"
                  ? { duration: 3.1, ease: [0.22, 1, 0.36, 1] }
                  : { type: "spring", stiffness: 180, damping: 20 }
              }
              whileDrag={{ scale: 1.03, cursor: "grabbing" }}
              className={`perspective-1200 relative mx-auto ${
                stage === "interactive" ? "cursor-grab" : ""
              } ${isPortrait ? "w-[185px] sm:w-[202px]" : "w-full max-w-[420px]"}`}
            >
              {/* 3D Flippable Strip Card with Paper Thickness Bevel */}
              <motion.div
                animate={{ rotateY: flipped ? 180 : 0 }}
                transition={{ type: "spring", stiffness: 220, damping: 24 }}
                className="preserve-3d relative w-full"
              >
                {/* FRONT FACE: Real Generated Canvas Strip + Development Animation */}
                <div className="backface-hidden relative overflow-hidden rounded-[6px] border border-white/80 bg-white shadow-[0_24px_60px_-14px_rgba(41,41,41,0.28),3px_4px_0_rgba(233,232,229,0.95)]">
                  <motion.img
                    src={stripDataUrl}
                    alt="Generated Together Booth photobooth strip"
                    initial={
                      prefersReducedMotion
                        ? false
                        : {
                            filter:
                              "brightness(1.2) contrast(0.62) saturate(0.25) sepia(0.26) blur(2px)",
                          }
                    }
                    animate={{
                      filter:
                        stage === "developing" || stage === "emerging"
                          ? "brightness(1.06) contrast(0.88) saturate(0.76) sepia(0.1) blur(0.4px)"
                          : "brightness(1) contrast(1) saturate(1) sepia(0) blur(0px)",
                    }}
                    transition={{ duration: 2.8, ease: "easeOut" }}
                    className="block h-auto w-full select-none"
                    draggable={false}
                  />

                  {/* Sequential 4-Frame Photographic Development Veil */}
                  {!prefersReducedMotion &&
                    (stage === "emerging" || stage === "developing") && (
                      <div className="pointer-events-none absolute inset-0 flex flex-col">
                        {[0, 1, 2, 3].map((bandIdx) => (
                          <motion.div
                            key={bandIdx}
                            initial={{ opacity: 0.72 }}
                            animate={{
                              opacity: stage === "emerging" ? 0 : 0.72,
                            }}
                            transition={{
                              duration: 1.15,
                              delay: 0.55 + bandIdx * 0.62,
                              ease: "easeOut",
                            }}
                            className="flex-1 bg-gradient-to-b from-[#F8F7F4]/70 via-[#F1DDE2]/35 to-[#F8F7F4]/70 backdrop-blur-[2px]"
                          />
                        ))}
                      </div>
                    )}
                </div>

                {/* BACK FACE: Minimalist Metallic-Champagne Keepsake Reverse */}
                <div
                  style={{ transform: "rotateY(180deg)" }}
                  className="backface-hidden absolute inset-0 flex flex-col items-center justify-between rounded-[6px] border border-white/90 bg-gradient-to-b from-[#F8F7F4] via-[#F2ECE4] to-[#EAE6DF] p-6 text-center text-graphite shadow-[0_24px_60px_-14px_rgba(41,41,41,0.28)]"
                >
                  <div className="font-mono text-[9px] uppercase tracking-[0.26em] text-muted-brown">
                    Together Booth · Archive Print
                  </div>

                  <div className="space-y-3">
                    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-champagne/70 bg-white/75 font-mono text-xs text-graphite">
                      04
                    </div>
                    <p className="text-lg font-medium tracking-wide text-graphite">
                      {customization.coupleNames}
                    </p>
                    {customization.locationLabel && (
                      <p className="font-mono text-[10px] uppercase tracking-widest text-muted-brown">
                        {customization.locationLabel}
                      </p>
                    )}
                    <p className="mx-auto max-w-[180px] text-xs font-light italic text-muted-brown">
                      &ldquo;{customization.customMessage || "Four little moments."}&rdquo;
                    </p>
                  </div>

                  <div className="w-full border-t border-graphite/10 pt-3 font-mono text-[9px] text-muted-brown">
                    {customization.dateLabel}
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </div>
      </div>

      {/* Stage 4 & 5 Caption + Interactive Glass Floating Toolbar */}
      {(stage === "revealed" || stage === "interactive") && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="mt-7 flex w-full max-w-2xl flex-col items-center gap-4"
        >
          <p className="text-center text-lg font-light tracking-tight text-graphite sm:text-xl">
            Four little moments. One beautiful memory.
          </p>

          {stage === "interactive" && (
            <>
              {/* Subtle Interactive Film Micro-Controls */}
              <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] text-muted-brown">
                <span>Drag strip</span>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => setManualTilt((t) => (t >= 4 ? -4 : t + 2))}
                  className="inline-flex items-center gap-1 rounded-full bg-white/65 px-2.5 py-1 text-graphite hover:bg-white"
                >
                  <RotateCw className="h-3 w-3" />
                  Tilt ({manualTilt}°)
                </button>
                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  className="rounded-full bg-white/65 px-2.5 py-1 text-graphite hover:bg-white"
                >
                  {flipped ? "Show Front" : "Flip Back"}
                </button>
                <button
                  type="button"
                  onClick={onOpenZoom}
                  className="inline-flex items-center gap-1 rounded-full bg-white/65 px-2.5 py-1 text-graphite hover:bg-white"
                >
                  <ZoomIn className="h-3 w-3" />
                  Zoom
                </button>
                <button
                  type="button"
                  onClick={onOpenCustomize}
                  className="inline-flex items-center gap-1 rounded-full bg-white/65 px-2.5 py-1 text-graphite hover:bg-white"
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  Customize
                </button>
              </div>

              {/* Glass Floating Toolbar */}
              <div className="liquid-glass flex flex-wrap items-center justify-center gap-2 rounded-full p-2 shadow-glass-lg">
                {savedMemoryId ? (
                  <button
                    type="button"
                    onClick={onOpenMemories}
                    className="inline-flex items-center gap-1.5 rounded-full bg-graphite px-4 py-2.5 text-xs font-medium text-ivory"
                  >
                    <BookmarkCheck className="h-3.5 w-3.5" />
                    View Memory
                  </button>
                ) : (
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    type="button"
                    disabled={saving}
                    onClick={onSaveMemory}
                    className="inline-flex items-center gap-1.5 rounded-full bg-graphite px-4 py-2.5 text-xs font-medium text-ivory hover:bg-burgundy-dark disabled:opacity-60"
                  >
                    <Heart className="h-3.5 w-3.5" />
                    {saving ? "Saving..." : "Save Memory"}
                  </motion.button>
                )}

                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={onDownload}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-4 py-2.5 text-xs font-medium text-graphite hover:bg-white"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-4 py-2.5 text-xs font-medium text-graphite hover:bg-white"
                >
                  {sharedCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Share2 className="h-3.5 w-3.5" />
                      Share
                    </>
                  )}
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  disabled={pendingRetake}
                  onClick={onRetake}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/65 px-4 py-2.5 text-xs font-normal text-muted-brown hover:bg-white hover:text-graphite disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {hasPartner ? "Retake" : "Retake"}
                </motion.button>
              </div>
            </>
          )}
        </motion.div>
      )}
    </div>
  );
}
