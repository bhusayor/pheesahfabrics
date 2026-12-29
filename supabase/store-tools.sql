-- Run once in the Supabase SQL Editor after schema.sql. Safe to rerun.
begin;

create table if not exists public.fabric_categories (
  name text primary key check (length(name) between 1 and 50 and name = btrim(name))
);
create unique index if not exists category_name_lower on public.fabric_categories(lower(name));
alter table public.fabric_categories enable row level security;
revoke all on public.fabric_categories from anon, authenticated;
grant select, insert on public.fabric_categories to authenticated;
drop policy if exists "admin categories" on public.fabric_categories;
create policy "admin categories" on public.fabric_categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Existing labels remain on their products. Register names added in the editor too.
insert into public.fabric_categories(name)
select distinct btrim(category) from public.products where length(btrim(category)) between 1 and 50
on conflict do nothing;
create or replace function public.remember_category()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if length(btrim(new.category)) between 1 and 50 then
    insert into public.fabric_categories(name) values (btrim(new.category)) on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.remember_category() from public, anon, authenticated;
drop trigger if exists remember_category on public.products;
create trigger remember_category after insert or update of category on public.products
  for each row execute function public.remember_category();

-- Only store counters and a random daily browser identifier. No access to raw rows from the app.
create table if not exists public.store_visits (
  day date not null,
  visitor uuid not null,
  last_seen timestamptz not null,
  fabric_views bigint not null default 0,
  whatsapp_clicks bigint not null default 0,
  primary key (day, visitor)
);
alter table public.store_visits enable row level security;
revoke all on public.store_visits from public, anon, authenticated;

create or replace function public.record_store_event(browser_id uuid, activity text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Africa/Lagos')::date;
begin
  if browser_id is null or activity is null or activity not in ('visit','fabric','whatsapp') then
    raise exception 'Invalid store activity';
  end if;
  insert into public.store_visits as v(day, visitor, last_seen, fabric_views, whatsapp_clicks)
  values (today, browser_id, now(), (activity = 'fabric')::int, (activity = 'whatsapp')::int)
  on conflict (day, visitor) do update set
    last_seen = excluded.last_seen,
    fabric_views = v.fabric_views + excluded.fabric_views,
    whatsapp_clicks = v.whatsapp_clicks + excluded.whatsapp_clicks
  where activity <> 'visit' or v.last_seen < now() - interval '45 seconds';
  if activity = 'visit' then
    delete from public.store_visits where day < today;
  end if;
end;
$$;
revoke all on function public.record_store_event(uuid, text) from public;
grant execute on function public.record_store_event(uuid, text) to anon, authenticated;

create or replace function public.store_activity()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  return (
    select jsonb_build_object(
      'visitors', count(*),
      'active', count(*) filter (where last_seen >= now() - interval '5 minutes'),
      'views', coalesce(sum(fabric_views), 0),
      'clicks', coalesce(sum(whatsapp_clicks), 0)
    ) from public.store_visits where day = (now() at time zone 'Africa/Lagos')::date
  );
end;
$$;
revoke all on function public.store_activity() from public, anon;
grant execute on function public.store_activity() to authenticated;
commit;
