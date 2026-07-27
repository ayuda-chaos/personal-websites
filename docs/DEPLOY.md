# Deploy — GitHub → Vercel

This is a normal Next.js 16 app. The 3D runs in the **visitor's browser** (WebGL);
**no GPU or special server is needed** — Vercel just builds and serves it.

## Steps
1. Push this repo to GitHub.
2. Go to vercel.com → **Add New → Project** → import the GitHub repo.
3. Framework preset: **Next.js** (auto-detected). No build overrides. Env vars are all
   optional and keyless-degradable — copy what you use from `.env.example` (Notion
   status, AI providers for AT-01, Resend for the appointment desk) into
   Project → Settings → Environment Variables.
4. **Deploy.** Every push to the default branch redeploys automatically.

That's it — `npm run build` is the only build step, and Vercel runs it for you.

## Notes
- No `output: export` / static-export config needed (Vercel runs Next natively). Plain
  static hosting would break the API routes (`/api/status`, `/api/weather`,
  `/api/companion`, `/api/booking`) — the site degrades gracefully without them, but
  live status, weather moods, AT-01's improviser, and the appointment desk all go dark.
- Visitors without WebGL get a static Milky Way + Blue Marble fallback (`WebGLFallback.tsx`),
  so the site never shows a blank canvas.
- Large assets live in `public/` (audio ~6 MB, paintings/textures). Vercel serves them on
  its CDN; no action needed.
