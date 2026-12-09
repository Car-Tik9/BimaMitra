/**
 * Claim assistance C-5: the claim helper chat. Answers questions about THIS claim.
 *   1. agent level: fixed rules answer the common questions from the claim's own data
 *   2. LLM level: anything else, written only from this claim's details and the policy text
 *   3. otherwise: "I'm not sure, ask the insurer or field worker"
 * The rules part is pure and offline; the LLM part goes through the laptop agent.
 */
import { inLang, tri } from '@/i18n/pick'
import type { WrittenBy } from '@/agent/writtenBy'
import type { ClaimHealthReport } from '@/claims/ClaimService'
import { documentGuide } from '@/claims/documentGuide'
import { nextSteps } from '@/claims/nextSteps'

type Lang = 'en' | 'te' | 'hi'
export type HelperLevel = 'rules' | 'ai' | 'unsure'
export type HelperAnswer = { level: HelperLevel; text: string; by?: WrittenBy }

export type ClaimContext = {
  incidentType: string
  incidentDate: string | null
  incidentLocation: string | null
  affected: string | null
  description: string | null
  policyLabel: string | null
  checklist: { id: string; documentType: string; status: string }[]
  documents: { checklistItemId: string | null }[]
  report: ClaimHealthReport | null
}

const STATUS_WORD: Record<string, { en: string; te: string; hi: string }> = {
  AVAILABLE: { en: 'have it', te: 'ఉంది', hi: 'है' },
  MISSING: { en: 'missing', te: 'లేదు', hi: 'नहीं है' },
  TO_BE_COLLECTED: { en: 'to collect', te: 'సేకరించాలి', hi: 'लाना है' },
  NOT_APPLICABLE: { en: 'not needed', te: 'అవసరం లేదు', hi: 'ज़रूरत नहीं' },
}

/** The document a question names, matched by its words ("death certificate", "bills"). */
function namedDocument(question: string, ctx: ClaimContext) {
  const q = question.toLowerCase()
  return ctx.checklist.find((item) =>
    item.documentType
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length > 3)
      .some((w) => q.includes(w)),
  )
}

export function answerByRules(question: string, ctx: ClaimContext, lang: Lang): HelperAnswer | null {
  const t = tri(lang)
  const q = question.toLowerCase()
  const rules = (text: string): HelperAnswer => ({ level: 'rules', text })

  if (/approv|reject|will (i|we|they) (get|be paid)|will it be paid|guarantee|ఆమోద|తిరస్కర/.test(q))
    return rules(t('Only the insurer decides whether a claim is paid. I can help you get every paper ready so nothing delays it.', 'క్లెయిమ్ చెల్లించాలా వద్దా బీమా కంపెనీయే నిర్ణయిస్తుంది. ఆలస్యం కాకుండా అన్ని పత్రాలు సిద్ధం చేయడంలో సహాయం చేస్తాను.', 'क्लेम का पैसा मिलेगा या नहीं, यह केवल बीमा कंपनी तय करती है। मैं हर कागज़ तैयार करने में मदद कर सकता हूँ ताकि कोई देरी न हो।'))

  // "Where do I get X?" / "Explain: <readiness item>"
  if (/where|how (do|can) i get|ఎక్కడ/.test(q)) {
    const doc = namedDocument(question, ctx)
    const guide = documentGuide(doc?.documentType ?? question)
    if (guide) return rules(`${doc ? `${doc.documentType}: ` : ''}${inLang(guide.where, lang)}${guide.tip ? `\n${inLang(guide.tip, lang)}` : ''}`)
  }
  if (/^explain|వివరించ/.test(q) && ctx.report) {
    const check = ctx.report.checks.find((c) => q.includes(c.title.en.toLowerCase()) || question.includes(c.title.te))
    if (check) return rules(`${inLang(check.title, lang)}: ${inLang(check.detail, lang)}${check.action ? `\n${t('What to do', 'ఏమి చేయాలి', 'क्या करें')}: ${inLang(check.action, lang)}` : ''}`)
  }

  if (/deadline|last date|how (many|much) (days|time)|time limit|when (should|must|do) (i|we) (submit|apply|claim)|by when|గడువు|ఎన్ని రోజుల/.test(q)) {
    if (!ctx.report?.deadline) return rules(t('No deadline is recorded for this claim. Ask the insurer soon, because most claims have a time limit.', 'ఈ క్లెయిమ్‌కు గడువు నమోదు కాలేదు. చాలా క్లెయిమ్‌లకు సమయ పరిమితి ఉంటుంది కాబట్టి త్వరగా బీమా కంపెనీని అడగండి.', 'इस क्लेम की कोई आख़िरी तारीख दर्ज नहीं है। बीमा कंपनी से जल्द पूछें, क्योंकि ज़्यादातर क्लेम की समय-सीमा होती है।'))
    const basis = ctx.report.deadline.basis === 'OFFICIAL' ? t('This is the official deadline.', 'ఇది అధికారిక గడువు.', 'यह आधिकारिक आख़िरी तारीख है।') : t('This is the usual time limit; confirm it with the insurer.', 'ఇది సాధారణ గడువు; బీమా కంపెనీతో నిర్ధారించండి.', 'यह आम समय-सीमा है; बीमा कंपनी से पुष्टि करें।')
    return rules(`${inLang(ctx.report.deadline.text, lang)}\n${basis}`)
  }

  if (/document|paper|papers|what (do|should) i (bring|need|collect)|still need|పత్ర|కాగితా/.test(q)) {
    const needed = ctx.checklist.filter((i) => i.status !== 'NOT_APPLICABLE' && !ctx.documents.some((d) => d.checklistItemId === i.id))
    if (!needed.length) return rules(t('All documents on the list are uploaded.', 'జాబితాలోని అన్ని పత్రాలు అప్‌లోడ్ అయ్యాయి.', 'सूची के सभी दस्तावेज़ अपलोड हो गए हैं।'))
    return rules(
      `${t('Still to upload:', 'ఇంకా అప్‌లోడ్ చేయాల్సినవి:', 'अभी अपलोड करना है:')}\n${needed.map((i) => `• ${i.documentType} (${(STATUS_WORD[i.status] ? inLang(STATUS_WORD[i.status], lang) : i.status)})`).join('\n')}`,
    )
  }

  if (/what (next|now|should i do|do i do)|next step|తర్వాత ఏమి/.test(q)) {
    const steps = nextSteps(ctx.report, ctx.checklist, ctx.documents, lang).slice(0, 3)
    if (!steps.length) return rules(t('Your papers look ready. Confirm the claim, then submit it to the insurer.', 'మీ పత్రాలు సిద్ధంగా ఉన్నాయి. క్లెయిమ్ నిర్ధారించి బీమా కంపెనీకి సమర్పించండి.', 'आपके कागज़ तैयार लगते हैं। क्लेम की पुष्टि करें, फिर बीमा कंपनी को जमा करें।'))
    return rules(steps.map((s, i) => `${i + 1}. ${s.text}`).join('\n'))
  }

  if (/ready|status|complete|can i submit|సిద్ధ|స్థితి/.test(q) && ctx.report) {
    const problems = ctx.report.checks.filter((c) => c.level !== 'GREEN').map((c) => `• ${inLang(c.title, lang)}`)
    return rules(`${inLang(ctx.report.headline, lang)}${problems.length ? `\n${problems.join('\n')}` : ''}`)
  }
  return null
}

/** Everything the LLM may use for this claim, as plain lines. */
export function claimContextLines(ctx: ClaimContext): string[] {
  const lines = [
    `Incident: ${ctx.incidentType}${ctx.incidentDate ? ` on ${ctx.incidentDate}` : ''}${ctx.incidentLocation ? ` at ${ctx.incidentLocation}` : ''}`,
    ctx.affected ? `Who or what was affected: ${ctx.affected}` : '',
    ctx.description ? `What the family said: ${ctx.description}` : '',
    ctx.policyLabel ? `Policy chosen for the claim: ${ctx.policyLabel}` : 'No policy chosen for the claim',
    `Documents: ${ctx.checklist.map((i) => `${i.documentType} (${STATUS_WORD[i.status]?.en ?? i.status}${ctx.documents.some((d) => d.checklistItemId === i.id) ? ', uploaded' : ''})`).join('; ')}`,
  ]
  if (ctx.report) {
    lines.push(`Readiness: ${ctx.report.headline.en}`)
    for (const c of ctx.report.checks) lines.push(`- ${c.level}: ${c.title.en}. ${c.detail.en}${c.action ? ` What to do: ${c.action.en}` : ''}`)
    if (ctx.report.deadline) lines.push(`Deadline: ${ctx.report.deadline.text.en} (${ctx.report.deadline.basis.toLowerCase()})`)
  }
  return lines.filter(Boolean)
}

export const HELPER_UNSURE: Record<Lang, string> = {
  en: "I'm not sure about that from this claim. Please ask the insurer or your field worker.",
  te: 'ఈ క్లెయిమ్ వివరాల నుండి దానిపై ఖచ్చితంగా చెప్పలేను. దయచేసి బీమా కంపెనీని లేదా ఫీల్డ్ వర్కర్‌ను అడగండి.',
  hi: 'इस क्लेम की जानकारी से मैं पक्का नहीं कह सकता। कृपया बीमा कंपनी या अपने फील्ड वर्कर से पूछें।',
}
