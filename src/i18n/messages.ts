import { hiText } from './hi'
export type Locale = 'en' | 'te' | 'hi'

export type InfoPageId = 'about' | 'privacy' | 'contact' | 'family' | 'worker'

export type Messages = {
  documentTitle: string
  skip: string
  languageLabel: string
  localeEnglish: string
  localeTelugu: string
  appName: string
  tagline: string
  heroTitle: string
  heroBody: string
  heroImageAlt: string
  loginTitle: string
  familyTitle: string
  familyBody: string
  workerTitle: string
  workerBody: string
  continue: string
  home: {
    welcome: string
    chooseContinue: string
    familyRole: string
    workerRole: string
    accountLoginLabel: string
    accountLoginHint: string
    workerLoginLabel: string
    workerLoginHint: string
    mobilePlaceholder: string
    or: string
    newUserNote: string
    protectAlt: string
    stepMobile: string
    stepVerify: string
    stepRegister: string
  }
  featuresTitle: string
  features: {
    coverage: string
    coverageBody: string
    renewal: string
    renewalBody: string
    claims: string
    claimsBody: string
    language: string
    languageBody: string
    fieldWorker: string
    fieldWorkerBody: string
  }
  footerDescription: string
  footerNav: string
  about: string
  privacy: string
  contact: string
  backHome: string
  pages: Record<InfoPageId, { title: string; body: string }>
  auth: {
    /** Login by voice: read the step aloud, and hold the mic to say the number. */
    voice: {
      listen: string
      sayMobile: string
      sayOtp: string
      holdMobile: string
      holdOtp: string
      /** {digits} = the digits heard, spaced; {button} = Continue / Verify */
      heard: string
      /** {count} digits heard of {needed} */
      heardShort: string
      noDigits: string
    }
    familyLoginTitle: string
    familyLoginHelp: string
    workerLoginTitle: string
    workerLoginHelp: string
    mobileLabel: string
    workerIdLabel: string
    workerIdHint: string
    registerLink: string
    registerTitle: string
    registerHelp: string
    haveAccount: string
    nameLabel: string
    stateLabel: string
    statePlaceholder: string
    districtLabel: string
    villageLabel: string
    preferredLanguage: string
    createAccount: string
    otpTitle: string
    otpHelp: string
    verify: string
    resend: string
    resendIn: string
    changeNumber: string
    back: string
    accessTitle: string
    accessBody: string
    sampleWorkers: string
    sampleFamily: string
    logout: string
    signedIn: string
    familySpace: string
    workerSpace: string
    wrongRole: string
    yourPage: string
    waiting: string
    errors: {
      mobile: string
      otp: string
      expired: string
      unknownIndividual: string
      accountInactive: string
      alreadyRegistered: string
      required: string
      workerId: string
      name: string
      place: string
    }
  }
  voice: {
    micLabel: string
    voiceHelp: string
    hint: string
    listening: string
    processing: string
    success: string
    error: string
    speaking: string
    heard: string
    unsupported: string
    denied: string
    noSpeech: string
    network: string
    failed: string
    noOutput: string
    noTeluguVoice: string
    helpReply: string
    switched: string
  }
  dashboard: {
    navLabel: string
    overview: string
    policies: string
    renewals: string
    claims: string
    help: string
    welcome: string
    welcomeBody: string
    policiesTitle: string
    policiesBody: string
    renewalsTitle: string
    renewalsEmpty: string
    claimsTitle: string
    claimsEmpty: string
    helpTitle: string
    helpBody: string
    addPolicy: string
    addFirstPolicy: string
    emptyTitle: string
    emptyBody: string
    uploadSoon: string
    loading: string
    profileLabel: string
    uploadedOn: string
    deletePolicy: string
    deleteConfirm: string
    viewFile: string
    loadError: string
  }
  policyUpload: {
    title: string
    help: string
    insuranceType: string
    chooseType: string
    types: Record<'HEALTH' | 'LIFE' | 'MOTOR' | 'CROP' | 'LIVESTOCK' | 'OTHER', string>
    document: string
    documentHelp: string
    chooseFile: string
    selectedFile: string
    fileSize: string
    preview: string
    progress: string
    cancel: string
    upload: string
    uploading: string
    success: string
    backDashboard: string
    errors: {
      typeRequired: string
      fileRequired: string
      fileType: string
      fileSize: string
      uploadFailed: string
      network: string
    }
  }
  policyForm: {
    title: string
    help: string
    editTitle: string
    editHelp: string
    detailsTitle: string
    continue: string
    insurerName: string
    policyNumber: string
    policyholderName: string
    startDate: string
    expiryDate: string
    sumInsured: string
    premiumAmount: string
    premiumFrequency: string
    chooseFrequency: string
    frequencies: Record<
      'MONTHLY' | 'QUARTERLY' | 'HALF_YEARLY' | 'YEARLY' | 'ONE_TIME' | 'OTHER',
      string
    >
    nomineeName: string
    nomineeNameRequired: string
    categoryTitle: string
    chooseOption: string
    category: {
      HEALTH: Record<'coverageType' | 'membersCovered' | 'preExistingNotes', string>
      LIFE: Record<'lifeAssuredName' | 'termYears' | 'maturityDate', string>
      MOTOR: Record<'vehicleNumber' | 'vehicleMakeModel' | 'vehicleType' | 'registrationYear', string>
      CROP: Record<'cropName' | 'season' | 'landArea' | 'surveyNumber', string>
      LIVESTOCK: Record<'animalType' | 'animalCount' | 'tagNumbers', string>
      OTHER: Record<'description', string>
    }
    categoryOptions: {
      coverageType: Record<'INDIVIDUAL' | 'FAMILY', string>
      vehicleType: Record<'TWO_WHEELER' | 'FOUR_WHEELER' | 'COMMERCIAL' | 'OTHER', string>
    }
    document: string
    documentHelp: string
    chooseFile: string
    existingDocument: string
    attachedDocument: string
    noDocument: string
    progress: string
    saveDraft: string
    saveConfirm: string
    saving: string
    cancel: string
    backDashboard: string
    edit: string
    view: string
    statusDraft: string
    statusConfirmed: string
    untitled: string
    errors: {
      required: string
      dateOrder: string
      fileType: string
      fileSize: string
      saveFailed: string
      loadFailed: string
      network: string
    }
  }
  coverage: {
    nav: string
    open: string
    title: string
    help: string
    detailsTitle: string
    policyNumber: string
    policyholder: string
    insurer: string
    expiryDate: string
    startDate: string
    sumInsured: string
    premium: string
    nominee: string
    viewCoverage: string
    somethingHappened: string
    somethingHappenedHelp: string
    emptyTitle: string
    emptyBody: string
    backDashboard: string
    backCoverage: string
    draftsTitle: string
    loadError: string
    notConfirmed: string
    importantTitle: string
    summaryTitle: string
    coveredTitle: string
    notCoveredTitle: string
    claimStepsTitle: string
    documentsTitle: string
    notesTitle: string
    status: {
      active: string
      endingSoon: string
      endsInDays: string
      endsToday: string
      expired: string
      unknown: string
      inactive: string
    }
  }
  fieldWorker: {
    welcome: string
    assignedFamilies: string
    activeCases: string
    pendingFollowUps: string
    pendingSync: string
    lastSync: string
    findFamily: string
    findFamilyHelp: string
    assistFamily: string
    prepareClaim: string
    continueAssistance: string
    recentActivity: string
    noActivity: string
    continue: string
    searchName: string
    searchMobile: string
    search: string
    openFamily: string
    consentActive: string
    consentNeeded: string
    backDashboard: string
    backFamilies: string
    loadError: string
    language: string
    addPolicyAssist: string
    pendingConfirm: string
    followUps: string
    followUpDescription: string
    addFollowUp: string
    claimHelp: string
    /** The same help, written for the family (claimHelp is for field workers). */
    claimHelpIndividual: string
    incidentType: string
    incidentLocation: string
    affected: string
    incidentDescription: string
    selectFamilyFirst: string
    savedOffline: string
    maybeRelevant: string
    needsVerification: string
    saveClaimPrep: string
    requirements: string
    checklist: string
    status: string
    readyForFamily: string
    familyConfirm: string
    consentFamilyHelp: string
    noConsents: string
    grantConsent: string
    revokeConsent: string
    noAssignedWorkers: string
    workerAccess: string
    addNewFamily: string
    addNewFamilyHelp: string
    familyMobileOnly: string
    langEnglish: string
    langTelugu: string
    langHindi: string
    registrationConsentText: string
    ongoingAssistanceText: string
    registerConsentRequired: string
    sendFamilyOtp: string
    otpSentTo: string
    existingFamilyTitle: string
    existingFamilyBody: string
    requestExistingAccess: string
    existingOtpHelp: string
    renewalsTitle: string
    renewalsHelp: string
    myAssignedFamilies: string
    filterVillage: string
    filterDistrict: string
    activeClaimsCount: string
    pendingFollowUpsCount: string
  }
  myFieldWorker: {
    title: string
    noneAssigned: string
    consentRequired: string
    contactHidden: string
    statusActive: string
    requestAssistance: string
    requestReassignment: string
    loadError: string
  }
  renewals: {
    title: string
    emptyTitle: string
    emptyBody: string
    viewAll: string
    viewPolicy: string
    upcoming: string
    expiringSoon: string
    expired: string
    noExpiry: string
    expiresOn: string
    expiresToday: string
    daysLeft: string
    notifications: string
    notificationsEmpty: string
    markAllRead: string
    markRead: string
    openPolicy: string
    loadError: string
    loading: string
    status: Record<
      | 'ACTIVE'
      | 'RENEWAL_APPROACHING'
      | 'EXPIRING_TODAY'
      | 'EXPIRED'
      | 'UNKNOWN'
      | 'INACTIVE'
      | 'NON_RENEWABLE',
      string
    >
  }
  assistance: {
    needHelp: string
    requestAssistance: string
    requestInformation: string
    myClaimAssistance: string
    claimsSubtitle: string
    claimsTotal: string
    claimsTotalOne: string
    viewAllClaims: string
    continuePreparation: string
    viewClaimDetails: string
    viewSummary: string
    noPolicyLinked: string
    notAssigned: string
    policyLabel: string
    fieldWorkerLabel: string
    pendingDocumentsCount: string
    pendingAssistanceCount: string
    incidentDateMissing: string
    searchClaims: string
    filterStatus: string
    filterAllStatuses: string
    claimsListTitle: string
    claimsListEmpty: string
    backToDashboard: string
    claimAssistance: string
    unassignedAssistance: string
    linkedRequests: string
    sent: string
    received: string
    pending: string
    unread: string
    completed: string
    messages: string
    send: string
    openRequest: string
    requestTypes: Record<string, string>
    statuses: Record<string, string>
  }
  ngos: {
    sectionTitle: string
    sectionSubtitle: string
    disclaimer: string
    loading: string
    loadError: string
    location: string
    whyRecommended: string
    eligibility: string
    officialSource: string
    confirmEligibility: string
    call: string
    email: string
    website: string
    close: string
    countLabel: string
    ngoCardTitle: string
    ngoCardBody: string
    ngoEmpty: string
    viewNgos: string
    schemesCardTitle: string
    schemesCardBody: string
    schemesEmpty: string
    schemesNote: string
    exploreSchemes: string
    ngoPanelTitle: string
    ngoPanelSubtitle: string
    schemesPanelTitle: string
    schemesPanelSubtitle: string
    searchNgos: string
    searchSchemes: string
    filterAll: string
    verification: Record<'VERIFIED' | 'PARTIALLY_VERIFIED' | 'UNVERIFIED', string>
  }
}

const baseMessages: Record<'en' | 'te', Messages> = {
  en: {
    documentTitle: 'Suraksha Saathi — Your Insurance Companion',
    skip: 'Skip to content',
    languageLabel: 'Language',
    localeEnglish: 'English',
    localeTelugu: 'తెలుగు',
    appName: 'Suraksha Saathi',
    tagline: 'Your Insurance Companion',
    heroTitle: 'Understand. Track. Get Support.',
    heroBody: 'Your simple guide for insurance policies, renewal reminders and claim assistance.',
    heroImageAlt: 'A grandmother, parents, and a child standing together outside a village home.',
    loginTitle: 'Choose a login',
    familyTitle: 'My Account',
    familyBody: 'Manage your policies.',
    workerTitle: 'Field Worker Login',
    workerBody: 'Assist individuals.',
    continue: 'Continue',
    home: {
      welcome: 'Welcome to Suraksha Saathi',
      chooseContinue: 'Choose how you want to continue.',
      familyRole: 'Individual',
      workerRole: 'Field Worker',
      accountLoginLabel: 'My Account / Sign Up',
      accountLoginHint: 'Enter your mobile number to manage policies and get claim help.',
      workerLoginLabel: 'Field Worker Login',
      workerLoginHint: 'Enter your authorised field worker mobile number to continue.',
      mobilePlaceholder: 'Enter mobile number (e.g. 9876543210)',
      or: 'Or',
      newUserNote: 'New user? You can complete your registration after mobile verification.',
      protectAlt: 'Family protection illustration',
      stepMobile: 'Mobile',
      stepVerify: 'Verify',
      stepRegister: 'Register',
    },
    featuresTitle: 'What you can do',
    features: {
      coverage: 'Know Your Coverage',
      coverageBody: 'Understand what your policy covers.',
      renewal: 'Track Renewal Dates',
      renewalBody: 'Stay informed about important dates.',
      claims: 'Get Claim Guidance',
      claimsBody: 'Know the documents and steps for claims.',
      language: 'Get Help in Your Language',
      languageBody: 'Access information in English and Telugu.',
      fieldWorker: 'Field Worker Support',
      fieldWorkerBody: 'Get assistance from authorised field workers.',
    },
    footerDescription: 'A simple guide for rural families and the field workers who help them.',
    footerNav: 'Footer',
    about: 'About',
    privacy: 'Privacy',
    contact: 'Contact',
    backHome: 'Back to home',
    pages: {
      about: {
        title: 'About',
        body: 'Suraksha Saathi helps rural families understand insurance, track renewal dates, and get claim guidance.',
      },
      privacy: {
        title: 'Privacy',
        body: 'Account details stay with Suraksha Saathi. We use them only to help with insurance support.',
      },
      contact: {
        title: 'Contact',
        body: 'Contact details will be added in a later release.',
      },
      family: {
        title: 'My Account',
        body: 'Sign in from the home page with your mobile number.',
      },
      worker: {
        title: 'Field Worker Login',
        body: 'Field worker sign-in is coming next. You can go back and keep looking around.',
      },
    },
    auth: {
      voice: {
        listen: 'Listen',
        sayMobile: 'Please say your 10 digit mobile number. Hold the microphone button while you speak.',
        sayOtp: 'We sent a 6 digit code to your phone. Please say the code. Hold the microphone button while you speak.',
        holdMobile: 'Hold the mic and say your number',
        holdOtp: 'Hold the mic and say the code',
        heard: 'I heard {digits}. If this is correct, press {button}. If not, try again or type it.',
        heardShort: 'I heard only {count} of {needed} digits. Please try again, slowly.',
        noDigits: 'I did not hear any numbers. Please try again.',
      },
      familyLoginTitle: 'My Account',
      familyLoginHelp: 'Enter your mobile number.',
      workerLoginTitle: 'Field Worker Login',
      workerLoginHelp: 'Enter your authorised field worker mobile number. Only authorised field workers can sign in.',
      mobileLabel: 'Mobile number',
      workerIdLabel: 'Worker ID',
      workerIdHint: 'It looks like BM-1001.',
      registerLink: 'New user? Register',
      registerTitle: 'Create your account',
      registerHelp: 'Add your name, village, and language to finish creating your account.',
      haveAccount: 'Already registered? Log in',
      nameLabel: 'Full name',
      stateLabel: 'State',
      statePlaceholder: 'Select your state',
      districtLabel: 'District',
      villageLabel: 'Village',
      preferredLanguage: 'Preferred language',
      createAccount: 'Create your account',
      otpTitle: 'Enter the 6-digit code',
      otpHelp: 'Type the code sent for this mobile number.',
      verify: 'Verify',
      resend: 'Resend code',
      resendIn: 'Resend in {seconds}',
      changeNumber: 'Change number',
      back: 'Back',
      accessTitle: 'This number is not authorised',
      accessBody: 'Field worker access is given by Suraksha Saathi. Ask your supervisor to authorise your mobile number. There is no public registration.',
      sampleWorkers: 'Sample workers: {list}.',
      sampleFamily: 'Sample individual: {name}, {mobile}.',
      logout: 'Log out',
      signedIn: 'You are signed in',
      familySpace: 'This is your personal space. Policy details will come later.',
      workerSpace: 'This is your field worker space. Individual visits will come later.',
      wrongRole: 'This page is for a different login.',
      yourPage: 'Go to your page',
      waiting: 'Please wait…',
      errors: {
        mobile: 'Enter a 10-digit mobile number starting with 6, 7, 8, or 9.',
        otp: 'That code is not correct. Please try again.',
        expired: 'The code timed out. Tap resend and try again.',
        unknownIndividual: 'This number is not registered. Create your account first.',
        accountInactive: 'This account is not active. Please contact support.',
        alreadyRegistered: 'This number is already registered. Please log in.',
        required: 'Please fill this in.',
        workerId: 'Enter a worker ID like BM-1001.',
        name: 'Enter the full name.',
        place: 'Enter at least 2 letters.',
      },
    },
    voice: {
      micLabel: 'Microphone',
      voiceHelp: 'Voice Help',
      hint: 'Tap or speak to get help',
      listening: 'Listening…',
      processing: 'Processing…',
      success: 'Success',
      error: 'Error',
      speaking: 'Speaking…',
      heard: 'Heard',
      unsupported: 'Voice input is not available in this browser. Use the language buttons.',
      denied: 'Microphone permission was blocked. Use the language buttons.',
      noSpeech: 'No speech was heard. Tap the microphone and try again.',
      network: 'Voice input needs a connection in this browser. Use the language buttons.',
      failed: 'Voice could not start. Use the language buttons.',
      noOutput: 'This browser cannot speak aloud. The reply is shown on screen.',
      noTeluguVoice: 'This device has no Telugu voice. The words are shown on screen.',
      helpReply:
        'You can learn your coverage, track renewal dates, and get claim help. Sign in with your mobile number.',
      switched: 'English is on.',
    },
    dashboard: {
      navLabel: 'My dashboard',
      overview: 'Overview',
      policies: 'My Policies',
      renewals: 'Renewal Reminders',
      claims: 'Claim Assistance',
      help: 'Help & Support',
      welcome: 'Welcome, {name}',
      welcomeBody: 'Understand your coverage, track important dates, and get claim help in one place.',
      policiesTitle: 'My Policies',
      policiesBody: 'Policies you add will appear here.',
      renewalsTitle: 'Renewal Reminders',
      renewalsEmpty: 'No renewal reminders yet. Add a policy to track important dates.',
      claimsTitle: 'My Claim Assistance',
      claimsEmpty: 'No claim preparations yet. Start a claim to track documents and next steps.',
      helpTitle: 'Help & Support',
      helpBody: 'Use Voice Help or switch language anytime. Field workers can also guide you.',
      addPolicy: 'Add insurance policy',
      addFirstPolicy: 'Add Your First Policy',
      emptyTitle: "You haven't added any insurance policies yet.",
      emptyBody:
        'Add your insurance policy to understand your coverage, track important dates and get claim assistance.',
      uploadSoon: 'Policy upload will be available in the next step.',
      loading: 'Loading your dashboard…',
      profileLabel: 'Signed in as {name}',
      uploadedOn: 'Updated {date}',
      deletePolicy: 'Delete',
      deleteConfirm: 'Delete this policy?',
      viewFile: 'View document',
      loadError: 'Could not load your policies. Please try again.',
    },
    policyUpload: {
      title: 'Add insurance policy',
      help: 'Upload your policy document. We store it securely and show only the details you provide.',
      insuranceType: 'Insurance type',
      chooseType: 'Select insurance type',
      types: {
        HEALTH: 'Health Insurance',
        LIFE: 'Life Insurance',
        MOTOR: 'Motor Insurance',
        CROP: 'Crop Insurance',
        LIVESTOCK: 'Livestock Insurance',
        OTHER: 'Other',
      },
      document: 'Policy document',
      documentHelp: 'PDF, JPG or PNG. Maximum 10 MB.',
      chooseFile: 'Choose file',
      selectedFile: 'Selected file',
      fileSize: 'Size',
      preview: 'Preview',
      progress: 'Upload progress',
      cancel: 'Cancel',
      upload: 'Upload Policy',
      uploading: 'Uploading…',
      success: 'Policy uploaded successfully.',
      backDashboard: 'Back to dashboard',
      errors: {
        typeRequired: 'Select an insurance type.',
        fileRequired: 'Choose a policy document to upload.',
        fileType: 'Upload a PDF, JPG or PNG document.',
        fileSize: 'File must be 10 MB or smaller.',
        uploadFailed: 'Upload failed. Please try again.',
        network: 'The policy service is unavailable.',
      },
    },
    policyForm: {
      title: 'Add insurance policy',
      help: 'Enter your policy details. You can save a draft and finish later, or confirm when the details are complete.',
      editTitle: 'Edit policy',
      editHelp: 'Update the policy details you entered. OCR can fill this same form later.',
      detailsTitle: 'Policy details',
      continue: 'Continue',
      insurerName: 'Insurance company',
      policyNumber: 'Policy number',
      policyholderName: 'Policyholder name',
      startDate: 'Policy start date',
      expiryDate: 'Policy expiry date',
      sumInsured: 'Sum insured (₹)',
      premiumAmount: 'Premium amount (₹)',
      premiumFrequency: 'Premium payment frequency',
      chooseFrequency: 'Select frequency',
      frequencies: {
        MONTHLY: 'Monthly',
        QUARTERLY: 'Quarterly',
        HALF_YEARLY: 'Half-yearly',
        YEARLY: 'Yearly',
        ONE_TIME: 'One-time',
        OTHER: 'Other',
      },
      nomineeName: 'Nominee name (optional)',
      nomineeNameRequired: 'Nominee name',
      categoryTitle: 'Category details',
      chooseOption: 'Select an option',
      category: {
        HEALTH: {
          coverageType: 'Coverage type',
          membersCovered: 'Members covered',
          preExistingNotes: 'Pre-existing conditions (optional)',
        },
        LIFE: {
          lifeAssuredName: 'Life assured name',
          termYears: 'Policy term (years)',
          maturityDate: 'Maturity date',
        },
        MOTOR: {
          vehicleNumber: 'Vehicle number',
          vehicleMakeModel: 'Make and model',
          vehicleType: 'Vehicle type',
          registrationYear: 'Registration year',
        },
        CROP: {
          cropName: 'Crop name',
          season: 'Season',
          landArea: 'Land area',
          surveyNumber: 'Survey number',
        },
        LIVESTOCK: {
          animalType: 'Animal type',
          animalCount: 'Number of animals',
          tagNumbers: 'Tag / ID numbers',
        },
        OTHER: {
          description: 'Description',
        },
      },
      categoryOptions: {
        coverageType: {
          INDIVIDUAL: 'Individual',
          FAMILY: 'Family',
        },
        vehicleType: {
          TWO_WHEELER: 'Two-wheeler',
          FOUR_WHEELER: 'Four-wheeler',
          COMMERCIAL: 'Commercial',
          OTHER: 'Other',
        },
      },
      document: 'Policy document (optional)',
      documentHelp: 'Attach a PDF, JPG or PNG if you have it. Maximum 10 MB.',
      chooseFile: 'Choose file',
      existingDocument: 'Current document',
      attachedDocument: 'Attached document: {name}',
      noDocument: 'No document attached.',
      progress: 'Upload progress',
      saveDraft: 'Save Draft',
      saveConfirm: 'Save & Confirm',
      saving: 'Saving…',
      cancel: 'Cancel',
      backDashboard: 'Back to dashboard',
      edit: 'Edit',
      view: 'View',
      statusDraft: 'Draft',
      statusConfirmed: 'Confirmed',
      untitled: 'Untitled policy',
      errors: {
        required: 'This field is required.',
        dateOrder: 'Expiry date must be on or after the start date.',
        fileType: 'Upload a PDF, JPG or PNG document.',
        fileSize: 'File must be 10 MB or smaller.',
        saveFailed: 'Could not save the policy. Please try again.',
        loadFailed: 'Could not load this policy.',
        network: 'The policy service is unavailable.',
      },
    },
    coverage: {
      nav: 'My Coverage',
      open: 'Open My Coverage',
      title: 'My Coverage',
      help: 'See your confirmed policies in simple words, check important dates, and learn what to do for a claim.',
      detailsTitle: 'Coverage details',
      policyNumber: 'Policy number',
      policyholder: 'Policyholder',
      insurer: 'Insurance company',
      expiryDate: 'Expiry date',
      startDate: 'Start date',
      sumInsured: 'Sum insured',
      premium: 'Premium',
      nominee: 'Nominee',
      viewCoverage: 'View Coverage',
      somethingHappened: 'Something happened?',
      somethingHappenedHelp: 'Need help understanding what to do next?',
      emptyTitle: 'No confirmed policies yet',
      emptyBody: 'Confirm a policy to see your coverage here in simple language.',
      backDashboard: 'Back to dashboard',
      backCoverage: 'Back to My Policies',
      draftsTitle: 'Draft policies',
      loadError: 'Could not load coverage. Please try again.',
      notConfirmed: 'Only confirmed policies appear in My Coverage.',
      importantTitle: 'Important policy details',
      summaryTitle: 'What this cover means',
      coveredTitle: 'Usually covered',
      notCoveredTitle: 'Usually not covered',
      claimStepsTitle: 'Steps to make a claim',
      documentsTitle: 'Documents you may need',
      notesTitle: 'Remember',
      status: {
        active: 'Active',
        endingSoon: 'Ending soon',
        endsInDays: 'Ends in {days} days',
        endsToday: 'Ends today',
        expired: 'Expired',
        unknown: 'Unknown',
        inactive: 'Not active',
      },
    },
    fieldWorker: {
      welcome: 'Welcome, {name}',
      assignedFamilies: 'Assigned Individuals',
      activeCases: 'Active Assistance Cases',
      pendingFollowUps: 'Pending Follow-ups',
      pendingSync: 'Pending Synchronisation',
      lastSync: 'Last sync',
      findFamily: 'Find an Individual',
      findFamilyHelp: 'Search only individuals assigned to you. Access needs individual consent.',
      assistFamily: 'Assist an Individual',
      prepareClaim: 'Prepare a Claim',
      continueAssistance: 'Continue Pending Assistance',
      recentActivity: 'Recent activity',
      noActivity: 'No assistance activity yet.',
      continue: 'Continue',
      searchName: 'Search by individual name',
      searchMobile: 'Exact mobile number',
      search: 'Search',
      openFamily: 'Open individual',
      consentActive: 'Consent active',
      consentNeeded: 'Individual consent required before viewing details',
      backDashboard: 'Back to dashboard',
      backFamilies: 'Back to individuals',
      loadError: 'Could not load field worker data. Please try again.',
      language: 'Preferred language',
      addPolicyAssist: 'Help add a policy',
      pendingConfirm: 'Waiting for individual confirmation',
      followUps: 'Follow-ups',
      followUpDescription: 'Follow-up description',
      addFollowUp: 'Add follow-up',
      claimHelp: 'Prepare claim documents with the individual. This does not submit or approve a claim.',
      claimHelpIndividual: 'Get your claim papers ready step by step. This does not send or approve a claim; the insurer decides.',
      incidentType: 'What happened?',
      incidentLocation: 'Incident location',
      affected: 'Affected person or property',
      incidentDescription: 'Brief description',
      selectFamilyFirst: 'Open an authorised individual first, then prepare a claim.',
      savedOffline: 'Saved as a local draft. It will sync when you are online again.',
      maybeRelevant: 'May be relevant — confirm with the individual',
      needsVerification: 'Needs further verification',
      saveClaimPrep: 'Save claim preparation',
      requirements: 'Claim requirements',
      checklist: 'Document checklist',
      status: 'Status',
      readyForFamily: 'Ready for individual review',
      familyConfirm: 'Confirm information is correct',
      consentFamilyHelp:
        'You can allow an assigned field worker to view relevant policy information, help update details, prepare claim documents, and record assistance notes. You can revoke access anytime.',
      noConsents: 'No field worker access granted yet.',
      grantConsent: 'Grant access',
      revokeConsent: 'Revoke access',
      noAssignedWorkers: 'No field worker is assigned to you yet.',
      workerAccess: 'Field worker access',
      addNewFamily: 'Add Individual',
      addNewFamilyHelp:
        'Register an individual only with their participation. OTP goes to their mobile. You cannot create an account without their consent.',
      familyMobileOnly: 'Use the individual’s mobile number, not your own.',
      langEnglish: 'English',
      langTelugu: 'Telugu',
      langHindi: 'Hindi',
      registrationConsentText:
        'The individual agrees that Suraksha Saathi may create their account with help from this field worker, and that they can log in later with this mobile number.',
      ongoingAssistanceText:
        'The individual also agrees to assign this field worker for ongoing assistance. They can revoke access later.',
      registerConsentRequired: 'Registration consent from the individual is required.',
      sendFamilyOtp: 'Send OTP to individual mobile',
      otpSentTo: 'Enter the OTP sent to {mobile}.',
      existingFamilyTitle: 'This mobile is already registered',
      existingFamilyBody:
        'An account already exists for {mobile}. Do not create another account. Ask the individual to authorise your assistance with OTP.',
      requestExistingAccess: 'Request individual authorisation',
      existingOtpHelp:
        'OTP was sent to {mobile}. After they share the code, you can assist this individual.',
      myAssignedFamilies: 'My Assigned Individuals',
      filterVillage: 'Filter by village',
      filterDistrict: 'Filter by district',
      activeClaimsCount: 'Active claim preparations',
      pendingFollowUpsCount: 'Pending follow-ups',
      renewalsTitle: 'Policy renewal reminders',
      renewalsHelp:
        'Help the individual understand upcoming renewals. You cannot renew or change their policy from here.',
    },
    myFieldWorker: {
      title: 'My Field Worker',
      noneAssigned: 'No field worker is assigned to you yet.',
      consentRequired:
        'A field worker is assigned, but assistance is shown only when your consent is active.',
      contactHidden: 'Contact number is available when assistance consent is active.',
      statusActive: 'Active assignment',
      requestAssistance: 'Request assistance',
      requestReassignment: 'Request reassignment',
      loadError: 'Could not load your field worker details.',
    },
    renewals: {
      title: 'Renewal Reminders',
      emptyTitle: 'No upcoming policy renewals.',
      emptyBody: "We'll let you know when your saved policies are approaching their expiry dates.",
      viewAll: 'View all reminders',
      viewPolicy: 'View policy',
      upcoming: 'Upcoming',
      expiringSoon: 'Expiring soon',
      expired: 'Expired',
      noExpiry: 'No expiry information',
      expiresOn: 'Expires {date}',
      expiresToday: 'Expires today',
      daysLeft: '{days} days left',
      notifications: 'Notifications',
      notificationsEmpty: 'No notifications yet.',
      markAllRead: 'Mark all as read',
      markRead: 'Mark as read',
      openPolicy: 'Open policy',
      loadError: 'Could not load renewal reminders. Please try again.',
      loading: 'Loading reminders…',
      status: {
        ACTIVE: 'Active',
        RENEWAL_APPROACHING: 'Renewal approaching',
        EXPIRING_TODAY: 'Expiring today',
        EXPIRED: 'Expired',
        UNKNOWN: 'Unknown',
        INACTIVE: 'Inactive',
        NON_RENEWABLE: 'Not renewable',
      },
    },
    assistance: {
      needHelp: 'Need Help With Your Claim?',
      requestAssistance: 'Request Assistance',
      requestInformation: 'Request Information From Individual',
      myClaimAssistance: 'My Claim Assistance',
      claimsSubtitle: 'Track and manage your claim preparation.',
      claimsTotal: '{count} claims being prepared',
      claimsTotalOne: '1 claim being prepared',
      viewAllClaims: 'View all claims ({count})',
      continuePreparation: 'Continue Preparation',
      viewClaimDetails: 'View Claim Details',
      viewSummary: 'View Summary',
      noPolicyLinked: 'No policy linked',
      notAssigned: 'Not assigned',
      policyLabel: 'Policy',
      fieldWorkerLabel: 'Field worker',
      pendingDocumentsCount: '{count} pending documents',
      pendingAssistanceCount: '{count} pending assistance',
      incidentDateMissing: 'Incident date not added',
      searchClaims: 'Search by reference, type, or policy',
      filterStatus: 'Status',
      filterAllStatuses: 'All statuses',
      claimsListTitle: 'All claim preparations',
      claimsListEmpty: 'No claims match your search.',
      backToDashboard: 'Back to dashboard',
      claimAssistance: 'Claim Assistance',
      unassignedAssistance: 'Unassigned Claim Assistance',
      linkedRequests: 'Linked requests',
      sent: 'Sent',
      received: 'Received',
      pending: 'Pending',
      unread: 'Unread / action needed',
      completed: 'Completed',
      messages: 'Messages',
      send: 'Send',
      openRequest: 'Open request',
      requestTypes: {
        UNDERSTAND_REQUIREMENTS: 'Understand requirements',
        IDENTIFY_POLICY: 'Identify a policy',
        COMPLETE_INCIDENT_DETAILS: 'Complete incident details',
        UNDERSTAND_DOCUMENTS: 'Understand documents',
        HELP_UPLOADING_DOCUMENTS: 'Help uploading documents',
        GENERAL_CLAIM_ASSISTANCE: 'General claim assistance',
        MISSING_DOCUMENTS: 'Missing documents',
        ADDITIONAL_INCIDENT_DETAILS: 'Additional incident details',
        POLICY_INFORMATION: 'Policy information',
        INSURED_PERSON_CONFIRMATION: 'Insured-person confirmation',
        DOCUMENT_CLARIFICATION: 'Document clarification',
        REVIEW_ENTERED_DETAILS: 'Review entered details',
        OTHER_INFORMATION: 'Other information',
      },
      statuses: {
        REQUESTED: 'Requested',
        ACCEPTED: 'Accepted',
        IN_PROGRESS: 'In progress',
        WAITING_FOR_INDIVIDUAL: 'Waiting for individual',
        WAITING_FOR_FIELD_WORKER: 'Waiting for field worker',
        RESPONDED: 'Responded',
        COMPLETED: 'Completed',
        CANCELLED: 'Cancelled',
      },
    },
    ngos: {
      sectionTitle: 'Additional Support',
      sectionSubtitle: 'Optional help near you. You can continue your claim without opening these.',
      disclaimer:
        'An NGO recommendation does not mean the organisation handles insurance claims or that your insurance claim is approved. This is additional support you can use if insurance does not cover your situation.',
      loading: 'Looking for organisations that may help…',
      loadError: 'Could not load organisation suggestions. Please try again.',
      location: 'Location',
      whyRecommended: 'Why recommended',
      eligibility: 'Who can use',
      officialSource: 'Official source',
      confirmEligibility: 'Confirm eligibility and benefits from official scheme rules before applying.',
      call: 'Call',
      email: 'Email',
      website: 'Website',
      close: 'Close',
      countLabel: '{count} suggestions',
      ngoCardTitle: 'NGOs Near You',
      ngoCardBody: 'Organisations that may provide additional support.',
      ngoEmpty: 'No matching organisations found in your area yet.',
      viewNgos: 'View NGOs',
      schemesCardTitle: 'Government Schemes & Services',
      schemesCardBody: 'Government benefits and schemes that may be relevant to your situation.',
      schemesEmpty: 'No matching government schemes found for this claim type yet.',
      schemesNote: 'Visit the nearest government office for more details about these schemes.',
      exploreSchemes: 'Explore Schemes',
      ngoPanelTitle: 'NGOs Near You',
      ngoPanelSubtitle: 'Trusted organisations that may help. Contact them to confirm current services.',
      schemesPanelTitle: 'Government Schemes & Services',
      schemesPanelSubtitle: 'These are government programmes, not NGOs.',
      searchNgos: 'Search organisations',
      searchSchemes: 'Search schemes',
      filterAll: 'All',
      verification: {
        VERIFIED: 'Verified',
        PARTIALLY_VERIFIED: 'Partially verified',
        UNVERIFIED: 'Not yet verified',
      },
    },
  },
  te: {
    documentTitle: 'Suraksha Saathi — మీ బీమా తోడు',
    skip: 'ముఖ్యమైన భాగానికి వెళ్లండి',
    languageLabel: 'భాష',
    localeEnglish: 'English',
    localeTelugu: 'తెలుగు',
    appName: 'Suraksha Saathi',
    tagline: 'మీ బీమా తోడు',
    heroTitle: 'అర్థం చేసుకోండి. గమనించండి. సహాయం పొందండి.',
    heroBody: 'పాలసీలు, పునరుద్ధరణ గుర్తులు మరియు క్లెయిమ్ సహాయం కోసం మీ సులభమైన మార్గదర్శి.',
    heroImageAlt: 'గ్రామంలో ఇంటి ముందు నిల్చున్న అమ్మమ్మ, తల్లిదండ్రులు మరియు పిల్లవాడు.',
    loginTitle: 'లాగిన్ ఎంచుకోండి',
    familyTitle: 'నా ఖాతా',
    familyBody: 'మీ పాలసీలను చూసుకోండి.',
    workerTitle: 'ఫీల్డ్ వర్కర్ లాగిన్',
    workerBody: 'వ్యక్తులకు సహాయం చేయండి.',
    continue: 'కొనసాగండి',
    home: {
      welcome: 'Suraksha Saathiకు స్వాగతం',
      chooseContinue: 'మీరు ఎలా కొనసాగాలో ఎంచుకోండి.',
      familyRole: 'వ్యక్తి',
      workerRole: 'ఫీల్డ్ వర్కర్',
      accountLoginLabel: 'నా ఖాతా / నమోదు',
      accountLoginHint: 'పాలసీలు చూసుకోవడానికి మరియు క్లెయిమ్ సహాయం పొందడానికి మొబైల్ నంబర్ ఇవ్వండి.',
      workerLoginLabel: 'ఫీల్డ్ వర్కర్ లాగిన్',
      workerLoginHint: 'కొనసాగడానికి మీ అనుమతి ఉన్న ఫీల్డ్ వర్కర్ మొబైల్ నంబర్ ఇవ్వండి.',
      mobilePlaceholder: 'మొబైల్ నంబర్ ఇవ్వండి (ఉదా. 9876543210)',
      or: 'లేదా',
      newUserNote: 'కొత్త వాడుకరా? మొబైల్ నిర్ధారణ తర్వాత నమోదు పూర్తి చేయవచ్చు.',
      protectAlt: 'కుటుంబ రక్షణ చిత్రం',
      stepMobile: 'మొబైల్',
      stepVerify: 'నిర్ధారణ',
      stepRegister: 'నమోదు',
    },
    featuresTitle: 'మీరు ఏం చేయవచ్చు',
    features: {
      coverage: 'మీ రక్షణ తెలుసుకోండి',
      coverageBody: 'మీ పాలసీ ఏం కవర్ చేస్తుందో అర్థం చేసుకోండి.',
      renewal: 'పునరుద్ధరణ తేదీలు గమనించండి',
      renewalBody: 'ముఖ్యమైన తేదీలు తెలుసుకోండి.',
      claims: 'క్లెయిమ్ మార్గదర్శకం పొందండి',
      claimsBody: 'క్లెయిమ్‌కు కావాల్సిన పత్రాలు మరియు దశలు తెలుసుకోండి.',
      language: 'మీ భాషలో సహాయం',
      languageBody: 'ఇంగ్లీష్ మరియు తెలుగులో సమాచారం పొందండి.',
      fieldWorker: 'ఫీల్డ్ వర్కర్ సహాయం',
      fieldWorkerBody: 'అనుమతి ఉన్న ఫీల్డ్ వర్కర్ల నుంచి సహాయం పొందండి.',
    },
    footerDescription: 'గ్రామీణ కుటుంబాలకు మరియు వారికి సహాయం చేసే ఫీల్డ్ వర్కర్లకు ఒక సులభమైన మార్గదర్శి.',
    footerNav: 'ఫుటర్',
    about: 'గురించి',
    privacy: 'గోప్యత',
    contact: 'సంప్రదించండి',
    backHome: 'హోమ్‌కు తిరిగి వెళ్లండి',
    pages: {
      about: {
        title: 'గురించి',
        body: 'Suraksha Saathi గ్రామీణ కుటుంబాలకు బీమా అర్థం చేసుకోవడంలో, పునరుద్ధరణ తేదీలు గమనించడంలో, క్లెయిమ్ సహాయంలో తోడ్పడుతుంది.',
      },
      privacy: {
        title: 'గోప్యత',
        body: 'ఖాతా వివరాలు Suraksha Saathi వద్ద ఉంటాయి. బీమా సహాయం కోసమే వాడతాం.',
      },
      contact: {
        title: 'సంప్రదించండి',
        body: 'సంప్రదింపు వివరాలు తర్వాతి విడుదలలో వస్తాయి.',
      },
      family: {
        title: 'నా ఖాతా',
        body: 'హోమ్ పేజీ నుండి మీ మొబైల్ నంబర్‌తో సైన్ ఇన్ చేయండి.',
      },
      worker: {
        title: 'ఫీల్డ్ వర్కర్ లాగిన్',
        body: 'ఫీల్డ్ వర్కర్ లాగిన్ తర్వాత వస్తుంది. వెనక్కి వెళ్లి చూస్తూ ఉండవచ్చు.',
      },
    },
    auth: {
      voice: {
        listen: 'వినండి',
        sayMobile: 'దయచేసి మీ 10 అంకెల మొబైల్ నంబర్ చెప్పండి. మాట్లాడుతున్నంత సేపు మైక్ బటన్ నొక్కి పట్టుకోండి.',
        sayOtp: 'మీ ఫోన్‌కు 6 అంకెల కోడ్ పంపాము. దయచేసి ఆ కోడ్ చెప్పండి. మాట్లాడుతున్నంత సేపు మైక్ బటన్ నొక్కి పట్టుకోండి.',
        holdMobile: 'మైక్ నొక్కి పట్టి నంబర్ చెప్పండి',
        holdOtp: 'మైక్ నొక్కి పట్టి కోడ్ చెప్పండి',
        heard: 'నేను విన్నది {digits}. ఇది సరైనదైతే “{button}” నొక్కండి. కాకపోతే మళ్లీ ప్రయత్నించండి లేదా టైప్ చేయండి.',
        heardShort: '{needed} అంకెలలో {count} మాత్రమే విన్నాను. దయచేసి నెమ్మదిగా మళ్లీ చెప్పండి.',
        noDigits: 'నాకు అంకెలు వినిపించలేదు. దయచేసి మళ్లీ ప్రయత్నించండి.',
      },
      familyLoginTitle: 'నా ఖాతా',
      familyLoginHelp: 'మీ మొబైల్ నంబర్ ఇవ్వండి.',
      workerLoginTitle: 'ఫీల్డ్ వర్కర్ లాగిన్',
      workerLoginHelp: 'మీ అనుమతి ఉన్న ఫీల్డ్ వర్కర్ మొబైల్ నంబర్ ఇవ్వండి. అనుమతి ఉన్న ఫీల్డ్ వర్కర్లు మాత్రమే లాగిన్ అవ్వగలరు.',
      mobileLabel: 'మొబైల్ నంబర్',
      workerIdLabel: 'వర్కర్ ఐడీ',
      workerIdHint: 'ఇది BM-1001 లాగా ఉంటుంది.',
      registerLink: 'కొత్త వినియోగదారా? నమోదు చేయండి',
      registerTitle: 'మీ ఖాతాను సృష్టించండి',
      registerHelp: 'ఖాతా సృష్టించడానికి పేరు, గ్రామం మరియు భాష ఇవ్వండి.',
      haveAccount: 'ఇప్పటికే నమోదు అయ్యారా? లాగిన్ చేయండి',
      nameLabel: 'పూర్తి పేరు',
      stateLabel: 'రాష్ట్రం',
      statePlaceholder: 'రాష్ట్రం ఎంచుకోండి',
      districtLabel: 'జిల్లా',
      villageLabel: 'గ్రామం',
      preferredLanguage: 'ఇష్టమైన భాష',
      createAccount: 'ఖాతా సృష్టించండి',
      otpTitle: '6 అంకెల కోడ్ ఇవ్వండి',
      otpHelp: 'ఈ మొబైల్ నంబర్ కోసం వచ్చిన కోడ్ టైప్ చేయండి.',
      verify: 'నిర్ధారించండి',
      resend: 'కోడ్ మళ్లీ పంపండి',
      resendIn: '{seconds} సెకన్ల తర్వాత మళ్లీ పంపండి',
      changeNumber: 'నంబర్ మార్చండి',
      back: 'వెనక్కి',
      accessTitle: 'ఈ నంబర్‌కు అనుమతి లేదు',
      accessBody: 'ఫీల్డ్ వర్కర్ యాక్సెస్ Suraksha Saathi ఇస్తుంది. మీ సూపర్‌వైజర్‌ను మీ మొబైల్ నంబర్‌ను అనుమతించమని అడగండి. పబ్లిక్ నమోదు లేదు.',
      sampleWorkers: 'ఉదాహరణ వర్కర్లు: {list}.',
      sampleFamily: 'ఉదాహరణ వ్యక్తి: {name}, {mobile}.',
      logout: 'లాగ్ అవుట్',
      signedIn: 'మీరు లాగిన్ అయ్యారు',
      familySpace: 'ఇది మీ వ్యక్తిగత స్థలం. పాలసీ వివరాలు తర్వాత వస్తాయి.',
      workerSpace: 'ఇది మీ ఫీల్డ్ వర్కర్ స్థలం. వ్యక్తి సందర్శనలు తర్వాత వస్తాయి.',
      wrongRole: 'ఈ పేజీ వేరే లాగిన్ కోసం.',
      yourPage: 'మీ పేజీకి వెళ్లండి',
      waiting: 'ఒక్క క్షణం…',
      errors: {
        mobile: '6, 7, 8 లేదా 9తో మొదలయ్యే 10 అంకెల మొబైల్ నంబర్ ఇవ్వండి.',
        otp: 'కోడ్ సరిపోలలేదు. మళ్లీ ప్రయత్నించండి.',
        expired: 'కోడ్ సమయం ముగిసింది. మళ్లీ పంపండి నొక్కి ప్రయత్నించండి.',
        unknownIndividual: 'ఈ నంబర్ నమోదు కాలేదు. ముందు మీ ఖాతా సృష్టించండి.',
        accountInactive: 'ఈ ఖాతా క్రియాశీలంగా లేదు. దయచేసి సహాయం కోసం సంప్రదించండి.',
        alreadyRegistered: 'ఈ నంబర్ ఇప్పటికే నమోదు అయింది. లాగిన్ చేయండి.',
        required: 'దయచేసి ఇది పూరించండి.',
        workerId: 'BM-1001 లాంటి వర్కర్ ఐడీ ఇవ్వండి.',
        name: 'పూర్తి పేరు ఇవ్వండి.',
        place: 'కనీసం 2 అక్షరాలు ఇవ్వండి.',
      },
    },
    voice: {
      micLabel: 'మైక్రోఫోన్',
      voiceHelp: 'వాయిస్ సహాయం',
      hint: 'సహాయం కోసం నొక్కండి లేదా మాట్లాడండి',
      listening: 'వింటున్నాం…',
      processing: 'ప్రాసెస్ అవుతోంది…',
      success: 'సఫలమైంది',
      error: 'లోపం',
      speaking: 'మాట్లాడుతున్నాం…',
      heard: 'విన్నది',
      unsupported: 'ఈ బ్రౌజర్‌లో వాయిస్ ఇన్‌పుట్ లేదు. భాష బటన్లు వాడండి.',
      denied: 'మైక్రోఫోన్ అనుమతి ఆగిపోయింది. భాష బటన్లు వాడండి.',
      noSpeech: 'మాట వినిపించలేదు. మైక్రోఫోన్ నొక్కి మళ్లీ ప్రయత్నించండి.',
      network: 'ఈ బ్రౌజర్‌లో వాయిస్‌కు కనెక్షన్ కావాలి. భాష బటన్లు వాడండి.',
      failed: 'వాయిస్ ప్రారంభం కాలేదు. భాష బటన్లు వాడండి.',
      noOutput: 'ఈ బ్రౌజర్ పైకి మాట్లాడలేదు. సమాధానం తెరపై కనిపిస్తుంది.',
      noTeluguVoice: 'ఈ పరికరంలో తెలుగు వాయిస్ లేదు. మాటలు తెరపై కనిపిస్తాయి.',
      helpReply:
        'మీ రక్షణ, పునరుద్ధరణ తేదీలు మరియు క్లెయిమ్ సహాయం ఇక్కడ ఉన్నాయి. మీ మొబైల్ నంబర్‌తో సైన్ ఇన్ చేయండి.',
      switched: 'ఇప్పుడు తెలుగులో మాట్లాడతాను.',
    },
    dashboard: {
      navLabel: 'నా డాష్‌బోర్డ్',
      overview: 'అవలోకనం',
      policies: 'నా పాలసీలు',
      renewals: 'పునరుద్ధరణ గుర్తులు',
      claims: 'క్లెయిమ్ సహాయం',
      help: 'సహాయం & మద్దతు',
      welcome: 'స్వాగతం, {name}',
      welcomeBody: 'మీ రక్షణ అర్థం చేసుకోండి, ముఖ్యమైన తేదీలు గమనించండి, క్లెయిమ్ సహాయం ఒకే చోట పొందండి.',
      policiesTitle: 'నా పాలసీలు',
      policiesBody: 'మీరు జోడించే పాలసీలు ఇక్కడ కనిపిస్తాయి.',
      renewalsTitle: 'పునరుద్ధరణ గుర్తులు',
      renewalsEmpty: 'ఇంకా పునరుద్ధరణ గుర్తులు లేవు. ముఖ్యమైన తేదీలు గమనించడానికి పాలసీ జోడించండి.',
      claimsTitle: 'నా క్లెయిమ్ సహాయం',
      claimsEmpty: 'ఇంకా క్లెయిమ్ సిద్ధతలు లేవు. పత్రాలు మరియు తదుపరి దశలు ట్రాక్ చేయడానికి క్లెయిమ్ ప్రారంభించండి.',
      helpTitle: 'సహాయం & మద్దతు',
      helpBody: 'ఎప్పుడైనా వాయిస్ సహాయం వాడండి లేదా భాష మార్చండి. ఫీల్డ్ వర్కర్లు కూడా మీకు సహాయం చేయగలరు.',
      addPolicy: 'బీమా పాలసీ జోడించండి',
      addFirstPolicy: 'మీ మొదటి పాలసీ జోడించండి',
      emptyTitle: 'మీరు ఇంకా ఏ బీమా పాలసీలు జోడించలేదు.',
      emptyBody:
        'మీ రక్షణ అర్థం చేసుకోవడానికి, ముఖ్యమైన తేదీలు గమనించడానికి మరియు క్లెయిమ్ సహాయం పొందడానికి మీ బీమా పాలసీని జోడించండి.',
      uploadSoon: 'పాలసీ అప్‌లోడ్ తర్వాతి దశలో అందుబాటులో ఉంటుంది.',
      loading: 'మీ డాష్‌బోర్డ్ లోడ్ అవుతోంది…',
      profileLabel: '{name}గా లాగిన్ అయ్యారు',
      uploadedOn: '{date}న నవీకరించబడింది',
      deletePolicy: 'తొలగించు',
      deleteConfirm: 'ఈ పాలసీని తొలగించాలా?',
      viewFile: 'పత్రం చూడండి',
      loadError: 'మీ పాలసీలు లోడ్ కాలేదు. మళ్లీ ప్రయత్నించండి.',
    },
    policyUpload: {
      title: 'బీమా పాలసీ జోడించండి',
      help: 'మీ పాలసీ పత్రాన్ని అప్‌లోడ్ చేయండి. మేము దానిని సురక్షితంగా ఉంచుతాము మరియు మీరు ఇచ్చిన వివరాలు మాత్రమే చూపుతాము.',
      insuranceType: 'బీమా రకం',
      chooseType: 'బీమా రకం ఎంచుకోండి',
      types: {
        HEALTH: 'ఆరోగ్య బీమా',
        LIFE: 'జీవిత బీమా',
        MOTOR: 'వాహన బీమా',
        CROP: 'పంట బీమా',
        LIVESTOCK: 'పశువుల బీమా',
        OTHER: 'ఇతరం',
      },
      document: 'పాలసీ పత్రం',
      documentHelp: 'PDF, JPG లేదా PNG. గరిష్టం 10 MB.',
      chooseFile: 'ఫైల్ ఎంచుకోండి',
      selectedFile: 'ఎంచుకున్న ఫైల్',
      fileSize: 'పరిమాణం',
      preview: 'ప్రివ్యూ',
      progress: 'అప్‌లోడ్ పురోగతి',
      cancel: 'రద్దు',
      upload: 'పాలసీ అప్‌లోడ్ చేయండి',
      uploading: 'అప్‌లోడ్ అవుతోంది…',
      success: 'పాలసీ విజయవంతంగా అప్‌లోడ్ అయింది.',
      backDashboard: 'డాష్‌బోర్డ్‌కు తిరిగి వెళ్లండి',
      errors: {
        typeRequired: 'బీమా రకం ఎంచుకోండి.',
        fileRequired: 'అప్‌లోడ్ చేయడానికి పాలసీ పత్రం ఎంచుకోండి.',
        fileType: 'PDF, JPG లేదా PNG పత్రం అప్‌లోడ్ చేయండి.',
        fileSize: 'ఫైల్ 10 MB లేదా అంతకంటే తక్కువ ఉండాలి.',
        uploadFailed: 'అప్‌లోడ్ విఫలమైంది. మళ్లీ ప్రయత్నించండి.',
        network: 'పాలసీ సేవ అందుబాటులో లేదు.',
      },
    },
    policyForm: {
      title: 'బీమా పాలసీ జోడించండి',
      help: 'మీ పాలసీ వివరాలు నమోదు చేయండి. డ్రాఫ్ట్‌గా సేవ్ చేసి తర్వాత పూర్తి చేయవచ్చు, లేదా వివరాలు పూర్తయిన తర్వాత నిర్ధారించవచ్చు.',
      editTitle: 'పాలసీ సవరించండి',
      editHelp: 'మీరు నమోదు చేసిన పాలసీ వివరాలను నవీకరించండి. OCR తర్వాత ఇదే ఫారమ్‌ను నింపుతుంది.',
      detailsTitle: 'పాలసీ వివరాలు',
      continue: 'కొనసాగించండి',
      insurerName: 'బీమా కంపెనీ',
      policyNumber: 'పాలసీ నంబర్',
      policyholderName: 'పాలసీదారు పేరు',
      startDate: 'పాలసీ ప్రారంభ తేదీ',
      expiryDate: 'పాలసీ ముగింపు తేదీ',
      sumInsured: 'బీమా మొత్తం (₹)',
      premiumAmount: 'ప్రీమియం మొత్తం (₹)',
      premiumFrequency: 'ప్రీమియం చెల్లింపు తరచుదనం',
      chooseFrequency: 'తరచుదనం ఎంచుకోండి',
      frequencies: {
        MONTHLY: 'నెలవారీ',
        QUARTERLY: 'త్రైమాసిక',
        HALF_YEARLY: 'అర్ధ సంవత్సరం',
        YEARLY: 'సంవత్సరం',
        ONE_TIME: 'ఒకసారి',
        OTHER: 'ఇతరం',
      },
      nomineeName: 'నామినీ పేరు (ఐచ్ఛికం)',
      nomineeNameRequired: 'నామినీ పేరు',
      categoryTitle: 'వర్గం వివరాలు',
      chooseOption: 'ఎంపిక ఎంచుకోండి',
      category: {
        HEALTH: {
          coverageType: 'కవరేజీ రకం',
          membersCovered: 'కవర్ అయిన సభ్యులు',
          preExistingNotes: 'ముందస్తు వ్యాధులు (ఐచ్ఛికం)',
        },
        LIFE: {
          lifeAssuredName: 'జీవిత బీమా దారుని పేరు',
          termYears: 'పాలసీ కాలం (సంవత్సరాలు)',
          maturityDate: 'పరిపక్వత తేదీ',
        },
        MOTOR: {
          vehicleNumber: 'వాహన నంబర్',
          vehicleMakeModel: 'మేక్ మరియు మోడల్',
          vehicleType: 'వాహన రకం',
          registrationYear: 'రిజిస్ట్రేషన్ సంవత్సరం',
        },
        CROP: {
          cropName: 'పంట పేరు',
          season: 'సీజన్',
          landArea: 'భూమి విస్తీర్ణం',
          surveyNumber: 'సర్వే నంబర్',
        },
        LIVESTOCK: {
          animalType: 'జంతు రకం',
          animalCount: 'జంతువుల సంఖ్య',
          tagNumbers: 'ట్యాగ్ / ఐడీ నంబర్లు',
        },
        OTHER: {
          description: 'వివరణ',
        },
      },
      categoryOptions: {
        coverageType: {
          INDIVIDUAL: 'వ్యక్తిగత',
          FAMILY: 'కుటుంబం',
        },
        vehicleType: {
          TWO_WHEELER: 'రెండు చక్రాలు',
          FOUR_WHEELER: 'నాలుగు చక్రాలు',
          COMMERCIAL: 'వాణిజ్య',
          OTHER: 'ఇతరం',
        },
      },
      document: 'పాలసీ పత్రం (ఐచ్ఛికం)',
      documentHelp: 'ఉంటే PDF, JPG లేదా PNG జోడించండి. గరిష్టం 10 MB.',
      chooseFile: 'ఫైల్ ఎంచుకోండి',
      existingDocument: 'ప్రస్తుత పత్రం',
      attachedDocument: 'జోడించిన పత్రం: {name}',
      noDocument: 'పత్రం జోడించలేదు.',
      progress: 'అప్‌లోడ్ పురోగతి',
      saveDraft: 'డ్రాఫ్ట్ సేవ్ చేయండి',
      saveConfirm: 'సేవ్ & నిర్ధారించండి',
      saving: 'సేవ్ అవుతోంది…',
      cancel: 'రద్దు',
      backDashboard: 'డాష్‌బోర్డ్‌కు తిరిగి వెళ్లండి',
      edit: 'సవరించు',
      view: 'చూడండి',
      statusDraft: 'డ్రాఫ్ట్',
      statusConfirmed: 'నిర్ధారించబడింది',
      untitled: 'పేరు లేని పాలసీ',
      errors: {
        required: 'ఈ ఫీల్డ్ తప్పనిసరి.',
        dateOrder: 'ముగింపు తేదీ ప్రారంభ తేదీ తర్వాత లేదా అదే రోజు ఉండాలి.',
        fileType: 'PDF, JPG లేదా PNG పత్రం అప్‌లోడ్ చేయండి.',
        fileSize: 'ఫైల్ 10 MB లేదా అంతకంటే తక్కువ ఉండాలి.',
        saveFailed: 'పాలసీ సేవ్ కాలేదు. మళ్లీ ప్రయత్నించండి.',
        loadFailed: 'ఈ పాలసీ లోడ్ కాలేదు.',
        network: 'పాలసీ సేవ అందుబాటులో లేదు.',
      },
    },
    coverage: {
      nav: 'నా కవరేజీ',
      open: 'నా కవరేజీ తెరవండి',
      title: 'నా కవరేజీ',
      help: 'నిర్ధారించిన పాలసీలను సులభమైన మాటల్లో చూడండి, ముఖ్యమైన తేదీలు తెలుసుకోండి, క్లెయిమ్‌కు ఏం చేయాలో అర్థం చేసుకోండి.',
      detailsTitle: 'కవరేజీ వివరాలు',
      policyNumber: 'పాలసీ నంబర్',
      policyholder: 'పాలసీదారు',
      insurer: 'బీమా కంపెనీ',
      expiryDate: 'ముగింపు తేదీ',
      startDate: 'ప్రారంభ తేదీ',
      sumInsured: 'బీమా మొత్తం',
      premium: 'ప్రీమియం',
      nominee: 'నామినీ',
      viewCoverage: 'కవరేజీ చూడండి',
      somethingHappened: 'ఏదైనా జరిగిందా?',
      somethingHappenedHelp: 'తర్వాత ఏం చేయాలో అర్థం కావాలా?',
      emptyTitle: 'ఇంకా నిర్ధారించిన పాలసీలు లేవు',
      emptyBody: 'సులభమైన మాటల్లో కవరేజీ చూడటానికి ఒక పాలసీని నిర్ధారించండి.',
      backDashboard: 'డాష్‌బోర్డ్‌కు తిరిగి వెళ్లండి',
      backCoverage: 'నా పాలసీలకు తిరిగి వెళ్లండి',
      draftsTitle: 'డ్రాఫ్ట్ పాలసీలు',
      loadError: 'కవరేజీ లోడ్ కాలేదు. మళ్లీ ప్రయత్నించండి.',
      notConfirmed: 'నిర్ధారించిన పాలసీలు మాత్రమే నా కవరేజీలో కనిపిస్తాయి.',
      importantTitle: 'ముఖ్యమైన పాలసీ వివరాలు',
      summaryTitle: 'ఈ కవర్ అంటే ఏమిటి',
      coveredTitle: 'సాధారణంగా కవర్ అయేవి',
      notCoveredTitle: 'సాధారణంగా కవర్ కానివి',
      claimStepsTitle: 'క్లెయిమ్ చేయడానికి దశలు',
      documentsTitle: 'కావచ్చు అయ్యే పత్రాలు',
      notesTitle: 'గుర్తుంచుకోండి',
      status: {
        active: 'చురుకుగా ఉంది',
        endingSoon: 'త్వరలో ముగుస్తుంది',
        endsInDays: '{days} రోజుల్లో ముగుస్తుంది',
        endsToday: 'ఈరోజు ముగుస్తుంది',
        expired: 'గడువు ముగిసింది',
        unknown: 'తెలియదు',
        inactive: 'చురుకుగా లేదు',
      },
    },
    fieldWorker: {
      welcome: 'స్వాగతం, {name}',
      assignedFamilies: 'కేటాయించిన వ్యక్తులు',
      activeCases: 'చురుకైన సహాయ కేసులు',
      pendingFollowUps: 'పెండింగ్ ఫాలో-అప్‌లు',
      pendingSync: 'పెండింగ్ సింక్',
      lastSync: 'చివరి సింక్',
      findFamily: 'వ్యక్తిని వెతకండి',
      findFamilyHelp: 'మీకు కేటాయించిన వ్యక్తులను మాత్రమే వెతకండి. వివరాలకు వ్యక్తి అనుమతి అవసరం.',
      assistFamily: 'వ్యక్తికి సహాయం',
      prepareClaim: 'క్లెయిమ్ సిద్ధం చేయండి',
      continueAssistance: 'పెండింగ్ సహాయం కొనసాగించండి',
      recentActivity: 'ఇటీవలి కార్యకలాపం',
      noActivity: 'ఇంకా సహాయ కార్యకలాపం లేదు.',
      continue: 'కొనసాగించండి',
      searchName: 'వ్యక్తి పేరుతో వెతకండి',
      searchMobile: 'ఖచ్చితమైన మొబైల్ నంబర్',
      search: 'వెతకండి',
      openFamily: 'వ్యక్తిని తెరవండి',
      consentActive: 'అనుమతి చురుకుగా ఉంది',
      consentNeeded: 'వివరాలు చూడటానికి వ్యక్తి అనుమతి అవసరం',
      backDashboard: 'డాష్‌బోర్డ్‌కు తిరిగి వెళ్లండి',
      backFamilies: 'వ్యక్తులకు తిరిగి వెళ్లండి',
      loadError: 'ఫీల్డ్ వర్కర్ డేటా లోడ్ కాలేదు. మళ్లీ ప్రయత్నించండి.',
      language: 'ఇష్టమైన భాష',
      addPolicyAssist: 'పాలసీ జోడించడంలో సహాయం',
      pendingConfirm: 'వ్యక్తి నిర్ధారణ కోసం వేచి ఉంది',
      followUps: 'ఫాలో-అప్‌లు',
      followUpDescription: 'ఫాలో-అప్ వివరణ',
      addFollowUp: 'ఫాలో-అప్ జోడించండి',
      claimHelp: 'వ్యక్తితో క్లెయిమ్ పత్రాలు సిద్ధం చేయండి. ఇది క్లెయిమ్ సమర్పణ లేదా ఆమోదం కాదు.',
      claimHelpIndividual: 'మీ క్లెయిమ్ పత్రాలను దశలవారీగా సిద్ధం చేసుకోండి. ఇది క్లెయిమ్ పంపదు, ఆమోదించదు; నిర్ణయం బీమా కంపెనీదే.',
      incidentType: 'ఏమి జరిగింది?',
      incidentLocation: 'సంఘటన స్థలం',
      affected: 'ప్రభావిత వ్యక్తి లేదా ఆస్తి',
      incidentDescription: 'సంక్షిప్త వివరణ',
      selectFamilyFirst: 'ముందు అనుమతి ఉన్న వ్యక్తి తెరిచి, తర్వాత క్లెయిమ్ సిద్ధం చేయండి.',
      savedOffline: 'స్థానిక డ్రాఫ్ట్‌గా సేవ్ అయింది. ఆన్‌లైన్ అయినప్పుడు సింక్ అవుతుంది.',
      maybeRelevant: 'సంబంధం ఉండవచ్చు — వ్యక్తితో నిర్ధారించండి',
      needsVerification: 'మరిన్ని నిర్ధారణలు అవసరం',
      saveClaimPrep: 'క్లెయిమ్ సిద్ధత సేవ్ చేయండి',
      requirements: 'క్లెయిమ్ అవసరాలు',
      checklist: 'పత్రాల జాబితా',
      status: 'స్థితి',
      readyForFamily: 'వ్యక్తి సమీక్షకు సిద్ధం',
      familyConfirm: 'సమాచారం సరిగ్గా ఉందని నిర్ధారించండి',
      consentFamilyHelp:
        'కేటాయించిన ఫీల్డ్ వర్కర్‌కు సంబంధిత పాలసీ సమాచారం చూడటం, వివరాలు నవీకరించడం, క్లెయిమ్ పత్రాలు సిద్ధం చేయడం మరియు సహాయ గమనికలు నమోదు చేయడం అనుమతించవచ్చు. మీరు ఎప్పుడైనా రద్దు చేయవచ్చు.',
      noConsents: 'ఇంకా ఫీల్డ్ వర్కర్ ప్రాప్యత ఇవ్వలేదు.',
      grantConsent: 'ప్రాప్యత ఇవ్వండి',
      revokeConsent: 'ప్రాప్యత రద్దు చేయండి',
      noAssignedWorkers: 'మీకు ఇంకా ఫీల్డ్ వర్కర్ కేటాయించలేదు.',
      workerAccess: 'ఫీల్డ్ వర్కర్ ప్రాప్యత',
      addNewFamily: 'వ్యక్తిని జోడించండి',
      addNewFamilyHelp:
        'వ్యక్తి పాల్గొన్నప్పుడు మాత్రమే నమోదు చేయండి. OTP వారి మొబైల్‌కు వెళ్తుంది. అనుమతి లేకుండా ఖాతా సృష్టించలేరు.',
      familyMobileOnly: 'మీ నంబర్ కాదు — వ్యక్తి మొబైల్ నంబర్ వాడండి.',
      langEnglish: 'ఇంగ్లీష్',
      langTelugu: 'తెలుగు',
      langHindi: 'హిందీ',
      registrationConsentText:
        'ఈ ఫీల్డ్ వర్కర్ సహాయంతో ఖాతా సృష్టించడానికి వ్యక్తి అంగీకరిస్తుంది. తర్వాత ఈ మొబైల్‌తో స్వయంగా లాగిన్ చేయవచ్చు.',
      ongoingAssistanceText:
        'కొనసాగే సహాయం కోసం ఈ ఫీల్డ్ వర్కర్‌ను కేటాయించడానికి వ్యక్తి అంగీకరిస్తుంది. తర్వాత ప్రాప్యత రద్దు చేయవచ్చు.',
      registerConsentRequired: 'నమోదు కోసం వ్యక్తి అనుమతి అవసరం.',
      sendFamilyOtp: 'వ్యక్తి మొబైల్‌కు OTP పంపండి',
      otpSentTo: '{mobile} కు పంపిన OTP నమోదు చేయండి.',
      existingFamilyTitle: 'ఈ మొబైల్ ఇప్పటికే నమోదు అయింది',
      existingFamilyBody:
        '{mobile} కు ఇప్పటికే ఖాతా ఉంది. మరొక ఖాతా సృష్టించవద్దు. OTPతో మీ సహాయాన్ని అనుమతించమని వ్యక్తిని అడగండి.',
      requestExistingAccess: 'వ్యక్తి అనుమతి అభ్యర్థించండి',
      existingOtpHelp:
        '{mobile} కు OTP పంపబడింది. వారు కోడ్ ఇచ్చిన తర్వాత మీరు సహాయం చేయవచ్చు.',
      myAssignedFamilies: 'నా కేటాయించిన వ్యక్తులు',
      filterVillage: 'గ్రామం ప్రకారం ఫిల్టర్',
      filterDistrict: 'జిల్లా ప్రకారం ఫిల్టర్',
      activeClaimsCount: 'క్రియాశీల క్లెయిమ్ సిద్ధతలు',
      pendingFollowUpsCount: 'పెండింగ్ ఫాలో-అప్‌లు',
      renewalsTitle: 'పాలసీ పునరుద్ధరణ గుర్తులు',
      renewalsHelp:
        'రాబోయే పునరుద్ధరణలు వ్యక్తికి వివరించండి. ఇక్కడ నుంచి పాలసీని పునరుద్ధరించలేరు లేదా మార్చలేరు.',
    },
    myFieldWorker: {
      title: 'నా ఫీల్డ్ వర్కర్',
      noneAssigned: 'మీకు ఇంకా ఫీల్డ్ వర్కర్ కేటాయించలేదు.',
      consentRequired:
        'ఫీల్డ్ వర్కర్ కేటాయించబడింది, కానీ సహాయ అనుమతి చురుకుగా ఉన్నప్పుడు మాత్రమే చూపబడుతుంది.',
      contactHidden: 'సహాయ అనుమతి చురుకుగా ఉన్నప్పుడు సంప్రదింపు నంబర్ అందుబాటులో ఉంటుంది.',
      statusActive: 'క్రియాశీల కేటాయింపు',
      requestAssistance: 'సహాయం అభ్యర్థించండి',
      requestReassignment: 'మార్పు అభ్యర్థించండి',
      loadError: 'మీ ఫీల్డ్ వర్కర్ వివరాలు లోడ్ కాలేదు.',
    },
    renewals: {
      title: 'పునరుద్ధరణ గుర్తులు',
      emptyTitle: 'రాబోయే పాలసీ పునరుద్ధరణలు లేవు.',
      emptyBody: 'మీ సేవ్ చేసిన పాలసీలు ముగింపు తేదీ సమీపించినప్పుడు మేము తెలియజేస్తాము.',
      viewAll: 'అన్ని గుర్తులు చూడండి',
      viewPolicy: 'పాలసీ చూడండి',
      upcoming: 'రాబోయేవి',
      expiringSoon: 'త్వరలో ముగుస్తాయి',
      expired: 'గడువు ముగిసినవి',
      noExpiry: 'ముగింపు సమాచారం లేదు',
      expiresOn: '{date} న ముగుస్తుంది',
      expiresToday: 'ఈరోజు ముగుస్తుంది',
      daysLeft: '{days} రోజులు మిగిలాయి',
      notifications: 'నోటిఫికేషన్లు',
      notificationsEmpty: 'ఇంకా నోటిఫికేషన్లు లేవు.',
      markAllRead: 'అన్నీ చదివినట్లు గుర్తించండి',
      markRead: 'చదివినట్లు గుర్తించండి',
      openPolicy: 'పాలసీ తెరవండి',
      loadError: 'పునరుద్ధరణ గుర్తులు లోడ్ కాలేదు. మళ్లీ ప్రయత్నించండి.',
      loading: 'గుర్తులు లోడ్ అవుతున్నాయి…',
      status: {
        ACTIVE: 'చురుకుగా ఉంది',
        RENEWAL_APPROACHING: 'పునరుద్ధరణ సమీపంలో',
        EXPIRING_TODAY: 'ఈరోజు ముగుస్తుంది',
        EXPIRED: 'గడువు ముగిసింది',
        UNKNOWN: 'తెలియదు',
        INACTIVE: 'చురుకుగా లేదు',
        NON_RENEWABLE: 'పునరుద్ధరణకు కాదు',
      },
    },
    assistance: {
      needHelp: 'మీ క్లెయిమ్‌కు సహాయం కావాలా?',
      requestAssistance: 'సహాయం అభ్యర్థించండి',
      requestInformation: 'వ్యక్తి నుంచి సమాచారం అడగండి',
      myClaimAssistance: 'నా క్లెయిమ్ సహాయం',
      claimsSubtitle: 'మీ క్లెయిమ్ సిద్ధం చేయడాన్ని ట్రాక్ చేసి నిర్వహించండి.',
      claimsTotal: '{count} క్లెయిమ్ సిద్ధతలు',
      claimsTotalOne: '1 క్లెయిమ్ సిద్ధత',
      viewAllClaims: 'అన్ని క్లెయిమ్‌లు చూడండి ({count})',
      continuePreparation: 'సిద్ధం కొనసాగించండి',
      viewClaimDetails: 'క్లెయిమ్ వివరాలు చూడండి',
      viewSummary: 'సారాంశం చూడండి',
      noPolicyLinked: 'పాలసీ లింక్ కాలేదు',
      notAssigned: 'కేటాయించలేదు',
      policyLabel: 'పాలసీ',
      fieldWorkerLabel: 'ఫీల్డ్ వర్కర్',
      pendingDocumentsCount: '{count} పెండింగ్ పత్రాలు',
      pendingAssistanceCount: '{count} పెండింగ్ సహాయం',
      incidentDateMissing: 'సంఘటన తేదీ జోడించలేదు',
      searchClaims: 'రిఫరెన్స్, రకం లేదా పాలసీతో వెతకండి',
      filterStatus: 'స్థితి',
      filterAllStatuses: 'అన్ని స్థితులు',
      claimsListTitle: 'అన్ని క్లెయిమ్ సిద్ధతలు',
      claimsListEmpty: 'మీ వెతుకులకు సరిపోయే క్లెయిమ్‌లు లేవు.',
      backToDashboard: 'డాష్‌బోర్డ్‌కు తిరిగి వెళ్లండి',
      claimAssistance: 'క్లెయిమ్ సహాయం',
      unassignedAssistance: 'కేటాయించని క్లెయిమ్ సహాయం',
      linkedRequests: 'అనుసంధాన అభ్యర్థనలు',
      sent: 'పంపినవి',
      received: 'అందుకున్నవి',
      pending: 'పెండింగ్',
      unread: 'చదవని / చర్య అవసరం',
      completed: 'పూర్తయినవి',
      messages: 'సందేశాలు',
      send: 'పంపండి',
      openRequest: 'అభ్యర్థన తెరవండి',
      requestTypes: {
        UNDERSTAND_REQUIREMENTS: 'అవసరాలను అర్థం చేసుకోండి',
        IDENTIFY_POLICY: 'పాలసీని గుర్తించండి',
        COMPLETE_INCIDENT_DETAILS: 'సంఘటన వివరాలు పూర్తి చేయండి',
        UNDERSTAND_DOCUMENTS: 'పత్రాలను అర్థం చేసుకోండి',
        HELP_UPLOADING_DOCUMENTS: 'పత్రాలు అప్‌లోడ్ సహాయం',
        GENERAL_CLAIM_ASSISTANCE: 'సాధారణ క్లెయిమ్ సహాయం',
        MISSING_DOCUMENTS: 'తప్పిపోయిన పత్రాలు',
        ADDITIONAL_INCIDENT_DETAILS: 'అదనపు సంఘటన వివరాలు',
        POLICY_INFORMATION: 'పాలసీ సమాచారం',
        INSURED_PERSON_CONFIRMATION: 'బీమా వ్యక్తి నిర్ధారణ',
        DOCUMENT_CLARIFICATION: 'పత్ర వివరణ',
        REVIEW_ENTERED_DETAILS: 'నమోదు చేసిన వివరాలు సమీక్షించండి',
        OTHER_INFORMATION: 'ఇతర సమాచారం',
      },
      statuses: {
        REQUESTED: 'అభ్యర్థించబడింది',
        ACCEPTED: 'అంగీకరించబడింది',
        IN_PROGRESS: 'పురోగతిలో ఉంది',
        WAITING_FOR_INDIVIDUAL: 'వ్యక్తి కోసం వేచి ఉంది',
        WAITING_FOR_FIELD_WORKER: 'ఫీల్డ్ వర్కర్ కోసం వేచి ఉంది',
        RESPONDED: 'స్పందించారు',
        COMPLETED: 'పూర్తయింది',
        CANCELLED: 'రద్దయింది',
      },
    },
    ngos: {
      sectionTitle: 'అదనపు మద్దతు',
      sectionSubtitle: 'మీ దగ్గర ఐచ్ఛిక సహాయం. వీటిని తెరవకుండానే క్లెయిమ్ కొనసాగించవచ్చు.',
      disclaimer:
        'సంస్థ సూచన అంటే ఆ సంస్థ బీమా క్లెయిమ్‌లు నిర్వహిస్తుందని కాదు, లేదా మీ క్లెయిమ్ ఆమోదం అయిందని కాదు. బీమా మీ పరిస్థితిని కవర్ చేయకపోతే మీరు ఉపయోగించగల అదనపు మద్దతు ఇది.',
      loading: 'సహాయం చేయగల సంస్థల కోసం చూస్తున్నాం…',
      loadError: 'సంస్థ సూచనలు లోడ్ కాలేదు. మళ్లీ ప్రయత్నించండి.',
      location: 'ప్రాంతం',
      whyRecommended: 'ఎందుకు సూచించబడింది',
      eligibility: 'ఎవరు ఉపయోగించవచ్చు',
      officialSource: 'అధికారిక మూలం',
      confirmEligibility: 'దరఖాస్తు ముందు అధికారిక నియమాల నుంచి అర్హత మరియు ప్రయోజనాలను నిర్ధారించండి.',
      call: 'కాల్',
      email: 'ఇమెయిల్',
      website: 'వెబ్‌సైట్',
      close: 'మూసివేయి',
      countLabel: '{count} సూచనలు',
      ngoCardTitle: 'మీ దగ్గరి సంస్థలు',
      ngoCardBody: 'అదనపు మద్దతు ఇవ్వగల సంస్థలు.',
      ngoEmpty: 'మీ ప్రాంతంలో సరిపోయే సంస్థలు ఇంకా కనబడలేదు.',
      viewNgos: 'సంస్థలు చూడండి',
      schemesCardTitle: 'ప్రభుత్వ పథకాలు & సేవలు',
      schemesCardBody: 'మీ పరిస్థితికి సంబంధించిన ప్రభుత్వ ప్రయోజనాలు మరియు పథకాలు.',
      schemesEmpty: 'ఈ క్లెయిమ్ రకానికి సరిపోయే ప్రభుత్వ పథకాలు ఇంకా లేవు.',
      schemesNote: 'ఈ పథకాల గురించి మరిన్ని వివరాలకు సమీప ప్రభుత్వ కార్యాలయాన్ని సంప్రదించండి.',
      exploreSchemes: 'పథకాలు చూడండి',
      ngoPanelTitle: 'మీ దగ్గరి సంస్థలు',
      ngoPanelSubtitle: 'సహాయం చేయగల సంస్థలు. ప్రస్తుత సేవలను నిర్ధారించడానికి వారిని సంప్రదించండి.',
      schemesPanelTitle: 'ప్రభుత్వ పథకాలు & సేవలు',
      schemesPanelSubtitle: 'ఇవి ప్రభుత్వ కార్యక్రమాలు, సంస్థలు కావు.',
      searchNgos: 'సంస్థలు వెతకండి',
      searchSchemes: 'పథకాలు వెతకండి',
      filterAll: 'అన్నీ',
      verification: {
        VERIFIED: 'ధృవీకరించబడింది',
        PARTIALLY_VERIFIED: 'పాక్షికంగా ధృవీకరించబడింది',
        UNVERIFIED: 'ఇంకా ధృవీకరించలేదు',
      },
    },
  },
}

export const messages: Record<Locale, Messages> = {
  ...baseMessages,
  hi: {
    ...baseMessages.en,
    // Sections that used to fall back to English (src/i18n/hi.ts).
    ...hiText,
    documentTitle: 'Suraksha Saathi — आपका बीमा साथी',
    languageLabel: 'भाषा',
    appName: 'Suraksha Saathi',
    tagline: 'आपका बीमा साथी',
    home: {
      ...baseMessages.en.home,
      ...hiText.home,
      welcome: 'Suraksha Saathi में आपका स्वागत है',
    },
    pages: {
      ...baseMessages.en.pages,
      ...hiText.pages,
      about: {
        title: 'परिचय',
        body: 'Suraksha Saathi ग्रामीण परिवारों को बीमा समझने, नवीनीकरण तिथियाँ ट्रैक करने और क्लेम मार्गदर्शन पाने में मदद करता है।',
      },
      privacy: {
        title: 'गोपनीयता',
        body: 'खाता विवरण Suraksha Saathi के पास रहते हैं। हम इन्हें केवल बीमा सहायता के लिए उपयोग करते हैं।',
      },
    },
    auth: {
      ...baseMessages.en.auth,
      ...hiText.auth,
      voice: {
        listen: 'सुनें',
        sayMobile: 'कृपया अपना 10 अंकों का मोबाइल नंबर बोलें। बोलते समय माइक बटन दबाकर रखें।',
        sayOtp: 'हमने आपके फ़ोन पर 6 अंकों का कोड भेजा है। कृपया वह कोड बोलें। बोलते समय माइक बटन दबाकर रखें।',
        holdMobile: 'माइक दबाकर अपना नंबर बोलें',
        holdOtp: 'माइक दबाकर कोड बोलें',
        heard: 'मैंने सुना {digits}। अगर यह सही है तो “{button}” दबाएँ। नहीं तो फिर से बोलें या टाइप करें।',
        heardShort: '{needed} में से केवल {count} अंक सुने। कृपया धीरे-धीरे फिर से बोलें।',
        noDigits: 'मुझे कोई अंक सुनाई नहीं दिया। कृपया फिर से कोशिश करें।',
      },
      accessBody:
        'फील्ड वर्कर पहुँच Suraksha Saathi देता है। अपने सुपरवाइज़र से अपना मोबाइल नंबर अधिकृत करवाएँ। सार्वजनिक पंजीकरण नहीं है।',
    },
    continue: 'जारी रखें',
    assistance: {
      needHelp: 'अपने क्लेम में मदद चाहिए?',
      requestAssistance: 'सहायता का अनुरोध करें',
      requestInformation: 'व्यक्ति से जानकारी मांगें',
      myClaimAssistance: 'मेरी क्लेम सहायता',
      claimsSubtitle: 'अपनी क्लेम तैयारी को ट्रैक और प्रबंधित करें।',
      claimsTotal: '{count} क्लेम तैयारियाँ',
      claimsTotalOne: '1 क्लेम तैयारी',
      viewAllClaims: 'सभी क्लेम देखें ({count})',
      continuePreparation: 'तैयारी जारी रखें',
      viewClaimDetails: 'क्लेम विवरण देखें',
      viewSummary: 'सारांश देखें',
      noPolicyLinked: 'कोई पॉलिसी जुड़ी नहीं',
      notAssigned: 'असाइन नहीं',
      policyLabel: 'पॉलिसी',
      fieldWorkerLabel: 'फील्ड वर्कर',
      pendingDocumentsCount: '{count} लंबित दस्तावेज़',
      pendingAssistanceCount: '{count} लंबित सहायता',
      incidentDateMissing: 'घटना की तिथि नहीं जोड़ी गई',
      searchClaims: 'संदर्भ, प्रकार या पॉलिसी से खोजें',
      filterStatus: 'स्थिति',
      filterAllStatuses: 'सभी स्थितियाँ',
      claimsListTitle: 'सभी क्लेम तैयारियाँ',
      claimsListEmpty: 'आपकी खोज से मेल खाने वाले क्लेम नहीं हैं।',
      backToDashboard: 'डैशबोर्ड पर वापस जाएँ',
      claimAssistance: 'क्लेम सहायता',
      unassignedAssistance: 'बिना सौंपे क्लेम सहायता',
      linkedRequests: 'जुड़े अनुरोध',
      sent: 'भेजे गए',
      received: 'प्राप्त',
      pending: 'बाकी',
      unread: 'अपठित / कार्रवाई आवश्यक',
      completed: 'पूरा हुआ',
      messages: 'संदेश',
      send: 'भेजें',
      openRequest: 'अनुरोध खोलें',
      requestTypes: {
        UNDERSTAND_REQUIREMENTS: 'ज़रूरतें समझें',
        IDENTIFY_POLICY: 'पॉलिसी पहचानें',
        COMPLETE_INCIDENT_DETAILS: 'घटना विवरण पूरा करें',
        UNDERSTAND_DOCUMENTS: 'दस्तावेज़ समझें',
        HELP_UPLOADING_DOCUMENTS: 'दस्तावेज़ अपलोड सहायता',
        GENERAL_CLAIM_ASSISTANCE: 'सामान्य क्लेम सहायता',
        MISSING_DOCUMENTS: 'गुम दस्तावेज़',
        ADDITIONAL_INCIDENT_DETAILS: 'अतिरिक्त घटना विवरण',
        POLICY_INFORMATION: 'पॉलिसी जानकारी',
        INSURED_PERSON_CONFIRMATION: 'बीमित व्यक्ति की पुष्टि',
        DOCUMENT_CLARIFICATION: 'दस्तावेज़ स्पष्टीकरण',
        REVIEW_ENTERED_DETAILS: 'दर्ज विवरण की समीक्षा',
        OTHER_INFORMATION: 'अन्य जानकारी',
      },
      statuses: {
        REQUESTED: 'अनुरोध किया गया',
        ACCEPTED: 'स्वीकार किया गया',
        IN_PROGRESS: 'जारी है',
        WAITING_FOR_INDIVIDUAL: 'व्यक्ति की प्रतीक्षा',
        WAITING_FOR_FIELD_WORKER: 'फील्ड वर्कर की प्रतीक्षा',
        RESPONDED: 'जवाब मिला',
        COMPLETED: 'पूरा हुआ',
        CANCELLED: 'रद्द',
      },
    },
  },
}
