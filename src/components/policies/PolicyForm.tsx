import { useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { parsePolicyText } from '@/ai/parsePolicy'
import { readDocumentText } from '@/ai/readDocument'
import { FileText, Image as ImageIcon, Upload } from 'lucide-react'
import { AuthButton, FieldError, FormAlert, fieldBorder, fieldInputClass } from '@/components/auth/Field'
import { PolicyInsuranceType } from '@/components/policies/PolicyInsuranceType'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'
import {
  CATEGORY_FIELDS,
  type PolicyFormErrors,
  type PolicyFormValues,
} from '@/policies/form'
import { formatFileSize } from '@/policies/PolicyService'
import { POLICY_ACCEPT, PREMIUM_FREQUENCY_OPTIONS } from '@/policies/types'
import { POLICY_ALLOWED_MIME, POLICY_MAX_BYTES } from '@/policies/types'

type PolicyFormProps = {
  values: PolicyFormValues
  errors: PolicyFormErrors
  formError?: string | null
  busy?: boolean
  progress?: number | null
  existingFilename?: string | null
  onChange: (next: PolicyFormValues) => void
  onSaveDraft: () => void
  onSaveConfirm: () => void
  onCancel: () => void
}

function TextField({
  id,
  label,
  error,
  children,
}: {
  id: string
  label: string
  error?: string
  children: ReactNode
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-base font-semibold text-ink">
        {label}
      </label>
      {children}
      {error ? <FieldError id={`${id}-error`}>{error}</FieldError> : null}
    </div>
  )
}

export function PolicyForm({
  values,
  errors,
  formError,
  busy = false,
  progress = null,
  existingFilename,
  onChange,
  onSaveDraft,
  onSaveConfirm,
  onCancel,
}: PolicyFormProps) {
  const { messages, locale } = useLanguage()
  const copy = messages.policyForm
  const baseId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const categoryFields = CATEGORY_FIELDS[values.insuranceType]

  function setField<K extends keyof PolicyFormValues>(key: K, value: PolicyFormValues[K]) {
    onChange({ ...values, [key]: value })
  }

  function setCategory(key: string, value: string) {
    onChange({
      ...values,
      categoryDetails: { ...values.categoryDetails, [key]: value },
    })
  }

  const [reading, setReading] = useState(false)
  const [scanNote, setScanNote] = useState('')
  // OCR takes a while, so merge into the latest values, not the ones from when it started.
  const latest = useRef(values)
  useEffect(() => {
    latest.current = values
  }, [values])

  async function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null
    event.target.value = ''
    if (!file) return
    latest.current = { ...latest.current, document: file }
    onChange(latest.current)
    setScanNote('')
    const allowed = (POLICY_ALLOWED_MIME as readonly string[]).includes(file.type)
    if (!allowed || file.size > POLICY_MAX_BYTES) return

    const te = locale === 'te'
    setReading(true)
    try {
      const found = parsePolicyText(await readDocumentText(file))
      const next = { ...latest.current }
      let filled = 0
      for (const [key, value] of Object.entries(found) as [keyof typeof found, string][]) {
        if (next[key]) continue // never overwrite what the user typed
        Object.assign(next, { [key]: value })
        filled++
      }
      onChange(next)
      setScanNote(
        filled
          ? te ? `${filled} వివరాలు నింపబడ్డాయి. సేవ్ చేసే ముందు సరిచూడండి.` : `Filled ${filled} fields. Please check them before saving.`
          : te ? 'వివరాలు చదవలేకపోయాం. చేతితో నింపండి.' : 'No new details could be read. Please type them in.',
      )
    } catch {
      setScanNote(te ? 'పత్రం చదవలేకపోయాం. చేతితో నింపండి.' : 'Could not read the document. Please type the details.')
    } finally {
      setReading(false)
    }
  }

  function categoryLabel(key: string) {
    const labels = copy.category[values.insuranceType] as Record<string, string>
    return labels[key] ?? key
  }

  function categoryOptionLabel(fieldKey: string, option: string) {
    const options = copy.categoryOptions as Record<string, Record<string, string>>
    return options[fieldKey]?.[option] ?? option
  }

  return (
    <div className="space-y-5">
      <div className="rounded-control border border-line bg-ivory/50 px-4 py-3">
        <PolicyInsuranceType type={values.insuranceType} context="details" size="md" layout="inline" />
      </div>

      <div className="rounded-control border border-forest/40 bg-forest/5 p-4">
        <button
          type="button"
          disabled={busy || reading}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control bg-forest px-4 text-base font-bold text-white disabled:opacity-60"
        >
          <Upload className="h-5 w-5" aria-hidden />
          {reading
            ? locale === 'te' ? 'చదువుతున్నాం…' : 'Reading document…'
            : locale === 'te' ? 'పాలసీని స్కాన్ చేసి నింపండి' : 'Scan policy to auto-fill'}
        </button>
        <p aria-live="polite" className="mt-2 text-sm font-semibold text-ink">{scanNote}</p>
      </div>

      <div className="grid gap-4">
        <TextField id={`${baseId}-insurer`} label={copy.insurerName} error={errors.insurerName}>
          <input
            id={`${baseId}-insurer`}
            value={values.insurerName}
            onChange={(event) => setField('insurerName', event.target.value)}
            className={cn(fieldInputClass, fieldBorder(Boolean(errors.insurerName)))}
            autoComplete="organization"
          />
        </TextField>

        <TextField id={`${baseId}-number`} label={copy.policyNumber} error={errors.policyNumber}>
          <input
            id={`${baseId}-number`}
            value={values.policyNumber}
            onChange={(event) => setField('policyNumber', event.target.value)}
            className={cn(fieldInputClass, fieldBorder(Boolean(errors.policyNumber)))}
          />
        </TextField>

        <TextField id={`${baseId}-holder`} label={copy.policyholderName} error={errors.policyholderName}>
          <input
            id={`${baseId}-holder`}
            value={values.policyholderName}
            onChange={(event) => setField('policyholderName', event.target.value)}
            className={cn(fieldInputClass, fieldBorder(Boolean(errors.policyholderName)))}
            autoComplete="name"
          />
        </TextField>

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField id={`${baseId}-start`} label={copy.startDate} error={errors.startDate}>
            <input
              id={`${baseId}-start`}
              type="date"
              value={values.startDate}
              onChange={(event) => setField('startDate', event.target.value)}
              className={cn(fieldInputClass, fieldBorder(Boolean(errors.startDate)))}
            />
          </TextField>
          <TextField id={`${baseId}-expiry`} label={copy.expiryDate} error={errors.expiryDate}>
            <input
              id={`${baseId}-expiry`}
              type="date"
              value={values.expiryDate}
              onChange={(event) => setField('expiryDate', event.target.value)}
              className={cn(fieldInputClass, fieldBorder(Boolean(errors.expiryDate)))}
            />
          </TextField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField id={`${baseId}-sum`} label={copy.sumInsured} error={errors.sumInsured}>
            <input
              id={`${baseId}-sum`}
              inputMode="decimal"
              value={values.sumInsured}
              onChange={(event) => setField('sumInsured', event.target.value)}
              className={cn(fieldInputClass, fieldBorder(Boolean(errors.sumInsured)))}
            />
          </TextField>
          <TextField id={`${baseId}-premium`} label={copy.premiumAmount} error={errors.premiumAmount}>
            <input
              id={`${baseId}-premium`}
              inputMode="decimal"
              value={values.premiumAmount}
              onChange={(event) => setField('premiumAmount', event.target.value)}
              className={cn(fieldInputClass, fieldBorder(Boolean(errors.premiumAmount)))}
            />
          </TextField>
        </div>

        <TextField id={`${baseId}-freq`} label={copy.premiumFrequency} error={errors.premiumFrequency}>
          <select
            id={`${baseId}-freq`}
            value={values.premiumFrequency}
            onChange={(event) =>
              setField('premiumFrequency', event.target.value as PolicyFormValues['premiumFrequency'])
            }
            className={cn(fieldInputClass, fieldBorder(Boolean(errors.premiumFrequency)), 'cursor-pointer')}
          >
            <option value="">{copy.chooseFrequency}</option>
            {PREMIUM_FREQUENCY_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {copy.frequencies[option]}
              </option>
            ))}
          </select>
        </TextField>

        <TextField
          id={`${baseId}-nominee`}
          label={
            values.insuranceType === 'LIFE' ? copy.nomineeNameRequired : copy.nomineeName
          }
          error={errors.nomineeName}
        >
          <input
            id={`${baseId}-nominee`}
            value={values.nomineeName}
            onChange={(event) => setField('nomineeName', event.target.value)}
            className={cn(fieldInputClass, fieldBorder(Boolean(errors.nomineeName)))}
          />
        </TextField>
      </div>

      {categoryFields.length ? (
        <div className="space-y-4 rounded-control border border-line bg-white p-4">
          <h2 className="text-lg font-bold text-ink">{copy.categoryTitle}</h2>
          {categoryFields.map((field) => {
            const fieldId = `${baseId}-${field.key}`
            const error = errors[`categoryDetails.${field.key}`]
            const value = values.categoryDetails[field.key] ?? ''
            return (
              <TextField key={field.key} id={fieldId} label={categoryLabel(field.key)} error={error}>
                {field.input === 'textarea' ? (
                  <textarea
                    id={fieldId}
                    rows={3}
                    value={value}
                    onChange={(event) => setCategory(field.key, event.target.value)}
                    className={cn(
                      fieldInputClass,
                      'min-h-24 py-3',
                      fieldBorder(Boolean(error)),
                    )}
                  />
                ) : field.input === 'select' ? (
                  <select
                    id={fieldId}
                    value={value}
                    onChange={(event) => setCategory(field.key, event.target.value)}
                    className={cn(fieldInputClass, fieldBorder(Boolean(error)), 'cursor-pointer')}
                  >
                    <option value="">{copy.chooseOption}</option>
                    {(field.options ?? []).map((option) => (
                      <option key={option} value={option}>
                        {categoryOptionLabel(field.key, option)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id={fieldId}
                    type={field.input === 'date' ? 'date' : field.input === 'number' ? 'number' : 'text'}
                    value={value}
                    onChange={(event) => setCategory(field.key, event.target.value)}
                    className={cn(fieldInputClass, fieldBorder(Boolean(error)))}
                  />
                )}
              </TextField>
            )
          })}
        </div>
      ) : null}

      <div className="space-y-3 rounded-control border border-dashed border-line bg-ivory/40 p-4">
        <p className="text-base font-semibold text-ink">{copy.document}</p>
        <p className="text-base text-muted">{copy.documentHelp}</p>
        {existingFilename && !values.document ? (
          <p className="text-sm font-semibold text-forest">
            {copy.existingDocument}: {existingFilename}
          </p>
        ) : null}
        <input
          ref={fileInputRef}
          type="file"
          accept={POLICY_ACCEPT}
          className="sr-only"
          onChange={(event) => void onFileChange(event)}
        />
        <button
          type="button"
          disabled={busy || reading}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-control border border-line bg-white px-4 text-base font-bold text-forest disabled:opacity-60"
        >
          <Upload className="h-5 w-5" aria-hidden />
          {copy.chooseFile}
        </button>
        {errors.document ? <FieldError id={`${baseId}-doc-error`}>{errors.document}</FieldError> : null}
        {values.document ? (
          <div className="flex items-start gap-3 rounded-control border border-line bg-white p-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-forest/10 text-forest">
              {values.document.type.startsWith('image/') ? (
                <ImageIcon className="h-5 w-5" aria-hidden />
              ) : (
                <FileText className="h-5 w-5" aria-hidden />
              )}
            </span>
            <div className="min-w-0">
              <p className="truncate text-base font-bold text-ink">{values.document.name}</p>
              <p className="text-sm text-muted">{formatFileSize(values.document.size)}</p>
            </div>
          </div>
        ) : null}
      </div>

      {progress != null ? (
        <div>
          <div className="mb-2 flex justify-between text-sm font-semibold text-muted">
            <span>{copy.progress}</span>
            <span>{progress}%</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-line/60" role="progressbar" aria-valuenow={progress}>
            <div className="h-full rounded-full bg-leaf transition-[width]" style={{ width: `${progress}%` }} />
          </div>
        </div>
      ) : null}

      {formError ? <FormAlert>{formError}</FormAlert> : null}

      <div className="flex flex-col gap-3 sm:flex-row">
        <AuthButton type="button" disabled={busy || reading} onClick={onSaveConfirm} className="sm:flex-1">
          {busy ? copy.saving : copy.saveConfirm}
        </AuthButton>
        <button
          type="button"
          disabled={busy || reading}
          onClick={onSaveDraft}
          className="inline-flex min-h-14 items-center justify-center rounded-control border border-forest bg-white px-5 text-lg font-semibold text-forest disabled:opacity-60 sm:flex-1"
        >
          {copy.saveDraft}
        </button>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={onCancel}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-control border border-line bg-white px-5 text-base font-semibold text-ink disabled:opacity-60"
      >
        {copy.cancel}
      </button>
    </div>
  )
}
