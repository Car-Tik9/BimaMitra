/**
 * Bayesian network: structure and probability tables (data only, no logic).
 *
 * Probabilities are EXPERT ESTIMATES for a rural Andhra Pradesh / Telangana household,
 * to be replaced with numbers learned from Trust and claims data. No table may contain 0,
 * so any combination of answers stays possible.
 *
 *   econ (hidden) ──► occupation
 *     │  │  │  │          │
 *     ▼  ▼  ▼  ▼          ▼
 *  rationCard houseType taxPayer land livestock     ageBand   bankAccount
 */
import type { FactKey, Text } from './contracts.ts'

export type NodeId =
  | 'econ'
  | 'occupation'
  | 'rationCard'
  | 'houseType'
  | 'taxPayer'
  | 'land'
  | 'livestock'
  | 'ageBand'
  | 'bankAccount'

export type NodeDef = {
  id: NodeId
  states: readonly string[]
  parents: readonly NodeId[]
  /** Key: parent states joined by '|' ('' for a root). Value: probability of each state, in order. */
  cpt: Record<string, readonly number[]>
  /** The profile fact this node is asked through. Hidden nodes have none. */
  fact?: FactKey
  label: Text
  stateLabels?: Record<string, Text>
}

const ECON = ['poor', 'low', 'middle'] as const
const OCCUPATION = ['farmer', 'agri_labour', 'livestock_keeper', 'daily_wage', 'salaried'] as const

/** Builds a table for a node with two parents from a function. */
function table2(a: readonly string[], b: readonly string[], row: (x: string, y: string) => number[]) {
  const cpt: Record<string, number[]> = {}
  for (const x of a) for (const y of b) cpt[`${x}|${y}`] = row(x, y)
  return cpt
}

// Topological order: every parent comes before its children.
export const NODES: readonly NodeDef[] = [
  {
    id: 'econ',
    states: ECON,
    parents: [],
    cpt: { '': [0.35, 0.45, 0.2] },
    label: { en: 'Economic situation (hidden)', te: 'ఆర్థిక స్థితి' },
  },
  {
    id: 'occupation',
    states: OCCUPATION,
    parents: ['econ'],
    cpt: {
      poor: [0.25, 0.35, 0.1, 0.25, 0.05],
      low: [0.4, 0.2, 0.1, 0.2, 0.1],
      middle: [0.4, 0.05, 0.05, 0.1, 0.4],
    },
    fact: 'occupation',
    label: { en: 'Work of the main earner', te: 'సంపాదించే వ్యక్తి పని' },
    stateLabels: {
      farmer: { en: 'Farmer (own or tenant)', te: 'రైతు (సొంత లేదా కౌలు)' },
      agri_labour: { en: 'Farm labourer', te: 'వ్యవసాయ కూలీ' },
      livestock_keeper: { en: 'Livestock / dairy', te: 'పశుపోషణ / పాడి' },
      daily_wage: { en: 'Daily wage work', te: 'రోజువారీ కూలీ పని' },
      salaried: { en: 'Salaried job', te: 'జీతం ఉద్యోగం' },
    },
  },
  {
    id: 'rationCard',
    states: ['AAY_BPL', 'APL', 'NONE'],
    parents: ['econ'],
    cpt: { poor: [0.75, 0.1, 0.15], low: [0.4, 0.45, 0.15], middle: [0.05, 0.8, 0.15] },
    fact: 'rationCard',
    label: { en: 'Ration card', te: 'రేషన్ కార్డు' },
    stateLabels: {
      AAY_BPL: { en: 'White card (BPL / AAY)', te: 'తెల్ల రేషన్ కార్డు (BPL / AAY)' },
      APL: { en: 'Other card (APL)', te: 'ఇతర కార్డు (APL)' },
      NONE: { en: 'No ration card', te: 'రేషన్ కార్డు లేదు' },
    },
  },
  {
    id: 'houseType',
    states: ['KUTCHA', 'PUCCA', 'NONE'],
    parents: ['econ'],
    cpt: { poor: [0.55, 0.35, 0.1], low: [0.3, 0.67, 0.03], middle: [0.05, 0.94, 0.01] },
    fact: 'houseType',
    label: { en: 'House', te: 'ఇల్లు' },
    stateLabels: {
      KUTCHA: { en: 'Kutcha house (mud / thatch)', te: 'కచ్చా ఇల్లు (మట్టి / పూరి)' },
      PUCCA: { en: 'Pucca house (brick / concrete)', te: 'పక్కా ఇల్లు' },
      NONE: { en: 'No house of our own', te: 'సొంత ఇల్లు లేదు' },
    },
  },
  {
    id: 'taxPayer',
    states: ['yes', 'no'],
    parents: ['econ', 'occupation'],
    cpt: table2(ECON, OCCUPATION, (econ, occ) => {
      const yes =
        econ === 'middle' ? (occ === 'salaried' ? 0.6 : 0.15) : econ === 'low' ? (occ === 'salaried' ? 0.15 : 0.03) : 0.01
      return [yes, 1 - yes]
    }),
    fact: 'taxPayer',
    label: { en: 'Pays income tax', te: 'ఆదాయపు పన్ను కడతారు' },
  },
  {
    id: 'land',
    states: ['none', 'lt1', '1to2', 'gt2'],
    parents: ['econ', 'occupation'],
    cpt: table2(ECON, OCCUPATION, (econ, occ) => {
      const rows: Record<string, Record<string, number[]>> = {
        farmer: { poor: [0.15, 0.55, 0.25, 0.05], low: [0.05, 0.4, 0.35, 0.2], middle: [0.02, 0.18, 0.35, 0.45] },
        agri_labour: { poor: [0.8, 0.16, 0.03, 0.01], low: [0.7, 0.22, 0.06, 0.02], middle: [0.6, 0.25, 0.1, 0.05] },
        livestock_keeper: { poor: [0.5, 0.35, 0.12, 0.03], low: [0.35, 0.4, 0.18, 0.07], middle: [0.2, 0.35, 0.25, 0.2] },
        daily_wage: { poor: [0.85, 0.12, 0.02, 0.01], low: [0.75, 0.18, 0.05, 0.02], middle: [0.65, 0.2, 0.1, 0.05] },
        salaried: { poor: [0.8, 0.15, 0.04, 0.01], low: [0.6, 0.25, 0.1, 0.05], middle: [0.5, 0.25, 0.15, 0.1] },
      }
      return rows[occ][econ]
    }),
    fact: 'landAcres',
    label: { en: 'Land owned', te: 'సొంత భూమి' },
    stateLabels: {
      none: { en: 'No land', te: 'భూమి లేదు' },
      lt1: { en: 'Less than 1 acre', te: '1 ఎకరం కంటే తక్కువ' },
      '1to2': { en: '1 to 2 acres', te: '1 నుండి 2 ఎకరాలు' },
      gt2: { en: 'More than 2 acres', te: '2 ఎకరాల కంటే ఎక్కువ' },
    },
  },
  {
    id: 'livestock',
    states: ['none', 'few', 'many'],
    parents: ['occupation'],
    cpt: {
      farmer: [0.35, 0.45, 0.2],
      agri_labour: [0.6, 0.33, 0.07],
      livestock_keeper: [0.02, 0.38, 0.6],
      daily_wage: [0.7, 0.25, 0.05],
      salaried: [0.75, 0.2, 0.05],
    },
    fact: 'livestockCount',
    label: { en: 'Cattle / buffalo / goats', te: 'పశువులు (ఆవులు, గేదెలు, మేకలు)' },
    stateLabels: {
      none: { en: 'None', te: 'లేవు' },
      few: { en: '1 or 2', te: '1 లేదా 2' },
      many: { en: '3 or more', te: '3 లేదా ఎక్కువ' },
    },
  },
  {
    id: 'ageBand',
    states: ['18-40', '41-50', '51-69', '70', '71+'],
    parents: [],
    cpt: { '': [0.5, 0.22, 0.22, 0.01, 0.05] },
    fact: 'age',
    label: { en: 'Age of the main earner', te: 'సంపాదించే వ్యక్తి వయసు' },
    stateLabels: {
      '18-40': { en: '18 to 40', te: '18 నుండి 40' },
      '41-50': { en: '41 to 50', te: '41 నుండి 50' },
      '51-69': { en: '51 to 69', te: '51 నుండి 69' },
      '70': { en: '70', te: '70' },
      '71+': { en: 'Over 70', te: '70 పైన' },
    },
  },
  {
    id: 'bankAccount',
    states: ['yes', 'no'],
    parents: ['econ'],
    cpt: { poor: [0.8, 0.2], low: [0.88, 0.12], middle: [0.97, 0.03] },
    fact: 'bankAccount',
    label: { en: 'Bank or post office account', te: 'బ్యాంకు / పోస్టాఫీసు ఖాతా' },
  },
]

export const NODE_BY_ID = Object.fromEntries(NODES.map((n) => [n.id, n])) as Record<NodeId, NodeDef>
export const NODE_BY_FACT = Object.fromEntries(NODES.filter((n) => n.fact).map((n) => [n.fact, n])) as Record<
  FactKey,
  NodeDef
>
