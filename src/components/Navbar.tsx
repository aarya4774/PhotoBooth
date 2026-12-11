"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Camera, Menu, User, Volume2, VolumeX, X } from "lucide-react";
import type { AuthUser } from "@/lib/types";
import { useSound } from "./SoundProvider";

interface NavbarProps {
  compact?: boolean;
}

export function Navbar({ compact = false }: NavbarProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const { soundEnabled, toggleSound } = useSound();

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data: { user?: AuthUser | null }) => {
        if (active && data.user) setUser(data.user);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 px-3 pt-3 sm:px-6">
      <div
        className={`liquid-glass-pill mx-auto flex max-w-6xl items-center justify-between rounded-full px-4 transition-all sm:px-6 ${
          compact ? "h-12" : "h-14"
        }`}
      >
        <Link
          href="/"
          className="group flex items-center gap-2.5 text-graphite transition-opacity hover:opacity-80"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-graphite text-ivory shadow-sm transition-transform duration-300 group-hover:scale-105">
            <Camera className="h-3.5 w-3.5" strokeWidth={1.7} />
          </span>
          <span className="text-[15px] font-medium tracking-tight text-graphite">
            Together Booth
          </span>
        </Link>

        <nav className="hidden items-center gap-6 text-[13px] font-normal text-graphite/75 md:flex">
          <Link
            href="/#how-it-works"
            className="transition-colors hover:text-graphite"
          >
            How it works
          </Link>
          <Link href="/booth" className="transition-colors hover:text-graphite">
            Enter Booth
          </Link>
          <Link href="/memories" className="transition-colors hover:text-graphite">
            Memories
          </Link>

          <button
            type="button"
            onClick={toggleSound}
            title={soundEnabled ? "Mute booth sounds" : "Enable booth sounds"}
            aria-label={soundEnabled ? "Mute sound" : "Enable sound"}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-graphite/10 bg-white/60 text-graphite/80 transition-all hover:bg-white hover:text-graphite"
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" strokeWidth={1.7} />
            ) : (
              <VolumeX className="h-3.5 w-3.5" strokeWidth={1.7} />
            )}
          </button>

          <Link
            href={user ? "/memories" : "/auth"}
            className="inline-flex items-center gap-1.5 rounded-full border border-graphite/10 bg-white/75 px-3.5 py-1.5 text-xs font-medium text-graphite transition-all hover:bg-white"
          >
            <User className="h-3.5 w-3.5" strokeWidth={1.7} />
            {user ? user.displayName : "Sign in"}
          </Link>
        </nav>

        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? "Mute sound" : "Enable sound"}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/70 text-graphite"
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/70 text-graphite"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="liquid-glass mx-auto mt-2 max-w-6xl rounded-3xl p-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm">
            <Link
              href="/#how-it-works"
              onClick={() => setMenuOpen(false)}
              className="rounded-xl px-3 py-1.5 text-graphite/80 hover:bg-white/50"
            >
              How it works
            </Link>
            <Link
              href="/booth"
              onClick={() => setMenuOpen(false)}
              className="rounded-xl px-3 py-1.5 font-medium text-graphite hover:bg-white/50"
            >
              Enter the Booth
            </Link>
            <Link
              href="/memories"
              onClick={() => setMenuOpen(false)}
              className="rounded-xl px-3 py-1.5 text-graphite/80 hover:bg-white/50"
            >
              Memories
            </Link>
            <Link
              href={user ? "/memories" : "/auth"}
              onClick={() => setMenuOpen(false)}
              className="inline-flex w-fit items-center gap-1.5 rounded-full bg-graphite px-4 py-2 text-xs font-medium text-ivory"
            >
              <User className="h-3.5 w-3.5" />
              {user ? user.displayName : "Sign in"}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
