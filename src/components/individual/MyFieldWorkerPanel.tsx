import { useEffect, useState } from 'react'
import { assignmentService, type MyFieldWorkerView } from '@/assignments/AssignmentService'
import { formatMobile } from '@/auth/AuthenticationService'
import { useLanguage } from '@/i18n/LanguageProvider'

export function MyFieldWorkerPanel({ individualId }: { individualId: string }) {
  const { messages } = useLanguage()
  const copy = messages.myFieldWorker
  const [data, setData] = useState<MyFieldWorkerView | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function load() {
    const result = await assignmentService.myFieldWorker(individualId)
    if (!result.ok) {
      setError(result.message || copy.loadError)
      return
    }
    setData(result.value)
    setError(null)
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when family changes
  }, [individualId])

  async function onRequestAssistance() {
    setBusy(true)
    setNotice(null)
    const result = await assignmentService.requestAssistance(individualId)
    setBusy(false)
    if (!result.ok) {
      setError(result.message || copy.loadError)
      return
    }
    setNotice(result.value.message)
  }

  async function onRequestReassignment() {
    setBusy(true)
    setNotice(null)
    const result = await assignmentService.requestReassignment(individualId)
    setBusy(false)
    if (!result.ok) {
      setError(result.message || copy.loadError)
      return
    }
    setNotice(result.value.message)
  }

  if (!data) {
    return <p className="text-base text-muted">{error || messages.dashboard.loading}</p>
  }

  if (!data.assigned || !data.assignment || !data.consentPermitsAssistance) {
    return (
      <div className="space-y-3">
        <p className="text-base leading-relaxed text-muted">
          {!data.assigned ? copy.noneAssigned : copy.consentRequired}
        </p>
        {error ? (
          <p role="alert" className="text-base font-semibold text-saffron">
            {error}
          </p>
        ) : null}
      </div>
    )
  }

  const worker = data.assignment.fieldWorker

  return (
    <div className="space-y-4">
      <div className="rounded-control border border-line bg-indigo-light/60 p-4">
        <p className="text-lg font-bold text-ink">{worker.fullName}</p>
        {worker.workerId ? <p className="text-sm text-muted">{worker.workerId}</p> : null}
        {data.canShowContact && worker.mobile ? (
          <p className="mt-1 text-base text-ink">{formatMobile(worker.mobile)}</p>
        ) : (
          <p className="mt-1 text-sm text-muted">{copy.contactHidden}</p>
        )}
        <p className="mt-2 text-sm font-semibold text-forest">
          {copy.statusActive} · {data.assignment.assignmentType.replaceAll('_', ' ')}
        </p>
      </div>

      {error ? (
        <p role="alert" className="text-base font-semibold text-saffron">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="text-base font-semibold text-forest">
          {notice}
        </p>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          disabled={busy}
          onClick={() => void onRequestAssistance()}
          className="inline-flex min-h-11 items-center justify-center rounded-control bg-forest px-4 text-sm font-bold text-white disabled:opacity-60"
        >
          {copy.requestAssistance}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void onRequestReassignment()}
          className="inline-flex min-h-11 items-center justify-center rounded-control border border-line bg-white px-4 text-sm font-bold text-ink disabled:opacity-60"
        >
          {copy.requestReassignment}
        </button>
      </div>
    </div>
  )
}
