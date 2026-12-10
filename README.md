This is a Vite + [TanStack Start](https://tanstack.com/start) personal site, linted with [Ultracite](https://www.ultracite.ai) (Oxlint + Oxfmt) and deployed to Cloudflare Workers.

## Getting Started

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

- `npm run lint` — Ultracite check (type-aware, via tsrs) + `tsrs --noEmit` type check
- `npm run fix` — Ultracite auto-fix
- `npm run build` — production build
- `npm run deploy` — sync adage images and deploy with Wrangler

## Scripts

- `scripts/generate-adages-manifest.mjs` generates `src/lib/adages-manifest.ts` from `src/content/adages/*.mdx`, so adage content is bundled at build time (no runtime fs or MDX eval on Cloudflare). `dev`, `build`, `preview` and `lint` run it first.
- `npm run adages:upload -- <slug> <path-to-image> [--local]` uploads an adage hero image to R2. It accepts `.webp`, `.png`, `.jpg` or `.jpeg`; non-WebP files are converted first (max width 1280px, WebP quality 85). One-time setup: `npx wrangler r2 bucket create adages-images`. Then create `src/content/adages/<slug>.mdx` with a matching `slug` in its frontmatter.
- `scripts/sync-adage-images.mjs` uploads every image in `adages-images/web/` to R2. `deploy` runs it so Cloudflare Builds uploads with Wrangler auth; add new images as `adages-images/web/<slug>.webp`, then deploy.
- `npm run upload` builds and creates a Worker Preview (`wrangler preview`) for the current git branch. It is the Workers Builds command for non-production branches. Preview bindings live in the `previews` block of `wrangler.jsonc`: the preview KV namespace and the shared `adages-images` bucket. Preview secrets (the Spotify keys) are set with `npx wrangler preview base-config secret put <KEY>`.
- `npm run spotify:refresh-token` mints a Spotify refresh token for the homepage widget. It reads `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` from the environment, `.env.local` or `.env` (in that order of precedence).
  - Local dev reads `.env.local` / `.env` (or `.dev.vars`). Put the new token only there to fix local without touching Cloudflare.
  - Production uses a Worker secret. Only update it when you intend to: `npx wrangler secret put SPOTIFY_REFRESH_TOKEN`.
  - Re-authorizing the same Spotify app does not revoke older refresh tokens by itself (unless the app was revoked in Spotify account settings).
