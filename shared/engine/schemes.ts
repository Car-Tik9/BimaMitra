/**
 * Scheme eligibility rules (data only). Written once and used by BOTH the rules evaluator and
 * the Bayesian network, so the two can never disagree.
 *
 * `eligibleWhen` is OR-of-ANDs: the family is eligible if every condition in ANY one group holds.
 *
 * ⚠️ verified: false = simplified for the demo. Check each rule against the official source
 * before showing it to real families.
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
  documents: readonly string[]
  source: string
  verified: boolean
}

const WORKING_AGE_UP_TO_70 = ['18-40', '41-50', '51-70']

export const SCHEMES: readonly Scheme[] = [
  {
    id: 'PMJAY',
    name: { en: 'Ayushman Bharat PM-JAY', te: 'ఆయుష్మాన్ భారత్ PM-JAY' },
    benefit: { en: '₹5 lakh hospital cover per family per year', te: 'కుటుంబానికి ఏటా ₹5 లక్షల ఆసుపత్రి కవర్' },
    weight: 5,
    // Real eligibility uses the SECC list; a white (BPL/AAY) ration card is the demo proxy. 70+ added in 2024.
    eligibleWhen: [[{ node: 'rationCard', in: ['AAY_BPL'] }], [{ node: 'ageBand', in: ['71+'] }]],
    documents: ['Aadhaar', 'Ration card', 'Ayushman card'],
    source: 'https://pmjay.gov.in',
    verified: false,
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
    documents: ['Aadhaar', 'Bank passbook', 'Job card (MGNREGA)'],
    source: 'https://pmayg.nic.in',
    verified: false,
  },
  {
    id: 'PMFBY',
    name: { en: 'PM Fasal Bima Yojana', te: 'PM ఫసల్ బీమా యోజన' },
    benefit: { en: 'Crop loss insurance at low premium', te: 'తక్కువ ప్రీమియంతో పంట నష్ట బీమా' },
    weight: 3,
    // Owner and tenant farmers growing notified crops in notified areas.
    eligibleWhen: [[{ node: 'occupation', in: ['farmer'] }]],
    documents: ['Aadhaar', 'Land record or tenancy proof', 'Sowing certificate', 'Bank passbook'],
    source: 'https://pmfby.gov.in',
    verified: false,
  },
  {
    id: 'KCC',
    name: { en: 'Kisan Credit Card', te: 'కిసాన్ క్రెడిట్ కార్డు' },
    benefit: { en: 'Low-interest farm and animal-care loans', te: 'తక్కువ వడ్డీకి వ్యవసాయ / పశుపోషణ రుణం' },
    weight: 2.5,
    eligibleWhen: [
      [{ node: 'occupation', in: ['farmer'] }],
      [{ node: 'livestock', in: ['few', 'many'] }],
    ],
    documents: ['Aadhaar', 'Land record or livestock proof', 'Bank passbook'],
    source: 'https://www.myscheme.gov.in',
    verified: false,
  },
  {
    id: 'PMSBY',
    name: { en: 'PM Suraksha Bima Yojana', te: 'PM సురక్ష బీమా యోజన' },
    benefit: { en: '₹2 lakh accident cover for about ₹20 a year', te: 'ఏటా సుమారు ₹20కి ₹2 లక్షల ప్రమాద బీమా' },
    weight: 2,
    eligibleWhen: [
      [
        { node: 'ageBand', in: WORKING_AGE_UP_TO_70 },
        { node: 'bankAccount', in: ['yes'] },
      ],
    ],
    documents: ['Death certificate or disability certificate', 'FIR / accident report', 'Bank passbook'],
    source: 'https://www.jansuraksha.gov.in',
    verified: false,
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
    documents: ['Death certificate', 'Claim form', 'Nominee bank details'],
    source: 'https://www.jansuraksha.gov.in',
    verified: false,
  },
  {
    id: 'LIVESTOCK',
    name: { en: 'Livestock insurance', te: 'పశువుల బీమా' },
    benefit: { en: 'Pays if an insured animal dies', te: 'బీమా చేసిన పశువు చనిపోతే డబ్బు వస్తుంది' },
    weight: 1.5,
    eligibleWhen: [[{ node: 'livestock', in: ['few', 'many'] }]],
    documents: ['Ear tag photo', 'Veterinary certificate', 'Post-mortem report'],
    source: 'https://www.myscheme.gov.in',
    verified: false,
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
    documents: ['Aadhaar', 'Bank passbook'],
    source: 'https://www.jansuraksha.gov.in',
    verified: false,
  },
]
