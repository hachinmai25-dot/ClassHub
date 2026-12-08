import { useEffect, useState } from 'react'
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  Paperclip,
  Plus,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import { useUserClasses } from '@/hooks/useUserClasses'
import { useSelectedClassId } from '@/hooks/useSelectedClassId'
import {
  createAssignment,
  deleteAssignment,
  getAssignmentSubmissions,
  getClassAssignments,
  gradeAssignmentSubmission,
} from '@/services/classroom'
import { formatDateTime } from '@/lib/utils'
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
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

export function ProfessorAssignmentsPage() {
  const { profile } = useAuth()
  const { classes, loading: classesLoading } = useUserClasses()
  const [selectedClassId, setSelectedClassId] = useSelectedClassId(classes)

  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [loading, setLoading] = useState(false)

  // Create form
  const [createOpen, setCreateOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [maxMarks, setMaxMarks] = useState('100')
  const [attachment, setAttachment] = useState<File | null>(null)
  const [creating, setCreating] = useState(false)

  // Submissions viewer & grading
  const [viewingAssignment, setViewingAssignment] = useState<Assignment | null>(null)
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([])
  const [subsLoading, setSubsLoading] = useState(false)
  const [gradingDrafts, setGradingDrafts] = useState<
    Record<string, { marks: string; feedback: string }>
  >({})
  const [savingGradeId, setSavingGradeId] = useState<string | null>(null)

  useEffect(() => {
    if (!selectedClassId) return
    let cancelled = false
    setLoading(true)
    getClassAssignments(selectedClassId)
      .then((list) => {
        if (!cancelled) setAssignments(list)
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
  }, [selectedClassId])

  const openCreate = () => {
    setTitle('')
    setDescription('')
    setDueDate('')
    setMaxMarks('100')
    setAttachment(null)
    setCreateOpen(true)
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile || !selectedClassId) return
    const parsedMarks = Number(maxMarks)
    const parsedDate = new Date(dueDate)
    if (!title.trim() || Number.isNaN(parsedDate.getTime()) || Number.isNaN(parsedMarks) || parsedMarks <= 0) {
      toast.error('Please enter valid assignment details, due date, and max marks.')
      return
    }
    setCreating(true)
    try {
      const created = await createAssignment({
        classId: selectedClassId,
        title,
        description,
        dueDate: parsedDate,
        maxMarks: parsedMarks,
        attachment,
        createdBy: profile.uid,
      })
      setAssignments((prev) => [created, ...prev])
      toast.success('Assignment created!')
      setCreateOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create assignment.')
    } finally {
      setCreating(false)
    }
  }

  const handleDelete = async (assignment: Assignment) => {
    if (!selectedClassId || !window.confirm(`Delete "${assignment.title}"?`)) return
    try {
      await deleteAssignment(selectedClassId, assignment)
      setAssignments((prev) => prev.filter((a) => a.id !== assignment.id))
      toast.success('Assignment deleted.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete assignment.')
    }
  }

  const openSubmissions = async (assignment: Assignment) => {
    if (!selectedClassId) return
    setViewingAssignment(assignment)
    setSubsLoading(true)
    try {
      const list = await getAssignmentSubmissions(selectedClassId, assignment.id)
      setSubmissions(list)
      const drafts: Record<string, { marks: string; feedback: string }> = {}
      for (const s of list) {
        drafts[s.studentId] = {
          marks: s.marks !== null && s.marks !== undefined ? String(s.marks) : '',
          feedback: s.feedback ?? '',
        }
      }
      setGradingDrafts(drafts)
    } catch {
      toast.error('Failed to load submissions.')
    } finally {
      setSubsLoading(false)
    }
  }

  const handleGrade = async (sub: AssignmentSubmission) => {
    if (!selectedClassId || !viewingAssignment) return
    const draft = gradingDrafts[sub.studentId]
    const marksNum = Number(draft?.marks)
    if (
      draft?.marks === '' ||
      Number.isNaN(marksNum) ||
      marksNum < 0 ||
      marksNum > viewingAssignment.maxMarks
    ) {
      toast.error(`Marks must be between 0 and ${viewingAssignment.maxMarks}.`)
      return
    }
    setSavingGradeId(sub.studentId)
    try {
      await gradeAssignmentSubmission({
        classId: selectedClassId,
        assignmentId: viewingAssignment.id,
        studentId: sub.studentId,
        marks: marksNum,
        feedback: draft.feedback,
      })
      setSubmissions((prev) =>
        prev.map((item) =>
          item.studentId === sub.studentId
            ? { ...item, marks: marksNum, feedback: draft.feedback }
            : item,
        ),
      )
      toast.success(`Graded ${sub.studentName}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save grade.')
    } finally {
      setSavingGradeId(null)
    }
  }

  if (classesLoading) return <PageSkeleton />

  if (classes.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No classes yet"
        description="Create a class before posting assignments."
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Assignments</h1>
          <p className="text-sm text-muted-foreground">
            Create assignments, review student submissions, and provide marks and feedback.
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
                New Assignment
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Assignment</DialogTitle>
                <DialogDescription>
                  Publish a new assignment for enrolled students.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="assign-title">Title</Label>
                  <Input
                    id="assign-title"
                    placeholder="Assignment 1 — Binary Search Trees"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="assign-desc">Instructions / Description</Label>
                  <Textarea
                    id="assign-desc"
                    rows={4}
                    placeholder="Detailed prompt and submission guidelines..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="assign-due">Due Date & Time</Label>
                    <Input
                      id="assign-due"
                      type="datetime-local"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="assign-marks">Max Marks</Label>
                    <Input
                      id="assign-marks"
                      type="number"
                      min={1}
                      value={maxMarks}
                      onChange={(e) => setMaxMarks(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="assign-file">Optional Attachment</Label>
                  <Input
                    id="assign-file"
                    type="file"
                    onChange={(e) => setAttachment(e.target.files?.[0] ?? null)}
                  />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={creating}>
                    {creating ? 'Creating...' : 'Create Assignment'}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {loading ? (
        <PageSkeleton />
      ) : assignments.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No assignments posted"
          description="Create an assignment with a due date and maximum marks."
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Create first assignment
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {assignments.map((assignment) => (
            <Card key={assignment.id}>
              <CardHeader>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <CardTitle className="text-lg">{assignment.title}</CardTitle>
                    <CardDescription className="flex flex-wrap items-center gap-4">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        Due: {formatDateTime(assignment.dueDate)}
                      </span>
                      <Badge variant="secondary">Max Marks: {assignment.maxMarks}</Badge>
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" onClick={() => openSubmissions(assignment)}>
                      <Eye className="h-4 w-4" />
                      View Submissions
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:text-destructive"
                      onClick={() => handleDelete(assignment)}
                      aria-label="Delete assignment"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground whitespace-pre-line">
                  {assignment.description}
                </p>
                {assignment.attachmentUrl && (
                  <div className="inline-flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-1.5 text-sm">
                    <Paperclip className="h-3.5 w-3.5 text-muted-foreground" />
                    <a
                      href={assignment.attachmentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      {assignment.attachmentName || 'Download Attachment'}
                    </a>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Submissions & Grading Dialog */}
      <Dialog
        open={Boolean(viewingAssignment)}
        onOpenChange={(o) => !o && setViewingAssignment(null)}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Submissions — {viewingAssignment?.title}</DialogTitle>
            <DialogDescription>
              Max Marks: {viewingAssignment?.maxMarks}. Review work and enter grades below.
            </DialogDescription>
          </DialogHeader>

          {subsLoading ? (
            <PageSkeleton />
          ) : submissions.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No submissions yet"
              description="No students have submitted work for this assignment yet."
            />
          ) : (
            <div className="space-y-4">
              {submissions.map((sub) => {
                const draft = gradingDrafts[sub.studentId] ?? { marks: '', feedback: '' }
                const isGraded = sub.marks !== null && sub.marks !== undefined

                return (
                  <Card key={sub.studentId}>
                    <CardHeader className="pb-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <CardTitle className="text-base">{sub.studentName}</CardTitle>
                          <CardDescription>
                            {sub.rollNumber ? `${sub.rollNumber} • ` : ''}
                            {sub.studentEmail} • Submitted {formatDateTime(sub.submittedAt)}
                          </CardDescription>
                        </div>
                        <Badge variant={isGraded ? 'success' : 'secondary'}>
                          {isGraded ? `Graded: ${sub.marks}/${viewingAssignment?.maxMarks}` : 'Needs Grading'}
                        </Badge>
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-3">
                      {sub.text && (
                        <div className="rounded-lg border bg-muted/40 p-3 text-sm whitespace-pre-line">
                          {sub.text}
                        </div>
                      )}

                      {sub.fileUrl && (
                        <Button variant="outline" size="sm" asChild>
                          <a href={sub.fileUrl} target="_blank" rel="noopener noreferrer">
                            <Download className="h-4 w-4" />
                            Download {sub.fileName || 'Submission'}
                          </a>
                        </Button>
                      )}

                      <div className="grid gap-3 pt-2 sm:grid-cols-[120px_1fr_auto] sm:items-end">
                        <div className="space-y-1">
                          <Label>Marks</Label>
                          <Input
                            type="number"
                            min={0}
                            max={viewingAssignment?.maxMarks}
                            value={draft.marks}
                            onChange={(e) =>
                              setGradingDrafts((prev) => ({
                                ...prev,
                                [sub.studentId]: { ...draft, marks: e.target.value },
                              }))
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <Label>Feedback</Label>
                          <Input
                            placeholder="Well done, clean implementation..."
                            value={draft.feedback}
                            onChange={(e) =>
                              setGradingDrafts((prev) => ({
                                ...prev,
                                [sub.studentId]: { ...draft, feedback: e.target.value },
                              }))
                            }
                          />
                        </div>
                        <Button
                          onClick={() => handleGrade(sub)}
                          disabled={savingGradeId === sub.studentId}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          {savingGradeId === sub.studentId ? 'Saving...' : 'Save Grade'}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
