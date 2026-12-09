import { asLang3, inLang, tri } from '@/i18n/pick'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight, CheckCircle2, FileText, Upload } from 'lucide-react'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { PageContainer } from '@/components/PageContainer'
import { claimService, type ClaimHealthReport } from '@/claims/ClaimService'
import { ClaimHealthCheck } from '@/components/claims/ClaimHealthCheck'
import { NgoRecommendationsPanel } from '@/components/claims/NgoRecommendationsPanel'
import { ClaimHelperChat } from '@/components/claims/ClaimHelperChat'
import { CoverageDecisionBanner } from '@/components/claims/CoverageDecisionBanner'
import { NextStepsPanel } from '@/components/claims/NextStepsPanel'
import { PolicyCoverageCheck } from '@/components/claims/PolicyCoverageCheck'
import { WhatHappenedCard } from '@/components/claims/WhatHappenedCard'
import { saveOfflineDraft } from '@/fieldWorker/offlineDrafts'
import type { ClaimPreparation } from '@/fieldWorker/types'
import { useAuth } from '@/auth/AuthProvider'
import { claimLabels } from '@/claims/labels'
import { documentGuide, NO_GUIDE } from '@/claims/documentGuide'
import { decide, type Decision } from '@/claims/autoDecide'
import { checkPolicyForIncident } from '@/claims/claimCoverage'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'
import { CLAIM_TYPES, claimTypeConfig, type ClaimType } from '@/claims/claimTypes'
import { ClaimContextCard } from '@/components/claims/ClaimContextCard'
import { AssistanceRequestPanel } from '@/components/claims/AssistanceRequestPanel'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input, Textarea } from '@/components/ui/Input'
import { ProgressSteps } from '@/components/ui/ProgressSteps'

/** The six claim steps, in the app language. */
function claimJourney(lang: string) {
  const t = tri(lang)
  return [
    { id: 'incident-type', label: t('What happened', 'ఏం జరిగింది', 'क्या हुआ') },
    { id: 'incident-details', label: t('Incident details', 'సంఘటన వివరాలు', 'घटना का विवरण') },
    { id: 'policy-matching', label: t('Policy matching', 'పాలసీ సరిపోలిక', 'पॉलिसी मिलान') },
    { id: 'guidance', label: t('Guidance', 'మార్గదర్శనం', 'मार्गदर्शन') },
    { id: 'documents', label: t('Documents', 'పత్రాలు', 'दस्तावेज़') },
    { id: 'review', label: t('Review', 'సమీక్ష', 'समीक्षा') },
  ]
}

export function WorkerClaimPreparationPage() {
  return (
    <RoleGuard role="field-worker">
      <ClaimPreparationWizard />
    </RoleGuard>
  )
}

export function IndividualClaimPreparationPage() {
  return (
    <RoleGuard role="individual">
      <ClaimPreparationWizard />
    </RoleGuard>
  )
}

function ClaimPreparationWizard() {
  const { messages, locale } = useLanguage()
  const lang = locale
  // Our claim helpers have English and Telugu text only; Hindi readers get English there for now.
  // Our claim helpers now have English, Telugu and Hindi text.
  const ourLang = asLang3(locale)
  const [pendingConfirmation, setPendingConfirmation] = useState(0)
  const { session } = useAuth()
  const fw = messages.fieldWorker
  const navigate = useNavigate()
  const routeParams = useParams()
  const [params] = useSearchParams()
  const individualIdParam = params.get('individualId') || undefined
  const existingId = routeParams.id || params.get('id') || undefined

  const [step, setStep] = useState(1)
  /** The automatic answer after the questions: the policy that covers it, or none (then NGOs). */
  const [decision, setDecision] = useState<Decision | null>(null)
  const [deciding, setDeciding] = useState(false)
  /** A question sent from "What to do next" to the claim helper chat. */
  const [helperQuestion, setHelperQuestion] = useState<{ question: string; n: number } | null>(null)
  const [incidentType, setIncidentType] = useState<ClaimType>('ILLNESS_HOSPITALISATION')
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

  const individualId = useMemo(() => {
    if (session?.role === 'individual') return session.userId
    return individualIdParam
  }, [session, individualIdParam])

  function applyClaim(next: ClaimPreparation) {
    setClaim(next)
    if (CLAIM_TYPES.includes(next.incidentType as ClaimType)) {
      setIncidentType(next.incidentType as ClaimType)
    }
    setIncidentDate(next.incidentDate || '')
    setIncidentLocation(next.incidentLocation || '')
    setAffected(next.affectedPersonOrProperty || '')
    setDescription(next.incidentDescription || '')
    setPolicyId(next.policyId || '')
  }

  useEffect(() => {
    if (!existingId) return
    let active = true
    const loadClaim = async () => {
      const result = await claimService.get(existingId)
      if (!active) return
      if (!result.ok) {
        setError(result.message || fw.loadError)
        return
      }
      applyClaim(result.value)
      setStep(4)
    }
    void loadClaim()
    const timer = window.setInterval(() => void loadClaim(), 15_000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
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

  async function createClaim(chosenPolicyId?: string) {
    if (!individualId && session?.role === 'field-worker') {
      setError(fw.selectFamilyFirst)
      return
    }
    setBusy(true)
    setError(null)
    const clientRequestId = crypto.randomUUID()
    const payload = {
      individualId,
      incidentType,
      incidentDate: incidentDate || null,
      incidentLocation: incidentLocation || null,
      affectedPersonOrProperty: affected || null,
      incidentDescription: description || null,
      policyId: (chosenPolicyId ?? policyId) || null,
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

  /**
   * Straight to the answer (individuals): check every saved policy against what happened (C-2:
   * rules first, AI only if unsure). If one covers it, open the claim with that policy; if none
   * does, show NGO suggestions and government schemes instead.
   */
  async function autoDecide() {
    setDeciding(true)
    setError(null)
    const result = await claimService.suggestPolicies(incidentType, individualId)
    if (!result.ok) {
      setDeciding(false)
      setError(result.message || fw.loadError)
      return
    }
    setSuggestions(result.value.items)
    setPendingConfirmation(result.value.pendingConfirmation ?? 0)
    setDisclaimer(result.value.disclaimer)
    const candidates = await Promise.all(
      result.value.items.map(async (item) => ({
        id: item.id,
        label: `${claimLabels.insurance(item.insuranceType, lang)}${item.insurerName ? ` (${item.insurerName})` : ''}`,
        finding: await checkPolicyForIncident(item.id, incidentType, description, ourLang, incidentDate),
      })),
    )
    const answer = decide(candidates)
    setDecision(answer)
    setDeciding(false)
    if (answer.status === 'none') {
      setStep(5)
      return
    }
    setPolicyId(answer.best.id)
    await createClaim(answer.best.id)
  }

  async function loadSuggestions() {
    const result = await claimService.suggestPolicies(incidentType, individualId)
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
      preparationStatus: 'READY_FOR_INDIVIDUAL_REVIEW',
      expectedUpdatedAt: claim.updatedAt,
    })
    if (result.ok) setClaim(result.value)
  }

  async function individualConfirm() {
    if (!claim) return
    const result = await claimService.update(claim.id, {
      individualConfirmed: true,
      preparationStatus: 'READY_FOR_EXTERNAL_SUBMISSION',
      expectedUpdatedAt: claim.updatedAt,
    })
    if (result.ok) setClaim(result.value)
  }

  const claimReady = step >= 4 && Boolean(claim)
  const journeyStep =
    step <= 3
      ? step
      : claim?.preparationStatus === 'READY_FOR_INDIVIDUAL_REVIEW' ||
          claim?.preparationStatus === 'READY_FOR_EXTERNAL_SUBMISSION'
        ? 6
        : claim?.documents.length || claim?.checklist.some((item) => item.status !== 'TO_BE_COLLECTED')
          ? 5
          : 4

  async function saveIncidentEdit() {
    if (!claim) return
    setBusy(true)
    const result = await claimService.update(claim.id, {
      incidentType,
      incidentDate: incidentDate || null,
      incidentLocation: incidentLocation || null,
      affectedPersonOrProperty: affected || null,
      incidentDescription: description || null,
      expectedUpdatedAt: claim.updatedAt,
    })
    setBusy(false)
    if (result.ok) {
      applyClaim(result.value)
      setStep(4)
    } else {
      setError(result.message || fw.loadError)
    }
  }

  return (
    <section className="py-10 sm:py-14">
      <PageContainer width={claimReady ? 'default' : 'reading'}>
        {/* The title comes first on every step (it used to appear below the claim card once the claim existed). */}
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{fw.prepareClaim}</h1>
        <p className="mt-2 max-w-2xl text-base text-muted">{session?.role === 'individual' ? fw.claimHelpIndividual : fw.claimHelp}</p>

        <ProgressSteps steps={claimJourney(ourLang)} current={journeyStep} className="mt-6" />

        {error ? (
          <Alert tone="error" className="mt-4">
            {error}
          </Alert>
        ) : null}

        {claim && !claimReady ? (
          <div className="mt-5">
            <ClaimContextCard claim={claim} lang={lang} />
          </div>
        ) : null}

        {step === 1 ? (
          <Card className="mt-6 space-y-3">
            <WhatHappenedCard
              lang={ourLang}
              onApply={(intake, text) => {
                // Only what was understood; the person can still change everything in the next steps.
                if (intake.incidentType) setIncidentType(intake.incidentType)
                if (intake.incidentDate) setIncidentDate(intake.incidentDate)
                if (intake.affected) setAffected(intake.affected)
                if (intake.location) setIncidentLocation(intake.location)
                setDescription(text)
              }}
            />
            <p className="font-semibold text-ink">{fw.incidentType}</p>
            <div className="grid gap-3 sm:grid-cols-2">
            {CLAIM_TYPES.map((item) => {
              const config = claimTypeConfig[item]
              const Icon = config.icon
              return (
              <button
                key={item}
                type="button"
                onClick={() => setIncidentType(item)}
                className={`flex min-h-28 w-full items-start gap-3 rounded-[1.25rem] border p-4 text-left ${
                  incidentType === item ? 'border-indigo bg-indigo-light text-indigo' : 'border-line bg-white'
                }`}
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-indigo-light text-indigo">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span>
                  <span className="block font-bold">{claimLabels.incident(item, lang)}</span>
                  <span className="mt-1 block text-sm font-normal text-muted">{inLang(config.description, ourLang)}</span>
                </span>
              </button>
              )
            })}
            </div>
            <Button size="lg" className="w-full" onClick={() => setStep(2)}>
              {messages.continue}
            </Button>
          </Card>
        ) : null}

        {step === 2 ? (
          <Card className="mt-6 space-y-3">
            <Input type="date" value={incidentDate} onChange={(e) => setIncidentDate(e.target.value)} />
            <Input value={incidentLocation} onChange={(e) => setIncidentLocation(e.target.value)} placeholder={fw.incidentLocation} />
            <Input value={affected} onChange={(e) => setAffected(e.target.value)} placeholder={fw.affected} />
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder={fw.incidentDescription} />
            <Button
              size="lg"
              disabled={busy || deciding}
              onClick={() => void (claim ? saveIncidentEdit() : session?.role === 'individual' ? autoDecide() : loadSuggestions())}
              className="w-full"
            >
              {claim ? (lang === 'te' ? 'వివరాలు సేవ్ చేయండి' : lang === 'hi' ? 'विवरण सेव करें' : 'Save details') : deciding ? (lang === 'te' ? 'మీ పాలసీలను సరిచూస్తున్నాం…' : lang === 'hi' ? 'आपकी पॉलिसी जाँच रहे हैं…' : 'Checking your policies…') : messages.continue}
            </Button>
          </Card>
        ) : null}

        {step === 3 ? (
          <Card className="mt-6 space-y-3">
            <p className="text-sm text-muted">{disclaimer}</p>
            {pendingConfirmation > 0 ? (
              <Alert tone="warning">
                {lang === 'te'
                  ? `${pendingConfirmation} పాలసీ(లు) కుటుంబ నిర్ధారణ కోసం వేచి ఉన్నాయి. కుటుంబం నిర్ధారించిన తర్వాత వాటిని ఇక్కడ ఎంచుకోవచ్చు.`
                  : `${pendingConfirmation} ${pendingConfirmation === 1 ? 'policy is' : 'policies are'} waiting for the individual to confirm. You can choose ${pendingConfirmation === 1 ? 'it' : 'them'} here after the individual confirms.`}
              </Alert>
            ) : null}
            {!suggestions.length ? (
              <p className="text-sm text-muted">
                {lang === 'te'
                  ? 'నిర్ధారించిన పాలసీలు లేవు. అయినా పత్రాల జాబితాను సిద్ధం చేయవచ్చు.'
                  : 'No confirmed policies yet. You can still prepare the document checklist.'}
              </p>
            ) : null}
            {suggestions.map((item) => (
              <div key={item.id}>
                <button
                  type="button"
                  onClick={() => setPolicyId(item.id)}
                  className={`block w-full rounded-control border px-4 py-3 text-left ${
                    policyId === item.id ? 'border-indigo bg-indigo-light' : 'border-line bg-white'
                  }`}
                >
                  <p className="font-bold text-ink">{claimLabels.insurance(item.insuranceType, lang)}</p>
                  <p className="text-sm text-muted">{item.insurerName || '—'}</p>
                  <p className="text-sm font-semibold text-indigo">
                    {item.possiblyRelevant ? fw.maybeRelevant : fw.needsVerification}
                  </p>
                </button>
                {/* C-2: does this policy cover what happened? (rules first, AI only if unsure) */}
                {session?.role === 'individual' ? (
                  <PolicyCoverageCheck policyId={item.id} incident={incidentType} description={description} lang={ourLang} incidentDate={incidentDate} />
                ) : null}
              </div>
            ))}
            <Button size="lg" disabled={busy} onClick={() => void createClaim()} className="w-full">
              {fw.saveClaimPrep}
            </Button>
          </Card>
        ) : null}

        {step === 5 && decision?.status === 'none' ? (
          <div className="mt-6 space-y-4">
            <CoverageDecisionBanner decision={decision} lang={ourLang} death={incidentType === 'DEATH_OF_EARNING_MEMBER'} />
            <NgoRecommendationsPanel claimType={incidentType} individualId={individualId} />
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                disabled={busy}
                onClick={() => void createClaim('')}
                className="min-h-12 flex-1 rounded-control border border-forest bg-white px-4 text-base font-bold text-forest"
              >
                {lang === 'te' ? 'అయినా క్లెయిమ్ పత్రాలు సిద్ధం చేయండి' : lang === 'hi' ? 'फिर भी क्लेम के कागज़ तैयार करें' : 'Prepare the claim papers anyway'}
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="min-h-12 flex-1 rounded-control border border-line bg-white px-4 text-base font-semibold text-ink"
              >
                {lang === 'te' ? 'పాలసీని నేనే ఎంచుకుంటాను' : lang === 'hi' ? 'पॉलिसी मैं खुद चुनूँगा' : 'Choose a policy myself'}
              </button>
            </div>
          </div>
        ) : null}

        {claimReady && claim ? (
          <div className="mt-6 grid grid-cols-1 gap-6 min-[900px]:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] min-[900px]:items-start min-[900px]:gap-7">
            <div className="min-w-0 space-y-4">
              <ClaimContextCard
                claim={claim}
                lang={lang}
                onEditIncident={() => setStep(1)}
              />

              {decision && decision.status !== 'none' ? <CoverageDecisionBanner decision={decision} lang={ourLang} death={incidentType === 'DEATH_OF_EARNING_MEMBER'} /> : null}

              <ClaimHealthCheck report={health} lang={ourLang} loading={healthStamp !== claimStamp} />

              {/* C-3: what to do next, most urgent first (fixed rules) */}
              <NextStepsPanel
                report={health}
                checklist={claim.checklist}
                documents={claim.documents}
                lang={ourLang}
                onAsk={(question) => setHelperQuestion((prev) => ({ question, n: (prev?.n ?? 0) + 1 }))}
              />

              {/* C-5: questions about this claim (rules first, then the AI, then "not sure") */}
              <ClaimHelperChat
                lang={ourLang}
                policyId={session?.role === 'individual' ? claim.policyId : null}
                incoming={helperQuestion}
                ctx={{
                  incidentType: claim.incidentType,
                  incidentDate: claim.incidentDate,
                  incidentLocation: claim.incidentLocation,
                  affected: claim.affectedPersonOrProperty,
                  description: claim.incidentDescription,
                  policyLabel: suggestions.find((p) => p.id === claim.policyId)
                    ? `${claimLabels.insurance(suggestions.find((p) => p.id === claim.policyId)!.insuranceType, 'en')} · ${suggestions.find((p) => p.id === claim.policyId)!.insurerName ?? ''}`
                    : null,
                  checklist: claim.checklist,
                  documents: claim.documents,
                  report: health,
                }}
              />

              <Card>
                <p className="text-lg font-bold text-ink">{fw.requirements}</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {(claim.requirements.documentsNeeded.length
                    ? claim.requirements.documentsNeeded
                    : [claim.requirements.fallbackNotice || (lang === 'te' ? 'అవసరాలు ఇంకా లేవు.' : lang === 'hi' ? 'अभी कोई ज़रूरत दर्ज नहीं है।' : 'No requirements listed yet.')]
                  )
                    .filter(Boolean)
                    .map((item) => (
                      <li key={item}>
                        <Badge tone="success" className="min-h-10 gap-2 text-sm font-semibold">
                          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
                          {item}
                        </Badge>
                      </li>
                    ))}
                </ul>
              </Card>

              <Card>
                <p className="text-lg font-bold text-ink">{fw.checklist}</p>
                <ul className="mt-3 space-y-3">
                  {claim.checklist.map((item) => {
                    const uploaded = claim.documents.filter((doc) => doc.checklistItemId === item.id)
                    return (
                      <li key={item.id} className="rounded-[1.1rem] border border-line bg-background p-3 sm:p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex min-w-0 items-start gap-2">
                            <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-indigo-light text-indigo">
                              <FileText className="h-4 w-4" aria-hidden />
                            </span>
                            <div className="min-w-0">
                              <p className="font-bold text-ink">{item.documentType}</p>
                              <p className="mt-0.5 text-sm font-semibold text-muted">
                                {claimLabels.checklist(item.status, lang)}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* C-4: where to get this document (fixed guidance, no AI guessing) */}
                        <details className="mt-2 rounded-control bg-white px-3 py-2">
                          <summary className="min-h-9 cursor-pointer text-sm font-bold text-forest">
                            {lang === 'te' ? 'ఇది ఎక్కడ దొరుకుతుంది?' : lang === 'hi' ? 'यह कहाँ मिलेगा?' : 'Where do I get this?'}
                          </summary>
                          {(() => {
                            const guide = documentGuide(item.documentType)
                            if (!guide) return <p className="mt-1 text-sm text-ink">{inLang(NO_GUIDE, ourLang)}</p>
                            return (
                              <div className="mt-1 space-y-1 text-sm">
                                <p className="text-ink">{inLang(guide.where, ourLang)}</p>
                                {guide.tip ? <p className="text-muted">{inLang(guide.tip, ourLang)}</p> : null}
                              </div>
                            )
                          })()}
                        </details>

                        <div className="mt-3 flex flex-wrap gap-2">
                          {['AVAILABLE', 'MISSING', 'TO_BE_COLLECTED', 'NOT_APPLICABLE'].map((status) => (
                            <button
                              key={status}
                              type="button"
                              onClick={() => void updateChecklist(item.id, status)}
                              aria-pressed={item.status === status}
                              className={cn(
                                'min-h-11 rounded-full border px-4 text-sm font-bold',
                                item.status === status
                                  ? 'border-indigo bg-indigo text-white'
                                  : 'border-line bg-white text-ink',
                              )}
                            >
                              {claimLabels.checklist(status, lang)}
                            </button>
                          ))}
                        </div>

                        <label className="mt-3 flex min-h-16 cursor-pointer flex-col items-center justify-center rounded-[1rem] border border-dashed border-indigo-secondary/40 bg-white px-3 py-3 text-center">
                          <Upload className="h-5 w-5 text-indigo" aria-hidden />
                          <span className="mt-1 text-sm font-semibold text-ink">
                            {lang === 'te' ? 'పత్రం అప్‌లోడ్ చేయండి' : lang === 'hi' ? 'दस्तावेज़ अपलोड करें' : 'Upload document'}
                          </span>
                          <span className="mt-0.5 text-xs text-muted">PDF, JPG, PNG · max 10 MB</span>
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            className="sr-only"
                            onChange={(event) => void upload(item.id, event.target.files?.[0] ?? null)}
                          />
                        </label>

                        {uploaded.length > 0 ? (
                          <ul className="mt-2 space-y-1">
                            {uploaded.map((doc) => (
                              <li key={doc.id}>
                                <Badge tone="success" className="max-w-full gap-2 py-1 font-semibold">
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                  <span className="truncate">{doc.originalFilename}</span>
                                </Badge>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
              </Card>

              <Card className="flex flex-col gap-3 border-success/25 bg-success/8 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-base font-semibold text-ink">
                  {fw.status}:{' '}
                  <span className="text-success">{claimLabels.preparation(claim.preparationStatus, lang)}</span>
                </p>
                {session?.role === 'field-worker' ? (
                  <Button size="lg" onClick={() => void markReady()}>
                    {fw.readyForFamily}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Button>
                ) : (
                  <Button size="lg" onClick={() => void individualConfirm()}>
                    {fw.familyConfirm}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Button>
                )}
              </Card>

              <AssistanceRequestPanel
                claimPreparationId={claim.id}
                role={session?.role === 'field-worker' ? 'field-worker' : 'individual'}
                lang={lang}
                onChanged={() => void claimService.get(claim.id).then((result) => result.ok && setClaim(result.value))}
              />
            </div>

            <aside className="min-w-0 min-[900px]:sticky min-[900px]:top-6">
              <NgoRecommendationsPanel claimType={claim.incidentType} individualId={individualId} />
            </aside>
          </div>
        ) : null}

        <p className="mt-8">
          <Link
            to={session?.role === 'individual' ? '/individual/claims' : '/field-worker/dashboard'}
            className="text-lg font-semibold text-indigo underline"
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
