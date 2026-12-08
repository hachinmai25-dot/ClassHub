import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  HelpCircle,
  Play,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import { useUserClasses } from '@/hooks/useUserClasses'
import { useSelectedClassId } from '@/hooks/useSelectedClassId'
import {
  getClassQuizzes,
  getQuizAnswerKey,
  getQuizAttempt,
  submitQuizAttempt,
} from '@/services/classroom'
import { formatDateTime, toDate } from '@/lib/utils'
import type { Quiz, QuizAnswerKey, QuizAttempt } from '@/types'
import { ClassSelector } from '@/components/common/ClassSelector'
import { EmptyState } from '@/components/common/EmptyState'
import { PageSkeleton } from '@/components/common/PageSkeleton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function StudentQuizzesPage() {
  const { profile } = useAuth()
  const { classes, loading: classesLoading } = useUserClasses()
  const [selectedClassId, setSelectedClassId] = useSelectedClassId(classes)

  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [attempts, setAttempts] = useState<Record<string, QuizAttempt | null>>({})
  const [loading, setLoading] = useState(false)

  // Active quiz taking state
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null)
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const submittedRef = useRef(false)
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15000)
    return () => window.clearInterval(id)
  }, [])

  // Immediate / past result review
  const [reviewData, setReviewData] = useState<{
    quiz: Quiz
    attempt: QuizAttempt
    answerKey: QuizAnswerKey
  } | null>(null)

  useEffect(() => {
    if (!selectedClassId || !profile) return
    let cancelled = false
    setLoading(true)
    setActiveQuiz(null)
    setReviewData(null)

    getClassQuizzes(selectedClassId)
      .then(async (list) => {
        if (cancelled) return
        setQuizzes(list)
        const entries = await Promise.all(
          list.map(async (q) => {
            const att = await getQuizAttempt(selectedClassId, q.id, profile.uid)
            return [q.id, att] as const
          }),
        )
        if (!cancelled) {
          setAttempts(Object.fromEntries(entries))
        }
      })
      .catch(() => {
        if (!cancelled) toast.error('Failed to load quizzes.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [selectedClassId, profile])

  const handleSubmitQuiz = useCallback(async () => {
    if (!activeQuiz || !profile || !selectedClassId || submittedRef.current) return
    submittedRef.current = true
    setSubmitting(true)
    try {
      const { attempt, answerKey } = await submitQuizAttempt({
        classId: selectedClassId,
        quiz: activeQuiz,
        student: profile,
        answers,
      })
      setAttempts((prev) => ({ ...prev, [activeQuiz.id]: attempt }))
      setReviewData({ quiz: activeQuiz, attempt, answerKey })
      setActiveQuiz(null)
      toast.success(`Quiz submitted! Score: ${attempt.score ?? 0} / ${attempt.maxScore}`)
    } catch (err) {
      submittedRef.current = false
      toast.error(err instanceof Error ? err.message : 'Failed to submit quiz.')
    } finally {
      setSubmitting(false)
    }
  }, [activeQuiz, profile, selectedClassId, answers])

  useEffect(() => {
    if (!activeQuiz) return
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer)
          void handleSubmitQuiz()
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [activeQuiz, handleSubmitQuiz])

  const startQuiz = (quiz: Quiz) => {
    const end = toDate(quiz.endTime)
    const maxSecondsByWindow = end
      ? Math.max(10, Math.floor((end.getTime() - Date.now()) / 1000))
      : quiz.timeLimit * 60
    const duration = Math.min(quiz.timeLimit * 60, maxSecondsByWindow)

    submittedRef.current = false
    setReviewData(null)
    setAnswers({})
    setSecondsLeft(duration)
    setActiveQuiz(quiz)
  }

  const openReview = async (quiz: Quiz, attempt: QuizAttempt) => {
    if (!selectedClassId) return
    try {
      const answerKey = (await getQuizAnswerKey(selectedClassId, quiz.id)) ?? { answers: {} }
      setReviewData({ quiz, attempt, answerKey })
    } catch {
      toast.error('Could not load answer key review.')
    }
  }

  if (classesLoading) return <PageSkeleton />

  if (classes.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No enrolled classes"
        description="Join a class first to view and take quizzes."
      />
    )
  }

  // Active Quiz Attempt View
  if (activeQuiz) {
    const answeredCount = Object.keys(answers).length
    const progress = (answeredCount / Math.max(1, activeQuiz.questions.length)) * 100

    return (
      <div className="space-y-6 max-w-3xl mx-auto">
        <Card className="sticky top-4 z-20 border-primary/30 shadow-md">
          <CardContent className="py-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-bold text-lg">{activeQuiz.title}</h2>
              <p className="text-xs text-muted-foreground">
                {answeredCount} of {activeQuiz.questions.length} answered • One attempt only
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Badge
                variant={secondsLeft < 60 ? 'destructive' : 'secondary'}
                className="font-mono text-sm px-3 py-1 gap-1.5"
              >
                <Clock className="h-3.5 w-3.5" />
                {formatCountdown(secondsLeft)}
              </Badge>
              <Button onClick={handleSubmitQuiz} disabled={submitting}>
                {submitting ? 'Grading...' : 'Submit Quiz'}
              </Button>
            </div>
            <Progress value={progress} className="w-full h-1.5" />
          </CardContent>
        </Card>

        <div className="space-y-4">
          {activeQuiz.questions.map((q, index) => (
            <Card key={q.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base font-medium">
                    Q{index + 1}. {q.prompt}
                  </CardTitle>
                  <Badge variant="outline">{q.marks} pts</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <RadioGroup
                  value={answers[q.id] !== undefined ? String(answers[q.id]) : ''}
                  onValueChange={(val) =>
                    setAnswers((prev) => ({ ...prev, [q.id]: Number(val) }))
                  }
                >
                  {q.options.map((opt, optIdx) => (
                    <label
                      key={optIdx}
                      className={`flex items-center gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
                        answers[q.id] === optIdx
                          ? 'border-primary bg-primary/5'
                          : 'hover:bg-muted/50'
                      }`}
                    >
                      <RadioGroupItem value={String(optIdx)} id={`${q.id}-${optIdx}`} />
                      <Label htmlFor={`${q.id}-${optIdx}`} className="cursor-pointer flex-1 font-normal">
                        {opt}
                      </Label>
                    </label>
                  ))}
                </RadioGroup>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  // Quiz Result Review View
  if (reviewData) {
    const { quiz, attempt, answerKey } = reviewData
    const pct = attempt.maxScore > 0 ? Math.round(((attempt.score ?? 0) / attempt.maxScore) * 100) : 0

    return (
      <div className="space-y-6 max-w-3xl mx-auto">
        <Card className="border-primary/30">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <CardTitle className="text-xl flex items-center gap-2">
                  <Award className="h-5 w-5 text-primary" />
                  {quiz.title} — Results
                </CardTitle>
                <CardDescription>
                  Submitted {formatDateTime(attempt.submittedAt)}
                </CardDescription>
              </div>
              <div className="text-right">
                <p className="text-3xl font-bold text-primary">
                  {attempt.score ?? 0} / {attempt.maxScore}
                </p>
                <p className="text-xs text-muted-foreground">{pct}% Score</p>
              </div>
            </div>
          </CardHeader>
          <CardFooter>
            <Button variant="outline" onClick={() => setReviewData(null)}>
              Back to Quizzes
            </Button>
          </CardFooter>
        </Card>

        <div className="space-y-4">
          {quiz.questions.map((q, idx) => {
            const chosen = attempt.answers[q.id]
            const correct = answerKey.answers[q.id]
            const isCorrect = chosen === correct

            return (
              <Card key={q.id}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base font-medium">
                      Q{idx + 1}. {q.prompt}
                    </CardTitle>
                    <Badge variant={isCorrect ? 'success' : 'destructive'}>
                      {isCorrect ? `+${q.marks} pts` : '0 pts'}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const isRight = optIdx === correct
                    const isChosen = optIdx === chosen
                    return (
                      <div
                        key={optIdx}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-sm ${
                          isRight
                            ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : isChosen
                              ? 'border-destructive/50 bg-destructive/10 text-destructive'
                              : 'text-muted-foreground'
                        }`}
                      >
                        <span>{opt}</span>
                        {isRight ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                        ) : isChosen ? (
                          <XCircle className="h-4 w-4 shrink-0" />
                        ) : null}
                      </div>
                    )
                  })}
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>
    )
  }

  // Quiz List View
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Quizzes</h1>
          <p className="text-sm text-muted-foreground">
            Timed multiple-choice quizzes. One attempt allowed per quiz.
          </p>
        </div>
        <ClassSelector
          classes={classes}
          value={selectedClassId}
          onChange={setSelectedClassId}
        />
      </div>

      {loading ? (
        <PageSkeleton />
      ) : quizzes.length === 0 ? (
        <EmptyState
          icon={HelpCircle}
          title="No quizzes available"
          description="Your professor hasn't published any quizzes for this class yet."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {quizzes.map((quiz) => {
            const attempt = attempts[quiz.id]
            const start = toDate(quiz.startTime)
            const end = toDate(quiz.endTime)
            const isUpcoming = start ? nowMs < start.getTime() : false
            const isClosed = end ? nowMs > end.getTime() : false
            const isOpen = !isUpcoming && !isClosed

            return (
              <Card key={quiz.id} className="flex flex-col justify-between">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-lg">{quiz.title}</CardTitle>
                    {attempt ? (
                      <Badge variant="success">
                        Scored {attempt.score ?? 0}/{attempt.maxScore}
                      </Badge>
                    ) : isUpcoming ? (
                      <Badge variant="secondary">Upcoming</Badge>
                    ) : isClosed ? (
                      <Badge variant="destructive">Closed</Badge>
                    ) : (
                      <Badge>Open</Badge>
                    )}
                  </div>
                  <CardDescription>
                    {quiz.questions.length} Questions • {quiz.totalMarks} Marks • {quiz.timeLimit} min limit
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-2 text-xs text-muted-foreground">
                  {quiz.description && (
                    <p className="text-sm text-foreground/90 mb-2">{quiz.description}</p>
                  )}
                  <p>Opens: {formatDateTime(quiz.startTime)}</p>
                  <p>Closes: {formatDateTime(quiz.endTime)}</p>
                </CardContent>

                <CardFooter className="border-t pt-4">
                  {attempt ? (
                    <Button variant="outline" className="w-full" onClick={() => openReview(quiz, attempt)}>
                      <Award className="h-4 w-4" />
                      View Score & Answers
                    </Button>
                  ) : (
                    <Button
                      className="w-full"
                      disabled={!isOpen}
                      onClick={() => startQuiz(quiz)}
                    >
                      <Play className="h-4 w-4" />
                      {isUpcoming ? 'Not Open Yet' : isClosed ? 'Window Closed' : 'Start Quiz'}
                    </Button>
                  )}
                </CardFooter>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
