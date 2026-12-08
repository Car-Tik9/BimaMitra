import { useId } from 'react'
import { FieldError, fieldBorder } from '@/components/auth/Field'
import { normalizeMobile } from '@/auth/validation'
import { cn } from '@/lib/cn'

type MobileNumberInputProps = {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string | null
  readOnly?: boolean
}

export function MobileNumberInput({ label, value, onChange, error, readOnly }: MobileNumberInputProps) {
  const id = useId()
  const errorId = `${id}-error`

  return (
    <div>
      <label htmlFor={id} className="text-lg font-semibold text-ink">
        {label}
      </label>
      <div
        className={cn(
          'mt-2 flex min-h-14 overflow-hidden rounded-control border bg-white',
          fieldBorder(Boolean(error)),
        )}
      >
        <span className="flex items-center border-r border-line px-4 text-lg font-semibold text-ink">+91</span>
        <input
          id={id}
          name="mobile"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          maxLength={10}
          value={value}
          readOnly={readOnly}
          onChange={(event) => onChange(normalizeMobile(event.target.value))}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className="w-full bg-transparent px-4 text-lg text-ink outline-none read-only:bg-ivory"
        />
      </div>
      {error ? <FieldError id={errorId}>{error}</FieldError> : null}
    </div>
  )
}
