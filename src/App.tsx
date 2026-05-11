import { useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'
import {
  fetchLeaderboard,
  getSupabaseConnectionStatus,
  saveLeaderboardEntry,
  type LeaderboardEntry,
  type SupabaseConnectionStatus,
} from './lib/leaderboard'
import {
  QUESTION_TIME_LIMIT,
  answerLabel,
  levelLabel,
  type AnswerResult,
  type GameMode,
  type Level,
  type Question,
  type QuestionsFile,
  type UserAnswer,
} from './lib/quiz'

function App() {
  const [allQuestions, setAllQuestions] = useState<Question[]>([])
  const [mode, setMode] = useState<GameMode>('all')
  const [gameStarted, setGameStarted] = useState(false)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [timeLeft, setTimeLeft] = useState(QUESTION_TIME_LIMIT)
  const [answers, setAnswers] = useState<AnswerResult[]>([])
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [currentFeedback, setCurrentFeedback] = useState<AnswerResult | null>(
    null,
  )
  const [nickname, setNickname] = useState('')
  const [saveStatus, setSaveStatus] = useState<string>('')
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [connectionStatus, setConnectionStatus] =
    useState<SupabaseConnectionStatus>('not-configured')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    const loadData = async () => {
      try {
        const response = await fetch('/questions.pt-BR.json')
        if (!response.ok) {
          throw new Error('Falha ao carregar arquivo de perguntas.')
        }

        const payload = (await response.json()) as QuestionsFile
        setAllQuestions(payload.questions)
        const supabaseStatus = await getSupabaseConnectionStatus()
        setConnectionStatus(supabaseStatus)
        const top = await fetchLeaderboard(10)
        setLeaderboard(top)
      } catch {
        setError('Não foi possível carregar os dados iniciais.')
      } finally {
        setLoading(false)
      }
    }

    void loadData()
  }, [])

  const selectedQuestions = useMemo(() => {
    if (mode === 'all') {
      return allQuestions
    }

    return allQuestions.filter((question) => question.level === mode)
  }, [allQuestions, mode])

  const currentQuestion = selectedQuestions[currentIndex]
  const isFinished = gameStarted && currentIndex >= selectedQuestions.length

  const totalCorrect = answers.filter((item) => item.isCorrect).length
  const scorePercent = selectedQuestions.length
    ? Math.round((totalCorrect / selectedQuestions.length) * 100)
    : 0
  const totalDurationSec = Math.round(
    answers.reduce((sum, item) => sum + item.responseTimeMs, 0) / 1000,
  )

  const startGame = () => {
    setGameStarted(true)
    setCurrentIndex(0)
    setTimeLeft(QUESTION_TIME_LIMIT)
    setAnswers([])
    setScore(0)
    setStreak(0)
    setCurrentFeedback(null)
    setNickname('')
    setSaveStatus('')
  }

  const nextQuestion = () => {
    setCurrentFeedback(null)
    setTimeLeft(QUESTION_TIME_LIMIT)
    setCurrentIndex((prev) => prev + 1)
  }

  const handleAnswer = useCallback(
    (userAnswer: UserAnswer) => {
      if (!currentQuestion || currentFeedback) {
        return
      }

      const isCorrect = userAnswer === currentQuestion.answer
      const responseTimeMs = (QUESTION_TIME_LIMIT - timeLeft) * 1000
      const nextStreak = isCorrect ? streak + 1 : 0

      const bonusTempo = isCorrect ? timeLeft * 2 : 0
      const bonusStreak = isCorrect ? Math.max(nextStreak - 1, 0) * 10 : 0
      const questionScore = isCorrect ? 100 + bonusTempo + bonusStreak : 0

      const result: AnswerResult = {
        questionId: currentQuestion.id,
        userAnswer,
        isCorrect,
        responseTimeMs,
      }

      setAnswers((prev) => [...prev, result])
      setStreak(nextStreak)
      setScore((prev) => prev + questionScore)
      setCurrentFeedback(result)
    },
    [currentFeedback, currentQuestion, streak, timeLeft],
  )

  useEffect(() => {
    if (!gameStarted || currentFeedback || isFinished) {
      return
    }

    if (timeLeft <= 0) {
      handleAnswer(null)
      return
    }

    const timerId = window.setTimeout(() => {
      setTimeLeft((prev) => prev - 1)
    }, 1000)

    return () => window.clearTimeout(timerId)
  }, [gameStarted, timeLeft, currentFeedback, isFinished, handleAnswer])

  const saveNickname = async () => {
    const normalizedNickname = nickname.trim()

    if (!normalizedNickname) {
      setSaveStatus('Digite um nickname para salvar no ranking.')
      return
    }

    if (normalizedNickname.length > 20) {
      setSaveStatus('O nickname deve ter no maximo 20 caracteres.')
      return
    }

    setIsSaving(true)

    const entry: LeaderboardEntry = {
      nickname: normalizedNickname,
      score,
      correctAnswers: totalCorrect,
      totalQuestions: selectedQuestions.length,
      durationSec: totalDurationSec,
      createdAt: new Date().toISOString(),
    }

    try {
      const result = await saveLeaderboardEntry({
        nickname: normalizedNickname,
        mode,
        answers,
        localEntry: entry,
      })

      if (result.status === 'saved-remote') {
        const top = await fetchLeaderboard(10)
        setLeaderboard(top)
      } else if (result.status === 'saved-local') {
        const top = await fetchLeaderboard(10, { forceLocal: true })
        setLeaderboard(top)
      }

      setSaveStatus(result.message)
    } finally {
      setIsSaving(false)
    }
  }

  if (loading) {
    return <main className="app">Carregando quiz...</main>
  }

  if (error) {
    return <main className="app">{error}</main>
  }

  const connectionLabel: Record<SupabaseConnectionStatus, string> = {
    connected: 'Supabase conectado',
    'not-configured': 'Supabase não configurado (fallback local)',
    unreachable: 'Supabase indisponível (fallback local)',
  }

  return (
    <main className="app">
      <header className="header">
        <h1>Quiz Web - GitHub Copilot</h1>
        <p>Timer por pergunta, feedback imediato e ranking com nickname.</p>
        <span className={`connection-chip ${connectionStatus}`}>
          {connectionLabel[connectionStatus]}
        </span>
      </header>

      {!gameStarted ? (
        <section className="card">
          <h2>Escolha o modo</h2>
          <div className="mode-grid" role="radiogroup" aria-label="Modo do quiz">
            {(['all', 'beginner', 'intermediate', 'advanced'] as const).map(
              (option) => {
                const label =
                  option === 'all' ? 'Completo' : levelLabel[option as Level]
                return (
                  <button
                    key={option}
                    className={mode === option ? 'btn active' : 'btn'}
                    onClick={() => setMode(option)}
                    type="button"
                  >
                    {label}
                  </button>
                )
              },
            )}
          </div>
          <button className="btn primary" onClick={startGame} type="button">
            Iniciar
          </button>
        </section>
      ) : null}

      {gameStarted && !isFinished && currentQuestion ? (
        <section className="card">
          <div className="row-between">
            <strong>
              Pergunta {currentIndex + 1}/{selectedQuestions.length}
            </strong>
            <span className={timeLeft <= 5 ? 'timer danger' : 'timer'}>
              {timeLeft}s
            </span>
          </div>

          <div className="progress-wrap" aria-hidden="true">
            <div
              className="progress"
              style={{
                width: `${((currentIndex + 1) / selectedQuestions.length) * 100}%`,
              }}
            />
          </div>

          <p className="statement">{currentQuestion.statement}</p>
          <p className="meta">
            Nível: {levelLabel[currentQuestion.level]} · Categoria:{' '}
            {currentQuestion.category}
          </p>

          {!currentFeedback ? (
            <div className="actions">
              <button
                className="btn"
                onClick={() => handleAnswer(true)}
                type="button"
              >
                Verdadeiro
              </button>
              <button
                className="btn"
                onClick={() => handleAnswer(false)}
                type="button"
              >
                Falso
              </button>
            </div>
          ) : (
            <div className={currentFeedback.isCorrect ? 'feedback ok' : 'feedback error'}>
              <p>
                {currentFeedback.isCorrect ? 'Resposta correta.' : 'Resposta incorreta.'}
              </p>
              {!currentFeedback.isCorrect ? (
                <p>
                  Resposta correta: <strong>{answerLabel(currentQuestion.answer)}</strong>
                </p>
              ) : null}
              {currentFeedback.userAnswer === null ? <p>Tempo esgotado.</p> : null}
              <p>{currentQuestion.explanation}</p>

              <button className="btn primary" onClick={nextQuestion} type="button">
                Próxima pergunta
              </button>
            </div>
          )}
        </section>
      ) : null}

      {isFinished ? (
        <section className="card">
          <h2>Resultado final</h2>
          <p>
            Acertos: {totalCorrect}/{selectedQuestions.length}
          </p>
          <p>Pontuação: {score}</p>
          <p>Percentual: {scorePercent}%</p>
          <p>Duração: {totalDurationSec}s</p>

          <div className="nickname-wrap">
            <label htmlFor="nickname">Salvar nickname no ranking</label>
            <input
              id="nickname"
              value={nickname}
              maxLength={20}
              onChange={(event) => setNickname(event.target.value)}
              placeholder="Seu nickname"
            />
            <button className="btn" disabled={isSaving} onClick={saveNickname} type="button">
              Salvar
            </button>
          </div>

          {saveStatus ? <p className="meta">{saveStatus}</p> : null}

          <button className="btn primary" onClick={startGame} type="button">
            Jogar novamente
          </button>
        </section>
      ) : null}

      <section className="card">
        <h2>Leaderboard</h2>
        {leaderboard.length === 0 ? (
          <p className="meta">Sem pontuações ainda.</p>
        ) : (
          <ol className="leaderboard">
            {leaderboard.map((entry, index) => (
              <li key={`${entry.nickname}-${entry.createdAt}-${index}`}>
                <span>
                  {entry.nickname} - {entry.score} pts
                </span>
                <small>
                  {entry.correctAnswers}/{entry.totalQuestions} · {entry.durationSec}s
                </small>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  )
}

export default App
