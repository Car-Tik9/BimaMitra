/**
 * "My father died, I need money": the rule-level answer for a life or personal-accident policy, from
 * the policy's saved details (no document needed).
 *
 * The key point families miss: life insurance pays only when the INSURED person dies. A policy in the
 * mother's name does not pay for the father's death. So the answer always says whose name it is in.
 */
import { tri } from '@/i18n/pick'
import type { PolicyDocument } from '@/policies/types'

type Lang = 'en' | 'te' | 'hi'
export type DeathAnswer = { text: string; sources: { n: number; source: string; text: string }[] }

const money = (value: number | null) => (value == null ? null : `₹${value.toLocaleString('en-IN')}`)

export function deathAnswer(policy: PolicyDocument, lang: Lang): DeathAnswer | null {
  if (policy.insuranceType !== 'LIFE' && policy.insuranceType !== 'OTHER') return null
  const t = tri(lang)
  const accidentOnly = policy.insuranceType === 'OTHER'
  const holder = policy.policyholderName
  const sum = money(policy.sumInsured)
  const nominee = policy.nomineeName

  const pays = accidentOnly
    ? t('Personal accident insurance pays when the insured person dies in an accident.', 'వ్యక్తిగత ప్రమాద బీమా, బీమా చేసిన వ్యక్తి ప్రమాదంలో మరణిస్తే చెల్లిస్తుంది.', 'व्यक्तिगत दुर्घटना बीमा तब पैसे देता है जब बीमित व्यक्ति की दुर्घटना में मृत्यु हो।')
    : t('Life insurance pays when the insured person dies.', 'జీవిత బీమా, బీమా చేసిన వ్యక్తి మరణిస్తే చెల్లిస్తుంది.', 'जीवन बीमा तब पैसे देता है जब बीमित व्यक्ति की मृत्यु हो।')
  const whose = holder
    ? t(
        `This policy is in the name of ${holder}${sum ? ` and pays ${sum}` : ''}${nominee ? ` to the nominee, ${nominee}` : ''}.`,
        `ఈ పాలసీ ${holder} పేరున ఉంది${sum ? `, ${sum} చెల్లిస్తుంది` : ''}${nominee ? `, నామినీ: ${nominee}` : ''}.`, `यह पॉलिसी ${holder} के नाम पर है${sum ? `, और ${sum} देती है` : ''}${nominee ? `, नॉमिनी: ${nominee}` : ''}।`,
      )
    : t(
        `The insured person's name is not saved for this policy${sum ? `; it pays ${sum}` : ''}${nominee ? ` to the nominee, ${nominee}` : ''}.`,
        `ఈ పాలసీలో బీమా చేసిన వ్యక్తి పేరు సేవ్ కాలేదు${sum ? `; ${sum} చెల్లిస్తుంది` : ''}${nominee ? `, నామినీ: ${nominee}` : ''}.`, `इस पॉलिसी में बीमित व्यक्ति का नाम सेव नहीं है${sum ? `; यह ${sum} देती है` : ''}${nominee ? `, नॉमिनी: ${nominee}` : ''}।`,
      )
  const ifYes = t(
    `• If the person who died is ${holder ?? 'the insured person'}, the nominee can claim. Papers: death certificate, claim form, the policy papers, the nominee's Aadhaar and bank passbook${accidentOnly ? ', and the FIR and post-mortem report' : ''}.`,
    `• మరణించిన వ్యక్తి ${holder ?? 'బీమా చేసిన వ్యక్తి'} అయితే, నామినీ క్లెయిమ్ చేయవచ్చు. పత్రాలు: మరణ ధృవీకరణ పత్రం, క్లెయిమ్ ఫారం, పాలసీ పత్రాలు, నామినీ ఆధార్, బ్యాంక్ పాస్‌బుక్${accidentOnly ? ', FIR, పోస్ట్‌మార్టం నివేదిక' : ''}.`, `• अगर मरने वाले व्यक्ति ${holder ?? 'बीमित व्यक्ति'} हैं, तो नॉमिनी क्लेम कर सकते हैं। कागज़: मृत्यु प्रमाण पत्र, क्लेम फ़ॉर्म, पॉलिसी के कागज़, नॉमिनी का आधार और बैंक पासबुक${accidentOnly ? ', और FIR व पोस्टमार्टम रिपोर्ट' : ''}।`,
  )
  const ifNo = t(
    `• If he or she was not insured under this policy, it does not pay for this death.`,
    '• ఆ వ్యక్తి ఈ పాలసీలో బీమా చేయబడకపోతే, ఈ మరణానికి ఇది చెల్లించదు.', '• अगर वह व्यक्ति इस पॉलिसी में बीमित नहीं था, तो यह इस मृत्यु के लिए पैसे नहीं देती।',
  )
  const decide = t('Only the insurer decides a claim. Inform them soon.', 'క్లెయిమ్‌పై నిర్ణయం బీమా కంపెనీదే. త్వరగా తెలియజేయండి.', 'क्लेम का फ़ैसला केवल बीमा कंपनी करती है। उन्हें जल्द बताएँ।')

  const saved = [holder && `Policyholder: ${holder}`, sum && `Sum insured: ${sum}`, nominee && `Nominee: ${nominee}`].filter(Boolean).join(' · ')
  return {
    text: `${pays} ${whose}\n${ifYes}\n${ifNo}\n${decide}`,
    sources: saved ? [{ n: 1, source: t('Your saved policy details', 'మీ సేవ్ చేసిన పాలసీ వివరాలు', 'आपकी सेव की गई पॉलिसी का विवरण'), text: saved }] : [],
  }
}
