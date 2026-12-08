import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { BookOpen, GraduationCap, Moon, Sun, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import { useTheme } from '@/contexts/ThemeContext'
import { isFirebaseConfigured } from '@/lib/firebase'
import type { UserRole } from '@/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

export function AuthPage() {
  const { user, profile, loading, signIn, signUp } = useAuth()
  const { theme, toggleTheme } = useTheme()

  const [tab, setTab] = useState<'login' | 'signup'>('login')
  const [submitting, setSubmitting] = useState(false)

  // Login state
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')

  // Signup state
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<UserRole>('student')
  const [department, setDepartment] = useState('')
  const [rollNumber, setRollNumber] = useState('')

  if (!loading && user && profile) {
    return (
      <Navigate
        to={profile.role === 'professor' ? '/professor/classes' : '/student/classes'}
        replace
      />
    )
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!loginEmail.trim() || !loginPassword) {
      toast.error('Please enter your email and password.')
      return
    }
    setSubmitting(true)
    try {
      const userProfile = await signIn(loginEmail, loginPassword)
      if (!userProfile) {
        toast.error('User profile not found in Firestore.')
        return
      }
      toast.success(`Welcome back, ${userProfile.name}!`)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to sign in.'
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !email.trim() || !password || !department.trim()) {
      toast.error('Please fill in all required fields.')
      return
    }
    if (role === 'student' && !rollNumber.trim()) {
      toast.error('Roll number is required for students.')
      return
    }
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters.')
      return
    }
    setSubmitting(true)
    try {
      await signUp({
        name,
        email,
        password,
        role,
        department,
        rollNumber: role === 'student' ? rollNumber : undefined,
      })
      toast.success('Account created! Welcome to ClassHub.')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create account.'
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-between bg-gradient-to-br from-background via-background to-primary/5 px-4 py-6">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-tight">ClassHub</span>
        </div>
        <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
      </header>

      <main className="mx-auto my-8 grid w-full max-w-5xl items-center gap-10 lg:grid-cols-2">
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-xs">
            <BookOpen className="h-3.5 w-3.5 text-primary" />
            <span>Simplified Digital Classroom</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
            Teach, learn, and track progress in one hub.
          </h1>
          <p className="text-base text-muted-foreground leading-relaxed">
            ClassHub brings lecture notes, assignments, timed MCQ quizzes, and class rosters together for professors and students—powered by Firebase.
          </p>
          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="rounded-xl border bg-card p-4">
              <p className="text-sm font-semibold">For Professors</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Create classes with 6-character join codes, upload notes, grade assignments, build timed quizzes, and export student analytics.
              </p>
            </div>
            <div className="rounded-xl border bg-card p-4">
              <p className="text-sm font-semibold">For Students</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Join classes instantly, download study materials, submit work, and take auto-graded quizzes with live feedback.
              </p>
            </div>
          </div>
        </div>

        <Card className="w-full shadow-md">
          <CardHeader>
            <CardTitle>{tab === 'login' ? 'Sign in to ClassHub' : 'Create your account'}</CardTitle>
            <CardDescription>
              {tab === 'login'
                ? 'Enter your credentials to access your dashboard.'
                : 'Choose your role and set up your ClassHub profile.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!isFirebaseConfigured && (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">Firebase environment variables not configured</p>
                  <p className="mt-0.5">
                    Copy <code className="font-mono">.env.example</code> to{' '}
                    <code className="font-mono">.env</code> and fill in your Firebase project keys.
                  </p>
                </div>
              </div>
            )}

            <Tabs value={tab} onValueChange={(v) => setTab(v as 'login' | 'signup')}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login">Login</TabsTrigger>
                <TabsTrigger value="signup">Sign Up</TabsTrigger>
              </TabsList>

              <TabsContent value="login">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="login-email">Email</Label>
                    <Input
                      id="login-email"
                      type="email"
                      placeholder="you@university.edu"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="login-password">Password</Label>
                    <Input
                      id="login-password"
                      type="password"
                      placeholder="••••••••"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      required
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? 'Signing in...' : 'Sign In'}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="signup">
                <form onSubmit={handleSignup} className="space-y-3.5">
                  <div className="space-y-1.5">
                    <Label>I am a</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['student', 'professor'] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setRole(r)}
                          className={`rounded-lg border px-3 py-2 text-sm font-medium capitalize transition-colors cursor-pointer ${
                            role === r
                              ? 'border-primary bg-primary/10 text-primary'
                              : 'border-input bg-background text-muted-foreground hover:bg-accent'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="signup-name">Full Name</Label>
                    <Input
                      id="signup-name"
                      placeholder="Alex Morgan"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="signup-dept">Department</Label>
                      <Input
                        id="signup-dept"
                        placeholder="Computer Science"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        required
                      />
                    </div>
                    {role === 'student' && (
                      <div className="space-y-1.5">
                        <Label htmlFor="signup-roll">Roll Number</Label>
                        <Input
                          id="signup-roll"
                          placeholder="CS2026-042"
                          value={rollNumber}
                          onChange={(e) => setRollNumber(e.target.value)}
                          required
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="signup-email">Email</Label>
                    <Input
                      id="signup-email"
                      type="email"
                      placeholder="you@university.edu"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="signup-password">Password</Label>
                    <Input
                      id="signup-password"
                      type="password"
                      placeholder="Minimum 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>

                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? 'Creating account...' : `Create ${role} account`}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </main>

      <footer className="mx-auto w-full max-w-5xl text-center text-xs text-muted-foreground">
        ClassHub • Built with React, TypeScript, Tailwind CSS, shadcn/ui & Firebase
      </footer>
    </div>
  )
}
