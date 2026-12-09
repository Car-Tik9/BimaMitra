import { ChevronDown, ShieldCheck, ShieldOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { effectiveStatus, groupByWorker, type ConsentRecord } from '@/components/individual/consentView'
import { individualConsentService } from '@/fieldWorker/FieldWorkerService'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'

type WorkerOption = { id: string; fullName: string; workerId: string | null }

export function IndividualConsentPanel({ individualId }: { individualId: string }) {
  const { messages, locale } = useLanguage()
  const fw = messages.fieldWorker
  const t = (en: string, te: string, hi: string) => (locale === 'te' ? te : locale === 'hi' ? hi : en)
  const [items, setItems] = useState<ConsentRecord[]>([])
  const [workers, setWorkers] = useState<WorkerOption[]>([])
  const [selectedWorker, setSelectedWorker] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const date = (iso: string | null | undefined) =>
    iso
      ? new Intl.DateTimeFormat(locale === 'te' ? 'te-IN' : locale === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso))
      : ''
  const purpose = (value: string) =>
    value === 'GENERAL_ASSISTANCE'
      ? t('General help', 'సాధారణ సహాయం', 'सामान्य सहायता')
      : value === 'REGISTRATION'
        ? t('Registration help', 'నమోదు సహాయం', 'पंजीकरण सहायता')
        : value.replaceAll('_', ' ').toLowerCase()

  async function load() {
    const result = await individualConsentService.list(individualId)
    if (!result.ok) {
      setError(result.message || fw.loadError)
      return
    }
    setError(null)
    setItems(result.value.items)
    setWorkers(result.value.assignedWorkers)
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load on family change
  }, [individualId])

  const groups = groupByWorker(items)
  const hasAccess = new Set(groups.filter((g) => g.active).map((g) => g.worker.id))
  // Only workers who do not have access now can be given it; giving it twice only made duplicate records.
  const canGrant = workers.filter((w) => !hasAccess.has(w.id))
  const chosen = canGrant.some((w) => w.id === selectedWorker) ? selectedWorker : (canGrant[0]?.id ?? '')

  async function grant(workerId: string) {
    if (!workerId || hasAccess.has(workerId)) return
    setBusy(true)
    const result = await individualConsentService.grant(individualId, workerId)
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

      {groups.length === 0 ? (
        <p className="text-base text-muted">{fw.noConsents}</p>
      ) : (
        <ul className="space-y-3">
          {groups.map(({ worker, active, latest, history }) => {
            const assigned = workers.some((w) => w.id === worker.id)
            const ended = effectiveStatus(latest)
            return (
              <li key={worker.id} className={cn('rounded-control border p-3', active ? 'border-leaf/50 bg-leaf/5' : 'border-line')}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-ink">
                      {worker.fullName}
                      {worker.workerId ? <span className="font-normal text-muted"> · {worker.workerId}</span> : null}
                    </p>
                    {active ? (
                      <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-forest">
                        <ShieldCheck className="h-4 w-4" aria-hidden />
                        {t('Has access', 'ప్రాప్యత ఉంది', 'पहुँच है')} · {purpose(active.consentPurpose)} ·{' '}
                        {t(`until ${date(active.expiresAt)}`, `${date(active.expiresAt)} వరకు`, `${date(active.expiresAt)} तक`)}
                      </p>
                    ) : (
                      <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                        <ShieldOff className="h-4 w-4" aria-hidden />
                        {ended === 'REVOKED'
                          ? t(`No access · you removed it on ${date(latest.revokedAt)}`, `ప్రాప్యత లేదు · ${date(latest.revokedAt)}న మీరు తీసివేశారు`, `पहुँच नहीं · आपने ${date(latest.revokedAt)} को हटाई`)
                          : t(`No access · ended on ${date(latest.expiresAt)}`, `ప్రాప్యత లేదు · ${date(latest.expiresAt)}న ముగిసింది`, `पहुँच नहीं · ${date(latest.expiresAt)} को समाप्त`)}
                      </p>
                    )}
                  </div>
                  {active ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void revoke(active.id)}
                      className="min-h-10 shrink-0 rounded-control border border-line bg-white px-3 text-sm font-bold text-ink disabled:opacity-60"
                    >
                      {fw.revokeConsent}
                    </button>
                  ) : assigned ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void grant(worker.id)}
                      className="min-h-10 shrink-0 rounded-control bg-forest px-3 text-sm font-bold text-white disabled:opacity-60"
                    >
                      {t('Give access again', 'మళ్ళీ ప్రాప్యత ఇవ్వండి', 'फिर से पहुँच दें')}
                    </button>
                  ) : null}
                </div>

                {history.length ? (
                  <details className="group mt-2">
                    <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-bold text-forest">
                      <ChevronDown className="h-3.5 w-3.5 transition group-open:rotate-180" aria-hidden />
                      {t(`Past access (${history.length})`, `గత ప్రాప్యత (${history.length})`, `पिछली पहुँच (${history.length})`)}
                    </summary>
                    <ul className="mt-1 space-y-0.5 text-xs text-muted">
                      {history.map((r) => (
                        <li key={r.id}>
                          {t('Given', 'ఇచ్చారు', 'दी गई')} {date(r.grantedAt)} →{' '}
                          {effectiveStatus(r) === 'REVOKED'
                            ? t(`removed ${date(r.revokedAt)}`, `${date(r.revokedAt)} తీసివేశారు`, `${date(r.revokedAt)} हटाई`)
                            : t(`ended ${date(r.expiresAt)}`, `${date(r.expiresAt)} ముగిసింది`, `${date(r.expiresAt)} समाप्त`)}{' '}
                          · {purpose(r.consentPurpose)}
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}

      {canGrant.length > 0 ? (
        <div className="space-y-2 rounded-control border border-line bg-indigo-light p-3">
          <label className="block text-sm font-semibold text-ink" htmlFor="consent-worker">
            {fw.grantConsent}
          </label>
          <select
            id="consent-worker"
            value={chosen}
            onChange={(event) => setSelectedWorker(event.target.value)}
            className="min-h-12 w-full rounded-control border border-line bg-white px-3"
          >
            {canGrant.map((worker) => (
              <option key={worker.id} value={worker.id}>
                {worker.fullName}
                {worker.workerId ? ` (${worker.workerId})` : ''}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={busy || !chosen}
            onClick={() => void grant(chosen)}
            className="min-h-11 w-full rounded-control bg-forest text-sm font-bold text-white disabled:opacity-60"
          >
            {fw.grantConsent}
          </button>
        </div>
      ) : workers.length === 0 ? (
        <p className="text-sm text-muted">{fw.noAssignedWorkers}</p>
      ) : null}
    </div>
  )
}
