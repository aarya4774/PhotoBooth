<div align="center">

# Together Booth

**Distance means nothing when we're in the same frame.**  
*A real-time multiplayer long-distance photobooth crafted with an Apple Liquid Glass aesthetic, live peer-to-peer WebRTC cameras, clock-synced 4-shot capture, and a 5-stage physical film printer reveal.*

<br />

[![Live App](https://img.shields.io/badge/Live%20Booth-photobooth--woad--chi.vercel.app-292929?style=for-the-badge&logo=vercel&logoColor=F8F7F4)](https://photobooth-woad-chi.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-15-292929?style=for-the-badge&logo=nextdotjs&logoColor=F8F7F4)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-8A7167?style=for-the-badge&logo=typescript&logoColor=F8F7F4)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Realtime-292929?style=for-the-badge&logo=supabase&logoColor=F8F7F4)](https://supabase.com/)
[![WebRTC](https://img.shields.io/badge/WebRTC-Peer--to--Peer-D7C4A5?style=for-the-badge&logo=webrtc&logoColor=292929)](https://webrtc.org/)

</div>

---

## The Experience

Together Booth is built to feel like stepping into the same vintage photobooth while living in two different cities.

- **Private Rooms & Surprise Invitations** — Generate cryptographically signed invitation links (`/booth/[roomId]`) with an optional secret passcode, room expiration (`1–72h`), 2-seat privacy enforcement, and an animated **Surprise Invitation Mode** (*"Someone has saved you a seat."*).
- **Live Dual WebRTC Cameras** — Real-time peer-to-peer video and audio (`useWebRTCPeer.ts`) using a Polite Peer negotiation pattern, front/rear camera switching on mobile, device picker, mirror toggle, stacked/split mobile layouts, and automatic stream recovery.
- **10 Analog Film Stocks** — Real-time CSS previews baked directly into captured JPEG frames via Canvas post-processing (`filters.ts`): *Natural Paper, Classic Silver B&W, Vintage Kodak Warmth, 90s Disposable, Soft Pink Romance, Dreamy Halation, Retro 90s Fade, 35mm Grain, Noir Contrast,* and *Archival Sepia*.
- **Clock-Synced 4-Frame Capture** — Round-trip latency calibration, four synchronized `3 · 2 · 1` countdowns with synthesized shutter & beep Web Audio cues, flash bloom, pose & expression prompts, couple mini-quiz, floating notes, virtual hugs, and two-person retake consent.
- **5-Stage Physical Film Printer Reveal** — Once Shot 4 completes, the booth fades back into an ambient warm spotlight and develops your real strip (`CinematicFilmReveal.tsx`):
  1. **Developing** — Virtual printer warms up (*"Your memories are developing..."*)
  2. **Film Emergence** — The strip slides physically out of the recessed paper slot
  3. **Sequential Emulsion Reveal** — Frames sharpen from washed exposure into full tone
  4. **Spotlight Settle** — Gentle spring settle (*"Four little moments. One beautiful memory."*)
  5. **Interactive Keepsake** — Drag with physics tilt, flip to inspect the archive card reverse, zoom, customize, download high-resolution PNG (`1120×3280` portrait or `2100×1480` landscape), share, or save to **Our Memories**.

---

## Strip Templates & Customization

Generated at print resolution using the HTML5 Canvas API ([`src/lib/stripRenderer.ts`](src/lib/stripRenderer.ts)):

| Code | Template | Signature Finish |
| :---: | :--- | :--- |
| **A** | **Classic Photobooth** | Crisp ivory paper `#F7F1E8`, silver-print border, serif footer |
| **B** | **Vintage Warm Film** | Charcoal film stock `#282322` with 35mm sprocket holes & amber frame numbers |
| **C** | **Soft Pink Romantic** | Dusty rose cardstock `#E8BFC5` with burgundy editorial ink `#542D3A` |
| **D** | **Japanese Purikura** | Warm cream `#FBF7F0` dashed arcade border & playful stamp accents |
| **E** | **Minimalist Editorial** | Gallery mat-board `#EFE6D8` with quiet colophon rules |
| **F** | **Y2K Disposable** | Obsidian print `#1F1B1A` with amber corner flare & LED timestamp feel |

Customize couple names, cities, date label, footer message, 6 paper palettes, border density (`tight`, `classic`, `editorial`), grain strength, 8 curated stickers, and per-frame handwritten captions—or export individual side-by-side paired photos.

---

## Architecture & Dual Realtime Transport

Together Booth adapts automatically at runtime ([`src/lib/booth/realtimeTransport.ts`](src/lib/booth/realtimeTransport.ts)) depending on whether you run locally/with a dedicated WebSocket server or serverless on **Vercel + Supabase**:

```mermaid
flowchart LR
  A["Two Browsers (City A & City B)"] <-->|"P2P Video / Audio"| B["WebRTC Mesh (Polite Peer)"]
  A --> C{"createBoothTransport()"}
  C -->|"Vercel + Supabase Mode"| D["Vercel API Routes + Postgres CAS (_rev) + Supabase Realtime Broadcast"]
  C -->|"Local / Standalone Mode"| E["Socket.IO Server (server.ts / realtimeServer.ts)"]
  A --> F["Canvas Strip Renderer (PNG Export)"]
  F --> G["Our Memories (Supabase Storage + RLS or Local Private Vault)"]
```

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Framer Motion, Lucide Icons, Web Audio API |
| **Media & Rendering** | WebRTC (`RTCPeerConnection` + STUN/optional TURN), HTML5 Canvas 2D API |
| **Serverless Cloud Mode** | Vercel Functions, Supabase Auth, PostgreSQL (optimistic CAS updates), Supabase Realtime Broadcast & Presence, Private Storage Bucket (`booth-memories`) |
| **Node / Local Mode** | Custom HTTP + Socket.IO server (`server.ts`, `src/server/realtimeServer.ts`) + Local Private Vault (`src/lib/vault/localVault.ts`) |

---

## Quick Start (Local Development)

Run the full multiplayer experience locally with **zero external accounts required** (uses the built-in Socket.IO server + encrypted-cookie Local Private Vault):

```bash
# 1. Install dependencies
npm install

# 2. Start Next.js + Socket.IO dev server on a single port
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in two browser windows or devices on your network to test live dual-camera capture.

To run the production build locally:

```bash
npm run build
npm run start
```

---

## Deploying to Vercel (Zero Extra Server Needed)

When deployed to Vercel with Supabase connected, rooms, invites, WebRTC signaling, synchronized capture, and private couple memories run entirely serverless on **Vercel + Supabase**:

1. **Connect Supabase in Vercel**  
   In your Vercel Project → **Storage** / **Integrations**, attach **Supabase** to automatically provision `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`), and `SUPABASE_SERVICE_ROLE_KEY`.
2. **Run the Database & Storage Migration**  
   Open your Supabase Dashboard → **SQL Editor** and execute [`supabase/migrations/001_together_booth.sql`](supabase/migrations/001_together_booth.sql) to set up `profiles`, `rooms`, `room_members`, `memories`, strict Row-Level Security policies, and the private `booth-memories` bucket.
3. **Redeploy on Vercel**  
   Trigger a fresh deployment so client-side `NEXT_PUBLIC_*` environment variables are baked into the bundle.
4. **Public Couple Invites**  
   If sharing `.vercel.app` invite URLs with a partner outside your Vercel team, disable **Vercel Authentication** for Production under **Settings → Deployment Protection** (or bind a custom domain).

### Optional: Standalone Socket.IO Server (`Render` / `Docker`)

If you prefer dedicated Socket.IO WebSockets backed by `src/server/realtimeServer.ts`:
- Deploy using [`render.yaml`](render.yaml) or [`Dockerfile.realtime`](Dockerfile.realtime).
- Set `NEXT_PUBLIC_REALTIME_URL` and `REALTIME_SERVER_URL` in Vercel Environment Variables, and `ALLOWED_ORIGINS` on the realtime host.

---

## Environment Variables

Copy [`.env.example`](.env.example) to `.env.local` if connecting Supabase or custom TURN servers locally:

| Variable | Side | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_URL` | Public | Base URL used when formatting shareable invite links |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase anon/publishable key (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` also supported) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server only** | Admin database & storage operations inside API routes (`never` exposed to clients) |
| `NEXT_PUBLIC_REALTIME_URL` | Public | Optional standalone Socket.IO origin for frontend clients |
| `REALTIME_SERVER_URL` | Server | Optional standalone Socket.IO origin for server-side room proxying |
| `ALLOWED_ORIGINS` | Server | Comma-separated origins allowed by standalone Socket.IO CORS |
| `BOOTH_SESSION_SECRET` | Server | Signing secret for Local Private Vault session cookies |
| `NEXT_PUBLIC_TURN_URL` / `USERNAME` / `CREDENTIAL` | Public | Optional WebRTC TURN relay credentials for strict NAT/mobile networks |

---

## Project Structure

```text
├── server.ts                          # Combined Next.js + Socket.IO production/dev server
├── render.yaml / Dockerfile.realtime  # Standalone Socket.IO deployment manifests
├── vercel.json                        # Vercel Next.js build config (npm run build:web)
├── supabase/migrations/
│   └── 001_together_booth.sql         # Schema, RLS policies, and private booth-memories bucket
└── src/
    ├── app/
    │   ├── page.tsx                   # Editorial landing page
    │   ├── booth/                     # Room creator & live multiplayer booth/[roomId]
    │   ├── invite/[roomId]/           # Surprise Invitation Reveal screen
    │   ├── memories/                  # Private Our Memories couple gallery
    │   ├── auth/                      # Sign-in & account creation
    │   └── api/                       # Rooms, shots, sync, transport, auth, memories APIs
    ├── components/
    │   ├── BoothRoom.tsx              # Orchestrates live cameras, sync, capture, and strip flow
    │   ├── CameraPreview.tsx          # Local webcam stream, controls, device/facing switch
    │   ├── PartnerCamera.tsx          # Remote WebRTC stream view & reconnect handling
    │   ├── Countdown.tsx              # Cinematic 3-2-1 countdown & camera flash bloom
    │   ├── FilterSelector.tsx         # Shared/independent film stock selector
    │   ├── PhotoCapture.tsx           # 4-exposure tracker & partner retake consent UI
    │   ├── BoothExtrasBar.tsx         # Pose/expression draws, couple quiz, notes, hugs, audio
    │   ├── CinematicFilmReveal.tsx    # 5-stage physical printer emergence & interactive card
    │   ├── PhotoStripGenerator.tsx    # Strip customization sheet, PNG download, gallery save
    │   └── MemoryGallery.tsx          # Searchable, filterable private couple archive
    ├── hooks/
    │   └── useWebRTCPeer.ts           # Polite Peer RTCPeerConnection + ICE handling
    ├── lib/
    │   ├── booth/realtimeTransport.ts # Unified Socket.IO / Supabase Realtime client adapter
    │   ├── supabase/roomRepo.ts       # Optimistic CAS room state persistence for Vercel mode
    │   ├── filters.ts & stripRenderer.ts # Analog film emulation & high-DPI PNG compositor
    │   ├── audio.ts                   # Web Audio API synth (countdown, shutter, printer, chime)
    │   └── vault/localVault.ts        # Zero-config local encrypted session & filesystem store
    └── server/
        ├── roomStore.ts               # In-memory private room state & grace-period recovery
        ├── socketHandler.ts           # Authoritative Socket.IO event & capture scheduler
        └── realtimeServer.ts          # Standalone Node Socket.IO microservice
```

---

## Scripts & Verification

```bash
npm run lint       # ESLint checks
npm run typecheck  # TypeScript strict type checking
npm run build      # Next.js web bundle + compiled Node server (dist-server/)
npm test           # Automated unit & integration tests (tsx --test tests/*.test.ts)
```

---

## Privacy & Security

- Invite tokens are hashed with SHA-256 on creation and verified using constant-time comparison (`crypto.timingSafeEqual`).
- Rooms enforce a strict **2-participant seat cap** and optional secret passcodes.
- Database tables (`profiles`, `rooms`, `room_members`, `memories`) enable Postgres **Row-Level Security**, restricting memory queries and `booth-memories` storage access strictly to verified room participants.
- `SUPABASE_SERVICE_ROLE_KEY` and `BOOTH_SESSION_SECRET` remain strictly server-side and are never bundled into browser code.
