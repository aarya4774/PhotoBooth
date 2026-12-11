export type RoomStatus =
  | "waiting"
  | "arrived"
  | "cameras_connected"
  | "ready"
  | "shooting"
  | "completed";

export type ParticipantRole = "host" | "guest";

export type FilterId =
  | "original"
  | "classic-bw"
  | "vintage-kodak"
  | "disposable"
  | "soft-pink"
  | "dreamy-blur"
  | "retro-90s"
  | "film-grain"
  | "high-contrast"
  | "sepia";

export type StripTemplateId =
  | "classic-bw"
  | "vintage-film"
  | "soft-pink"
  | "purikura"
  | "editorial"
  | "y2k-disposable";

export type StripLayout = "portrait" | "landscape";

export type StickerId =
  | "heart-seal"
  | "starburst"
  | "crescent"
  | "film-reel"
  | "postage"
  | "ribbon"
  | "camera-mark"
  | "sparkle-duo";

export interface ParticipantState {
  participantId: string;
  role: ParticipantRole;
  displayName: string;
  city: string;
  connected: boolean;
  cameraEnabled: boolean;
  micEnabled: boolean;
  streamActive: boolean;
  ready: boolean;
  filterId: FilterId;
  userId?: string | null;
  joinedAt: number;
}

export interface CapturedShotPair {
  shotIndex: number; // 0..3
  hostFrameDataUrl: string | null;
  guestFrameDataUrl: string | null;
  hostName: string;
  guestName: string;
  hostFilterId: FilterId;
  guestFilterId: FilterId;
  posePrompt: string;
  capturedAt: number;
}

export interface ChatNote {
  id: string;
  senderRole: ParticipantRole;
  senderName: string;
  text: string;
  createdAt: number;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
}

export interface QuizAnswerState {
  questionIndex: number;
  hostAnswer?: string;
  guestAnswer?: string;
}

export interface RetakeConsentState {
  shotIndex: number; // -1 means entire session retake
  requestedBy: ParticipantRole;
  requesterName: string;
  approvedByPartner: boolean;
}

export interface RoomPublicSummary {
  roomId: string;
  surpriseMode: boolean;
  teaserNote: string;
  requiresPasscode: boolean;
  expiresAt: number;
  status: RoomStatus;
  participantCount: number;
  hostName?: string;
  hostCity?: string;
}

export interface RoomSnapshot {
  roomId: string;
  status: RoomStatus;
  surpriseMode: boolean;
  teaserNote: string;
  expiresAt: number;
  createdAt: number;
  sessionStartedAt: number | null;
  participants: Partial<Record<ParticipantRole, ParticipantState>>;
  syncFilter: boolean;
  sharedFilterId: FilterId;
  currentShotIndex: number; // 0..3
  activePose: string;
  activeChallenge: string;
  shots: (CapturedShotPair | null)[]; // length 4
  pendingRetake: RetakeConsentState | null;
  quiz: QuizAnswerState;
  messages: ChatNote[];
}

export interface StripCustomization {
  templateId: StripTemplateId;
  layout: StripLayout;
  coupleNames: string;
  dateLabel: string;
  customMessage: string;
  locationLabel: string;
  backgroundColor: string;
  borderSize: "tight" | "classic" | "editorial";
  grainAmount: number; // 0..100
  stickers: StickerId[];
  handwrittenNotes: string[]; // up to 4 captions
  showTimestamps: boolean;
}

export interface MemoryRecord {
  id: string;
  roomId: string;
  ownerUserId: string;
  partnerUserId: string | null;
  coupleNames: string;
  locationLabel: string;
  caption: string;
  customMessage: string;
  templateId: StripTemplateId;
  layout: StripLayout;
  stripUrl: string;
  frameUrls: string[];
  isFavorite: boolean;
  capturedAt: string;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  city: string;
}
