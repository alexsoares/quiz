import { isSupabaseConfigured, supabase } from './supabase'

export type LeaderboardEntry = {
  nickname: string
  score: number
  correctAnswers: number
  totalQuestions: number
  durationSec: number
  createdAt: string
}

export type SupabaseConnectionStatus =
  | 'connected'
  | 'not-configured'
  | 'unreachable'

const STORAGE_KEY = 'quiz_leaderboard'

const readLocalLeaderboard = (): LeaderboardEntry[] => {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    return []
  }

  try {
    const parsed = JSON.parse(raw) as LeaderboardEntry[]
    if (!Array.isArray(parsed)) {
      return []
    }

    return parsed
  } catch {
    return []
  }
}

const writeLocalLeaderboard = (entries: LeaderboardEntry[]) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
}

const sortLeaderboard = (entries: LeaderboardEntry[]) =>
  entries.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score
    }

    return a.durationSec - b.durationSec
  })

export const getSupabaseConnectionStatus = async (): Promise<SupabaseConnectionStatus> => {
  if (!isSupabaseConfigured || !supabase) {
    return 'not-configured'
  }

  const { error } = await supabase
    .from('leaderboard')
    .select('id', { head: true, count: 'exact' })
    .limit(1)

  return error ? 'unreachable' : 'connected'
}

export const saveLeaderboardEntry = async (
  entry: LeaderboardEntry,
): Promise<boolean> => {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('leaderboard').insert({
      nickname: entry.nickname,
      score: entry.score,
      correct_answers: entry.correctAnswers,
      total_questions: entry.totalQuestions,
      duration_sec: entry.durationSec,
      created_at: entry.createdAt,
    })

    if (!error) {
      return true
    }
  }

  const local = readLocalLeaderboard()
  const next = sortLeaderboard([...local, entry]).slice(0, 50)
  writeLocalLeaderboard(next)
  return true
}

export const fetchLeaderboard = async (limit = 10): Promise<LeaderboardEntry[]> => {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('leaderboard')
      .select('nickname, score, correct_answers, total_questions, duration_sec, created_at')
      .order('score', { ascending: false })
      .order('duration_sec', { ascending: true })
      .limit(limit)

    if (!error && data) {
      return data.map((item) => ({
        nickname: item.nickname,
        score: item.score,
        correctAnswers: item.correct_answers,
        totalQuestions: item.total_questions,
        durationSec: item.duration_sec,
        createdAt: item.created_at,
      }))
    }
  }

  return sortLeaderboard(readLocalLeaderboard()).slice(0, limit)
}
