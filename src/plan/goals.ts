/**
 * Life goals and the family calendar ("I want to buy a tractor").
 *
 * For each goal: what it may cost, which government support can help (with the official source and
 * what the family must still confirm), a money plan (subsidy + loan + own savings → save ₹X a month),
 * the steps month by month, and the papers to collect. The calendar adds the farming year, insurance
 * deadlines and the renewal dates of saved policies.
 *
 * Facts checked 10 Dec 2026:
 *  - RBI circular RBI/2024-25/96 (6 Dec 2024, in force 1 Jan 2025): farm loans up to ₹2 lakh per
 *    borrower need no collateral and no margin money.
 *  - SMAM (Sub-Mission on Agricultural Mechanization), run by the states with 60:40 central funding.
 *    Andhra Pradesh: individual small and marginal farmers get 50% (state budget 2025-26); one member
 *    per family; 2024-25 beneficiaries cannot apply again. The maximum amount depends on the state and
 *    the tractor size, so the plan never assumes a subsidy amount: the family enters it once the
 *    agriculture officer confirms it.
 *  - PMKSY Per Drop More Crop: 55% for small and marginal farmers, 45% for others, up to 5 ha, within
 *    the government unit cost; states may add a top-up (AP: APMIP, Telangana: TGMIP).
 *  - PMFBY enrolment: usually by 31 July (kharif) and 31 December (rabi); each state fixes the date.
 *  - PMSBY ₹20 and PMJJBY ₹436 a year, cover 1 June–31 May, premium debited from the account (schemes.ts).
 *  - PMAY-G ₹1.20 lakh in plain areas (knowledge.ts).
 * Prices are rough guides only and can be edited.
 */
import type { Facts, LifePlan } from '@engine/contracts.ts'

export type L3 = { en: string; te: string; hi: string }
export type GoalKind = 'tractor' | 'drip' | 'house' | 'health' | 'pension' | 'custom'

export type Goal = {
  id: string
  kind: GoalKind
  /** For "something else". */
  title?: string
  /** 'YYYY-MM' the family wants it by. */
  target: string
}

/** How well a scheme fits this family, from their answers (and the engine's scheme check). */
export type Fit = 'yes' | 'must' | 'maybe' | 'have' | 'no'
export type Help = {
  id: string
  kind: 'subsidy' | 'loan' | 'insurance' | 'scheme'
  title: L3
  /** What the family gets. */
  benefit: L3
  /** Who can get it. */
  who: L3
  /** How and where to apply. */
  how: L3
  fit: Fit
  /** Why this fit, from their answers. */
  fitReason?: L3
  source: string
}
export type Step = { month: string; text: L3 }
export type GoalPlan = {
  goal: Goal
  name: L3
  /** Schemes, subsidies, loans and insurance for this goal, best fit first. */
  help: Help[]
  steps: Step[]
  papers: L3[]
  warnings: L3[]
}

export type CalendarKind = 'goal' | 'insurance' | 'farm' | 'renewal'
export type CalendarEntry = { date: string; kind: CalendarKind; title: L3; detail?: L3; goalId?: string }

type FactValues = Partial<Facts>
const L = (en: string, te: string, hi: string): L3 => ({ en, te, hi })
export const pick = (text: L3, lang: string) => (lang === 'te' ? text.te : lang === 'hi' ? text.hi : text.en)

/* ---------- dates ---------- */

export function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return monthKey(d)
}

/** Whole months from `from` to `to` (both 'YYYY-MM'); at least 1. */
export function monthsBetween(from: string, to: string): number {
  const [fy, fm] = from.split('-').map(Number)
  const [ty, tm] = to.split('-').map(Number)
  return Math.max(1, (ty - fy) * 12 + (tm - fm))
}

/** Small and marginal farmer: up to 2 hectares (about 4.94 acres). */
export function isSmallFarmer(facts: FactValues): boolean | null {
  if (facts.landAcres == null) return null
  return facts.landAcres > 0 && facts.landAcres <= 4.94
}

const isFarmer = (facts: FactValues) => facts.occupation === 'farmer' || (facts.landAcres ?? 0) > 0

/* ---------- the goals ---------- */

export const GOAL_NAMES: Record<GoalKind, L3> = {
  tractor: L('Buy a tractor', 'ట్రాక్టర్ కొనడం', 'ट्रैक्टर खरीदना'),
  drip: L('Drip irrigation', 'డ్రిప్ సాగునీరు', 'ड्रिप सिंचाई'),
  house: L('Build a pucca house', 'పక్కా ఇల్లు కట్టడం', 'पक्का घर बनाना'),
  health: L('Be ready for a health emergency', 'ఆరోగ్య అత్యవసరానికి సిద్ధం', 'बीमारी के लिए तैयार रहना'),
  pension: L('Pension for old age', 'వృద్ధాప్యానికి పెన్షన్', 'बुढ़ापे के लिए पेंशन'),
  custom: L('Something else', 'ఇంకేదైనా', 'कुछ और'),
}

/** "I want to buy a tractor", "ట్రాక్టర్ కొనాలి", "ट्रैक्टर खरीदना है" → tractor. */
export function detectGoal(text: string): GoalKind | null {
  const q = text.toLowerCase()
  if (/tractor|ట్రాక్టర్|ट्रैक्टर/.test(q)) return 'tractor'
  if (/\bdrip\b|sprinkler|micro.?irrigation|డ్రిప్|స్ప్రింక్లర్|ड्रिप|स्प्रिंकलर/.test(q)) return 'drip'
  if (/(build|construct|new|pucca|own).{0,20}(house|home)|ఇల్లు కట్ట|పక్కా ఇల్లు|घर बना|पक्का घर/.test(q)) return 'house'
  if (/pension|old age|retire|పెన్షన్|వృద్ధాప్య|पेंशन|बुढ़ापे/.test(q)) return 'pension'
  if (/(save|savings|money|ready).{0,25}(hospital|illness|medical|emergency)|emergency fund|ఆసుపత్రి ఖర్చు|इलाज के लिए/.test(q)) return 'health'
  return null
}

export function newGoal(kind: GoalKind, today: Date, options: { title?: string; months?: number } = {}): Goal {
  const months = options.months ?? (kind === 'tractor' ? 12 : kind === 'house' ? 18 : kind === 'pension' ? 12 : 6)
  return { id: `${kind}-${today.getTime().toString(36)}`, kind, title: options.title, target: addMonths(monthKey(today), months) }
}

const SOURCES = {
  rbi: 'https://website.rbi.org.in/web/rbi/-/notifications/credit-flow-to-agriculture-collateral-free-agricultural-loans',
  smam: 'https://www.myscheme.gov.in/schemes/smam',
  pmksy: 'https://pmksy.gov.in',
  pmayg: 'https://pmayg.nic.in',
  pmjay: 'https://beneficiary.nha.gov.in',
  apy: 'https://www.npscra.nsdl.co.in/scheme-details.php',
  pmfby: 'https://pmfby.gov.in',
  jansuraksha: 'https://www.jansuraksha.gov.in',
  parivahan: 'https://parivahan.gov.in',
}

/** The engine's check for one of our 8 schemes, as a fit. */
function engineFit(lifePlan: LifePlan | null, id: string): { fit: Fit; fitReason?: L3 } {
  const s = lifePlan?.schemes.find((x) => x.schemeId === id)
  if (!s) return { fit: 'maybe' }
  // The engine writes its reasons in English and Telugu; Hindi shows the English.
  const fitReason = { ...s.reason, hi: s.reason.en }
  if (s.status === 'ENROLLED') return { fit: 'have', fitReason }
  if (s.status === 'ELIGIBLE') return { fit: 'yes', fitReason }
  if (s.status === 'NOT') return { fit: 'no', fitReason }
  return { fit: 'maybe', fitReason }
}

const FARM_LOAN = (facts: FactValues): Help => ({
  id: 'farm-loan',
  kind: 'loan',
  title: L('Farm loan without collateral', 'హామీ లేని వ్యవసాయ రుణం', 'बिना गिरवी खेती लोन'),
  benefit: L('Up to ₹2 lakh with no collateral and no margin money.', '₹2 లక్షల వరకు హామీ, మార్జిన్ డబ్బు లేకుండా.', '₹2 लाख तक, बिना गिरवी और बिना मार्जिन मनी।'),
  who: L('Farmers and people in allied work (dairy, poultry…). Above ₹2 lakh the bank may ask for security.', 'రైతులు, అనుబంధ పనుల వారు (పాడి, కోళ్లు…). ₹2 లక్షలకు మించితే బ్యాంకు హామీ అడగవచ్చు.', 'किसान और जुड़े काम वाले (डेयरी, मुर्गी पालन…)। ₹2 लाख से ज़्यादा पर बैंक गारंटी माँग सकता है।'),
  how: L('Ask your bank branch (RBI rule from 1 January 2025). The bank decides the loan and the interest.', 'మీ బ్యాంకు శాఖలో అడగండి (RBI నియమం, 1 జనవరి 2025 నుండి). రుణం, వడ్డీ బ్యాంకే నిర్ణయిస్తుంది.', 'अपनी बैंक शाखा में पूछें (RBI नियम, 1 जनवरी 2025 से)। लोन और ब्याज बैंक तय करता है।'),
  fit: isFarmer(facts) ? 'yes' : facts.occupation ? 'no' : 'maybe',
  source: SOURCES.rbi,
})

const PMSBY_HELP = (lifePlan: LifePlan | null, why: L3): Help => {
  const checked = engineFit(lifePlan, 'PMSBY')
  return {
  id: 'pmsby',
  kind: 'insurance',
  title: L('PMSBY accident cover', 'PMSBY ప్రమాద బీమా', 'PMSBY दुर्घटना बीमा'),
  benefit: L('₹2 lakh for accidental death or total disability, for ₹20 a year.', 'ప్రమాద మరణం లేదా పూర్తి వైకల్యానికి ₹2 లక్షలు, ఏడాదికి ₹20.', 'दुर्घटना में मृत्यु या पूरी विकलांगता पर ₹2 लाख, साल का ₹20।'),
  who: L('Age 18 to 70 with a bank or post office account.', '18–70 ఏళ్లు, బ్యాంకు లేదా పోస్టాఫీసు ఖాతా ఉన్నవారు.', '18 से 70 साल, बैंक या डाकघर खाता वाले।'),
  how: L('Join at your bank or post office; ₹20 is taken from the account every year.', 'మీ బ్యాంకు లేదా పోస్టాఫీసులో చేరండి; ఏటా ఖాతా నుండి ₹20 తీసుకుంటారు.', 'अपने बैंक या डाकघर में जुड़ें; हर साल खाते से ₹20 कटते हैं।'),
  fit: checked.fit,
  fitReason: checked.fit === 'maybe' ? why : checked.fitReason,
  source: SOURCES.jansuraksha,
  }
}

export function planGoal(goal: Goal, facts: FactValues, lifePlan: LifePlan | null, today: Date): GoalPlan {
  const now = monthKey(today)
  const months = monthsBetween(now, goal.target)
  const small = isSmallFarmer(facts)
  const name = goal.kind === 'custom' && goal.title ? L(goal.title, goal.title, goal.title) : GOAL_NAMES[goal.kind]
  const at = (n: number) => addMonths(now, Math.min(n, months))
  const before = (n: number) => addMonths(goal.target, -n)
  const order: Record<Fit, number> = { yes: 0, must: 1, have: 2, maybe: 3, no: 4 }
  const sorted = (help: Help[]) => [...help].sort((a, b) => order[a.fit] - order[b.fit])
  const noLand = !isFarmer(facts) && facts.occupation != null

  switch (goal.kind) {
    case 'tractor': {
      const help: Help[] = [
        {
          id: 'smam',
          kind: 'subsidy',
          title: L('Tractor subsidy (SMAM)', 'ట్రాక్టర్ సబ్సిడీ (SMAM)', 'ट्रैक्टर सब्सिडी (SMAM)'),
          benefit:
            small === false
              ? L('Part of the tractor price, at a lower rate than for small farmers. The state sets the % and the maximum amount for each tractor size.', 'ట్రాక్టర్ ధరలో కొంత భాగం, చిన్న రైతుల కంటే తక్కువ శాతం. శాతం, గరిష్ఠ మొత్తం ట్రాక్టర్ పరిమాణాన్ని బట్టి రాష్ట్రం నిర్ణయిస్తుంది.', 'ट्रैक्टर के दाम का हिस्सा, छोटे किसानों से कम दर पर। प्रतिशत और अधिकतम राशि ट्रैक्टर के आकार के हिसाब से राज्य तय करता है।')
              : L('In Andhra Pradesh, up to 50% of the price for small and marginal farmers, up to the maximum the state sets for each tractor size.', 'ఆంధ్రప్రదేశ్‌లో చిన్న, సన్నకారు రైతులకు ధరలో 50% వరకు, ట్రాక్టర్ పరిమాణాన్ని బట్టి రాష్ట్రం నిర్ణయించిన గరిష్ఠ మొత్తం వరకు.', 'आंध्र प्रदेश में छोटे और सीमांत किसानों को दाम का 50% तक, ट्रैक्टर के आकार के हिसाब से राज्य की तय अधिकतम राशि तक।'),
          who: L('Farmers with land records. One member per family; farmers who got it in 2024-25 cannot apply again.', 'భూమి రికార్డులు ఉన్న రైతులు. కుటుంబంలో ఒక్కరే; 2024-25లో పొందిన వారు మళ్ళీ దరఖాస్తు చేయలేరు.', 'ज़मीन के रिकॉर्ड वाले किसान। परिवार से एक सदस्य; 2024-25 में लाभ पा चुके दोबारा आवेदन नहीं कर सकते।'),
          how: L('Apply at your Rythu Seva Kendra or mandal agriculture office when the state opens applications; selected farmers get an SMS. Buy from an approved dealer only after the approval letter.', 'రాష్ట్రం దరఖాస్తులు తెరిచినప్పుడు రైతు సేవా కేంద్రం లేదా మండల వ్యవసాయ కార్యాలయంలో దరఖాస్తు చేయండి; ఎంపికైతే SMS వస్తుంది. అనుమతి లేఖ వచ్చాకే అనుమతి పొందిన డీలర్ దగ్గర కొనండి.', 'राज्य आवेदन खोले तब कृषि केंद्र या मंडल कृषि कार्यालय में आवेदन करें; चुने जाने पर SMS आता है। मंज़ूरी पत्र के बाद ही मान्य डीलर से खरीदें।'),
          fit: noLand ? 'no' : isFarmer(facts) ? 'yes' : 'maybe',
          fitReason: noLand
            ? L('Your answers show no farm land.', 'మీ సమాధానాల్లో వ్యవసాయ భూమి లేదు.', 'आपके जवाबों में खेती की ज़मीन नहीं है।')
            : facts.landAcres
              ? L(`You farm ${facts.landAcres} acres.`, `మీరు ${facts.landAcres} ఎకరాలు సాగు చేస్తారు.`, `आप ${facts.landAcres} एकड़ पर खेती करते हैं।`)
              : undefined,
          source: SOURCES.smam,
        },
        {
          id: 'chc',
          kind: 'scheme',
          title: L('Hire a tractor (Custom Hiring Centre)', 'ట్రాక్టర్ అద్దెకు (కస్టమ్ హైరింగ్ సెంటర్)', 'किराये पर ट्रैक्टर (कस्टम हायरिंग सेंटर)'),
          benefit: L('Hire a tractor and machines by the day, without buying. A group of farmers can also start a hiring centre with a 40% subsidy (SMAM).', 'కొనకుండా రోజువారీగా ట్రాక్టర్, యంత్రాలు అద్దెకు తీసుకోండి. రైతుల బృందం 40% సబ్సిడీతో (SMAM) హైరింగ్ సెంటర్ ప్రారంభించవచ్చు.', 'खरीदे बिना रोज़ के हिसाब से ट्रैक्टर और मशीनें किराये पर लें। किसानों का समूह 40% सब्सिडी (SMAM) से हायरिंग सेंटर भी खोल सकता है।'),
          who: L('Any farmer. Often cheaper than buying on small land.', 'ఏ రైతైనా. చిన్న భూమికి కొనడం కంటే తరచూ తక్కువ ఖర్చు.', 'कोई भी किसान। कम ज़मीन पर अक्सर खरीदने से सस्ता।'),
          how: L('Ask at your Rythu Seva Kendra for the nearest hiring centre and its rates.', 'దగ్గరి హైరింగ్ సెంటర్, దాని ధరల కోసం రైతు సేవా కేంద్రంలో అడగండి.', 'पास के हायरिंग सेंटर और उसके किराये के लिए कृषि केंद्र में पूछें।'),
          fit: (facts.landAcres ?? 99) < 5 ? 'yes' : 'maybe',
          fitReason: (facts.landAcres ?? 99) < 5 ? L('Good option for small land.', 'చిన్న భూమికి మంచి ఎంపిక.', 'कम ज़मीन के लिए अच्छा विकल्प।') : undefined,
          source: SOURCES.smam,
        },
        FARM_LOAN(facts),
        {
          id: 'motor',
          kind: 'insurance',
          title: L('Tractor insurance', 'ట్రాక్టర్ బీమా', 'ट्रैक्टर बीमा'),
          benefit: L('Third-party insurance is compulsory before the tractor goes on the road; a package policy also covers damage to the tractor.', 'ట్రాక్టర్ రోడ్డుపైకి రాకముందు థర్డ్ పార్టీ బీమా తప్పనిసరి; ప్యాకేజీ పాలసీ ట్రాక్టర్ నష్టాన్ని కూడా కవర్ చేస్తుంది.', 'ट्रैक्टर सड़क पर चलाने से पहले थर्ड-पार्टी बीमा ज़रूरी है; पैकेज पॉलिसी ट्रैक्टर के नुकसान को भी कवर करती है।'),
          who: L('Every tractor owner.', 'ప్రతి ట్రాక్టర్ యజమాని.', 'हर ट्रैक्टर मालिक।'),
          how: L('Take it with the purchase from the dealer or any insurer; add it in My Policies for renewal reminders.', 'డీలర్ దగ్గర కొనేటప్పుడు లేదా ఏ బీమా కంపెనీ నుండైనా తీసుకోండి; రీన్యూవల్ గుర్తుల కోసం నా పాలసీలలో చేర్చండి.', 'खरीदते समय डीलर से या किसी भी बीमा कंपनी से लें; नवीनीकरण की याद के लिए मेरी पॉलिसी में जोड़ें।'),
          fit: 'must',
          source: SOURCES.parivahan,
        },
        PMSBY_HELP(lifePlan, L('Working with farm machines carries accident risk.', 'వ్యవసాయ యంత్రాలతో పనిలో ప్రమాద అవకాశం ఉంది.', 'खेती की मशीनों के काम में दुर्घटना का खतरा है।')),
      ]
      const warnings: L3[] = []
      if (facts.landAcres == null)
        warnings.push(L('Tell us how much land you farm, to check the subsidy.', 'సబ్సిడీ చూడటానికి మీరు ఎంత భూమి సాగు చేస్తారో చెప్పండి.', 'सब्सिडी जाँचने के लिए बताएँ कि आप कितनी ज़मीन पर खेती करते हैं।'))
      return {
        goal,
        name,
        help: sorted(help),
        steps: [
          { month: at(0), text: L('Ask the agriculture officer (Rythu Seva Kendra / mandal office) when tractor subsidy applications open and the maximum subsidy for your tractor size.', 'ట్రాక్టర్ సబ్సిడీ దరఖాస్తులు ఎప్పుడు తెరుస్తారో, మీ ట్రాక్టర్ పరిమాణానికి గరిష్ఠ సబ్సిడీ ఎంతో వ్యవసాయ అధికారిని (రైతు సేవా కేంద్రం / మండల కార్యాలయం) అడగండి.', 'कृषि अधिकारी (कृषि केंद्र / मंडल कार्यालय) से पूछें कि ट्रैक्टर सब्सिडी के आवेदन कब खुलेंगे और आपके ट्रैक्टर के आकार की अधिकतम सब्सिडी कितनी है।') },
          { month: at(0), text: L('Collect papers: Aadhaar, land passbook, bank passbook, photo, caste certificate if any.', 'పత్రాలు సేకరించండి: ఆధార్, భూమి పాస్‌బుక్, బ్యాంక్ పాస్‌బుక్, ఫోటో, కుల ధృవీకరణ పత్రం ఉంటే.', 'कागज़ इकट्ठा करें: आधार, ज़मीन की पासबुक, बैंक पासबुक, फ़ोटो, जाति प्रमाण पत्र हो तो।') },
          { month: at(1), text: L('Visit your bank about a farm loan; up to ₹2 lakh needs no collateral.', 'వ్యవసాయ రుణం కోసం బ్యాంకుకు వెళ్లండి; ₹2 లక్షల వరకు హామీ అవసరం లేదు.', 'खेती लोन के लिए बैंक जाएँ; ₹2 लाख तक गिरवी की ज़रूरत नहीं।') },
          { month: before(1), text: L('Get a quote from an approved dealer. Buy only after the approval (sanction) letter: buying first usually means no subsidy.', 'అనుమతి పొందిన డీలర్ నుండి ధర తీసుకోండి. అనుమతి (మంజూరు) లేఖ వచ్చాకే కొనండి: ముందే కొంటే సాధారణంగా సబ్సిడీ రాదు.', 'मान्य डीलर से दाम लें। मंज़ूरी पत्र मिलने के बाद ही खरीदें: पहले खरीदने पर आमतौर पर सब्सिडी नहीं मिलती।') },
          { month: goal.target, text: L('Buy the tractor, register it and take insurance before using it on the road.', 'ట్రాక్టర్ కొని, రిజిస్టర్ చేసి, రోడ్డుపై వాడే ముందు బీమా తీసుకోండి.', 'ट्रैक्टर खरीदें, रजिस्टर कराएँ और सड़क पर चलाने से पहले बीमा लें।') },
        ],
        papers: [L('Aadhaar', 'ఆధార్', 'आधार'), L('Land passbook (pattadar) / land record', 'భూమి పాస్‌బుక్ (పట్టాదారు) / భూమి రికార్డు', 'ज़मीन की पासबुक (पट्टादार) / ज़मीन का रिकॉर्ड'), L('Bank passbook', 'బ్యాంక్ పాస్‌బుక్', 'बैंक पासबुक'), L('Passport photo', 'పాస్‌పోర్ట్ ఫోటో', 'पासपोर्ट फ़ोटो'), L('Caste certificate (SC/ST), if any', 'కుల ధృవీకరణ పత్రం (SC/ST), ఉంటే', 'जाति प्रमाण पत्र (SC/ST), हो तो')],
        warnings,
      }
    }

    case 'drip': {
      const pct = small === false ? '45%' : small === true ? '55%' : '55% / 45%'
      const help: Help[] = [
        {
          id: 'pmksy',
          kind: 'subsidy',
          title: L('Drip / sprinkler subsidy (PMKSY)', 'డ్రిప్ / స్ప్రింక్లర్ సబ్సిడీ (PMKSY)', 'ड्रिप / स्प्रिंकलर सब्सिडी (PMKSY)'),
          benefit: L(`${pct} of the government unit cost, up to 5 hectares (55% for small and marginal farmers, 45% for others). Andhra Pradesh and Telangana may add more.`, `ప్రభుత్వ యూనిట్ ధరలో ${pct}, 5 హెక్టార్ల వరకు (చిన్న, సన్నకారు రైతులకు 55%, ఇతరులకు 45%). ఆంధ్రప్రదేశ్, తెలంగాణ అదనంగా ఇవ్వవచ్చు.`, `सरकारी यूनिट लागत का ${pct}, 5 हेक्टेयर तक (छोटे और सीमांत किसानों को 55%, बाकी को 45%)। आंध्र प्रदेश और तेलंगाना ज़्यादा भी दे सकते हैं।`),
          who: L('Farmers with land records and a water source.', 'భూమి రికార్డులు, నీటి వనరు ఉన్న రైతులు.', 'ज़मीन के रिकॉर्ड और पानी के स्रोत वाले किसान।'),
          how: L('Apply at the horticulture or micro-irrigation office (APMIP in Andhra Pradesh, TGMIP in Telangana). A registered company surveys the field and installs the system.', 'ఉద్యాన లేదా సూక్ష్మ సాగునీటి కార్యాలయంలో దరఖాస్తు చేయండి (ఆంధ్రప్రదేశ్‌లో APMIP, తెలంగాణలో TGMIP). నమోదైన కంపెనీ పొలం సర్వే చేసి అమర్చుతుంది.', 'बागवानी या सूक्ष्म सिंचाई कार्यालय में आवेदन करें (आंध्र प्रदेश में APMIP, तेलंगाना में TGMIP)। पंजीकृत कंपनी सर्वे करके सिस्टम लगाती है।'),
          fit: noLand ? 'no' : isFarmer(facts) ? 'yes' : 'maybe',
          fitReason: facts.landAcres ? L(`You farm ${facts.landAcres} acres.`, `మీరు ${facts.landAcres} ఎకరాలు సాగు చేస్తారు.`, `आप ${facts.landAcres} एकड़ पर खेती करते हैं।`) : undefined,
          source: SOURCES.pmksy,
        },
        FARM_LOAN(facts),
        {
          id: 'pmfby',
          kind: 'insurance',
          title: L('Crop insurance (PMFBY)', 'పంట బీమా (PMFBY)', 'फ़सल बीमा (PMFBY)'),
          benefit: L('Covers crop loss from floods, drought, pests and disease. The farmer pays at most 2% (kharif), 1.5% (rabi) or 5% (commercial crops).', 'వరదలు, కరువు, తెగుళ్లు, వ్యాధుల వల్ల పంట నష్టాన్ని కవర్ చేస్తుంది. రైతు గరిష్ఠంగా 2% (ఖరీఫ్), 1.5% (రబీ) లేదా 5% (వాణిజ్య పంటలు) చెల్లిస్తారు.', 'बाढ़, सूखा, कीट और बीमारी से फ़सल नुकसान कवर करती है। किसान ज़्यादा से ज़्यादा 2% (खरीफ़), 1.5% (रबी) या 5% (व्यावसायिक फ़सल) देता है।'),
          who: L('Farmers growing notified crops, including tenant farmers.', 'నోటిఫై చేసిన పంటలు పండించే రైతులు, కౌలు రైతులతో సహా.', 'अधिसूचित फ़सल उगाने वाले किसान, बटाईदार भी।'),
          how: L('Enrol at your bank, a CSC or pmfby.gov.in before the season’s last date (usually 31 July and 31 December).', 'సీజన్ చివరి తేదీ లోపు (సాధారణంగా జూలై 31, డిసెంబర్ 31) బ్యాంకు, CSC లేదా pmfby.gov.in లో నమోదు చేయండి.', 'मौसम की आख़िरी तारीख से पहले (आमतौर पर 31 जुलाई और 31 दिसंबर) बैंक, CSC या pmfby.gov.in पर जुड़ें।'),
          ...engineFit(lifePlan, 'PMFBY'),
          source: SOURCES.pmfby,
        },
      ]
      return {
        goal,
        name,
        help: sorted(help),
        steps: [
          { month: at(0), text: L('Ask the horticulture / micro-irrigation officer (APMIP or TGMIP) how to apply and the unit cost for your crop.', 'ఎలా దరఖాస్తు చేయాలో, మీ పంటకు యూనిట్ ధర ఎంతో ఉద్యాన / సూక్ష్మ సాగునీటి అధికారిని (APMIP లేదా TGMIP) అడగండి.', 'बागवानी / सूक्ष्म सिंचाई अधिकारी (APMIP या TGMIP) से आवेदन का तरीका और आपकी फ़सल की यूनिट लागत पूछें।') },
          { month: at(1), text: L('Apply with your land record; a registered company surveys the field.', 'భూమి రికార్డుతో దరఖాస్తు చేయండి; నమోదైన కంపెనీ పొలం సర్వే చేస్తుంది.', 'ज़मीन के रिकॉर्ड के साथ आवेदन करें; पंजीकृत कंपनी खेत का सर्वे करेगी।') },
          { month: goal.target, text: L('Installation before the next sowing season; keep the bills and the completion certificate.', 'తదుపరి విత్తన కాలానికి ముందు అమర్చడం; బిల్లులు, పూర్తి ధృవీకరణ పత్రం ఉంచుకోండి.', 'अगली बुवाई से पहले लगवाएँ; बिल और पूरा होने का प्रमाण पत्र रखें।') },
        ],
        papers: [L('Aadhaar', 'ఆధార్', 'आधार'), L('Land record (1-B / Adangal or pattadar passbook)', 'భూమి రికార్డు (1-B / అడంగల్ లేదా పట్టాదారు పాస్‌బుక్)', 'ज़मीन का रिकॉर्ड (1-B / अडंगल या पट्टादार पासबुक)'), L('Bank passbook', 'బ్యాంక్ పాస్‌బుక్', 'बैंक पासबुक'), L('Water source details (borewell / well)', 'నీటి వనరు వివరాలు (బోరు / బావి)', 'पानी के स्रोत की जानकारी (बोरवेल / कुआँ)')],
        warnings: facts.landAcres == null ? [L('Tell us how much land you farm, to check the subsidy.', 'సబ్సిడీ చూడటానికి మీరు ఎంత భూమి సాగు చేస్తారో చెప్పండి.', 'सब्सिडी जाँचने के लिए बताएँ कि आप कितनी ज़मीन पर खेती करते हैं।')] : [],
      }
    }

    case 'house':
      return {
        goal,
        name,
        help: sorted([
          {
            id: 'pmayg',
            kind: 'subsidy',
            title: L('PMAY-G house', 'PMAY-G ఇల్లు', 'PMAY-G घर'),
            benefit: L('₹1.20 lakh (₹1.30 lakh in hilly and difficult areas) to build a pucca house, paid in instalments as it is built.', 'పక్కా ఇల్లు కట్టడానికి ₹1.20 లక్షలు (కొండ, కష్టమైన ప్రాంతాల్లో ₹1.30 లక్షలు), కడుతున్నకొద్దీ విడతల్లో.', 'पक्का घर बनाने के लिए ₹1.20 लाख (पहाड़ी और कठिन इलाकों में ₹1.30 लाख), बनने के साथ किस्तों में।'),
            who: L('Rural families without a house or living in a kutcha house; not income-tax payers or government employees.', 'ఇల్లు లేని లేదా కచ్చా ఇంట్లో ఉండే గ్రామీణ కుటుంబాలు; ఆదాయపు పన్ను చెల్లించేవారు, ప్రభుత్వ ఉద్యోగులు కాదు.', 'बिना घर या कच्चे घर वाले ग्रामीण परिवार; आयकर दाता या सरकारी कर्मचारी नहीं।'),
            how: L('Ask at the gram panchayat or village secretariat whether your family is on the Awaas+ survey list; the gram sabha checks it.', 'మీ కుటుంబం ఆవాస్+ సర్వే జాబితాలో ఉందో గ్రామ పంచాయతీ లేదా గ్రామ సచివాలయంలో అడగండి; గ్రామసభ తనిఖీ చేస్తుంది.', 'ग्राम पंचायत या ग्राम सचिवालय में पूछें कि आपका परिवार आवास+ सर्वे सूची में है या नहीं; ग्राम सभा जाँचती है।'),
            ...engineFit(lifePlan, 'PMAYG'),
            source: SOURCES.pmayg,
          },
        ]),
        steps: [
          { month: at(0), text: L('Ask at the gram panchayat whether you are on the PMAY-G (Awaas+) list.', 'PMAY-G (ఆవాస్+) జాబితాలో ఉన్నారో గ్రామ పంచాయతీలో అడగండి.', 'ग्राम पंचायत में पूछें कि आप PMAY-G (आवास+) सूची में हैं या नहीं।') },
          { month: at(1), text: L('Keep Aadhaar, bank passbook and job card ready.', 'ఆధార్, బ్యాంక్ పాస్‌బుక్, జాబ్ కార్డు సిద్ధంగా ఉంచండి.', 'आधार, बैंक पासबुक और जॉब कार्ड तैयार रखें।') },
          { month: goal.target, text: L('Start building when the first instalment arrives; photos are taken at each stage.', 'మొదటి విడత వచ్చాక నిర్మాణం మొదలుపెట్టండి; ప్రతి దశలో ఫోటోలు తీస్తారు.', 'पहली किस्त आने पर निर्माण शुरू करें; हर चरण पर फ़ोटो लिए जाते हैं।') },
        ],
        papers: [L('Aadhaar', 'ఆధార్', 'आधार'), L('Bank passbook', 'బ్యాంక్ పాస్‌బుక్', 'बैंक पासबुक'), L('MGNREGA job card', 'ఉపాధి హామీ జాబ్ కార్డు', 'मनरेगा जॉब कार्ड')],
        warnings: [],
      }

    case 'health':
      return {
        goal,
        name,
        help: sorted([
          {
            id: 'pmjay',
            kind: 'scheme',
            title: L('Ayushman Bharat PM-JAY', 'ఆయుష్మాన్ భారత్ PM-JAY', 'आयुष्मान भारत PM-JAY'),
            benefit: L('Up to ₹5 lakh per family per year for hospital treatment, cashless at empanelled hospitals.', 'ఆసుపత్రి చికిత్సకు కుటుంబానికి ఏడాదికి ₹5 లక్షల వరకు, ఎంపానెల్ ఆసుపత్రుల్లో నగదు లేకుండా.', 'अस्पताल इलाज के लिए परिवार को साल में ₹5 लाख तक, सूचीबद्ध अस्पतालों में बिना नकद।'),
            who: L('Families on the SECC / state list, and everyone aged 70 or above.', 'SECC / రాష్ట్ర జాబితాలోని కుటుంబాలు, 70 ఏళ్లు పైబడిన ప్రతి ఒక్కరు.', 'SECC / राज्य सूची के परिवार, और 70 साल से ऊपर के सभी।'),
            how: L('Check your name and get the Ayushman card at a CSC, an Arogyamitra desk or beneficiary.nha.gov.in. In Andhra Pradesh it works with Dr NTR Vaidya Seva, in Telangana with Aarogyasri.', 'CSC, ఆరోగ్యమిత్ర డెస్క్ లేదా beneficiary.nha.gov.in లో పేరు చూసి ఆయుష్మాన్ కార్డు పొందండి. ఆంధ్రప్రదేశ్‌లో డా. NTR వైద్య సేవ, తెలంగాణలో ఆరోగ్యశ్రీతో పనిచేస్తుంది.', 'CSC, आरोग्यमित्र डेस्क या beneficiary.nha.gov.in पर नाम देखें और आयुष्मान कार्ड लें। आंध्र प्रदेश में डॉ. NTR वैद्य सेवा, तेलंगाना में आरोग्यश्री के साथ।'),
            ...engineFit(lifePlan, 'PMJAY'),
            source: SOURCES.pmjay,
          },
          PMSBY_HELP(lifePlan, L('Accidents are a common reason for big hospital bills.', 'పెద్ద ఆసుపత్రి బిల్లులకు ప్రమాదాలు సాధారణ కారణం.', 'बड़े अस्पताल बिलों की आम वजह दुर्घटनाएँ हैं।')),
        ]),
        steps: [{ month: at(0), text: L('Check your family in PM-JAY and get the Ayushman card for each member.', 'PM-JAY లో మీ కుటుంబాన్ని చూసి ప్రతి సభ్యునికి ఆయుష్మాన్ కార్డు పొందండి.', 'PM-JAY में अपना परिवार देखें और हर सदस्य का आयुष्मान कार्ड बनवाएँ।') }],
        papers: [L('Aadhaar of each member', 'ప్రతి సభ్యుని ఆధార్', 'हर सदस्य का आधार'), L('Ration card', 'రేషన్ కార్డు', 'राशन कार्ड')],
        warnings: [],
      }

    case 'pension':
      return {
        goal,
        name,
        help: sorted([
          {
            id: 'apy',
            kind: 'scheme',
            title: L('Atal Pension Yojana (APY)', 'అటల్ పెన్షన్ యోజన (APY)', 'अटल पेंशन योजना (APY)'),
            benefit: L('A pension of ₹1,000 to ₹5,000 a month from age 60, for a small monthly amount taken from the bank.', 'బ్యాంకు నుండి నెలనెలా చిన్న మొత్తానికి, 60 ఏళ్ల నుండి నెలకు ₹1,000 నుండి ₹5,000 పెన్షన్.', 'बैंक से हर महीने थोड़ी राशि के बदले, 60 की उम्र से हर महीने ₹1,000 से ₹5,000 पेंशन।'),
            who: L('Age 18 to 40 with a savings account; not an income-tax payer.', '18–40 ఏళ్లు, సేవింగ్స్ ఖాతా ఉన్నవారు; ఆదాయపు పన్ను చెల్లించనివారు.', '18 से 40 साल, बचत खाता वाले; आयकर दाता नहीं।'),
            how: L('Join at your bank or post office; the bank shows the monthly amount for your age.', 'మీ బ్యాంకు లేదా పోస్టాఫీసులో చేరండి; మీ వయస్సుకు నెలవారీ మొత్తం బ్యాంకు చూపిస్తుంది.', 'अपने बैंक या डाकघर में जुड़ें; आपकी उम्र के हिसाब से हर महीने की राशि बैंक बताता है।'),
            ...engineFit(lifePlan, 'APY'),
            source: SOURCES.apy,
          },
          {
            id: 'pmjjby',
            kind: 'insurance',
            title: L('PMJJBY life cover', 'PMJJBY జీవిత బీమా', 'PMJJBY जीवन बीमा'),
            benefit: L('₹2 lakh to the family if the insured person dies, for ₹436 a year.', 'బీమా చేసిన వ్యక్తి మరణిస్తే కుటుంబానికి ₹2 లక్షలు, ఏడాదికి ₹436.', 'बीमित व्यक्ति की मृत्यु पर परिवार को ₹2 लाख, साल का ₹436।'),
            who: L('Join between 18 and 50; cover continues to 55 if renewed.', '18–50 మధ్య చేరండి; రీన్యూ చేస్తే 55 వరకు కవర్.', '18 से 50 की उम्र में जुड़ें; नवीनीकरण पर 55 तक कवर।'),
            how: L('Join at your bank; the premium is taken every year before 31 May.', 'మీ బ్యాంకులో చేరండి; మే 31 లోపు ఏటా ప్రీమియం తీసుకుంటారు.', 'अपने बैंक में जुड़ें; हर साल 31 मई से पहले प्रीमियम कटता है।'),
            ...engineFit(lifePlan, 'PMJJBY'),
            source: SOURCES.jansuraksha,
          },
        ]),
        steps: [{ month: at(0), text: L('Join APY at your bank; ask the monthly amount for your age.', 'మీ బ్యాంకులో APYలో చేరండి; మీ వయస్సుకు నెలవారీ మొత్తం అడగండి.', 'अपने बैंक में APY से जुड़ें; अपनी उम्र के हिसाब से हर महीने की राशि पूछें।') }],
        papers: [L('Aadhaar', 'ఆధార్', 'आधार'), L('Savings bank account', 'సేవింగ్స్ బ్యాంక్ ఖాతా', 'बचत बैंक खाता')],
        warnings: [],
      }

    default:
      return {
        goal,
        name,
        help: [],
        steps: [{ month: goal.target, text: L(`Goal: ${pick(name, 'en')}`, `లక్ష్యం: ${pick(name, 'te')}`, `लक्ष्य: ${pick(name, 'hi')}`) }],
        papers: [],
        warnings: [],
      }
  }
}

/* ---------- the calendar ---------- */

type SavedPolicy = { type: string; insurer: string | null; expiryDate: string | null }

const POLICY_NAME: Record<string, L3> = {
  HEALTH: L('health insurance', 'ఆరోగ్య బీమా', 'स्वास्थ्य बीमा'),
  LIFE: L('life insurance', 'జీవిత బీమా', 'जीवन बीमा'),
  MOTOR: L('vehicle insurance', 'వాహన బీమా', 'वाहन बीमा'),
  CROP: L('crop insurance', 'పంట బీమా', 'फ़सल बीमा'),
  LIVESTOCK: L('livestock insurance', 'పశు బీమా', 'पशु बीमा'),
  OTHER: L('insurance', 'బీమా', 'बीमा'),
}

const money = (n: number) => `₹${n.toLocaleString('en-IN')}`

/** "31 Dec 2026" (the same format as the rest of the app). */
export function readableDate(iso: string, lang: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Intl.DateTimeFormat(lang === 'te' ? 'te-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)))
}

/** Next date (on or after today) for a yearly month-day, e.g. 31 July. */
function nextYearly(today: Date, month: number, day: number): string {
  const y = today.getMonth() + 1 > month || (today.getMonth() + 1 === month && today.getDate() > day) ? today.getFullYear() + 1 : today.getFullYear()
  return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/**
 * The family's next 12 months: goal steps, a monthly saving reminder, the farming year and insurance
 * deadlines (only when they apply), and renewals of policies saved in the app.
 */
export function buildCalendar(input: {
  plans: GoalPlan[]
  facts: FactValues
  lifePlan: LifePlan | null
  policies: SavedPolicy[] | null
  today: Date
}): CalendarEntry[] {
  const { plans, facts, lifePlan, policies, today } = input
  const start = `${monthKey(today)}-01`
  // The next 12 months, or longer if a goal is further away (its last step must show).
  const lastGoal = plans.map((p) => p.goal.target).sort().pop()
  const yearOut = addMonths(monthKey(today), 12)
  const end = `${lastGoal && addMonths(lastGoal, 1) > yearOut ? addMonths(lastGoal, 1) : yearOut}-01`
  const entries: CalendarEntry[] = []

  for (const plan of plans)
    for (const step of plan.steps)
      entries.push({ date: `${step.month}-01`, kind: 'goal', title: step.text, goalId: plan.goal.id, detail: plan.name })

  if (isFarmer(facts)) {
    const farm: [number, number, L3, L3 | undefined, CalendarKind][] = [
      [6, 1, L('Kharif sowing season begins', 'ఖరీఫ్ విత్తనాల కాలం మొదలు', 'खरीफ़ बुवाई का मौसम शुरू'), L('Usual timing in AP and Telangana; follow the rains and your agriculture officer.', 'ఆంధ్రప్రదేశ్, తెలంగాణలో సాధారణ సమయం; వర్షాలను, వ్యవసాయ అధికారి సూచనను అనుసరించండి.', 'आंध्र प्रदेश और तेलंगाना में आम समय; बारिश और कृषि अधिकारी की सलाह देखें।'), 'farm'],
      [7, 31, L('Crop insurance (PMFBY) for kharif: usual last date', 'ఖరీఫ్ పంట బీమా (PMFBY): సాధారణ చివరి తేదీ', 'खरीफ़ फ़सल बीमा (PMFBY): आम आख़िरी तारीख'), L('Your state fixes the exact date; enrol at the bank, CSC or pmfby.gov.in before it.', 'ఖచ్చితమైన తేదీ రాష్ట్రం నిర్ణయిస్తుంది; ముందే బ్యాంకు, CSC లేదా pmfby.gov.in లో నమోదు చేయండి.', 'सही तारीख राज्य तय करता है; उससे पहले बैंक, CSC या pmfby.gov.in पर जुड़ें।'), 'insurance'],
      [10, 15, L('Kharif harvest; rabi preparation', 'ఖరీఫ్ కోత; రబీ సన్నాహాలు', 'खरीफ़ की कटाई; रबी की तैयारी'), undefined, 'farm'],
      [12, 31, L('Crop insurance (PMFBY) for rabi: usual last date', 'రబీ పంట బీమా (PMFBY): సాధారణ చివరి తేదీ', 'रबी फ़सल बीमा (PMFBY): आम आख़िरी तारीख'), L('Your state fixes the exact date; enrol before it.', 'ఖచ్చితమైన తేదీ రాష్ట్రం నిర్ణయిస్తుంది; ముందే నమోదు చేయండి.', 'सही तारीख राज्य तय करता है; उससे पहले जुड़ें।'), 'insurance'],
      [3, 1, L('Rabi harvest', 'రబీ కోత', 'रबी की कटाई'), undefined, 'farm'],
    ]
    for (const [m, d, title, detail, kind] of farm) entries.push({ date: nextYearly(today, m, d), kind, title, detail })
  }

  const has = (id: string) => lifePlan?.schemes.some((s) => s.schemeId === id && (s.status === 'ELIGIBLE' || s.status === 'ENROLLED'))
  const pmsby = has('PMSBY')
  const pmjjby = has('PMJJBY')
  if (pmsby || pmjjby) {
    const amount = (pmsby ? 20 : 0) + (pmjjby ? 436 : 0)
    const names = [pmsby && 'PMSBY', pmjjby && 'PMJJBY'].filter(Boolean).join(' + ')
    entries.push({
      date: nextYearly(today, 5, 25),
      kind: 'insurance',
      title: L(`Keep ${money(amount)} in the bank for ${names} renewal (by 31 May)`, `${names} రీన్యూవల్ కోసం (మే 31 లోపు) బ్యాంకులో ${money(amount)} ఉంచండి`, `${names} नवीनीकरण के लिए (31 मई तक) बैंक में ${money(amount)} रखें`),
      detail: L('The premium is taken from your account; cover runs 1 June to 31 May.', 'ప్రీమియం మీ ఖాతా నుండి తీసుకుంటారు; కవర్ జూన్ 1 – మే 31.', 'प्रीमियम आपके खाते से कटता है; कवर 1 जून से 31 मई तक।'),
    })
  }

  for (const policy of policies ?? []) {
    if (!policy.expiryDate) continue
    const expiry = policy.expiryDate.slice(0, 10)
    if (expiry < start || expiry >= end) continue
    // Date maths in UTC only: mixing local time (India) with toISOString() moved reminders a day early.
    const remind = new Date(`${expiry}T00:00:00Z`)
    remind.setUTCDate(remind.getUTCDate() - 15)
    const name = POLICY_NAME[policy.type] ?? POLICY_NAME.OTHER
    const who = policy.insurer ? ` (${policy.insurer})` : ''
    entries.push({
      date: remind.toISOString().slice(0, 10) < start ? start : remind.toISOString().slice(0, 10),
      kind: 'renewal',
      title: L(
        `Renew ${name.en}${who} before ${readableDate(expiry, 'en')}`,
        `${name.te}${who} ని ${readableDate(expiry, 'te')} లోపు రీన్యూ చేయండి`,
        `${name.hi}${who} ${readableDate(expiry, 'hi')} से पहले नवीनीकरण करें`,
      ),
    })
  }

  return entries.filter((e) => e.date >= start && e.date < end).sort((a, b) => a.date.localeCompare(b.date))
}

/** The calendar as an .ics file, so the family can add it to the phone's own calendar. */
export function toIcs(entries: CalendarEntry[], lang: string): string {
  const esc = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n')
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Suraksha Saathi//Life Plan//EN', 'CALSCALE:GREGORIAN']
  entries.forEach((e, i) => {
    const day = e.date.replace(/-/g, '')
    const next = new Date(`${e.date}T00:00:00Z`)
    next.setUTCDate(next.getUTCDate() + 1)
    lines.push(
      'BEGIN:VEVENT',
      `UID:${day}-${i}-${e.kind}@suraksha-saathi`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${day}`,
      `DTEND;VALUE=DATE:${next.toISOString().slice(0, 10).replace(/-/g, '')}`,
      `SUMMARY:${esc(pick(e.title, lang))}`,
      ...(e.detail ? [`DESCRIPTION:${esc(pick(e.detail, lang))}`] : []),
      'END:VEVENT',
    )
  })
  lines.push('END:VCALENDAR')
  return lines.join('\r\n')
}

/**
 * "I want to buy a tractor next year" → tractor in 12 months. "a borewell in 6 months" → own goal
 * "a borewell", 6 months. Anything not recognised becomes the family's own named goal.
 */
export function readAmbition(text: string): { kind: GoalKind; title?: string; months?: number } | null {
  const said = text.trim()
  if (!said) return null
  const q = said.toLowerCase()
  let months: number | undefined
  const num = q.match(/(\d+)\s*(year|years|yr|month|months|साल|वर्ष|महीने|संवत्सर|సంవత్సర|నెల)/)
  if (num) months = /month|महीने|నెల/.test(num[2]) ? Number(num[1]) : Number(num[1]) * 12
  else if (/next year|अगले साल|వచ్చే ఏడాది|వచ్చే సంవత్సరం/.test(q)) months = 12
  else if (/this year|इस साल|ఈ ఏడాది|ఈ సంవత్సరం/.test(q)) months = 6
  if (months !== undefined) months = Math.min(Math.max(months, 1), 120)

  const kind = detectGoal(said)
  if (kind) return { kind, months }
  const title = said
    .replace(/^(i|we)\s+(want|wish|would like|plan|need)\s+(to\s+)?/i, '')
    .replace(/^(buy|build|get|have|start)\s+/i, (w) => w)
    .replace(/\s*(next year|this year|in \d+\s*(years?|months?))\s*$/i, '')
    .replace(/[.!?]+$/, '')
    .trim()
  return { kind: 'custom', title: title.charAt(0).toUpperCase() + title.slice(1), months }
}
