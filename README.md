# Aayush's Home

My personal corner of the internet — a quiet place to think out loud.

Next.js 16 · React Three Fiber · one persistent world behind the page ·
a small companion who welcomes you and walks the rooms with you.

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm run check    # lint + typecheck + build — run before shipping
```

## Push and deploy

This is a full-stack Next.js application. GitHub stores the source and runs
the validation workflow on every push; the site needs a Next.js runtime for
the weather, companion, and booking route handlers, so it is not a GitHub
Pages static export.

1. Push the repository to GitHub.
2. Import that repository into Vercel (or another Node-compatible Next.js host).
3. Add the production values listed in `.env.example` to the host's environment settings.
4. Use Node 24 and deploy with the normal `next build` command.

Large local 3D assets are served with browser cache headers by `next.config.ts`.

Guidance for AI tools and anyone touching the code lives in `CLAUDE.md`.
