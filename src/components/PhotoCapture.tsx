"use client";

import { Check, RotateCcw, X } from "lucide-react";
import type {
  CapturedShotPair,
  ParticipantRole,
  RetakeConsentState,
} from "@/lib/types";
import { LiquidGlass } from "./LiquidGlass";

interface PhotoCaptureProps {
  shots: (CapturedShotPair | null)[];
  currentShotIndex: number;
  isShooting: boolean;
  hasPartner: boolean;
  myRole: ParticipantRole;
  pendingRetake: RetakeConsentState | null;
  onRequestRetakeShot: (shotIndex: number) => void;
  onRespondRetake: (approve: boolean) => void;
}

export function PhotoCapture({
  shots,
  currentShotIndex,
  isShooting,
  hasPartner,
  myRole,
  pendingRetake,
  onRequestRetakeShot,
  onRespondRetake,
}: PhotoCaptureProps) {
  const capturedCount = shots.filter(Boolean).length;

  return (
    <LiquidGlass className="rounded-[24px] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-brown">
            Exposures
          </span>
          <span className="rounded-full bg-white/80 px-2.5 py-0.5 font-mono text-[10px] text-graphite">
            Photograph {Math.min(isShooting ? currentShotIndex + 1 : Math.max(capturedCount, 1), 4)} of 4
          </span>
        </div>
        <span className="font-mono text-[10px] text-muted-brown">
          {capturedCount} / 4
        </span>
      </div>

      {pendingRetake && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-blush/75 px-3.5 py-2.5 text-xs text-graphite">
          <span>
            {pendingRetake.requestedBy === myRole
              ? `Waiting for your partner to approve retaking ${
                  pendingRetake.shotIndex === -1
                    ? "the entire session"
                    : `Photograph #${pendingRetake.shotIndex + 1}`
                }...`
              : `${pendingRetake.requesterName} wants to retake ${
                  pendingRetake.shotIndex === -1
                    ? "the entire session"
                    : `Photograph #${pendingRetake.shotIndex + 1}`
                }.`}
          </span>
          {pendingRetake.requestedBy !== myRole && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onRespondRetake(true)}
                className="inline-flex items-center gap-1 rounded-full bg-graphite px-3 py-1 text-[11px] font-medium text-ivory"
              >
                <Check className="h-3 w-3" />
                Approve
              </button>
              <button
                type="button"
                onClick={() => onRespondRetake(false)}
                className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] text-graphite"
              >
                <X className="h-3 w-3" />
                Keep
              </button>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {shots.map((shot, idx) => (
          <div
            key={idx}
            className={`relative overflow-hidden rounded-2xl border p-1.5 transition-all ${
              isShooting && currentShotIndex === idx
                ? "border-graphite/45 bg-white/85 shadow-sm"
                : "border-white/70 bg-white/50"
            }`}
          >
            <div className="mb-1 flex items-center justify-between px-1 font-mono text-[9px] text-muted-brown">
              <span>0{idx + 1}</span>
              {shot && !isShooting && hasPartner && !pendingRetake && (
                <button
                  type="button"
                  onClick={() => onRequestRetakeShot(idx)}
                  title={`Request retake for Photograph ${idx + 1}`}
                  className="inline-flex items-center gap-0.5 text-graphite hover:underline"
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                  Retake
                </button>
              )}
            </div>

            {shot ? (
              <div className="grid aspect-[16/10] grid-cols-2 gap-[1px] overflow-hidden rounded-xl bg-silver">
                {shot.hostFrameDataUrl ? (
                  <img
                    src={shot.hostFrameDataUrl}
                    alt={`${shot.hostName} frame ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex items-center justify-center bg-silver text-[9px] text-muted-brown">
                    —
                  </div>
                )}
                {shot.guestFrameDataUrl ? (
                  <img
                    src={shot.guestFrameDataUrl}
                    alt={`${shot.guestName} frame ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex items-center justify-center bg-silver text-[9px] text-muted-brown">
                    —
                  </div>
                )}
              </div>
            ) : (
              <div className="flex aspect-[16/10] items-center justify-center rounded-xl border border-dashed border-graphite/15 bg-white/40 font-mono text-[9px] text-muted-brown">
                {isShooting && currentShotIndex === idx ? "Capturing..." : "Empty"}
              </div>
            )}
          </div>
        ))}
      </div>
    </LiquidGlass>
  );
}
