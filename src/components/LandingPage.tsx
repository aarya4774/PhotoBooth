"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Camera, Film, Lock, Sparkles, X } from "lucide-react";
import { STRIP_TEMPLATES } from "@/lib/constants";
import { BoothEntryPanel } from "./BoothEntryPanel";
import { BoothHeroVisual } from "./BoothHeroVisual";
import { LiquidGlass } from "./LiquidGlass";
import { Navbar } from "./Navbar";

export function LandingPage() {
  const [entryOpen, setEntryOpen] = useState(false);

  return (
    <div className="relative min-h-screen overflow-hidden text-graphite">
      {/* Subtle Ambient Floating Lighting Orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="animate-ambient-drift absolute -left-24 top-12 h-[420px] w-[420px] rounded-full bg-blush/45 blur-[110px]" />
        <div className="animate-ambient-drift absolute right-[-120px] top-32 h-[380px] w-[380px] rounded-full bg-champagne/30 blur-[120px]" />
      </div>

      <Navbar />

      <main>
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-4 pb-20 pt-12 sm:px-6 sm:pb-28 sm:pt-20">
          <div className="grid items-center gap-14 lg:grid-cols-12 lg:gap-12">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6"
            >
              <div className="liquid-glass-pill mb-6 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-graphite/75">
                <span className="h-1.5 w-1.5 rounded-full bg-champagne" />
                Together Booth · Spatial Film
              </div>

              <h1 className="text-4xl font-light leading-[1.06] tracking-[-0.03em] text-graphite sm:text-5xl lg:text-[3.6rem]">
                Distance means nothing when we&apos;re in the{" "}
                <span className="font-normal text-graphite/70">same frame.</span>
              </h1>

              <p className="mt-6 max-w-md text-base font-light leading-relaxed text-muted-brown sm:text-lg">
                Your own little photobooth, wherever you are.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3.5">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={() => setEntryOpen(true)}
                  className="relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-graphite px-7 py-3.5 text-sm font-medium text-ivory shadow-tactile"
                >
                  <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-light-sweep" />
                  <span className="relative">Enter the Booth</span>
                  <ArrowRight className="relative h-4 w-4" />
                </motion.button>

                <motion.a
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  href="#how-it-works"
                  className="liquid-glass-pill inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-normal text-graphite transition-colors hover:bg-white/80"
                >
                  How it works
                </motion.a>
              </div>

              <div className="mt-8 inline-flex items-center gap-2.5 text-xs text-muted-brown">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-champagne opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-champagne" />
                </span>
                <span className="font-light tracking-wide text-graphite/70">
                  Somewhere, someone is waiting for you.
                </span>
              </div>
            </motion.div>

            <div className="lg:col-span-6">
              <BoothHeroVisual />
            </div>
          </div>
        </section>

        {/* How It Works — Three Minimal Steps */}
        <section
          id="how-it-works"
          className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24"
        >
          <div className="mb-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-brown">
                Three Moments
              </p>
              <h2 className="mt-2 text-3xl font-light tracking-[-0.025em] text-graphite sm:text-4xl">
                How it works
              </h2>
            </div>
            <p className="max-w-sm text-sm font-light leading-relaxed text-muted-brown">
              Quiet glass interfaces and synchronized optics built to feel like stepping into the same physical booth.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {[
              {
                num: "01",
                title: "Invite your person.",
                body: "Open a private booth and share your secret invitation link—or wrap it in a glass surprise reveal.",
                icon: Lock,
              },
              {
                num: "02",
                title: "Get in front of your cameras.",
                body: "Connect live side-by-side via peer-to-peer video, choose a film stock, and line up your pose.",
                icon: Camera,
              },
              {
                num: "03",
                title: "Make a memory together.",
                body: "Four synchronized countdowns snap together, then watch your physical photo strip develop out of the printer.",
                icon: Film,
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <LiquidGlass
                  key={step.num}
                  className="rounded-[28px] p-7 transition-transform duration-300 hover:-translate-y-1"
                >
                  <div className="mb-6 flex items-center justify-between">
                    <span className="font-mono text-[11px] tracking-widest text-muted-brown">
                      {step.num}
                    </span>
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/75 text-graphite">
                      <Icon className="h-4 w-4" strokeWidth={1.6} />
                    </span>
                  </div>
                  <h3 className="text-xl font-normal tracking-tight text-graphite">
                    {step.title}
                  </h3>
                  <p className="mt-2.5 text-sm font-light leading-relaxed text-muted-brown">
                    {step.body}
                  </p>
                </LiquidGlass>
              );
            })}
          </div>
        </section>

        {/* Six Finishes */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-brown">
                Film Emulsions
              </p>
              <h2 className="mt-2 text-3xl font-light tracking-[-0.025em] text-graphite">
                Six tactile print finishes
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setEntryOpen(true)}
              className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-graphite underline underline-offset-4"
            >
              Start a session
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {STRIP_TEMPLATES.map((tpl) => (
              <LiquidGlass
                key={tpl.id}
                className="rounded-3xl p-4 transition-transform duration-300 hover:-translate-y-0.5"
              >
                <div className="flex items-start gap-4">
                  <div
                    className="flex h-20 w-14 shrink-0 flex-col justify-between rounded-xl border p-1.5 shadow-sm"
                    style={{
                      backgroundColor: tpl.defaultBg,
                      borderColor: tpl.frameBorderColor,
                      color: tpl.textColor,
                    }}
                  >
                    <div className="space-y-1">
                      <div className="h-2.5 w-full rounded-[2px] bg-current opacity-20" />
                      <div className="h-2.5 w-full rounded-[2px] bg-current opacity-20" />
                      <div className="h-2.5 w-full rounded-[2px] bg-current opacity-20" />
                    </div>
                    <span className="text-center font-mono text-[7px] uppercase">
                      {tpl.code}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-medium tracking-tight text-graphite">
                      {tpl.name}
                    </h3>
                    <p className="mt-1 text-xs font-light leading-relaxed text-muted-brown">
                      {tpl.subtitle}
                    </p>
                    <span className="mt-2.5 inline-block rounded-full bg-white/80 px-2.5 py-0.5 font-mono text-[9px] text-graphite/75">
                      {tpl.badgeLabel}
                    </span>
                  </div>
                </div>
              </LiquidGlass>
            ))}
          </div>
        </section>

        {/* Bottom Booth Entry Section */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-5">
              <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-brown">
                <Sparkles className="h-3.5 w-3.5" />
                Private Invitation
              </div>
              <h2 className="text-3xl font-light leading-tight tracking-[-0.025em] text-graphite sm:text-4xl">
                Save a seat in your own private booth.
              </h2>
              <p className="text-sm font-light leading-relaxed text-muted-brown">
                Every booth is secured by a private invitation link, works smoothly on desktop and mobile cameras, and archives your strips inside your couple&apos;s private gallery.
              </p>
              <div className="pt-2">
                <Link
                  href="/memories"
                  className="inline-flex items-center gap-2 text-sm font-medium text-graphite underline underline-offset-4"
                >
                  Open Private Memories
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <BoothEntryPanel />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-graphite/10 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-muted-brown sm:flex-row sm:px-6">
          <span className="font-light text-graphite/75">
            Together Booth — Two cities, one frame.
          </span>
          <div className="flex items-center gap-5 font-mono text-[10px] uppercase tracking-wider">
            <Link href="/booth" className="hover:text-graphite">
              Booth
            </Link>
            <Link href="/memories" className="hover:text-graphite">
              Memories
            </Link>
            <Link href="/auth" className="hover:text-graphite">
              Account
            </Link>
          </div>
        </div>
      </footer>

      {/* Frosted Liquid Glass Modal */}
      <AnimatePresence>
        {entryOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-graphite/25 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.96, filter: "blur(8px)" }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: 12, scale: 0.96, filter: "blur(8px)" }}
              transition={{ type: "spring", stiffness: 280, damping: 28 }}
              className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto"
            >
              <button
                type="button"
                onClick={() => setEntryOpen(false)}
                aria-label="Close booth entry modal"
                className="absolute right-4 top-4 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-graphite shadow-sm hover:bg-white"
              >
                <X className="h-4 w-4" />
              </button>
              <BoothEntryPanel />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
