/**
 * Claim assistance C-3: "What to do next", a short ranked to-do list for the claim.
 * Agent level only (fixed rules): deadlines, documents and fixes come from the readiness check and
 * the checklist, never from the AI. The AI can explain a step in the claim helper chat (C-5).
 */
import { inLang, tri } from '@/i18n/pick'
import type { ClaimHealthReport } from '@/claims/ClaimService'

type Lang = 'en' | 'te' | 'hi'
export type Urgency = 'urgent' | 'soon' | 'later'
export type NextStep = { id: string; urgency: Urgency; text: string; why?: string; documentType?: string }

type ChecklistItem = { id: string; documentType: string; status: string }
type Uploaded = { checklistItemId: string | null }

const ORDER: Record<Urgency, number> = { urgent: 0, soon: 1, later: 2 }

export function nextSteps(report: ClaimHealthReport | null, checklist: ChecklistItem[], documents: Uploaded[], lang: Lang): NextStep[] {
  const t = tri(lang)
  const steps: NextStep[] = []
  const hasUpload = (itemId: string) => documents.some((d) => d.checklistItemId === itemId)

  for (const check of report?.checks ?? []) {
    if (check.level === 'GREEN' || !check.action) continue
    steps.push({ id: `check:${check.id}`, urgency: check.level === 'RED' ? 'urgent' : 'soon', text: inLang(check.action, lang), why: inLang(check.title, lang) })
  }
  if (report?.deadline) {
    steps.push({
      id: 'deadline',
      urgency: 'soon',
      text: inLang(report.deadline.text, lang),
      why: report.deadline.basis === 'OFFICIAL' ? t('Official deadline', 'అధికారిక గడువు', 'आधिकारिक आख़िरी तारीख') : t('Usual time limit; confirm with the insurer', 'సాధారణ గడువు; బీమా కంపెనీతో నిర్ధారించండి', 'आम समय-सीमा; बीमा कंपनी से पुष्टि करें'),
    })
  }
  for (const item of checklist) {
    if (item.status === 'NOT_APPLICABLE' || hasUpload(item.id)) continue
    if (item.status === 'AVAILABLE') {
      steps.push({ id: `upload:${item.id}`, urgency: 'later', text: t(`Upload a photo of the ${item.documentType}`, `${item.documentType} ఫోటో అప్‌లోడ్ చేయండి`, `${item.documentType} की फ़ोटो अपलोड करें`), why: t('You said you have it', 'మీ దగ్గర ఉందని చెప్పారు', 'आपने कहा कि यह आपके पास है'), documentType: item.documentType })
    } else {
      steps.push({ id: `get:${item.id}`, urgency: 'soon', text: t(`Get the ${item.documentType}`, `${item.documentType} సేకరించండి`, `${item.documentType} लाएँ`), why: t('Still needed for the claim', 'క్లెయిమ్‌కు ఇంకా కావాలి', 'क्लेम के लिए अभी चाहिए'), documentType: item.documentType })
    }
  }
  // Deadline first within "soon", then the rest in checklist order.
  return steps.sort((a, b) => ORDER[a.urgency] - ORDER[b.urgency] || Number(b.id === 'deadline') - Number(a.id === 'deadline'))
}

export function allDone(steps: NextStep[]): boolean {
  return steps.every((s) => s.id === 'deadline')
}
