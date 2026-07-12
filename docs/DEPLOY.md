# Deploy — GitHub → Vercel

This is a normal Next.js 16 app. The 3D runs in the **visitor's browser** (WebGL);
**no GPU or special server is needed** — Vercel just builds and serves it.

## Steps
1. Push this repo to GitHub.
2. Go to vercel.com → **Add New → Project** → import the GitHub repo.
3. Framework preset: **Next.js** (auto-detected). No env vars, no build overrides.
4. **Deploy.** Every push to the default branch redeploys automatically.

That's it — `npm run build` is the only build step, and Vercel runs it for you.

## Notes
- No `output: export` / static-export config needed (Vercel runs Next natively). If you
  ever want plain static hosting (e.g. GitHub Pages), add `output: "export"` to
  `next.config.ts` and a `basePath` for a project page (`/<repo-name>`); the app is
  already export-friendly (`<img>` tags, `ssr:false` for the canvas, no server code).
- Visitors without WebGL get a static Milky Way + Blue Marble fallback (`WebGLFallback.tsx`),
  so the site never shows a blank canvas.
- Large assets live in `public/` (audio ~6 MB, paintings/textures). Vercel serves them on
  its CDN; no action needed.
