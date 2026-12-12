"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { BoothSocketLike } from "@/lib/booth/realtimeTransport";
import type { ParticipantRole } from "@/lib/types";

interface UseWebRTCPeerOptions {
  socket: BoothSocketLike | null;
  myRole: ParticipantRole | null;
  partnerConnected: boolean;
  localStream: MediaStream | null;
}

function getIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ];

  const turnUrl = process.env.NEXT_PUBLIC_TURN_URL?.trim();
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: process.env.NEXT_PUBLIC_TURN_USERNAME?.trim() || undefined,
      credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL?.trim() || undefined,
    });
  }
  return servers;
}

export function useWebRTCPeer({
  socket,
  myRole,
  partnerConnected,
  localStream,
}: UseWebRTCPeerOptions) {
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const makingOfferRef = useRef(false);
  const ignoreOfferRef = useRef(false);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const localStreamRef = useRef<MediaStream | null>(localStream);
  localStreamRef.current = localStream;

  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [iceState, setIceState] = useState<RTCIceConnectionState>("new");
  const [peerError, setPeerError] = useState<string | null>(null);

  const polite = myRole === "guest";

  const syncLocalTracks = useCallback((pc: RTCPeerConnection, stream: MediaStream | null) => {
    const senders = pc.getSenders();
    const audioTrack = stream?.getAudioTracks()[0] ?? null;
    const videoTrack = stream?.getVideoTracks()[0] ?? null;

    const videoSender = senders.find((s) => s.track?.kind === "video");
    const audioSender = senders.find((s) => s.track?.kind === "audio");

    if (videoTrack) {
      if (videoSender) {
        void videoSender.replaceTrack(videoTrack);
      } else {
        const trans = pc
          .getTransceivers()
          .find((t) => t.receiver.track.kind === "video");
        if (trans && trans.sender) {
          trans.direction = "sendrecv";
          void trans.sender.replaceTrack(videoTrack);
        } else if (stream) {
          pc.addTrack(videoTrack, stream);
        }
      }
    }

    if (audioTrack) {
      if (audioSender) {
        void audioSender.replaceTrack(audioTrack);
      } else {
        const trans = pc
          .getTransceivers()
          .find((t) => t.receiver.track.kind === "audio");
        if (trans && trans.sender) {
          trans.direction = "sendrecv";
          void trans.sender.replaceTrack(audioTrack);
        } else if (stream) {
          pc.addTrack(audioTrack, stream);
        }
      }
    }
  }, []);

  const createPeerConnection = useCallback(() => {
    if (!socket || !myRole) return null;

    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }

    const pc = new RTCPeerConnection({
      iceServers: getIceServers(),
    });
    pcRef.current = pc;
    pendingCandidatesRef.current = [];
    setPeerError(null);

    const inboundStream = new MediaStream();

    pc.ontrack = (event) => {
      if (event.streams && event.streams[0]) {
        setRemoteStream(event.streams[0]);
      } else {
        inboundStream.addTrack(event.track);
        setRemoteStream(new MediaStream(inboundStream.getTracks()));
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit("webrtc:signal", {
          type: "ice-candidate",
          data: event.candidate.toJSON(),
        });
      }
    };

    pc.oniceconnectionstatechange = () => {
      const state = pc.iceConnectionState;
      setIceState(state);
      if (state === "connected" || state === "completed") {
        setPeerError(null);
      } else if (state === "failed") {
        setPeerError("Peer video connection interrupted. Trying to reconnect...");
        pc.restartIce();
      }
    };

    pc.onnegotiationneeded = async () => {
      if (!partnerConnected) return;
      // Avoid racing initial offer from guest before host sends first offer
      if (myRole === "guest" && !pc.remoteDescription) return;
      try {
        makingOfferRef.current = true;
        await pc.setLocalDescription();
        if (pc.localDescription) {
          socket.emit("webrtc:signal", {
            type: "description",
            data: pc.localDescription.toJSON(),
          });
        }
      } catch {
        // Safe to ignore transient negotiation errors
      } finally {
        makingOfferRef.current = false;
      }
    };

    // Always pre-allocate transceivers so media can flow both ways
    if (localStreamRef.current) {
      syncLocalTracks(pc, localStreamRef.current);
    } else {
      pc.addTransceiver("video", { direction: "recvonly" });
      pc.addTransceiver("audio", { direction: "recvonly" });
    }

    return pc;
  }, [myRole, partnerConnected, socket, syncLocalTracks]);

  // Create or tear down peer connection when partner presence changes
  useEffect(() => {
    if (!socket || !myRole || !partnerConnected) {
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
      setRemoteStream(null);
      setIceState("new");
      return;
    }

    createPeerConnection();

    return () => {
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
    };
  }, [createPeerConnection, myRole, partnerConnected, socket]);

  // Push local camera/mic track updates into active RTCPeerConnection
  useEffect(() => {
    if (!pcRef.current || !localStream) return;
    syncLocalTracks(pcRef.current, localStream);
  }, [localStream, syncLocalTracks]);

  // Handle incoming signaling messages (Polite Peer Pattern + Ready Handshake)
  useEffect(() => {
    if (!socket || !myRole || !partnerConnected) return;

    const sendOffer = async (pc: RTCPeerConnection) => {
      try {
        makingOfferRef.current = true;
        await pc.setLocalDescription();
        if (pc.localDescription) {
          socket.emit("webrtc:signal", {
            type: "description",
            data: pc.localDescription.toJSON(),
          });
        }
      } catch {
        // ignore
      } finally {
        makingOfferRef.current = false;
      }
    };

    const handleSignal = async (payload: {
      fromRole: ParticipantRole;
      type: string;
      data: unknown;
    }) => {
      let pc = pcRef.current;
      if (!pc) {
        pc = createPeerConnection();
      }
      if (!pc) return;

      try {
        if (payload.type === "ready") {
          // Guest signals it has mounted listeners -> Host safely initiates offer
          if (myRole === "host") {
            await sendOffer(pc);
          }
          return;
        }

        if (payload.type === "description") {
          const description = payload.data as RTCSessionDescriptionInit;
          const offerCollision =
            description.type === "offer" &&
            (makingOfferRef.current || pc.signalingState !== "stable");

          ignoreOfferRef.current = !polite && offerCollision;
          if (ignoreOfferRef.current) {
            return;
          }

          await pc.setRemoteDescription(description);

          while (pendingCandidatesRef.current.length > 0) {
            const candidate = pendingCandidatesRef.current.shift();
            if (candidate) {
              await pc.addIceCandidate(candidate).catch(() => undefined);
            }
          }

          if (description.type === "offer") {
            await pc.setLocalDescription();
            if (pc.localDescription) {
              socket.emit("webrtc:signal", {
                type: "description",
                data: pc.localDescription.toJSON(),
              });
            }
          }
        } else if (payload.type === "ice-candidate") {
          const candidate = payload.data as RTCIceCandidateInit;
          if (!pc.remoteDescription) {
            pendingCandidatesRef.current.push(candidate);
          } else {
            await pc.addIceCandidate(candidate).catch(() => undefined);
          }
        }
      } catch {
        setPeerError("Trouble syncing video stream. Tap Reconnect if needed.");
      }
    };

    socket.on("webrtc:signal", handleSignal);
    // Notify partner that signaling listener is mounted and ready
    socket.emit("webrtc:signal", { type: "ready", data: null });

    return () => {
      socket.off("webrtc:signal", handleSignal);
    };
  }, [createPeerConnection, myRole, partnerConnected, polite, socket]);

  const reconnectPeer = useCallback(() => {
    const pc = createPeerConnection();
    if (pc && socket) {
      void (async () => {
        try {
          makingOfferRef.current = true;
          await pc.setLocalDescription();
          if (pc.localDescription) {
            socket.emit("webrtc:signal", {
              type: "description",
              data: pc.localDescription.toJSON(),
            });
          }
        } catch {
          // ignore
        } finally {
          makingOfferRef.current = false;
        }
      })();
    }
  }, [createPeerConnection, socket]);

  return {
    remoteStream,
    iceState,
    peerError,
    reconnectPeer,
  };
}
