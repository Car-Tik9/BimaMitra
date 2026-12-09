import { Link } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

export type DashboardSectionId = 'overview' | 'policies' | 'renewals' | 'claims' | 'help'

export type DashboardNavItem = {
  id: DashboardSectionId | 'coverage'
  label: string
  icon: LucideIcon
  to?: string
}

type DashboardNavProps = {
  label: string
  items: DashboardNavItem[]
  active: DashboardSectionId
  onChange: (id: DashboardSectionId) => void
}

export function DashboardNav({ label, items, active, onChange }: DashboardNavProps) {
  return (
    <nav aria-label={label} className="overflow-x-auto">
      <ul className="flex min-w-max gap-2 sm:min-w-0 sm:flex-wrap">
        {items.map((item) => {
          const Icon = item.icon
          const isActive = !item.to && item.id === active
          const className = cn(
            'inline-flex min-h-11 items-center gap-2 rounded-control px-4 text-base font-semibold transition',
            isActive
              ? 'bg-indigo text-white shadow-soft ring-2 ring-amber/40 ring-offset-1 ring-offset-background'
              : 'cursor-pointer border border-line bg-white text-ink hover:bg-indigo-light',
          )

          return (
            <li key={item.id}>
              {item.to ? (
                <Link to={item.to} className={className}>
                  <Icon className="h-4 w-4" aria-hidden strokeWidth={2.25} />
                  {item.label}
                </Link>
              ) : (
                <button
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onChange(item.id as DashboardSectionId)}
                  className={className}
                >
                  <Icon className="h-4 w-4" aria-hidden strokeWidth={2.25} />
                  {item.label}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
