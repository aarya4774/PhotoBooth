"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Check, Copy, Heart, RefreshCw, UserPlus, VideoOff } from "lucide-react";
import { FILTER_MAP } from "@/lib/constants";
import type { FilterId, ParticipantState } from "@/lib/types";

interface PartnerCameraProps {
  partner: ParticipantState | undefined;
  remoteStream: MediaStream | null;
  filterId: FilterId;
  iceState: RTCIceConnectionState;
  peerError: string | null;
  frozen?: boolean;
  shareUrl: string;
  surpriseUrl: string;
  onReconnectPeer: () => void;
  onSendHeart: () => void;
  aspectClass?: string;
}

export function PartnerCamera({
  partner,
  remoteStream,
  filterId,
  iceState,
  peerError,
  frozen = false,
  shareUrl,
  surpriseUrl,
  onReconnectPeer,
  onSendHeart,
  aspectClass = "aspect-[4/5] sm:aspect-[4/4.5]",
}: PartnerCameraProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [copied, setCopied] = useState<"main" | "surprise" | null>(null);
  const filterDef = FILTER_MAP[filterId] ?? FILTER_MAP.original;

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.srcObject = remoteStream;
    if (remoteStream) {
      if (frozen) {
        el.pause();
      } else {
        void el.play().catch(() => {
          // Retry muted if browser autoplay policy blocks unmuted playback
          el.muted = true;
          void el.play().catch(() => undefined);
        });
      }
    }
  }, [frozen, remoteStream]);

  const copyInvite = async (url: string, kind: "main" | "surprise") => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(kind);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // ignore
    }
  };

  const hasLiveVideo =
    Boolean(partner?.connected) &&
    Boolean(remoteStream) &&
    Boolean(partner?.cameraEnabled) &&
    (remoteStream?.getVideoTracks().some((t) => t.readyState === "live") ?? false);

  return (
    <div className="flex flex-col gap-2.5">
      <motion.div
        layout
        transition={{ type: "spring", stiffness: 260, damping: 28 }}
        onDoubleClick={() => partner?.connected && !frozen && onSendHeart()}
        className={`relative w-full overflow-hidden rounded-[26px] border border-white/75 bg-[#EAE7E1] shadow-glass-lg ${aspectClass}`}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          style={{ filter: filterDef.cssFilter }}
          className={`h-full w-full object-cover transition-opacity duration-500 ${
            hasLiveVideo ? "opacity-100" : "opacity-0"
          }`}
        />

        {hasLiveVideo && filterDef.tintOverlay && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundColor: filterDef.tintOverlay,
              mixBlendMode: filterDef.tintBlend ?? "soft-light",
            }}
          />
        )}

        {hasLiveVideo && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(circle, transparent 52%, rgba(24, 24, 24, ${filterDef.vignetteOpacity}) 100%)`,
            }}
          />
        )}

        <div className="pointer-events-none absolute inset-0 rounded-[26px] ring-1 ring-inset ring-white/50" />

        {hasLiveVideo && filterDef.dateStamp && (
          <div className="pointer-events-none absolute bottom-14 right-4 font-mono text-xs font-medium tracking-wider text-[#FF8A3D] drop-shadow">
            &apos;{String(new Date().getFullYear()).slice(-2)}{" "}
            {String(new Date().getMonth() + 1).padStart(2, "0")}{" "}
            {String(new Date().getDate()).padStart(2, "0")}
          </div>
        )}

        {/* Waiting / Disconnected / Connecting */}
        {!partner ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#F5F1EE] to-[#EAE6E1] p-6 text-center text-graphite">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white/85 shadow-sm">
              <UserPlus className="h-5 w-5 text-graphite/70" strokeWidth={1.6} />
            </div>
            <p className="text-lg font-light tracking-tight text-graphite">
              Waiting for your person.
            </p>
            <p className="mt-1.5 max-w-xs text-xs font-light leading-relaxed text-muted-brown">
              Share your private invitation link so they can step into the frame beside you.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <motion.button
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={() => copyInvite(shareUrl, "main")}
                className="inline-flex items-center gap-1.5 rounded-full bg-graphite px-4 py-2 text-xs font-medium text-ivory shadow-sm"
              >
                {copied === "main" ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Link Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Invite Link
                  </>
                )}
              </motion.button>
              <button
                type="button"
                onClick={() => copyInvite(surpriseUrl, "surprise")}
                className="liquid-glass-pill rounded-full px-3.5 py-2 text-xs text-graphite hover:bg-white"
              >
                {copied === "surprise" ? "Copied Surprise!" : "Surprise Link"}
              </button>
            </div>
          </div>
        ) : !partner.connected ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#F5F1EE] to-[#EAE6E1] p-6 text-center text-graphite">
            <RefreshCw className="mb-3 h-5 w-5 animate-spin text-muted-brown" strokeWidth={1.6} />
            <p className="text-lg font-light text-graphite">
              {partner.displayName} stepped away...
            </p>
            <p className="mt-1.5 max-w-xs text-xs font-light text-muted-brown">
              Keeping their seat and your captured frames safe while they reconnect.
            </p>
          </div>
        ) : !hasLiveVideo ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#F5F1EE] to-[#EAE6E1] p-6 text-center text-graphite">
            <VideoOff className="mb-3 h-6 w-6 text-muted-brown" strokeWidth={1.6} />
            <p className="text-base font-light text-graphite">
              {partner.cameraEnabled
                ? `Connecting ${partner.displayName}'s camera...`
                : `${partner.displayName}'s camera is paused`}
            </p>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted-brown">
              {iceState}
            </p>
            {peerError && <p className="mt-2 text-xs text-graphite">{peerError}</p>}
            <button
              type="button"
              onClick={onReconnectPeer}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/85 px-4 py-2 text-xs font-medium text-graphite shadow-sm hover:bg-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reconnect Video
            </button>
          </div>
        ) : null}

        {partner?.connected && !frozen && (
          <div className="absolute bottom-3 right-3 z-20">
            <motion.button
              whileTap={{ scale: 0.92 }}
              type="button"
              onClick={onSendHeart}
              title="Send subtle pulse"
              className="liquid-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium text-graphite hover:bg-white"
            >
              <Heart className="h-3 w-3 text-graphite/75" />
              Pulse
            </motion.button>
          </div>
        )}
      </motion.div>

      {/* Partner Name Underneath */}
      <div className="flex items-center justify-between px-2">
        <div className="flex items-center gap-2">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              partner?.connected ? "bg-[#6CA982]" : "bg-silver"
            }`}
          />
          <span className="text-sm font-medium tracking-tight text-graphite">
            {partner ? partner.displayName : "Partner seat"}
          </span>
          {partner?.city && (
            <span className="rounded-full bg-white/75 px-2 py-0.5 font-mono text-[10px] text-muted-brown">
              {partner.city}
            </span>
          )}
        </div>
        {partner?.ready && (
          <span className="rounded-full bg-graphite px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-ivory">
            Ready
          </span>
        )}
      </div>
    </div>
  );
}
