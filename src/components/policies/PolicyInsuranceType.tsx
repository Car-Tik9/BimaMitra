import { InsuranceTypeIcon, type InsuranceTypeIconProps } from '@/components/policies/InsuranceTypeIcon'
import { cn } from '@/lib/cn'

type PolicyInsuranceTypeProps = InsuranceTypeIconProps & {
  /** Visual density for policy details, renewals, OCR summary, and My Policies cards. */
  context?: 'card' | 'details' | 'renewal' | 'ocr'
}

/**
 * Context-aware wrapper around InsuranceTypeIcon for policy surfaces.
 * Keeps icon+label pairing consistent across dashboard, details, renewals, and OCR.
 */
export function PolicyInsuranceType({
  context = 'card',
  size,
  layout,
  className,
  ...props
}: PolicyInsuranceTypeProps) {
  const resolvedSize = size ?? (context === 'details' || context === 'ocr' ? 'lg' : context === 'renewal' ? 'sm' : 'md')
  const resolvedLayout = layout ?? (context === 'details' ? 'stack' : 'inline')

  return (
    <InsuranceTypeIcon
      {...props}
      size={resolvedSize}
      layout={resolvedLayout}
      className={cn(
        context === 'renewal' && 'max-w-full',
        context === 'card' && 'w-full',
        className,
      )}
    />
  )
}
