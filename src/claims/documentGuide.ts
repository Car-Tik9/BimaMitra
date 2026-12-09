/**
 * Claim assistance C-4: where to get each claim document, for families in Andhra Pradesh and
 * Telangana. Fixed guidance (agent level). Documents not listed get "ask the insurer / bank /
 * field worker" rather than an AI guess, because a wrong office sends people on a wasted trip.
 * Offices and rules vary; each tip says "usually" where it does.
 */
type Text = { en: string; te: string; hi?: string }
export type DocumentGuide = { where: Text; tip?: Text }

const GUIDES: [RegExp, DocumentGuide][] = [
  [
    /death certificate/i,
    {
      where: { en: 'Gram panchayat secretary (village) or municipal office where the death happened; also at MeeSeva centres.', te: 'మరణం జరిగిన చోటి గ్రామ పంచాయతీ కార్యదర్శి లేదా మున్సిపల్ కార్యాలయం; మీసేవ కేంద్రాల్లో కూడా.', hi: 'जहाँ मृत्यु हुई वहाँ के ग्राम पंचायत सचिव (गाँव) या नगरपालिका कार्यालय; मी-सेवा केंद्रों पर भी।' },
      tip: { en: 'Register the death within 21 days. Deaths in hospital are usually registered by the hospital. Take a few copies.', te: '21 రోజుల్లో మరణాన్ని నమోదు చేయండి. ఆసుపత్రిలో మరణమైతే సాధారణంగా ఆసుపత్రే నమోదు చేస్తుంది. కొన్ని కాపీలు తీసుకోండి.', hi: '21 दिन के अंदर मृत्यु का पंजीकरण कराएँ। अस्पताल में हुई मृत्यु आमतौर पर अस्पताल दर्ज करता है। कुछ प्रतियाँ ले लें।' },
    },
  ],
  [
    /post.?mortem/i,
    {
      where: { en: 'The government hospital that did the post-mortem (or through the police station that sent the body).', te: 'పోస్ట్‌మార్టం చేసిన ప్రభుత్వ ఆసుపత్రి (లేదా మృతదేహాన్ని పంపిన పోలీస్ స్టేషన్ ద్వారా).', hi: 'जिस सरकारी अस्पताल ने पोस्टमार्टम किया (या शव भेजने वाले पुलिस थाने के ज़रिए)।' },
      tip: { en: 'Needed for accidental deaths. Ask for an attested copy.', te: 'ప్రమాద మరణాలకు అవసరం. ధృవీకరించిన కాపీ అడగండి.', hi: 'दुर्घटना में मृत्यु के लिए ज़रूरी। सत्यापित प्रति माँगें।' },
    },
  ],
  [
    /\bfir\b|accident report|police/i,
    {
      where: { en: 'The police station for the place where the accident happened.', te: 'ప్రమాదం జరిగిన ప్రాంతపు పోలీస్ స్టేషన్.', hi: 'जहाँ दुर्घटना हुई, उस जगह का पुलिस थाना।' },
      tip: { en: 'Report it as soon as possible and ask for a copy of the FIR.', te: 'వీలైనంత త్వరగా ఫిర్యాదు చేసి FIR కాపీ అడగండి.', hi: 'जितनी जल्दी हो सके रिपोर्ट करें और FIR की प्रति माँगें।' },
    },
  ],
  [
    /discharge summary/i,
    {
      where: { en: 'The hospital, at discharge (ward or medical records desk).', te: 'డిశ్చార్జ్ సమయంలో ఆసుపత్రి (వార్డ్ లేదా మెడికల్ రికార్డ్స్ డెస్క్).', hi: 'अस्पताल से छुट्टी के समय (वार्ड या मेडिकल रिकॉर्ड काउंटर)।' },
      tip: { en: 'Ask for it before you leave the hospital; it must show the diagnosis and dates.', te: 'ఆసుపత్రి వదిలే ముందే అడగండి; వ్యాధి నిర్ధారణ, తేదీలు ఉండాలి.', hi: 'अस्पताल छोड़ने से पहले माँग लें; इसमें बीमारी और तारीखें लिखी होनी चाहिए।' },
    },
  ],
  [
    /hospital bill|bills/i,
    {
      where: { en: 'The hospital billing counter.', te: 'ఆసుపత్రి బిల్లింగ్ కౌంటర్.', hi: 'अस्पताल का बिलिंग काउंटर।' },
      tip: { en: 'Ask for an itemised final bill and keep the original receipts.', te: 'వివరాలతో కూడిన తుది బిల్లు అడగండి; అసలు రసీదులు జాగ్రత్తగా ఉంచండి.', hi: 'हर खर्च वाला अंतिम बिल माँगें और असली रसीदें संभालकर रखें।' },
    },
  ],
  [
    /medical record|prescription|reports?\b|investigation/i,
    {
      where: { en: 'The treating doctor or the hospital medical records desk; lab reports from the lab.', te: 'చికిత్స చేసిన వైద్యుడు లేదా ఆసుపత్రి మెడికల్ రికార్డ్స్ డెస్క్; ల్యాబ్ రిపోర్టులు ల్యాబ్ నుండి.', hi: 'इलाज करने वाले डॉक्टर या अस्पताल का मेडिकल रिकॉर्ड काउंटर; जाँच रिपोर्ट लैब से।' },
      tip: { en: 'Keep prescriptions, scan and test reports together.', te: 'ప్రిస్క్రిప్షన్లు, స్కాన్, టెస్ట్ రిపోర్టులు కలిపి ఉంచండి.', hi: 'पर्चे, स्कैन और जाँच रिपोर्ट एक साथ रखें।' },
    },
  ],
  [
    /nominee/i,
    {
      where: { en: "The nominee's own Aadhaar card and bank passbook.", te: 'నామినీ ఆధార్ కార్డు, బ్యాంకు పాస్‌బుక్.' },
      tip: { en: 'The money is paid to the nominee, so their bank details must be correct.', te: 'డబ్బు నామినీకి చెల్లిస్తారు, కాబట్టి వారి బ్యాంకు వివరాలు సరిగ్గా ఉండాలి.', hi: 'पैसा नॉमिनी को मिलता है, इसलिए उनके बैंक विवरण सही होने चाहिए।' },
    },
  ],
  [
    /identity|id proof|aadhaar|kyc/i,
    {
      where: { en: 'Aadhaar card (or voter ID) of the insured person or claimant.', te: 'బీమా ఉన్న వ్యక్తి లేదా క్లెయిమ్ చేసేవారి ఆధార్ కార్డు (లేదా ఓటర్ ఐడీ).', hi: 'बीमित व्यक्ति या दावा करने वाले का आधार कार्ड (या वोटर आईडी)।' },
      tip: { en: 'The name should match the policy exactly; if not, ask the bank for a name-correction letter.', te: 'పేరు పాలసీలో ఉన్నట్లే ఉండాలి; లేకపోతే బ్యాంకు నుండి పేరు సవరణ లేఖ తీసుకోండి.', hi: 'नाम पॉलिसी से बिल्कुल मिलना चाहिए; न मिले तो बैंक से नाम सुधार पत्र माँगें।' },
    },
  ],
  [
    /bank/i,
    {
      where: { en: 'First page of the bank passbook, or a cancelled cheque.', te: 'బ్యాంకు పాస్‌బుక్ మొదటి పేజీ, లేదా రద్దు చేసిన చెక్.', hi: 'बैंक पासबुक का पहला पेज, या रद्द किया हुआ चेक।' },
      tip: { en: 'It must show the account number, IFSC and name.', te: 'ఖాతా నంబర్, IFSC, పేరు కనిపించాలి.', hi: 'इसमें खाता नंबर, IFSC और नाम दिखना चाहिए।' },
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
      where: { en: 'Village revenue officer (VRO) or the village agriculture assistant.', te: 'గ్రామ రెవెన్యూ అధికారి (VRO) లేదా గ్రామ వ్యవసాయ సహాయకుడు.', hi: 'गाँव के राजस्व अधिकारी (VRO) या गाँव के कृषि सहायक।' },
    },
  ],
  [
    /land|crop.related|pattadar|adangal|tenancy/i,
    {
      where: { en: 'Pattadar passbook or land record (1-B / Adangal) from MeeSeva or the VRO. Tenant farmers: tenancy agreement or, in Andhra Pradesh, the CCRC card.', te: 'మీసేవ లేదా VRO నుండి పట్టాదారు పాస్‌బుక్ / భూ రికార్డు (1-B / అడంగల్). కౌలు రైతులు: కౌలు ఒప్పందం లేదా ఆంధ్రప్రదేశ్‌లో CCRC కార్డు.', hi: 'मी-सेवा या VRO से पट्टादार पासबुक या भूमि रिकॉर्ड (1-B / अडंगल)। बटाईदार किसान: किरायेदारी समझौता, या आंध्र प्रदेश में CCRC कार्ड।' },
    },
  ],
  [
    /damage|survey/i,
    {
      where: { en: 'The village agriculture assistant or Agriculture Extension Officer, who inspects the field.', te: 'పొలాన్ని పరిశీలించే గ్రామ వ్యవసాయ సహాయకుడు లేదా వ్యవసాయ విస్తరణ అధికారి.', hi: 'गाँव के कृषि सहायक या कृषि विस्तार अधिकारी, जो खेत का निरीक्षण करते हैं।' },
      tip: { en: 'For local damage (hail, flood, landslide), inform the insurer or bank within 72 hours.', te: 'స్థానిక నష్టం (వడగండ్లు, వరద) అయితే 72 గంటల్లో బీమా కంపెనీకి లేదా బ్యాంకుకు తెలియజేయండి.', hi: 'स्थानीय नुकसान (ओले, बाढ़, भूस्खलन) पर 72 घंटे के अंदर बीमा कंपनी या बैंक को बताएँ।' },
    },
  ],
  [
    /ear tag/i,
    {
      where: { en: 'The tag on the animal. Take a clear photo of the animal with the tag visible.', te: 'పశువు చెవికి ఉన్న ట్యాగ్. ట్యాగ్ కనిపించేలా ఫోటో తీయండి.', hi: 'पशु पर लगा टैग। टैग साफ़ दिखे, ऐसी पशु की फ़ोटो लें।' },
      tip: { en: 'Keep the tag: it is handed in with the claim ("no tag, no claim").', te: 'ట్యాగ్ జాగ్రత్తగా ఉంచండి: క్లెయిమ్‌తో ఇవ్వాలి ("ట్యాగ్ లేకుంటే క్లెయిమ్ లేదు").', hi: 'टैग संभालकर रखें: यह क्लेम के साथ जमा होता है ("टैग नहीं, तो क्लेम नहीं")।' },
    },
  ],
  [
    /livestock|veterinar|\bvet\b|animal/i,
    {
      where: { en: 'The government veterinary doctor (veterinary dispensary or hospital).', te: 'ప్రభుత్వ పశువైద్యుడు (పశువైద్యశాల).', hi: 'सरकारी पशु डॉक्टर (पशु औषधालय या अस्पताल)।' },
      tip: { en: 'Call the vet before the body is removed; a post-mortem may be needed.', te: 'కళేబరాన్ని తీసేయకముందే పశువైద్యుడిని పిలవండి; పోస్ట్‌మార్టం అవసరం కావచ్చు.', hi: 'शव हटाने से पहले पशु डॉक्टर को बुलाएँ; पोस्टमार्टम की ज़रूरत हो सकती है।' },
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
      where: { en: 'The insurer, the bank branch where the policy is, or the insurer’s website.', te: 'బీమా కంపెనీ, పాలసీ ఉన్న బ్యాంకు శాఖ, లేదా బీమా కంపెనీ వెబ్‌సైట్.', hi: 'बीमा कंपनी, जिस बैंक शाखा में पॉलिसी है, या बीमा कंपनी की वेबसाइट।' },
    },
  ],
]

/** Guidance for a checklist document, or null when we don't have reliable guidance for it. */
export function documentGuide(documentType: string): DocumentGuide | null {
  return GUIDES.find(([pattern]) => pattern.test(documentType))?.[1] ?? null
}

export const NO_GUIDE: Text = {
  en: 'Ask the insurer, the bank or your field worker where to get this.',
  te: 'ఇది ఎక్కడ దొరుకుతుందో బీమా కంపెనీ, బ్యాంకు లేదా ఫీల్డ్ వర్కర్‌ను అడగండి.', hi: 'यह कहाँ मिलेगा, बीमा कंपनी, बैंक या अपने फील्ड वर्कर से पूछें।',
}
