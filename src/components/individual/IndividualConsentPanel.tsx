import { useEffect, useState } from 'react'
import { individualConsentService } from '@/fieldWorker/FieldWorkerService'
import { useLanguage } from '@/i18n/LanguageProvider'

type ConsentItem = {
  id: string
  consentPurpose: string
  status: string
  grantedAt: string
  expiresAt: string
  fieldWorker: { id: string; fullName: string; workerId: string | null }
}

type WorkerOption = { id: string; fullName: string; workerId: string | null }

export function IndividualConsentPanel({ individualId }: { individualId: string }) {
  const { messages } = useLanguage()
  const fw = messages.fieldWorker
  const [items, setItems] = useState<ConsentItem[]>([])
  const [workers, setWorkers] = useState<WorkerOption[]>([])
  const [selectedWorker, setSelectedWorker] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function load() {
    const result = await individualConsentService.list(individualId)
    if (!result.ok) {
      setError(result.message || fw.loadError)
      return
    }
    setItems(result.value.items)
    setWorkers(result.value.assignedWorkers)
    if (!selectedWorker && result.value.assignedWorkers[0]) {
      setSelectedWorker(result.value.assignedWorkers[0].id)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load on family change
  }, [individualId])

  async function grant() {
    if (!selectedWorker) return
    setBusy(true)
    const result = await individualConsentService.grant(individualId, selectedWorker)
    setBusy(false)
    if (!result.ok) {
      setError(result.message || fw.loadError)
      return
    }
    await load()
  }

  async function revoke(consentId: string) {
    setBusy(true)
    const result = await individualConsentService.revoke(individualId, consentId)
    setBusy(false)
    if (!result.ok) {
      setError(result.message || fw.loadError)
      return
    }
    await load()
  }

  return (
    <div className="space-y-4">
      <p className="text-base leading-relaxed text-muted">{fw.consentFamilyHelp}</p>
      {error ? (
        <p role="alert" className="text-base font-semibold text-saffron">
          {error}
        </p>
      ) : null}

      <ul className="space-y-3">
        {items.length === 0 ? (
          <li className="text-base text-muted">{fw.noConsents}</li>
        ) : (
          items.map((item) => (
            <li key={item.id} className="rounded-control border border-line p-3">
              <p className="font-bold text-ink">{item.fieldWorker.fullName}</p>
              <p className="text-sm text-muted">
                {item.consentPurpose.replaceAll('_', ' ')} · {item.status}
              </p>
              {item.status === 'ACTIVE' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void revoke(item.id)}
                  className="mt-2 min-h-10 rounded-control border border-line px-3 text-sm font-bold text-ink"
                >
                  {fw.revokeConsent}
                </button>
              ) : null}
            </li>
          ))
        )}
      </ul>

      {workers.length > 0 ? (
        <div className="space-y-2 rounded-control border border-line bg-indigo-light p-3">
          <label className="block text-sm font-semibold text-ink" htmlFor="consent-worker">
            {fw.grantConsent}
          </label>
          <select
            id="consent-worker"
            value={selectedWorker}
            onChange={(event) => setSelectedWorker(event.target.value)}
            className="min-h-12 w-full rounded-control border border-line bg-white px-3"
          >
            {workers.map((worker) => (
              <option key={worker.id} value={worker.id}>
                {worker.fullName}
                {worker.workerId ? ` (${worker.workerId})` : ''}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={busy || !selectedWorker}
            onClick={() => void grant()}
            className="min-h-11 w-full rounded-control bg-forest text-sm font-bold text-white"
          >
            {fw.grantConsent}
          </button>
        </div>
      ) : (
        <p className="text-sm text-muted">{fw.noAssignedWorkers}</p>
      )}
    </div>
  )
}
