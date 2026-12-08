import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  Check,
  Copy,
  Pencil,
  Plus,
  Trash2,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import { useUserClasses } from '@/hooks/useUserClasses'
import { createClass, deleteClass, updateClass } from '@/services/classroom'
import type { ClassRoom } from '@/types'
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

const BANNER_COLORS = [
  'from-indigo-600 to-blue-500',
  'from-emerald-600 to-teal-500',
  'from-violet-600 to-purple-500',
  'from-amber-600 to-orange-500',
  'from-rose-600 to-pink-500',
]

export function ProfessorClassesPage() {
  const { profile } = useAuth()
  const { classes, setClasses, loading } = useUserClasses()

  const [createOpen, setCreateOpen] = useState(false)
  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null)
  const [name, setName] = useState('')
  const [subject, setSubject] = useState('')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const openCreate = () => {
    setName('')
    setSubject('')
    setDescription('')
    setCreateOpen(true)
  }

  const openEdit = (cls: ClassRoom) => {
    setEditingClass(cls)
    setName(cls.name)
    setSubject(cls.subject)
    setDescription(cls.description)
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile) return
    if (!name.trim() || !subject.trim()) {
      toast.error('Class name and subject are required.')
      return
    }
    setSubmitting(true)
    try {
      const created = await createClass({ name, subject, description, professor: profile })
      setClasses((prev) => [created, ...prev])
      toast.success(`Created "${created.name}" (Code: ${created.joinCode})`)
      setCreateOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create class.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingClass) return
    setSubmitting(true)
    try {
      await updateClass(editingClass.id, { name, subject, description })
      setClasses((prev) =>
        prev.map((c) =>
          c.id === editingClass.id
            ? { ...c, name: name.trim(), subject: subject.trim(), description: description.trim() }
            : c,
        ),
      )
      toast.success('Class updated!')
      setEditingClass(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update class.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (cls: ClassRoom) => {
    if (!window.confirm(`Delete "${cls.name}"? This cannot be undone.`)) return
    try {
      await deleteClass(cls)
      setClasses((prev) => prev.filter((c) => c.id !== cls.id))
      toast.success('Class deleted.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete class.')
    }
  }

  const copyCode = async (cls: ClassRoom) => {
    await navigator.clipboard.writeText(cls.joinCode)
    setCopiedId(cls.id)
    toast.success(`Copied join code ${cls.joinCode}`)
    setTimeout(() => setCopiedId(null), 2000)
  }

  if (loading) return <PageSkeleton />

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Classes</h1>
          <p className="text-sm text-muted-foreground">
            Create and manage your courses, and share join codes with students.
          </p>
        </div>

        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Create Class
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create a New Class</DialogTitle>
              <DialogDescription>
                A unique 6-character join code will be generated automatically.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="class-name">Class Name</Label>
                <Input
                  id="class-name"
                  placeholder="Data Structures & Algorithms"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="class-subject">Subject Code / Topic</Label>
                <Input
                  id="class-subject"
                  placeholder="CS-201"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="class-desc">Description</Label>
                <Textarea
                  id="class-desc"
                  placeholder="Course overview, schedule, and expectations..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create Class'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Edit Class Dialog */}
      <Dialog open={Boolean(editingClass)} onOpenChange={(o) => !o && setEditingClass(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Class</DialogTitle>
            <DialogDescription>Update your class details.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-class-name">Class Name</Label>
              <Input
                id="edit-class-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-class-subject">Subject</Label>
              <Input
                id="edit-class-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-class-desc">Description</Label>
              <Textarea
                id="edit-class-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingClass(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Saving...' : 'Save Changes'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {classes.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No classes created yet"
          description="Create your first class to generate a join code and start sharing notes, assignments, and quizzes."
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Create your first class
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {classes.map((cls, idx) => (
            <Card key={cls.id} className="overflow-hidden flex flex-col">
              <div
                className={`h-24 bg-gradient-to-r ${BANNER_COLORS[idx % BANNER_COLORS.length]} p-5 text-white flex flex-col justify-between`}
              >
                <div className="flex items-start justify-between gap-2">
                  <Badge className="bg-white/20 text-white hover:bg-white/25 border-0">
                    {cls.subject}
                  </Badge>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-white hover:bg-white/20 hover:text-white"
                      onClick={() => openEdit(cls)}
                      aria-label="Edit class"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-white hover:bg-white/20 hover:text-white"
                      onClick={() => handleDelete(cls)}
                      aria-label="Delete class"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <h3 className="text-lg font-bold truncate">{cls.name}</h3>
              </div>

              <CardHeader className="pb-3">
                <CardDescription className="line-clamp-2 min-h-[2.5rem]">
                  {cls.description || 'No description provided.'}
                </CardDescription>
              </CardHeader>

              <CardContent className="flex-1">
                <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
                      Join Code
                    </p>
                    <p className="font-mono text-base font-bold tracking-widest">{cls.joinCode}</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => copyCode(cls)}
                    className="gap-1.5"
                  >
                    {copiedId === cls.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>

              <CardFooter className="flex items-center justify-between border-t bg-muted/20 pt-3 pb-3 gap-2">
                <Button variant="ghost" size="sm" asChild>
                  <Link to={`/professor/notes?classId=${cls.id}`}>Notes</Link>
                </Button>
                <Button variant="ghost" size="sm" asChild>
                  <Link to={`/professor/assignments?classId=${cls.id}`}>Assignments</Link>
                </Button>
                <Button variant="ghost" size="sm" asChild>
                  <Link to={`/professor/students?classId=${cls.id}`}>
                    <Users className="h-3.5 w-3.5" />
                    Roster
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
