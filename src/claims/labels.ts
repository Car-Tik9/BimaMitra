/** Friendly labels for claim codes shown on screen. */
export type ClaimLabelLanguage = 'en' | 'te' | 'hi'
type Labels = Record<string, Record<ClaimLabelLanguage, string>>

const INCIDENT: Labels = {
  ILLNESS_HOSPITALISATION: { en: 'Hospitalisation', te: 'ఆసుపత్రి చేరిక', hi: 'अस्पताल में भर्ती' },
  HOSPITALISATION: { en: 'Hospitalisation', te: 'ఆసుపత్రి చేరిక', hi: 'अस्पताल में भर्ती' },
  ACCIDENT: { en: 'Accident', te: 'ప్రమాదం', hi: 'दुर्घटना' },
  CROP_LOSS: { en: 'Crop Loss', te: 'పంట నష్టం', hi: 'फसल नुकसान' },
  LIVESTOCK_LOSS: { en: 'Livestock Loss', te: 'పశువుల నష్టం', hi: 'पशुधन नुकसान' },
  DEATH_OF_EARNING_MEMBER: { en: 'Death', te: 'మరణం', hi: 'मृत्यु' },
  DEATH: { en: 'Death', te: 'మరణం', hi: 'मृत्यु' },
}

const CHECKLIST: Labels = {
  AVAILABLE: { en: 'Available', te: 'అందుబాటులో ఉంది', hi: 'उपलब्ध' },
  MISSING: { en: 'Missing', te: 'లేదు', hi: 'नहीं मिला' },
  TO_BE_COLLECTED: { en: 'To collect', te: 'సేకరించాలి', hi: 'एकत्र करना है' },
  NOT_APPLICABLE: { en: 'Not needed', te: 'అవసరం లేదు', hi: 'ज़रूरी नहीं' },
}

const PREPARATION: Labels = {
  DRAFT: { en: 'Draft', te: 'డ్రాఫ్ట్', hi: 'ड्राफ्ट' },
  IN_PROGRESS: { en: 'In progress', te: 'పురోగతిలో ఉంది', hi: 'जारी है' },
  DOCUMENTS_PENDING: { en: 'Documents pending', te: 'పత్రాలు పెండింగ్‌లో ఉన్నాయి', hi: 'दस्तावेज़ बाकी हैं' },
  READY_FOR_INDIVIDUAL_REVIEW: { en: 'Ready for individual review', te: 'వ్యక్తి సమీక్షకు సిద్ధం', hi: 'व्यक्ति की समीक्षा के लिए तैयार' },
  READY_FOR_EXTERNAL_SUBMISSION: { en: 'Ready to submit to the insurer', te: 'బీమా కంపెనీకి సమర్పించడానికి సిద్ధం', hi: 'बीमा कंपनी को भेजने के लिए तैयार' },
  CLOSED: { en: 'Closed', te: 'ముగిసింది', hi: 'बंद' },
}

const INSURANCE: Labels = {
  HEALTH: { en: 'Health insurance', te: 'ఆరోగ్య బీమా', hi: 'स्वास्थ्य बीमा' },
  LIFE: { en: 'Life insurance', te: 'జీవిత బీమా', hi: 'जीवन बीमा' },
  MOTOR: { en: 'Motor insurance', te: 'వాహన బీమా', hi: 'मोटर बीमा' },
  CROP: { en: 'Crop insurance', te: 'పంట బీమా', hi: 'फसल बीमा' },
  LIVESTOCK: { en: 'Livestock insurance', te: 'పశువుల బీమా', hi: 'पशुधन बीमा' },
  OTHER: { en: 'Other insurance', te: 'ఇతర బీమా', hi: 'अन्य बीमा' },
}

const ASSISTANCE_STATUS: Labels = {
  REQUESTED: { en: 'Requested', te: 'అభ్యర్థించబడింది', hi: 'अनुरोध किया गया' },
  ACCEPTED: { en: 'Accepted', te: 'అంగీకరించబడింది', hi: 'स्वीकार किया गया' },
  IN_PROGRESS: { en: 'In progress', te: 'పురోగతిలో ఉంది', hi: 'जारी है' },
  WAITING_FOR_INDIVIDUAL: { en: 'Waiting for individual', te: 'వ్యక్తి కోసం వేచి ఉంది', hi: 'व्यक्ति की प्रतीक्षा' },
  WAITING_FOR_FIELD_WORKER: { en: 'Waiting for field worker', te: 'ఫీల్డ్ వర్కర్ కోసం వేచి ఉంది', hi: 'फील्ड वर्कर की प्रतीक्षा' },
  RESPONDED: { en: 'Responded', te: 'స్పందించారు', hi: 'जवाब मिला' },
  COMPLETED: { en: 'Completed', te: 'పూర్తయింది', hi: 'पूरा हुआ' },
  CANCELLED: { en: 'Cancelled', te: 'రద్దయింది', hi: 'रद्द' },
}

const ASSISTANCE_TYPE: Labels = Object.fromEntries(
  [
    ['UNDERSTAND_REQUIREMENTS', 'Understand requirements', 'అవసరాలను అర్థం చేసుకోండి', 'ज़रूरतें समझें'],
    ['IDENTIFY_POLICY', 'Identify a policy', 'పాలసీని గుర్తించండి', 'पॉलिसी पहचानें'],
    ['COMPLETE_INCIDENT_DETAILS', 'Complete incident details', 'సంఘటన వివరాలు పూర్తి చేయండి', 'घटना विवरण पूरा करें'],
    ['UNDERSTAND_DOCUMENTS', 'Understand documents', 'పత్రాలను అర్థం చేసుకోండి', 'दस्तावेज़ समझें'],
    ['HELP_UPLOADING_DOCUMENTS', 'Help uploading documents', 'పత్రాలు అప్‌లోడ్ సహాయం', 'दस्तावेज़ अपलोड सहायता'],
    ['GENERAL_CLAIM_ASSISTANCE', 'General claim assistance', 'సాధారణ క్లెయిమ్ సహాయం', 'सामान्य क्लेम सहायता'],
    ['MISSING_DOCUMENTS', 'Missing documents', 'తప్పిపోయిన పత్రాలు', 'गुम दस्तावेज़'],
    ['ADDITIONAL_INCIDENT_DETAILS', 'Additional incident details', 'అదనపు సంఘటన వివరాలు', 'अतिरिक्त घटना विवरण'],
    ['POLICY_INFORMATION', 'Policy information', 'పాలసీ సమాచారం', 'पॉलिसी जानकारी'],
    ['INSURED_PERSON_CONFIRMATION', 'Insured-person confirmation', 'బీమా వ్యక్తి నిర్ధారణ', 'बीमित व्यक्ति की पुष्टि'],
    ['DOCUMENT_CLARIFICATION', 'Document clarification', 'పత్ర వివరణ', 'दस्तावेज़ स्पष्टीकरण'],
    ['REVIEW_ENTERED_DETAILS', 'Review entered details', 'నమోదు చేసిన వివరాలు సమీక్షించండి', 'दर्ज विवरण की समीक्षा'],
    ['OTHER_INFORMATION', 'Other information', 'ఇతర సమాచారం', 'अन्य जानकारी'],
  ].map(([code, en, te, hi]) => [code, { en, te, hi }]),
)

function pick(labels: Labels, code: string, lang: ClaimLabelLanguage) {
  return labels[code]?.[lang] ?? code.replaceAll('_', ' ').toLowerCase()
}

export const claimLabels = {
  incident: (code: string, lang: ClaimLabelLanguage) => pick(INCIDENT, code, lang),
  checklist: (code: string, lang: ClaimLabelLanguage) => pick(CHECKLIST, code, lang),
  preparation: (code: string, lang: ClaimLabelLanguage) => pick(PREPARATION, code, lang),
  insurance: (code: string, lang: ClaimLabelLanguage) => pick(INSURANCE, code, lang),
  assistanceType: (code: string, lang: ClaimLabelLanguage) => pick(ASSISTANCE_TYPE, code, lang),
  assistanceStatus: (code: string, lang: ClaimLabelLanguage) => pick(ASSISTANCE_STATUS, code, lang),
}
