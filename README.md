# Together Booth

A real-time multiplayer photobooth web application designed for couples in long-distance relationships, crafted with an Apple Liquid Glass aesthetic, WebRTC peer-to-peer cameras, synchronized capture, and a 5-stage physical film printer reveal.

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Run development server (Next.js + Socket.IO on a single port):
   ```bash
   npm run dev
   ```
3. Or build and run in production mode:
   ```bash
   npm run build
   npm run start
   ```

Open [http://localhost:3000](http://localhost:3000).

---

## Deploying to Vercel (Zero Extra Server Needed!)

Together Booth supports **Vercel + Supabase** natively—no separate Render/Railway server required! When deployed on Vercel with Supabase connected, rooms, invites, WebRTC signaling, synchronized 4-shot capture, and private couple memories all run directly via Vercel Functions + Supabase PostgreSQL + Supabase Realtime + Private Storage.

### Step 1: Connect Supabase in Vercel
1. Open your Vercel project (`photobooth`) → **Storage** / **Integrations** → connect your **Supabase** integration (which sets `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`).
2. In your Supabase Dashboard → **SQL Editor**, run [supabase/migrations/001_together_booth.sql](./supabase/migrations/001_together_booth.sql) to create `profiles`, `rooms`, `room_members`, `memories`, RLS policies, and the private `booth-memories` bucket.
3. Redeploy on Vercel so `NEXT_PUBLIC_*` variables are baked into the client bundle.
4. *(For public couple invite links)* In Vercel Project Settings → **Deployment Protection**, ensure Vercel Authentication is disabled for Production (or attach a custom domain) so your partner can open invite links without logging into your Vercel account.

### Optional: Standalone Socket.IO Backend (`render.yaml` / `Dockerfile.realtime`)
If you prefer running the standalone Socket.IO server (`src/server/realtimeServer.ts`) on Render or Railway, deploy it with `render.yaml` or `Dockerfile.realtime`, then set `NEXT_PUBLIC_REALTIME_URL` and `REALTIME_SERVER_URL` in Vercel Environment Variables.
