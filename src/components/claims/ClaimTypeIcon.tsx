import { getClaimTypeConfig } from '@/claims/claimTypes'
import { cn } from '@/lib/cn'

export function ClaimTypeIcon({
  type,
  className,
}: {
  type: string
  className?: string
}) {
  const { icon: Icon } = getClaimTypeConfig(type)
  return (
    <span
      className={cn(
        'grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-indigo-light text-indigo',
        className,
      )}
    >
      <Icon className="h-5 w-5" aria-hidden />
    </span>
  )
}
