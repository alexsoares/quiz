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

const modeDescription: Record<GameMode, string> = {
  all: 'Mistura todos os níveis em uma rodada completa.',
  beginner: 'Perguntas introdutórias para aquecer.',
  intermediate: 'Desafio equilibrado com mais contexto.',
  advanced: 'Rodada mais técnica para quem quer ir além.',
}

type Theme = 'light' | 'dark'

const THEME_STORAGE_KEY = 'quiz_theme'

const getInitialTheme = (): Theme => {
  if (typeof window === 'undefined') {
    return 'light'
  }

  try {
    const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (storedTheme === 'light' || storedTheme === 'dark') {
      return storedTheme
    }
  } catch {
    // Ignore storage issues and fall back to system preference.
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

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
  const [theme, setTheme] = useState<Theme>(getInitialTheme)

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

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // Ignore storage write failures and keep the active theme in memory.
    }
  }, [theme])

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
    return (
      <main className="app">
        <section className="card state-card">Carregando quiz...</section>
      </main>
    )
  }

  if (error) {
    return (
      <main className="app">
        <section className="card state-card">{error}</section>
      </main>
    )
  }

  const connectionLabel: Record<SupabaseConnectionStatus, string> = {
    connected: 'Supabase conectado',
    'not-configured': 'Supabase não configurado (fallback local)',
    unreachable: 'Supabase indisponível (fallback local)',
  }
  const selectedModeLabel = mode === 'all' ? 'Completo' : levelLabel[mode]
  const questionsByMode: Record<GameMode, number> = {
    all: allQuestions.length,
    beginner: allQuestions.filter((question) => question.level === 'beginner').length,
    intermediate: allQuestions.filter((question) => question.level === 'intermediate').length,
    advanced: allQuestions.filter((question) => question.level === 'advanced').length,
  }
  const remainingQuestions = Math.max(selectedQuestions.length - answers.length, 0)
  const bestScore = leaderboard[0]?.score ?? 0

  return (
    <main className="app">
      <header className="hero card">
        <div className="hero-copy">
          <p className="eyebrow">Quiz Web</p>
          <h1>Aprenda GitHub Copilot com uma experiência mais envolvente.</h1>
          <p className="hero-text">
            Rodadas rápidas com timer, feedback imediato, pontuação por
            desempenho e leaderboard online.
          </p>
        </div>

        <div className="hero-meta">
          <div className="hero-toolbar">
            <span className={`connection-chip ${connectionStatus}`}>
              {connectionLabel[connectionStatus]}
            </span>
            <button
              aria-label={`Ativar modo ${theme === 'light' ? 'escuro' : 'claro'}`}
              className="theme-toggle"
              onClick={() => setTheme((current) => (current === 'light' ? 'dark' : 'light'))}
              type="button"
            >
              <span className="theme-toggle-icon" aria-hidden="true">
                {theme === 'light' ? '🌙' : '☀️'}
              </span>
              <span>{theme === 'light' ? 'Modo escuro' : 'Modo claro'}</span>
            </button>
          </div>

          <div className="hero-stats">
            <div className="hero-stat">
              <span className="hero-stat-label">Modo atual</span>
              <strong>{selectedModeLabel}</strong>
            </div>
            <div className="hero-stat">
              <span className="hero-stat-label">Perguntas</span>
              <strong>{questionsByMode[mode]}</strong>
            </div>
            <div className="hero-stat">
              <span className="hero-stat-label">Melhor score</span>
              <strong>{bestScore}</strong>
            </div>
          </div>
        </div>
      </header>

      {!gameStarted ? (
        <section className="card setup-card">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Configuração</p>
              <h2>Escolha o ritmo da rodada</h2>
            </div>
            <p className="meta">
              Selecione um modo para ajustar dificuldade e quantidade de
              perguntas.
            </p>
          </div>
          <div className="mode-grid" role="radiogroup" aria-label="Modo do quiz">
            {(['all', 'beginner', 'intermediate', 'advanced'] as const).map(
              (option) => {
                const label =
                  option === 'all' ? 'Completo' : levelLabel[option as Level]
                return (
                  <button
                    key={option}
                    className={mode === option ? 'mode-card active' : 'mode-card'}
                    onClick={() => setMode(option)}
                    type="button"
                  >
                    <span className="mode-card-title">{label}</span>
                    <span className="mode-card-meta">
                      {questionsByMode[option]} perguntas
                    </span>
                    <span className="mode-card-description">
                      {modeDescription[option]}
                    </span>
                  </button>
                )
              },
            )}
          </div>

          <div className="setup-footer">
            <div className="setup-summary">
              <span className="setup-summary-label">Seleção atual</span>
              <strong>{selectedModeLabel}</strong>
              <small>{modeDescription[mode]}</small>
            </div>

            <button className="btn primary" onClick={startGame} type="button">
              Iniciar rodada
            </button>
          </div>
        </section>
      ) : null}

      {gameStarted && !isFinished && currentQuestion ? (
        <section className="card quiz-card">
          <div className="quiz-topbar">
            <div className="status-chip">
              Pergunta {currentIndex + 1}/{selectedQuestions.length}
            </div>
            <div className="quiz-stats">
              <div className="mini-stat">
                <span>Score</span>
                <strong>{score}</strong>
              </div>
              <div className="mini-stat">
                <span>Streak</span>
                <strong>{streak}</strong>
              </div>
              <div className={`mini-stat timer-card ${timeLeft <= 5 ? 'danger' : ''}`}>
                <span>Tempo</span>
                <strong>{timeLeft}s</strong>
              </div>
            </div>
          </div>

          <div className="progress-wrap" aria-hidden="true">
            <div
              className="progress"
              style={{
                width: `${((currentIndex + 1) / selectedQuestions.length) * 100}%`,
              }}
            />
          </div>

          <div className="question-meta-row">
            <span className="question-tag">{levelLabel[currentQuestion.level]}</span>
            <span className="question-tag soft">
              {remainingQuestions} restantes
            </span>
          </div>

          <p className="statement">{currentQuestion.statement}</p>
          <p className="meta">
            Categoria: {currentQuestion.category}
          </p>

          {!currentFeedback ? (
            <div className="actions">
              <button
                className="btn answer-btn true"
                onClick={() => handleAnswer(true)}
                type="button"
              >
                Verdadeiro
              </button>
              <button
                className="btn answer-btn false"
                onClick={() => handleAnswer(false)}
                type="button"
              >
                Falso
              </button>
            </div>
          ) : (
            <div className={currentFeedback.isCorrect ? 'feedback ok' : 'feedback error'}>
              <p className="feedback-title">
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
        <section className="card result-card">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Resultado final</p>
              <h2>Rodada concluída</h2>
            </div>
            <p className="meta">
              Seu desempenho já está pronto para entrar no ranking.
            </p>
          </div>

          <div className="result-grid">
            <div className="result-stat">
              <span>Acertos</span>
              <strong>
                {totalCorrect}/{selectedQuestions.length}
              </strong>
            </div>
            <div className="result-stat">
              <span>Pontuação</span>
              <strong>{score}</strong>
            </div>
            <div className="result-stat">
              <span>Percentual</span>
              <strong>{scorePercent}%</strong>
            </div>
            <div className="result-stat">
              <span>Duração</span>
              <strong>{totalDurationSec}s</strong>
            </div>
          </div>

          <div className="nickname-wrap">
            <label htmlFor="nickname">Salvar nickname no ranking</label>
            <input
              id="nickname"
              value={nickname}
              maxLength={20}
              onChange={(event) => setNickname(event.target.value)}
              placeholder="Seu nickname"
            />
            <button
              className="btn primary"
              disabled={isSaving}
              onClick={saveNickname}
              type="button"
            >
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
        <div className="section-heading">
          <div>
            <p className="section-kicker">Ranking</p>
            <h2>Leaderboard</h2>
          </div>
          <p className="meta">Top 10 pontuações mais rápidas e consistentes.</p>
        </div>
        {leaderboard.length === 0 ? (
          <p className="meta">Sem pontuações ainda.</p>
        ) : (
          <ol className="leaderboard">
            {leaderboard.map((entry, index) => (
              <li
                className={index === 0 ? 'leaderboard-item is-top' : 'leaderboard-item'}
                key={`${entry.nickname}-${entry.createdAt}-${index}`}
              >
                <div className="leaderboard-rank">#{index + 1}</div>
                <div className="leaderboard-content">
                  <span className="leaderboard-name">{entry.nickname}</span>
                  <small>
                    {entry.correctAnswers}/{entry.totalQuestions} acertos ·{' '}
                    {entry.durationSec}s
                  </small>
                </div>
                <strong className="leaderboard-score">{entry.score} pts</strong>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  )
}

export default App
