/**
 * Claim Health Check: a rule-based readiness check run BEFORE a claim is filed.
 *
 * It only looks at facts the individual has already entered (policy details, incident date,
 * documents). It never decides whether the insurer will pay, and it never recommends
 * or sells any insurance. Every rule returns plain, localized text.
 */

export type Level = 'RED' | 'AMBER' | 'GREEN'
export type Text = { en: string; te: string }

export type HealthCheckInput = {
  /** Today as YYYY-MM-DD (injected so rules are testable). */
  today: string
  incidentType:
    | 'ILLNESS_HOSPITALISATION'
    | 'ACCIDENT'
    | 'CROP_LOSS'
    | 'LIVESTOCK_LOSS'
    | 'DEATH_OF_EARNING_MEMBER'
  incidentDate: string | null
  claimantName: string
  policy: null | {
    insuranceType: 'HEALTH' | 'LIFE' | 'MOTOR' | 'CROP' | 'LIVESTOCK' | 'OTHER'
    status: 'DRAFT' | 'CONFIRMED'
    lifecycleStatus: 'ACTIVE' | 'CANCELLED' | 'SUSPENDED' | 'INACTIVE'
    policyholderName: string | null
    nomineeName: string | null
    startDate: string | null
    expiryDate: string | null
  }
  checklist: Array<{ documentType: string; status: string; hasUpload: boolean }>
}

export type HealthCheck = {
  id: string
  level: Level
  title: Text
  detail: Text
  action: Text | null
}

export type HealthReport = {
  overall: Level
  headline: Text
  checks: HealthCheck[]
  deadline: { text: Text; basis: 'OFFICIAL' | 'TYPICAL' } | null
  disclaimer: Text
}

const DISCLAIMER: Text = {
  en: 'This is a readiness check on the details you entered. Only the insurer or scheme authority can decide a claim.',
  te: 'ఇది మీరు నమోదు చేసిన వివరాలపై సిద్ధత తనిఖీ మాత్రమే. క్లెయిమ్‌పై నిర్ణయం బీమా కంపెనీ లేదా పథకం అధికారులే తీసుకుంటారు.',
}

const DAY = 86_400_000
const dayNumber = (iso: string) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / DAY)

// ---------- names ----------

const TITLES = new Set(['mr', 'mrs', 'ms', 'smt', 'shri', 'sri', 'dr', 'late', 'sh', 'kumari', 'km'])

function nameTokens(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-zఀ-౿\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t && !TITLES.has(t))
}

/** same = identical tokens in any order; close = initials, one-letter typos or missing parts; different otherwise. */
export function compareNames(a: string, b: string): 'same' | 'close' | 'different' {
  const x = nameTokens(a)
  const y = nameTokens(b)
  if (!x.length || !y.length) return 'different'
  if ([...x].sort().join(' ') === [...y].sort().join(' ')) return 'same'
  const tokenClose = (p: string, q: string) =>
    p === q ||
    (p.length === 1 && q.startsWith(p)) ||
    (q.length === 1 && p.startsWith(q)) ||
    (Math.min(p.length, q.length) >= 4 && editDistance(p, q) <= 1)
  const [short, long] = x.length <= y.length ? [x, y] : [y, x]
  const matched = short.filter((t) => long.some((u) => tokenClose(t, u))).length
  return matched === short.length ? 'close' : 'different'
}

function editDistance(a: string, b: string) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) dp[0][j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return dp[a.length][b.length]
}

// ---------- scheme deadlines ----------

type Deadline = {
  days: number
  /** OFFICIAL = published scheme rule. TYPICAL = common insurer practice, confirm in the policy. */
  basis: 'OFFICIAL' | 'TYPICAL'
  what: Text
}

const DEADLINES: Record<string, Deadline> = {
  CROP: {
    days: 3,
    basis: 'OFFICIAL',
    what: {
      en: 'Crop loss from local calamities should be reported within 72 hours (PMFBY rule).',
      te: 'స్థానిక విపత్తుల వల్ల పంట నష్టాన్ని 72 గంటల్లో తెలియజేయాలి (PMFBY నియమం).',
    },
  },
  LIFE: {
    days: 30,
    basis: 'OFFICIAL',
    what: {
      en: 'For PMJJBY and PMSBY, claims should preferably be made within 30 days. Other life policies may allow longer.',
      te: 'PMJJBY, PMSBY లలో 30 రోజుల్లోపు క్లెయిమ్ చేయడం మంచిది. ఇతర జీవిత బీమాలలో ఎక్కువ సమయం ఉండవచ్చు.',
    },
  },
  HEALTH: {
    days: 2,
    basis: 'TYPICAL',
    what: {
      en: 'Most health policies ask you to inform the insurer within 24 to 48 hours of an emergency admission. Check your policy.',
      te: 'చాలా ఆరోగ్య పాలసీలలో అత్యవసర చేరిక తర్వాత 24–48 గంటల్లో బీమా కంపెనీకి తెలియజేయాలి. మీ పాలసీ చూడండి.',
    },
  },
  MOTOR: {
    days: 2,
    basis: 'TYPICAL',
    what: {
      en: 'Most motor policies ask you to inform the insurer straight away, usually within 24 to 48 hours. Check your policy.',
      te: 'చాలా వాహన పాలసీలలో వెంటనే, సాధారణంగా 24–48 గంటల్లో తెలియజేయాలి. మీ పాలసీ చూడండి.',
    },
  },
  LIVESTOCK: {
    days: 1,
    basis: 'TYPICAL',
    what: {
      en: 'Livestock policies usually need the insurer told within 24 hours of the loss, before burial or disposal. Check your policy.',
      te: 'పశువుల బీమాలో సాధారణంగా నష్టం జరిగిన 24 గంటల్లో, ఖననం చేయక ముందే తెలియజేయాలి. మీ పాలసీ చూడండి.',
    },
  },
}

// ---------- evaluation ----------

const RANK: Record<Level, number> = { GREEN: 0, AMBER: 1, RED: 2 }

const COVERS: Record<HealthCheckInput['incidentType'], string[]> = {
  ILLNESS_HOSPITALISATION: ['HEALTH'],
  ACCIDENT: ['MOTOR', 'HEALTH'],
  CROP_LOSS: ['CROP'],
  LIVESTOCK_LOSS: ['LIVESTOCK'],
  DEATH_OF_EARNING_MEMBER: ['LIFE'],
}

export function evaluateClaimHealth(input: HealthCheckInput): HealthReport {
  const checks: HealthCheck[] = []
  const add = (c: HealthCheck) => checks.push(c)
  const { policy, incidentDate, today } = input

  // 1. Policy linked and confirmed
  if (!policy) {
    add({
      id: 'policy-linked',
      level: 'AMBER',
      title: { en: 'No policy chosen', te: 'పాలసీ ఎంచుకోలేదు' },
      detail: {
        en: 'This claim is not linked to any policy, so dates, names and cover cannot be checked.',
        te: 'ఈ క్లెయిమ్‌కు ఏ పాలసీ జతచేయలేదు, కాబట్టి తేదీలు, పేర్లు, కవరేజీ తనిఖీ చేయలేం.',
      },
      action: {
        en: 'Add the policy first, then link it to this claim.',
        te: 'ముందు పాలసీని జోడించి, ఆపై ఈ క్లెయిమ్‌కు జతచేయండి.',
      },
    })
  } else if (policy.status === 'DRAFT') {
    add({
      id: 'policy-confirmed',
      level: 'AMBER',
      title: { en: 'Policy details not confirmed yet', te: 'పాలసీ వివరాలు ఇంకా నిర్ధారించలేదు' },
      detail: {
        en: 'the individual has not confirmed the policy details, so they may contain mistakes.',
        te: 'కుటుంబం పాలసీ వివరాలను నిర్ధారించలేదు, కాబట్టి తప్పులు ఉండవచ్చు.',
      },
      action: { en: 'Ask the individual to check and confirm the policy.', te: 'పాలసీని చూసి నిర్ధారించమని కుటుంబాన్ని అడగండి.' },
    })
  }

  // 2. Policy type matches the loss
  if (policy && !COVERS[input.incidentType].includes(policy.insuranceType)) {
    add({
      id: 'cover-type',
      level: 'RED',
      title: { en: 'This policy type does not match the loss', te: 'ఈ పాలసీ రకం నష్టానికి సరిపోదు' },
      detail: {
        en: 'The chosen policy is a different kind of insurance from the loss you described.',
        te: 'ఎంచుకున్న పాలసీ మీరు చెప్పిన నష్టానికి వేరే రకం బీమా.',
      },
      action: { en: 'Pick the policy that is meant for this kind of loss.', te: 'ఈ రకమైన నష్టానికి ఉద్దేశించిన పాలసీని ఎంచుకోండి.' },
    })
  }

  // 3. Incident date
  if (!incidentDate) {
    add({
      id: 'incident-date',
      level: 'AMBER',
      title: { en: 'Incident date is missing', te: 'సంఘటన తేదీ లేదు' },
      detail: {
        en: 'Without the date we cannot check the policy period, waiting period or deadline.',
        te: 'తేదీ లేకుండా పాలసీ కాలం, వెయిటింగ్ పీరియడ్, గడువు తనిఖీ చేయలేం.',
      },
      action: { en: 'Go back and add the date of the incident.', te: 'వెనక్కి వెళ్లి సంఘటన తేదీని జోడించండి.' },
    })
  } else if (dayNumber(incidentDate) > dayNumber(today)) {
    add({
      id: 'incident-date',
      level: 'RED',
      title: { en: 'Incident date is in the future', te: 'సంఘటన తేదీ భవిష్యత్తులో ఉంది' },
      detail: { en: 'The date entered has not happened yet.', te: 'నమోదు చేసిన తేదీ ఇంకా రాలేదు.' },
      action: { en: 'Correct the incident date.', te: 'సంఘటన తేదీని సరిచేయండి.' },
    })
  }

  const dateOk = incidentDate !== null && dayNumber(incidentDate) <= dayNumber(today)

  // 4. Policy active on the incident date
  if (policy) {
    const { startDate, expiryDate, lifecycleStatus } = policy
    if (lifecycleStatus !== 'ACTIVE') {
      add({
        id: 'policy-active',
        level: 'RED',
        title: { en: 'Policy is not active', te: 'పాలసీ యాక్టివ్‌గా లేదు' },
        detail: {
          en: `This policy is marked ${lifecycleStatus.toLowerCase()}.`,
          te: 'ఈ పాలసీ యాక్టివ్‌గా లేదని నమోదు అయింది.',
        },
        action: {
          en: 'Ask the insurer whether the policy was in force on the incident date.',
          te: 'సంఘటన తేదీన పాలసీ అమలులో ఉందా అని బీమా కంపెనీని అడగండి.',
        },
      })
    } else if (dateOk && startDate && dayNumber(incidentDate!) < dayNumber(startDate)) {
      add({
        id: 'policy-active',
        level: 'RED',
        title: { en: 'Incident was before the policy started', te: 'పాలసీ మొదలయ్యే ముందే సంఘటన జరిగింది' },
        detail: { en: `The policy started on ${startDate}.`, te: `పాలసీ ${startDate} న మొదలైంది.` },
        action: { en: 'Check the dates. A claim is normally not payable for a loss before the start date.', te: 'తేదీలను చూడండి. ప్రారంభ తేదీకి ముందు నష్టానికి సాధారణంగా క్లెయిమ్ రాదు.' },
      })
    } else if (dateOk && expiryDate && dayNumber(incidentDate!) > dayNumber(expiryDate)) {
      add({
        id: 'policy-active',
        level: 'RED',
        title: { en: 'Policy had expired on the incident date', te: 'సంఘటన తేదీకి పాలసీ గడువు ముగిసింది' },
        detail: { en: `The policy ended on ${expiryDate}.`, te: `పాలసీ ${expiryDate} న ముగిసింది.` },
        action: {
          en: 'Ask the insurer if a grace period or renewal applies.',
          te: 'గ్రేస్ పీరియడ్ లేదా రెన్యువల్ వర్తిస్తుందా అని బీమా కంపెనీని అడగండి.',
        },
      })
    } else if (!startDate || !expiryDate) {
      add({
        id: 'policy-active',
        level: 'AMBER',
        title: { en: 'Policy dates are incomplete', te: 'పాలసీ తేదీలు పూర్తిగా లేవు' },
        detail: {
          en: 'The start or end date is missing, so the policy period cannot be checked.',
          te: 'ప్రారంభ లేదా ముగింపు తేదీ లేదు, కాబట్టి పాలసీ కాలం తనిఖీ చేయలేం.',
        },
        action: { en: 'Open the policy and fill in both dates.', te: 'పాలసీ తెరిచి రెండు తేదీలను నింపండి.' },
      })
    } else if (dateOk) {
      add({
        id: 'policy-active',
        level: 'GREEN',
        title: { en: 'Policy was active on the incident date', te: 'సంఘటన తేదీన పాలసీ యాక్టివ్‌గా ఉంది' },
        detail: { en: `The incident falls between ${startDate} and ${expiryDate}.`, te: `సంఘటన ${startDate} నుండి ${expiryDate} మధ్యలో ఉంది.` },
        action: null,
      })
    }
  }

  // 5. Waiting period (typical rules, always shown as "check your policy")
  if (policy && dateOk && policy.startDate && dayNumber(incidentDate!) >= dayNumber(policy.startDate)) {
    const sinceStart = dayNumber(incidentDate!) - dayNumber(policy.startDate)
    if (policy.insuranceType === 'HEALTH' && input.incidentType === 'ILLNESS_HOSPITALISATION') {
      if (sinceStart < 30) {
        add({
          id: 'waiting-period',
          level: 'RED',
          title: { en: 'Inside the first 30 days of the policy', te: 'పాలసీ మొదటి 30 రోజుల్లోనే' },
          detail: {
            en: `Most health policies do not pay for illness in the first 30 days (this was day ${sinceStart + 1}). Accidents are usually exempt.`,
            te: `చాలా ఆరోగ్య పాలసీలు మొదటి 30 రోజుల్లో అనారోగ్యానికి చెల్లించవు (ఇది ${sinceStart + 1}వ రోజు). ప్రమాదాలకు సాధారణంగా మినహాయింపు ఉంటుంది.`,
          },
          action: { en: 'Check the waiting period clause in your policy before filing.', te: 'ఫైల్ చేసే ముందు మీ పాలసీలోని వెయిటింగ్ పీరియడ్ నిబంధన చూడండి.' },
        })
      } else if (sinceStart < 730) {
        add({
          id: 'waiting-period',
          level: 'AMBER',
          title: { en: 'Policy is under 2 years old', te: 'పాలసీ 2 సంవత్సరాల కంటే తక్కువ పాతది' },
          detail: {
            en: 'Many policies have a 2 to 4 year waiting period for pre-existing conditions and some listed illnesses.',
            te: 'చాలా పాలసీలలో ముందే ఉన్న వ్యాధులకు, కొన్ని నిర్దిష్ట వ్యాధులకు 2–4 సంవత్సరాల వెయిటింగ్ పీరియడ్ ఉంటుంది.',
          },
          action: { en: 'Check the exclusions and waiting periods in your policy.', te: 'మీ పాలసీలోని మినహాయింపులు, వెయిటింగ్ పీరియడ్‌లు చూడండి.' },
        })
      } else {
        add({
          id: 'waiting-period',
          level: 'GREEN',
          title: { en: 'Initial waiting periods have passed', te: 'ప్రారంభ వెయిటింగ్ పీరియడ్‌లు ముగిశాయి' },
          detail: { en: 'The policy is more than 2 years old.', te: 'పాలసీ 2 సంవత్సరాల కంటే పాతది.' },
          action: null,
        })
      }
    } else if (policy.insuranceType === 'LIFE' && input.incidentType === 'DEATH_OF_EARNING_MEMBER' && sinceStart < 365) {
      add({
        id: 'waiting-period',
        level: 'AMBER',
        title: { en: 'Death within the first year of the policy', te: 'పాలసీ మొదటి సంవత్సరంలోనే మరణం' },
        detail: {
          en: 'Insurers often look more closely at early claims. Keep medical and other records ready.',
          te: 'ప్రారంభ క్లెయిమ్‌లను బీమా కంపెనీలు ఎక్కువగా పరిశీలిస్తాయి. వైద్య మరియు ఇతర రికార్డులు సిద్ధంగా ఉంచండి.',
        },
        action: { en: 'Keep medical records and the death certificate ready.', te: 'వైద్య రికార్డులు, మరణ ధృవపత్రం సిద్ధంగా ఉంచండి.' },
      })
    }
  }

  // 6. Names
  if (policy) {
    const holder = policy.policyholderName
    if (!holder) {
      add({
        id: 'name-match',
        level: 'AMBER',
        title: { en: 'Policyholder name is missing', te: 'పాలసీదారు పేరు లేదు' },
        detail: { en: 'The name on the policy was not filled in, so it cannot be matched with the ID.', te: 'పాలసీలోని పేరు నింపలేదు, కాబట్టి గుర్తింపు పత్రంతో సరిపోల్చలేం.' },
        action: { en: 'Fill in the name exactly as printed on the policy.', te: 'పాలసీలో ఉన్నట్లే పేరు నింపండి.' },
      })
    } else if (input.incidentType === 'DEATH_OF_EARNING_MEMBER') {
      // For a death claim the claimant is the nominee, not the policyholder.
      if (!policy.nomineeName) {
        add({
          id: 'name-match',
          level: 'AMBER',
          title: { en: 'Nominee name is missing', te: 'నామినీ పేరు లేదు' },
          detail: { en: 'Life insurance is paid to the nominee, so the nominee name must be on the policy.', te: 'జీవిత బీమా నామినీకి చెల్లిస్తారు, కాబట్టి పాలసీలో నామినీ పేరు ఉండాలి.' },
          action: { en: 'Add the nominee name from the policy.', te: 'పాలసీ నుండి నామినీ పేరు జోడించండి.' },
        })
      } else {
        const r = compareNames(input.claimantName, policy.nomineeName)
        add(nameResult(r, input.claimantName, policy.nomineeName, 'nominee'))
      }
    } else {
      const r = compareNames(input.claimantName, holder)
      add(nameResult(r, input.claimantName, holder, 'policyholder'))
    }
  }

  // 7. Documents
  const CORE = /policy|identity|\bid\b|kyc|bank/i
  const pending = input.checklist.filter(
    (i) => i.status !== 'NOT_APPLICABLE' && i.status !== 'AVAILABLE' && !i.hasUpload,
  )
  const pendingCore = pending.filter((i) => CORE.test(i.documentType))
  const pendingOther = pending.filter((i) => !CORE.test(i.documentType))
  if (!input.checklist.length) {
    add({
      id: 'documents',
      level: 'AMBER',
      title: { en: 'No document checklist yet', te: 'పత్రాల జాబితా ఇంకా లేదు' },
      detail: { en: 'We could not build a document list for this claim.', te: 'ఈ క్లెయిమ్‌కు పత్రాల జాబితాను తయారు చేయలేకపోయాం.' },
      action: null,
    })
  } else if (pendingCore.length) {
    add({
      id: 'documents',
      level: 'RED',
      title: { en: `Key documents missing (${pendingCore.length})`, te: `ముఖ్యమైన పత్రాలు లేవు (${pendingCore.length})` },
      detail: {
        en: `Still needed: ${pendingCore.map((i) => i.documentType).join(', ')}.${pendingOther.length ? ` Also ${pendingOther.length} other document(s).` : ''}`,
        te: `ఇంకా కావాలి: ${pendingCore.map((i) => i.documentType).join(', ')}.${pendingOther.length ? ` ఇంకా ${pendingOther.length} ఇతర పత్రాలు.` : ''}`,
      },
      action: { en: 'Upload them or mark them as available in the checklist.', te: 'వాటిని అప్‌లోడ్ చేయండి లేదా జాబితాలో అందుబాటులో ఉన్నాయని గుర్తించండి.' },
    })
  } else if (pendingOther.length) {
    add({
      id: 'documents',
      level: 'AMBER',
      title: { en: `${pendingOther.length} document(s) still to collect`, te: `${pendingOther.length} పత్రాలు ఇంకా సేకరించాలి` },
      detail: { en: `Still needed: ${pendingOther.map((i) => i.documentType).join(', ')}.`, te: `ఇంకా కావాలి: ${pendingOther.map((i) => i.documentType).join(', ')}.` },
      action: { en: 'Collect and upload them before filing.', te: 'ఫైల్ చేసే ముందు వాటిని సేకరించి అప్‌లోడ్ చేయండి.' },
    })
  } else {
    add({
      id: 'documents',
      level: 'GREEN',
      title: { en: 'All listed documents are ready', te: 'జాబితాలోని అన్ని పత్రాలు సిద్ధం' },
      detail: { en: 'Every item on the checklist is available or uploaded.', te: 'జాబితాలోని ప్రతి పత్రం అందుబాటులో ఉంది లేదా అప్‌లోడ్ చేశారు.' },
      action: null,
    })
  }

  // 8. Reporting deadline
  let deadline: HealthReport['deadline'] = null
  const rule = policy ? DEADLINES[policy.insuranceType] : DEADLINES[fallbackType(input.incidentType)]
  if (rule) {
    deadline = { text: rule.what, basis: rule.basis }
    if (dateOk) {
      const elapsed = dayNumber(today) - dayNumber(incidentDate!)
      const left = rule.days - elapsed
      const basisNote: Text =
        rule.basis === 'OFFICIAL'
          ? { en: '', te: '' }
          : { en: ' This is a common rule, not confirmed for your policy.', te: ' ఇది సాధారణ నియమం, మీ పాలసీకి నిర్ధారించలేదు.' }
      if (left < 0) {
        add({
          id: 'deadline',
          level: rule.basis === 'OFFICIAL' ? 'RED' : 'AMBER',
          title: { en: `Reporting window may have passed (${elapsed} days ago)`, te: `తెలియజేయాల్సిన గడువు దాటి ఉండవచ్చు (${elapsed} రోజుల క్రితం)` },
          detail: { en: rule.what.en + basisNote.en, te: rule.what.te + basisNote.te },
          action: {
            en: 'Report it to the insurer or scheme office today and explain the reason for the delay. Some insurers accept late claims with a valid reason.',
            te: 'ఈ రోజే బీమా కంపెనీ లేదా పథక కార్యాలయానికి తెలియజేసి ఆలస్యానికి కారణం చెప్పండి. సరైన కారణం ఉంటే కొన్ని కంపెనీలు ఆలస్యమైన క్లెయిమ్‌లను అంగీకరిస్తాయి.',
          },
        })
      } else {
        add({
          id: 'deadline',
          level: left <= 1 ? 'AMBER' : 'GREEN',
          title:
            left <= 1
              ? { en: 'Report the loss now', te: 'ఇప్పుడే నష్టాన్ని తెలియజేయండి' }
              : { en: 'Within the reporting window', te: 'తెలియజేసే గడువులోనే ఉంది' },
          detail: { en: rule.what.en + basisNote.en, te: rule.what.te + basisNote.te },
          action:
            left <= 1
              ? { en: 'Inform the insurer or scheme office today, then collect documents.', te: 'ఈ రోజే బీమా కంపెనీ లేదా పథక కార్యాలయానికి తెలియజేసి, తర్వాత పత్రాలు సేకరించండి.' }
              : null,
        })
      }
    }
  }

  const order = (c: HealthCheck) => -RANK[c.level]
  checks.sort((a, b) => order(a) - order(b))
  const overall = checks.reduce<Level>((worst, c) => (RANK[c.level] > RANK[worst] ? c.level : worst), 'GREEN')

  const headline: Record<Level, Text> = {
    RED: { en: 'Fix these before you file', te: 'ఫైల్ చేసే ముందు వీటిని సరిచేయండి' },
    AMBER: { en: 'Almost ready. Check these points', te: 'దాదాపు సిద్ధం. ఈ అంశాలను చూడండి' },
    GREEN: { en: 'Looks ready to file', te: 'ఫైల్ చేయడానికి సిద్ధంగా ఉంది' },
  }
  return { overall, headline: headline[overall], checks, deadline, disclaimer: DISCLAIMER }
}

function fallbackType(incident: HealthCheckInput['incidentType']) {
  return { ILLNESS_HOSPITALISATION: 'HEALTH', ACCIDENT: 'MOTOR', CROP_LOSS: 'CROP', LIVESTOCK_LOSS: 'LIVESTOCK', DEATH_OF_EARNING_MEMBER: 'LIFE' }[incident]
}

function nameResult(r: 'same' | 'close' | 'different', mine: string, onPolicy: string, role: 'nominee' | 'policyholder'): HealthCheck {
  const roleText: Text = role === 'nominee' ? { en: 'nominee', te: 'నామినీ' } : { en: 'policyholder', te: 'పాలసీదారు' }
  if (r === 'same') {
    return {
      id: 'name-match',
      level: 'GREEN',
      title: { en: `Name matches the ${roleText.en}`, te: `పేరు ${roleText.te} పేరుతో సరిపోతోంది` },
      detail: { en: `"${onPolicy}" matches the account name.`, te: `"${onPolicy}" ఖాతా పేరుతో సరిపోతోంది.` },
      action: null,
    }
  }
  if (r === 'close') {
    return {
      id: 'name-match',
      level: 'AMBER',
      title: { en: 'Name is spelled a little differently', te: 'పేరు స్పెల్లింగ్ కొంచెం భిన్నంగా ఉంది' },
      detail: {
        en: `Policy says "${onPolicy}" but the account says "${mine}". Small differences can delay a claim.`,
        te: `పాలసీలో "${onPolicy}" ఉంది, ఖాతాలో "${mine}" ఉంది. చిన్న తేడాలు కూడా క్లెయిమ్‌ను ఆలస్యం చేయవచ్చు.`,
      },
      action: { en: 'Carry an ID that shows both spellings, or ask the insurer to correct the policy.', te: 'రెండు స్పెల్లింగ్‌లు చూపే గుర్తింపు పత్రం తీసుకెళ్లండి లేదా పాలసీని సరిచేయమని బీమా కంపెనీని అడగండి.' },
    }
  }
  return {
    id: 'name-match',
    // A health or crop policy is often held by another family member, so only a nominee mismatch is a hard stop.
    level: role === 'nominee' ? 'RED' : 'AMBER',
    title: { en: `Name does not match the ${roleText.en}`, te: `పేరు ${roleText.te} పేరుతో సరిపోలేదు` },
    detail: {
      en: `Policy says "${onPolicy}" but the account says "${mine}".`,
      te: `పాలసీలో "${onPolicy}" ఉంది, ఖాతాలో "${mine}" ఉంది.`,
    },
    action: {
      en:
        role === 'nominee'
          ? 'Only the nominee or legal heir can claim. Bring proof of relationship, such as a legal heir certificate.'
          : 'The policy is in another person\'s name. If that is an individual member, keep proof of relationship ready. The policyholder or a legal heir normally files the claim.',
      te:
        role === 'nominee'
          ? 'నామినీ లేదా చట్టబద్ధ వారసుడు మాత్రమే క్లెయిమ్ చేయగలరు. వారసత్వ ధృవపత్రం వంటి సంబంధ రుజువు తీసుకురండి.'
          : 'పాలసీ మరొకరి పేరుపై ఉంది. వారు కుటుంబ సభ్యులైతే సంబంధ రుజువు సిద్ధంగా ఉంచండి. సాధారణంగా పాలసీదారు లేదా చట్టబద్ధ వారసుడు క్లెయిమ్ ఫైల్ చేస్తారు.',
    },
  }
}
