-- Leaderboard table for Quiz Web
create extension if not exists pgcrypto;

create table if not exists public.leaderboard (
  id uuid primary key default gen_random_uuid(),
  nickname text not null,
  score integer not null,
  correct_answers integer not null,
  total_questions integer not null,
  duration_sec integer not null,
  created_at timestamptz not null default now(),
  constraint leaderboard_nickname_len check (char_length(trim(nickname)) between 1 and 20),
  constraint leaderboard_score_non_negative check (score >= 0),
  constraint leaderboard_correct_answers_non_negative check (correct_answers >= 0),
  constraint leaderboard_total_questions_positive check (total_questions > 0),
  constraint leaderboard_correct_answers_lte_total check (correct_answers <= total_questions),
  constraint leaderboard_duration_non_negative check (duration_sec >= 0)
);

create index if not exists leaderboard_ranking_idx
  on public.leaderboard (score desc, duration_sec asc, created_at desc);

alter table public.leaderboard enable row level security;

drop policy if exists "public can read leaderboard" on public.leaderboard;
create policy "public can read leaderboard"
  on public.leaderboard
  for select
  to anon, authenticated
  using (true);

drop policy if exists "public can insert leaderboard" on public.leaderboard;
create policy "public can insert leaderboard"
  on public.leaderboard
  for insert
  to anon, authenticated
  with check (
    char_length(trim(nickname)) between 1 and 20
    and score >= 0
    and correct_answers >= 0
    and total_questions > 0
    and correct_answers <= total_questions
    and duration_sec >= 0
  );
