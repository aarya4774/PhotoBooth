"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { LiquidGlass } from "./LiquidGlass";

function MinimalLens({
  city,
  time,
  facing,
  tone,
}: {
  city: string;
  time: string;
  facing: "right" | "left";
  tone: "blush" | "champagne";
}) {
  const isRight = facing === "right";
  return (
    <div className="relative flex aspect-[4/4.8] flex-col justify-between overflow-hidden rounded-[22px] border border-white/60 bg-gradient-to-b from-[#ECEAE6] to-[#DFDDD8] p-3.5 shadow-inner">
      {/* Subtle architectural portrait silhouette */}
      <svg
        viewBox="0 0 220 260"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`lg-glow-${city}`} cx="50%" cy="34%" r="68%">
            <stop
              offset="0%"
              stopColor={tone === "blush" ? "#F1DDE2" : "#D7C4A5"}
              stopOpacity="0.85"
            />
            <stop offset="100%" stopColor="#E9E8E5" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="220" height="260" fill="#E6E4DF" />
        <rect width="220" height="260" fill={`url(#lg-glow-${city})`} />
        <g
          transform={
            isRight
              ? "translate(18, 22)"
              : "translate(-18, 22) scale(-1, 1) translate(-220, 0)"
          }
        >
          <ellipse
            cx="104"
            cy="95"
            rx="32"
            ry="37"
            fill={tone === "blush" ? "#3B3938" : "#4A4744"}
          />
          <ellipse cx="110" cy="99" rx="24" ry="29" fill="#F2DFD6" />
          <ellipse cx="118" cy="107" rx="7" ry="4" fill="#F1DDE2" opacity="0.85" />
          <path
            d="M 112 96 Q 116 93 120 96"
            stroke="#292929"
            strokeWidth="1.9"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M 111 112 Q 118 116 124 112"
            stroke="#292929"
            strokeWidth="1.9"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M 48 260 C 52 175, 76 146, 108 146 C 142 146, 168 175, 174 260 Z"
            fill={tone === "blush" ? "#292929" : "#6F6B66"}
          />
          <path
            d="M 142 204 C 154 180, 164 152, 174 146 C 181 142, 185 152, 177 166 C 169 180, 163 198, 158 214"
            fill="#F2DFD6"
          />
        </g>
      </svg>

      {/* Top Glass Pill Telemetry */}
      <div className="relative z-10 flex items-center justify-between">
        <span className="rounded-full bg-white/65 px-2.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-graphite backdrop-blur-md">
          {city}
        </span>
        <span className="font-mono text-[9px] text-graphite/60">{time}</span>
      </div>

      {/* Bottom Subtle Focus Tag */}
      <div className="relative z-10 flex items-center justify-between font-mono text-[9px] text-graphite/55">
        <span>{isRight ? "CAM 01" : "CAM 02"}</span>
        <span>f/1.8</span>
      </div>
    </div>
  );
}

export function BoothHeroVisual() {
  const [activePreview, setActivePreview] = useState(0);
  const stripCaptions = [
    { a: "01", b: "laugh" },
    { a: "02", b: "closer" },
    { a: "03", b: "blur" },
    { a: "04", b: "us" },
  ];

  return (
    <div className="relative mx-auto w-full max-w-xl pb-8 sm:pb-12">
      {/* Main Apple Liquid Glass Dual-Camera Frame */}
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 220, damping: 26 }}
      >
        <LiquidGlass
          sweep
          className="rounded-[32px] p-3.5 shadow-glass-lg sm:p-4"
        >
          {/* Floating Minimal Top Bar */}
          <div className="mb-3 flex items-center justify-between px-2">
            <div className="flex items-center gap-2">
              <span className="animate-rec-blink inline-block h-2 w-2 rounded-full bg-[#D96B6B]" />
              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-graphite/80">
                REC · Live Frame
              </span>
            </div>
            <span className="rounded-full bg-white/70 px-2.5 py-0.5 font-mono text-[10px] text-graphite/65">
              Synced · 2 Cities
            </span>
          </div>

          {/* Dual Frosted Camera Panes */}
          <div className="relative grid grid-cols-2 gap-2.5">
            <MinimalLens city="SANGLI" time="22:25" facing="right" tone="blush" />
            <MinimalLens city="PUNE" time="22:25" facing="left" tone="champagne" />

            {/* Subtle Shutter Flash Bloom */}
            <div className="animate-shutter-flash pointer-events-none absolute inset-0 rounded-[22px] bg-white" />
          </div>

          {/* Minimal Bottom Telemetry */}
          <div className="mt-3 flex items-center justify-between px-2 font-mono text-[10px] text-graphite/55">
            <span>4 EXPOSURES</span>
            <span>READY</span>
          </div>
        </LiquidGlass>
      </motion.div>

      {/* Floating Miniature Photo Strip Preview */}
      <motion.div
        initial={{ opacity: 0, y: 24, rotate: 4 }}
        animate={{ opacity: 1, y: 0, rotate: 2.5 }}
        transition={{
          type: "spring",
          stiffness: 200,
          damping: 22,
          delay: 0.22,
        }}
        whileHover={{ rotate: 0, y: -4, scale: 1.02 }}
        className="liquid-glass relative z-20 mx-auto -mt-5 w-44 rounded-2xl p-2.5 shadow-glass-lg sm:absolute sm:-bottom-1 sm:-right-5 sm:mt-0"
      >
        <div className="mb-1.5 flex items-center justify-between px-0.5 font-mono text-[8px] uppercase tracking-widest text-graphite/55">
          <span>STRIP 04</span>
          <span>PRINT</span>
        </div>
        <div className="space-y-1.5">
          {stripCaptions.map((item, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActivePreview(idx)}
              className={`grid w-full grid-cols-2 gap-[2px] overflow-hidden rounded-lg border transition-all ${
                activePreview === idx
                  ? "border-graphite/45 ring-1 ring-graphite/20"
                  : "border-white/70"
              }`}
            >
              <div className="flex h-7 items-center justify-center bg-[#D9D6D0] font-mono text-[9px] text-graphite/75">
                {item.a}
              </div>
              <div className="flex h-7 items-center justify-center bg-[#EBD9DF] font-mono text-[9px] text-graphite/75">
                {item.b}
              </div>
            </button>
          ))}
        </div>
        <div className="mt-2 border-t border-graphite/10 pt-1.5 text-center">
          <p className="text-[10px] font-medium tracking-wider text-graphite">
            BHARGAVI + AARYA
          </p>
          <p className="text-[8px] text-muted-brown">Four little moments.</p>
        </div>
      </motion.div>
    </div>
  );
}
