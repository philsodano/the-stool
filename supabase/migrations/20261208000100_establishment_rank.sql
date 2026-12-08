-- Editorial ranking: the default order bars are listed in (lower = higher). Set by admins only.
-- It is unpaid and editorial; paid placement never changes it (placements are separate and labeled).
alter table public.establishments add column rank int check (rank is null or rank > 0);
create index establishments_town_rank_idx on public.establishments (town_id, rank nulls last, name);

create or replace function public.guard_establishment_admin_fields() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if not public.is_privileged() then
    if new.verified_business is distinct from old.verified_business
       or new.featured is distinct from old.featured
       or new.rank is distinct from old.rank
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
