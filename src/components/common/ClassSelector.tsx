import type { ClassRoom } from '@/types'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface ClassSelectorProps {
  classes: ClassRoom[]
  value: string
  onChange: (classId: string) => void
  placeholder?: string
}

export function ClassSelector({
  classes,
  value,
  onChange,
  placeholder = 'Select a class',
}: ClassSelectorProps) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full sm:w-72">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {classes.map((c) => (
          <SelectItem key={c.id} value={c.id}>
            {c.name} — {c.subject}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
