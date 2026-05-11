import {
  FunctionsFetchError,
  FunctionsHttpError,
  FunctionsRelayError,
} from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from './supabase'
import type { AnswerResult, GameMode } from './quiz'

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

export type SaveLeaderboardStatus =
  | 'saved-remote'
  | 'saved-local'
  | 'validation-error'
  | 'duplicate'
  | 'rate-limited'
  | 'failed'

export type SaveLeaderboardPayload = {
  nickname: string
  mode: GameMode
  answers: AnswerResult[]
  localEntry: LeaderboardEntry
}

export type SaveLeaderboardResult = {
  status: SaveLeaderboardStatus
  entry?: LeaderboardEntry
  message: string
}

type RemoteLeaderboardEntry = {
  nickname: string
  score: number
  correct_answers: number
  total_questions: number
  duration_sec: number
  created_at: string
}

type RemoteSaveResponse = {
  entry: RemoteLeaderboardEntry
}

const STORAGE_KEY = 'quiz_leaderboard'

const toLeaderboardEntry = (item: RemoteLeaderboardEntry): LeaderboardEntry => ({
  nickname: item.nickname,
  score: item.score,
  correctAnswers: item.correct_answers,
  totalQuestions: item.total_questions,
  durationSec: item.duration_sec,
  createdAt: item.created_at,
})

const readLocalLeaderboard = (): LeaderboardEntry[] => {
  let raw: string | null = null

  try {
    raw = localStorage.getItem(STORAGE_KEY)
  } catch {
    return []
  }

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
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
    return true
  } catch {
    return false
  }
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

const saveLocalLeaderboardEntry = (
  entry: LeaderboardEntry,
  message: string,
): SaveLeaderboardResult => {
  const local = readLocalLeaderboard()
  const next = sortLeaderboard([...local, entry]).slice(0, 50)

  if (!writeLocalLeaderboard(next)) {
    return {
      status: 'failed',
      message: 'Nao foi possivel salvar o ranking local neste navegador.',
    }
  }

  return {
    status: 'saved-local',
    entry,
    message,
  }
}

export const saveLeaderboardEntry = async (
  payload: SaveLeaderboardPayload,
): Promise<SaveLeaderboardResult> => {
  if (!isSupabaseConfigured || !supabase) {
    return saveLocalLeaderboardEntry(
      payload.localEntry,
      'Ranking online indisponivel. Resultado salvo localmente neste navegador.',
    )
  }

  try {
    const { data, error } = await supabase.functions.invoke<RemoteSaveResponse>(
      'submit-leaderboard',
      {
        body: {
          nickname: payload.nickname,
          mode: payload.mode,
          answers: payload.answers.map((item) => ({
            questionId: item.questionId,
            userAnswer: item.userAnswer,
            responseTimeMs: item.responseTimeMs,
          })),
        },
      },
    )

    if (!error && data?.entry) {
      return {
        status: 'saved-remote',
        entry: toLeaderboardEntry(data.entry),
        message: 'Nickname salvo no ranking global.',
      }
    }

    if (error instanceof FunctionsFetchError || error instanceof FunctionsRelayError) {
      return saveLocalLeaderboardEntry(
        payload.localEntry,
        'Ranking online indisponivel. Resultado salvo localmente neste navegador.',
      )
    }

    if (error instanceof FunctionsHttpError) {
      let remoteMessage = 'Nao foi possivel salvar no ranking.'

      try {
        const errorPayload = (await error.context.json()) as { error?: string }
        if (typeof errorPayload.error === 'string' && errorPayload.error.trim()) {
          remoteMessage = errorPayload.error
        }
      } catch {
        // Keep the default message if the function response cannot be parsed.
      }

      if (error.context.status === 400) {
        return {
          status: 'validation-error',
          message: remoteMessage,
        }
      }

      if (error.context.status === 409) {
        return {
          status: 'duplicate',
          message: remoteMessage,
        }
      }

      if (error.context.status === 429) {
        return {
          status: 'rate-limited',
          message: remoteMessage,
        }
      }

      if (error.context.status >= 500) {
        return saveLocalLeaderboardEntry(
          payload.localEntry,
          'Ranking online indisponivel. Resultado salvo localmente neste navegador.',
        )
      }

      return {
        status: 'failed',
        message: remoteMessage,
      }
    }

    return {
      status: 'failed',
      message: 'Nao foi possivel salvar no ranking.',
    }
  } catch {
    return saveLocalLeaderboardEntry(
      payload.localEntry,
      'Ranking online indisponivel. Resultado salvo localmente neste navegador.',
    )
  }
}

export const fetchLeaderboard = async (
  limit = 10,
  options?: { forceLocal?: boolean },
): Promise<LeaderboardEntry[]> => {
  if (!options?.forceLocal && isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('leaderboard')
      .select('nickname, score, correct_answers, total_questions, duration_sec, created_at')
      .order('score', { ascending: false })
      .order('duration_sec', { ascending: true })
      .limit(limit)

    if (!error && data) {
      return data.map(toLeaderboardEntry)
    }
  }

  return sortLeaderboard(readLocalLeaderboard()).slice(0, limit)
}
