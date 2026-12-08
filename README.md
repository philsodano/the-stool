# The Stool

**Good times. Better deals.** Know before you go.

A mobile-first PWA for finding happy hours, drink and food specials, live music, and events at bars in college towns. It launches on Main Street in Newark, Delaware (University of Delaware).

Every price, time, venue, and event in the bundled data comes from a cited source and carries a "checked" date. Anything that can't be confirmed is labeled. See [docs/DATA_POLICY.md](docs/DATA_POLICY.md).

---

## Status at a glance

### Works now, with no credentials ("demo mode")

| Area | What works |
|---|---|
| Bar-manager one-pager | `/business/pitch?venue=<slug>`: printable page showing what that bar's listing shows today (including how many items are unconfirmed) and a QR code that opens the claim flow with the bar preselected. |
| Consumer app | Home (everything on for the chosen day, grouped by on now / later / ended), a day picker that drives the whole screen, and word-by-word search with synonyms ("beer" finds drafts); venue cards show outdoor seating, sports bar, live music and vibe tags. Specials (any day of the week), Explore (list + map, sort by what's on, distance, or name), bar profiles (hours table, entry policy, sources, report button), Events (Tonight / Tomorrow / This weekend + month calendar), Profile (favorites, saved specials and events, updates from favorites, theme, town, notification prefs) |
| Specials engine | Timezone-aware (America/New_York, DST-safe), overnight windows, holiday and temporary exceptions, recurring / one-time / nth-weekday schedules, validity windows. Statuses: active, starts soon, upcoming, ended, expired, unavailable (venue closed). Unconfirmed items are never shown as "live". 34 unit tests |
| Newark data | 12 Main Street venues (incl. Ali Baba's hookah lounge), 8 happy hours, 47 specials, 12 events, 47 sources, 20-entry research log. Checked 2026-12-07 (Green Mansion and Ali Baba 2026-12-08) |
| Map | Leaflet + OpenStreetMap, venue pins with status, optional "near me" (location stays in the browser), walking directions via Google Maps links |
| Verified Bar Program | Claim flow (venue → business → license + attestation → review) → admin approval → dashboard unlocks. Free; never affects ranking |
| Business dashboard | Quick post (template → title → price → time → publish, under a minute on a phone), manage specials and happy hours, events, weekly hours, closures and special hours, announcements, profile, analytics |
| Admin console | Overview, verification queue, user reports, establishments (add, remove, feature, staleness), data quality (stale, unconfirmed, conflicting, research log, sources), featured vs sponsored placements, towns, subscription tiers, analytics, audit log |
| Compliance | 21+ age notice, Terms, Privacy, Responsible drinking page (SAMHSA helpline), no drinking gamification, "Sponsored" labels that never change organic ranking |
| PWA | Manifest, icons, offline page, service worker (network-first pages, cached assets) |
| JSON API | `/api/v1/towns`, `/api/v1/towns/{slug}`, `/api/v1/towns/{slug}/now?at=YYYY-MM-DDTHH:MM` |
| Multi-town | Everything is keyed by town; admins can add a town without code changes |

In demo mode, business and admin changes are saved in **your browser only** (localStorage). They show up across the app for you but nobody else. Every business and admin page says this in a banner.

**Time travel for testing:** add `?at=2026-12-07T16:30` to any page to see the app as of that local time.

### Needs credentials (the code is written; it needs keys)

| Needs | Unlocks | Code |
|---|---|---|
| **Supabase** (URL + anon key) | Real database, shared data, magic-link sign-in, RLS-enforced business/admin permissions, verification RPC, audit log triggers, persistent reports and analytics | `supabase/migrations/*`, `src/lib/data/repository.ts`, `src/lib/client/actions.ts` |
| **Mapbox** token (optional) | Mapbox tiles instead of OpenStreetMap | `src/components/map-view.tsx` |
| **Vercel** (or any Node host) | Public URL | `npm run build` passes |
| **GitHub repo** | Version control and CI | not created: this build environment can't create repos |

### Not built yet

- **Realtime UI updates.** Tables are in the Supabase realtime publication, but the UI refreshes on navigation and on a 30-second clock tick, not via subscriptions.
- **Phone push notifications.** The service worker has a push handler and there's a `push_subscriptions` table, but no VAPID keys or sending job. In-app "updates from favorites" works.
- **Photo, logo, menu, and evidence uploads.** Needs Supabase Storage buckets and upload UI. Venues show monograms; menus link to the venue's site.
- **Automated data refresh.** Re-verification is manual (see the data policy). No scrapers or scheduled checks.
- **Billing.** Subscription tiers exist in the schema and admin, but there's no Stripe integration. Paid placements are recorded but not invoiced.
- **Email.** No transactional email (claim received or approved). Supabase sends the magic-link emails itself.
- **Admin editing of existing records.** Admins can add, remove, and feature venues. Correcting a special or happy hour is done in the seed file or SQL, or by the verified business.
- **Native apps.** The PWA installs to the home screen; there is no App Store build.
- **Hours editor limits.** The dashboard edits one open–close window per day. Split hours (e.g. lunch and dinner with a gap) need SQL.
- **Rate limiting** for reports is in-memory per server instance. Use a shared store (Redis, Supabase) for multi-instance hosting.

---

## Quick start

Requires Node 22+.

```bash
npm install
npm run dev            # http://localhost:3000, demo mode
```

To try the whole business loop in demo mode:

1. Go to `/business/onboarding` and claim a venue.
2. Go to `/admin/verification` and approve the claim.
3. Go to `/business/dashboard`, post a special, and see it on `/specials` and the bar's page.

## Connecting Supabase

1. Create a Supabase project.
2. Run the migrations in order, then the seed:
   ```bash
   supabase db push            # or paste supabase/migrations/*.sql into the SQL editor
   psql "$DATABASE_URL" -f supabase/seed.sql
   ```
3. Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. In Supabase Auth, add `http://localhost:3000/auth/callback` (and your production URL) as redirect URLs.
5. Sign in once through `/profile`, then make yourself an admin:
   ```sql
   update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'you@example.com');
   ```

If Supabase is configured but unreachable, the app falls back to the bundled seed data and says so in a banner.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Engine unit tests (Vitest) |
| `npm run test:db` | Runs the migrations, seed, RLS policies, and mapper round-trip inside PGlite (Postgres in WASM). No Docker needed |
| `npm run test:e2e` | Playwright: claim → approve → quick post → visible to consumers → report → admin queue. Needs `npm start` running and Chrome at `/usr/bin/google-chrome` |
| `npm run db:seed-sql` | Regenerates `supabase/seed.sql` from the TypeScript seed |
| `npm run icons` | Rasterizes the SVG logo into PWA icons |

## Architecture

```
src/
  app/
    (app)/            consumer app: home, specials, explore, bars/[slug], events, profile, towns, legal
    business/         The Stool for Business: landing, onboarding (claim), dashboard
    admin/            admin console (one route, ten sections)
    api/              reports, track, v1 public JSON API
  lib/
    engine/           pure, tested schedule/timezone engine
    derive.ts         view models: what's on now, filters, staleness
    data/seed/        sourced town datasets (newark.ts)
    data/repository.ts  Supabase loader with seed fallback
    client/           data context, persisted stores, actions (demo overlay or Supabase)
  components/         UI kit, brand, cards, map, status badges
supabase/
  migrations/         schema (27 tables), RLS, triggers, RPCs, realtime publication
  seed.sql            generated from the TypeScript seed
scripts/              seed SQL generator, PGlite DB test, icons, screenshots, e2e
```

**Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Supabase (Postgres, Auth, RLS), Leaflet, Zod, Vitest, PGlite, Playwright.

### Key design decisions

- **The engine is pure.** `itemStatus(item, venue, now)` takes a zoned clock and returns a status, so every "is it on now?" rule is unit-tested, including overnight windows and DST.
- **Overnight hours belong to the day they start.** A Friday 10 PM–2 AM special is a Friday special, still active at 1 AM Saturday.
- **"Live" requires "confirmed".** An unconfirmed happy hour inside its window shows "Possibly on now · verify".
- **Ranking is editorial, never paid.** Bars have an admin-set `rank` (Admin → Establishments, ▲/▼). It is the default order on Explore ("Top spots"). On Home for today, bars are grouped as **On now**, **Later tonight**, **Also today (times not posted)**, then one collapsed **Ended earlier today** line, then bars with nothing posted, each with its next deal or event ("Next: Trivia, Tue 6:00 PM"). Rank is the tiebreaker inside each group. Other days show "On {day}" plus that day's hours. Happy hours whose menu doesn't say what's discounted (Rockwell's) are shown as "Happy hour menu" and never counted as deals. Paid placements render only in labeled slots and never change rank.
- **Business posts are the top source.** The database stamps verified-business content as `confirmed` with a trigger; members can only write their own venue's rows (RLS).
- **Privacy-light analytics.** Counts only: no user ids, no raw IPs (a daily-rotating hash is used for rate limiting).

## Adding a town

1. Admin → Towns → Add town (it starts as "coming soon"), or add a `TownDataset` in `src/lib/data/seed/`.
2. Research venues following the data policy, with sources and dates.
3. Set the town's status to `live` (seed file or SQL; there is no admin button for this yet).

No code changes are required. Timezone, bounds, coverage area, and university are per-town.
