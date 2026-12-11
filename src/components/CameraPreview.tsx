"use client";

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import {
  Camera,
  CameraOff,
  FlipHorizontal2,
  Mic,
  MicOff,
  RefreshCw,
  SwitchCamera,
} from "lucide-react";
import { FILTER_MAP } from "@/lib/constants";
import type { FilterId } from "@/lib/types";

interface CameraPreviewProps {
  stream: MediaStream | null;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  displayName: string;
  city?: string;
  filterId: FilterId;
  cameraEnabled: boolean;
  micEnabled: boolean;
  mirrored: boolean;
  ready: boolean;
  frozen?: boolean;
  permissionError: string | null;
  devices: MediaDeviceInfo[];
  selectedDeviceId: string;
  onToggleCamera: () => void;
  onToggleMic: () => void;
  onSwitchFacing: () => void;
  onSelectDevice: (deviceId: string) => void;
  onToggleMirror: () => void;
  onRetryCamera: () => void;
  aspectClass?: string;
}

export function CameraPreview({
  stream,
  videoRef,
  displayName,
  city,
  filterId,
  cameraEnabled,
  micEnabled,
  mirrored,
  ready,
  frozen = false,
  permissionError,
  devices,
  selectedDeviceId,
  onToggleCamera,
  onToggleMic,
  onSwitchFacing,
  onSelectDevice,
  onToggleMirror,
  onRetryCamera,
  aspectClass = "aspect-[4/5] sm:aspect-[4/4.5]",
}: CameraPreviewProps) {
  const localAttachmentRef = useRef<MediaStream | null>(null);
  const filterDef = FILTER_MAP[filterId] ?? FILTER_MAP.original;

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    if (localAttachmentRef.current !== stream) {
      videoEl.srcObject = stream;
      localAttachmentRef.current = stream;
    }
    if (stream) {
      if (frozen) videoEl.pause();
      else void videoEl.play().catch(() => undefined);
    }
  }, [frozen, stream, videoRef]);

  return (
    <div className="flex flex-col gap-2.5">
      <motion.div
        layout
        transition={{ type: "spring", stiffness: 260, damping: 28 }}
        className={`relative w-full overflow-hidden rounded-[26px] border border-white/75 bg-[#EAE7E1] shadow-glass-lg ${aspectClass}`}
      >
        {/* Live Camera Feed */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          style={{
            filter: filterDef.cssFilter,
            transform: mirrored ? "scaleX(-1)" : "none",
          }}
          className={`h-full w-full object-cover transition-opacity duration-500 ${
            stream && cameraEnabled ? "opacity-100" : "opacity-0"
          }`}
        />

        {/* Real-time Filter Tint & Vignette */}
        {stream && cameraEnabled && filterDef.tintOverlay && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundColor: filterDef.tintOverlay,
              mixBlendMode: filterDef.tintBlend ?? "soft-light",
            }}
          />
        )}

        {stream && cameraEnabled && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(circle, transparent 52%, rgba(24, 24, 24, ${filterDef.vignetteOpacity}) 100%)`,
            }}
          />
        )}

        {/* Subtle Inner Glass Specular Edge */}
        <div className="pointer-events-none absolute inset-0 rounded-[26px] ring-1 ring-inset ring-white/50" />

        {stream && cameraEnabled && filterDef.dateStamp && (
          <div className="pointer-events-none absolute bottom-14 right-4 font-mono text-xs font-medium tracking-wider text-[#FF8A3D] drop-shadow">
            &apos;{String(new Date().getFullYear()).slice(-2)}{" "}
            {String(new Date().getMonth() + 1).padStart(2, "0")}{" "}
            {String(new Date().getDate()).padStart(2, "0")}
          </div>
        )}

        {/* Camera Off / Permission Error */}
        {(!stream || !cameraEnabled) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#F1EFEA] to-[#E5E3DD] p-5 text-center text-graphite">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white/80 shadow-sm">
              <CameraOff className="h-5 w-5 text-muted-brown" strokeWidth={1.6} />
            </div>
            {permissionError ? (
              <>
                <p className="text-base font-medium text-graphite">
                  Camera permission needed
                </p>
                <p className="mt-1.5 max-w-xs text-xs font-light leading-relaxed text-muted-brown">
                  {permissionError}
                </p>
                <button
                  type="button"
                  onClick={onRetryCamera}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-graphite px-4 py-2 text-xs font-medium text-ivory shadow-sm"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry Camera
                </button>
              </>
            ) : (
              <>
                <p className="text-base font-light text-graphite">
                  {stream ? "Camera paused" : "Starting camera..."}
                </p>
                <p className="mt-1 text-xs font-light text-muted-brown">
                  {stream
                    ? "Tap the camera pill below to resume."
                    : "Approve camera access when prompted."}
                </p>
              </>
            )}
          </div>
        )}

        {/* Minimal Floating Glass Camera Controls */}
        {!frozen && (
          <div className="absolute inset-x-3 bottom-3 z-20 flex flex-wrap items-center justify-between gap-2">
            <div className="liquid-glass-pill flex items-center gap-1 rounded-full p-1">
              <button
                type="button"
                onClick={onToggleCamera}
                title={cameraEnabled ? "Turn camera off" : "Turn camera on"}
                aria-label={cameraEnabled ? "Turn camera off" : "Turn camera on"}
                className={`flex h-9 w-9 items-center justify-center rounded-full transition-all ${
                  cameraEnabled
                    ? "text-graphite hover:bg-white"
                    : "bg-graphite text-ivory"
                }`}
              >
                {cameraEnabled ? (
                  <Camera className="h-4 w-4" strokeWidth={1.7} />
                ) : (
                  <CameraOff className="h-4 w-4" strokeWidth={1.7} />
                )}
              </button>

              <button
                type="button"
                onClick={onToggleMic}
                title={micEnabled ? "Mute microphone" : "Unmute microphone"}
                aria-label={micEnabled ? "Mute microphone" : "Unmute microphone"}
                className={`flex h-9 w-9 items-center justify-center rounded-full transition-all ${
                  micEnabled
                    ? "text-graphite hover:bg-white"
                    : "bg-graphite text-ivory"
                }`}
              >
                {micEnabled ? (
                  <Mic className="h-4 w-4" strokeWidth={1.7} />
                ) : (
                  <MicOff className="h-4 w-4" strokeWidth={1.7} />
                )}
              </button>

              <button
                type="button"
                onClick={onSwitchFacing}
                title="Switch front / rear camera"
                aria-label="Switch camera"
                className="flex h-9 w-9 items-center justify-center rounded-full text-graphite transition-all hover:bg-white"
              >
                <SwitchCamera className="h-4 w-4" strokeWidth={1.7} />
              </button>

              <button
                type="button"
                onClick={onToggleMirror}
                title={mirrored ? "Unmirror view" : "Mirror view"}
                aria-label="Toggle mirror view"
                className={`flex h-9 w-9 items-center justify-center rounded-full transition-all ${
                  mirrored
                    ? "bg-white text-graphite shadow-sm"
                    : "text-muted-brown hover:bg-white"
                }`}
              >
                <FlipHorizontal2 className="h-4 w-4" strokeWidth={1.7} />
              </button>
            </div>

            {devices.length > 1 && (
              <select
                aria-label="Select camera device"
                value={selectedDeviceId}
                onChange={(e) => onSelectDevice(e.target.value)}
                className="liquid-glass-pill max-w-[130px] truncate rounded-full px-3 py-1.5 font-mono text-[10px] text-graphite focus:outline-none"
              >
                {devices.map((d, idx) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || `Camera ${idx + 1}`}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </motion.div>

      {/* Participant Name Underneath */}
      <div className="flex items-center justify-between px-2">
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-champagne" />
          <span className="text-sm font-medium tracking-tight text-graphite">
            {displayName}
          </span>
          <span className="text-xs font-light text-muted-brown">You</span>
          {city && (
            <span className="rounded-full bg-white/75 px-2 py-0.5 font-mono text-[10px] text-muted-brown">
              {city}
            </span>
          )}
        </div>
        {ready && (
          <span className="rounded-full bg-graphite px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-ivory">
            Ready
          </span>
        )}
      </div>
    </div>
  );
}
