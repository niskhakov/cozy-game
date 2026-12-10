-- Picnic Defenders — Supabase schema
-- Applied automatically by .github/workflows/supabase-migrations.yml on push to main.
--
-- Realtime (Broadcast + Presence on public channels) needs NO tables or config:
-- live game state never touches Postgres. Postgres only keeps finished runs.
--
-- Security model: the anon key is public (it ships in the static site).
-- RLS allows anyone to read and insert, nobody to update/delete.
-- CHECK constraints keep inserted values sane.

create table if not exists public.runs (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  room          text not null default 'main' check (char_length(room) between 1 and 32),
  wave_reached  int  not null check (wave_reached between 1 and 500),
  max_players   int  not null check (max_players between 1 and 200),
  treats_left   int  not null check (treats_left between 0 and 12),
  duration_s    int  not null default 0 check (duration_s between 0 and 86400)
);

create index if not exists runs_best_idx
  on public.runs (wave_reached desc, max_players desc, created_at desc);

create table if not exists public.defenders (
  id              bigint generated always as identity primary key,
  run_id          bigint not null references public.runs(id) on delete cascade,
  nickname        text not null check (char_length(nickname) between 1 and 16),
  animal          text not null check (animal in ('cat', 'dog', 'frog', 'bunny')),
  bops            int  not null default 0 check (bops between 0 and 100000),
  treats_returned int  not null default 0 check (treats_returned between 0 and 10000)
);

create index if not exists defenders_run_idx on public.defenders (run_id);

alter table public.runs      enable row level security;
alter table public.defenders enable row level security;

drop policy if exists "runs readable"      on public.runs;
drop policy if exists "runs insertable"    on public.runs;
drop policy if exists "defenders readable" on public.defenders;
drop policy if exists "defenders insertable" on public.defenders;

create policy "runs readable"   on public.runs for select to anon, authenticated using (true);
create policy "runs insertable" on public.runs for insert to anon, authenticated with check (true);
create policy "defenders readable"   on public.defenders for select to anon, authenticated using (true);
-- only attach defenders to a run created in the last 10 minutes
create policy "defenders insertable" on public.defenders for insert to anon, authenticated
  with check (exists (
    select 1 from public.runs r
    where r.id = run_id and r.created_at > now() - interval '10 minutes'
  ));

grant select, insert on public.runs, public.defenders to anon, authenticated;
revoke update, delete on public.runs, public.defenders from anon, authenticated;

-- All-time best defenders (by raccoons bopped), respects RLS of the caller.
create or replace view public.top_defenders
with (security_invoker = true) as
select nickname,
       sum(bops)::int            as bops,
       sum(treats_returned)::int as treats_returned,
       count(*)::int             as runs
from public.defenders
group by nickname
order by sum(bops) desc;

grant select on public.top_defenders to anon, authenticated;
