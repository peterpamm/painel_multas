import { cn } from '@/lib/utils'
import { STATUS_OPTIONS } from '@/lib/constants'

const colorMap: Record<string, string> = {
  yellow: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  blue:   'bg-blue-100 text-blue-800 border-blue-200',
  orange: 'bg-orange-100 text-orange-800 border-orange-200',
  green:  'bg-green-100 text-green-800 border-green-200',
  red:    'bg-red-100 text-red-700 border-red-200',
  purple: 'bg-purple-100 text-purple-800 border-purple-200',
  teal:   'bg-teal-100 text-teal-800 border-teal-200',
  gray:   'bg-gray-100 text-gray-600 border-gray-200',
}

interface StatusBadgeProps {
  status: string
  className?: string
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const opt = STATUS_OPTIONS.find(o => o.value === status)
  const label = opt?.label ?? status
  const color = colorMap[opt?.color ?? ''] ?? 'bg-gray-100 text-gray-800 border-gray-200'

  return (
    <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold', color, className)}>
      {label}
    </span>
  )
}
