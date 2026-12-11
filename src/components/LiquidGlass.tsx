"use client";

import { useRef, type ReactNode } from "react";

interface LiquidGlassProps {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
  sweep?: boolean;
}

export function LiquidGlass({
  children,
  className = "",
  interactive = true,
  sweep = false,
}: LiquidGlassProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    ref.current.style.setProperty("--mx", `${x.toFixed(1)}%`);
    ref.current.style.setProperty("--my", `${y.toFixed(1)}%`);
  };

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      className={`liquid-glass relative overflow-hidden ${className}`}
    >
      {/* Subtle pointer-tracking specular reflection */}
      {interactive && (
        <div className="glass-specular pointer-events-none absolute inset-0 opacity-60 transition-opacity duration-300" />
      )}
      {/* Optional ambient diagonal glass light sweep */}
      {sweep && (
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-light-sweep" />
      )}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
