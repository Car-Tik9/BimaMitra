import type { NotificationType, PreferredLanguage } from '@prisma/client'

const copy: Record<
  PreferredLanguage,
  Record<NotificationType, { title: string; message: string }>
> = {
  EN: {
    RENEWAL_30: {
      title: 'Renewal reminder — 30 days',
      message:
        'Your {type} insurance policy expires in 30 days. Please review your renewal requirements with your insurer.',
    },
    RENEWAL_15: {
      title: 'Renewal approaching — 15 days',
      message:
        'Your {type} policy renewal is approaching. Check your policy details and renewal process with your insurer.',
    },
    RENEWAL_7: {
      title: 'Renewal reminder — 7 days',
      message:
        'Your {type} policy expires in 7 days. Please check the renewal information with your insurer.',
    },
    RENEWAL_EXPIRY: {
      title: 'Policy expires today',
      message:
        'Your {type} policy expires today. Please contact your insurer to confirm the available renewal options.',
    },
  },
  TE: {
    RENEWAL_30: {
      title: 'పునరుద్ధరణ గుర్తు — 30 రోజులు',
      message:
        'మీ {type} బీమా పాలసీ 30 రోజుల్లో ముగుస్తుంది. పునరుద్ధరణ అవసరాలను మీ బీమా కంపెనీతో సమీక్షించండి.',
    },
    RENEWAL_15: {
      title: 'పునరుద్ధరణ సమీపంలో — 15 రోజులు',
      message:
        'మీ {type} పాలసీ పునరుద్ధరణ సమీపిస్తోంది. పాలసీ వివరాలు మరియు పునరుద్ధరణ ప్రక్రియను బీమా కంపెనీతో చూడండి.',
    },
    RENEWAL_7: {
      title: 'పునరుద్ధరణ గుర్తు — 7 రోజులు',
      message:
        'మీ {type} పాలసీ 7 రోజుల్లో ముగుస్తుంది. పునరుద్ధరణ సమాచారం కోసం బీమా కంపెనీని సంప్రదించండి.',
    },
    RENEWAL_EXPIRY: {
      title: 'పాలసీ ఈరోజు ముగుస్తుంది',
      message:
        'మీ {type} పాలసీ ఈరోజు ముగుస్తుంది. అందుబాటులో ఉన్న పునరుద్ధరణ ఎంపికలను బీమా కంపెనీతో నిర్ధారించండి.',
    },
  },
  HI: {
    RENEWAL_30: {
      title: 'नवीनीकरण याद — 30 दिन',
      message:
        'आपकी {type} बीमा पॉलिसी 30 दिनों में समाप्त होगी। कृपया बीमा कंपनी के साथ नवीनीकरण आवश्यकताएँ देखें।',
    },
    RENEWAL_15: {
      title: 'नवीनीकरण निकट — 15 दिन',
      message:
        'आपकी {type} पॉलिसी का नवीनीकरण निकट है। पॉलिसी विवरण और नवीनीकरण प्रक्रिया बीमा कंपनी से जाँचें।',
    },
    RENEWAL_7: {
      title: 'नवीनीकरण याद — 7 दिन',
      message:
        'आपकी {type} पॉलिसी 7 दिनों में समाप्त होगी। नवीनीकरण जानकारी के लिए बीमा कंपनी से संपर्क करें।',
    },
    RENEWAL_EXPIRY: {
      title: 'पॉलिसी आज समाप्त',
      message:
        'आपकी {type} पॉलिसी आज समाप्त हो रही है। उपलब्ध नवीनीकरण विकल्पों की पुष्टि बीमा कंपनी से करें।',
    },
  },
}

const typeLabel: Record<PreferredLanguage, Record<string, string>> = {
  EN: {
    HEALTH: 'Health',
    LIFE: 'Life',
    MOTOR: 'Motor',
    CROP: 'Crop',
    LIVESTOCK: 'Livestock',
    OTHER: 'Other',
  },
  TE: {
    HEALTH: 'ఆరోగ్య',
    LIFE: 'జీవిత',
    MOTOR: 'వాహన',
    CROP: 'పంట',
    LIVESTOCK: 'పశువు',
    OTHER: 'ఇతర',
  },
  HI: {
    HEALTH: 'स्वास्थ्य',
    LIFE: 'जीवन',
    MOTOR: 'वाहन',
    CROP: 'फसल',
    LIVESTOCK: 'पशुधन',
    OTHER: 'अन्य',
  },
}

export function buildNotificationCopy(input: {
  language: PreferredLanguage
  notificationType: NotificationType
  insuranceType: string
}) {
  const lang = copy[input.language] ? input.language : 'EN'
  const template = copy[lang][input.notificationType]
  const label = typeLabel[lang][input.insuranceType] ?? input.insuranceType
  return {
    title: template.title,
    message: template.message.replaceAll('{type}', label),
  }
}
