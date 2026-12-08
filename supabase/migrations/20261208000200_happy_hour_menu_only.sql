-- A happy-hour menu whose discounts aren't stated is displayed as a menu and never counted as a deal.
alter table public.happy_hours add column menu_only boolean not null default false;
