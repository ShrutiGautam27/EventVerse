-- EventVerse database schema for Supabase (PostgreSQL).
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- It is safe to run again: it drops and recreates only EventVerse's own objects.
--
-- Accounts live in Supabase Auth (auth.users). Supabase stores passwords as bcrypt
-- hashes on the server, so the app never stores or sees a password hash itself.
-- Every table uses Row Level Security (RLS): the database itself decides who may
-- read or change each row, so the public "anon" key in the browser is safe to share.

drop table if exists public.check_ins, public.booking_seats, public.wishlist, public.bookings, public.events cascade;
drop function if exists public.book_seats(text, text, int[], jsonb);
drop function if exists public.is_event_owner(text);

-- Events published by organizers. Everyone can see them; only the owner can change them.
create table public.events (
  id          text primary key check (id like 'my-%'),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data        jsonb not null,                    -- title, date, venue, price, category ...
  created_at  timestamptz not null default now()
);

-- One row per pass. event_id is not a foreign key because sample and Ticketmaster
-- events are not stored in this database; organizer events are (events.id).
create table public.bookings (
  id          text primary key check (id ~ '^EV-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]$'),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  event_id    text not null,
  seats       int[] not null check (cardinality(seats) between 1 and 10),
  data        jsonb not null,                    -- attendee, phone, total, event title ...
  created_at  timestamptz not null default now()
);
create index bookings_event_idx on public.bookings (event_id);
create index bookings_user_idx on public.bookings (user_id);

-- One row per sold seat. The primary key makes double booking impossible:
-- two people can never hold the same seat of the same event.
create table public.booking_seats (
  event_id    text not null,
  seat        int  not null check (seat between 1 and 500),
  booking_id  text not null references public.bookings (id) on delete cascade,
  primary key (event_id, seat)
);

-- A pass can be checked in once (primary key), only by the event's organizer.
create table public.check_ins (
  booking_id  text primary key references public.bookings (id) on delete cascade,
  checked_at  timestamptz not null default now(),
  checked_by  uuid not null default auth.uid() references auth.users (id)
);

create table public.wishlist (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  event_id    text not null,
  added_at    timestamptz not null default now(),
  primary key (user_id, event_id)
);

-- True when the signed-in user published this event.
create function public.is_event_owner(p_event_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.events where id = p_event_id and owner_id = auth.uid());
$$;

-- Books seats in one transaction: the pass and all its seats are saved together, or nothing is.
create function public.book_seats(p_id text, p_event_id text, p_seats int[], p_data jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  insert into public.bookings (id, user_id, event_id, seats, data)
    values (p_id, auth.uid(), p_event_id, p_seats, p_data);
  insert into public.booking_seats (event_id, seat, booking_id)
    select p_event_id, s, p_id from unnest(p_seats) as s;
exception
  when unique_violation then
    raise exception 'SEAT_TAKEN';
end;
$$;

alter table public.events        enable row level security;
alter table public.bookings      enable row level security;
alter table public.booking_seats enable row level security;
alter table public.check_ins     enable row level security;
alter table public.wishlist      enable row level security;

-- events
create policy "events are public"        on public.events for select using (true);
create policy "organizers add events"    on public.events for insert to authenticated with check (owner_id = auth.uid());
create policy "organizers edit events"   on public.events for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "organizers delete events" on public.events for delete to authenticated using (owner_id = auth.uid());

-- bookings: you see your own passes, and organizers see passes for their events.
-- New bookings go through book_seats(), so there is no insert policy.
create policy "see own or hosted passes" on public.bookings for select to authenticated
  using (user_id = auth.uid() or public.is_event_owner(event_id));
create policy "edit own passes"   on public.bookings for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "cancel own passes" on public.bookings for delete to authenticated using (user_id = auth.uid());

-- booking_seats: anyone can see which seats are taken (no personal details here).
create policy "taken seats are public" on public.booking_seats for select using (true);

-- check_ins
create policy "see check-ins of visible passes" on public.check_ins for select to authenticated
  using (exists (select 1 from public.bookings b where b.id = booking_id));
create policy "organizers check guests in" on public.check_ins for insert to authenticated
  with check (checked_by = auth.uid() and exists (
    select 1 from public.bookings b where b.id = booking_id and public.is_event_owner(b.event_id)));

-- wishlist
create policy "own wishlist" on public.wishlist for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant execute on function public.book_seats(text, text, int[], jsonb) to authenticated;
revoke execute on function public.book_seats(text, text, int[], jsonb) from anon, public;
