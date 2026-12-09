import { Check } from 'lucide-react'
import { cn } from '@/lib/cn'

export type ProgressStep = {
  id: string | number
  label: string
}

export function ProgressSteps({
  steps,
  current,
  className,
}: {
  steps: ProgressStep[]
  current: number
  className?: string
}) {
  const at = Math.min(Math.max(current, 1), steps.length)
  return (
    <div className={className}>
      {/* Phones: one line and a bar, so the step list does not fill the first screen. */}
      <div className="sm:hidden">
        <p className="text-sm font-semibold text-indigo">
          {at} / {steps.length} · {steps[at - 1]?.label}
        </p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-indigo" style={{ width: `${(at / steps.length) * 100}%` }} />
        </div>
      </div>
    <ol className="hidden gap-2 sm:grid sm:grid-cols-3 lg:grid-cols-6">
      {steps.map((step, index) => {
        const n = index + 1
        const done = n < current
        const active = n === current
        return (
          <li
            key={step.id}
            className={cn(
              'flex items-center gap-2 rounded-control border px-3 py-2',
              active
                ? 'border-indigo-secondary bg-indigo-light'
                : done
                  ? 'border-success/25 bg-success/8'
                  : 'border-line bg-white',
            )}
          >
            <span
              className={cn(
                'grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold',
                active
                  ? 'bg-indigo text-white'
                  : done
                    ? 'bg-success text-white'
                    : 'bg-line text-muted',
              )}
              aria-hidden
            >
              {done ? <Check className="h-3.5 w-3.5" /> : n}
            </span>
            <span
              className={cn(
                'truncate text-xs font-semibold sm:text-sm',
                active ? 'text-indigo' : done ? 'text-success' : 'text-muted',
              )}
            >
              {step.label}
            </span>
          </li>
        )
      })}
    </ol>
    </div>
  )
}
