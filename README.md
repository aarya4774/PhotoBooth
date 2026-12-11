# Together Booth

A real-time multiplayer photobooth web application designed for couples in long-distance relationships, crafted with an Apple Liquid Glass aesthetic, WebRTC peer-to-peer cameras, Socket.IO synchronized capture, and a 5-stage physical film printer reveal.

## Features

- **Private Invitation Rooms**: Create invite-only rooms with cryptographic invite tokens, optional passcodes, expiration, duplicate-tab protection, and 2-seat enforcement.
- **Surprise Invitation Mode**: Greet your partner with *"Someone has saved you a seat"* and a frosted glass reveal into the booth.
- **Live Dual Cameras (WebRTC)**: Real-time peer-to-peer video and audio with front/rear camera switching, mirror toggle, device selection, and automatic ICE reconnection.
- **Synchronized 4-Shot Capture**: NTP-style clock-offset synchronization over Socket.IO with cinematic countdowns, camera flash bloom, synthesized shutter/countdown audio, and mutual retake consent.
- **Cinematic Physical Film Reveal**: Virtual metallic-white glass printer slides out your real generated Canvas strip while the 4 frames progressively develop, followed by an interactive 3D flippable, draggable, zoomable strip with a floating glass toolbar.
- **6 Heirloom Strip Templates & 10 Filters**: Real pixel-accurate Canvas filters (Classic B&W, Vintage Kodak, 90s Disposable, Soft Pink, Dreamy Halation, Retro 90s, 35mm Grain, High Contrast, Sepia) and full strip customization (names, dates, cities, stickers, handwritten captions, grain, portrait/landscape).
- **Our Memories Private Gallery**: Authenticated couple archive backed by Supabase Auth, PostgreSQL with Row-Level Security (`supabase/migrations/001_together_booth.sql`), and private Supabase Storage (with an automatic Local Private Vault fallback when Supabase environment variables are not configured).

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Optional: Copy `.env.example` to `.env.local` and configure your Supabase project URL, anon key, and service-role key, then run `supabase/migrations/001_together_booth.sql` in your Supabase SQL Editor.
3. Run development server (Next.js + Socket.IO):
   ```bash
   npm run dev
   ```
4. Or build and run in production mode:
   ```bash
   npm run build
   npm run start
   ```

Open [http://localhost:3000](http://localhost:3000).
