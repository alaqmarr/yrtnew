# Yellow Ribbon Travels (`yrt`)

Production Next.js 16 web platform, holiday package catalog, wholesale flight inquiry desk, Razorpay payment hub, and admin management console for **Yellow Ribbon Travels**.

## Tech Stack

- **Framework:** Next.js 16 (App Router + Turbopack), React 19, TypeScript 5, Tailwind CSS 3
- **Database:** libSQL / SQLite (`.data/travels.db`) initialized via `npm run db:push`
- **Cache:** Server-memory Redis (`ioredis`) bounded to `100mb` (`allkeys-lru`, see `deploy/redis.conf`) with automatic in-memory LRU fallback
- **Media:** Adaptive HLS `.m3u8` hero video playback (`hls.js` + local 2s `.ts` chunks + `poster.webp`) & Next Image WebP/AVIF optimization
- **Integrations:** NextAuth, Razorpay payments/links, Nodemailer SMTP notifications, Cloudflare R2 storage, Google Places reviews, RSL Server telemetry

## Quick Start

1. **Install dependencies** (`--legacy-peer-deps` is required for `next-auth` v4 peer dependencies on React 19):

```bash
npm install --legacy-peer-deps
```

2. **Initialize the SQLite schema**:

```bash
npm run db:push
```

3. **Run tests and typecheck**:

```bash
npm test
npx tsc --noEmit
```

4. **Start local development**:

```bash
npm run dev
```

5. **Build and start production server**:

```bash
npm run build
npm run start
```

Verify server status and active cache backend via `GET /api/health`.

## 100 MB Redis Cache (Server Memory)

On production Linux/Docker hosts, start Redis with the bundled 100 MB volatile LRU configuration:

```bash
redis-server deploy/redis.conf
```

Or launch via Docker Compose (`deploy/docker-compose.yml`) or PM2 (`deploy/ecosystem.config.cjs`). If Redis is unavailable locally, [cache.service.ts](src/infrastructure/cache/cache.service.ts) degrades gracefully to a bounded in-memory LRU cache.

## Environment Variables

Configure secrets in `.env` (never commit `.env` to Git):

| Variable | Purpose |
|---|---|
| `DATABASE_URL` / `DATABASE_AUTH_TOKEN` | libSQL / SQLite connection path and optional auth token |
| `REDIS_URL` | Optional Redis connection URL (defaults to `redis://127.0.0.1:13535`) |
| `NEXTAUTH_SECRET` | NextAuth session signing secret |
| `NEXT_PUBLIC_SITE_URL` / `NEXT_PUBLIC_GA_ID` | Canonical site origin and optional Google Analytics ID |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | Default Razorpay API credentials (`*_LIVE` / `*_TEST` supported) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `SMTP_SECURE` | Outbound email notifications for inquiries & bookings |
| `R2_ACCOUNT_ID` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` / `R2_BUCKET_NAME` / `R2_PUBLIC_URL` | Cloudflare R2 media uploads |
| `GOOGLE_PLACES_API_KEY` / `GOOGLE_PLACE_ID` / `GOOGLE_SITE_VERIFICATION` | Google review sync and Search Console verification |
| `RSL_BASE_URL` / `RSL_API_KEY` | RapidShift Labs server telemetry and billing integration |

## Automated Server Setup & Update (`./update.sh`)

Run the idempotent lifecycle script for both first-time Linux/Ubuntu VPS setup and routine updates:

```bash
chmod +x update.sh
./update.sh
```

- **First run** (before `.data/.yrt_setup_v2_completed` exists) installs/configures Redis on port `13535` with a `100mb` `allkeys-lru` limit (`deploy/redis.conf` + optional systemd service `redis-yrt`), sets `REDIS_URL=redis://127.0.0.1:13535` in `.env`, installs PM2 if missing, backs up `.data/travels.db`, runs `db:sync-live`, builds Next.js, and starts/reloads PM2.
- **Subsequent runs** skip the one-time provisioning steps while backing up SQLite, pulling Git updates, updating dependencies & schema, verifying Redis `:13535` + HLS assets, running `npm test` + `npm run build`, flushing Redis cache, reloading PM2, and polling `/api/health`.
- Useful flags: `./update.sh --force-setup`, `./update.sh --skip-git`, `./update.sh --skip-redis-install`.

## Useful Scripts

- `npm run db:push` — Apply SQLite schema without seeding dummy records
- `npm run db:sync-live` — Sync catalog data from `yellowribbontravels.com` into local SQLite
- `npm test` — Run smoke checks (`tests/smoke.test.mjs`)
- `npm run build` — Run schema verification + Next.js production build
