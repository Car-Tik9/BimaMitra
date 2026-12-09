import { familyBenefitNote } from '@/schemes/familyBenefit'
import { asLang3, tri } from '@/i18n/pick'
import { writtenBy, type WrittenBy } from '@/agent/writtenBy'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ExternalLink, BotMessageSquare, Phone, RotateCcw, Send } from 'lucide-react'
import { FAQ_SUGGESTIONS, FAQ_SUGGESTIONS_HI, keywordAnswer, unknownAnswer } from '@/ai/policyFaq'
import { answeredNothing, describePolicy, expandForSearch, namedPolicies, pickPolicies, policyLabel } from '@/ai/policyChat'
import { checkCoverage, detectEvent, eventPolicyTypes } from '@/ai/coverageCheck'
import { deathAnswer } from '@/ai/deathAnswer'
import { periodText, policyPeriod } from '@/policies/policyDates'
import { policyDocumentChunks, searchPolicy } from '@/ai/policySearch'
import { askPolicyModel, type PolicyModelAnswer } from '@/agent/policyAskClient'
import type { Match } from '@/ai/rag'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { HeardBar, HoldToSpeakButton, SpeechLanguageSelect, VoiceStatus } from '@/components/voice/HoldToSpeak'
import { useHoldToSpeak } from '@/voice/useHoldToSpeak'
import { schemeService } from '@/coverage/SchemeService'
import type { Scheme } from '@/coverage/types'
import { policyService } from '@/policies/PolicyService'
import type { InsuranceType, PolicyDocument } from '@/policies/types'
import { PageContainer } from '@/components/PageContainer'
import { useLanguage } from '@/i18n/LanguageProvider'
import {
  HEALTH_HELPLINE,
  LAST_CHECKED,
  matchSchemes,
  type Lang,
  type SchemeMatch,
  type SchemeProfile,
  type Text,
} from '@/schemes/governmentSchemes'

type Option = { value: string; label: Text }
type Question = { key: keyof SchemeProfile; ask: Text; options: Option[] }

const QUESTIONS: Question[] = [
  {
    key: 'state',
    ask: { en: 'Which state does your family live in?', te: 'మీ కుటుంబం ఏ రాష్ట్రంలో ఉంటుంది?' },
    options: [
      { value: 'TS', label: { en: 'Telangana', te: 'తెలంగాణ' } },
      { value: 'AP', label: { en: 'Andhra Pradesh', te: 'ఆంధ్రప్రదేశ్' } },
      { value: 'other', label: { en: 'Another state', te: 'వేరే రాష్ట్రం' } },
    ],
  },
  {
    key: 'rationCard',
    ask: { en: 'What ration card does your family have?', te: 'మీ కుటుంబానికి ఏ రేషన్ కార్డు ఉంది?' },
    options: [
      { value: 'white', label: { en: 'White / rice card', te: 'తెల్ల / బియ్యం కార్డు' } },
      { value: 'other', label: { en: 'Another colour', te: 'వేరే రంగు కార్డు' } },
      { value: 'unsure', label: { en: 'No card / not sure', te: 'కార్డు లేదు / తెలియదు' } },
    ],
  },
  {
    key: 'senior',
    ask: { en: 'Is anyone in your family 70 years or older?', te: 'మీ కుటుంబంలో ఎవరికైనా 70 ఏళ్లు లేదా అంతకంటే ఎక్కువ ఉన్నాయా?' },
    options: [
      { value: 'yes', label: { en: 'Yes', te: 'అవును' } },
      { value: 'no', label: { en: 'No', te: 'లేదు' } },
    ],
  },
  {
    key: 'adultAge',
    ask: { en: 'How old is the main earning member?', te: 'ఇంటికి సంపాదించే ప్రధాన వ్యక్తి వయస్సు ఎంత?' },
    options: [
      { value: '18-50', label: { en: '18 to 50', te: '18 నుంచి 50' } },
      { value: '51-70', label: { en: '51 to 70', te: '51 నుంచి 70' } },
      { value: 'other', label: { en: 'Under 18 or over 70', te: '18 లోపు లేదా 70 పైన' } },
    ],
  },
  {
    key: 'bankAccount',
    ask: {
      en: 'Does that person have a savings account in a bank or post office?',
      te: 'ఆ వ్యక్తికి బ్యాంకు లేదా పోస్టాఫీసులో సేవింగ్స్ ఖాతా ఉందా?',
    },
    options: [
      { value: 'yes', label: { en: 'Yes', te: 'అవును' } },
      { value: 'no', label: { en: 'No', te: 'లేదు' } },
    ],
  },
]

type PolicyAnswer = {
  id: string
  label: string
  direct: string | null
  matches: Match[]
  searchFailed: boolean
  /** Written by the AI model from this policy's own text, when the model is running. */
  written: PolicyModelAnswer | null
  /** True when `written` came from the fixed coverage rules (quoting the policy), not from the AI. */
  byRules?: boolean
  /** Answered from the saved policy details, not the document. */
  fromDetails?: boolean
  /** Which AI model wrote it (cloud or this laptop). */
  by?: WrittenBy
}

type Msg =
  | { id: number; from: 'bot' | 'user'; text: string }
  | { id: number; from: 'bot'; results: SchemeMatch[] }
  | { id: number; from: 'bot'; policies: PolicyDocument[] }
  | { id: number; from: 'bot'; answers: PolicyAnswer[] }

const NO_INSURANCE = /no insurance|don'?t have (any )?insurance|scheme|yojana|government|free treatment|aarogyasri|ayushman|బీమా లేదు|పథక|ఆరోగ్యశ్రీ|ఆయుష్మాన్/i
const POLICY = /polic|claim|premium|renew|nominee|expir|cover|sum insured|explain|పాలసీ|క్లెయిమ్|ప్రీమియం|నామినీ|కవర్|గడువు/i
const TELUGU = /[ఀ-౿]/
const SUMMARY = /(explain|summar|overview|list|show|tell me about|describe).*(polic|insurance)|all (of )?(my|the) polic|what polic|which polic|వివరించు|అన్ని పాలసీ/i
const SPECIFIC_TOPIC = /claim|cover|expir|renew|nominee|document|premium|\bpay|sum |start|exclu|number|insurer|క్లెయిమ్|కవర్|గడువు|నామినీ|ప్రీమియం/i
const DECISION = /approv|reject|will i get|ఆమోద/i
const HUMAN = /help|talk|call|ngo|worker|person|someone|సహాయం|మాట్లాడ|ఎన్జీవో/i

function buildProfile(answers: Record<string, string>): SchemeProfile {
  return {
    state: (answers.state as SchemeProfile['state']) ?? 'other',
    rationCard: (answers.rationCard as SchemeProfile['rationCard']) ?? 'unsure',
    senior: answers.senior === 'yes',
    adultAge: (answers.adultAge as SchemeProfile['adultAge']) ?? 'other',
    bankAccount: answers.bankAccount === 'yes',
  }
}

export function AssistantPage() {
  return (
    <RoleGuard role="individual">
      <Assistant />
    </RoleGuard>
  )
}

function Assistant() {
  const { locale } = useLanguage()
  const lang: Lang = locale === 'te' ? 'te' : 'en'
  // Screen text in English, Telugu or Hindi; scheme facts and policy data stay English or Telugu.
  const t = tri(locale)
  // Policy names and answers shown on screen follow the app language (including Hindi).
  const ui = asLang3(locale)
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const nextId = useRef(1)
  const mounted = useRef(false)
  const bottom = useRef<HTMLDivElement>(null)
  const [messages, setMessages] = useState<Msg[]>([])
  const [step, setStep] = useState<number | null>(null) // index in QUESTIONS while the scheme flow runs
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [draft, setDraft] = useState('')
  /** Whisper's text waiting to be checked (hold-to-speak). */
  const [heard, setHeard] = useState('')
  const [policyMode, setPolicyMode] = useState(false)
  const [noPolicies, setNoPolicies] = useState(false)
  const [busy, setBusy] = useState(false)
  // Hold to speak: Whisper's text lands in the box for checking; nothing is sent automatically.
  const voice = useHoldToSpeak((text) => {
    setDraft(text)
    setHeard(text)
  }, busy)
  /** Which one policy the questions are about, or null until the family picks. Answers never cover several policies at once. */
  const [focus, setFocus] = useState<string | null>(null)
  /** The policies offered as choices (all of them, or just the ones a question named). */
  const [options, setOptions] = useState<PolicyDocument[] | null>(null)
  const [choosing, setChoosing] = useState(false)
  /** A question that is waiting for the family to say which policy it is about. */
  const [pending, setPending] = useState<string | null>(null)
  const policies = useRef<PolicyDocument[]>([])
  const schemes = useRef(new Map<InsuranceType, Scheme | null>())

  const say = (from: 'bot' | 'user', text: string) => ({ id: nextId.current++, from, text }) as Msg

  function greet() {
    setStep(null)
    setPolicyMode(false)
    setFocus(null)
    setChoosing(false)
    setPending(null)
    setOptions(null)
    setAnswers({})
    setMessages([
      say(
        'bot',
        t(
          'Namaste! I can help with your policies, tell you about government schemes if you have no insurance, or point you to someone who can help. What would you like?',
          'నమస్తే! మీ పాలసీల గురించి, బీమా లేకపోతే ప్రభుత్వ పథకాల గురించి చెప్పగలను, లేదా సహాయం చేయగల వారి వద్దకు పంపగలను. మీకు ఏం కావాలి?', 'नमस्ते! मैं आपकी पॉलिसी में मदद कर सकता हूँ, बीमा न होने पर सरकारी योजनाएँ बता सकता हूँ, या मदद करने वाले किसी व्यक्ति तक पहुँचा सकता हूँ। आप क्या चाहेंगे?',
        ),
      ),
    ])
  }

  function startSchemes() {
    setPolicyMode(false)
    setNoPolicies(false)
    setAnswers({})
    setStep(0)
    setMessages((m) => [
      ...m,
      say(
        'bot',
        t(
          "No problem. Many families are eligible for government health schemes. I will ask a few short questions, then show the schemes that may fit. I only give information. Whether you qualify is decided by the scheme's office.",
          'ఫర్వాలేదు. చాలా కుటుంబాలు ప్రభుత్వ ఆరోగ్య పథకాలకు అర్హులు. కొన్ని చిన్న ప్రశ్నలు అడిగి, సరిపోయే పథకాలు చూపిస్తాను. నేను సమాచారం మాత్రమే ఇస్తాను. అర్హత నిర్ణయం ఆ పథకం కార్యాలయానిదే.', 'कोई बात नहीं। कई परिवार सरकारी स्वास्थ्य योजनाओं के पात्र होते हैं। मैं कुछ छोटे सवाल पूछूँगा, फिर आपके काम की योजनाएँ दिखाऊँगा। मैं केवल जानकारी देता हूँ। आप पात्र हैं या नहीं, यह योजना का कार्यालय तय करता है।',
        ),
      ),
      say('bot', QUESTIONS[0].ask[lang]),
    ])
  }

  function answerQuestion(option: Option) {
    if (step === null) return
    const q = QUESTIONS[step]
    const updated = { ...answers, [q.key]: option.value }
    setAnswers(updated)
    const added: Msg[] = [say('user', option.label[lang])]
    if (step + 1 < QUESTIONS.length) {
      const nextStep = step + 1
      added.push(say('bot', QUESTIONS[nextStep].ask[lang]))
      setStep(nextStep)
    } else {
      const results = matchSchemes(buildProfile(updated))
      added.push(
        say('bot', t('Here is what may fit your family.', 'మీ కుటుంబానికి సరిపోయేవి ఇవి.', 'ये आपके परिवार के काम आ सकती हैं।')),
        { id: nextId.current++, from: 'bot', results },
      )
      setStep(null)
    }
    setMessages((m) => [...m, ...added])
  }

  async function loadConfirmedPolicies() {
    const result = await policyService.list()
    if (!result.ok) return null
    policies.current = result.value.filter((policy) => policy.status === 'CONFIRMED')
    return policies.current
  }

  async function showPolicyHelp(userText?: string) {
    setStep(null)
    setMessages((m) => [...m, say('user', userText ?? t('Questions about my policy', 'నా పాలసీ గురించి ప్రశ్నలు', 'मेरी पॉलिसी के बारे में सवाल'))])
    setBusy(true)
    const list = await loadConfirmedPolicies()
    setBusy(false)
    setNoPolicies(false)
    const added: Msg[] = []
    if (!list) {
      added.push(say('bot', t('I could not load your policies just now. Please try again in a moment.', 'ఇప్పుడు మీ పాలసీలను లోడ్ చేయలేకపోయాను. దయచేసి కొద్దిసేపటి తర్వాత మళ్లీ ప్రయత్నించండి.', 'अभी आपकी पॉलिसी नहीं खुल सकीं। कृपया थोड़ी देर में फिर से कोशिश करें।')))
      setPolicyMode(false)
    } else if (!list.length) {
      added.push(
        say(
          'bot',
          t(
            'You have no saved policies yet. You can add one, or I can show government schemes if you have no insurance.',
            'మీకు ఇంకా సేవ్ చేసిన పాలసీలు లేవు. ఒకటి జోడించవచ్చు, లేదా బీమా లేకపోతే ప్రభుత్వ పథకాలు చూపించగలను.', 'आपकी अभी कोई सेव की गई पॉलिसी नहीं है। आप एक जोड़ सकते हैं, या बीमा न हो तो मैं सरकारी योजनाएँ दिखा सकता हूँ।',
          ),
        ),
      )
      setPolicyMode(false)
      setNoPolicies(true)
    } else {
      added.push(
        say(
          'bot',
          list.length === 1
            ? t('You have 1 policy. Here it is in simple words. Ask me anything about it.', 'మీకు 1 పాలసీ ఉంది. సులభంగా ఇక్కడ ఉంది. దాని గురించి ఏదైనా అడగండి.', 'आपकी 1 पॉलिसी है। यह आसान शब्दों में है। इसके बारे में कुछ भी पूछें।')
            : t(
                `You have ${list.length} policies. Please choose the one policy you want to ask about.`,
                `మీకు ${list.length} పాలసీలు ఉన్నాయి. మీరు అడగాలనుకుంటున్న ఒక్క పాలసీని ఎంచుకోండి.`, `आपकी ${list.length} पॉलिसी हैं। जिस एक पॉलिसी के बारे में पूछना है, उसे चुनें।`,
              ),
        ),
        ...(list.length === 1 ? [{ id: nextId.current++, from: 'bot' as const, policies: list }] : []),
      )
      setPolicyMode(true)
      setPending(null)
      setFocus(list.length === 1 ? list[0].id : null)
      setChoosing(list.length > 1)
    }
    setMessages((m) => [...m, ...added])
  }

  async function schemeFor(type: InsuranceType): Promise<Scheme | null> {
    if (schemes.current.has(type)) return schemes.current.get(type) ?? null
    const result = await schemeService.getByType(type)
    const value = result.ok ? result.value : null
    schemes.current.set(type, value)
    return value
  }

  /** The family picked which policy their questions are about (or 'all'). A waiting question is answered now. */
  function choosePolicy(choice: PolicyDocument) {
    const label = policyLabel(choice, ui)
    setFocus(choice.id)
    setChoosing(false)
    setOptions(null)
    const waiting = pending
    setPending(null)
    setMessages((m) => [
      ...m,
      say('user', label),
      ...(waiting ? [] : [say('bot', t(`Okay. I will answer about: ${label}. What would you like to know?`, `సరే. ఈ పాలసీ గురించి సమాధానం ఇస్తాను: ${label}. మీరు ఏం తెలుసుకోవాలి?`, `ठीक है। मैं इसके बारे में बताऊँगा: ${label}। आप क्या जानना चाहते हैं?`))]),
    ])
    if (waiting) void askPolicies(waiting, { echo: false, only: [choice] })
  }

  async function askPolicies(text: string, options: { echo?: boolean; only?: PolicyDocument[] } = {}) {
    if (options.echo !== false) setMessages((m) => [...m, say('user', text)])
    // "My cow died, what will I get?" is a coverage question; the answer still says only the insurer decides.
    if (DECISION.test(text) && !detectEvent(text)) {
      setMessages((m) => [...m, say('bot', t('Only the insurer can decide a claim. I can help you get your papers ready.', 'క్లెయిమ్‌పై నిర్ణయం బీమా కంపెనీదే. మీ పత్రాలు సిద్ధం చేసుకోవడంలో సహాయం చేయగలను.', 'क्लेम का फ़ैसला केवल बीमा कंपनी कर सकती है। मैं आपके कागज़ तैयार करने में मदद कर सकता हूँ।'))])
      return
    }
    const list = policies.current.length ? policies.current : ((await loadConfirmedPolicies()) ?? [])
    // A plain "show my policies" only lists them. Every real answer is about exactly one policy.
    if (!options.only && SUMMARY.test(text) && !SPECIFIC_TOPIC.test(text)) {
      setMessages((m) => [...m, { id: nextId.current++, from: 'bot', policies: pickPolicies(text, list) }])
      return
    }
    // "my son has dengue", "spectacles", "my cow died": only the kinds of policy that can pay for it.
    const eventTypes = eventPolicyTypes(text)
    const fitting = eventTypes ? list.filter((policy) => eventTypes.includes(policy.insuranceType)) : list
    // Something happening now: a policy that has ended (or not started) cannot pay, so it is never offered.
    const pool = eventTypes ? fitting.filter((policy) => policyPeriod(policy) === 'active') : list
    const ended = eventTypes ? fitting.filter((policy) => policyPeriod(policy) !== 'active') : []
    if (eventTypes && !options.only && !pool.length && ended.length) {
      const lines = ended.map((policy) => `• ${policyLabel(policy, ui)}: ${periodText(policy, policyPeriod(policy), ui)}`).join('\n')
      setMessages((m) => [
        ...m,
        say(
          'bot',
          `${lines}\n${t('To see government schemes that could help, tap "I have no insurance".', 'సహాయం చేసే ప్రభుత్వ పథకాల కోసం "నాకు బీమా లేదు" నొక్కండి.', 'मदद करने वाली सरकारी योजनाएँ देखने के लिए "मेरे पास बीमा नहीं है" दबाएँ।')}`,
        ),
      ])
      return
    }
    if (eventTypes && !options.only && !pool.length && detectEvent(text)?.id === 'death' && !ended.length) {
      setMessages((m) => [
        ...m,
        say(
          'bot',
          `${t(
            'None of your saved policies is life or accident insurance, so they do not pay for this death.',
            'మీ సేవ్ చేసిన పాలసీలలో జీవిత లేదా ప్రమాద బీమా లేదు, కాబట్టి ఈ మరణానికి అవి చెల్లించవు.',
            'आपकी सेव की गई कोई भी पॉलिसी जीवन या दुर्घटना बीमा नहीं है, इसलिए वे इस मृत्यु के लिए पैसे नहीं देतीं।',
          )}\n\n${familyBenefitNote(ui)}`,
        ),
      ])
      return
    }
    if (eventTypes && !options.only && !pool.length) {
      const have = [...new Set(list.map((policy) => policyLabel(policy, ui).split(' · ')[0]))].join(', ') || t('none', 'ఏవీ లేవు', 'कोई नहीं')
      const need = eventTypes.includes('LIVESTOCK')
        ? t('livestock insurance', 'పశు బీమా', 'पशु बीमा')
        : eventTypes.includes('LIFE')
          ? t('life or accident insurance', 'జీవిత లేదా ప్రమాద బీమా', 'जीवन या दुर्घटना बीमा')
          : t('health insurance', 'ఆరోగ్య బీమా', 'स्वास्थ्य बीमा')
      setMessages((m) => [
        ...m,
        say(
          'bot',
          t(
            `None of your saved policies is ${need}, so they don't pay for this. Your policies: ${have}. To see government schemes that could help, tap "I have no insurance".`,
            `మీ సేవ్ చేసిన పాలసీలలో ${need} లేదు, కాబట్టి ఇవి దీనికి చెల్లించవు. మీ పాలసీలు: ${have}. సహాయం చేసే ప్రభుత్వ పథకాల కోసం "నాకు బీమా లేదు" నొక్కండి.`, `आपकी सेव की गई कोई भी पॉलिसी ${need} नहीं है, इसलिए वे इसके लिए पैसे नहीं देतीं। आपकी पॉलिसी: ${have}। मदद करने वाली सरकारी योजनाएँ देखने के लिए "मेरे पास बीमा नहीं है" दबाएँ।`,
          ),
        ),
      ])
      return
    }
    let targets: PolicyDocument[]
    if (options.only) targets = options.only
    else if (pool.length > 1) {
      const named = namedPolicies(text, pool)
      if (named.length === 1) targets = named
      else if (named.length === 0 && focus && pool.some((policy) => policy.id === focus)) targets = pool.filter((policy) => policy.id === focus)
      else {
        // No policy named, or the question fits several: ask which single policy, then answer.
        setPending(text)
        setOptions(named.length > 1 ? named : pool)
        setMessages((m) => [
          ...m,
          say('bot', t('Which one policy is your question about? Please choose below. I answer about one policy at a time.', 'మీ ప్రశ్న ఏ ఒక్క పాలసీ గురించి? దయచేసి కింద ఎంచుకోండి. నేను ఒకసారి ఒక పాలసీ గురించే సమాధానం ఇస్తాను.', 'आपका सवाल किस एक पॉलिसी के बारे में है? कृपया नीचे चुनें। मैं एक बार में एक पॉलिसी के बारे में बताता हूँ।')),
        ])
        return
      }
    } else targets = pool
    setBusy(true)
    try {
      const answers = await Promise.all(
        targets.map(async (policy): Promise<PolicyAnswer> => {
          const scheme = await schemeFor(policy.insuranceType)
          const direct = eventTypes ? null : keywordAnswer(text, policy, scheme, lang)
          let matches: Match[] = []
          let searchFailed = false
          let written: PolicyModelAnswer | null = null
          // Common events ("leg fracture", "fever", "my cow died", "spectacles"): fixed rules read the policy's own
          // covered / waiting / not-covered lines. More reliable than the small model, and works offline.
          // A death, with no document to read: answer from the saved details (whose name, how much, nominee).
          if (detectEvent(text)?.id === 'death' && !policy.hasDocument) {
            const died = deathAnswer(policy, ui)
            if (died) return { id: policy.id, label: policyLabel(policy, ui), direct: null, matches: [], searchFailed: false, written: died, byRules: true, fromDetails: true }
          }
          if (detectEvent(text) && policy.hasDocument) {
            try {
              const ruled = checkCoverage(text, await policyDocumentChunks(policy, scheme), ui)
              if (ruled) return { id: policy.id, label: policyLabel(policy, ui), direct: null, matches: [], searchFailed: false, written: ruled, byRules: true }
            } catch {
              // fall through to the AI answer
            }
          }
          // A saved fact (nominee, dates, amounts) answers the question on its own; extra passages only add noise.
          const factual = direct != null && !direct.includes('•')
          // The model reads English only (Qwen cannot write readable Telugu), so Telugu questions keep the plain answers.
          if (!TELUGU.test(text) && !factual) {
            try {
              // More passages, at most 3 per source, so the policy's own text isn't crowded out by general guidance.
              const found = await searchPolicy(expandForSearch(text), policy, scheme, { k: 8, maxPerSource: 3 })
              written = await askPolicyModel({
                question: text,
                policyLabel: policyLabel(policy, lang),
                details: describePolicy(policy, 'en'),
                passages: found,
              })
              matches = found.slice(0, 2)
            } catch {
              searchFailed = true
            }
          }
          return { id: policy.id, label: policyLabel(policy, ui), direct, matches, searchFailed, written, by: written?.by }
        }),
      )
      // Show only the policies that answered. If none did, say so once instead of once per policy.
      const useful = answers.filter((answer) => !answeredNothing(answer))
      if (useful.length) {
        setMessages((m) => [...m, { id: nextId.current++, from: 'bot', answers: useful }])
      } else {
        const names = targets.map((policy) => policyLabel(policy, ui).split(' · ')[0]).join(', ')
        setMessages((m) => [
          ...m,
          say(
            'bot',
            t(
              `Sorry, I couldn't find this in your saved policies (${names}). Please ask the insurer, the bank or your field worker. If you upload the full policy document, I can read more of it.`,
              `క్షమించండి, మీ సేవ్ చేసిన పాలసీలలో (${names}) ఇది కనిపించలేదు. దయచేసి బీమా కంపెనీ, బ్యాంకు లేదా ఫీల్డ్ వర్కర్‌ను అడగండి. పూర్తి పాలసీ పత్రాన్ని అప్‌లోడ్ చేస్తే మరింత చదవగలను.`, `माफ़ करें, यह आपकी सेव की गई पॉलिसी (${names}) में नहीं मिला। कृपया बीमा कंपनी, बैंक या अपने फील्ड वर्कर से पूछें। पूरा पॉलिसी दस्तावेज़ अपलोड करें तो मैं उसमें और पढ़ सकता हूँ।`,
            ),
          ),
        ])
      }
      // A death: the government's one-time family benefit helps even when no policy pays.
      if (detectEvent(text)?.id === 'death') setMessages((m) => [...m, say('bot', familyBenefitNote(ui))])
    } finally {
      setBusy(false)
    }
  }

  function showHumanHelp() {
    setPolicyMode(false)
    setMessages((m) => [
      ...m,
      say('user', t('Talk to someone', 'ఎవరితోనైనా మాట్లాడాలి', 'किसी से बात करें')),
      say(
        'bot',
        t(
          `A field worker can sit with you and help with your policy or a claim. You can allow one in Help & Support. For Ayushman health schemes you can also call ${HEALTH_HELPLINE} (24x7).`,
          `ఫీల్డ్ వర్కర్ మీతో కూర్చుని పాలసీ లేదా క్లెయిమ్‌లో సహాయం చేయగలరు. సహాయం & మద్దతులో ఒకరికి అనుమతి ఇవ్వవచ్చు. ఆయుష్మాన్ ఆరోగ్య పథకాల కోసం ${HEALTH_HELPLINE} (24x7)కు కూడా కాల్ చేయవచ్చు.`, `फील्ड वर्कर आपके साथ बैठकर पॉलिसी या क्लेम में मदद कर सकते हैं। आप "मदद और सहायता" में अनुमति दे सकते हैं। आयुष्मान स्वास्थ्य योजनाओं के लिए आप ${HEALTH_HELPLINE} (24x7) पर भी कॉल कर सकते हैं।`,
        ),
      ),
    ])
    setStep(null)
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    handleText(draft)
  }

  /** Typed or spoken (after checking) questions go through the same path. */
  function handleText(raw: string) {
    const text = raw.trim()
    if (!text || busy) return
    setDraft('')
    setHeard('')
    if (step !== null) {
      setMessages((m) => [
        ...m,
        say('user', text),
        say('bot', t('Please tap one of the choices below.', 'దయచేసి కింది ఎంపికలలో ఒకదాన్ని నొక్కండి.', 'कृपया नीचे दिए किसी एक विकल्प को दबाएँ।')),
      ])
      return
    }
    if (NO_INSURANCE.test(text)) {
      setMessages((m) => [...m, say('user', text)])
      startSchemes()
    } else if (policyMode) {
      void askPolicies(text)
    } else if (POLICY.test(text)) {
      void showPolicyHelp(text)
    } else if (HUMAN.test(text)) {
      showHumanHelp()
    } else {
      setMessages((m) => [
        ...m,
        say('user', text),
        say(
          'bot',
          t(
            'I can help with three things: your policy, government schemes if you have no insurance, or reaching a person. Please pick one.',
            'నేను మూడు విషయాల్లో సహాయం చేయగలను: మీ పాలసీ, బీమా లేకపోతే ప్రభుత్వ పథకాలు, లేదా ఒక వ్యక్తిని సంప్రదించడం. ఒకటి ఎంచుకోండి.', 'मैं तीन चीज़ों में मदद कर सकता हूँ: आपकी पॉलिसी, बीमा न होने पर सरकारी योजनाएँ, या किसी व्यक्ति से बात। कृपया एक चुनें।',
          ),
        ),
      ])
    }
  }

  // Greet once (StrictMode runs effects twice in development), and start the scheme flow when asked to.
  useEffect(() => {
    if (mounted.current) return
    mounted.current = true
    greet()
    const start = params.get('start')
    if (start === 'schemes') startSchemes()
    else if (start === 'policy') void showPolicyHelp()
    else if (start === 'help') showHumanHelp()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only
  }, [])

  useEffect(() => {
    bottom.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' })
  }, [messages])

  const currentQuestion = step !== null ? QUESTIONS[step] : null
  const idle = step === null
  const finished = messages.some((m) => 'results' in m)

  return (
    <section className="pb-10 pt-6 sm:pb-14">
      <PageContainer width="reading">
        <Link to="/individual/dashboard" className="inline-flex min-h-10 items-center gap-1.5 text-base font-bold text-forest">
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {t('Back to dashboard', 'డాష్‌బోర్డ్‌కు తిరిగి', 'डैशबोर्ड पर वापस जाएँ')}
        </Link>
        <div className="mt-3 flex items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-2xl font-bold text-ink sm:text-3xl">
            <BotMessageSquare className="h-7 w-7 text-forest" aria-hidden />
            {t('Ask Saathi', 'Ask Saathi', 'Ask Saathi')}
          </h1>
          <button
            type="button"
            onClick={greet}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-control border border-line bg-ivory px-3 text-sm font-bold text-forest"
          >
            <RotateCcw className="h-4 w-4" aria-hidden />
            {t('Start over', 'మళ్లీ మొదలు', 'फिर से शुरू करें')}
          </button>
        </div>

        <div
          className="mt-4 grid gap-3 rounded-[1.25rem] border border-line bg-white p-4 sm:p-5"
          role="log"
          aria-live="polite"
          aria-label={t('Conversation', 'సంభాషణ', 'बातचीत')}
        >
          {messages.map((m) =>
            'results' in m ? (
              <Results key={m.id} results={m.results} lang={lang} />
            ) : 'policies' in m ? (
              <PolicySummary key={m.id} policies={m.policies} />
            ) : 'answers' in m ? (
              <PolicyAnswers key={m.id} answers={m.answers} lang={lang} />
            ) : (
              <p
                key={m.id}
                className={
                  m.from === 'bot'
                    ? 'max-w-[92%] justify-self-start rounded-2xl rounded-bl-sm bg-forest/10 px-4 py-3 text-base leading-relaxed text-ink'
                    : 'max-w-[92%] justify-self-end rounded-2xl rounded-br-sm bg-forest px-4 py-3 text-base font-semibold text-white'
                }
              >
                {m.text}
              </p>
            ),
          )}

          {busy ? (
            <p className="justify-self-start text-base font-semibold text-muted" role="status">
              {t('Looking through your policies…', 'మీ పాలసీలలో వెతుకుతున్నాను…', 'आपकी पॉलिसी देख रहे हैं…')}
            </p>
          ) : null}

          {currentQuestion ? (
            <div className="flex flex-wrap gap-2" role="group" aria-label={currentQuestion.ask[lang]}>
              {currentQuestion.options.map((o) => (
                <Choice key={o.value} onClick={() => answerQuestion(o)}>
                  {o.label[lang]}
                </Choice>
              ))}
            </div>
          ) : null}

          {idle ? (
            <div className="flex flex-wrap gap-2">
              {!finished ? (
                <Choice
                  onClick={() => {
                    setMessages((m) => [...m, say('user', t('I have no insurance', 'నాకు బీమా లేదు', 'मेरे पास बीमा नहीं है'))])
                    startSchemes()
                  }}
                >
                  {t('I have no insurance', 'నాకు బీమా లేదు', 'मेरे पास बीमा नहीं है')}
                </Choice>
              ) : (
                <Choice
                  onClick={() => {
                    setMessages((m) => [...m, say('user', t('Check again', 'మళ్లీ తనిఖీ', 'फिर से जाँचें'))])
                    startSchemes()
                  }}
                >
                  {t('Check again with other answers', 'ఇతర సమాధానాలతో మళ్లీ తనిఖీ', 'दूसरे जवाबों से फिर से जाँचें')}
                </Choice>
              )}
              <Choice onClick={() => void showPolicyHelp()}>{t('Questions about my policy', 'నా పాలసీ గురించి ప్రశ్నలు', 'मेरी पॉलिसी के बारे में सवाल')}</Choice>
              <Choice onClick={showHumanHelp}>{t('Talk to someone', 'ఎవరితోనైనా మాట్లాడాలి', 'किसी से बात करें')}</Choice>
            </div>
          ) : null}

          {idle && policyMode && !busy && (choosing || pending) && policies.current.length > 1 ? (
            <div className="flex flex-wrap gap-2" role="group" aria-label={t('Which policy?', 'ఏ పాలసీ?', 'कौन सी पॉलिसी?')}>
              {(options ?? policies.current).map((policy) => (
                <Choice key={policy.id} onClick={() => choosePolicy(policy)}>
                  {policyLabel(policy, ui)}
                </Choice>
              ))}
            </div>
          ) : null}

          {idle && policyMode && !busy && !pending && !choosing ? (
            <div className="flex flex-wrap gap-2" role="group" aria-label={t('Ask about your policies', 'మీ పాలసీల గురించి అడగండి', 'अपनी पॉलिसी के बारे में पूछें')}>
              {FAQ_SUGGESTIONS[lang].map((item, i) => (
                <Choice
                  key={item}
                  onClick={() => {
                    // Hindi: show the Hindi question in the chat, ask the English one (the rules read English and Telugu).
                    if (ui !== 'hi') return void askPolicies(item)
                    setMessages((m) => [...m, say('user', FAQ_SUGGESTIONS_HI[i])])
                    void askPolicies(item, { echo: false })
                  }}
                >
                  {ui === 'hi' ? FAQ_SUGGESTIONS_HI[i] : item}
                </Choice>
              ))}
              <Choice onClick={() => navigate('/individual/dashboard?section=policies')}>{t('Go to my policies', 'నా పాలసీలకు వెళ్లు', 'मेरी पॉलिसी पर जाएँ')}</Choice>
            </div>
          ) : null}
          {idle && noPolicies && !busy ? (
            <div>
              <Choice onClick={() => navigate('/individual/policies/new')}>{t('Add a policy', 'పాలసీ జోడించండి', 'पॉलिसी जोड़ें')}</Choice>
            </div>
          ) : null}
          {idle && messages.some((m) => 'text' in m && m.from === 'bot' && /Help & Support|సహాయం & మద్దతు/.test(m.text)) ? (
            <div>
              <Choice onClick={() => navigate('/individual/dashboard?section=help')}>{t('Open Help & Support', 'సహాయం & మద్దతు తెరువు', 'मदद और सहायता खोलें')}</Choice>
            </div>
          ) : null}
          <div ref={bottom} />
        </div>

        {heard ? (
          <div className="mt-3">
            <HeardBar
              lang={ui}
              onSend={() => handleText(draft)}
              onRetry={() => {
                setDraft('')
                setHeard('')
              }}
            />
          </div>
        ) : null}
        {policyMode && policies.current.length > 1 && !pending ? (
          <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-semibold text-muted">
            <span>
              {t('Asking about', 'అడుగుతున్నది', 'किसके बारे में पूछ रहे हैं')}:{' '}
              <span className="text-forest">
                {focus
                  ? policyLabel(policies.current.find((policy) => policy.id === focus) ?? policies.current[0], ui)
                  : t('Not chosen yet', 'ఇంకా ఎంచుకోలేదు', 'अभी चुनी नहीं')}
              </span>
            </span>
            <button
              type="button"
              onClick={() => {
                setOptions(null)
                setChoosing(true)
              }}
              className="cursor-pointer rounded-control border border-line bg-ivory px-2 py-1 text-sm font-bold text-forest"
            >
              {t('Change', 'మార్చు', 'बदलें')}
            </button>
          </p>
        ) : null}

        <form onSubmit={onSubmit} className="mt-3 flex gap-2">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t('Type your question', 'మీ ప్రశ్న టైప్ చేయండి', 'अपना सवाल लिखें')}
            aria-label={t('Type your question', 'మీ ప్రశ్న టైప్ చేయండి', 'अपना सवाल लिखें')}
            className="min-h-12 min-w-0 flex-1 rounded-control border border-line bg-white px-4 text-base text-ink"
          />
          <HoldToSpeakButton voice={voice} lang={ui} disabled={busy} />
          <button
            type="submit"
            aria-label={t('Send', 'పంపు', 'भेजें')}
            className="grid min-h-12 min-w-12 cursor-pointer place-items-center rounded-control bg-forest text-white"
          >
            <Send className="h-5 w-5" aria-hidden />
          </button>
        </form>
        <SpeechLanguageSelect voice={voice} lang={ui} />
        <VoiceStatus voice={voice} lang={ui} />
      </PageContainer>
    </section>
  )
}

function Choice({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-11 cursor-pointer rounded-full border border-forest/40 bg-white px-4 text-base font-bold text-forest transition hover:bg-forest/10"
    >
      {children}
    </button>
  )
}

function Results({ results, lang }: { results: SchemeMatch[]; lang: Lang }) {
  const t = tri(useLanguage().locale)
  const checked = new Date(LAST_CHECKED).toLocaleDateString(lang === 'te' ? 'te-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  const health = results.filter((r) => r.scheme.group === 'health')
  const protection = results.filter((r) => r.scheme.group === 'protection')

  return (
    <div className="grid gap-3">
      {health.length ? <Group title={t('Health schemes', 'ఆరోగ్య పథకాలు', 'स्वास्थ्य योजनाएँ')} items={health} lang={lang} /> : null}
      {protection.length ? (
        <Group
          title={t('Life and accident cover from the government', 'ప్రభుత్వ జీవిత, ప్రమాద బీమా', 'सरकार से जीवन और दुर्घटना कवर')}
          items={protection}
          lang={lang}
        />
      ) : null}
      <p className="text-sm leading-relaxed text-muted">
        {t(
          `Information only, last checked ${checked}. Amounts and rules can change, and the scheme's office decides who qualifies. Please confirm before you travel or pay anything. Bima Mitra does not sell or recommend insurance.`,
          `సమాచారం కోసం మాత్రమే, చివరిగా ${checked}న తనిఖీ చేశాం. మొత్తాలు, నియమాలు మారవచ్చు, అర్హత నిర్ణయం పథకం కార్యాలయానిదే. ప్రయాణం చేసే ముందు లేదా ఏదైనా చెల్లించే ముందు నిర్ధారించుకోండి. బీమా మిత్ర బీమాను అమ్మదు, సిఫార్సు చేయదు.`, `केवल जानकारी, आख़िरी जाँच ${checked}। राशि और नियम बदल सकते हैं, और पात्रता योजना का कार्यालय तय करता है। कहीं जाने या पैसे देने से पहले पुष्टि कर लें। Suraksha Saathi बीमा नहीं बेचता, न सुझाता है।`,
        )}
      </p>
    </div>
  )
}

function Group({ title, items, lang }: { title: string; items: SchemeMatch[]; lang: Lang }) {
  return (
    <div className="grid gap-3">
      <h2 className="text-lg font-bold text-ink">{title}</h2>
      {items.map((m) => (
        <SchemeCard key={m.scheme.id} match={m} lang={lang} />
      ))}
    </div>
  )
}

function SchemeCard({ match, lang }: { match: SchemeMatch; lang: Lang }) {
  const t = tri(useLanguage().locale)
  const { scheme, fit, reason } = match
  return (
    <article className="rounded-control border border-line bg-ivory p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-base font-bold text-ink sm:text-lg">{scheme.name[lang]}</h3>
        <span
          className={
            fit === 'likely'
              ? 'rounded-full bg-forest px-3 py-1 text-sm font-bold text-white'
              : 'rounded-full border border-saffron px-3 py-1 text-sm font-bold text-saffron'
          }
        >
          {fit === 'likely' ? t('May fit you', 'మీకు సరిపోవచ్చు', 'आपके काम की हो सकती है') : t('Worth checking', 'తనిఖీ చేయదగినది', 'जाँचने लायक')}
        </span>
      </div>
      <p className="mt-2 text-base leading-relaxed text-ink">{scheme.benefit[lang]}</p>
      <p className="mt-2 text-base leading-relaxed text-muted">
        <strong className="text-ink">{t('Why: ', 'ఎందుకు: ', 'क्यों: ')}</strong>
        {reason[lang]}
      </p>
      <p className="mt-2 text-base leading-relaxed text-muted">
        <strong className="text-ink">{t('Who can join: ', 'ఎవరు చేరవచ్చు: ', 'कौन जुड़ सकता है: ')}</strong>
        {scheme.who[lang]}
      </p>
      <details className="mt-3">
        <summary className="min-h-10 cursor-pointer text-base font-bold text-forest">
          {t('How to apply and what to carry', 'ఎలా దరఖాస్తు చేయాలి, ఏం తీసుకెళ్లాలి', 'आवेदन कैसे करें और क्या साथ ले जाएँ')}
        </summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-base leading-relaxed text-ink">
          {scheme.howToApply.map((s) => (
            <li key={s.en}>{s[lang]}</li>
          ))}
        </ol>
        <p className="mt-3 text-base font-bold text-ink">{t('Documents', 'పత్రాలు', 'दस्तावेज़')}</p>
        <ul className="list-disc space-y-1 pl-5 text-base text-ink">
          {scheme.documents.map((d) => (
            <li key={d.en}>{d[lang]}</li>
          ))}
        </ul>
      </details>
      <div className="mt-3 flex flex-wrap gap-3">
        <a
          href={scheme.link}
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex min-h-10 items-center gap-1.5 text-base font-bold text-forest underline"
        >
          <ExternalLink className="h-4 w-4" aria-hidden />
          {scheme.linkLabel[lang]}
        </a>
        {scheme.helpline ? (
          <a href={`tel:${scheme.helpline}`} className="inline-flex min-h-10 items-center gap-1.5 text-base font-bold text-forest underline">
            <Phone className="h-4 w-4" aria-hidden />
            {t('Helpline', 'హెల్ప్‌లైన్', 'हेल्पलाइन')} {scheme.helpline}
          </a>
        ) : null}
      </div>
    </article>
  )
}

function PolicySummary({ policies }: { policies: PolicyDocument[] }) {
  return (
    <div className="grid gap-3">
      {policies.map((policy) => (
        <article key={policy.id} className="rounded-control border border-line bg-ivory p-4">
          <h3 className="text-base font-bold text-ink sm:text-lg">{policyLabel(policy, asLang3(useLanguage().locale))}</h3>
          <ul className="mt-2 space-y-1 text-base leading-relaxed text-ink">
            {describePolicy(policy, asLang3(useLanguage().locale)).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  )
}

function PolicyAnswers({ answers, lang }: { answers: PolicyAnswer[]; lang: Lang }) {
  const t = tri(useLanguage().locale)
  const showLabels = answers.length > 1
  return (
    <div className="grid gap-3">
      {answers.map((answer) => {
        const nothing = !answer.direct && !answer.written && !answer.matches.length
        return (
          <article key={answer.id} className="rounded-2xl rounded-bl-sm bg-forest/10 p-4">
            {showLabels ? <h3 className="text-base font-bold text-forest">{answer.label}</h3> : null}
            {answer.written ? (
              <div className="mt-1">
                <p className="whitespace-pre-line text-base leading-relaxed text-ink">{answer.written.text}</p>
                {answer.written.sources.length ? (
                  <details className="mt-2">
                    <summary className="min-h-10 cursor-pointer text-sm font-bold text-forest">
                      {t('Where this came from', 'ఇది ఎక్కడి నుంచి వచ్చింది', 'यह कहाँ से आया')}
                    </summary>
                    <ul className="mt-1 space-y-2">
                      {answer.written.sources.map((source) => (
                        <li key={source.n} className="rounded-control bg-white p-3">
                          <p className="text-base text-ink">{source.text}</p>
                          <p className="mt-1 text-xs font-semibold text-muted">
                            [{source.n}] {t('Source', 'మూలం', 'स्रोत')}: {source.source}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
                <p className="mt-2 text-xs text-muted">
                  {answer.fromDetails
                    ? t(
                        'From your saved policy details. Only the insurer decides a claim.',
                        'మీ సేవ్ చేసిన పాలసీ వివరాల నుండి. క్లెయిమ్‌పై నిర్ణయం బీమా కంపెనీదే.', 'आपकी सेव की गई पॉलिसी के विवरण से। क्लेम का फ़ैसला केवल बीमा कंपनी करती है।',
                      )
                    : answer.byRules
                    ? t(
                        'Checked against your policy document (quoted above). Only the insurer decides a claim.',
                        'మీ పాలసీ పత్రంతో సరిచూశాం (పైన ఉల్లేఖించాం). క్లెయిమ్‌పై నిర్ణయం బీమా కంపెనీదే.', 'आपके पॉलिसी दस्तावेज़ से जाँचा गया (ऊपर लिखा है)। क्लेम का फ़ैसला केवल बीमा कंपनी करती है।',
                      )
                    : t(
                        'Written by an AI from your policy text. Please check the source, and ask the insurer if unsure.',
                        'మీ పాలసీ పాఠం నుండి AI రాసింది. మూలాన్ని చూడండి, సందేహం ఉంటే బీమా కంపెనీని అడగండి.', 'आपकी पॉलिसी के पाठ से AI ने लिखा। कृपया स्रोत देखें, और शक हो तो बीमा कंपनी से पूछें।',
                      )}
                  {!answer.byRules ? writtenBy(answer.by, lang) : ''}
                </p>
              </div>
            ) : null}
            {!answer.written && answer.direct ? <p className="mt-1 whitespace-pre-line text-base leading-relaxed text-ink">{answer.direct}</p> : null}
            {!answer.written && answer.matches.length ? (
              <div className="mt-2">
                <p className="text-sm font-bold text-ink">{t('Found in your policy', 'మీ పాలసీలో దొరికింది', 'आपकी पॉलिसी में मिला')}</p>
                <ul className="mt-1 space-y-2">
                  {answer.matches.map((match) => (
                    <li key={`${match.source}:${match.text}`} className="rounded-control bg-white p-3">
                      <p className="text-base text-ink">{match.text}</p>
                      <p className="mt-1 text-xs font-semibold text-muted">
                        {t('Source', 'మూలం', 'स्रोत')}: {match.source}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {nothing ? <p className="mt-1 text-base leading-relaxed text-ink">{unknownAnswer(lang)}</p> : null}
            {answer.searchFailed && !answer.direct ? (
              <p className="mt-1 text-sm text-muted">
                {t('Smart search is unavailable right now, so only basic answers are shown.', 'స్మార్ట్ సెర్చ్ ఇప్పుడు అందుబాటులో లేదు.', 'स्मार्ट खोज अभी उपलब्ध नहीं है, इसलिए केवल सामान्य जवाब दिखाए गए हैं।')}
              </p>
            ) : null}
          </article>
        )
      })}
    </div>
  )
}
