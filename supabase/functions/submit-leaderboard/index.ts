import { createClient } from 'npm:@supabase/supabase-js@2'

type Level = 'beginner' | 'intermediate' | 'advanced'
type GameMode = Level | 'all'
type UserAnswer = boolean | null

type SubmissionAnswer = {
  questionId: string
  userAnswer: UserAnswer
  responseTimeMs: number
}

type SubmissionPayload = {
  nickname?: unknown
  mode?: unknown
  answers?: unknown
}

type QuestionRow = {
  id: string
  position: number
  level: Level
  answer: boolean
}

const QUESTION_TIME_LIMIT = 15
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000
const RATE_LIMIT_MAX_ATTEMPTS = 5

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  })

const getClientIp = (request: Request) => {
  const forwardedFor = request.headers.get('x-forwarded-for')
  if (forwardedFor) {
    const [ip] = forwardedFor.split(',')
    if (ip) {
      return ip.trim()
    }
  }

  const realIp = request.headers.get('x-real-ip')
  if (realIp) {
    return realIp.trim()
  }

  return 'unknown'
}

const hashIp = async (value: string) => {
  const bytes = new TextEncoder().encode(value)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
}

const buildError = (message: string, status: number) =>
  new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  })

const normalizeNickname = (nickname: unknown) =>
  typeof nickname === 'string' ? nickname.trim() : ''

const isGameMode = (value: unknown): value is GameMode =>
  value === 'all' ||
  value === 'beginner' ||
  value === 'intermediate' ||
  value === 'advanced'

const isSubmissionAnswer = (value: unknown): value is SubmissionAnswer => {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as Record<string, unknown>
  const isValidUserAnswer =
    candidate.userAnswer === null || typeof candidate.userAnswer === 'boolean'

  return (
    typeof candidate.questionId === 'string' &&
    Number.isInteger(candidate.responseTimeMs) &&
    isValidUserAnswer
  )
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (request.method !== 'POST') {
    return buildError('Metodo nao permitido.', 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

  if (!supabaseUrl || !supabaseServiceRoleKey) {
    return buildError('Servico de ranking nao configurado.', 500)
  }

  const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: { persistSession: false },
  })

  const nicknameIpHash = await hashIp(getClientIp(request))
  const now = Date.now()
  const windowStart = new Date(now - RATE_LIMIT_WINDOW_MS).toISOString()

  const recordAttempt = async (nickname: string, status: string) => {
    await supabase.from('leaderboard_submission_log').insert({
      ip_hash: nicknameIpHash,
      nickname,
      status,
    })
  }

  const rejectWithLog = async (nickname: string, status: string, message: string, code: number) => {
    await recordAttempt(nickname, status)
    return buildError(message, code)
  }

  const { count: recentAttempts, error: attemptsError } = await supabase
    .from('leaderboard_submission_log')
    .select('id', { head: true, count: 'exact' })
    .eq('ip_hash', nicknameIpHash)
    .gte('created_at', windowStart)

  if (attemptsError) {
    return buildError('Nao foi possivel validar a submissao.', 500)
  }

  if ((recentAttempts ?? 0) >= RATE_LIMIT_MAX_ATTEMPTS) {
    return rejectWithLog(
      'anonymous',
      'rate_limited',
      'Muitas tentativas recentes. Aguarde alguns minutos antes de tentar novamente.',
      429,
    )
  }

  let payload: SubmissionPayload

  try {
    payload = (await request.json()) as SubmissionPayload
  } catch {
    return rejectWithLog('anonymous', 'invalid', 'Corpo da requisicao invalido.', 400)
  }

  const nickname = normalizeNickname(payload.nickname)

  if (!nickname || nickname.length > 20) {
    return rejectWithLog(
      nickname || 'anonymous',
      'invalid',
      'O nickname deve ter entre 1 e 20 caracteres.',
      400,
    )
  }

  if (!isGameMode(payload.mode)) {
    return rejectWithLog(nickname, 'invalid', 'Modo de jogo invalido.', 400)
  }

  if (!Array.isArray(payload.answers) || payload.answers.length === 0) {
    return rejectWithLog(nickname, 'invalid', 'Envie as respostas da partida para salvar o ranking.', 400)
  }

  const answers = payload.answers
  const answersByQuestionId = new Map<string, SubmissionAnswer>()

  for (const answer of answers) {
    if (!isSubmissionAnswer(answer)) {
      return rejectWithLog(nickname, 'invalid', 'Formato de resposta invalido.', 400)
    }

    if (answer.responseTimeMs < 0 || answer.responseTimeMs > QUESTION_TIME_LIMIT * 1000) {
      return rejectWithLog(nickname, 'invalid', 'Tempo de resposta invalido.', 400)
    }

    if (answer.responseTimeMs % 1000 !== 0) {
      return rejectWithLog(nickname, 'invalid', 'Os tempos de resposta devem ser enviados em segundos inteiros.', 400)
    }

    if (answersByQuestionId.has(answer.questionId)) {
      return rejectWithLog(nickname, 'invalid', 'Cada pergunta deve aparecer apenas uma vez na submissao.', 400)
    }

    answersByQuestionId.set(answer.questionId, answer)
  }

  const { data: questions, error: questionsError } = await supabase
    .from('quiz_questions')
    .select('id, position, level, answer')
    .order('position', { ascending: true })

  if (questionsError || !questions) {
    return buildError('Nao foi possivel carregar as perguntas oficiais.', 500)
  }

  const typedQuestions = questions as QuestionRow[]
  const expectedQuestions =
    payload.mode === 'all'
      ? typedQuestions
      : typedQuestions.filter((question) => question.level === payload.mode)

  if (expectedQuestions.length === 0) {
    return rejectWithLog(nickname, 'invalid', 'Modo sem perguntas configuradas.', 400)
  }

  if (answersByQuestionId.size !== expectedQuestions.length) {
    return rejectWithLog(
      nickname,
      'invalid',
      'A submissao precisa conter exatamente uma resposta para cada pergunta do modo selecionado.',
      400,
    )
  }

  let score = 0
  let streak = 0
  let correctAnswers = 0
  let totalDurationMs = 0

  for (const question of expectedQuestions) {
    const answer = answersByQuestionId.get(question.id)

    if (!answer) {
      return rejectWithLog(
        nickname,
        'invalid',
        'Faltam respostas para algumas perguntas da partida.',
        400,
      )
    }

    totalDurationMs += answer.responseTimeMs

    const isCorrect = answer.userAnswer === question.answer
    if (!isCorrect) {
      streak = 0
      continue
    }

    correctAnswers += 1
    streak += 1

    const timeLeft = QUESTION_TIME_LIMIT - answer.responseTimeMs / 1000
    const tempoBonus = timeLeft * 2
    const streakBonus = Math.max(streak - 1, 0) * 10

    score += 100 + tempoBonus + streakBonus
  }

  const totalQuestions = expectedQuestions.length
  const durationSec = Math.round(totalDurationMs / 1000)
  const duplicateWindowStart = new Date(now - RATE_LIMIT_WINDOW_MS).toISOString()

  const { data: duplicateRows, error: duplicateError } = await supabase
    .from('leaderboard')
    .select('id')
    .eq('nickname', nickname)
    .eq('score', score)
    .eq('correct_answers', correctAnswers)
    .eq('total_questions', totalQuestions)
    .eq('duration_sec', durationSec)
    .gte('created_at', duplicateWindowStart)
    .limit(1)

  if (duplicateError) {
    return buildError('Nao foi possivel verificar duplicidade da submissao.', 500)
  }

  if (duplicateRows && duplicateRows.length > 0) {
    return rejectWithLog(
      nickname,
      'duplicate',
      'Ja existe uma submissao recente com o mesmo nickname e resultado.',
      409,
    )
  }

  const { data: insertedEntry, error: insertError } = await supabase
    .from('leaderboard')
    .insert({
      nickname,
      score,
      correct_answers: correctAnswers,
      total_questions: totalQuestions,
      duration_sec: durationSec,
    })
    .select('nickname, score, correct_answers, total_questions, duration_sec, created_at')
    .single()

  if (insertError || !insertedEntry) {
    return buildError('Nao foi possivel salvar o resultado no ranking.', 500)
  }

  await recordAttempt(nickname, 'accepted')

  return jsonResponse({
    entry: {
      nickname: insertedEntry.nickname,
      score: insertedEntry.score,
      correct_answers: insertedEntry.correct_answers,
      total_questions: insertedEntry.total_questions,
      duration_sec: insertedEntry.duration_sec,
      created_at: insertedEntry.created_at,
    },
  })
})
