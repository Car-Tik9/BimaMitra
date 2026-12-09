import { useId, useState, type FormEvent } from 'react'
import { INDIAN_STATES } from '@/auth/states'
import type { IndividualRegistration, PreferredLanguageCode } from '@/auth/types'
import { isIndianMobile, isPersonName, isPlaceName } from '@/auth/validation'
import { AuthButton, FieldError, fieldBorder, fieldInputClass, FormAlert } from '@/components/auth/Field'
import { MobileNumberInput } from '@/components/auth/MobileNumberInput'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'

type FieldErrors = {
  name?: string
  mobile?: string
  state?: string
  district?: string
  village?: string
}

type RegistrationFormProps = {
  submitting: boolean
  serverError: string | null
  lockedMobile?: string
  onSubmit: (value: IndividualRegistration) => void
}

export function RegistrationForm({ submitting, serverError, lockedMobile, onSubmit }: RegistrationFormProps) {
  const { locale, messages } = useLanguage()
  const auth = messages.auth
  const nameId = useId()
  const stateId = useId()
  const districtId = useId()
  const villageId = useId()
  const languageId = useId()
  const [name, setName] = useState('')
  const [mobile, setMobile] = useState(lockedMobile ?? '')
  const [state, setState] = useState('')
  const [district, setDistrict] = useState('')
  const [village, setVillage] = useState('')
  const [preferredLanguage, setPreferredLanguage] = useState<PreferredLanguageCode>(locale)
  const [errors, setErrors] = useState<FieldErrors>({})

  function onFormSubmit(event: FormEvent) {
    event.preventDefault()
    const next: FieldErrors = {}
    if (!isPersonName(name)) next.name = auth.errors.name
    if (!isIndianMobile(mobile)) next.mobile = auth.errors.mobile
    if (!state) next.state = auth.errors.required
    if (!isPlaceName(district)) next.district = auth.errors.place
    if (!isPlaceName(village)) next.village = auth.errors.place
    setErrors(next)
    if (Object.keys(next).length > 0) return
    onSubmit({
      name: name.trim(),
      mobile,
      state,
      district: district.trim(),
      village: village.trim(),
      preferredLanguage,
    })
  }

  return (
    <form onSubmit={onFormSubmit} noValidate className="grid gap-5">
      {serverError ? <FormAlert>{serverError}</FormAlert> : null}
      <div>
        <label htmlFor={nameId} className="text-lg font-semibold text-ink">
          {auth.nameLabel}
        </label>
        <input
          id={nameId}
          name="name"
          autoComplete="name"
          maxLength={80}
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? `${nameId}-error` : undefined}
          className={cn(fieldInputClass, 'mt-2', fieldBorder(Boolean(errors.name)))}
        />
        {errors.name ? <FieldError id={`${nameId}-error`}>{errors.name}</FieldError> : null}
      </div>
      <MobileNumberInput
        label={auth.mobileLabel}
        value={mobile}
        onChange={setMobile}
        error={errors.mobile}
        readOnly={Boolean(lockedMobile)}
      />
      <div>
        <label htmlFor={stateId} className="text-lg font-semibold text-ink">
          {auth.stateLabel}
        </label>
        <select
          id={stateId}
          name="state"
          value={state}
          onChange={(event) => setState(event.target.value)}
          aria-invalid={Boolean(errors.state)}
          aria-describedby={errors.state ? `${stateId}-error` : undefined}
          className={cn(fieldInputClass, 'mt-2', fieldBorder(Boolean(errors.state)))}
        >
          <option value="">{auth.statePlaceholder}</option>
          {INDIAN_STATES.map((item) => (
            <option key={item.value} value={item.value}>
              {item[locale === 'te' ? 'te' : 'en']}
            </option>
          ))}
        </select>
        {errors.state ? <FieldError id={`${stateId}-error`}>{errors.state}</FieldError> : null}
      </div>
      <div>
        <label htmlFor={districtId} className="text-lg font-semibold text-ink">
          {auth.districtLabel}
        </label>
        <input
          id={districtId}
          name="district"
          autoComplete="address-level2"
          maxLength={60}
          value={district}
          onChange={(event) => setDistrict(event.target.value)}
          aria-invalid={Boolean(errors.district)}
          aria-describedby={errors.district ? `${districtId}-error` : undefined}
          className={cn(fieldInputClass, 'mt-2', fieldBorder(Boolean(errors.district)))}
        />
        {errors.district ? <FieldError id={`${districtId}-error`}>{errors.district}</FieldError> : null}
      </div>
      <div>
        <label htmlFor={villageId} className="text-lg font-semibold text-ink">
          {auth.villageLabel}
        </label>
        <input
          id={villageId}
          name="village"
          autoComplete="address-level3"
          maxLength={60}
          value={village}
          onChange={(event) => setVillage(event.target.value)}
          aria-invalid={Boolean(errors.village)}
          aria-describedby={errors.village ? `${villageId}-error` : undefined}
          className={cn(fieldInputClass, 'mt-2', fieldBorder(Boolean(errors.village)))}
        />
        {errors.village ? <FieldError id={`${villageId}-error`}>{errors.village}</FieldError> : null}
      </div>
      <div>
        <label htmlFor={languageId} className="text-lg font-semibold text-ink">
          {auth.preferredLanguage}
        </label>
        <select
          id={languageId}
          name="language"
          value={preferredLanguage}
          onChange={(event) => setPreferredLanguage(event.target.value as PreferredLanguageCode)}
          className={cn(fieldInputClass, 'mt-2', fieldBorder(false))}
        >
          <option value="en">{messages.localeEnglish}</option>
          <option value="te">{messages.localeTelugu}</option>
          <option value="hi">{messages.fieldWorker.langHindi}</option>
        </select>
      </div>
      <AuthButton type="submit" disabled={submitting}>
        {submitting ? auth.waiting : auth.createAccount}
      </AuthButton>
    </form>
  )
}
