import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, ClipboardList, FileText, HelpCircle, Plus, Users } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import { useUserClasses } from '@/hooks/useUserClasses'
import { joinClassByCode } from '@/services/classroom'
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

const BANNER_COLORS = [
  'from-indigo-600 to-blue-500',
  'from-emerald-600 to-teal-500',
  'from-violet-600 to-purple-500',
  'from-amber-600 to-orange-500',
  'from-rose-600 to-pink-500',
]

export function StudentClassesPage() {
  const { profile } = useAuth()
  const { classes, setClasses, loading } = useUserClasses()
  const [joinOpen, setJoinOpen] = useState(false)
  const [joinCode, setJoinCode] = useState('')
  const [joining, setJoining] = useState(false)

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile) return
    setJoining(true)
    try {
      const joined = await joinClassByCode(joinCode, profile)
      setClasses((prev) => [joined, ...prev])
      toast.success(`Enrolled in ${joined.name}!`)
      setJoinCode('')
      setJoinOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to join class.')
    } finally {
      setJoining(false)
    }
  }

  if (loading) return <PageSkeleton />

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Classes</h1>
          <p className="text-sm text-muted-foreground">
            Access your enrolled courses or join a new class with a 6-character code.
          </p>
        </div>

        <Dialog open={joinOpen} onOpenChange={setJoinOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4" />
              Join Class
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Join a Class</DialogTitle>
              <DialogDescription>
                Ask your professor for the 6-character class join code and enter it below.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleJoin} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="join-code-input">Join Code</Label>
                <Input
                  id="join-code-input"
                  placeholder="e.g. A7K9P2"
                  maxLength={6}
                  className="font-mono uppercase tracking-widest text-center text-lg"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  required
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setJoinOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={joining || joinCode.trim().length !== 6}>
                  {joining ? 'Joining...' : 'Join Class'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {classes.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No classes yet"
          description="You haven't joined any classes yet. Use a 6-character join code from your professor to get started."
          action={
            <Button onClick={() => setJoinOpen(true)}>
              <Plus className="h-4 w-4" />
              Join your first class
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
                  <span className="text-xs font-mono bg-black/20 px-2 py-0.5 rounded">
                    {cls.joinCode}
                  </span>
                </div>
                <h3 className="text-lg font-bold truncate">{cls.name}</h3>
              </div>

              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-1.5 text-muted-foreground">
                  <Users className="h-3.5 w-3.5" />
                  Prof. {cls.professorName || 'Instructor'}
                </CardTitle>
                <CardDescription className="line-clamp-2 min-h-[2.5rem]">
                  {cls.description || 'No description provided.'}
                </CardDescription>
              </CardHeader>

              <CardContent className="flex-1" />

              <CardFooter className="grid grid-cols-3 gap-2 border-t bg-muted/30 pt-3 pb-3">
                <Button variant="ghost" size="sm" asChild>
                  <Link to={`/student/notes?classId=${cls.id}`}>
                    <FileText className="h-3.5 w-3.5" />
                    Notes
                  </Link>
                </Button>
                <Button variant="ghost" size="sm" asChild>
                  <Link to={`/student/assignments?classId=${cls.id}`}>
                    <ClipboardList className="h-3.5 w-3.5" />
                    Work
                  </Link>
                </Button>
                <Button variant="ghost" size="sm" asChild>
                  <Link to={`/student/quizzes?classId=${cls.id}`}>
                    <HelpCircle className="h-3.5 w-3.5" />
                    Quizzes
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
