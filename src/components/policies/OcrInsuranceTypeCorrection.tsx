import { useId } from 'react'
import { InsuranceTypePicker } from '@/components/policies/InsuranceTypePicker'
import { PolicyInsuranceType } from '@/components/policies/PolicyInsuranceType'
import { useLanguage } from '@/i18n/LanguageProvider'
import type { InsuranceType } from '@/policies/types'

type OcrInsuranceTypeCorrectionProps = {
  value: InsuranceType | ''
  onChange: (type: InsuranceType) => void
  disabled?: boolean
  invalid?: boolean
}

/**
 * OCR verification control: correcting the insurance type updates the icon immediately.
 */
export function OcrInsuranceTypeCorrection({
  value,
  onChange,
  disabled,
  invalid,
}: OcrInsuranceTypeCorrectionProps) {
  const { messages } = useLanguage()
  const labelId = useId()

  return (
    <div className="space-y-3">
      <div className="rounded-control border border-line bg-ivory/60 px-4 py-3">
        <p className="text-sm font-semibold text-muted">{messages.policyUpload.insuranceType}</p>
        <div className="mt-2">
          <PolicyInsuranceType
            type={value || null}
            context="ocr"
            size="md"
            layout="inline"
          />
        </div>
      </div>
      <p id={labelId} className="text-base font-semibold text-ink">
        {messages.policyUpload.chooseType}
      </p>
      <InsuranceTypePicker
        value={value}
        onChange={onChange}
        disabled={disabled}
        invalid={invalid}
        labelledBy={labelId}
      />
    </div>
  )
}
