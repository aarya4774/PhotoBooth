"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, Lock } from "lucide-react";
import { LiquidGlass } from "@/components/LiquidGlass";
import { Navbar } from "@/components/Navbar";

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [displayName, setDisplayName] = useState("");
  const [city, setCity] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const endpoint =
        mode === "signup" ? "/api/auth/signup" : "/api/auth/signin";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          displayName,
          city,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Authentication failed.");
      }
      if (data.needsEmailConfirmation) {
        setNotice(
          "Account created! Check your email inbox to confirm, then sign in."
        );
        return;
      }
      router.push("/memories");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to continue.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen text-graphite">
      <Navbar />
      <main className="mx-auto max-w-md px-4 py-14 sm:px-6">
        <LiquidGlass className="rounded-[30px] p-7 shadow-glass-lg sm:p-8">
          <div className="mb-4 inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-muted-brown">
            <Lock className="h-3.5 w-3.5" />
            Private Couple Vault
          </div>

          <h1 className="text-3xl font-light tracking-[-0.025em] text-graphite">
            {mode === "signin" ? "Welcome back" : "Create account"}
          </h1>
          <p className="mt-1.5 text-sm font-light text-muted-brown">
            Only you and the partner inside your private booth sessions can view your saved strips.
          </p>

          <div className="my-5 grid grid-cols-2 rounded-full bg-graphite/[0.06] p-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
              className={`rounded-full py-2 font-medium ${
                mode === "signin"
                  ? "bg-white text-graphite shadow-sm"
                  : "text-muted-brown"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className={`rounded-full py-2 font-medium ${
                mode === "signup"
                  ? "bg-white text-graphite shadow-sm"
                  : "text-muted-brown"
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                    Display Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Bhargavi"
                    className="w-full rounded-xl border border-graphite/10 bg-white/75 px-3 py-2.5 text-sm text-graphite focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                    City
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Sangli"
                    className="w-full rounded-xl border border-graphite/10 bg-white/75 px-3 py-2.5 text-sm text-graphite focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-graphite/10 bg-white/75 px-3 py-2.5 text-sm text-graphite focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                Password *
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full rounded-xl border border-graphite/10 bg-white/75 px-3 py-2.5 text-sm text-graphite focus:bg-white focus:outline-none"
              />
            </div>

            {error && (
              <p className="rounded-xl bg-blush/80 px-3.5 py-2 text-xs text-graphite">
                {error}
              </p>
            )}
            {notice && (
              <p className="rounded-xl bg-white/85 px-3.5 py-2 text-xs text-graphite">
                {notice}
              </p>
            )}

            <motion.button
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-graphite px-5 py-3 text-sm font-medium text-ivory shadow-tactile disabled:opacity-60"
            >
              {submitting
                ? "Please wait..."
                : mode === "signin"
                ? "Open Our Memories"
                : "Create Account"}
              <ArrowRight className="h-4 w-4" />
            </motion.button>
          </form>
        </LiquidGlass>
      </main>
    </div>
  );
}
