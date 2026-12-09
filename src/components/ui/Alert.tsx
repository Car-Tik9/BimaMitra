import type { ReactNode } from 'react'
import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/cn'

export type AlertTone = 'info' | 'success' | 'warning' | 'error'

const styles: Record<AlertTone, { wrap: string; icon: typeof Info }> = {
  info: { wrap: 'border-info/25 bg-info/8 text-ink', icon: Info },
  success: { wrap: 'border-success/25 bg-success/8 text-ink', icon: CircleCheck },
  warning: { wrap: 'border-warning/30 bg-warning/10 text-ink', icon: TriangleAlert },
  error: { wrap: 'border-error/25 bg-error/8 text-ink', icon: CircleAlert },
}

export function Alert({
  tone = 'info',
  children,
  className,
  title,
}: {
  tone?: AlertTone
  children: ReactNode
  className?: string
  title?: string
}) {
  const Icon = styles[tone].icon
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-3 rounded-control border px-4 py-3 text-sm sm:text-base',
        styles[tone].wrap,
        className,
      )}
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div className="min-w-0">
        {title ? <p className="font-bold text-ink">{title}</p> : null}
        <div className={cn(title ? 'mt-1 text-muted' : 'font-semibold text-ink')}>{children}</div>
      </div>
    </div>
  )
}
