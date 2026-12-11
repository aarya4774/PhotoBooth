# Together Booth

A real-time multiplayer photobooth web application designed for couples in long-distance relationships, crafted with an Apple Liquid Glass aesthetic, WebRTC peer-to-peer cameras, Socket.IO synchronized capture, and a 5-stage physical film printer reveal.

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

## Deploying to Vercel (Production)

Because Vercel hosts Next.js as serverless functions without persistent stateful WebSockets, production uses:
1. **Vercel** — Next.js frontend + Auth/Memories API routes
2. **Supabase** — PostgreSQL + Auth + Private Storage (`supabase/migrations/001_together_booth.sql`)
3. **Render / Railway / Fly.io** — Lightweight standalone Socket.IO + Room signaling server (`render.yaml` / `Dockerfile.realtime`)

### Step 1: Configure Supabase
1. Create a Supabase project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and run `supabase/migrations/001_together_booth.sql`.
3. Copy your `Project URL`, `anon public` key, and `service_role` key.

### Step 2: Deploy the Realtime Socket.IO Server (Render or Railway)
- **Render (Blueprint)**: Connect this GitHub repo at [dashboard.render.com](https://dashboard.render.com) -> **New +** -> **Blueprint** (auto-detects `render.yaml`).
  - Set `ALLOWED_ORIGINS` to your Vercel domain (e.g. `https://photo-booth-eight.vercel.app`) once deployed.
- **Railway / Docker**: Deploy using `Dockerfile.realtime` (`npm run build:realtime` -> `npm run start:realtime`).
- Copy your live realtime URL (e.g. `https://together-booth-realtime.onrender.com`).

### Step 3: Deploy Next.js to Vercel
1. Import `https://github.com/aarya4774/PhotoBooth.git` at [vercel.com/new](https://vercel.com/new).
2. Add these **Environment Variables** in Vercel Project Settings:
   - `NEXT_PUBLIC_REALTIME_URL` = `https://your-realtime-server.onrender.com`
   - `REALTIME_SERVER_URL` = `https://your-realtime-server.onrender.com`
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://your-project.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = `your-anon-key`
   - `SUPABASE_SERVICE_ROLE_KEY` = `your-service-role-key`
3. Deploy! Once Vercel gives you your live URL, add it to `ALLOWED_ORIGINS` and `NEXT_PUBLIC_APP_URL` on Render/Railway.
