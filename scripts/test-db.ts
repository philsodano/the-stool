/**
 * Runs the Supabase migrations + seed inside PGlite (Postgres compiled to WASM) with a
 * minimal stand-in for Supabase's auth schema, then exercises the RLS policies.
 *
 *   npx tsx scripts/test-db.ts
 */
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { citext } from "@electric-sql/pglite/contrib/citext";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { mapTownRows } from "../src/lib/data/supabase-mapper";
import { newarkDataset } from "../src/lib/data/seed/newark";
import { itemStatus, openStatus } from "../src/lib/engine/engine";
import { weekdayOf } from "../src/lib/engine/time";

const root = resolve(import.meta.dirname, "..");
let failures = 0;
const check = (name: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
};

const SUPABASE_STUB = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
create publication supabase_realtime;
`;

async function main() {
  const db = await PGlite.create({ extensions: { citext, pgcrypto } });
  await db.exec(SUPABASE_STUB);

  const migrations = readdirSync(resolve(root, "supabase/migrations")).filter((f) => f.endsWith(".sql")).sort();
  for (const f of migrations) {
    try {
      await db.exec(readFileSync(resolve(root, "supabase/migrations", f), "utf8"));
      check(`migration ${f}`, true);
    } catch (e) {
      check(`migration ${f}`, false, (e as Error).message);
      throw e;
    }
  }
  await db.exec(`
    grant usage on schema public to anon, authenticated;
    grant select on all tables in schema public to anon, authenticated;
    -- Supabase grants table privileges broadly and relies on RLS, so mirror that here.
    grant insert, update, delete on all tables in schema public to anon, authenticated;
    grant usage on all sequences in schema public to anon, authenticated;
  `);
  try {
    await db.exec(readFileSync(resolve(root, "supabase/seed.sql"), "utf8"));
    check("seed.sql", true);
  } catch (e) {
    check("seed.sql", false, (e as Error).message);
    throw e;
  }

  const count = async (sql: string) => Number((await db.query<{ n: number }>(sql)).rows[0].n);
  check(`establishments seeded (${newarkDataset.establishments.length})`, (await count("select count(*)::int n from establishments")) === newarkDataset.establishments.length);
  check(`specials seeded (${newarkDataset.specials.length})`, (await count("select count(*)::int n from specials")) === newarkDataset.specials.length);
  check("every special has a source", (await count("select count(*)::int n from specials where cardinality(source_ids) = 0")) === 0);
  check("every event has a source", (await count("select count(*)::int n from events where cardinality(source_ids) = 0")) === 0);
  check("happy-hour items link to a happy hour", (await count("select count(*)::int n from specials where category = 'happy_hour' and happy_hour_id is null")) === 0);

  // ---- Supabase row mapper round-trip: DB rows -> domain types -> same engine answers as seed
  {
    const all = async (sql: string) => (await db.query<Record<string, unknown>>(sql)).rows;
    const town = (await all("select * from college_towns where slug = 'newark-de'"))[0];
    const mapped = mapTownRows({
      town,
      university: (await all("select * from universities"))[0],
      establishments: await all("select * from establishments"),
      hours: await all("select * from operating_hours"),
      exceptions: await all("select * from schedule_exceptions"),
      announcements: await all("select * from announcements"),
      establishmentSources: await all("select * from establishment_sources"),
      happyHours: await all("select * from happy_hours"),
      specials: await all("select * from specials"),
      events: await all("select * from events"),
      sources: await all("select * from data_sources"),
    });
    check("mapper: establishment count", mapped.establishments.length === newarkDataset.establishments.length);
    check("mapper: specials count", mapped.specials.length === newarkDataset.specials.length);
    check("mapper: events count", mapped.events.length === newarkDataset.events.length);
    const extKey = new Map((await all("select id, external_key from establishments")).map((r) => [r.id as string, r.external_key as string]));
    const spKey = new Map((await all("select id, external_key from specials")).map((r) => [r.id as string, r.external_key as string]));
    let mismatches = 0;
    const probes = ["2026-12-07T16:30", "2026-12-07T00:30", "2026-12-11T22:30", "2026-12-24T19:00", "2026-12-25T18:00", "2026-12-13T11:00"];
    for (const p of probes) {
      const [d, t] = p.split("T");
      const [h, m] = t.split(":").map(Number);
      const now = { date: d, weekday: weekdayOf(d), minutes: h * 60 + m, timezone: "America/New_York" };
      for (const me of mapped.establishments) {
        const se = newarkDataset.establishments.find((x) => x.id === extKey.get(me.id))!;
        if (openStatus(me, now).label !== openStatus(se, now).label) { mismatches++; console.log('  est', p, se.id, openStatus(me, now).label, '|', openStatus(se, now).label); }
      }
      for (const ms of mapped.specials) {
        const ss = newarkDataset.specials.find((x) => x.id === spKey.get(ms.id))!;
        const me = mapped.establishments.find((x) => x.id === ms.establishmentId)!;
        const se = newarkDataset.establishments.find((x) => x.id === ss.establishmentId)!;
        const a = itemStatus(ms.schedule, me, now, ms.meta.confidence);
        const b = itemStatus(ss.schedule, se, now, ss.meta.confidence);
        if (a.timing !== b.timing || a.live !== b.live) { mismatches++; console.log('  sp', p, ss.id, a.timing, a.live, '|', b.timing, b.live); }
      }
    }
    check("mapper: engine answers identical for DB vs seed data", mismatches === 0, `${mismatches} mismatches`);
  }

  // ---- Users
  const ADMIN = "00000000-0000-0000-0000-00000000000a";
  const OWNER = "00000000-0000-0000-0000-00000000000b";
  const RANDO = "00000000-0000-0000-0000-00000000000c";
  await db.exec(`insert into auth.users (id, email) values ('${ADMIN}', 'admin@example.com'), ('${OWNER}', 'owner@example.com'), ('${RANDO}', 'rando@example.com');`);
  await db.exec(`update profiles set role = 'admin' where id = '${ADMIN}';`);
  check("profiles auto-created", (await count("select count(*)::int n from profiles")) === 3);

  const as = async <T,>(user: string | null, fn: () => Promise<T>): Promise<T> => {
    await db.exec(`set role ${user ? "authenticated" : "anon"}; select set_config('request.jwt.claim.sub', '${user ?? ""}', false);`);
    try {
      return await fn();
    } finally {
      await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
    }
  };
  const fails = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      return false;
    } catch {
      return true;
    }
  };

  // Anonymous read
  check("anon can read establishments", (await as(null, () => count("select count(*)::int n from establishments"))) === newarkDataset.establishments.length);
  check("anon cannot read audit log", (await as(null, () => count("select count(*)::int n from audit_log"))) === 0);
  check("anon cannot read profiles", (await as(null, () => count("select count(*)::int n from profiles"))) === 0);
  check("anon can file a report", !(await as(null, () => fails(() => db.exec(`insert into reports (target_type, reason, details) values ('special', 'wrong_price', 'test');`)))));
  check("anon cannot file a pre-resolved report", await as(null, () => fails(() => db.exec(`insert into reports (target_type, reason, status) values ('special', 'wrong_price', 'resolved');`))));
  check("anon cannot read reports", (await as(null, () => count("select count(*)::int n from reports"))) === 0);
  check("anon cannot edit specials", await as(null, async () => {
    const r = await db.query(`update specials set price = 0.01 where external_key = 'sf-drafts' returning id`);
    return r.rows.length === 0;
  }));

  // Self-promotion is blocked
  check("user cannot make self admin", await as(RANDO, () => fails(() => db.exec(`update profiles set role = 'admin' where id = '${RANDO}';`))));

  // Unverified owner cannot edit
  const estKey = "est-santa-fe";
  check("unverified user cannot edit a venue's specials", await as(OWNER, async () => {
    const r = await db.query(`update specials set price = 1 where external_key = 'sf-drafts' returning id`);
    return r.rows.length === 0;
  }));

  // Business onboarding: account -> claim -> admin approves
  const bizId = await as(OWNER, async () => {
    const r = await db.query<{ id: string }>(
      `insert into business_accounts (legal_name, contact_name, contact_email, created_by) values ('Santa Fe Newark LLC', 'Owner', 'owner@example.com', '${OWNER}') returning id`,
    );
    return r.rows[0].id;
  });
  check("owner creates business account", !!bizId);
  check("owner cannot give self a subscription tier", await as(OWNER, () => fails(() => db.exec(`insert into business_accounts (legal_name, contact_name, contact_email, created_by, subscription_tier_id) values ('X Co', 'x', 'x@example.com', '${OWNER}', (select id from subscription_tiers limit 1));`))));
  const reqId = await as(OWNER, async () => {
    const r = await db.query<{ id: string }>(
      `insert into verification_requests (establishment_id, business_account_id, requested_by, claimant_role, liquor_license_number) values ((select id from establishments where external_key = '${estKey}'), '${bizId}', '${OWNER}', 'owner', 'TEST-123') returning id`,
    );
    return r.rows[0].id;
  });
  check("owner submits claim", !!reqId);
  check("owner cannot self-approve claim", await as(OWNER, () => fails(() => db.exec(`select decide_verification('${reqId}', true, 'self')`))));
  check("owner cannot set verified flag directly", await as(OWNER, async () => {
    const r = await db.query(`update establishments set verified_business = true where external_key = '${estKey}' returning id`);
    return r.rows.length === 0;
  }));
  check("admin approves claim", !(await as(ADMIN, () => fails(() => db.exec(`select decide_verification('${reqId}', true, 'Called listed number; confirmed owner')`)))));
  check("venue now verified", (await count(`select count(*)::int n from establishments where external_key = '${estKey}' and verified_business`)) === 1);

  // Verified owner edits
  check("verified owner can edit own special", await as(OWNER, async () => {
    const r = await db.query(`update specials set price = 5 where external_key = 'sf-drafts' returning id`);
    return r.rows.length === 1;
  }));
  check("verified owner cannot edit another venue", await as(OWNER, async () => {
    const r = await db.query(`update specials set price = 1 where external_key = 'gp-3-pints' returning id`);
    return r.rows.length === 0;
  }));
  check("verified owner cannot feature own venue", await as(OWNER, () => fails(() => db.exec(`update establishments set featured = true where external_key = '${estKey}'`))));
  check("verified owner cannot change own rank", await as(OWNER, () => fails(() => db.exec(`update establishments set rank = 1 where external_key = '${estKey}'`))));
  check("ranks seeded", (await count("select count(*)::int n from establishments where rank is not null")) === newarkDataset.establishments.filter((e) => e.rank !== null).length);
  check("verified owner can publish a new special", !(await as(OWNER, () => fails(() => db.exec(
    `insert into specials (establishment_id, title, category, deal_types, price, schedule_kind, days, start_time, end_time) values ((select id from establishments where external_key = '${estKey}'), 'Taco Tuesday test', 'daily', array['food']::deal_type[], 2, 'recurring', array[2]::smallint[], '16:00', '22:00')`,
  )))));
  check("owner-posted special stamped confirmed", (await count(`select count(*)::int n from specials where title = 'Taco Tuesday test' and confidence = 'confirmed' and created_by = '${OWNER}'`)) === 1);
  check("verified owner cannot create placements", await as(OWNER, () => fails(() => db.exec(`insert into placements (town_id, kind, establishment_id, paid, starts_at, ends_at) values ((select id from college_towns limit 1), 'sponsored_listing', (select id from establishments where external_key = '${estKey}'), true, now(), now() + interval '1 day')`))));
  check("owner sees own venue's reports", (await as(OWNER, () => count("select count(*)::int n from reports"))) === 0, "report filed above was not tied to this venue");

  // Audit
  check("audit log captured owner edit", (await count(`select count(*)::int n from audit_log where table_name = 'specials' and actor_id = '${OWNER}' and action = 'update'`)) >= 1);
  check("admin can read audit log", (await as(ADMIN, () => count("select count(*)::int n from audit_log"))) > 0);
  check("rando cannot read audit log", (await as(RANDO, () => count("select count(*)::int n from audit_log"))) === 0);

  // Favorites are private
  await as(RANDO, () => db.exec(`insert into favorites (user_id, establishment_id) values ('${RANDO}', (select id from establishments where external_key = 'est-grain'))`));
  check("user sees own favorites", (await as(RANDO, () => count("select count(*)::int n from favorites"))) === 1);
  check("others cannot see them", (await as(OWNER, () => count("select count(*)::int n from favorites"))) === 0);
  check("cannot favorite as someone else", await as(OWNER, () => fails(() => db.exec(`insert into favorites (user_id, establishment_id) values ('${RANDO}', (select id from establishments where external_key = 'est-taverna'))`))));

  // Stale view
  check("stale_records view works for admin", (await as(ADMIN, () => count("select count(*)::int n from stale_records"))) > 0);

  console.log(failures === 0 ? "\nAll database checks passed." : `\n${failures} database check(s) failed.`);
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
