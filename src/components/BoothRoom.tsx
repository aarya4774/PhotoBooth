"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Camera,
  Check,
  Columns2,
  Copy,
  Heart,
  Lock,
  Rows2,
  Sparkles,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useWebRTCPeer } from "@/hooks/useWebRTCPeer";
import { boothAudio } from "@/lib/audio";
import {
  createBoothTransport,
  type BoothSocketLike,
} from "@/lib/booth/realtimeTransport";
import { ROOM_STATUS_COPY } from "@/lib/constants";
import { captureFilteredVideoFrame, createPlaceholderCapture } from "@/lib/filters";
import type {
  AuthUser,
  FilterId,
  ParticipantRole,
  RoomPublicSummary,
  RoomSnapshot,
} from "@/lib/types";
import { BoothExtrasBar } from "./BoothExtrasBar";
import { CameraPreview } from "./CameraPreview";
import { Countdown } from "./Countdown";
import { FilterSelector } from "./FilterSelector";
import { LiquidGlass } from "./LiquidGlass";
import { Navbar } from "./Navbar";
import { PartnerCamera } from "./PartnerCamera";
import { PhotoCapture } from "./PhotoCapture";
import { PhotoStripGenerator } from "./PhotoStripGenerator";

interface BoothRoomProps {
  roomId: string;
  inviteToken: string;
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function BoothRoom({ roomId, inviteToken }: BoothRoomProps) {
  const [summary, setSummary] = useState<RoomPublicSummary | null>(null);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [loadingRoom, setLoadingRoom] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  const [displayName, setDisplayName] = useState("");
  const [city, setCity] = useState("");
  const [passcode, setPasscode] = useState("");
  const [preferredRole, setPreferredRole] = useState<ParticipantRole | undefined>(
    undefined
  );
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const [socket, setSocket] = useState<BoothSocketLike | null>(null);
  const socketRef = useRef<BoothSocketLike | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [myRole, setMyRole] = useState<ParticipantRole | null>(null);
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [rttMs, setRttMs] = useState<number | null>(null);
  const clockOffsetRef = useRef<number>(0);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [micEnabled, setMicEnabled] = useState(true);
  const [mirrored, setMirrored] = useState(true);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [mobileLayout, setMobileLayout] = useState<"stacked" | "split">("stacked");

  const [countdownVisible, setCountdownVisible] = useState(false);
  const [countdownVal, setCountdownVal] = useState<number | null>(null);
  const [countdownShotIdx, setCountdownShotIdx] = useState(0);
  const [countdownPose, setCountdownPose] = useState("");
  const [flashActive, setFlashActive] = useState(false);
  const [hugToast, setHugToast] = useState<string | null>(null);
  const [heartPulse, setHeartPulse] = useState<string | null>(null);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);

  const activeCountdownTimersRef = useRef<number[]>([]);
  const snapshotRef = useRef<RoomSnapshot | null>(null);
  snapshotRef.current = snapshot;
  const myRoleRef = useRef<ParticipantRole | null>(null);
  myRoleRef.current = myRole;
  const mirroredRef = useRef(mirrored);
  mirroredRef.current = mirrored;

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/booth/${roomId}?invite=${encodeURIComponent(
      inviteToken
    )}`;
  }, [inviteToken, roomId]);

  const surpriseUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/invite/${roomId}?invite=${encodeURIComponent(
      inviteToken
    )}`;
  }, [inviteToken, roomId]);

  useEffect(() => {
    let active = true;

    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d: { user?: AuthUser | null }) => {
        if (active && d.user) {
          setAuthUser(d.user);
          setDisplayName((prev) => prev || d.user?.displayName || "");
          setCity((prev) => prev || d.user?.city || "");
        }
      })
      .catch(() => undefined);

    if (typeof window !== "undefined") {
      const profileRaw =
        window.sessionStorage.getItem(`tb_profile_${roomId}`) ||
        window.sessionStorage.getItem(`tb_prefill_${roomId}`);
      if (profileRaw) {
        try {
          const parsed = JSON.parse(profileRaw) as {
            displayName?: string;
            city?: string;
            preferredRole?: ParticipantRole;
            passcode?: string;
          };
          if (parsed.displayName) setDisplayName(parsed.displayName);
          if (parsed.city) setCity(parsed.city);
          if (parsed.preferredRole) setPreferredRole(parsed.preferredRole);
          if (parsed.passcode) setPasscode(parsed.passcode);
        } catch {
          // ignore
        }
      }
    }

    fetch(
      `/api/rooms/${encodeURIComponent(roomId)}?invite=${encodeURIComponent(
        inviteToken
      )}`
    )
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Private room access denied.");
        }
        if (active) setSummary(data.room as RoomPublicSummary);
      })
      .catch((err: unknown) => {
        if (active) {
          setAccessError(
            err instanceof Error ? err.message : "Invalid or expired invitation."
          );
        }
      })
      .finally(() => {
        if (active) setLoadingRoom(false);
      });

    return () => {
      active = false;
    };
  }, [inviteToken, roomId]);

  const startCamera = useCallback(
    async (opts?: { deviceId?: string; facing?: "user" | "environment" }) => {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setPermissionError(
          "Your browser does not support camera access over this connection. Try Chrome, Safari, or HTTPS."
        );
        return null;
      }

      setPermissionError(null);
      try {
        if (localStreamRef.current) {
          const prev = localStreamRef.current;
          localStreamRef.current = null;
          prev.getTracks().forEach((t) => t.stop());
        }

        const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
        const videoConstraint: MediaTrackConstraints = opts?.deviceId
          ? {
              deviceId: { exact: opts.deviceId },
              width: { ideal: 1280 },
              height: { ideal: 960 },
            }
          : {
              facingMode: opts?.facing ?? facingMode,
              width: { ideal: isMobile ? 720 : 1280 },
              height: { ideal: isMobile ? 960 : 960 },
            };

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: videoConstraint,
            audio: { echoCancellation: true, noiseSuppression: true },
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: videoConstraint,
            audio: false,
          });
        }

        localStreamRef.current = stream;
        setLocalStream(stream);
        setCameraEnabled(true);
        setMicEnabled(stream.getAudioTracks().length > 0);

        const list = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        const videoInputs = list.filter((d) => d.kind === "videoinput");
        setDevices(videoInputs);
        const activeTrack = stream.getVideoTracks()[0];
        const activeId = activeTrack?.getSettings().deviceId || "";
        if (activeId) setSelectedDeviceId(activeId);

        if (activeTrack) {
          activeTrack.addEventListener("ended", () => {
            if (localStreamRef.current !== stream) return;
            setCameraEnabled(false);
            setPermissionError(
              "Camera stream interrupted. Tap Retry Camera to reconnect."
            );
            socketRef.current?.emit("presence:media", {
              cameraEnabled: false,
              streamActive: false,
            });
          });
        }

        return stream;
      } catch (err) {
        const name = err instanceof DOMException ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setPermissionError(
            "Camera access was blocked. Allow camera permission in your browser bar and tap Retry Camera."
          );
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setPermissionError(
            "No camera detected on this device. Connect a camera and tap Retry Camera."
          );
        } else if (name === "NotReadableError" || name === "TrackStartError") {
          setPermissionError(
            "Camera is in use by another app or tab. Close it and tap Retry Camera."
          );
        } else {
          setPermissionError(
            "Could not start your camera. Check permissions and tap Retry Camera."
          );
        }
        return null;
      }
    },
    [facingMode]
  );

  useEffect(() => {
    return () => {
      activeCountdownTimersRef.current.forEach((id) => clearTimeout(id));
      if (localStreamRef.current) {
        const current = localStreamRef.current;
        localStreamRef.current = null;
        current.getTracks().forEach((t) => t.stop());
      }
      socketRef.current?.disconnect();
      boothAudio.stopAmbientMusic();
    };
  }, []);

  useEffect(() => {
    if (!socket || !myRole) return;
    const hasVideoTrack =
      Boolean(localStream?.getVideoTracks().some((t) => t.readyState === "live")) &&
      cameraEnabled;
    socket.emit("presence:media", {
      cameraEnabled,
      micEnabled,
      streamActive: hasVideoTrack,
    });
  }, [cameraEnabled, localStream, micEnabled, myRole, socket]);

  const partnerRole: ParticipantRole | null =
    myRole === "host" ? "guest" : myRole === "guest" ? "host" : null;
  const partner = partnerRole ? snapshot?.participants[partnerRole] : undefined;
  const me = myRole ? snapshot?.participants[myRole] : undefined;

  const { remoteStream, iceState, peerError, reconnectPeer } = useWebRTCPeer({
    socket,
    myRole,
    partnerConnected: Boolean(partner?.connected),
    localStream,
  });

  useEffect(() => {
    if (!snapshot?.sessionStartedAt) return;
    const update = () => {
      setElapsedSeconds(
        Math.max(0, Math.floor((Date.now() - snapshot.sessionStartedAt!) / 1000))
      );
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [snapshot?.sessionStartedAt]);

  const clearCountdownTimers = () => {
    activeCountdownTimersRef.current.forEach((t) => clearTimeout(t));
    activeCountdownTimersRef.current = [];
  };

  const performLocalCapture = useCallback((shotIndex: number, sock: BoothSocketLike) => {
    const snap = snapshotRef.current;
    const role = myRoleRef.current;
    if (!role) return;

    const myParticipant = snap?.participants[role];
    const filterId: FilterId = snap?.syncFilter
      ? snap.sharedFilterId
      : myParticipant?.filterId ?? "vintage-kodak";

    let dataUrl: string | null = null;
    if (localVideoRef.current && localStreamRef.current) {
      dataUrl = captureFilteredVideoFrame(localVideoRef.current, filterId, {
        width: 720,
        height: 900,
        mirrored: mirroredRef.current,
      });
    }
    if (!dataUrl) {
      dataUrl = createPlaceholderCapture(
        myParticipant?.displayName || "You",
        filterId,
        720,
        900
      );
    }

    boothAudio.playShutterSound();
    setFlashActive(true);
    setTimeout(() => setFlashActive(false), 520);
    setCountdownVisible(false);
    setCountdownVal(null);

    sock.emit("shot:captured", {
      shotIndex,
      dataUrl,
      filterId,
    });
  }, []);

  const measureClockOffset = useCallback((sock: BoothSocketLike) => {
    const samples: { offset: number; rtt: number }[] = [];
    let count = 0;

    const sendPing = () => {
      const clientSentAt = Date.now();
      sock.emit(
        "time:ping",
        { clientSentAt },
        (res: { clientSentAt: number; serverNow: number }) => {
          const clientReceivedAt = Date.now();
          const rtt = clientReceivedAt - res.clientSentAt;
          const estimatedServerAtMidpoint = res.serverNow;
          const clientMidpoint = res.clientSentAt + rtt / 2;
          const offset = estimatedServerAtMidpoint - clientMidpoint;
          samples.push({ offset, rtt });
          count += 1;

          if (count < 4) {
            setTimeout(sendPing, 120);
          } else {
            samples.sort((a, b) => a.rtt - b.rtt);
            clockOffsetRef.current = samples[0].offset;
            setRttMs(Math.round(samples[0].rtt));
          }
        }
      );
    };

    sendPing();
  }, []);

  const handleJoinBooth = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setJoinError(null);
    if (!displayName.trim()) {
      setJoinError("Please enter your display name.");
      return;
    }

    setJoining(true);
    try {
      await startCamera();

      const tabKey = `tb_participant_${roomId}`;
      const existingParticipantId =
        typeof window !== "undefined"
          ? window.sessionStorage.getItem(tabKey) || undefined
          : undefined;

      socketRef.current?.disconnect();
      const sock = await createBoothTransport({ roomId, inviteToken });
      socketRef.current = sock;

      sock.on("connect_error", () => {
        setJoining(false);
        setJoinError(
          "Unable to connect to the live booth server. Verify Supabase or Realtime configuration."
        );
        sock.disconnect();
      });

      sock.on("connect", () => {
        setSocketConnected(true);
        measureClockOffset(sock);

        sock.emit(
          "room:join",
          {
            roomId,
            inviteToken,
            passcode: passcode.trim() || undefined,
            participantId: existingParticipantId,
            displayName: displayName.trim(),
            city: city.trim(),
            preferredRole,
            userId: authUser?.id ?? null,
          },
          (res: {
            ok: boolean;
            error?: string;
            role?: ParticipantRole;
            participantId?: string;
            snapshot?: RoomSnapshot;
          }) => {
            setJoining(false);
            if (!res.ok || !res.snapshot || !res.role || !res.participantId) {
              setJoinError(res.error || "Unable to join this private booth.");
              sock.disconnect();
              return;
            }

            if (typeof window !== "undefined") {
              window.sessionStorage.setItem(tabKey, res.participantId);
              window.sessionStorage.setItem(
                `tb_profile_${roomId}`,
                JSON.stringify({
                  displayName: displayName.trim(),
                  city: city.trim(),
                  preferredRole: res.role,
                  passcode: passcode.trim() || undefined,
                })
              );
            }

            if (authUser) {
              fetch(`/api/rooms/${encodeURIComponent(roomId)}/claim`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ inviteToken }),
              }).catch(() => undefined);
            }

            setMyRole(res.role);
            setSnapshot(res.snapshot);
            setSocket(sock);
          }
        );
      });

      sock.on("disconnect", () => {
        setSocketConnected(false);
      });

      sock.on("room:state", (nextSnapshot: RoomSnapshot) => {
        setSnapshot(nextSnapshot);
      });

      sock.on(
        "capture:scheduled",
        (payload: {
          shotIndex: number;
          serverCaptureAt: number;
          countdownSeconds: number;
          posePrompt: string;
        }) => {
          clearCountdownTimers();
          const localCaptureAt = payload.serverCaptureAt - clockOffsetRef.current;
          const now = Date.now();
          const msUntilCapture = Math.max(400, localCaptureAt - now);

          setCountdownShotIdx(payload.shotIndex);
          setCountdownPose(payload.posePrompt);
          setCountdownVisible(true);

          const step3At = Math.max(0, msUntilCapture - 3000);
          const step2At = Math.max(0, msUntilCapture - 2000);
          const step1At = Math.max(0, msUntilCapture - 1000);

          activeCountdownTimersRef.current.push(
            window.setTimeout(() => {
              setCountdownVal(3);
              boothAudio.playCountdownBeep(3);
            }, step3At),
            window.setTimeout(() => {
              setCountdownVal(2);
              boothAudio.playCountdownBeep(2);
            }, step2At),
            window.setTimeout(() => {
              setCountdownVal(1);
              boothAudio.playCountdownBeep(1);
            }, step1At),
            window.setTimeout(() => {
              performLocalCapture(payload.shotIndex, sock);
            }, msUntilCapture)
          );
        }
      );

      sock.on("reaction:hug", (payload: { fromName: string }) => {
        boothAudio.playWarmChime();
        setHugToast(`${payload.fromName} sent you a warm hug`);
        setTimeout(() => setHugToast(null), 3200);
      });

      sock.on("reaction:heart", (payload: { fromName: string }) => {
        boothAudio.playWarmChime();
        setHeartPulse(payload.fromName);
        setTimeout(() => setHeartPulse(null), 1600);
      });

      sock.on("session:reset", () => {
        clearCountdownTimers();
        setCountdownVisible(false);
      });

      sock.connect();
    } catch (err) {
      setJoining(false);
      setJoinError(
        err instanceof Error ? err.message : "Failed to connect to booth server."
      );
    }
  };

  useEffect(() => {
    if (!socket || !socketConnected) return;
    const id = setInterval(() => measureClockOffset(socket), 25_000);
    return () => clearInterval(id);
  }, [measureClockOffset, socket, socketConnected]);

  const toggleCamera = () => {
    const tracks = localStream?.getVideoTracks() ?? [];
    const next = !cameraEnabled;
    tracks.forEach((t) => {
      t.enabled = next;
    });
    setCameraEnabled(next);
  };

  const toggleMic = () => {
    const tracks = localStream?.getAudioTracks() ?? [];
    const next = !micEnabled;
    tracks.forEach((t) => {
      t.enabled = next;
    });
    setMicEnabled(next);
  };

  const switchFacing = () => {
    const next = facingMode === "user" ? "environment" : "user";
    setFacingMode(next);
    setMirrored(next === "user");
    void startCamera({ facing: next });
  };

  const selectDevice = (deviceId: string) => {
    setSelectedDeviceId(deviceId);
    void startCamera({ deviceId });
  };

  const copyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore
    }
  };

  const activeFilter: FilterId = snapshot
    ? snapshot.syncFilter
      ? snapshot.sharedFilterId
      : me?.filterId ?? snapshot.sharedFilterId
    : "vintage-kodak";

  const partnerFilter: FilterId = snapshot
    ? snapshot.syncFilter
      ? snapshot.sharedFilterId
      : partner?.filterId ?? snapshot.sharedFilterId
    : "vintage-kodak";

  const statusText = snapshot
    ? ROOM_STATUS_COPY[snapshot.status] ?? "Waiting for your person."
    : "";

  if (loadingRoom) {
    return (
      <div className="min-h-screen text-graphite">
        <Navbar compact />
        <div className="flex min-h-[70vh] items-center justify-center text-base font-light text-muted-brown">
          Opening private booth...
        </div>
      </div>
    );
  }

  if (accessError) {
    return (
      <div className="min-h-screen text-graphite">
        <Navbar compact />
        <main className="mx-auto max-w-md px-4 py-20 text-center">
          <LiquidGlass className="rounded-[28px] p-8">
            <Lock className="mx-auto mb-4 h-6 w-6 text-graphite/70" strokeWidth={1.5} />
            <h1 className="text-2xl font-light text-graphite">Private Photobooth</h1>
            <p className="mt-2 text-sm font-light leading-relaxed text-muted-brown">
              {accessError}
            </p>
            <Link
              href="/booth"
              className="mt-6 inline-block rounded-full bg-graphite px-6 py-2.5 text-xs font-medium text-ivory"
            >
              Create or Join a Booth
            </Link>
          </LiquidGlass>
        </main>
      </div>
    );
  }

  if (!snapshot || !myRole) {
    return (
      <div className="min-h-screen text-graphite">
        <Navbar compact />
        <main className="mx-auto max-w-lg px-4 py-14 sm:px-6">
          <LiquidGlass className="rounded-[30px] p-6 shadow-glass-lg sm:p-8">
            <div className="mb-5 flex items-center justify-between border-b border-graphite/10 pb-3">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-brown">
                Booth · {roomId}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-0.5 font-mono text-[10px] text-graphite">
                <Lock className="h-3 w-3" />
                {summary?.participantCount ?? 0}/2
              </span>
            </div>

            <h1 className="text-3xl font-light tracking-[-0.025em] text-graphite">
              {summary?.hostName
                ? `${summary.hostName} is waiting inside.`
                : "Step inside your booth."}
            </h1>
            <p className="mt-1.5 text-sm font-light text-muted-brown">
              Enter your name so your partner sees you once your camera connects.
            </p>

            <form onSubmit={handleJoinBooth} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                  Your Display Name *
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Aarya"
                  maxLength={40}
                  className="w-full rounded-xl border border-graphite/10 bg-white/75 px-3.5 py-2.5 text-sm text-graphite focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                  Your City (optional)
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Pune"
                  maxLength={40}
                  className="w-full rounded-xl border border-graphite/10 bg-white/75 px-3.5 py-2.5 text-sm text-graphite focus:bg-white focus:outline-none"
                />
              </div>

              {summary?.requiresPasscode && (
                <div>
                  <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                    Room Passcode *
                  </label>
                  <input
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Enter secret passcode"
                    className="w-full rounded-xl border border-graphite/10 bg-white/75 px-3.5 py-2.5 text-sm text-graphite focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              {joinError && (
                <p className="rounded-xl bg-blush/80 px-3.5 py-2 text-xs text-graphite">
                  {joinError}
                </p>
              )}

              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={joining}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-graphite px-5 py-3 text-sm font-medium text-ivory shadow-tactile disabled:opacity-60"
              >
                {joining ? "Connecting Camera..." : "Connect Camera & Enter Booth"}
                <ArrowRight className="h-4 w-4" />
              </motion.button>
            </form>
          </LiquidGlass>
        </main>
      </div>
    );
  }

  const hostName = snapshot.participants.host?.displayName || "Partner 1";
  const guestName = snapshot.participants.guest?.displayName || "Partner 2";
  const partnerUserId = partner?.userId ?? null;
  const isCompleted =
    snapshot.status === "completed" && snapshot.shots.every(Boolean);

  if (isCompleted) {
    return (
      <div className="relative min-h-screen overflow-hidden text-graphite">
        <Navbar compact />

        {/* Stage 1 Background: Frozen blurred camera silhouettes softly fading back */}
        <div className="pointer-events-none fixed inset-x-0 top-20 -z-10 mx-auto max-w-5xl px-4 opacity-20 blur-xl">
          <div className="grid grid-cols-2 gap-4">
            <div className="aspect-[4/4.5] rounded-[28px] bg-champagne/40" />
            <div className="aspect-[4/4.5] rounded-[28px] bg-blush/50" />
          </div>
        </div>

        <main className="px-3 py-4 sm:px-6">
          <PhotoStripGenerator
            roomId={roomId}
            inviteToken={inviteToken}
            shots={snapshot.shots}
            hostName={hostName}
            guestName={guestName}
            hostCity={snapshot.participants.host?.city}
            guestCity={snapshot.participants.guest?.city}
            partnerUserId={partnerUserId}
            myRole={myRole}
            hasPartner={Boolean(partner?.connected)}
            pendingRetake={snapshot.pendingRetake}
            onRequestRetakeSession={() =>
              socket?.emit("retake:request", { shotIndex: -1 })
            }
            onRespondRetake={(approve) =>
              socket?.emit("retake:respond", { approve })
            }
          />
        </main>
      </div>
    );
  }

  const isShooting = snapshot.status === "shooting";
  const canToggleReady = Boolean(partner?.connected) && !isShooting;

  return (
    <div className="min-h-screen text-graphite">
      <Navbar compact />

      <main className="mx-auto max-w-6xl space-y-5 px-3 py-5 sm:px-6 sm:py-6">
        {/* Small Minimal Room Status Pill Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="liquid-glass-pill inline-flex items-center gap-2.5 rounded-full px-4 py-1.5">
            <span className="animate-rec-blink inline-block h-2 w-2 rounded-full bg-[#D96B6B]" />
            <span className="text-xs font-medium text-graphite">{statusText}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
            <span className="liquid-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-graphite">
              {socketConnected ? (
                <Wifi className="h-3 w-3 text-[#6CA982]" />
              ) : (
                <WifiOff className="h-3 w-3 text-[#D96B6B]" />
              )}
              {socketConnected
                ? rttMs !== null
                  ? `Synced ±${Math.max(5, Math.round(rttMs / 2))}ms`
                  : "Connected"
                : "Reconnecting..."}
            </span>

            <span className="liquid-glass-pill rounded-full px-3 py-1.5 text-muted-brown">
              {formatTimer(elapsedSeconds)}
            </span>

            <button
              type="button"
              onClick={copyShareUrl}
              className="liquid-glass-pill inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-graphite hover:bg-white"
            >
              {copiedLink ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiedLink ? "Copied" : "Invite Link"}
            </button>

            <button
              type="button"
              onClick={() =>
                setMobileLayout((m) => (m === "stacked" ? "split" : "stacked"))
              }
              className="liquid-glass-pill inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-graphite md:hidden"
            >
              {mobileLayout === "stacked" ? (
                <>
                  <Columns2 className="h-3 w-3" />
                  Split
                </>
              ) : (
                <>
                  <Rows2 className="h-3 w-3" />
                  Portrait
                </>
              )}
            </button>
          </div>
        </div>

        {/* Two Translucent Camera Windows with Participant Names Underneath */}
        <div className="relative">
          <div
            className={`grid gap-4 sm:gap-6 ${
              mobileLayout === "split"
                ? "grid-cols-2"
                : "grid-cols-1 md:grid-cols-2"
            }`}
          >
            {myRole === "host" ? (
              <>
                <CameraPreview
                  stream={localStream}
                  videoRef={localVideoRef}
                  displayName={me?.displayName || displayName}
                  city={me?.city || city}
                  filterId={activeFilter}
                  cameraEnabled={cameraEnabled}
                  micEnabled={micEnabled}
                  mirrored={mirrored}
                  ready={Boolean(me?.ready)}
                  permissionError={permissionError}
                  devices={devices}
                  selectedDeviceId={selectedDeviceId}
                  onToggleCamera={toggleCamera}
                  onToggleMic={toggleMic}
                  onSwitchFacing={switchFacing}
                  onSelectDevice={selectDevice}
                  onToggleMirror={() => setMirrored((m) => !m)}
                  onRetryCamera={() => void startCamera()}
                  aspectClass={
                    mobileLayout === "split"
                      ? "aspect-[3/4]"
                      : "aspect-[3/4] md:aspect-[4/4.4]"
                  }
                />
                <PartnerCamera
                  partner={partner}
                  remoteStream={remoteStream}
                  filterId={partnerFilter}
                  iceState={iceState}
                  peerError={peerError}
                  shareUrl={shareUrl}
                  surpriseUrl={surpriseUrl}
                  onReconnectPeer={reconnectPeer}
                  onSendHeart={() => socket?.emit("reaction:heart")}
                  aspectClass={
                    mobileLayout === "split"
                      ? "aspect-[3/4]"
                      : "aspect-[3/4] md:aspect-[4/4.4]"
                  }
                />
              </>
            ) : (
              <>
                <PartnerCamera
                  partner={partner}
                  remoteStream={remoteStream}
                  filterId={partnerFilter}
                  iceState={iceState}
                  peerError={peerError}
                  shareUrl={shareUrl}
                  surpriseUrl={surpriseUrl}
                  onReconnectPeer={reconnectPeer}
                  onSendHeart={() => socket?.emit("reaction:heart")}
                  aspectClass={
                    mobileLayout === "split"
                      ? "aspect-[3/4]"
                      : "aspect-[3/4] md:aspect-[4/4.4]"
                  }
                />
                <CameraPreview
                  stream={localStream}
                  videoRef={localVideoRef}
                  displayName={me?.displayName || displayName}
                  city={me?.city || city}
                  filterId={activeFilter}
                  cameraEnabled={cameraEnabled}
                  micEnabled={micEnabled}
                  mirrored={mirrored}
                  ready={Boolean(me?.ready)}
                  permissionError={permissionError}
                  devices={devices}
                  selectedDeviceId={selectedDeviceId}
                  onToggleCamera={toggleCamera}
                  onToggleMic={toggleMic}
                  onSwitchFacing={switchFacing}
                  onSelectDevice={selectDevice}
                  onToggleMirror={() => setMirrored((m) => !m)}
                  onRetryCamera={() => void startCamera()}
                  aspectClass={
                    mobileLayout === "split"
                      ? "aspect-[3/4]"
                      : "aspect-[3/4] md:aspect-[4/4.4]"
                  }
                />
              </>
            )}
          </div>

          <Countdown
            visible={countdownVisible}
            shotIndex={countdownShotIdx}
            countValue={countdownVal}
            posePrompt={countdownPose}
            flashActive={flashActive}
          />

          {/* Subtle Virtual Hug Glass Toast */}
          <AnimatePresence>
            {hugToast && (
              <motion.div
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8 }}
                className="pointer-events-none fixed inset-x-0 bottom-8 z-40 flex justify-center px-4"
              >
                <div className="liquid-glass inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-light text-graphite shadow-glass-lg">
                  <Sparkles className="h-4 w-4 text-champagne" />
                  <span>{hugToast}</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Subtle Synchronized Pulse */}
          <AnimatePresence>
            {heartPulse && (
              <motion.div
                initial={{ opacity: 0, scale: 0.65 }}
                animate={{ opacity: [0, 0.9, 0], scale: [0.65, 1.12, 1.25] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.4 }}
                className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center"
              >
                <div className="liquid-glass flex h-16 w-16 items-center justify-center rounded-full shadow-glass-lg">
                  <Heart className="h-7 w-7 fill-graphite text-graphite" />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Large Central Shimmer Capture / Ready Button */}
        <div className="flex flex-col items-center gap-2.5 py-2">
          <div className="relative flex items-center justify-center">
            <motion.button
              whileHover={canToggleReady ? { scale: 1.04 } : undefined}
              whileTap={canToggleReady ? { scale: 0.94 } : undefined}
              type="button"
              disabled={!canToggleReady}
              onClick={() => socket?.emit("booth:ready", { ready: !me?.ready })}
              aria-label="I'm Ready for the Shoot"
              className={`group relative flex h-20 w-20 items-center justify-center rounded-full border-2 p-1.5 transition-all ${
                me?.ready
                  ? "border-graphite bg-blush shadow-glass-lg"
                  : "border-white/90 bg-white/60 shadow-glass-lg backdrop-blur-xl"
              } disabled:cursor-not-allowed disabled:opacity-45`}
            >
              <span
                className={`relative flex h-full w-full items-center justify-center overflow-hidden rounded-full transition-colors ${
                  me?.ready
                    ? "bg-graphite text-ivory"
                    : "bg-graphite text-ivory group-hover:bg-burgundy-dark"
                }`}
              >
                <span className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-light-sweep" />
                {me?.ready ? (
                  <Check className="h-6 w-6" />
                ) : (
                  <Camera className="h-6 w-6" strokeWidth={1.6} />
                )}
              </span>
            </motion.button>
          </div>

          <p className="text-center text-xs font-normal text-graphite">
            {isShooting
              ? "Capturing 4 synchronized frames..."
              : !partner?.connected
              ? "Waiting for your partner to enter the booth"
              : me?.ready && !partner.ready
              ? `Ready — waiting for ${partner.displayName} to tap capture`
              : !me?.ready && partner.ready
              ? `${partner.displayName} is ready — tap to begin countdown`
              : "Tap shutter when you're both ready"}
          </p>
        </div>

        {/* Film Stock Selector */}
        <FilterSelector
          activeFilter={activeFilter}
          syncFilter={snapshot.syncFilter}
          disabled={isShooting}
          onSelectFilter={(filterId) =>
            socket?.emit("filter:change", { filterId })
          }
          onToggleSync={(syncFilter) =>
            socket?.emit("filter:change", { syncFilter })
          }
        />

        {/* Exposure Roll & Retake Consent */}
        <PhotoCapture
          shots={snapshot.shots}
          currentShotIndex={snapshot.currentShotIndex}
          isShooting={isShooting}
          hasPartner={Boolean(partner?.connected)}
          myRole={myRole}
          pendingRetake={snapshot.pendingRetake}
          onRequestRetakeShot={(shotIndex) =>
            socket?.emit("retake:request", { shotIndex })
          }
          onRespondRetake={(approve) =>
            socket?.emit("retake:respond", { approve })
          }
        />

        {/* Poses, Couple Quiz, Notes & Ambient Audio */}
        <BoothExtrasBar
          activePose={snapshot.activePose}
          activeChallenge={snapshot.activeChallenge}
          quiz={snapshot.quiz}
          messages={snapshot.messages}
          myRole={myRole}
          hostName={hostName}
          guestName={guestName}
          musicPlaying={musicPlaying}
          onDrawPose={(kind) => socket?.emit("pose:draw", { kind })}
          onAnswerQuiz={(questionIndex, answer) =>
            socket?.emit("quiz:answer", { questionIndex, answer })
          }
          onNextQuiz={(questionIndex) =>
            socket?.emit("quiz:next", { questionIndex })
          }
          onSendHug={() => socket?.emit("reaction:hug")}
          onSendHeart={() => socket?.emit("reaction:heart")}
          onSendNote={(text) => socket?.emit("chat:send", { text })}
          onToggleMusic={() => {
            const playing = boothAudio.toggleAmbientMusic();
            setMusicPlaying(playing);
          }}
        />
      </main>
    </div>
  );
}
