/** Friendly English/Telugu labels for claim codes shown on screen. */
type Lang = 'en' | 'te'
type Labels = Record<string, { en: string; te: string }>

const INCIDENT: Labels = {
  ILLNESS_HOSPITALISATION: { en: 'Illness or hospital stay', te: 'అనారోగ్యం లేదా ఆసుపత్రి చేరిక' },
  ACCIDENT: { en: 'Accident', te: 'ప్రమాదం' },
  CROP_LOSS: { en: 'Crop loss', te: 'పంట నష్టం' },
  LIVESTOCK_LOSS: { en: 'Livestock loss', te: 'పశువుల నష్టం' },
  DEATH_OF_EARNING_MEMBER: { en: 'Death of earning member', te: 'సంపాదించే సభ్యుని మరణం' },
}

const CHECKLIST: Labels = {
  AVAILABLE: { en: 'Available', te: 'అందుబాటులో ఉంది' },
  MISSING: { en: 'Missing', te: 'లేదు' },
  TO_BE_COLLECTED: { en: 'To collect', te: 'సేకరించాలి' },
  NOT_APPLICABLE: { en: 'Not needed', te: 'అవసరం లేదు' },
}

const PREPARATION: Labels = {
  DRAFT: { en: 'Draft', te: 'డ్రాఫ్ట్' },
  IN_PROGRESS: { en: 'In progress', te: 'పురోగతిలో ఉంది' },
  DOCUMENTS_PENDING: { en: 'Documents pending', te: 'పత్రాలు పెండింగ్‌లో ఉన్నాయి' },
  READY_FOR_INDIVIDUAL_REVIEW: { en: 'Ready for individual review', te: 'వ్యక్తి సమీక్షకు సిద్ధం' },
  READY_FOR_EXTERNAL_SUBMISSION: { en: 'Ready to submit to the insurer', te: 'బీమా కంపెనీకి సమర్పించడానికి సిద్ధం' },
  CLOSED: { en: 'Closed', te: 'ముగిసింది' },
}

const INSURANCE: Labels = {
  HEALTH: { en: 'Health insurance', te: 'ఆరోగ్య బీమా' },
  LIFE: { en: 'Life insurance', te: 'జీవిత బీమా' },
  MOTOR: { en: 'Motor insurance', te: 'వాహన బీమా' },
  CROP: { en: 'Crop insurance', te: 'పంట బీమా' },
  LIVESTOCK: { en: 'Livestock insurance', te: 'పశువుల బీమా' },
  OTHER: { en: 'Other insurance', te: 'ఇతర బీమా' },
}

function pick(labels: Labels, code: string, lang: Lang) {
  return labels[code]?.[lang] ?? code.replaceAll('_', ' ').toLowerCase()
}

export const claimLabels = {
  incident: (code: string, lang: Lang) => pick(INCIDENT, code, lang),
  checklist: (code: string, lang: Lang) => pick(CHECKLIST, code, lang),
  preparation: (code: string, lang: Lang) => pick(PREPARATION, code, lang),
  insurance: (code: string, lang: Lang) => pick(INSURANCE, code, lang),
}
