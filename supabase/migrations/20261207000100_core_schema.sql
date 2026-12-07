-- The Stool: core schema
-- Multi-town, multi-establishment, recurring schedules with exceptions, full provenance.
-- Times are stored as local wall-clock `time` plus the town's IANA timezone, because
-- happy hours are defined in local time ("Mon–Fri 3–6 PM") and must survive DST.

create extension if not exists "pgcrypto";
create extension if not exists "citext";

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('user', 'business', 'admin');
create type public.confidence as enum ('confirmed', 'unconfirmed', 'conflicting');
create type public.source_kind as enum ('business_submission', 'official_site', 'official_menu', 'official_social', 'listing', 'directory', 'news');
create type public.town_status as enum ('draft', 'coming_soon', 'live');
create type public.establishment_status as enum ('active', 'temporarily_closed', 'closed');
create type public.exception_type as enum ('closed', 'modified_hours');
create type public.special_category as enum ('happy_hour', 'daily', 'late_night', 'brunch', 'seasonal', 'game_day', 'one_time', 'food');
create type public.deal_type as enum ('food', 'beer', 'cocktail', 'wine', 'spirits', 'non_alcoholic');
create type public.schedule_kind as enum ('recurring', 'one_time', 'unscheduled');
create type public.event_kind as enum ('live_band', 'dj', 'acoustic', 'open_mic', 'karaoke', 'trivia', 'bingo', 'game_day', 'themed', 'special');
create type public.moderation_status as enum ('draft', 'pending_review', 'published', 'rejected', 'archived');
create type public.verification_status as enum ('submitted', 'in_review', 'approved', 'rejected', 'revoked');
create type public.report_status as enum ('open', 'triaged', 'resolved', 'dismissed');
create type public.member_role as enum ('owner', 'manager', 'staff');
create type public.placement_kind as enum ('featured', 'sponsored_listing', 'promoted_event', 'campaign');

-- ---------------------------------------------------------------------------
-- Geography: universities and college towns
-- ---------------------------------------------------------------------------
create table public.universities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  short_name text not null,
  created_at timestamptz not null default now()
);

create table public.college_towns (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  state char(2) not null,
  timezone text not null check (timezone ~ '^[A-Za-z_]+/[A-Za-z_/]+$'),
  university_id uuid references public.universities(id) on delete set null,
  center_lat double precision not null check (center_lat between -90 and 90),
  center_lng double precision not null check (center_lng between -180 and 180),
  bounds_south double precision not null,
  bounds_west double precision not null,
  bounds_north double precision not null,
  bounds_east double precision not null,
  coverage_area text not null,
  tagline text,
  status public.town_status not null default 'draft',
  launched_at timestamptz,
  created_at timestamptz not null default now(),
  check (bounds_south < bounds_north and bounds_west < bounds_east)
);

-- ---------------------------------------------------------------------------
-- Users
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  role public.app_role not null default 'user',
  preferred_town_id uuid references public.college_towns(id) on delete set null,
  age_confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  favorites_new_specials boolean not null default true,
  favorites_new_events boolean not null default true,
  weekly_digest boolean not null default false,
  push_enabled boolean not null default false,
  email_enabled boolean not null default false,
  quiet_hours_start time,
  quiet_hours_end time,
  updated_at timestamptz not null default now()
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Provenance
-- ---------------------------------------------------------------------------
create table public.data_sources (
  id uuid primary key default gen_random_uuid(),
  external_key text unique, -- stable key from seed files, e.g. 'src-kk-menus'
  kind public.source_kind not null,
  label text not null,
  url text not null check (url ~ '^https://'),
  checked_at date not null,
  published_at date,
  snapshot_at date,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Establishments
-- ---------------------------------------------------------------------------
create table public.establishments (
  id uuid primary key default gen_random_uuid(),
  external_key text unique,
  town_id uuid not null references public.college_towns(id) on delete restrict,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (char_length(name) between 1 and 120),
  address text not null,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  phone text,
  website text check (website is null or website ~ '^https?://'),
  instagram_url text,
  facebook_url text,
  x_url text,
  description text not null default '',
  atmosphere text[] not null default '{}',
  categories text[] not null default '{}',
  outdoor_seating boolean,
  sports_bar boolean,
  live_music boolean,
  cover_charge boolean,
  entry_policy text,
  entry_policy_confidence public.confidence not null default 'unconfirmed',
  hours_confidence public.confidence not null default 'unconfirmed',
  hours_note text,
  hours_unknown_days smallint[] not null default '{}',
  status public.establishment_status not null default 'active',
  verified_business boolean not null default false,
  verified_at timestamptz,
  logo_url text,
  last_verified_at date not null,
  featured boolean not null default false,
  moderation public.moderation_status not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (town_id, slug)
);
create index establishments_town_idx on public.establishments(town_id) where status <> 'closed';

create table public.establishment_photos (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  storage_path text not null,
  alt text not null,
  credit text not null,
  sort_order int not null default 0,
  moderation public.moderation_status not null default 'pending_review',
  created_at timestamptz not null default now()
);

create table public.establishment_sources (
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  source_id uuid not null references public.data_sources(id) on delete cascade,
  primary key (establishment_id, source_id)
);

-- Weekly operating hours. close <= open means the window runs past midnight.
create table public.operating_hours (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  kind text not null default 'venue' check (kind in ('venue', 'kitchen')),
  day_of_week smallint not null check (day_of_week between 0 and 6),
  opens time not null,
  closes time not null,
  label text,
  created_at timestamptz not null default now()
);
create index operating_hours_est_idx on public.operating_hours(establishment_id, day_of_week);

create table public.schedule_exceptions (
  id uuid primary key default gen_random_uuid(),
  external_key text unique,
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  days smallint[],
  type public.exception_type not null,
  windows jsonb, -- [{ "open": "16:00", "close": "20:00", "label": null }]
  label text not null,
  confidence public.confidence not null default 'confirmed',
  note text,
  source_ids uuid[] not null default '{}',
  verified_at date not null default current_date,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  check (start_date <= end_date),
  check (type = 'closed' or windows is not null)
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  external_key text unique,
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  title text not null check (char_length(title) <= 120),
  body text not null check (char_length(body) <= 1000),
  posted_at date not null default current_date,
  expires_at date,
  confidence public.confidence not null default 'confirmed',
  note text,
  source_ids uuid[] not null default '{}',
  moderation public.moderation_status not null default 'published',
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Happy hours, specials, events
-- ---------------------------------------------------------------------------
create table public.happy_hours (
  id uuid primary key default gen_random_uuid(),
  external_key text unique,
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  title text not null,
  days smallint[] not null check (cardinality(days) > 0 and days <@ array[0,1,2,3,4,5,6]::smallint[]),
  start_time time not null,
  end_time time, -- null = until close
  notes text,
  confidence public.confidence not null default 'confirmed',
  confidence_note text,
  source_ids uuid[] not null default '{}',
  verified_at date not null default current_date,
  valid_from date,
  valid_until date,
  moderation public.moderation_status not null default 'published',
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.specials (
  id uuid primary key default gen_random_uuid(),
  external_key text unique,
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  happy_hour_id uuid references public.happy_hours(id) on delete set null,
  title text not null check (char_length(title) between 1 and 140),
  description text check (char_length(description) <= 500),
  category public.special_category not null,
  deal_types public.deal_type[] not null default '{}',
  price numeric(8,2) check (price is null or price >= 0),
  price_text text check (char_length(price_text) <= 60),
  restrictions text check (char_length(restrictions) <= 300),
  schedule_kind public.schedule_kind not null,
  days smallint[],
  weeks_of_month smallint[],
  one_time_date date,
  start_time time,
  end_time time,
  all_day boolean not null default false,
  valid_from date,
  valid_until date,
  confidence public.confidence not null default 'confirmed',
  confidence_note text,
  source_ids uuid[] not null default '{}',
  verified_at date not null default current_date,
  moderation public.moderation_status not null default 'published',
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (schedule_kind <> 'recurring' or (days is not null and cardinality(days) > 0)),
  check (schedule_kind <> 'one_time' or one_time_date is not null),
  check (valid_from is null or valid_until is null or valid_from <= valid_until)
);
create index specials_est_idx on public.specials(establishment_id) where moderation = 'published';

create table public.events (
  id uuid primary key default gen_random_uuid(),
  external_key text unique,
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 140),
  kind public.event_kind not null,
  performer text,
  description text check (char_length(description) <= 1000),
  schedule_kind public.schedule_kind not null check (schedule_kind <> 'unscheduled'),
  days smallint[],
  weeks_of_month smallint[],
  one_time_date date,
  start_time time,
  end_time time,
  cover_charge numeric(8,2) check (cover_charge is null or cover_charge >= 0),
  cover_text text,
  age_restriction text,
  image_path text,
  confidence public.confidence not null default 'confirmed',
  confidence_note text,
  source_ids uuid[] not null default '{}',
  verified_at date not null default current_date,
  moderation public.moderation_status not null default 'published',
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index events_est_idx on public.events(establishment_id) where moderation = 'published';
create index events_date_idx on public.events(one_time_date) where schedule_kind = 'one_time';

-- ---------------------------------------------------------------------------
-- Favorites & saves
-- ---------------------------------------------------------------------------
create table public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, establishment_id)
);

create table public.saved_specials (
  user_id uuid not null references public.profiles(id) on delete cascade,
  special_id uuid not null references public.specials(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, special_id)
);

create table public.saved_events (
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, event_id)
);

-- ---------------------------------------------------------------------------
-- Business accounts & verification
-- ---------------------------------------------------------------------------
create table public.business_accounts (
  id uuid primary key default gen_random_uuid(),
  legal_name text not null check (char_length(legal_name) between 2 and 160),
  contact_name text not null,
  contact_email citext not null,
  contact_phone text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  subscription_tier_id uuid,
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default now()
);

create table public.establishment_members (
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  business_account_id uuid references public.business_accounts(id) on delete set null,
  role public.member_role not null default 'manager',
  granted_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  primary key (establishment_id, user_id)
);

create table public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  business_account_id uuid not null references public.business_accounts(id) on delete cascade,
  requested_by uuid not null references public.profiles(id) on delete cascade,
  claimant_role public.member_role not null,
  -- Evidence: liquor license number, business email on the venue's domain, utility bill, etc.
  liquor_license_number text,
  evidence_notes text check (char_length(evidence_notes) <= 2000),
  evidence_paths text[] not null default '{}',
  -- Out-of-band check: The Stool calls the venue's publicly listed phone number.
  callback_phone_checked boolean not null default false,
  status public.verification_status not null default 'submitted',
  reviewer_id uuid references public.profiles(id),
  reviewer_notes text,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index one_open_request_per_claimant
  on public.verification_requests(establishment_id, requested_by)
  where status in ('submitted', 'in_review');

-- ---------------------------------------------------------------------------
-- Monetization (built, off by default)
-- ---------------------------------------------------------------------------
create table public.subscription_tiers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  monthly_price_cents int not null check (monthly_price_cents >= 0),
  features jsonb not null default '[]',
  active boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.business_accounts
  add constraint business_accounts_tier_fk foreign key (subscription_tier_id) references public.subscription_tiers(id) on delete set null;

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  business_account_id uuid not null references public.business_accounts(id) on delete cascade,
  tier_id uuid not null references public.subscription_tiers(id),
  status text not null check (status in ('trialing', 'active', 'past_due', 'canceled')),
  external_customer_id text,
  external_subscription_id text,
  current_period_end timestamptz,
  created_at timestamptz not null default now()
);

-- Paid or editorial placements. Organic ranking never reads this table.
create table public.placements (
  id uuid primary key default gen_random_uuid(),
  town_id uuid not null references public.college_towns(id) on delete cascade,
  kind public.placement_kind not null,
  establishment_id uuid references public.establishments(id) on delete cascade,
  event_id uuid references public.events(id) on delete cascade,
  paid boolean not null,
  label text not null default 'Sponsored',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  check (starts_at < ends_at),
  check (not paid or label in ('Sponsored', 'Promoted', 'Partner'))
);

-- ---------------------------------------------------------------------------
-- Reports, analytics, audit
-- ---------------------------------------------------------------------------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid references public.establishments(id) on delete cascade,
  target_type text not null check (target_type in ('establishment', 'hours', 'happy_hour', 'special', 'event', 'other')),
  target_id text,
  reason text not null check (reason in ('wrong_price', 'wrong_time', 'no_longer_offered', 'closed', 'wrong_info', 'other')),
  details text check (char_length(details) <= 1000),
  reporter_id uuid references public.profiles(id) on delete set null,
  reporter_fingerprint text, -- hashed IP+UA for anonymous rate limiting
  status public.report_status not null default 'open',
  resolution_note text,
  resolved_by uuid references public.profiles(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index reports_open_idx on public.reports(status, created_at desc);

create table public.analytics_events (
  id bigint generated always as identity primary key,
  town_id uuid references public.college_towns(id) on delete cascade,
  establishment_id uuid references public.establishments(id) on delete cascade,
  name text not null check (name in ('profile_view', 'special_view', 'event_view', 'directions_click', 'website_click', 'favorite_add', 'share')),
  target_id text,
  session_hash text, -- anonymous, rotating daily
  occurred_at timestamptz not null default now()
);
create index analytics_est_time_idx on public.analytics_events(establishment_id, occurred_at desc);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role public.app_role,
  action text not null, -- insert / update / delete / approve / reject
  table_name text not null,
  record_id text not null,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_record_idx on public.audit_log(table_name, record_id, created_at desc);
