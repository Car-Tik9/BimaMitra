import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

export type BadgeTone = 'indigo' | 'amber' | 'success' | 'warning' | 'error' | 'info' | 'neutral'

const tones: Record<BadgeTone, string> = {
  indigo: 'border-indigo-secondary/25 bg-indigo-light text-indigo',
  amber: 'border-amber/40 bg-amber/15 text-warning',
  success: 'border-success/25 bg-success/10 text-success',
  warning: 'border-warning/30 bg-warning/10 text-warning',
  error: 'border-error/25 bg-error/10 text-error',
  info: 'border-info/25 bg-info/10 text-info',
  neutral: 'border-line bg-white text-muted',
}

export function Badge({
  tone = 'indigo',
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn(
        'inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-bold',
        tones[tone],
        className,
      )}
      {...props}
    />
  )
}
