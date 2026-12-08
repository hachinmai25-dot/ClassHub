import { useEffect, useState } from 'react'
import { Download, FileText, BookOpen } from 'lucide-react'
import { toast } from 'sonner'
import { useUserClasses } from '@/hooks/useUserClasses'
import { useSelectedClassId } from '@/hooks/useSelectedClassId'
import { getClassNotes } from '@/services/classroom'
import { formatDateTime } from '@/lib/utils'
import type { ClassNote } from '@/types'
import { ClassSelector } from '@/components/common/ClassSelector'
import { EmptyState } from '@/components/common/EmptyState'
import { PageSkeleton } from '@/components/common/PageSkeleton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

function formatFileSize(bytes?: number): string {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function StudentNotesPage() {
  const { classes, loading: classesLoading } = useUserClasses()
  const [selectedClassId, setSelectedClassId] = useSelectedClassId(classes)
  const [notes, setNotes] = useState<ClassNote[]>([])
  const [notesLoading, setNotesLoading] = useState(false)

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

  if (classesLoading) return <PageSkeleton />

  if (classes.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No enrolled classes"
        description="Join a class first to view and download lecture notes."
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Lecture Notes</h1>
          <p className="text-sm text-muted-foreground">
            Browse and download course materials shared by your professor.
          </p>
        </div>
        <ClassSelector
          classes={classes}
          value={selectedClassId}
          onChange={setSelectedClassId}
        />
      </div>

      {notesLoading ? (
        <PageSkeleton />
      ) : notes.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No notes uploaded yet"
          description="Your professor hasn't uploaded any study materials for this class yet."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {notes.map((note) => (
            <Card key={note.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <CardTitle className="text-base">{note.title}</CardTitle>
                    <CardDescription>
                      Uploaded {formatDateTime(note.uploadedAt)}
                    </CardDescription>
                  </div>
                  <Badge variant="secondary" className="shrink-0">
                    {note.fileName.split('.').pop()?.toUpperCase() || 'FILE'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {note.description && (
                  <p className="text-sm text-muted-foreground">{note.description}</p>
                )}
                <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/40 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{note.fileName}</p>
                    {note.fileSize ? (
                      <p className="text-xs text-muted-foreground">
                        {formatFileSize(note.fileSize)}
                      </p>
                    ) : null}
                  </div>
                  <Button size="sm" asChild>
                    <a href={note.fileUrl} target="_blank" rel="noopener noreferrer" download={note.fileName}>
                      <Download className="h-4 w-4" />
                      Download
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
