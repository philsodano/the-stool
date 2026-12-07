# Data policy and refresh process

The Stool's credibility depends on one rule: **never publish a price, time, business, or event that we cannot point to a source for.** If something cannot be confirmed, it is shown as unconfirmed, conflicting, or unavailable, not as fact.

## Source priority

When sources disagree, the higher-priority source wins (`SOURCE_PRIORITY` in `src/lib/types.ts`):

1. Verified business posts (from the business dashboard)
2. The venue's official website
3. Official menus published by the venue
4. The venue's official social accounts
5. Listing and ordering platforms (Google, OpenTable, Toast, Yelp)
6. Tourism and downtown directories
7. Local news

## Confidence levels

Every hours set, happy hour, special, and event carries a `VerificationMeta`:

| Confidence | Meaning | How the app shows it |
|---|---|---|
| `confirmed` | A current, primary source states it | Normal display; can show **Live now** |
| `unconfirmed` | Only a weak or undated source states it | "Unconfirmed" badge; **never** shown as live, only as "Possibly on now · verify" |
| `conflicting` | Two credible sources disagree | "Conflicting" badge with a note; the higher-priority value is used |

Each record also stores `sourceIds` (resolved to URL + date checked in `sources`) and `verifiedAt`.

## What is never done

- No placeholder or "typical" prices. If a special has no posted price, `price` is `null` and the UI says so.
- No photos copied from venues or reviews. Venues get a monogram until a verified owner uploads photos.
- No inferring hours from a happy hour or a review.
- Closed or unconfirmed venues are kept out of listings and recorded in the research log with the reason.

## Staleness

`staleness()` in `src/lib/derive.ts` classifies a venue by days since `lastVerifiedAt`: fresh (≤14 days), aging (≤45), stale (>45). The admin **Data quality** page and the `stale_records` database view list what needs re-checking. Listing pages show "Last confirmed" dates to users.

## Refresh process (manual, currently)

1. Open **Admin → Data quality**. Work the stale list first, then conflicting, then unconfirmed.
2. For each venue, re-read sources in priority order. Record the URL and today's date.
3. Update the record. In the seed file, edit `src/lib/data/seed/<town>.ts` and run `npm run db:seed-sql`. With Supabase, edit through the admin tools or SQL.
4. If a deal is gone, remove it (archive). If a venue closed, remove it and add a research-log entry.
5. Resolve related user reports with a note on what was checked.

Automated refresh (scheduled scrapers or diffing official pages) is **not built**. See README "Not built yet".

## User reports

Anyone can report wrong prices, times, closures, or info from any listing (`/api/reports`, rate-limited to 10 per hour per anonymous fingerprint; the limiter is in-memory, so it is per server instance). Reports land in **Admin → User reports**. A report never changes data by itself; an admin checks the source first.
