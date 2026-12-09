import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  assistanceService,
  INDIVIDUAL_ASSISTANCE_TYPES,
  WORKER_ASSISTANCE_TYPES,
  type AssistanceRequest,
  type AssistanceRequestType,
} from '@/claims/AssistanceService'
import { claimLabels, type ClaimLabelLanguage } from '@/claims/labels'
import { useLanguage } from '@/i18n/LanguageProvider'

export function AssistanceRequestPanel({
  claimPreparationId,
  role,
  lang,
  onChanged,
}: {
  claimPreparationId: string
  role: 'individual' | 'field-worker'
  lang: ClaimLabelLanguage
  onChanged?: () => void
}) {
  const { messages } = useLanguage()
  const copy = messages.assistance
  const requestTypes =
    role === 'individual' ? INDIVIDUAL_ASSISTANCE_TYPES : WORKER_ASSISTANCE_TYPES
  const [items, setItems] = useState<AssistanceRequest[]>([])
  const [requestType, setRequestType] = useState<AssistanceRequestType>(requestTypes[0])
  const [description, setDescription] = useState('')
  const [dueAt, setDueAt] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    const result = await assistanceService.list({ claimPreparationId })
    if (result.ok) setItems(result.value.items)
  }

  useEffect(() => {
    void load()
  }, [claimPreparationId])

  async function submit() {
    if (description.trim().length < 3) {
      setError('Please add a short description.')
      return
    }
    setBusy(true)
    setError(null)
    const result = await assistanceService.create({
      claimPreparationId,
      requestType,
      description: description.trim(),
      dueAt: dueAt ? new Date(`${dueAt}T12:00:00`).toISOString() : null,
    })
    setBusy(false)
    if (!result.ok) {
      setError(result.message || 'Could not create the assistance request.')
      return
    }
    setDescription('')
    setDueAt('')
    await load()
    onChanged?.()
  }

  return (
    <section className="rounded-[1.25rem] border border-line bg-white p-4 shadow-soft sm:p-5">
      <h2 className="text-xl font-bold text-ink">
        {role === 'individual' ? copy.needHelp : copy.requestInformation}
      </h2>
      <div className="mt-4 grid gap-3">
        <select
          value={requestType}
          onChange={(event) => setRequestType(event.target.value as AssistanceRequestType)}
          className="min-h-12 w-full rounded-control border border-line bg-white px-3"
        >
          {requestTypes.map((type) => (
            <option key={type} value={type}>
              {claimLabels.assistanceType(type, lang)}
            </option>
          ))}
        </select>
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Describe the help or information needed"
          className="min-h-24 w-full rounded-control border border-line px-3 py-2"
        />
        {role === 'field-worker' ? (
          <label className="text-sm font-semibold text-ink">
            Needed by (optional)
            <input
              type="date"
              value={dueAt}
              onChange={(event) => setDueAt(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-control border border-line px-3"
            />
          </label>
        ) : null}
        {error ? <p className="text-sm font-semibold text-error">{error}</p> : null}
        <button
          type="button"
          disabled={busy}
          onClick={() => void submit()}
          className="min-h-11 rounded-control bg-indigo px-4 text-sm font-bold text-white disabled:opacity-60"
        >
          {role === 'individual' ? copy.requestAssistance : copy.send}
        </button>
      </div>

      <h3 className="mt-6 font-bold text-ink">{copy.linkedRequests}</h3>
      <ul className="mt-2 space-y-2">
        {items.length === 0 ? <li className="text-sm text-muted">No assistance requests yet.</li> : null}
        {items.map((item) => (
          <li key={item.id}>
            <Link
              to={`/${role}/assistance/${item.id}`}
              className="block rounded-control border border-line bg-indigo-light/40 p-3"
            >
              <p className="font-semibold text-ink">{item.title}</p>
              <p className="mt-1 text-sm text-muted">
                {claimLabels.assistanceStatus(item.status, lang)}
                {item.pendingAction ? ` · ${item.pendingAction.replaceAll('_', ' ').toLowerCase()}` : ''}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
