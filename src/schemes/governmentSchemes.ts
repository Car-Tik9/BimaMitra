/**
 * Government schemes the assistant can point to when a family has no insurance.
 * Information only: the app never enrols anyone, sells cover or promises eligibility.
 * Facts were checked against official/PIB/NHA sources on LAST_CHECKED. Rules change, so
 * every card tells the family to confirm with the official office or helpline.
 */
export type Lang = 'en' | 'te'
export type Text = { en: string; te: string }

export const LAST_CHECKED = '2026-12-09'
export const HEALTH_HELPLINE = '14555'

export type SchemeProfile = {
  state: 'TS' | 'AP' | 'other'
  rationCard: 'white' | 'other' | 'unsure'
  /** Anyone in the family aged 70 or more. */
  senior: boolean
  /** Age band of the main earning adult. */
  adultAge: '18-50' | '51-70' | 'other'
  bankAccount: boolean
}

export type GovScheme = {
  id: 'pmjay' | 'vayvandana' | 'aarogyasri-ts' | 'aarogyasri-ap' | 'pmjjby' | 'pmsby'
  group: 'health' | 'protection'
  name: Text
  benefit: Text
  who: Text
  howToApply: Text[]
  documents: Text[]
  link: string
  linkLabel: Text
  helpline?: string
}

export type Fit = 'likely' | 'check'
export type SchemeMatch = { scheme: GovScheme; fit: Fit; reason: Text }

export const GOV_SCHEMES: GovScheme[] = [
  {
    id: 'vayvandana',
    group: 'health',
    name: { en: 'Ayushman Vay Vandana card (age 70+)', te: 'ఆయుష్మాన్ వయ వందన కార్డు (70+ ఏళ్లు)' },
    benefit: {
      en: 'Free hospital treatment up to Rs 5 lakh a year at empanelled hospitals, for anyone aged 70 or more, whatever the income.',
      te: 'ఆదాయంతో సంబంధం లేకుండా 70 ఏళ్లు పైబడిన వారికి, ఎంప్యానెల్ ఆసుపత్రులలో ఏడాదికి రూ. 5 లక్షల వరకు ఉచిత చికిత్స.',
    },
    who: {
      en: 'Age 70 or more as recorded in Aadhaar. No income limit.',
      te: 'ఆధార్‌లో నమోదైన వయస్సు 70 లేదా అంతకంటే ఎక్కువ. ఆదాయ పరిమితి లేదు.',
    },
    howToApply: [
      {
        en: 'Apply on the Ayushman App or the PM-JAY website with Aadhaar e-KYC, or ask at a Common Service Centre.',
        te: 'ఆధార్ e-KYCతో ఆయుష్మాన్ యాప్ లేదా PM-JAY వెబ్‌సైట్‌లో దరఖాస్తు చేయండి, లేదా కామన్ సర్వీస్ సెంటర్‌లో అడగండి.',
      },
      {
        en: 'Download the card after e-KYC is approved. Enrolment is by application, it is not automatic.',
        te: 'e-KYC ఆమోదం తర్వాత కార్డు డౌన్‌లోడ్ చేసుకోండి. నమోదు దరఖాస్తు ద్వారానే, ఆటోమేటిక్ కాదు.',
      },
    ],
    documents: [
      { en: 'Aadhaar card', te: 'ఆధార్ కార్డు' },
      { en: 'Mobile number linked to Aadhaar', te: 'ఆధార్‌కు లింక్ అయిన మొబైల్ నంబర్' },
    ],
    link: 'https://beneficiary.nha.gov.in',
    linkLabel: { en: 'Official enrolment site', te: 'అధికారిక నమోదు సైట్' },
    helpline: HEALTH_HELPLINE,
  },
  {
    id: 'pmjay',
    group: 'health',
    name: { en: 'Ayushman Bharat PM-JAY', te: 'ఆయుష్మాన్ భారత్ PM-JAY' },
    benefit: {
      en: 'Cashless hospital treatment up to Rs 5 lakh per family per year at empanelled hospitals.',
      te: 'ఎంప్యానెల్ ఆసుపత్రులలో కుటుంబానికి ఏడాదికి రూ. 5 లక్షల వరకు నగదు రహిత చికిత్స.',
    },
    who: {
      en: 'Families listed in the PM-JAY database (low-income households). Only the official list can confirm this, so check.',
      te: 'PM-JAY జాబితాలో ఉన్న కుటుంబాలు (తక్కువ ఆదాయ కుటుంబాలు). అధికారిక జాబితా మాత్రమే నిర్ధారించగలదు, కాబట్టి తనిఖీ చేయండి.',
    },
    howToApply: [
      {
        en: 'Check if your family is listed: use "Am I Eligible" on the PM-JAY website, or visit a Common Service Centre or empanelled hospital (Arogya Mitra).',
        te: 'మీ కుటుంబం జాబితాలో ఉందో తనిఖీ చేయండి: PM-JAY వెబ్‌సైట్‌లో "Am I Eligible" వాడండి, లేదా కామన్ సర్వీస్ సెంటర్ / ఎంప్యానెల్ ఆసుపత్రి (ఆరోగ్య మిత్ర)ని సంప్రదించండి.',
      },
      {
        en: 'If listed, complete Aadhaar e-KYC to get your Ayushman card.',
        te: 'జాబితాలో ఉంటే, ఆయుష్మాన్ కార్డు కోసం ఆధార్ e-KYC పూర్తి చేయండి.',
      },
    ],
    documents: [
      { en: 'Aadhaar card', te: 'ఆధార్ కార్డు' },
      { en: 'Ration card or other family proof', te: 'రేషన్ కార్డు లేదా ఇతర కుటుంబ రుజువు' },
      { en: 'Mobile number', te: 'మొబైల్ నంబర్' },
    ],
    link: 'https://pmjay.gov.in',
    linkLabel: { en: 'Check eligibility (official)', te: 'అర్హత తనిఖీ (అధికారిక)' },
    helpline: HEALTH_HELPLINE,
  },
  {
    id: 'aarogyasri-ts',
    group: 'health',
    name: { en: 'Rajiv Aarogyasri (Telangana)', te: 'రాజీవ్ ఆరోగ్యశ్రీ (తెలంగాణ)' },
    benefit: {
      en: 'Cashless treatment for serious illnesses at empanelled hospitals, up to Rs 10 lakh per family per year.',
      te: 'ఎంప్యానెల్ ఆసుపత్రులలో తీవ్రమైన వ్యాధులకు కుటుంబానికి ఏడాదికి రూ. 10 లక్షల వరకు నగదు రహిత చికిత్స.',
    },
    who: {
      en: 'Telangana families with a white ration card (Aadhaar needed). Covers listed treatment packages only.',
      te: 'తెల్ల రేషన్ కార్డు ఉన్న తెలంగాణ కుటుంబాలు (ఆధార్ అవసరం). జాబితాలోని చికిత్స ప్యాకేజీలకే వర్తిస్తుంది.',
    },
    howToApply: [
      {
        en: 'Take your white ration card and Aadhaar to a Primary Health Centre or an empanelled / government hospital and ask for the Aarogyasri desk.',
        te: 'తెల్ల రేషన్ కార్డు, ఆధార్‌తో ప్రాథమిక ఆరోగ్య కేంద్రం లేదా ఎంప్యానెల్ / ప్రభుత్వ ఆసుపత్రికి వెళ్లి ఆరోగ్యశ్రీ డెస్క్‌లో అడగండి.',
      },
      {
        en: 'You can also look up or download the health card on the Aarogyasri website using your ration card or Aadhaar number.',
        te: 'రేషన్ కార్డు లేదా ఆధార్ నంబర్‌తో ఆరోగ్యశ్రీ వెబ్‌సైట్‌లో హెల్త్ కార్డు చూడవచ్చు / డౌన్‌లోడ్ చేసుకోవచ్చు.',
      },
    ],
    documents: [
      { en: 'White ration card', te: 'తెల్ల రేషన్ కార్డు' },
      { en: 'Aadhaar card', te: 'ఆధార్ కార్డు' },
      { en: 'Address proof', te: 'చిరునామా రుజువు' },
    ],
    link: 'https://aarogyasri.telangana.gov.in',
    linkLabel: { en: 'Aarogyasri website (official)', te: 'ఆరోగ్యశ్రీ వెబ్‌సైట్ (అధికారిక)' },
  },
  {
    id: 'aarogyasri-ap',
    group: 'health',
    name: { en: 'Dr NTR Vaidya Seva / Aarogyasri (Andhra Pradesh)', te: 'డా. ఎన్టీఆర్ వైద్య సేవ / ఆరోగ్యశ్రీ (ఆంధ్రప్రదేశ్)' },
    benefit: {
      en: 'Cashless treatment for listed procedures at network hospitals. The yearly limit has changed over time, so ask for the current limit.',
      te: 'నెట్‌వర్క్ ఆసుపత్రులలో జాబితాలోని చికిత్సలకు నగదు రహిత సేవ. వార్షిక పరిమితి మారుతూ ఉంటుంది, ప్రస్తుత పరిమితి అడగండి.',
    },
    who: {
      en: 'Andhra Pradesh families with a white / rice ration card. Other limits (for example land or income) may apply.',
      te: 'తెల్ల / బియ్యం రేషన్ కార్డు ఉన్న ఆంధ్రప్రదేశ్ కుటుంబాలు. భూమి, ఆదాయం వంటి ఇతర పరిమితులు ఉండవచ్చు.',
    },
    howToApply: [
      {
        en: 'Ask the Arogya Mitra at a network or government hospital, or your village / ward secretariat, to confirm that your family is covered.',
        te: 'నెట్‌వర్క్ లేదా ప్రభుత్వ ఆసుపత్రిలోని ఆరోగ్య మిత్ర, లేదా మీ గ్రామ / వార్డు సచివాలయాన్ని అడిగి మీ కుటుంబానికి వర్తిస్తుందో నిర్ధారించుకోండి.',
      },
    ],
    documents: [
      { en: 'White / rice ration card', te: 'తెల్ల / బియ్యం రేషన్ కార్డు' },
      { en: 'Aadhaar card', te: 'ఆధార్ కార్డు' },
    ],
    link: 'https://www.myscheme.gov.in',
    linkLabel: { en: 'Find scheme details (myScheme)', te: 'పథకం వివరాలు (myScheme)' },
  },
  {
    id: 'pmsby',
    group: 'protection',
    name: { en: 'PM Suraksha Bima Yojana (accident cover)', te: 'పీఎం సురక్ష బీమా యోజన (ప్రమాద బీమా)' },
    benefit: {
      en: 'Rs 2 lakh on accidental death or total disability (Rs 1 lakh for partial disability), for a small yearly premium auto-debited from your bank account.',
      te: 'ప్రమాద మరణం లేదా పూర్తి అంగవైకల్యానికి రూ. 2 లక్షలు (పాక్షిక అంగవైకల్యానికి రూ. 1 లక్ష). బ్యాంకు ఖాతా నుంచి ఏటా చిన్న ప్రీమియం ఆటోమేటిక్‌గా కట్ అవుతుంది.',
    },
    who: {
      en: 'Age 18 to 70 with a savings bank or post office account and consent to auto-debit.',
      te: '18 నుంచి 70 ఏళ్ల మధ్య, సేవింగ్స్ బ్యాంకు లేదా పోస్టాఫీసు ఖాతా ఉండి, ఆటో-డెబిట్‌కు అంగీకరించిన వారు.',
    },
    howToApply: [
      {
        en: 'Ask your bank or post office to enrol you, or enrol through net banking. Keep enough balance for the yearly premium.',
        te: 'మీ బ్యాంకు లేదా పోస్టాఫీసులో నమోదు చేయమని అడగండి, లేదా నెట్ బ్యాంకింగ్ ద్వారా నమోదు చేసుకోండి. వార్షిక ప్రీమియంకు సరిపడా బ్యాలెన్స్ ఉంచండి.',
      },
    ],
    documents: [
      { en: 'Bank / post office account', te: 'బ్యాంకు / పోస్టాఫీసు ఖాతా' },
      { en: 'Aadhaar card', te: 'ఆధార్ కార్డు' },
      { en: 'Nominee details', te: 'నామినీ వివరాలు' },
    ],
    link: 'https://jansuraksha.gov.in',
    linkLabel: { en: 'Jan Suraksha (official)', te: 'జన సురక్ష (అధికారిక)' },
  },
  {
    id: 'pmjjby',
    group: 'protection',
    name: { en: 'PM Jeevan Jyoti Bima Yojana (life cover)', te: 'పీఎం జీవన్ జ్యోతి బీమా యోజన (జీవిత బీమా)' },
    benefit: {
      en: 'Rs 2 lakh paid to the nominee on death from any cause, for a small yearly premium auto-debited from your bank account.',
      te: 'ఏ కారణంతో మరణించినా నామినీకి రూ. 2 లక్షలు. బ్యాంకు ఖాతా నుంచి ఏటా చిన్న ప్రీమియం ఆటోమేటిక్‌గా కట్ అవుతుంది.',
    },
    who: {
      en: 'Age 18 to 50 with a savings bank or post office account and consent to auto-debit. Cover can continue to age 55.',
      te: '18 నుంచి 50 ఏళ్ల మధ్య, సేవింగ్స్ బ్యాంకు లేదా పోస్టాఫీసు ఖాతా ఉండి, ఆటో-డెబిట్‌కు అంగీకరించిన వారు. 55 ఏళ్ల వరకు కొనసాగించవచ్చు.',
    },
    howToApply: [
      {
        en: 'Ask your bank or post office to enrol you. Cover runs 1 June to 31 May and renews each year.',
        te: 'మీ బ్యాంకు లేదా పోస్టాఫీసులో నమోదు చేయమని అడగండి. కవర్ జూన్ 1 నుంచి మే 31 వరకు, ప్రతి ఏటా రెన్యువల్ అవుతుంది.',
      },
    ],
    documents: [
      { en: 'Bank / post office account', te: 'బ్యాంకు / పోస్టాఫీసు ఖాతా' },
      { en: 'Aadhaar card', te: 'ఆధార్ కార్డు' },
      { en: 'Nominee details', te: 'నామినీ వివరాలు' },
    ],
    link: 'https://jansuraksha.gov.in',
    linkLabel: { en: 'Jan Suraksha (official)', te: 'జన సురక్ష (అధికారిక)' },
  },
]

const byId = (id: GovScheme['id']) => GOV_SCHEMES.find((scheme) => scheme.id === id) as GovScheme

/** Which schemes are worth looking at for this family. Order: best fit first, health before protection. */
export function matchSchemes(profile: SchemeProfile): SchemeMatch[] {
  const out: SchemeMatch[] = []

  if (profile.senior) {
    out.push({
      scheme: byId('vayvandana'),
      fit: 'likely',
      reason: {
        en: 'Someone in your family is 70 or older.',
        te: 'మీ కుటుంబంలో 70 ఏళ్లు లేదా అంతకంటే ఎక్కువ వయస్సు ఉన్నవారు ఉన్నారు.',
      },
    })
  }

  if (profile.state === 'TS') {
    out.push({
      scheme: byId('aarogyasri-ts'),
      fit: profile.rationCard === 'white' ? 'likely' : 'check',
      reason:
        profile.rationCard === 'white'
          ? { en: 'You live in Telangana and have a white ration card.', te: 'మీరు తెలంగాణలో ఉంటున్నారు, తెల్ల రేషన్ కార్డు ఉంది.' }
          : {
              en: 'You live in Telangana. Aarogyasri needs a white ration card, so check if your family qualifies.',
              te: 'మీరు తెలంగాణలో ఉంటున్నారు. ఆరోగ్యశ్రీకి తెల్ల రేషన్ కార్డు కావాలి, మీ కుటుంబానికి వర్తిస్తుందో తనిఖీ చేయండి.',
            },
    })
  }

  if (profile.state === 'AP') {
    out.push({
      scheme: byId('aarogyasri-ap'),
      fit: profile.rationCard === 'white' ? 'likely' : 'check',
      reason:
        profile.rationCard === 'white'
          ? { en: 'You live in Andhra Pradesh and have a white / rice ration card.', te: 'మీరు ఆంధ్రప్రదేశ్‌లో ఉంటున్నారు, తెల్ల / బియ్యం రేషన్ కార్డు ఉంది.' }
          : {
              en: 'You live in Andhra Pradesh. The state scheme goes by ration card, so check if your family qualifies.',
              te: 'మీరు ఆంధ్రప్రదేశ్‌లో ఉంటున్నారు. రాష్ట్ర పథకం రేషన్ కార్డుపై ఆధారపడుతుంది, మీ కుటుంబానికి వర్తిస్తుందో తనిఖీ చేయండి.',
            },
    })
  }

  out.push({
    scheme: byId('pmjay'),
    fit: 'check',
    reason: {
      en: 'Every family can check if it is on the PM-JAY list. It is free to check.',
      te: 'ప్రతి కుటుంబం PM-JAY జాబితాలో ఉందో తనిఖీ చేసుకోవచ్చు. తనిఖీ ఉచితం.',
    },
  })

  if (profile.bankAccount && profile.adultAge !== 'other') {
    out.push({
      scheme: byId('pmsby'),
      fit: 'likely',
      reason: {
        en: 'You have a bank account and the age is within 18 to 70.',
        te: 'మీకు బ్యాంకు ఖాతా ఉంది, వయస్సు 18 నుంచి 70 లోపు.',
      },
    })
    if (profile.adultAge === '18-50') {
      out.push({
        scheme: byId('pmjjby'),
        fit: 'likely',
        reason: {
          en: 'You have a bank account and the age is within 18 to 50.',
          te: 'మీకు బ్యాంకు ఖాతా ఉంది, వయస్సు 18 నుంచి 50 లోపు.',
        },
      })
    }
  }

  const rank = (m: SchemeMatch) => (m.scheme.group === 'health' ? 0 : 2) + (m.fit === 'likely' ? 0 : 1)
  return out.sort((a, b) => rank(a) - rank(b))
}
