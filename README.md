# weblaud-dashboard

The Weblaud dashboard: the **admin panel** (`/cpadmin`) and the **client portal** (`/portal`). It also serves the pages reached from emailed links: document signing (`/sign/:token`) and the unsubscribe page (`/email-preferences/unsubscribe`).

The marketing site is a separate app, **weblaud-site**. Both run on `weblaud.com`, and nginx sends each path to the right app (see [deploy/nginx.conf](deploy/nginx.conf)). The URLs are the same as when both were one app, so links in emails already sent keep working. Data comes from the NestJS API in **weblaud-backend** (`API_BASE_URL`).

Stack: React Router 7 (server-rendered), Tailwind 4, Radix UI. The app is deliberately small: it has no animation library, smooth scrolling, analytics or consent banner, and its root loader makes no backend calls.

## Develop

```bash
npm install
cp .env.example .env     # set API_BASE_URL and the session secrets
npm run dev              # http://localhost:5174
```

Run the marketing site's dev server (`npm run dev` in weblaud-site, port 5173) alongside this one. It proxies `/portal`, `/cpadmin`, `/sign` and `/email-preferences` here, so `http://localhost:5173` behaves like production. The demo accounts and the full local setup are in [LOCAL_TESTING.md](LOCAL_TESTING.md).

## Check

```bash
npm run typecheck
npm test                 # from PowerShell on Windows (vitest and drive-letter case)
npm run build
```

## Deploy

PM2 app `weblaud-dashboard` on port 3001, from `/var/www/weblaud-dashboard`. The server needs `.env` (see `.env.example`), and `./deploy.sh` pulls, installs, builds and reloads. The GitHub workflow runs that script over SSH after typecheck, tests and build pass.

Nothing here may share a URL with the marketing site:
- Built files go to `/dashboard-assets/` (`vite.config.ts`), not `/assets/`.
- The route manifest is served at `/__dashboard-manifest` (`react-router.config.ts`).
- Links to marketing pages use `reloadDocument` (a full page load), because that is another app.
