-- Seed inicial do leaderboard (idempotente por combinação nickname+score+created_at)
insert into public.leaderboard (
  nickname,
  score,
  correct_answers,
  total_questions,
  duration_sec,
  created_at
)
select
  seed.nickname,
  seed.score,
  seed.correct_answers,
  seed.total_questions,
  seed.duration_sec,
  seed.created_at
from (
  values
    ('CopilotMaster', 1670, 14, 15, 98, '2026-05-11T10:00:00Z'::timestamptz),
    ('DevNinja', 1540, 13, 15, 110, '2026-05-11T10:10:00Z'::timestamptz),
    ('PromptPro', 1480, 12, 15, 105, '2026-05-11T10:20:00Z'::timestamptz),
    ('CodeRacer', 1390, 12, 15, 121, '2026-05-11T10:30:00Z'::timestamptz),
    ('BugHunter', 1320, 11, 15, 126, '2026-05-11T10:40:00Z'::timestamptz)
) as seed(nickname, score, correct_answers, total_questions, duration_sec, created_at)
where not exists (
  select 1
  from public.leaderboard existing
  where existing.nickname = seed.nickname
    and existing.score = seed.score
    and existing.created_at = seed.created_at
);
