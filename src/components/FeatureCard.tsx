import type { LucideIcon } from 'lucide-react'

type FeatureCardProps = {
  icon: LucideIcon
  label: string
  description: string
}

export function FeatureCard({ icon: Icon, label, description }: FeatureCardProps) {
  return (
    <article className="flex h-full flex-col gap-3 rounded-[1.25rem] border border-line bg-white px-4 py-5 shadow-[0_10px_24px_-22px_rgb(21_35_30_/_0.45)] sm:px-5">
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-indigo-light text-indigo">
        <Icon className="h-5 w-5" aria-hidden="true" strokeWidth={2.25} />
      </span>
      <div>
        <h3 className="text-base leading-snug font-bold text-ink sm:text-[1.0625rem]">{label}</h3>
        <p className="mt-1.5 text-sm leading-snug text-muted sm:text-[0.9375rem]">{description}</p>
      </div>
    </article>
  )
}
