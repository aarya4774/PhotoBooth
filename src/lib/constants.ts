import type { FilterId, QuizQuestion, StickerId, StripTemplateId } from "./types";

export interface FilterDefinition {
  id: FilterId;
  label: string;
  shortLabel: string;
  description: string;
  cssFilter: string;
  vignetteOpacity: number;
  grainStrength: number;
  tintOverlay?: string;
  tintBlend?: "multiply" | "screen" | "soft-light" | "overlay";
  dateStamp?: boolean;
}

export const FILTERS: FilterDefinition[] = [
  {
    id: "original",
    label: "Natural Paper",
    shortLabel: "Natural",
    description: "True-to-life warmth with gentle booth lighting",
    cssFilter: "contrast(1.03) saturate(1.02) brightness(1.01)",
    vignetteOpacity: 0.12,
    grainStrength: 0.06,
  },
  {
    id: "classic-bw",
    label: "Classic Silver B&W",
    shortLabel: "B&W",
    description: "Silver-halide monochrome with velvety blacks",
    cssFilter: "grayscale(1) contrast(1.18) brightness(1.02)",
    vignetteOpacity: 0.24,
    grainStrength: 0.16,
  },
  {
    id: "vintage-kodak",
    label: "Vintage Kodak Warmth",
    shortLabel: "Kodak",
    description: "Golden Portra highlights and nostalgic amber shadows",
    cssFilter: "sepia(0.24) saturate(1.18) contrast(1.08) brightness(1.02) hue-rotate(-6deg)",
    vignetteOpacity: 0.22,
    grainStrength: 0.14,
    tintOverlay: "rgba(232, 168, 108, 0.14)",
    tintBlend: "soft-light",
  },
  {
    id: "disposable",
    label: "90s Disposable",
    shortLabel: "Disposable",
    description: "Direct flash pop, cool shadows, and date-stamp nostalgia",
    cssFilter: "contrast(1.22) saturate(1.14) brightness(1.04) hue-rotate(4deg)",
    vignetteOpacity: 0.34,
    grainStrength: 0.2,
    tintOverlay: "rgba(56, 118, 110, 0.12)",
    tintBlend: "soft-light",
    dateStamp: true,
  },
  {
    id: "soft-pink",
    label: "Soft Pink Romance",
    shortLabel: "Blush",
    description: "Dusty rose halation and gentle skin warmth",
    cssFilter: "sepia(0.14) saturate(1.08) contrast(0.98) brightness(1.05)",
    vignetteOpacity: 0.18,
    grainStrength: 0.1,
    tintOverlay: "rgba(232, 191, 197, 0.28)",
    tintBlend: "soft-light",
  },
  {
    id: "dreamy-blur",
    label: "Dreamy Halation",
    shortLabel: "Dreamy",
    description: "Soft diffusion lens glow for late-night calls",
    cssFilter: "blur(0.75px) brightness(1.07) contrast(0.95) saturate(1.06)",
    vignetteOpacity: 0.2,
    grainStrength: 0.08,
    tintOverlay: "rgba(247, 241, 232, 0.18)",
    tintBlend: "screen",
  },
  {
    id: "retro-90s",
    label: "Retro 90s Fade",
    shortLabel: "90s Fade",
    description: "Lifted matte shadows and sun-faded Fujifilm tones",
    cssFilter: "contrast(0.92) saturate(0.86) sepia(0.18) brightness(1.04)",
    vignetteOpacity: 0.24,
    grainStrength: 0.18,
    tintOverlay: "rgba(180, 160, 145, 0.16)",
    tintBlend: "overlay",
  },
  {
    id: "film-grain",
    label: "35mm Grain",
    shortLabel: "35mm Grain",
    description: "Pushed ISO 1600 texture with crisp analog grit",
    cssFilter: "contrast(1.12) saturate(0.94) brightness(0.99)",
    vignetteOpacity: 0.28,
    grainStrength: 0.34,
  },
  {
    id: "high-contrast",
    label: "Noir Contrast",
    shortLabel: "Contrast",
    description: "Dramatic editorial monochrome with deep curtain contrast",
    cssFilter: "grayscale(1) contrast(1.48) brightness(0.96)",
    vignetteOpacity: 0.36,
    grainStrength: 0.2,
  },
  {
    id: "sepia",
    label: "Archival Sepia",
    shortLabel: "Sepia",
    description: "Warm darkroom sepia print from an old shoebox",
    cssFilter: "sepia(0.78) contrast(1.08) brightness(0.99) saturate(0.9)",
    vignetteOpacity: 0.28,
    grainStrength: 0.16,
    tintOverlay: "rgba(138, 113, 103, 0.16)",
    tintBlend: "multiply",
  },
];

export const FILTER_MAP: Record<FilterId, FilterDefinition> = Object.fromEntries(
  FILTERS.map((f) => [f.id, f])
) as Record<FilterId, FilterDefinition>;

export interface StripTemplateDefinition {
  id: StripTemplateId;
  code: string;
  name: string;
  subtitle: string;
  defaultBg: string;
  textColor: string;
  accentColor: string;
  frameBorderColor: string;
  badgeLabel: string;
}

export const STRIP_TEMPLATES: StripTemplateDefinition[] = [
  {
    id: "classic-bw",
    code: "A",
    name: "Classic Photobooth",
    subtitle: "Timeless darkroom strip with serif footer",
    defaultBg: "#F7F1E8",
    textColor: "#282322",
    accentColor: "#542D3A",
    frameBorderColor: "#282322",
    badgeLabel: "SILVER PRINT",
  },
  {
    id: "vintage-film",
    code: "B",
    name: "Vintage Warm Film",
    subtitle: "35mm sprocket edge & amber frame numbers",
    defaultBg: "#282322",
    textColor: "#F7F1E8",
    accentColor: "#E8BFC5",
    frameBorderColor: "#3B3432",
    badgeLabel: "KODAK 400",
  },
  {
    id: "soft-pink",
    code: "C",
    name: "Soft Pink Romantic",
    subtitle: "Dusty rose cardstock & burgundy ink seal",
    defaultBg: "#E8BFC5",
    textColor: "#542D3A",
    accentColor: "#542D3A",
    frameBorderColor: "#F7F1E8",
    badgeLabel: "LOVE LETTER",
  },
  {
    id: "purikura",
    code: "D",
    name: "Japanese Purikura",
    subtitle: "Playful Tokyo arcade border & lucky stamps",
    defaultBg: "#FBF7F0",
    textColor: "#542D3A",
    accentColor: "#D98695",
    frameBorderColor: "#E8BFC5",
    badgeLabel: "TOKYO BOOTH",
  },
  {
    id: "editorial",
    code: "E",
    name: "Minimalist Editorial",
    subtitle: "Gallery mat-board & quiet colophon rules",
    defaultBg: "#EFE6D8",
    textColor: "#282322",
    accentColor: "#8A7167",
    frameBorderColor: "#D9CEC0",
    badgeLabel: "NO. 04 ARCHIVE",
  },
  {
    id: "y2k-disposable",
    code: "F",
    name: "Y2K Disposable",
    subtitle: "Late-night flash aesthetic & orange LED date",
    defaultBg: "#1F1B1A",
    textColor: "#F7F1E8",
    accentColor: "#F28D52",
    frameBorderColor: "#3A3230",
    badgeLabel: "FLASH ON",
  },
];

export const STRIP_PAPER_PALETTES = [
  { name: "Warm White", hex: "#F8F7F4" },
  { name: "Soft Silver", hex: "#E9E8E5" },
  { name: "Pale Blush", hex: "#F1DDE2" },
  { name: "Champagne", hex: "#D7C4A5" },
  { name: "Muted Graphite", hex: "#292929" },
  { name: "Obsidian Film", hex: "#1A1A1A" },
];

export const STICKER_OPTIONS: { id: StickerId; label: string; glyph: string }[] = [
  { id: "heart-seal", label: "Wax Seal", glyph: "❦" },
  { id: "starburst", label: "Starburst", glyph: "✦" },
  { id: "crescent", label: "Moon", glyph: "☾" },
  { id: "film-reel", label: "Film Mark", glyph: "▣" },
  { id: "postage", label: "Air Mail", glyph: "✉" },
  { id: "ribbon", label: "Ribbon", glyph: "⋈" },
  { id: "camera-mark", label: "Shutter", glyph: "◎" },
  { id: "sparkle-duo", label: "Twinkle", glyph: "✧" },
];

export const POSE_SUGGESTIONS: string[] = [
  "Lean toward the center line like you're sharing one small bench.",
  "Form two halves of a heart touching the middle edge.",
  "Look sideways at each other across the split screen.",
  "Pretend you're whispering a secret to the other frame.",
  "Soft chin rest + calm late-night smile.",
  "Cover one eye and wink at the camera.",
  "High-five the edge of your camera window.",
  "Hold up a favorite mug or something warm from your desk.",
  "Dramatic 90s indie album cover stare — no blinking.",
  "Peace signs tucked right under your chin (Purikura classic).",
  "Pretend you're sharing the same pair of wired earphones.",
  "Both look up as if catching falling confetti.",
  "Squish both cheeks with your hands at the exact same beat.",
  "Candid laugh — say the first funny word that pops in your head.",
];

export const EXPRESSION_CHALLENGES: string[] = [
  "Challenge: Pure deadpan movie-poster seriousness.",
  "Challenge: Biggest chaotic grin you can hold for 3 seconds.",
  "Challenge: Fake shock as if you spotted your partner in person.",
  "Challenge: Sleepy 2AM phone-call eyes.",
  "Challenge: Celebrity sunglasses pose (real or imaginary).",
  "Challenge: Blow a tiny kiss right on '1'.",
  "Challenge: Squinted vintage sun-flare smile.",
  "Challenge: Dramatic eyebrow raise on one side.",
  "Challenge: Act like you're trying not to burst out laughing.",
  "Challenge: Retro finger-guns pointed across the seam.",
];

export const COUPLE_QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: "q-ready",
    prompt: "Who takes longer to get ready before a video call?",
    options: ["Definitely me", "My partner", "Both of us equally"],
  },
  {
    id: "q-reunion",
    prompt: "First thing you want to do the second you're in the same city?",
    options: ["Long quiet hug", "Street food walk", "Drive with music loud"],
  },
  {
    id: "q-pose",
    prompt: "What kind of photobooth strip are we making tonight?",
    options: ["Soft & romantic", "Chaotic & goofy", "Half sweet, half unhinged"],
  },
];

export const ROOM_STATUS_COPY: Record<string, string> = {
  waiting: "Waiting for your person.",
  arrived: "Your person has arrived.",
  cameras_connected: "Cameras connected.",
  ready: "Ready for the shoot.",
  shooting: "Ready for the shoot.",
  completed: "Session completed.",
};
