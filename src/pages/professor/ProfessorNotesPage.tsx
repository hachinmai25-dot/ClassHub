import { useEffect, useState } from 'react'
import { BookOpen, Download, FileText, Pencil, Plus, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import { useUserClasses } from '@/hooks/useUserClasses'
import { useSelectedClassId } from '@/hooks/useSelectedClassId'
import {
  deleteClassNote,
  getClassNotes,
  updateClassNote,
  uploadClassNote,
} from '@/services/classroom'
import { formatDateTime } from '@/lib/utils'
import type { ClassNote } from '@/types'
import { ClassSelector } from '@/components/common/ClassSelector'
import { EmptyState } from '@/components/common/EmptyState'
import { PageSkeleton } from '@/components/common/PageSkeleton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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

const ACCEPTED_TYPES = '.pdf,.ppt,.pptx,.doc,.docx'

export function ProfessorNotesPage() {
  const { profile } = useAuth()
  const { classes, loading: classesLoading } = useUserClasses()
  const [selectedClassId, setSelectedClassId] = useSelectedClassId(classes)

  const [notes, setNotes] = useState<ClassNote[]>([])
  const [notesLoading, setNotesLoading] = useState(false)

  const [uploadOpen, setUploadOpen] = useState(false)
  const [editingNote, setEditingNote] = useState<ClassNote | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!selectedClassId) return
    let cancelled = false
    setNotesLoading(true)
    getClassNotes(selectedClassId)
      .then((data) => {
        if (!cancelled) setNotes(data)
      })
      .catch(() => {
        if (!cancelled) toast.error('Failed to load notes.')
      })
      .finally(() => {
        if (!cancelled) setNotesLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedClassId])

  const openUpload = () => {
    setTitle('')
    setDescription('')
    setFile(null)
    setUploadOpen(true)
  }

  const openEdit = (note: ClassNote) => {
    setEditingNote(note)
    setTitle(note.title)
    setDescription(note.description)
    setFile(null)
  }

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile || !selectedClassId || !file) {
      toast.error('Please select a file to upload.')
      return
    }
    setSaving(true)
    try {
      const created = await uploadClassNote({
        classId: selectedClassId,
        title,
        description,
        file,
        uploadedBy: profile.uid,
      })
      setNotes((prev) => [created, ...prev])
      toast.success('Note uploaded!')
      setUploadOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to upload note.')
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingNote || !selectedClassId) return
    setSaving(true)
    try {
      await updateClassNote({
        classId: selectedClassId,
        noteId: editingNote.id,
        title,
        description,
        newFile: file,
        oldFilePath: editingNote.filePath,
      })
      const refreshed = await getClassNotes(selectedClassId)
      setNotes(refreshed)
      toast.success('Note updated!')
      setEditingNote(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update note.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (note: ClassNote) => {
    if (!selectedClassId || !window.confirm(`Delete "${note.title}"?`)) return
    try {
      await deleteClassNote(selectedClassId, note)
      setNotes((prev) => prev.filter((n) => n.id !== note.id))
      toast.success('Note deleted.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete note.')
    }
  }

  if (classesLoading) return <PageSkeleton />

  if (classes.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No classes yet"
        description="Create a class before uploading lecture notes."
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Manage Notes</h1>
          <p className="text-sm text-muted-foreground">
            Upload PDF, PPT, or DOC lecture materials for your students.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <ClassSelector
            classes={classes}
            value={selectedClassId}
            onChange={setSelectedClassId}
          />
          <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
            <DialogTrigger asChild>
              <Button onClick={openUpload}>
                <Plus className="h-4 w-4" />
                Upload Note
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Upload Lecture Note</DialogTitle>
                <DialogDescription>
                  Supported formats: PDF, PPT, PPTX, DOC, DOCX.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleUpload} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="note-title">Title</Label>
                  <Input
                    id="note-title"
                    placeholder="Week 3 — Trees & Graphs"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="note-desc">Description</Label>
                  <Textarea
                    id="note-desc"
                    placeholder="Key concepts and reading guide..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="note-file">Document File</Label>
                  <Input
                    id="note-file"
                    type="file"
                    accept={ACCEPTED_TYPES}
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    required
                  />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setUploadOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    <Upload className="h-4 w-4" />
                    {saving ? 'Uploading...' : 'Upload'}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Edit Note Dialog */}
      <Dialog open={Boolean(editingNote)} onOpenChange={(o) => !o && setEditingNote(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Note</DialogTitle>
            <DialogDescription>
              Update metadata or optionally replace the attached file.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEdit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-note-title">Title</Label>
              <Input
                id="edit-note-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-note-desc">Description</Label>
              <Textarea
                id="edit-note-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-note-file">Replace File (optional)</Label>
              <Input
                id="edit-note-file"
                type="file"
                accept={ACCEPTED_TYPES}
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingNote(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {notesLoading ? (
        <PageSkeleton />
      ) : notes.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No notes in this class"
          description="Upload slides, PDF handouts, or study guides for your students."
          action={
            <Button onClick={openUpload}>
              <Plus className="h-4 w-4" />
              Upload first note
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {notes.map((note) => (
            <Card key={note.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{note.title}</CardTitle>
                    <CardDescription>{formatDateTime(note.uploadedAt)}</CardDescription>
                  </div>
                  <div className="flex items-center gap-1">
                    <Badge variant="secondary">
                      {note.fileName.split('.').pop()?.toUpperCase() || 'FILE'}
                    </Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEdit(note)}
                      aria-label="Edit note"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:text-destructive"
                      onClick={() => handleDelete(note)}
                      aria-label="Delete note"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {note.description && (
                  <p className="text-sm text-muted-foreground">{note.description}</p>
                )}
                <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/40 px-3 py-2">
                  <span className="truncate text-sm font-medium">{note.fileName}</span>
                  <Button variant="outline" size="sm" asChild>
                    <a href={note.fileUrl} target="_blank" rel="noopener noreferrer">
                      <Download className="h-4 w-4" />
                      View
                    </a>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
