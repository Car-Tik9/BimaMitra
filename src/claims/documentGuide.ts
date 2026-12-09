/**
 * Claim assistance C-4: where to get each claim document, for families in Andhra Pradesh and
 * Telangana. Fixed guidance (agent level). Documents not listed get "ask the insurer / bank /
 * field worker" rather than an AI guess, because a wrong office sends people on a wasted trip.
 * Offices and rules vary; each tip says "usually" where it does.
 */
type Text = { en: string; te: string }
export type DocumentGuide = { where: Text; tip?: Text }

const GUIDES: [RegExp, DocumentGuide][] = [
  [
    /death certificate/i,
    {
      where: { en: 'Gram panchayat secretary (village) or municipal office where the death happened; also at MeeSeva centres.', te: 'మరణం జరిగిన చోటి గ్రామ పంచాయతీ కార్యదర్శి లేదా మున్సిపల్ కార్యాలయం; మీసేవ కేంద్రాల్లో కూడా.' },
      tip: { en: 'Register the death within 21 days. Deaths in hospital are usually registered by the hospital. Take a few copies.', te: '21 రోజుల్లో మరణాన్ని నమోదు చేయండి. ఆసుపత్రిలో మరణమైతే సాధారణంగా ఆసుపత్రే నమోదు చేస్తుంది. కొన్ని కాపీలు తీసుకోండి.' },
    },
  ],
  [
    /post.?mortem/i,
    {
      where: { en: 'The government hospital that did the post-mortem (or through the police station that sent the body).', te: 'పోస్ట్‌మార్టం చేసిన ప్రభుత్వ ఆసుపత్రి (లేదా మృతదేహాన్ని పంపిన పోలీస్ స్టేషన్ ద్వారా).' },
      tip: { en: 'Needed for accidental deaths. Ask for an attested copy.', te: 'ప్రమాద మరణాలకు అవసరం. ధృవీకరించిన కాపీ అడగండి.' },
    },
  ],
  [
    /\bfir\b|accident report|police/i,
    {
      where: { en: 'The police station for the place where the accident happened.', te: 'ప్రమాదం జరిగిన ప్రాంతపు పోలీస్ స్టేషన్.' },
      tip: { en: 'Report it as soon as possible and ask for a copy of the FIR.', te: 'వీలైనంత త్వరగా ఫిర్యాదు చేసి FIR కాపీ అడగండి.' },
    },
  ],
  [
    /discharge summary/i,
    {
      where: { en: 'The hospital, at discharge (ward or medical records desk).', te: 'డిశ్చార్జ్ సమయంలో ఆసుపత్రి (వార్డ్ లేదా మెడికల్ రికార్డ్స్ డెస్క్).' },
      tip: { en: 'Ask for it before you leave the hospital; it must show the diagnosis and dates.', te: 'ఆసుపత్రి వదిలే ముందే అడగండి; వ్యాధి నిర్ధారణ, తేదీలు ఉండాలి.' },
    },
  ],
  [
    /hospital bill|bills/i,
    {
      where: { en: 'The hospital billing counter.', te: 'ఆసుపత్రి బిల్లింగ్ కౌంటర్.' },
      tip: { en: 'Ask for an itemised final bill and keep the original receipts.', te: 'వివరాలతో కూడిన తుది బిల్లు అడగండి; అసలు రసీదులు జాగ్రత్తగా ఉంచండి.' },
    },
  ],
  [
    /medical record|prescription|reports?\b|investigation/i,
    {
      where: { en: 'The treating doctor or the hospital medical records desk; lab reports from the lab.', te: 'చికిత్స చేసిన వైద్యుడు లేదా ఆసుపత్రి మెడికల్ రికార్డ్స్ డెస్క్; ల్యాబ్ రిపోర్టులు ల్యాబ్ నుండి.' },
      tip: { en: 'Keep prescriptions, scan and test reports together.', te: 'ప్రిస్క్రిప్షన్లు, స్కాన్, టెస్ట్ రిపోర్టులు కలిపి ఉంచండి.' },
    },
  ],
  [
    /nominee/i,
    {
      where: { en: "The nominee's own Aadhaar card and bank passbook.", te: 'నామినీ ఆధార్ కార్డు, బ్యాంకు పాస్‌బుక్.' },
      tip: { en: 'The money is paid to the nominee, so their bank details must be correct.', te: 'డబ్బు నామినీకి చెల్లిస్తారు, కాబట్టి వారి బ్యాంకు వివరాలు సరిగ్గా ఉండాలి.' },
    },
  ],
  [
    /identity|id proof|aadhaar|kyc/i,
    {
      where: { en: 'Aadhaar card (or voter ID) of the insured person or claimant.', te: 'బీమా ఉన్న వ్యక్తి లేదా క్లెయిమ్ చేసేవారి ఆధార్ కార్డు (లేదా ఓటర్ ఐడీ).' },
      tip: { en: 'The name should match the policy exactly; if not, ask the bank for a name-correction letter.', te: 'పేరు పాలసీలో ఉన్నట్లే ఉండాలి; లేకపోతే బ్యాంకు నుండి పేరు సవరణ లేఖ తీసుకోండి.' },
    },
  ],
  [
    /bank/i,
    {
      where: { en: 'First page of the bank passbook, or a cancelled cheque.', te: 'బ్యాంకు పాస్‌బుక్ మొదటి పేజీ, లేదా రద్దు చేసిన చెక్.' },
      tip: { en: 'It must show the account number, IFSC and name.', te: 'ఖాతా నంబర్, IFSC, పేరు కనిపించాలి.' },
    },
  ],
  [
    /policy (document|number)|policy copy|certificate of insurance/i,
    {
      where: { en: 'Your copy saved in BimaMitra, or a duplicate from the insurer, bank or agent.', te: 'BimaMitraలో సేవ్ చేసిన కాపీ, లేదా బీమా కంపెనీ, బ్యాంకు, ఏజెంట్ నుండి నకలు.' },
    },
  ],
  [
    /sowing/i,
    {
      where: { en: 'Village revenue officer (VRO) or the village agriculture assistant.', te: 'గ్రామ రెవెన్యూ అధికారి (VRO) లేదా గ్రామ వ్యవసాయ సహాయకుడు.' },
    },
  ],
  [
    /land|crop.related|pattadar|adangal|tenancy/i,
    {
      where: { en: 'Pattadar passbook or land record (1-B / Adangal) from MeeSeva or the VRO. Tenant farmers: tenancy agreement or, in Andhra Pradesh, the CCRC card.', te: 'మీసేవ లేదా VRO నుండి పట్టాదారు పాస్‌బుక్ / భూ రికార్డు (1-B / అడంగల్). కౌలు రైతులు: కౌలు ఒప్పందం లేదా ఆంధ్రప్రదేశ్‌లో CCRC కార్డు.' },
    },
  ],
  [
    /damage|survey/i,
    {
      where: { en: 'The village agriculture assistant or Agriculture Extension Officer, who inspects the field.', te: 'పొలాన్ని పరిశీలించే గ్రామ వ్యవసాయ సహాయకుడు లేదా వ్యవసాయ విస్తరణ అధికారి.' },
      tip: { en: 'For local damage (hail, flood, landslide), inform the insurer or bank within 72 hours.', te: 'స్థానిక నష్టం (వడగండ్లు, వరద) అయితే 72 గంటల్లో బీమా కంపెనీకి లేదా బ్యాంకుకు తెలియజేయండి.' },
    },
  ],
  [
    /ear tag/i,
    {
      where: { en: 'The tag on the animal. Take a clear photo of the animal with the tag visible.', te: 'పశువు చెవికి ఉన్న ట్యాగ్. ట్యాగ్ కనిపించేలా ఫోటో తీయండి.' },
      tip: { en: 'Keep the tag: it is handed in with the claim ("no tag, no claim").', te: 'ట్యాగ్ జాగ్రత్తగా ఉంచండి: క్లెయిమ్‌తో ఇవ్వాలి ("ట్యాగ్ లేకుంటే క్లెయిమ్ లేదు").' },
    },
  ],
  [
    /livestock|veterinar|\bvet\b|animal/i,
    {
      where: { en: 'The government veterinary doctor (veterinary dispensary or hospital).', te: 'ప్రభుత్వ పశువైద్యుడు (పశువైద్యశాల).' },
      tip: { en: 'Call the vet before the body is removed; a post-mortem may be needed.', te: 'కళేబరాన్ని తీసేయకముందే పశువైద్యుడిని పిలవండి; పోస్ట్‌మార్టం అవసరం కావచ్చు.' },
    },
  ],
  [
    /\brc\b|registration certificate|vehicle/i,
    {
      where: { en: "The vehicle's registration certificate (RC); a duplicate from the RTO.", te: 'వాహన రిజిస్ట్రేషన్ సర్టిఫికెట్ (RC); నకలు RTO నుండి.' },
    },
  ],
  [
    /claim form/i,
    {
      where: { en: 'The insurer, the bank branch where the policy is, or the insurer’s website.', te: 'బీమా కంపెనీ, పాలసీ ఉన్న బ్యాంకు శాఖ, లేదా బీమా కంపెనీ వెబ్‌సైట్.' },
    },
  ],
]

/** Guidance for a checklist document, or null when we don't have reliable guidance for it. */
export function documentGuide(documentType: string): DocumentGuide | null {
  return GUIDES.find(([pattern]) => pattern.test(documentType))?.[1] ?? null
}

export const NO_GUIDE: Text = {
  en: 'Ask the insurer, the bank or your field worker where to get this.',
  te: 'ఇది ఎక్కడ దొరుకుతుందో బీమా కంపెనీ, బ్యాంకు లేదా ఫీల్డ్ వర్కర్‌ను అడగండి.',
}
