import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { getProfessorClasses, getStudentClasses } from '@/services/classroom'
import type { ClassRoom } from '@/types'

export function useUserClasses() {
  const { profile } = useAuth()
  const [classes, setClasses] = useState<ClassRoom[]>([])
  const [loading, setLoading] = useState(true)

  const reload = useCallback(async () => {
    if (!profile) {
      setClasses([])
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const list =
        profile.role === 'professor'
          ? await getProfessorClasses(profile.uid)
          : await getStudentClasses(profile.uid)
      setClasses(list)
    } catch (err) {
      console.error('Failed to load classes:', err)
    } finally {
      setLoading(false)
    }
  }, [profile])

  useEffect(() => {
    reload()
  }, [reload])

  return { classes, setClasses, loading, reload }
}
