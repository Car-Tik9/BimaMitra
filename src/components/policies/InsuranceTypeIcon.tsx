import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'
import { getInsuranceTypeVisual, isInsuranceType } from '@/policies/insuranceTypeVisuals'
import type { InsuranceType } from '@/policies/types'

const SIZE = {
  sm: { wrap: 'h-9 w-9 rounded-xl', icon: 'h-4 w-4', label: 'text-sm', gap: 'gap-2' },
  md: { wrap: 'h-11 w-11 rounded-2xl', icon: 'h-5 w-5', label: 'text-base', gap: 'gap-2.5' },
  lg: { wrap: 'h-14 w-14 rounded-2xl', icon: 'h-6 w-6', label: 'text-lg', gap: 'gap-3' },
} as const

export type InsuranceTypeIconProps = {
  /** Policy insurance type from PostgreSQL / form state. Unknown values use the fallback. */
  type?: InsuranceType | string | null
  /** Override the visible label. Defaults to the localised category name. */
  label?: string
  size?: keyof typeof SIZE
  layout?: 'inline' | 'stack'
  className?: string
  /** Icons are never shown alone — label is always rendered. */
  iconClassName?: string
}

/**
 * Reusable insurance-type marker for upload, My Policies, details, renewals, and OCR screens.
 * Always pairs the Lucide icon with the category name for accessibility.
 */
export function InsuranceTypeIcon({
  type,
  label,
  size = 'md',
  layout = 'inline',
  className,
  iconClassName,
}: InsuranceTypeIconProps) {
  const { messages } = useLanguage()
  const visual = getInsuranceTypeVisual(type)
  const Icon = visual.icon
  const resolvedLabel =
    label ??
    (isInsuranceType(type) ? messages.policyUpload.types[type] : messages.policyUpload.types.OTHER)
  const dims = SIZE[size]

  return (
    <span
      className={cn(
        'inline-flex min-w-0',
        layout === 'stack' ? `flex-col items-center text-center ${dims.gap}` : `items-center ${dims.gap}`,
        className,
      )}
    >
      <span
        className={cn(
          'grid shrink-0 place-items-center',
          dims.wrap,
          visual.backgroundClass,
          visual.foregroundClass,
          iconClassName,
        )}
        aria-hidden
      >
        <Icon className={dims.icon} strokeWidth={2.15} />
      </span>
      <span className={cn('min-w-0 font-semibold text-ink', dims.label)}>{resolvedLabel}</span>
    </span>
  )
}
