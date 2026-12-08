import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AuthProvider, useAuth } from '@/contexts/AuthContext'
import { ThemeProvider } from '@/contexts/ThemeContext'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { PageSkeleton } from '@/components/common/PageSkeleton'
import { AuthPage } from '@/pages/AuthPage'
import { StudentClassesPage } from '@/pages/student/StudentClassesPage'
import { StudentNotesPage } from '@/pages/student/StudentNotesPage'
import { StudentAssignmentsPage } from '@/pages/student/StudentAssignmentsPage'
import { StudentQuizzesPage } from '@/pages/student/StudentQuizzesPage'
import { ProfilePage } from '@/pages/student/ProfilePage'
import { ProfessorClassesPage } from '@/pages/professor/ProfessorClassesPage'
import { ProfessorNotesPage } from '@/pages/professor/ProfessorNotesPage'
import { ProfessorAssignmentsPage } from '@/pages/professor/ProfessorAssignmentsPage'
import { ProfessorQuizzesPage } from '@/pages/professor/ProfessorQuizzesPage'
import { ProfessorStudentsPage } from '@/pages/professor/ProfessorStudentsPage'

function RootRedirect() {
  const { user, profile, loading } = useAuth()
  if (loading) {
    return (
      <div className="min-h-screen p-8">
        <PageSkeleton />
      </div>
    )
  }
  if (!user || !profile) return <Navigate to="/auth" replace />
  return (
    <Navigate
      to={profile.role === 'professor' ? '/professor/classes' : '/student/classes'}
      replace
    />
  )
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/auth" element={<AuthPage />} />

            {/* Student Protected Routes */}
            <Route path="/student" element={<ProtectedRoute allowedRole="student" />}>
              <Route element={<DashboardLayout />}>
                <Route index element={<Navigate to="classes" replace />} />
                <Route path="classes" element={<StudentClassesPage />} />
                <Route path="notes" element={<StudentNotesPage />} />
                <Route path="assignments" element={<StudentAssignmentsPage />} />
                <Route path="quizzes" element={<StudentQuizzesPage />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>
            </Route>

            {/* Professor Protected Routes */}
            <Route path="/professor" element={<ProtectedRoute allowedRole="professor" />}>
              <Route element={<DashboardLayout />}>
                <Route index element={<Navigate to="classes" replace />} />
                <Route path="classes" element={<ProfessorClassesPage />} />
                <Route path="notes" element={<ProfessorNotesPage />} />
                <Route path="assignments" element={<ProfessorAssignmentsPage />} />
                <Route path="quizzes" element={<ProfessorQuizzesPage />} />
                <Route path="students" element={<ProfessorStudentsPage />} />
              </Route>
            </Route>

            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </BrowserRouter>
        <Toaster richColors position="top-right" />
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
