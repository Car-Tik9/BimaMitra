/**
 * What the assistant is allowed to know: verified scheme facts (checked against official sources
 * on 9 Dec 2026, see shared/engine/schemes.ts) and a short glossary. Retrieval (agent/rag.ts)
 * picks passages from here; the model may only explain what these passages say.
 *
 * Every fact below was checked on 9 Dec 2026 against PIB, RBI, Ministry of Finance, NHA or PFRDA sources.
 * Add a fact here only with an official source. Each section is one retrievable passage.
 */
import { FAMILY_BENEFIT_URL } from '../src/schemes/familyBenefit.ts'
import { SCHEMES } from '../shared/engine/schemes.ts'
import type { SchemeId } from '../shared/engine/contracts.ts'

export type KnowledgeDoc = { id: string; schemeId?: SchemeId; title: string; url: string; sections: [string, string][] }

/** Extra verified facts per scheme, beyond what schemes.ts already holds. */
const EXTRA: Record<SchemeId, [string, string][]> = {
  PMJAY: [
    ['What it covers', 'PM-JAY gives up to ₹5 lakh per family per year for hospital treatment (secondary and tertiary care) at empanelled government and private hospitals. Treatment is cashless at the hospital.'],
    ['Who is eligible', 'Families listed in the SECC 2011 data or in the state beneficiary lists are eligible. Since October 2024, every person aged 70 or above is eligible whatever their income, through the Ayushman Vay Vandana card; this is in addition to the family cover.'],
    ['Andhra Pradesh and Telangana', 'In Andhra Pradesh the state health scheme is Dr NTR Vaidya Seva (renamed from Dr YSR Aarogyasri in July 2024); in Telangana it is Aarogyasri. In both states the white ration card is the main eligibility document for the state scheme.'],
    ['How to enrol', 'Check your name at a Common Service Centre (CSC), an Arogyamitra desk at an empanelled hospital, or beneficiary.nha.gov.in. Aadhaar-based e-KYC is needed to get the Ayushman card.'],
  ],
  PMAYG: [
    ['What it gives', 'PMAY-G gives financial help to rural families to build a pucca house: ₹1.20 lakh in plain areas and ₹1.30 lakh in hilly states, north-eastern states and difficult areas, plus ₹12,000 for a toilet through Swachh Bharat.'],
    ['Who is eligible', 'Households that are houseless or live in a kutcha house. Households with a pucca roof or wall and more than two rooms are excluded first.'],
    ['Who is excluded', 'Households are excluded if any member pays income tax or professional tax, is a government employee, the family earns more than ₹15,000 a month, or owns more than 2.5 acres of irrigated land, among other criteria (10 exclusion criteria since 2024).'],
    ['How beneficiaries are chosen', 'For 2024–29, families are surveyed with the Awaas+ 2024 mobile app, and the gram sabha checks the list.'],
  ],
  PMFBY: [
    ['What it covers', 'PMFBY insures crops against loss from natural calamities, pests and diseases, from sowing to after harvest, for notified crops in notified areas.'],
    ['Who can join', 'All farmers growing notified crops in notified areas, including tenant farmers and sharecroppers who have an insurable interest. Tenants need a tenancy agreement or the landowner’s consent, as notified by the state.'],
    ['Premium the farmer pays', 'The farmer pays at most 2% of the sum insured for kharif food and oilseed crops, 1.5% for rabi food and oilseed crops and 5% for commercial and horticultural crops, or the actuarial rate if that is lower. The central and state governments pay the rest of the premium.'],
    ['How to enrol', 'Enrol through your bank, a Common Service Centre or the PMFBY portal before the cut-off date for the season.'],
  ],
  KCC: [
    ['What it gives', 'The Kisan Credit Card gives short-term loans for crop cultivation and for animal husbandry and fisheries, with a simple card and limit from the bank.'],
    ['Who can get it', 'Owner cultivators, tenant farmers, oral lessees and sharecroppers, self-help groups and joint liability groups of farmers, and people rearing dairy animals, poultry, goats, sheep or fish.'],
    ['Interest', 'Under the modified interest subvention scheme, short-term KCC loans up to ₹3 lakh a year carry 7% interest, and farmers who repay on time get a further 3% off, so 4% in effect. Loans only for animal husbandry or fisheries get this benefit up to ₹2 lakh.'],
  ],
  PMSBY: [
    ['What it covers', 'PMSBY pays ₹2 lakh on accidental death or total permanent disability, and ₹1 lakh on partial permanent disability.'],
    ['Who can join', 'People aged 18 to 70 with a bank or post office savings account who agree to auto-debit of the premium.'],
    ['Premium and period', 'The premium is ₹20 a year, taken from the account automatically. Cover runs from 1 June to 31 May and is renewed every year.'],
  ],
  PMJJBY: [
    ['What it covers', 'PMJJBY pays ₹2 lakh to the nominee if the insured person dies from any cause.'],
    ['Who can join', 'People aged 18 to 50 with a bank or post office savings account. Cover continues up to age 55 if renewed every year.'],
    ['Premium and period', 'The premium is ₹436 a year, taken from the account automatically. Cover runs from 1 June to 31 May.'],
  ],
  LIVESTOCK: [
    ['What it covers', 'Livestock insurance under the National Livestock Mission pays the owner if an insured animal dies from disease, accident or other covered causes.'],
    ['Which animals', 'Indigenous and crossbred milch animals and other livestock such as cattle, buffalo, sheep, goats and pigs.'],
    ['Ear tag rule', 'Every insured animal gets an ear tag with an ID recorded on the vet’s health certificate. Claims without the tag are rejected: “no tag, no claim”. The tag must be handed in when claiming.'],
    ['Premium', 'The government pays part of the premium; the subsidy differs by state. Ask the government vet or animal husbandry office.'],
  ],
  APY: [
    ['What it gives', 'Atal Pension Yojana gives a fixed pension of ₹1,000 to ₹5,000 a month from age 60, depending on the amount chosen and the age at joining.'],
    ['Who can join', 'Savings account holders aged 18 to 40. Since 1 October 2022, income-tax payers cannot join.'],
    ['Contribution', 'The monthly contribution is auto-debited from the savings account. It is smaller the younger you join.'],
  ],
}

const GLOSSARY: [string, string][] = [
  ['Premium', 'The premium is the amount you pay for insurance, for example every year.'],
  ['Sum insured', 'The sum insured (or cover) is the most the insurance will pay.'],
  ['Nominee', 'The nominee is the person who receives the money if the insured person dies. Keep the nominee name and bank details up to date.'],
  ['Waiting period', 'A waiting period is the time after a health policy starts during which some illnesses are not covered. The policy document lists the waiting periods.'],
  ['Exclusion', 'An exclusion is something the policy does not pay for. Exclusions are listed in the policy document.'],
  ['Renewal', 'Renewal means paying the premium again before the expiry date so the cover continues without a break.'],
  ['Claim', 'A claim is the request to the insurer or scheme to pay after a loss. Only the insurer or scheme authority decides whether a claim is paid.'],
]

export function buildKnowledge(): KnowledgeDoc[] {
  const docs: KnowledgeDoc[] = SCHEMES.map((s) => ({
    id: s.id,
    schemeId: s.id,
    title: s.name.en,
    url: s.source,
    sections: [
      ['In short', `${s.name.en}: ${s.benefit.en}.`],
      ...EXTRA[s.id],
      ['What to check', s.note.en],
      ['Documents', `Documents usually needed: ${s.documents.join(', ')}.`],
    ],
  }))
  docs.push({ id: 'GLOSSARY', title: 'Insurance words', url: 'https://www.policyholder.gov.in', sections: GLOSSARY })
  // Checked 10 Dec 2026 (myScheme, district government pages). Not one of the engine's 8 schemes.
  docs.push({
    id: 'NFBS',
    title: 'National Family Benefit Scheme',
    url: FAMILY_BENEFIT_URL,
    sections: [
      ['What it gives', 'The National Family Benefit Scheme, under the National Social Assistance Programme, gives a one-time ₹20,000 to a BPL household when its primary breadwinner (man or woman) dies.'],
      ['Who can get it', 'BPL households whose main earner died. Most current government pages give an age limit of 18 to 59 years for the person who died; older pages say 18 to 64, so confirm at the local office.'],
      ['How to apply', 'Ask at the village or ward secretariat, or the Tahsildar or mandal office. Take the death certificate, ration card, Aadhaar and bank passbook. It is separate from any insurance and is paid even if the family had no policy.'],
    ],
  })
  return docs
}
