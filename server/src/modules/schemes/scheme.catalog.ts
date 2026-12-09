import type { InsuranceType } from '@prisma/client'

export type LocalizedText = { en: string; te: string }

export type SchemeRecord = {
  id: string
  insuranceType: InsuranceType
  name: LocalizedText
  summary: LocalizedText
  covered: LocalizedText[]
  notCovered: LocalizedText[]
  claimSteps: LocalizedText[]
  documentsNeeded: LocalizedText[]
  importantNotes: LocalizedText[]
}

const schemes: SchemeRecord[] = [
  {
    id: 'health-family',
    insuranceType: 'HEALTH',
    name: {
      en: 'Health Insurance',
      te: 'ఆరోగ్య బీమా',
    },
    summary: {
      en: 'Helps pay for hospital treatment when you or your family fall ill.',
      te: 'మీరు లేదా మీ కుటుంబం అనారోగ్యంతో ఉన్నప్పుడు ఆసుపత్రి చికిత్స ఖర్చులకు సహాయపడుతుంది.',
    },
    covered: [
      {
        en: 'Hospital admission and treatment as written in your policy.',
        te: 'మీ పాలసీలో రాసిన ప్రకారం ఆసుపత్రి చేరిక మరియు చికిత్స.',
      },
      {
        en: 'Doctor fees and room charges within the policy limits.',
        te: 'పాలసీ పరిమితుల్లో వైద్యుల రుసుము మరియు రూమ్ ఛార్జీలు.',
      },
    ],
    notCovered: [
      {
        en: 'Treatment waiting periods and excluded illnesses listed in the policy.',
        te: 'పాలసీలో ఉన్న వెయిటింగ్ పీరియడ్‌లు మరియు మినహాయింపు వ్యాధులు.',
      },
      {
        en: 'Costs above the sum insured.',
        te: 'బీమా మొత్తం కంటే ఎక్కువ ఖర్చులు.',
      },
    ],
    claimSteps: [
      { en: 'Get emergency care first if needed.', te: 'అవసరమైతే ముందుగా అత్యవసర చికిత్స పొందండి.' },
      { en: 'Inform the insurer or hospital help desk as soon as possible.', te: 'వీలైనంత త్వరగా బీమా కంపెనీ లేదా ఆసుపత్రి హెల్ప్ డెస్క్‌కు తెలియజేయండి.' },
      { en: 'Keep bills, discharge summary and ID ready.', te: 'బిల్లులు, డిశ్చార్జ్ సమ్మరీ మరియు గుర్తింపు పత్రాలు సిద్ధంగా ఉంచండి.' },
      { en: 'Submit the claim form and follow up until payment.', te: 'క్లెయిమ్ ఫారమ్ సమర్పించి చెల్లింపు వచ్చే వరకు ఫాలో అప్ చేయండి.' },
    ],
    documentsNeeded: [
      { en: 'Policy number and policyholder ID proof', te: 'పాలసీ నంబర్ మరియు పాలసీదారు గుర్తింపు రుజువు' },
      { en: 'Hospital bills and discharge summary', te: 'ఆసుపత్రి బిల్లులు మరియు డిశ్చార్జ్ సమ్మరీ' },
      { en: 'Doctor prescription and reports', te: 'వైద్యుని ప్రిస్క్రిప్షన్ మరియు రిపోర్టులు' },
    ],
    importantNotes: [
      {
        en: 'Always check your policy booklet for exact cover and waiting periods.',
        te: 'ఖచ్చితమైన కవర్ మరియు వెయిటింగ్ పీరియడ్‌ల కోసం మీ పాలసీ పుస్తకం చూడండి.',
      },
    ],
  },
  {
    id: 'life-family',
    insuranceType: 'LIFE',
    name: { en: 'Life Insurance', te: 'జీవిత బీమా' },
    summary: {
      en: 'Gives financial support to your family if the life assured passes away during the policy term.',
      te: 'పాలసీ కాలంలో జీవిత బీమా దారుడు మరణిస్తే కుటుంబానికి ఆర్థిక సహాయం ఇస్తుంది.',
    },
    covered: [
      {
        en: 'Death benefit to the nominee as per the policy.',
        te: 'పాలసీ ప్రకారం నామినీకి మరణ ప్రయోజనం.',
      },
    ],
    notCovered: [
      {
        en: 'Cases excluded in the policy terms, such as some suicide waiting periods.',
        te: 'పాలసీ నిబంధనల్లో మినహాయించిన సందర్భాలు, కొన్ని ఆత్మహత్య వెయిటింగ్ పీరియడ్‌లు వంటివి.',
      },
    ],
    claimSteps: [
      { en: 'Contact the insurer and inform the nominee.', te: 'బీమా కంపెనీని సంప్రదించి నామినీకి తెలియజేయండి.' },
      { en: 'Submit claim form with death certificate and policy details.', te: 'మరణ ధృవీకరణ పత్రం మరియు పాలసీ వివరాలతో క్లెయిమ్ ఫారమ్ సమర్పించండి.' },
      { en: 'Complete bank and KYC details for payment.', te: 'చెల్లింపు కోసం బ్యాంకు మరియు KYC వివరాలు పూర్తి చేయండి.' },
    ],
    documentsNeeded: [
      { en: 'Death certificate', te: 'మరణ ధృవీకరణ పత్రం' },
      { en: 'Policy document and nominee ID', te: 'పాలసీ పత్రం మరియు నామినీ గుర్తింపు' },
      { en: 'Bank account details of nominee', te: 'నామినీ బ్యాంకు ఖాతా వివరాలు' },
    ],
    importantNotes: [
      {
        en: 'Keep nominee details updated so the individual can claim easily.',
        te: 'కుటుంబం సులభంగా క్లెయిమ్ చేయడానికి నామినీ వివరాలు నవీకరించి ఉంచండి.',
      },
    ],
  },
  {
    id: 'motor-vehicle',
    insuranceType: 'MOTOR',
    name: { en: 'Motor Insurance', te: 'వాహన బీమా' },
    summary: {
      en: 'Helps with vehicle damage or third-party liability as written in your motor policy.',
      te: 'మీ వాహన పాలసీలో రాసిన ప్రకారం వాహన నష్టం లేదా మూడవ పక్ష బాధ్యతకు సహాయపడుతుంది.',
    },
    covered: [
      {
        en: 'Third-party liability cover as required by law.',
        te: 'చట్టం ప్రకారం మూడవ పక్ష బాధ్యత కవర్.',
      },
      {
        en: 'Own-damage cover only if your policy includes it.',
        te: 'మీ పాలసీలో ఉంటేనే స్వంత నష్టం కవర్.',
      },
    ],
    notCovered: [
      {
        en: 'Damage from drink-driving or driving without a valid licence, if excluded.',
        te: 'మద్యం తాగి నడపడం లేదా చెల్లుబాటు అయ్యే లైసెన్స్ లేకుండా నడపడం వల్ల నష్టం (మినహాయింపు ఉంటే).',
      },
    ],
    claimSteps: [
      { en: 'Ensure everyone is safe and call emergency help if needed.', te: 'అందరూ సురక్షితంగా ఉన్నారని చూసి అవసరమైతే అత్యవసర సహాయం కోరండి.' },
      { en: 'Inform the insurer and note the FIR if required.', te: 'బీమా కంపెనీకి తెలియజేసి అవసరమైతే FIR నమోదు చేయండి.' },
      { en: 'Take photos and keep repair estimates.', te: 'ఫోటోలు తీసి రిపేర్ అంచనాలు ఉంచండి.' },
      { en: 'Submit claim papers and wait for surveyor guidance.', te: 'క్లెయిమ్ పత్రాలు సమర్పించి సర్వేయర్ మార్గదర్శకం కోసం వేచి ఉండండి.' },
    ],
    documentsNeeded: [
      { en: 'RC, driving licence and policy copy', te: 'RC, డ్రైవింగ్ లైసెన్స్ మరియు పాలసీ కాపీ' },
      { en: 'Accident photos and FIR if required', te: 'ప్రమాద ఫోటోలు మరియు అవసరమైతే FIR' },
      { en: 'Repair estimate or invoices', te: 'రిపేర్ అంచనా లేదా ఇన్వాయిస్‌లు' },
    ],
    importantNotes: [
      {
        en: 'Do not repair the vehicle before insurer guidance unless needed for safety.',
        te: 'భద్రతకు అవసరం కాకపోతే బీమా మార్గదర్శకం లేకుండా వాహనం రిపేర్ చేయవద్దు.',
      },
    ],
  },
  {
    id: 'crop-farm',
    insuranceType: 'CROP',
    name: { en: 'Crop Insurance', te: 'పంట బీమా' },
    summary: {
      en: 'Supports farmers when insured crops are damaged by covered weather or other risks.',
      te: 'బీమా ఉన్న పంటలు కవర్ అయిన వాతావరణం లేదా ఇతర నష్టాల వల్ల పాడైతే రైతులకు సహాయపడుతుంది.',
    },
    covered: [
      {
        en: 'Crop loss from risks listed in your scheme notice.',
        te: 'మీ పథకం నోటీసులో ఉన్న నష్టాల వల్ల పంట నష్టం.',
      },
    ],
    notCovered: [
      {
        en: 'Losses outside the insured season or survey area.',
        te: 'బీమా సీజన్ లేదా సర్వే ప్రాంతం బయట నష్టాలు.',
      },
    ],
    claimSteps: [
      { en: 'Report crop damage to the local agriculture office or insurer quickly.', te: 'పంట నష్టాన్ని త్వరగా స్థానిక వ్యవసాయ కార్యాలయం లేదా బీమా కంపెనీకి నివేదించండి.' },
      { en: 'Keep land and crop details ready for survey.', te: 'సర్వే కోసం భూమి మరియు పంట వివరాలు సిద్ధంగా ఉంచండి.' },
      { en: 'Follow the claim process shared by the scheme officer.', te: 'పథకం అధికారి చెప్పిన క్లెయిమ్ ప్రక్రియను అనుసరించండి.' },
    ],
    documentsNeeded: [
      { en: 'Land / survey details and Aadhaar or farmer ID', te: 'భూమి / సర్వే వివరాలు మరియు ఆధార్ లేదా రైతు ఐడీ' },
      { en: 'Bank account details for payout', te: 'చెల్లింపు కోసం బ్యాంకు ఖాతా వివరాలు' },
      { en: 'Crop and season information', te: 'పంట మరియు సీజన్ సమాచారం' },
    ],
    importantNotes: [
      {
        en: 'Claim windows can be short. Report damage without delay.',
        te: 'క్లెయిమ్ విండోలు చిన్నవి కావచ్చు. ఆలస్యం లేకుండా నష్టం నివేదించండి.',
      },
    ],
  },
  {
    id: 'livestock-animals',
    insuranceType: 'LIVESTOCK',
    name: { en: 'Livestock Insurance', te: 'పశువుల బీమా' },
    summary: {
      en: 'Helps when insured animals die or are lost due to covered reasons.',
      te: 'బీమా ఉన్న జంతువులు కవర్ అయిన కారణాల వల్ల చనిపోతే లేదా పోతే సహాయపడుతుంది.',
    },
    covered: [
      {
        en: 'Death of insured animals as per policy conditions.',
        te: 'పాలసీ నిబంధనల ప్రకారం బీమా ఉన్న జంతువుల మరణం.',
      },
    ],
    notCovered: [
      {
        en: 'Animals not tagged or not listed in the policy.',
        te: 'ట్యాగ్ లేని లేదా పాలసీలో లేని జంతువులు.',
      },
    ],
    claimSteps: [
      { en: 'Inform the insurer or local officer immediately.', te: 'వెంటనే బీమా కంపెనీ లేదా స్థానిక అధికారికి తెలియజేయండి.' },
      { en: 'Do not dispose of the animal before inspection if required.', te: 'అవసరమైతే తనిఖీకి ముందు జంతువును తొలగించవద్దు.' },
      { en: 'Submit tag details, photos and claim form.', te: 'ట్యాగ్ వివరాలు, ఫోటోలు మరియు క్లెయిమ్ ఫారమ్ సమర్పించండి.' },
    ],
    documentsNeeded: [
      { en: 'Animal tag / ID numbers', te: 'జంతు ట్యాగ్ / ఐడీ నంబర్లు' },
      { en: 'Veterinary certificate if required', te: 'అవసరమైతే పశువైద్య ధృవీకరణ పత్రం' },
      { en: 'Policy and owner ID proof', te: 'పాలసీ మరియు యజమాని గుర్తింపు రుజువు' },
    ],
    importantNotes: [
      {
        en: 'Keep animal tags and photos safe for faster claims.',
        te: 'వేగవంతమైన క్లెయిమ్‌ల కోసం జంతు ట్యాగ్‌లు మరియు ఫోటోలు సురక్షితంగా ఉంచండి.',
      },
    ],
  },
  {
    id: 'other-general',
    insuranceType: 'OTHER',
    name: { en: 'Other Insurance', te: 'ఇతర బీమా' },
    summary: {
      en: 'General guidance for policies that do not fit the main categories.',
      te: 'ప్రధాన వర్గాల్లోకి రాని పాలసీలకు సాధారణ మార్గదర్శకం.',
    },
    covered: [
      {
        en: 'Benefits written in your policy document.',
        te: 'మీ పాలసీ పత్రంలో రాసిన ప్రయోజనాలు.',
      },
    ],
    notCovered: [
      {
        en: 'Anything not listed as covered in your policy.',
        te: 'మీ పాలసీలో కవర్‌గా రాయని ఏదైనా.',
      },
    ],
    claimSteps: [
      { en: 'Read the claim section in your policy.', te: 'మీ పాలసీలోని క్లెయిమ్ విభాగం చదవండి.' },
      { en: 'Call the insurer helpline and ask for required papers.', te: 'బీమా హెల్ప్‌లైన్‌కు కాల్ చేసి అవసరమైన పత్రాలు అడగండి.' },
      { en: 'Submit documents and keep copies.', te: 'పత్రాలు సమర్పించి కాపీలు ఉంచుకోండి.' },
    ],
    documentsNeeded: [
      { en: 'Policy copy and ID proof', te: 'పాలసీ కాపీ మరియు గుర్తింపు రుజువు' },
      { en: 'Proof of loss or incident', te: 'నష్టం లేదా సంఘటన రుజువు' },
    ],
    importantNotes: [
      {
        en: 'Ask a field worker or insurer if any wording is unclear.',
        te: 'ఏదైనా మాట అర్థం కాకపోతే ఫీల్డ్ వర్కర్ లేదా బీమా కంపెనీని అడగండి.',
      },
    ],
  },
]

export function listSchemes() {
  return schemes
}

export function getSchemeById(id: string) {
  return schemes.find((scheme) => scheme.id === id) ?? null
}

export function getSchemeByInsuranceType(insuranceType: InsuranceType) {
  return schemes.find((scheme) => scheme.insuranceType === insuranceType) ?? null
}
