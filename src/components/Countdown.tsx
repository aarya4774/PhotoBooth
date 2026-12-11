"use client";

import { AnimatePresence, motion } from "framer-motion";

interface CountdownProps {
  visible: boolean;
  shotIndex: number; // 0..3
  countValue: number | null; // 3, 2, 1
  posePrompt: string;
  flashActive: boolean;
}

export function Countdown({
  visible,
  shotIndex,
  countValue,
  posePrompt,
  flashActive,
}: CountdownProps) {
  return (
    <>
      <AnimatePresence>
        {visible && countValue !== null && countValue > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28 }}
            className="pointer-events-none fixed inset-0 z-40 flex flex-col items-center justify-center bg-ivory/25 backdrop-blur-[3px]"
          >
            <div className="liquid-glass-pill mb-5 rounded-full px-4 py-1.5 font-mono text-[11px] uppercase tracking-[0.22em] text-graphite">
              Exposure {shotIndex + 1} of 4
            </div>

            <div className="relative flex h-44 w-44 items-center justify-center">
              <AnimatePresence mode="wait">
                <motion.div
                  key={countValue}
                  initial={{ scale: 0.72, opacity: 0, filter: "blur(10px)" }}
                  animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }}
                  exit={{ scale: 1.18, opacity: 0, filter: "blur(14px)" }}
                  transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                  className="liquid-glass flex h-40 w-40 items-center justify-center rounded-full shadow-glass-lg"
                >
                  <span className="select-none text-8xl font-light tracking-[-0.04em] text-graphite tabular-nums">
                    {countValue}
                  </span>
                </motion.div>
              </AnimatePresence>
            </div>

            {posePrompt && (
              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="liquid-glass-pill mt-6 max-w-md rounded-full px-5 py-2 text-center text-xs font-normal text-graphite"
              >
                {posePrompt}
              </motion.p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Luminous Camera Flash Bloom */}
      <AnimatePresence>
        {flashActive && (
          <motion.div
            initial={{ opacity: 0.95 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.52, ease: "easeOut" }}
            className="pointer-events-none fixed inset-0 z-50 bg-white"
          />
        )}
      </AnimatePresence>
    </>
  );
}
