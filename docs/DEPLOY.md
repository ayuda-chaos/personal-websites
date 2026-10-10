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

## Enable AT-01's memory-grounded answers

In the existing Vercel project, open **Settings → Environment Variables**.
Select **Production** (and Preview if you want to test preview deployments).
Choose one provider; you do not need keys for all of them:

| Provider | Required variables | Optional model override |
| --- | --- | --- |
| OpenRouter | `OPEN_ROUTER` (legacy `OPENROUTER_API_KEY` still accepted) | `OPENROUTER_MODEL` (defaults to `openrouter/free`) |
| Gemini | `GEMINI_API_KEY` | `GEMINI_MODEL` (defaults to `gemini-3.5-flash`) |
| Groq | `GROQ_API_KEY` | `GROQ_MODEL` (defaults to `llama-3.1-8b-instant`) |
| Other OpenAI-compatible API | `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` | `AI_PROVIDER_NAME` (display label) |

For a compatible API, use its API root as `AI_BASE_URL`, typically ending in
`/v1`; the server appends `/chat/completions`. Set `NEXT_PUBLIC_SITE_URL` to
the production site's URL for provider attribution. Keep secret keys server-only;
never name them with a `NEXT_PUBLIC_` prefix or commit a real `.env` file.

**Redeploy after saving environment variables.** Existing deployments do not
pick up newly saved values. See [Vercel's environment setup guide](https://vercel.com/kb/guide/how-to-add-vercel-environment-variables).

The server includes `ROBOT_MEMORY.md` with every generated conversation and
uses the most recent 12 conversation messages. `next.config.ts` explicitly
packages the memory file into the companion function. Edit and redeploy that
file when portfolio facts or intended context change. `CLAUDE.md` is contributor
guidance, not the visitor bot's memory. Conversations are held in the page's
session state, not saved as permanent visitor memory.

The prompt grounds personal answers in the portfolio memory, permits general
questions, and asks the bot to distinguish general knowledge from personal facts.
No API key is sent to the visitor's browser. If no provider is configured or all
providers fail, the UI uses its existing local answers. If several providers are
configured, the order is OpenRouter → Gemini → Groq → compatible API.

After redeployment, open AT-01 and ask a question beyond its preset answers,
then ask a follow-up. In browser Network tools, `/api/companion` should return
HTTP 200 with an `answer`. HTTP 503 with `no-provider` means the environment
variables are missing from that deployment; `providers-unavailable` means the
configured providers failed (check key, model access, quota, and endpoint).
HTTP 429 is the app's per-instance visitor limit.

## Notes
- No `output: export` / static-export config needed (Vercel runs Next natively). Plain
  static hosting would break the API routes (`/api/status`, `/api/weather`,
  `/api/companion`, `/api/booking`) — the site degrades gracefully without them, but
  live status, weather moods, AT-01's improviser, and the appointment desk all go dark.
- Reduced-motion visitors and devices failing the WebGL capability probe use
  the HTML/CSS experience with the 3D world disabled. Phones use the lighter
  rendering tier. This is not a substitute for testing real devices.
- Models, compressed textures, and their source-image fallbacks live in
  `public/`. Vercel serves these alongside the application.
