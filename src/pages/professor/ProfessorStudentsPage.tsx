import { useEffect, useMemo, useState } from 'react'
import { BookOpen, Download, Search, Users } from 'lucide-react'
import { toast } from 'sonner'
import { useUserClasses } from '@/hooks/useUserClasses'
import { useSelectedClassId } from '@/hooks/useSelectedClassId'
import {
  getAssignmentSubmissions,
  getClassAssignments,
  getClassQuizzes,
  getClassStudents,
  getQuizAttempts,
} from '@/services/classroom'
import { getInitials } from '@/lib/utils'
import type { Assignment, EnrolledStudent, Quiz } from '@/types'
import { ClassSelector } from '@/components/common/ClassSelector'
import { EmptyState } from '@/components/common/EmptyState'
import { PageSkeleton } from '@/components/common/PageSkeleton'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

interface StudentRow extends EnrolledStudent {
  submittedCount: number
  totalAssignments: number
  completionPct: number
  quizScoresLabel: string
  quizTotalEarned: number
  quizTotalPossible: number
}

function escapeCsvCell(value: string | number): string {
  const str = String(value)
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function ProfessorStudentsPage() {
  const { classes, loading: classesLoading } = useUserClasses()
  const [selectedClassId, setSelectedClassId] = useSelectedClassId(classes)

  const [students, setStudents] = useState<EnrolledStudent[]>([])
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [submittedByStudent, setSubmittedByStudent] = useState<Record<string, number>>({})
  const [quizResultsByStudent, setQuizResultsByStudent] = useState<
    Record<string, { summary: string[]; earned: number; possible: number }>
  >({})
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')

  useEffect(() => {
    if (!selectedClassId) return
    let cancelled = false
    setLoading(true)

    Promise.all([
      getClassStudents(selectedClassId),
      getClassAssignments(selectedClassId),
      getClassQuizzes(selectedClassId),
    ])
      .then(async ([studentList, assignmentList, quizList]) => {
        if (cancelled) return
        setStudents(studentList)
        setAssignments(assignmentList)
        setQuizzes(quizList)

        const [allSubs, allAttempts] = await Promise.all([
          Promise.all(
            assignmentList.map((a) => getAssignmentSubmissions(selectedClassId, a.id)),
          ),
          Promise.all(
            quizList.map((q) => getQuizAttempts(selectedClassId, q.id)),
          ),
        ])
        if (cancelled) return

        const subCounts: Record<string, number> = {}
        for (const subGroup of allSubs) {
          for (const s of subGroup) {
            subCounts[s.studentId] = (subCounts[s.studentId] ?? 0) + 1
          }
        }
        setSubmittedByStudent(subCounts)

        const quizMap: Record<string, { summary: string[]; earned: number; possible: number }> = {}
        quizList.forEach((quiz, qIdx) => {
          const attemptsForQuiz = allAttempts[qIdx] ?? []
          for (const att of attemptsForQuiz) {
            if (!quizMap[att.studentId]) {
              quizMap[att.studentId] = { summary: [], earned: 0, possible: 0 }
            }
            const score = att.score ?? 0
            quizMap[att.studentId].summary.push(`${quiz.title}: ${score}/${att.maxScore}`)
            quizMap[att.studentId].earned += score
            quizMap[att.studentId].possible += att.maxScore
          }
        })
        setQuizResultsByStudent(quizMap)
      })
      .catch(() => {
        if (!cancelled) toast.error('Failed to load class roster.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [selectedClassId])

  const rows: StudentRow[] = useMemo(() => {
    const totalAssignments = assignments.length
    return students.map((st) => {
      const submittedCount = submittedByStudent[st.uid] ?? 0
      const completionPct =
        totalAssignments > 0 ? Math.round((submittedCount / totalAssignments) * 100) : 0
      const qData = quizResultsByStudent[st.uid]
      return {
        ...st,
        submittedCount,
        totalAssignments,
        completionPct,
        quizScoresLabel: qData && qData.summary.length > 0 ? qData.summary.join('; ') : 'No attempts',
        quizTotalEarned: qData?.earned ?? 0,
        quizTotalPossible: qData?.possible ?? 0,
      }
    })
  }, [students, assignments.length, submittedByStudent, quizResultsByStudent])

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return rows
    return rows.filter(
      (r) =>
        r.name.toLowerCase().includes(term) ||
        r.email.toLowerCase().includes(term) ||
        (r.rollNumber ?? '').toLowerCase().includes(term) ||
        r.department.toLowerCase().includes(term),
    )
  }, [rows, search])

  const exportCsv = () => {
    const activeClass = classes.find((c) => c.id === selectedClassId)
    const header = [
      'Name',
      'Email',
      'Roll Number',
      'Department',
      'Assignments Submitted',
      'Total Assignments',
      'Assignment Completion %',
      'Quiz Scores',
    ]
    const csvLines = [
      header.map(escapeCsvCell).join(','),
      ...filteredRows.map((r) =>
        [
          r.name,
          r.email,
          r.rollNumber || '',
          r.department,
          r.submittedCount,
          r.totalAssignments,
          `${r.completionPct}%`,
          r.quizScoresLabel,
        ]
          .map(escapeCsvCell)
          .join(','),
      ),
    ]

    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    const slug = (activeClass?.name ?? 'class').toLowerCase().replace(/[^a-z0-9]+/g, '-')
    link.download = `${slug}-students.csv`
    link.click()
    URL.revokeObjectURL(url)
    toast.success('Exported student roster CSV.')
  }

  if (classesLoading) return <PageSkeleton />

  if (classes.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No classes yet"
        description="Create a class and share the join code with your students."
      />
    )
  }

  const avgCompletion =
    rows.length > 0
      ? Math.round(rows.reduce((sum, r) => sum + r.completionPct, 0) / rows.length)
      : 0

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Students Roster</h1>
          <p className="text-sm text-muted-foreground">
            Track enrollment, assignment completion, and quiz scores per class.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <ClassSelector
            classes={classes}
            value={selectedClassId}
            onChange={setSelectedClassId}
          />
          <Button variant="outline" onClick={exportCsv} disabled={filteredRows.length === 0}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Enrolled Students
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{students.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Avg. Assignment Completion
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{avgCompletion}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Quizzes Published
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{quizzes.length}</p>
          </CardContent>
        </Card>
      </div>

      {loading ? (
        <PageSkeleton />
      ) : students.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No students enrolled yet"
          description="Share your class's 6-character join code so students can enroll."
        />
      ) : (
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="text-base">
                Enrolled Students ({filteredRows.length})
              </CardTitle>
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search name, email, roll no..."
                  className="pl-8"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
          </CardHeader>

          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Roll Number</TableHead>
                  <TableHead>Assignment Completion</TableHead>
                  <TableHead>Quiz Scores</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      No students match "{search}".
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredRows.map((row) => (
                    <TableRow key={row.uid}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={row.photoURL} alt={row.name} />
                            <AvatarFallback className="text-xs">
                              {getInitials(row.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium leading-none">{row.name}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {row.department}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{row.email}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{row.rollNumber || '—'}</Badge>
                      </TableCell>
                      <TableCell className="min-w-[170px]">
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span>{row.completionPct}%</span>
                            <span className="text-muted-foreground">
                              {row.submittedCount}/{row.totalAssignments}
                            </span>
                          </div>
                          <Progress value={row.completionPct} className="h-1.5" />
                        </div>
                      </TableCell>
                      <TableCell className="max-w-xs text-xs">
                        {row.quizTotalPossible > 0 ? (
                          <div className="space-y-1">
                            <Badge variant="secondary">
                              Total: {row.quizTotalEarned}/{row.quizTotalPossible}
                            </Badge>
                            <p className="text-muted-foreground truncate" title={row.quizScoresLabel}>
                              {row.quizScoresLabel}
                            </p>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">No attempts</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
