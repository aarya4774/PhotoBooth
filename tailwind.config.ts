import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ivory: "#F8F7F4",
        cream: "rgba(255, 255, 255, 0.72)",
        parchment: "#E9E8E5",
        silver: "#E9E8E5",
        "dusty-pink": "#F1DDE2",
        blush: "#F1DDE2",
        burgundy: "#292929",
        "burgundy-dark": "#1A1A1A",
        "muted-brown": "#6E6D6A",
        graphite: "#292929",
        charcoal: "#292929",
        champagne: "#D7C4A5",
      },
      fontFamily: {
        sans: [
          "var(--font-sans)",
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Display"',
          '"SF Pro Text"',
          "system-ui",
          "sans-serif",
        ],
        serif: [
          "var(--font-sans)",
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Display"',
          "system-ui",
          "sans-serif",
        ],
        display: [
          "var(--font-sans)",
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Display"',
          "system-ui",
          "sans-serif",
        ],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
        hand: ["var(--font-hand)", "cursive"],
      },
      boxShadow: {
        glass:
          "0 12px 40px -12px rgba(41, 41, 41, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.85)",
        "glass-lg":
          "0 28px 70px -18px rgba(41, 41, 41, 0.14), 0 0 0 1px rgba(255, 255, 255, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.9)",
        paper: "0 14px 38px -12px rgba(41, 41, 41, 0.14)",
        booth:
          "0 28px 80px -20px rgba(41, 41, 41, 0.18), 0 0 0 1px rgba(255, 255, 255, 0.72)",
        tactile: "0 6px 20px -6px rgba(41, 41, 41, 0.25)",
        "tactile-soft": "0 4px 12px -4px rgba(41, 41, 41, 0.1)",
      },
      keyframes: {
        "ambient-drift": {
          "0%, 100%": { transform: "translate3d(0, 0, 0) scale(1)" },
          "50%": { transform: "translate3d(24px, -18px, 0) scale(1.06)" },
        },
        "light-sweep": {
          "0%": { transform: "translateX(-140%) skewX(-18deg)" },
          "100%": { transform: "translateX(240%) skewX(-18deg)" },
        },
        "rec-blink": {
          "0%, 49%": { opacity: "1" },
          "50%, 100%": { opacity: "0.28" },
        },
        "shutter-flash": {
          "0%, 84%, 100%": { opacity: "0" },
          "86%": { opacity: "0.75" },
          "92%": { opacity: "0.1" },
        },
      },
      animation: {
        "ambient-drift": "ambient-drift 18s ease-in-out infinite",
        "light-sweep": "light-sweep 3.8s ease-in-out infinite",
        "rec-blink": "rec-blink 1.8s ease-in-out infinite",
        "shutter-flash": "shutter-flash 7.5s ease-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
