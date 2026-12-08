import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { PageContainer } from '@/components/PageContainer'
import { claimService, type ClaimHealthReport } from '@/claims/ClaimService'
import { ClaimHealthCheck } from '@/components/claims/ClaimHealthCheck'
import { saveOfflineDraft } from '@/fieldWorker/offlineDrafts'
import type { ClaimPreparation } from '@/fieldWorker/types'
import { useAuth } from '@/auth/AuthProvider'
import { claimLabels } from '@/claims/labels'
import { useLanguage } from '@/i18n/LanguageProvider'

const INCIDENTS = [
  'ILLNESS_HOSPITALISATION',
  'ACCIDENT',
  'CROP_LOSS',
  'LIVESTOCK_LOSS',
  'DEATH_OF_EARNING_MEMBER',
] as const

export function WorkerClaimPreparationPage() {
  return (
    <RoleGuard role="field-worker">
      <ClaimPreparationWizard />
    </RoleGuard>
  )
}

export function FamilyClaimPreparationPage() {
  return (
    <RoleGuard role="family">
      <ClaimPreparationWizard />
    </RoleGuard>
  )
}

function ClaimPreparationWizard() {
  const { messages, locale } = useLanguage()
  const lang = locale === 'te' ? 'te' : 'en'
  const [pendingConfirmation, setPendingConfirmation] = useState(0)
  const { session } = useAuth()
  const fw = messages.fieldWorker
  const navigate = useNavigate()
  const routeParams = useParams()
  const [params] = useSearchParams()
  const familyIdParam = params.get('familyId') || undefined
  const existingId = routeParams.id || params.get('id') || undefined

  const [step, setStep] = useState(1)
  const [incidentType, setIncidentType] = useState<(typeof INCIDENTS)[number]>('ILLNESS_HOSPITALISATION')
  const [incidentDate, setIncidentDate] = useState('')
  const [incidentLocation, setIncidentLocation] = useState('')
  const [affected, setAffected] = useState('')
  const [description, setDescription] = useState('')
  const [policyId, setPolicyId] = useState('')
  const [suggestions, setSuggestions] = useState<
    Array<{ id: string; insuranceType: string; insurerName: string | null; possiblyRelevant: boolean; note: string }>
  >([])
  const [disclaimer, setDisclaimer] = useState('')
  const [claim, setClaim] = useState<ClaimPreparation | null>(null)
  const [health, setHealth] = useState<ClaimHealthReport | null>(null)
  const [healthStamp, setHealthStamp] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const familyId = useMemo(() => {
    if (session?.role === 'family') return session.userId
    return familyIdParam
  }, [session, familyIdParam])

  useEffect(() => {
    if (!existingId) return
    void claimService.get(existingId).then((result) => {
      if (!result.ok) {
        setError(result.message || fw.loadError)
        return
      }
      setClaim(result.value)
      setStep(4)
    })
  }, [existingId, fw.loadError])

  // Re-run the health check whenever the claim, its checklist or its documents change.
  const claimId = claim?.id
  const claimStamp = claim ? `${claim.updatedAt}|${claim.checklist.map((i) => i.status).join(',')}|${claim.documents.length}` : ''
  useEffect(() => {
    if (!claimId) return
    let cancelled = false
    void claimService.healthCheck(claimId).then((result) => {
      if (cancelled) return
      if (result.ok) {
        setHealth(result.value)
        setHealthStamp(claimStamp)
      }
    })
    return () => {
      cancelled = true
    }
  }, [claimId, claimStamp])

  async function createClaim() {
    if (!familyId && session?.role === 'field-worker') {
      setError(fw.selectFamilyFirst)
      return
    }
    setBusy(true)
    setError(null)
    const clientRequestId = crypto.randomUUID()
    const payload = {
      familyId,
      incidentType,
      incidentDate: incidentDate || null,
      incidentLocation: incidentLocation || null,
      affectedPersonOrProperty: affected || null,
      incidentDescription: description || null,
      policyId: policyId || null,
      clientRequestId,
    }
    if (!navigator.onLine) {
      await saveOfflineDraft({
        id: clientRequestId,
        type: 'claim-prep',
        payload,
        updatedAt: new Date().toISOString(),
        synced: false,
      })
      setBusy(false)
      setError(fw.savedOffline)
      return
    }
    const result = await claimService.create(payload)
    setBusy(false)
    if (!result.ok) {
      setError(result.message || fw.loadError)
      return
    }
    setClaim(result.value)
    setStep(4)
  }

  async function loadSuggestions() {
    const result = await claimService.suggestPolicies(incidentType, familyId)
    if (!result.ok) {
      setError(result.message || fw.loadError)
      return
    }
    setSuggestions(result.value.items)
    setPendingConfirmation(result.value.pendingConfirmation ?? 0)
    setDisclaimer(result.value.disclaimer)
    setStep(3)
  }

  async function updateChecklist(itemId: string, status: string) {
    if (!claim) return
    await claimService.updateChecklist(claim.id, itemId, { status })
    const refreshed = await claimService.get(claim.id)
    if (refreshed.ok) setClaim(refreshed.value)
  }

  async function upload(itemId: string, file: File | null) {
    if (!claim || !file) return
    await claimService.uploadDocument(claim.id, file, itemId)
    const refreshed = await claimService.get(claim.id)
    if (refreshed.ok) setClaim(refreshed.value)
  }

  async function markReady() {
    if (!claim) return
    const result = await claimService.update(claim.id, {
      preparationStatus: 'READY_FOR_FAMILY_REVIEW',
    })
    if (result.ok) setClaim(result.value)
  }

  async function familyConfirm() {
    if (!claim) return
    const result = await claimService.update(claim.id, {
      familyConfirmed: true,
      preparationStatus: 'READY_FOR_EXTERNAL_SUBMISSION',
    })
    if (result.ok) setClaim(result.value)
  }

  return (
    <section className="py-10 sm:py-14">
      <PageContainer width="narrow">
        <p className="text-lg font-semibold text-forest">{messages.appName}</p>
        <h1 className="mt-2 text-3xl font-bold text-ink">{fw.prepareClaim}</h1>
        <p className="mt-3 text-base text-muted">{fw.claimHelp}</p>

        {error ? (
          <p role="alert" className="mt-4 text-base font-semibold text-saffron">
            {error}
          </p>
        ) : null}

        {step === 1 ? (
          <div className="mt-6 space-y-3">
            <p className="font-semibold text-ink">{fw.incidentType}</p>
            {INCIDENTS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setIncidentType(item)}
                className={`block min-h-12 w-full rounded-control border px-4 text-left font-semibold ${
                  incidentType === item ? 'border-forest bg-forest/10 text-forest' : 'border-line bg-white'
                }`}
              >
                {claimLabels.incident(item, lang)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setStep(2)}
              className="min-h-12 w-full rounded-control bg-forest text-base font-bold text-white"
            >
              {messages.continue}
            </button>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="mt-6 space-y-3">
            <input type="date" value={incidentDate} onChange={(e) => setIncidentDate(e.target.value)} className="min-h-12 w-full rounded-control border border-line px-3" />
            <input value={incidentLocation} onChange={(e) => setIncidentLocation(e.target.value)} placeholder={fw.incidentLocation} className="min-h-12 w-full rounded-control border border-line px-3" />
            <input value={affected} onChange={(e) => setAffected(e.target.value)} placeholder={fw.affected} className="min-h-12 w-full rounded-control border border-line px-3" />
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder={fw.incidentDescription} className="min-h-28 w-full rounded-control border border-line px-3 py-2" />
            <button type="button" disabled={busy} onClick={() => void loadSuggestions()} className="min-h-12 w-full rounded-control bg-forest text-base font-bold text-white">
              {messages.continue}
            </button>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="mt-6 space-y-3">
            <p className="text-sm text-muted">{disclaimer}</p>
            {pendingConfirmation > 0 ? (
              <p role="status" className="rounded-control border border-saffron/50 bg-saffron/10 p-3 text-sm font-semibold text-ink">
                {lang === 'te'
                  ? `${pendingConfirmation} పాలసీ(లు) కుటుంబ నిర్ధారణ కోసం వేచి ఉన్నాయి. కుటుంబం నిర్ధారించిన తర్వాత వాటిని ఇక్కడ ఎంచుకోవచ్చు.`
                  : `${pendingConfirmation} ${pendingConfirmation === 1 ? 'policy is' : 'policies are'} waiting for the family to confirm. You can choose ${pendingConfirmation === 1 ? 'it' : 'them'} here after the family confirms.`}
              </p>
            ) : null}
            {!suggestions.length ? (
              <p className="text-sm text-muted">
                {lang === 'te'
                  ? 'నిర్ధారించిన పాలసీలు లేవు. అయినా పత్రాల జాబితాను సిద్ధం చేయవచ్చు.'
                  : 'No confirmed policies yet. You can still prepare the document checklist.'}
              </p>
            ) : null}
            {suggestions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPolicyId(item.id)}
                className={`block w-full rounded-control border px-4 py-3 text-left ${
                  policyId === item.id ? 'border-forest bg-forest/10' : 'border-line bg-white'
                }`}
              >
                <p className="font-bold text-ink">{claimLabels.insurance(item.insuranceType, lang)}</p>
                <p className="text-sm text-muted">{item.insurerName || '—'}</p>
                <p className="text-sm font-semibold text-forest">
                  {item.possiblyRelevant ? fw.maybeRelevant : fw.needsVerification}
                </p>
              </button>
            ))}
            <button
              type="button"
              disabled={busy}
              onClick={() => void createClaim()}
              className="min-h-12 w-full rounded-control bg-forest text-base font-bold text-white"
            >
              {fw.saveClaimPrep}
            </button>
          </div>
        ) : null}

        {step >= 4 && claim ? (
          <div className="mt-6 space-y-5">
            <ClaimHealthCheck report={health} lang={lang} loading={healthStamp !== claimStamp} />

            <div className="rounded-control border border-line bg-white p-4">
              <p className="font-bold text-ink">{fw.requirements}</p>
              {(claim.requirements.documentsNeeded.length
                ? claim.requirements.documentsNeeded
                : [claim.requirements.fallbackNotice || '']
              ).map((item) => (
                <p key={item} className="mt-2 text-base text-muted">
                  • {item}
                </p>
              ))}
            </div>

            <div className="rounded-control border border-line bg-white p-4">
              <p className="font-bold text-ink">{fw.checklist}</p>
              <ul className="mt-3 space-y-3">
                {claim.checklist.map((item) => (
                  <li key={item.id} className="rounded-control border border-line p-3">
                    <p className="font-semibold text-ink">{item.documentType}</p>
                    <p className="text-sm font-semibold text-muted">{claimLabels.checklist(item.status, lang)}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {['AVAILABLE', 'MISSING', 'TO_BE_COLLECTED', 'NOT_APPLICABLE'].map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => void updateChecklist(item.id, status)}
                          aria-pressed={item.status === status}
                          className={`rounded-control border px-2 py-1 text-xs font-bold ${
                            item.status === status ? 'border-forest bg-forest text-white' : 'border-line'
                          }`}
                        >
                          {claimLabels.checklist(status, lang)}
                        </button>
                      ))}
                    </div>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      className="mt-2 block w-full text-sm"
                      onChange={(event) => void upload(item.id, event.target.files?.[0] ?? null)}
                    />
                  </li>
                ))}
              </ul>
            </div>

            <p className="text-base font-semibold text-forest">
              {fw.status}: {claimLabels.preparation(claim.preparationStatus, lang)}
            </p>

            {session?.role === 'field-worker' ? (
              <button type="button" onClick={() => void markReady()} className="min-h-12 w-full rounded-control bg-forest font-bold text-white">
                {fw.readyForFamily}
              </button>
            ) : (
              <button type="button" onClick={() => void familyConfirm()} className="min-h-12 w-full rounded-control bg-forest font-bold text-white">
                {fw.familyConfirm}
              </button>
            )}
          </div>
        ) : null}

        <p className="mt-8">
          <Link
            to={session?.role === 'family' ? '/family?section=claims' : '/field-worker/dashboard'}
            className="text-lg font-semibold text-forest underline"
            onClick={(event) => {
              if (session?.role === 'field-worker') {
                event.preventDefault()
                navigate('/field-worker/dashboard')
              }
            }}
          >
            {fw.backDashboard}
          </Link>
        </p>
      </PageContainer>
    </section>
  )
}
