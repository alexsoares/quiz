export type Level = 'beginner' | 'intermediate' | 'advanced'
export type GameMode = Level | 'all'

export type Question = {
  id: string
  level: Level
  category: string
  statement: string
  answer: boolean
  explanation: string
}

export type QuestionsFile = {
  locale: string
  version: string
  total: number
  questions: Question[]
}

export type UserAnswer = boolean | null

export type AnswerResult = {
  questionId: string
  userAnswer: UserAnswer
  isCorrect: boolean
  responseTimeMs: number
}

export const QUESTION_TIME_LIMIT = 15

export const levelLabel: Record<Level, string> = {
  beginner: 'Iniciante',
  intermediate: 'Intermediário',
  advanced: 'Avançado',
}

export const answerLabel = (value: boolean) => (value ? 'Verdadeiro' : 'Falso')
