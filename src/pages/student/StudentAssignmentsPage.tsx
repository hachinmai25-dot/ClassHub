import { useEffect, useState } from 'react'
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Paperclip,
  Send,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import { useUserClasses } from '@/hooks/useUserClasses'
import { useSelectedClassId } from '@/hooks/useSelectedClassId'
import {
  getClassAssignments,
  getStudentSubmission,
  submitAssignment,
} from '@/services/classroom'
import { formatDateTime, toDate } from '@/lib/utils'
import type { Assignment, AssignmentSubmission } from '@/types'
import { ClassSelector } from '@/components/common/ClassSelector'
import { EmptyState } from '@/components/common/EmptyState'
import { PageSkeleton } from '@/components/common/PageSkeleton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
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
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

type AssignmentStatus = 'Pending' | 'Submitted' | 'Graded'

function getStatus(sub?: AssignmentSubmission | null): AssignmentStatus {
  if (!sub) return 'Pending'
  if (sub.marks !== null && sub.marks !== undefined) return 'Graded'
  return 'Submitted'
}

export function StudentAssignmentsPage() {
  const { profile } = useAuth()
  const { classes, loading: classesLoading } = useUserClasses()
  const [selectedClassId, setSelectedClassId] = useSelectedClassId(classes)

  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [submissions, setSubmissions] = useState<Record<string, AssignmentSubmission | null>>({})
  const [loading, setLoading] = useState(false)

  const [activeAssignment, setActiveAssignment] = useState<Assignment | null>(null)
  const [textAnswer, setTextAnswer] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    if (!selectedClassId || !profile) return
    let cancelled = false
    setLoading(true)

    getClassAssignments(selectedClassId)
      .then(async (list) => {
        if (cancelled) return
        setAssignments(list)
        const entries = await Promise.all(
          list.map(async (a) => {
            const sub = await getStudentSubmission(selectedClassId, a.id, profile.uid)
            return [a.id, sub] as const
          }),
        )
        if (!cancelled) {
          setSubmissions(Object.fromEntries(entries))
        }
      })
      .catch(() => {
        if (!cancelled) toast.error('Failed to load assignments.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [selectedClassId, profile])

  const openSubmitDialog = (assignment: Assignment) => {
    const existing = submissions[assignment.id]
    setActiveAssignment(assignment)
    setTextAnswer(existing?.text ?? '')
    setFile(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile || !selectedClassId || !activeAssignment) return
    const existing = submissions[activeAssignment.id]
    if (!textAnswer.trim() && !file && !existing?.fileUrl) {
      toast.error('Please write a response or upload a file.')
      return
    }
    setSubmitting(true)
    try {
      const saved = await submitAssignment({
        classId: selectedClassId,
        assignmentId: activeAssignment.id,
        student: profile,
        text: textAnswer,
        file,
        existingFileUrl: existing?.fileUrl,
        existingFileName: existing?.fileName,
        existingFilePath: existing?.filePath,
      })
      setSubmissions((prev) => ({ ...prev, [activeAssignment.id]: saved }))
      toast.success('Assignment submitted!')
      setActiveAssignment(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit assignment.')
    } finally {
      setSubmitting(false)
    }
  }

  if (classesLoading) return <PageSkeleton />

  if (classes.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No enrolled classes"
        description="Join a class first to view and submit assignments."
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Assignments</h1>
          <p className="text-sm text-muted-foreground">
            Track deadlines, submit your work, and review grades and feedback.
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
      ) : assignments.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No assignments yet"
          description="Your professor hasn't posted any assignments for this class."
        />
      ) : (
        <div className="space-y-4">
          {assignments.map((assignment) => {
            const sub = submissions[assignment.id]
            const status = getStatus(sub)
            const dueDateObj = toDate(assignment.dueDate)
            const isOverdue = dueDateObj ? dueDateObj.getTime() < nowMs && status === 'Pending' : false

            return (
              <Card key={assignment.id}>
                <CardHeader>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-lg">{assignment.title}</CardTitle>
                        <Badge
                          variant={
                            status === 'Graded'
                              ? 'success'
                              : status === 'Submitted'
                                ? 'default'
                                : isOverdue
                                  ? 'destructive'
                                  : 'warning'
                          }
                        >
                          {status}
                        </Badge>
                      </div>
                      <CardDescription className="flex flex-wrap items-center gap-4">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          Due: {formatDateTime(assignment.dueDate)}
                        </span>
                        <span>Max Marks: {assignment.maxMarks}</span>
                      </CardDescription>
                    </div>

                    {status !== 'Graded' && (
                      <Button onClick={() => openSubmitDialog(assignment)}>
                        <Send className="h-4 w-4" />
                        {status === 'Submitted' ? 'Update Submission' : 'Submit Work'}
                      </Button>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground whitespace-pre-line">
                    {assignment.description}
                  </p>

                  {assignment.attachmentUrl && (
                    <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2">
                      <span className="flex items-center gap-2 text-sm truncate">
                        <Paperclip className="h-4 w-4 shrink-0 text-muted-foreground" />
                        {assignment.attachmentName || 'Assignment Attachment'}
                      </span>
                      <Button variant="outline" size="sm" asChild>
                        <a
                          href={assignment.attachmentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Download className="h-4 w-4" />
                          Download
                        </a>
                      </Button>
                    </div>
                  )}

                  {sub && (
                    <div className="rounded-xl border bg-muted/30 p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                          {status === 'Graded' ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                          ) : (
                            <Clock className="h-4 w-4 text-primary" />
                          )}
                          Your Submission ({formatDateTime(sub.submittedAt)})
                        </span>
                        {status === 'Graded' && (
                          <Badge variant="success" className="text-sm">
                            Score: {sub.marks} / {assignment.maxMarks}
                          </Badge>
                        )}
                      </div>

                      {sub.text && (
                        <p className="text-sm text-foreground/90 whitespace-pre-line rounded-md bg-background p-3 border">
                          {sub.text}
                        </p>
                      )}

                      {sub.fileUrl && (
                        <div className="flex items-center justify-between text-sm">
                          <span className="truncate text-muted-foreground">
                            File: {sub.fileName}
                          </span>
                          <Button variant="link" size="sm" asChild className="h-auto p-0">
                            <a href={sub.fileUrl} target="_blank" rel="noopener noreferrer">
                              Download submitted file
                            </a>
                          </Button>
                        </div>
                      )}

                      {status === 'Graded' && sub.feedback && (
                        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm">
                          <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                            Professor Feedback
                          </p>
                          <p className="mt-1">{sub.feedback}</p>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <Dialog
        open={Boolean(activeAssignment)}
        onOpenChange={(o) => !o && setActiveAssignment(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit: {activeAssignment?.title}</DialogTitle>
            <DialogDescription>
              Write your answer, upload a file, or provide both.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="sub-text">Text Response</Label>
              <Textarea
                id="sub-text"
                rows={5}
                placeholder="Type your response, links, or notes..."
                value={textAnswer}
                onChange={(e) => setTextAnswer(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sub-file">Upload File (optional)</Label>
              <Input
                id="sub-file"
                type="file"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveAssignment(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit Assignment'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
