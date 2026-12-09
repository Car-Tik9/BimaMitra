/**
 * Scheme eligibility rules (data only). Written once and used by BOTH the rules evaluator and
 * the Bayesian network, so the two can never disagree.
 *
 * `eligibleWhen` is OR-of-ANDs: the family is eligible if every condition in ANY one group holds.
 *
 * Checked against official sources on 9 Dec 2026 (see `source`). Our rules cover the main
 * conditions only; `note` says what still has to be confirmed for each family. The app shows
 * "you can apply / you are likely covered", never a final approval.
 */
import type { SchemeId, Text } from './contracts.ts'
import type { NodeId } from './network.ts'

export type Condition = { node: NodeId; in: readonly string[] }

export type Scheme = {
  id: SchemeId
  name: Text
  benefit: Text
  /** Relative value to the family, used for ranking and for choosing the next question. */
  weight: number
  eligibleWhen: readonly (readonly Condition[])[]
  /** What the family or field worker must still confirm. Shown under every result. */
  note: Text
  documents: readonly string[]
  source: string
  verified: boolean
}

export const RULES_CHECKED_ON = '2026-12-09'

export const SCHEMES: readonly Scheme[] = [
  {
    id: 'PMJAY',
    name: { en: 'Ayushman Bharat PM-JAY', te: 'ఆయుష్మాన్ భారత్ PM-JAY' },
    benefit: { en: '₹5 lakh hospital cover per family per year', te: 'కుటుంబానికి ఏటా ₹5 లక్షల ఆసుపత్రి కవర్' },
    weight: 5,
    // Official: families on the SECC 2011 / state beneficiary lists, OR anyone aged 70+ regardless of
    // income (Vay Vandana, Oct 2024). In AP and Telangana the white ration card is the state's list.
    eligibleWhen: [[{ node: 'rationCard', in: ['AAY_BPL'] }], [{ node: 'ageBand', in: ['70', '71+'] }]],
    note: {
      en: 'Check that the family is on the PM-JAY list at a CSC, Arogyamitra desk or beneficiary.nha.gov.in. Age 70+ is covered whatever the income. Bring Aadhaar for e-KYC.',
      te: 'కుటుంబం PM-JAY జాబితాలో ఉందో CSC, ఆరోగ్యమిత్ర లేదా beneficiary.nha.gov.in లో చూడండి. 70 ఏళ్లు పైబడినవారికి ఆదాయంతో సంబంధం లేకుండా వర్తిస్తుంది. e-KYC కోసం ఆధార్ తీసుకెళ్ళండి.',
    },
    documents: ['Aadhaar', 'Ration card', 'Ayushman card'],
    source: 'https://www.nha.gov.in/img/resources/English_FAQs_related_to_the_benefits_for_senior_citizens.pdf',
    verified: true,
  },
  {
    id: 'PMAYG',
    name: { en: 'PM Awas Yojana – Gramin', te: 'PM ఆవాస్ యోజన – గ్రామీణ్' },
    benefit: { en: 'Help to build a pucca house', te: 'పక్కా ఇల్లు కట్టడానికి సహాయం' },
    weight: 4,
    eligibleWhen: [
      [
        { node: 'houseType', in: ['KUTCHA', 'NONE'] },
        { node: 'taxPayer', in: ['no'] },
      ],
    ],
    note: {
      en: 'Final list comes from the Awaas+ survey. Not eligible if a member has a government job, family income is over ₹15,000 a month, or the family has over 2.5 acres of irrigated land.',
      te: 'తుది జాబితా Awaas+ సర్వే ద్వారా వస్తుంది. కుటుంబంలో ప్రభుత్వ ఉద్యోగి ఉంటే, నెల ఆదాయం ₹15,000 మించితే, లేదా 2.5 ఎకరాలకు పైగా సాగునీటి భూమి ఉంటే అర్హత లేదు.',
    },
    documents: ['Aadhaar', 'Bank passbook', 'Job card (MGNREGA)'],
    source: 'https://static.pib.gov.in/WriteReadData/specificdocs/documents/2024/nov/doc20241119437801.pdf',
    verified: true,
  },
  {
    id: 'PMFBY',
    name: { en: 'PM Fasal Bima Yojana', te: 'PM ఫసల్ బీమా యోజన' },
    benefit: { en: 'Crop loss insurance at low premium', te: 'తక్కువ ప్రీమియంతో పంట నష్ట బీమా' },
    weight: 3,
    eligibleWhen: [[{ node: 'occupation', in: ['farmer'] }]],
    note: {
      en: 'Only for crops and areas notified this season. Tenant farmers and sharecroppers can join with a tenancy agreement or the landowner’s consent. Enrol before the season’s cut-off date.',
      te: 'ఈ సీజన్‌లో నోటిఫై చేసిన పంటలు, ప్రాంతాలకే వర్తిస్తుంది. కౌలు రైతులు కౌలు ఒప్పందం లేదా భూయజమాని అనుమతితో చేరవచ్చు. చివరి తేదీ లోపు నమోదు చేయండి.',
    },
    documents: ['Aadhaar', 'Land record or tenancy proof', 'Sowing certificate', 'Bank passbook'],
    source: 'https://myscheme.gov.in/schemes/pmfby',
    verified: true,
  },
  {
    id: 'KCC',
    name: { en: 'Kisan Credit Card', te: 'కిసాన్ క్రెడిట్ కార్డు' },
    benefit: { en: 'Low-interest farm and animal-care loans', te: 'తక్కువ వడ్డీకి వ్యవసాయ / పశుపోషణ రుణం' },
    weight: 2.5,
    // RBI: owner cultivators, tenant farmers, oral lessees, sharecroppers, and animal husbandry farmers.
    eligibleWhen: [
      [{ node: 'occupation', in: ['farmer'] }],
      [{ node: 'livestock', in: ['few', 'many'] }],
    ],
    note: {
      en: 'You can apply at any bank. The bank decides the loan amount. Tenant farmers and animal keepers are included.',
      te: 'ఏ బ్యాంకులోనైనా దరఖాస్తు చేయవచ్చు. రుణ మొత్తం బ్యాంకు నిర్ణయిస్తుంది. కౌలు రైతులు, పశుపోషకులు కూడా అర్హులు.',
    },
    documents: ['Aadhaar', 'Land record or livestock proof', 'Bank passbook'],
    source: 'https://www.rbi.org.in/scripts/BS_ViewMasDirections.aspx?id=13522',
    verified: true,
  },
  {
    id: 'PMSBY',
    name: { en: 'PM Suraksha Bima Yojana', te: 'PM సురక్ష బీమా యోజన' },
    benefit: { en: '₹2 lakh accident cover for ₹20 a year', te: 'ఏటా ₹20కి ₹2 లక్షల ప్రమాద బీమా' },
    weight: 2,
    eligibleWhen: [
      [
        { node: 'ageBand', in: ['18-40', '41-50', '51-69', '70'] },
        { node: 'bankAccount', in: ['yes'] },
      ],
    ],
    note: {
      en: 'Join at your bank or post office. The premium is taken from the account every year (cover runs 1 June to 31 May), so keep enough balance.',
      te: 'మీ బ్యాంకు లేదా పోస్టాఫీసులో చేరండి. ప్రతి సంవత్సరం ఖాతా నుండి ప్రీమియం తీసుకుంటారు (కవర్ జూన్ 1 – మే 31), కాబట్టి ఖాతాలో డబ్బు ఉంచండి.',
    },
    documents: ['Death certificate or disability certificate', 'FIR / accident report', 'Bank passbook'],
    source: 'https://www.jansuraksha.gov.in',
    verified: true,
  },
  {
    id: 'PMJJBY',
    name: { en: 'PM Jeevan Jyoti Bima Yojana', te: 'PM జీవన్ జ్యోతి బీమా యోజన' },
    benefit: { en: '₹2 lakh life cover for ₹436 a year', te: 'ఏటా ₹436కి ₹2 లక్షల జీవిత బీమా' },
    weight: 2,
    eligibleWhen: [
      [
        { node: 'ageBand', in: ['18-40', '41-50'] },
        { node: 'bankAccount', in: ['yes'] },
      ],
    ],
    note: {
      en: 'Join between 18 and 50; cover continues to 55 if renewed every year. The premium is taken from the account each year.',
      te: '18 నుండి 50 ఏళ్ల మధ్య చేరాలి; ఏటా పునరుద్ధరిస్తే 55 వరకు కవర్ ఉంటుంది. ప్రీమియం ఏటా ఖాతా నుండి తీసుకుంటారు.',
    },
    documents: ['Death certificate', 'Claim form', 'Nominee bank details'],
    source: 'https://financialservices.gov.in/pmjjby',
    verified: true,
  },
  {
    id: 'LIVESTOCK',
    name: { en: 'Livestock insurance', te: 'పశువుల బీమా' },
    benefit: { en: 'Pays if an insured animal dies', te: 'బీమా చేసిన పశువు చనిపోతే డబ్బు వస్తుంది' },
    weight: 1.5,
    eligibleWhen: [[{ node: 'livestock', in: ['few', 'many'] }]],
    note: {
      en: 'Ask the government vet or animal husbandry office. Each animal gets an ear tag: no tag, no claim. The premium subsidy differs by state.',
      te: 'ప్రభుత్వ పశువైద్యుడు లేదా పశుసంవర్ధక కార్యాలయంలో అడగండి. ప్రతి పశువుకు చెవి ట్యాగ్ వేస్తారు: ట్యాగ్ లేకుంటే క్లెయిమ్ రాదు. ప్రీమియం సబ్సిడీ రాష్ట్రాన్ని బట్టి మారుతుంది.',
    },
    documents: ['Ear tag photo', 'Veterinary certificate', 'Post-mortem report'],
    source: 'https://vikaspedia.in/agriculture/agri-insurance/livestock-insurance',
    verified: true,
  },
  {
    id: 'APY',
    name: { en: 'Atal Pension Yojana', te: 'అటల్ పెన్షన్ యోజన' },
    benefit: { en: '₹1,000–5,000 monthly pension after 60', te: '60 తర్వాత నెలకు ₹1,000–5,000 పెన్షన్' },
    weight: 1.5,
    eligibleWhen: [
      [
        { node: 'ageBand', in: ['18-40'] },
        { node: 'bankAccount', in: ['yes'] },
        { node: 'taxPayer', in: ['no'] },
      ],
    ],
    note: {
      en: 'Income-tax payers cannot join (since 1 Oct 2022). The earlier you join, the smaller the monthly contribution.',
      te: 'ఆదాయపు పన్ను కట్టేవారు చేరలేరు (1 అక్టోబర్ 2022 నుండి). ఎంత త్వరగా చేరితే నెలవారీ చందా అంత తక్కువ.',
    },
    documents: ['Aadhaar', 'Bank passbook'],
    source: 'https://pfrda.org.in/web/pfrda/schemes/atal-pension-yojana-apy',
    verified: true,
  },
]
