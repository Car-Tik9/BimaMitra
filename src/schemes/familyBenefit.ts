/**
 * National Family Benefit Scheme (NFBS, under the National Social Assistance Programme): a one-time
 * payment to a poor (BPL) family when its main earner dies. Shown whenever a death comes up, because
 * PMJJBY and PMSBY only help if the person had already joined before they died.
 *
 * Checked 10 Dec 2026 against myScheme (Government of India) and district government pages:
 * ₹20,000 one time, BPL household, primary breadwinner (man or woman). The age limit differs by
 * source (18–59 on most current pages, 18–64 on older ones) and no Andhra Pradesh / Telangana
 * application steps were found, so the text says to confirm at the local office.
 * No imports: the agent (plain Node) uses this file too.
 */
export const FAMILY_BENEFIT_URL = 'https://www.myscheme.gov.in/schemes/nfbs'

export const FAMILY_BENEFIT_NOTE = {
  en: 'If the person who died was the main earner of a poor (BPL / white ration card) family, the National Family Benefit Scheme gives the family a one-time ₹20,000 from the government. This is separate from any insurance. Ask at your village or ward secretariat or the Tahsildar office; they confirm the age limit and the steps. Take the death certificate, ration card, Aadhaar and bank passbook.',
  te: 'మరణించిన వ్యక్తి పేద (BPL / తెల్ల రేషన్ కార్డు) కుటుంబంలో ప్రధానంగా సంపాదించేవారైతే, జాతీయ కుటుంబ ప్రయోజన పథకం కింద ప్రభుత్వం ఆ కుటుంబానికి ఒకేసారి ₹20,000 ఇస్తుంది. ఇది ఏ బీమాకు సంబంధం లేనిది. మీ గ్రామ లేదా వార్డు సచివాలయంలో లేదా తహసీల్దార్ కార్యాలయంలో అడగండి; వయస్సు పరిమితి, దశలు వారు చెబుతారు. మరణ ధృవీకరణ పత్రం, రేషన్ కార్డు, ఆధార్, బ్యాంక్ పాస్‌బుక్ తీసుకెళ్లండి.',
  hi: 'अगर मरने वाले व्यक्ति गरीब (BPL / सफ़ेद राशन कार्ड) परिवार के मुख्य कमाने वाले थे, तो राष्ट्रीय पारिवारिक लाभ योजना के तहत सरकार परिवार को एक बार ₹20,000 देती है। यह किसी बीमा से अलग है। अपने गाँव या वार्ड सचिवालय या तहसीलदार कार्यालय में पूछें; वे उम्र की सीमा और कदम बताएँगे। मृत्यु प्रमाण पत्र, राशन कार्ड, आधार और बैंक पासबुक साथ ले जाएँ।',
}

export function familyBenefitNote(lang: string): string {
  return lang === 'te' ? FAMILY_BENEFIT_NOTE.te : lang === 'hi' ? FAMILY_BENEFIT_NOTE.hi : FAMILY_BENEFIT_NOTE.en
}
