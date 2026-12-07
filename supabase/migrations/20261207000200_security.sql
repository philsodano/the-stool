-- The Stool: roles, row-level security, triggers, audit, realtime.
--
-- Permission model
--   anon / user     read published consumer data; manage own favorites, saves, prefs; file reports.
--   business member edit their own establishment's hours, specials, events, announcements, photos.
--                   Cannot set verified_business, featured, or placements.
--   admin           everything, plus verification decisions, placements, towns, tiers.

-- ---------------------------------------------------------------------------
-- Helper functions (SECURITY DEFINER, fixed search_path)
-- ---------------------------------------------------------------------------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_member(est uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.establishment_members m
    join public.establishments e on e.id = m.establishment_id
    where m.establishment_id = est and m.user_id = auth.uid() and e.verified_business
  );
$$;

-- Admin JWT users, plus trusted server contexts (service role, SQL editor, migrations).
-- SECURITY INVOKER on purpose: current_user must be the caller's role.
create or replace function public.is_privileged() returns boolean
language sql stable security invoker set search_path = public as $$
  select public.is_admin() or current_user not in ('anon', 'authenticated');
$$;

revoke all on function public.is_admin() from public;
revoke all on function public.is_member(uuid) from public;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_member(uuid) to anon, authenticated;
grant execute on function public.is_privileged() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Profile bootstrap
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name) values (new.id, split_part(new.email, '@', 1));
  insert into public.notification_preferences (user_id) values (new.id);
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Users cannot promote themselves.
create or replace function public.guard_profile_role() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if new.role is distinct from old.role and not public.is_privileged() then
    raise exception 'Only admins can change roles';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger profiles_guard_role before update on public.profiles
  for each row execute function public.guard_profile_role();

-- Business members cannot flip admin-only establishment columns.
create or replace function public.guard_establishment_admin_fields() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if not public.is_privileged() then
    if new.verified_business is distinct from old.verified_business
       or new.featured is distinct from old.featured
       or new.town_id is distinct from old.town_id
       or new.slug is distinct from old.slug
       or new.moderation is distinct from old.moderation then
      raise exception 'Field is admin-only';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger establishments_guard before update on public.establishments
  for each row execute function public.guard_establishment_admin_fields();

-- Content posted by a business member is stamped with who posted it and when it was verified.
create or replace function public.stamp_business_content() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(new.created_by, auth.uid());
  end if;
  if not public.is_privileged() and auth.uid() is not null then
    -- A verified owner's own post is a primary source: confirmed as of today.
    new.verified_at := current_date;
    new.confidence := 'confirmed';
  end if;
  if tg_op = 'UPDATE' then new.updated_at := now(); end if;
  return new;
end;
$$;
create trigger happy_hours_stamp before insert or update on public.happy_hours for each row execute function public.stamp_business_content();
create trigger specials_stamp before insert or update on public.specials for each row execute function public.stamp_business_content();
create trigger events_stamp before insert or update on public.events for each row execute function public.stamp_business_content();

-- ---------------------------------------------------------------------------
-- Audit trail
-- ---------------------------------------------------------------------------
create or replace function public.write_audit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  rid text;
begin
  rid := coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'id', '?');
  insert into public.audit_log (actor_id, actor_role, action, table_name, record_id, before, after)
  values (
    auth.uid(),
    (select role from public.profiles where id = auth.uid()),
    lower(tg_op),
    tg_table_name,
    rid,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'college_towns', 'establishments', 'operating_hours', 'schedule_exceptions', 'announcements',
    'happy_hours', 'specials', 'events', 'establishment_members', 'verification_requests',
    'placements', 'subscription_tiers', 'reports', 'business_accounts'
  ] loop
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function public.write_audit()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Verification decision (admin only, atomic)
-- ---------------------------------------------------------------------------
create or replace function public.decide_verification(request_id uuid, approve boolean, notes text default null)
returns void language plpgsql security definer set search_path = public as $$
declare r public.verification_requests;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  select * into r from public.verification_requests where id = request_id for update;
  if not found then raise exception 'Request not found'; end if;
  if r.status not in ('submitted', 'in_review') then raise exception 'Request already decided'; end if;

  update public.verification_requests
     set status = case when approve then 'approved' else 'rejected' end::public.verification_status,
         reviewer_id = auth.uid(), reviewer_notes = notes, decided_at = now()
   where id = request_id;

  if approve then
    insert into public.establishment_members (establishment_id, user_id, business_account_id, role, granted_by)
    values (r.establishment_id, r.requested_by, r.business_account_id, r.claimant_role, auth.uid())
    on conflict (establishment_id, user_id) do update set role = excluded.role, granted_by = excluded.granted_by;
    update public.establishments set verified_business = true, verified_at = now() where id = r.establishment_id;
    update public.profiles set role = 'business' where id = r.requested_by and role = 'user';
  end if;
end;
$$;
revoke all on function public.decide_verification(uuid, boolean, text) from public;
grant execute on function public.decide_verification(uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
alter table public.universities enable row level security;
alter table public.college_towns enable row level security;
alter table public.profiles enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.data_sources enable row level security;
alter table public.establishments enable row level security;
alter table public.establishment_photos enable row level security;
alter table public.establishment_sources enable row level security;
alter table public.operating_hours enable row level security;
alter table public.schedule_exceptions enable row level security;
alter table public.announcements enable row level security;
alter table public.happy_hours enable row level security;
alter table public.specials enable row level security;
alter table public.events enable row level security;
alter table public.favorites enable row level security;
alter table public.saved_specials enable row level security;
alter table public.saved_events enable row level security;
alter table public.business_accounts enable row level security;
alter table public.establishment_members enable row level security;
alter table public.verification_requests enable row level security;
alter table public.subscription_tiers enable row level security;
alter table public.subscriptions enable row level security;
alter table public.placements enable row level security;
alter table public.reports enable row level security;
alter table public.analytics_events enable row level security;
alter table public.audit_log enable row level security;

-- Public reference data
create policy "public read universities" on public.universities for select using (true);
create policy "admin write universities" on public.universities for all using (public.is_admin()) with check (public.is_admin());

create policy "public read live towns" on public.college_towns for select using (status <> 'draft' or public.is_admin());
create policy "admin write towns" on public.college_towns for all using (public.is_admin()) with check (public.is_admin());

create policy "public read sources" on public.data_sources for select using (true);
create policy "admin write sources" on public.data_sources for all using (public.is_admin()) with check (public.is_admin());

-- Establishments
create policy "public read published establishments" on public.establishments
  for select using (moderation = 'published' or public.is_member(id) or public.is_admin());
create policy "members update own establishment" on public.establishments
  for update using (public.is_member(id)) with check (public.is_member(id));
create policy "admin all establishments" on public.establishments
  for all using (public.is_admin()) with check (public.is_admin());

create policy "public read establishment sources" on public.establishment_sources for select using (true);
create policy "admin write establishment sources" on public.establishment_sources for all using (public.is_admin()) with check (public.is_admin());

-- Child content: same pattern for every table owned by an establishment.
do $$
declare t text;
begin
  foreach t in array array['operating_hours', 'schedule_exceptions'] loop
    execute format('create policy "public read %1$s" on public.%1$I for select using (true)', t);
    execute format('create policy "members write %1$s" on public.%1$I for all using (public.is_member(establishment_id)) with check (public.is_member(establishment_id))', t);
    execute format('create policy "admin write %1$s" on public.%1$I for all using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
  foreach t in array array['announcements', 'happy_hours', 'specials', 'events', 'establishment_photos'] loop
    execute format('create policy "public read published %1$s" on public.%1$I for select using (moderation = ''published'' or public.is_member(establishment_id) or public.is_admin())', t);
    execute format('create policy "members write %1$s" on public.%1$I for all using (public.is_member(establishment_id)) with check (public.is_member(establishment_id) and moderation in (''draft'', ''published'', ''archived''))', t);
    execute format('create policy "admin write %1$s" on public.%1$I for all using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- Users: own rows only
create policy "own profile read" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "own profile update" on public.profiles for update using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

create policy "own prefs" on public.notification_preferences for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own push subs" on public.push_subscriptions for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own favorites" on public.favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own saved specials" on public.saved_specials for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own saved events" on public.saved_events for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Business accounts and verification
create policy "creator reads business account" on public.business_accounts
  for select using (created_by = auth.uid() or public.is_admin()
    or exists (select 1 from public.establishment_members m where m.business_account_id = id and m.user_id = auth.uid()));
create policy "user creates business account" on public.business_accounts
  for insert with check (created_by = auth.uid() and subscription_tier_id is null and status = 'active');
create policy "creator updates contact info" on public.business_accounts
  for update using (created_by = auth.uid()) with check (created_by = auth.uid());
create policy "admin all business accounts" on public.business_accounts for all using (public.is_admin()) with check (public.is_admin());

create policy "members read membership" on public.establishment_members
  for select using (user_id = auth.uid() or public.is_member(establishment_id) or public.is_admin());
create policy "admin manage membership" on public.establishment_members for all using (public.is_admin()) with check (public.is_admin());

create policy "claimant reads own requests" on public.verification_requests
  for select using (requested_by = auth.uid() or public.is_admin());
create policy "claimant submits request" on public.verification_requests
  for insert with check (requested_by = auth.uid() and status = 'submitted' and reviewer_id is null and decided_at is null
    and exists (select 1 from public.business_accounts b where b.id = business_account_id and b.created_by = auth.uid()));
create policy "admin manage requests" on public.verification_requests for all using (public.is_admin()) with check (public.is_admin());

-- Monetization: admin only (tiers readable for pricing page)
create policy "public read active tiers" on public.subscription_tiers for select using (active or public.is_admin());
create policy "admin write tiers" on public.subscription_tiers for all using (public.is_admin()) with check (public.is_admin());
create policy "account reads own subscriptions" on public.subscriptions
  for select using (public.is_admin() or exists (select 1 from public.business_accounts b where b.id = business_account_id and b.created_by = auth.uid()));
create policy "admin write subscriptions" on public.subscriptions for all using (public.is_admin()) with check (public.is_admin());
create policy "public read active placements" on public.placements for select using (now() between starts_at and ends_at or public.is_admin());
create policy "admin write placements" on public.placements for all using (public.is_admin()) with check (public.is_admin());

-- Reports: anyone may file; only admins (and the venue's members, read-only) see them.
create policy "anyone files a report" on public.reports
  for insert with check (status = 'open' and resolved_by is null and (reporter_id is null or reporter_id = auth.uid()));
create policy "admins and members read reports" on public.reports
  for select using (public.is_admin() or (establishment_id is not null and public.is_member(establishment_id)) or reporter_id = auth.uid());
create policy "admin resolves reports" on public.reports for update using (public.is_admin()) with check (public.is_admin());

-- Analytics: write-only for the public, readable by the venue's members and admins.
create policy "anyone logs analytics" on public.analytics_events for insert with check (true);
create policy "members read own analytics" on public.analytics_events
  for select using (public.is_admin() or (establishment_id is not null and public.is_member(establishment_id)));

-- Audit: admin read only; rows are written by the trigger function.
create policy "admin reads audit" on public.audit_log for select using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Realtime: consumer screens subscribe to these for instant updates.
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.specials, public.happy_hours, public.events, public.establishments, public.schedule_exceptions, public.announcements;

-- ---------------------------------------------------------------------------
-- Staleness view for the admin "outdated information" queue.
-- ---------------------------------------------------------------------------
create or replace view public.stale_records with (security_invoker = true) as
  select 'establishment' as record_type, e.id::text as record_id, e.name as title, e.id as establishment_id, e.last_verified_at as verified_at
    from public.establishments e where e.status <> 'closed'
  union all
  select 'special', s.id::text, s.title, s.establishment_id, s.verified_at from public.specials s where s.moderation = 'published'
  union all
  select 'happy_hour', h.id::text, h.title, h.establishment_id, h.verified_at from public.happy_hours h where h.moderation = 'published'
  union all
  select 'event', v.id::text, v.title, v.establishment_id, v.verified_at from public.events v where v.moderation = 'published';
