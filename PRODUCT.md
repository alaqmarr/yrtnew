# Yellow Ribbon Travels — Product Overview

Yellow Ribbon Travels (`yellowribbontravels.com`) is a travel agency web platform and management portal offering curated domestic and international tour packages, wholesale flight bookings, destination guides, photo galleries, editorial travel blogs, customer reviews, and branch office support across India.

## Target Audience

- **Travelers & Families**: Browsing curated holiday packages, comparing itineraries, inquiring about wholesale flights, or booking tours online via Razorpay.
- **Agency Staff & Administrators**: Managing catalog tours, destinations, gallery assets, blogs, CRM inquiries, customer itineraries, Razorpay links, and RSL infrastructure telemetry via `/admin`.

## Core Public Routes

- `/` — Editorial hero showcase (`HeroVideoBackground` HLS stream), featured tour packages, signature destinations, customer reviews, branch offices preview, FAQ, and trust footer.
- `/tours` and `/tours/[slug]` — Filterable holiday catalog and full itinerary/pricing detail views.
- `/destinations` and `/destinations/[slug]` — Region showcase and destination-linked tour discovery.
- `/branches` — Pan-India branch offices with click-to-load interactive maps and direct phone/email contact.
- `/gallery`, `/blogs`, `/team`, `/flights`, `/contact` — Travel inspiration, leadership, flight inquiry desk, and contact forms.
- `/api/health` — Runtime health check exposing process uptime, SQLite availability, and cache backend metrics.

## Architecture & Performance Conventions

- **Runtime Caching**: Server-memory Redis (`ioredis` against `REDIS_URL || "redis://127.0.0.1:13535"`, configured for `maxmemory 100mb` and `allkeys-lru` via `deploy/redis.conf`) with automatic bounded in-memory LRU fallback.
- **Media Delivery**: Adaptive `.m3u8` HLS hero streaming (`public/videos/hero/master.m3u8` + 2s `.ts` segments + `poster.webp`) with `prefers-reduced-motion`, `saveData`, and `IntersectionObserver` pause support.
- **Telemetry**: Preserves cookieless client telemetry (`t.js`) in root layout.
