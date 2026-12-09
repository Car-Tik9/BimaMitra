/**
 * Was a policy in force on a given day? An ended policy cannot pay for something that happens after
 * it ended, so Ask Saathi and the claim check never offer it for a new event.
 */
type Dated = { startDate: string | null; expiryDate: string | null }
type Lang = 'en' | 'te' | 'hi'

export type PolicyPeriod = 'active' | 'ended' | 'not-started'

const day = (value: string) => value.slice(0, 10)

export function todayIso(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
}

/** Unknown dates count as active: we only rule a policy out when its own dates say so. */
export function policyPeriod(policy: Dated, on: string = todayIso()): PolicyPeriod {
  const when = day(on)
  if (policy.expiryDate && day(policy.expiryDate) < when) return 'ended'
  if (policy.startDate && day(policy.startDate) > when) return 'not-started'
  return 'active'
}

function readable(iso: string, lang: Lang) {
  const date = new Date(`${day(iso)}T00:00:00`)
  return new Intl.DateTimeFormat(lang === 'te' ? 'te-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}

/** "This policy ended on 1 Jan 2026, before this happened, so it does not pay for it." */
export function periodText(policy: Dated, period: PolicyPeriod, lang: Lang, now = true): string {
  if (period === 'ended' && policy.expiryDate) {
    const on = readable(policy.expiryDate, lang)
    return lang === 'te'
      ? `ఈ పాలసీ ${on}న ముగిసింది, కాబట్టి ${now ? 'ఇప్పుడు జరిగినదానికి' : 'దీనికి'} చెల్లించదు. కొనసాగించాలంటే రీన్యూ చేయండి.`
      : lang === 'hi'
        ? `यह पॉलिसी ${on} को खत्म हो गई, ${now ? 'इसलिए अभी होने वाली किसी चीज़ के लिए' : 'यह घटना से पहले, इसलिए इसके लिए'} पैसे नहीं देती। फिर से कवर पाने के लिए नवीनीकरण कराएँ।`
        : `This policy ended on ${on}, ${now ? 'so it does not pay for something that happens now' : 'before this happened, so it does not pay for it'}. Renew it to be covered again.`
  }
  if (period === 'not-started' && policy.startDate) {
    const on = readable(policy.startDate, lang)
    if (lang === 'hi') return `यह पॉलिसी ${on} को शुरू होती है, इसलिए उससे पहले हुई चीज़ के लिए पैसे नहीं देती।`
    return lang === 'te' ? `ఈ పాలసీ ${on}న మొదలవుతుంది, అంతకు ముందు జరిగినదానికి చెల్లించదు.` : `This policy starts on ${on}, so it does not pay for something that happened before then.`
  }
  return ''
}
