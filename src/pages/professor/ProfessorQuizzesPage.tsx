import { useEffect, useState } from 'react'
import { BarChart3, BookOpen, Clock, HelpCircle, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import { useUserClasses } from '@/hooks/useUserClasses'
import { useSelectedClassId } from '@/hooks/useSelectedClassId'
import {
  createQuiz,
  deleteQuiz,
  getClassQuizzes,
  getQuizAttempts,
} from '@/services/classroom'
import { formatDateTime } from '@/lib/utils'
import type { Quiz, QuizAttempt, QuizQuestion } from '@/types'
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'

type DraftQuestion = QuizQuestion & { correctIndex: number }

function makeBlankQuestion(): DraftQuestion {
  return {
    id: crypto.randomUUID(),
    prompt: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    marks: 2,
  }
}

export function ProfessorQuizzesPage() {
  const { profile } = useAuth()
  const { classes, loading: classesLoading } = useUserClasses()
  const [selectedClassId, setSelectedClassId] = useSelectedClassId(classes)

  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [loading, setLoading] = useState(false)

  // Quiz Builder State
  const [createOpen, setCreateOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [timeLimit, setTimeLimit] = useState('15')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [questions, setQuestions] = useState<DraftQuestion[]>([makeBlankQuestion()])
  const [creating, setCreating] = useState(false)

  // Results Modal State
  const [resultsQuiz, setResultsQuiz] = useState<Quiz | null>(null)
  const [attempts, setAttempts] = useState<QuizAttempt[]>([])
  const [attemptsLoading, setAttemptsLoading] = useState(false)

  useEffect(() => {
    if (!selectedClassId) return
    let cancelled = false
    setLoading(true)
    getClassQuizzes(selectedClassId)
      .then((list) => {
        if (!cancelled) setQuizzes(list)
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
  }, [selectedClassId])

  const openCreate = () => {
    const now = new Date()
    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
    const toLocalInput = (d: Date) =>
      new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)

    setTitle('')
    setDescription('')
    setTimeLimit('15')
    setStartTime(toLocalInput(now))
    setEndTime(toLocalInput(nextWeek))
    setQuestions([makeBlankQuestion()])
    setCreateOpen(true)
  }

  const updateQuestion = (idx: number, patch: Partial<DraftQuestion>) => {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)))
  }

  const updateOption = (qIdx: number, optIdx: number, val: string) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q
        const nextOpts = [...q.options] as [string, string, string, string]
        nextOpts[optIdx] = val
        return { ...q, options: nextOpts }
      }),
    )
  }

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile || !selectedClassId) return

    const limitNum = Number(timeLimit)
    const start = new Date(startTime)
    const end = new Date(endTime)
    if (!title.trim() || Number.isNaN(limitNum) || limitNum <= 0) {
      toast.error('Please enter a valid quiz title and time limit.')
      return
    }
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      toast.error('End time must be after start time.')
      return
    }
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i]
      if (!q.prompt.trim() || q.options.some((o) => !o.trim()) || q.marks <= 0) {
        toast.error(`Please complete all fields for Question ${i + 1}.`)
        return
      }
    }

    setCreating(true)
    try {
      const created = await createQuiz({
        classId: selectedClassId,
        title,
        description,
        timeLimit: limitNum,
        startTime: start,
        endTime: end,
        questions,
        createdBy: profile.uid,
      })
      setQuizzes((prev) => [created, ...prev])
      toast.success('Quiz published!')
      setCreateOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create quiz.')
    } finally {
      setCreating(false)
    }
  }

  const handleDelete = async (quiz: Quiz) => {
    if (!selectedClassId || !window.confirm(`Delete "${quiz.title}"?`)) return
    try {
      await deleteQuiz(selectedClassId, quiz.id)
      setQuizzes((prev) => prev.filter((q) => q.id !== quiz.id))
      toast.success('Quiz deleted.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete quiz.')
    }
  }

  const openResults = async (quiz: Quiz) => {
    if (!selectedClassId) return
    setResultsQuiz(quiz)
    setAttemptsLoading(true)
    try {
      const list = await getQuizAttempts(selectedClassId, quiz.id)
      setAttempts(list)
    } catch {
      toast.error('Failed to load quiz results.')
    } finally {
      setAttemptsLoading(false)
    }
  }

  if (classesLoading) return <PageSkeleton />

  if (classes.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No classes yet"
        description="Create a class before creating quizzes."
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Quizzes</h1>
          <p className="text-sm text-muted-foreground">
            Build timed MCQ quizzes with protected answer keys and review student scores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <ClassSelector
            classes={classes}
            value={selectedClassId}
            onChange={setSelectedClassId}
          />
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Create Quiz
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-3xl">
              <DialogHeader>
                <DialogTitle>Create MCQ Quiz</DialogTitle>
                <DialogDescription>
                  Answer keys are stored securely and hidden from students until after submission.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleCreateQuiz} className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="quiz-title">Quiz Title</Label>
                    <Input
                      id="quiz-title"
                      placeholder="Midterm Check-in Quiz"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="quiz-limit">Time Limit (minutes)</Label>
                    <Input
                      id="quiz-limit"
                      type="number"
                      min={1}
                      value={timeLimit}
                      onChange={(e) => setTimeLimit(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="quiz-desc">Description (optional)</Label>
                  <Textarea
                    id="quiz-desc"
                    rows={2}
                    placeholder="Covers chapters 1 through 4..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="quiz-start">Start Window</Label>
                    <Input
                      id="quiz-start"
                      type="datetime-local"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="quiz-end">End Window</Label>
                    <Input
                      id="quiz-end"
                      type="datetime-local"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-base">Questions ({questions.length})</Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setQuestions((prev) => [...prev, makeBlankQuestion()])}
                    >
                      <Plus className="h-4 w-4" />
                      Add Question
                    </Button>
                  </div>

                  {questions.map((q, qIdx) => (
                    <Card key={q.id}>
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle className="text-sm">Question {qIdx + 1}</CardTitle>
                          <div className="flex items-center gap-2">
                            <Label className="text-xs">Marks</Label>
                            <Input
                              type="number"
                              min={1}
                              className="w-20 h-8"
                              value={q.marks}
                              onChange={(e) =>
                                updateQuestion(qIdx, { marks: Math.max(1, Number(e.target.value)) })
                              }
                            />
                            {questions.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive"
                                onClick={() =>
                                  setQuestions((prev) => prev.filter((_, i) => i !== qIdx))
                                }
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <Input
                          placeholder="Enter question prompt..."
                          value={q.prompt}
                          onChange={(e) => updateQuestion(qIdx, { prompt: e.target.value })}
                          required
                        />
                        <div className="grid gap-2 sm:grid-cols-2">
                          {q.options.map((opt, optIdx) => (
                            <div key={optIdx} className="flex items-center gap-2">
                              <input
                                type="radio"
                                name={`correct-${q.id}`}
                                checked={q.correctIndex === optIdx}
                                onChange={() => updateQuestion(qIdx, { correctIndex: optIdx })}
                                title="Mark as correct answer"
                                className="cursor-pointer accent-primary"
                              />
                              <Input
                                placeholder={`Option ${optIdx + 1}`}
                                value={opt}
                                onChange={(e) => updateOption(qIdx, optIdx, e.target.value)}
                                required
                              />
                            </div>
                          ))}
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          Select the radio button next to the correct option.
                        </p>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={creating}>
                    {creating ? 'Publishing...' : 'Publish Quiz'}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {loading ? (
        <PageSkeleton />
      ) : quizzes.length === 0 ? (
        <EmptyState
          icon={HelpCircle}
          title="No quizzes created"
          description="Create your first MCQ quiz with timed attempts and instant auto-grading."
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Create first quiz
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {quizzes.map((quiz) => (
            <Card key={quiz.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">{quiz.title}</CardTitle>
                    <CardDescription>
                      {quiz.questions.length} Questions • {quiz.totalMarks} Total Marks
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-1">
                    <Badge variant="secondary" className="gap-1">
                      <Clock className="h-3 w-3" />
                      {quiz.timeLimit}m
                    </Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:text-destructive"
                      onClick={() => handleDelete(quiz)}
                      aria-label="Delete quiz"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground space-y-1">
                {quiz.description && (
                  <p className="text-sm text-foreground/90 mb-2">{quiz.description}</p>
                )}
                <p>Opens: {formatDateTime(quiz.startTime)}</p>
                <p>Closes: {formatDateTime(quiz.endTime)}</p>
              </CardContent>
              <CardFooter className="border-t pt-4">
                <Button variant="outline" className="w-full" onClick={() => openResults(quiz)}>
                  <BarChart3 className="h-4 w-4" />
                  View Results
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Results Modal */}
      <Dialog open={Boolean(resultsQuiz)} onOpenChange={(o) => !o && setResultsQuiz(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Results — {resultsQuiz?.title}</DialogTitle>
            <DialogDescription>
              {attempts.length} submission{attempts.length === 1 ? '' : 's'} recorded.
            </DialogDescription>
          </DialogHeader>

          {attemptsLoading ? (
            <PageSkeleton />
          ) : attempts.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No attempts yet"
              description="No students have submitted this quiz yet."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Roll Number</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Percentage</TableHead>
                  <TableHead>Submitted</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attempts.map((a) => {
                  const pct = a.maxScore > 0 ? Math.round(((a.score ?? 0) / a.maxScore) * 100) : 0
                  return (
                    <TableRow key={a.studentId}>
                      <TableCell>
                        <div className="font-medium">{a.studentName}</div>
                        <div className="text-xs text-muted-foreground">{a.studentEmail}</div>
                      </TableCell>
                      <TableCell>{a.rollNumber || '—'}</TableCell>
                      <TableCell className="font-semibold">
                        {a.score ?? 0} / {a.maxScore}
                      </TableCell>
                      <TableCell>
                        <Badge variant={pct >= 60 ? 'success' : 'secondary'}>{pct}%</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDateTime(a.submittedAt)}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
