import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  ClipboardList,
  FileText,
  GraduationCap,
  HelpCircle,
  LogOut,
  Menu,
  Moon,
  Sun,
  UserCircle,
  Users,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import { useTheme } from '@/contexts/ThemeContext'
import { cn, getInitials } from '@/lib/utils'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'

interface NavItem {
  to: string
  label: string
  icon: React.ComponentType<{ className?: string }>
}

const studentNav: NavItem[] = [
  { to: '/student/classes', label: 'My Classes', icon: BookOpen },
  { to: '/student/notes', label: 'Notes', icon: FileText },
  { to: '/student/assignments', label: 'Assignments', icon: ClipboardList },
  { to: '/student/quizzes', label: 'Quizzes', icon: HelpCircle },
  { to: '/student/profile', label: 'Profile', icon: UserCircle },
]

const professorNav: NavItem[] = [
  { to: '/professor/classes', label: 'My Classes', icon: BookOpen },
  { to: '/professor/notes', label: 'Notes', icon: FileText },
  { to: '/professor/assignments', label: 'Assignments', icon: ClipboardList },
  { to: '/professor/quizzes', label: 'Quizzes', icon: HelpCircle },
  { to: '/professor/students', label: 'Students', icon: Users },
]

export function DashboardLayout() {
  const { profile, signOut } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const navItems = profile?.role === 'professor' ? professorNav : studentNav

  const handleSignOut = async () => {
    try {
      await signOut()
      toast.success('Signed out')
      navigate('/auth', { replace: true })
    } catch {
      toast.error('Failed to sign out')
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <span className="text-base font-bold tracking-tight">ClassHub</span>
            <p className="text-[11px] leading-none text-muted-foreground capitalize">
              {profile?.role ?? 'Portal'} Portal
            </p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </Button>
      </div>

      <Separator />

      <nav className="flex-1 space-y-1 p-3">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
              )
            }
          >
            <item.icon className="h-4 w-4 shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <Separator />

      <div className="p-3 space-y-3">
        <div className="flex items-center gap-3 rounded-lg border bg-background/60 p-2.5">
          <Avatar className="h-9 w-9">
            <AvatarImage src={profile?.photoURL} alt={profile?.name} />
            <AvatarFallback>{getInitials(profile?.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{profile?.name}</p>
            <p className="truncate text-xs text-muted-foreground">{profile?.department}</p>
          </div>
          <Badge variant="secondary" className="capitalize text-[10px]">
            {profile?.role}
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="flex-1 justify-start gap-2"
            onClick={toggleTheme}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="flex-1 justify-start gap-2 text-destructive hover:text-destructive"
            onClick={handleSignOut}
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </Button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col border-r bg-card">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-card border-r shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-card/80 backdrop-blur-md px-4 lg:hidden">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <span className="font-bold">ClassHub</span>
          </div>
          <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
