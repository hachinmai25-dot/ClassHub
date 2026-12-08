import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { PageSkeleton } from '@/components/common/PageSkeleton'
import type { UserRole } from '@/types'

interface ProtectedRouteProps {
  allowedRole: UserRole
}

export function ProtectedRoute({ allowedRole }: ProtectedRouteProps) {
  const { user, profile, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen p-6 md:p-10">
        <PageSkeleton />
      </div>
    )
  }

  if (!user || !profile) {
    return <Navigate to="/auth" replace />
  }

  if (profile.role !== allowedRole) {
    const redirectTo = profile.role === 'professor' ? '/professor/classes' : '/student/classes'
    return <Navigate to={redirectTo} replace />
  }

  return <Outlet />
}
