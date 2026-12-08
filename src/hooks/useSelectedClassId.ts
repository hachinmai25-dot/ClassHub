import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { ClassRoom } from '@/types'

export function useSelectedClassId(classes: ClassRoom[]) {
  const [searchParams, setSearchParams] = useSearchParams()
  const paramId = searchParams.get('classId') ?? ''

  const valid = classes.some((c) => c.id === paramId)
  const selectedClassId = valid ? paramId : (classes[0]?.id ?? '')

  useEffect(() => {
    if (classes.length > 0 && !valid) {
      setSearchParams({ classId: classes[0].id }, { replace: true })
    }
  }, [classes, valid, setSearchParams])

  const setSelectedClassId = (classId: string) => {
    setSearchParams({ classId })
  }

  return [selectedClassId, setSelectedClassId] as const
}
