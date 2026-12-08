import { useId } from 'react'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'
import { InsuranceTypeIcon } from '@/components/policies/InsuranceTypeIcon'
import { getInsuranceTypeVisual } from '@/policies/insuranceTypeVisuals'
import { INSURANCE_TYPE_OPTIONS, type InsuranceType } from '@/policies/types'

type InsuranceTypePickerProps = {
  value: InsuranceType | ''
  onChange: (type: InsuranceType) => void
  disabled?: boolean
  invalid?: boolean
  labelledBy?: string
  className?: string
}

/**
 * Visual category selection for policy upload and OCR verification corrections.
 * Changing the selected type updates the icon immediately via controlled `value`.
 */
export function InsuranceTypePicker({
  value,
  onChange,
  disabled = false,
  invalid = false,
  labelledBy,
  className,
}: InsuranceTypePickerProps) {
  const { messages } = useLanguage()
  const groupId = useId()

  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-invalid={invalid || undefined}
      className={cn('grid grid-cols-1 gap-2 sm:grid-cols-2', className)}
    >
      {INSURANCE_TYPE_OPTIONS.map((type) => {
        const selected = value === type
        const visual = getInsuranceTypeVisual(type)
        const optionId = `${groupId}-${type}`

        return (
          <button
            key={type}
            id={optionId}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(type)}
            className={cn(
              'flex min-h-14 cursor-pointer items-center rounded-control border bg-white px-3 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-60',
              selected
                ? 'border-forest ring-2 ring-forest/25 shadow-soft'
                : invalid
                  ? 'border-saffron'
                  : 'border-line hover:border-forest/40 hover:bg-ivory/70',
            )}
          >
            <InsuranceTypeIcon
              type={type}
              size="sm"
              label={messages.policyUpload.types[type]}
              iconClassName={cn(selected && visual.backgroundClass)}
            />
          </button>
        )
      })}
    </div>
  )
}
