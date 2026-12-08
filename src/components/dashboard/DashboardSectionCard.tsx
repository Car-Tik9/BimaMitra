import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

type DashboardSectionCardProps = {
  icon: LucideIcon
  title: string
  children: ReactNode
  action?: ReactNode
}

export function DashboardSectionCard({ icon: Icon, title, children, action }: DashboardSectionCardProps) {
  return (
    <section className="rounded-[1.25rem] border border-line bg-white p-5 shadow-[0_12px_28px_-24px_rgb(21_35_30_/_0.45)] sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-forest/10 text-forest">
            <Icon className="h-5 w-5" aria-hidden strokeWidth={2.25} />
          </span>
          <h2 className="pt-2 text-xl font-bold text-ink">{title}</h2>
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}
