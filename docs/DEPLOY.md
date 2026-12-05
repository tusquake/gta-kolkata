# Deploying the game (free): Cloudflare Pages

The game is a static site (`apps/web`, built with Vite), about 5.5 MB. Saves, settings and progress
live in each player's browser, so it needs no server. The `/api` calls (health, leaderboard,
cloud saves) fail quietly and fall back to local storage.

## One-time setup (about 5 minutes)

1. Push the code to GitHub (`git push origin main`).
2. Make a free Cloudflare account at https://dash.cloudflare.com/sign-up.
3. Dashboard -> **Workers & Pages** -> **Create** -> **Pages** -> **Connect to Git**, and pick the repo.
4. Use these build settings:

   | Setting | Value |
   |---|---|
   | Production branch | `main` |
   | Root directory | `apps/web` |
   | Framework preset | None |
   | Build command | `npm install && npm run build` |
   | Build output directory | `dist` |
   | Environment variable | `NODE_VERSION` = `22` |

5. **Save and Deploy.** You get a free address like `https://gta-kolkata.pages.dev`. Every later
   push to `main` redeploys automatically.

## Checks after deploying

- Open the address, wait for "Loading Kolkata", press Play. Sound starts after the first click.
- Open the browser console: `/api/...` requests may show 404/HTML. That is expected and harmless.
- Try it on a phone. The touch controls appear on their own.

## Before you share it widely

- Use only audio you have rights to (see `docs/ASSETS.md`) and show the CC BY credits in the game.
- Get the Bengali and Hindi lines reviewed by native speakers (`docs/KNOWN_GAPS.md`).
- Custom domain: Pages -> Custom domains. The domain name itself costs money; hosting does not.

## Later: leaderboards and cloud saves

Host `apps/api` (Fastify) on Fly.io or Render with a free Neon Postgres, then make
`/api/*` reach it (a Cloudflare Pages Function or `_redirects` proxy rule, or set the API origin in
the client). Until then the game works fully offline.

## Live site

https://gta-kolkata.pages.dev/ (Cloudflare Pages project `gta-kolkata`, direct upload).

Publish an update from this machine (after `npx wrangler@3 login` once):

```bash
docker compose exec -T web npx vite build
cd apps/web && npx wrangler@3 pages deploy dist --project-name gta-kolkata --branch main
```
