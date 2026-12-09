import type { Language } from '../types/mandisetu';

export interface TranslationDict {
  brandTagline: string;
  demoBadge: string;
  demoBannerText: string;
  nav: {
    home: string;
    farmer: string;
    buyer: string;
    fpo: string;
    admin: string;
    profile: string;
    notifications: string;
    settings: string;
    mandi: string;
    finder: string;
    collective: string;
    marketplace: string;
    orders: string;
    advisor: string;
    mandiShort: string;
    finderShort: string;
    groupsShort: string;
    ordersShort: string;
    aiShort: string;
    login: string;
    register: string;
    logout: string;
  };
  roles: {
    farmer: string;
    buyer: string;
    fpo: string;
    admin: string;
  };
  landing: {
    eyebrow: string;
    heroTitle: string;
    heroSubtitle: string;
    ctaPrimary: string;
    ctaSecondary: string;
    ctaCalculator: string;
    liveSignalTitle: string;
    liveSignalDesc: string;
    featuresHeading: string;
    featuresSub: string;
    f1Title: string;
    f1Desc: string;
    f2Title: string;
    f2Desc: string;
    f3Title: string;
    f3Desc: string;
    f4Title: string;
    f4Desc: string;
    rolesHeading: string;
    rolesSub: string;
    howHeading: string;
    step1: string;
    step2: string;
    step3: string;
    footerNote: string;
  };
  auth: {
    welcomeBack: string;
    joinMandiSetu: string;
    subtitle: string;
    tabLogin: string;
    tabRegister: string;
    phoneLabel: string;
    phonePlaceholder: string;
    sendOtp: string;
    otpLabel: string;
    otpHint: string;
    verifyAndEnter: string;
    quickDemoHeading: string;
    stepPersonal: string;
    stepFarm: string;
    stepConfirm: string;
    fullName: string;
    village: string;
    district: string;
    state: string;
    acreage: string;
    selectCrops: string;
    nextStep: string;
    prevStep: string;
    createAccount: string;
  };
  farmer: {
    greeting: string;
    marketRates: string;
    cropOverview: string;
    quickActions: string;
    sellingActivity: string;
    priceForecast: string;
    revenueSplit: string;
    actionSellPool: string;
    actionBookTransport: string;
    actionAddCrop: string;
    actionSimulateLoad: string;
    recPool: string;
    recSellNow: string;
    recHold: string;
    noActivities: string;
  };
  buyer: {
    title: string;
    subtitle: string;
    availableLots: string;
    activeOrders: string;
    procurementChart: string;
    placeBid: string;
  };
  fpo: {
    title: string;
    subtitle: string;
    activePools: string;
    memberLots: string;
    createPool: string;
    poolChart: string;
  };
  admin: {
    title: string;
    subtitle: string;
    verificationQueue: string;
    regionalAlerts: string;
    platformGrowth: string;
  };
  common: {
    perQuintal: string;
    quintals: string;
    acres: string;
    retry: string;
    resetDemo: string;
    simulateError: string;
    simulateSkeleton: string;
    clearFilters: string;
    saveChanges: string;
    markAllRead: string;
    installPwa: string;
    all: string;
    unread: string;
    language: string;
    signOut: string;
  };
  voice: {
    marathiQuickBtn: string;
    marathiQuickDesc: string;
    askByVoice: string;
    listening: string;
    listenAi: string;
    stopAudio: string;
    voiceUnsupported: string;
    ttsUnsupported: string;
    simpleTip: string;
  };
  ordersUi: {
    badge: string;
    title: string;
    subtitle: string;
    refresh: string;
    newRequestBtn: string;
    totalOrders: string;
    activePipeline: string;
    completed: string;
    disputedCancelled: string;
    myOrders: string;
    openRequests: string;
    searchPlaceholder: string;
    filterAll: string;
    filterActive: string;
    filterCompleted: string;
    filterDisputed: string;
    filterCancelled: string;
    emptyTitle: string;
    emptyDesc: string;
    browseDemands: string;
    downloadVerified: string;
    downloadSummary: string;
    cancelOrder: string;
    reportDispute: string;
    timelineTitle: string;
    auditHistory: string;
    sellerLabel: string;
    buyerLabel: string;
  };
  notificationsUi: {
    title: string;
    subtitle: string;
    liveTitle: string;
    demoTitle: string;
    openWorkspace: string;
    markRead: string;
    emptyTitle: string;
    emptyDesc: string;
  };
  profileUi: {
    editHeading: string;
    savedLanguage: string;
    complaintHeading: string;
    complaintDesc: string;
    complaintCategory: string;
    complaintSubject: string;
    complaintDetails: string;
    submitComplaint: string;
    myComplaints: string;
  };
  settingsUi: {
    title: string;
    subtitle: string;
    languageTitle: string;
    languageDesc: string;
    accessibilityTitle: string;
    sunlightLabel: string;
    voiceToggleLabel: string;
    smsLabel: string;
    offlineLabel: string;
  };
  errorsUi: {
    signInRequired: string;
    genericLoad: string;
  };
}

export const LANGUAGE_LABELS: Record<Language, { native: string; short: string }> = {
  en: { native: 'English', short: 'EN' },
  hi: { native: 'हिन्दी', short: 'हिं' },
  mr: { native: 'मराठी', short: 'मरा' },
};

export const translations: Record<Language, TranslationDict> = {
  en: {
    brandTagline: 'AI Mandi Intelligence & Collective Selling',
    demoBadge: 'DEMO DATA',
    demoBannerText:
      'Interactive preview with clearly labeled sample mandi prices, FPO pools, and pilot benchmarks.',
    nav: {
      home: 'Landing',
      farmer: 'Farmer',
      buyer: 'Buyer',
      fpo: 'FPO Hub',
      admin: 'Admin',
      profile: 'Profile',
      notifications: 'Alerts',
      settings: 'Settings',
      mandi: 'Mandi Prices',
      finder: 'Smart Finder',
      collective: 'Collective Groups',
      marketplace: 'Buyer Demands',
      orders: 'Orders',
      advisor: 'AI Advisor',
      mandiShort: 'Mandi',
      finderShort: 'Finder',
      groupsShort: 'Groups',
      ordersShort: 'Orders',
      aiShort: 'AI Help',
      login: 'Sign In',
      register: 'Join Free',
      logout: 'Exit Demo',
    },
    roles: {
      farmer: 'Farmer',
      buyer: 'Verified Buyer',
      fpo: 'FPO Coordinator',
      admin: 'Platform Admin',
    },
    landing: {
      eyebrow: 'BHARAT AGRI-INTELLIGENCE PWA',
      heroTitle: 'Sell Together. Outsmart the Mandi. Earn More Per Quintal.',
      heroSubtitle:
        'MANDISETU combines hyper-local AI mandi price forecasts with FPO collective pooling so small and marginal farmers capture institutional prices without middlemen.',
      ctaPrimary: 'Farmer Login / Register',
      ctaSecondary: 'Explore Live Demo App',
      ctaCalculator: 'Estimate Pool Uplift',
      liveSignalTitle: 'AI Price Signal · Lasalgaon & Nashik Belt',
      liveSignalDesc: 'Sample forecast comparing spot mandi vs. FPO collective lot realization',
      featuresHeading: 'Built for Bharat’s Mandis, Roads & Sunlight',
      featuresSub:
        'Designed mobile-first for 360px–430px smartphones, low bandwidth villages, and multilingual clarity.',
      f1Title: 'AI 14-Day Mandi Forecasts',
      f1Desc: 'Compare nearby APMC spot rates, MSP floors, and hold-vs-sell signals before loading your tractor.',
      f2Title: 'FPO Collective Pooling',
      f2Desc: 'Combine 5–20 quintal farm harvests into 250+ quintal grade-verified lots that attract national buyers.',
      f3Title: 'Direct B2B Escrow Buyers',
      f3Desc: 'Processors and exporters bid transparently on graded lots with zero opaque commission cuts.',
      f4Title: 'English, Hindi & Marathi + Offline PWA',
      f4Desc: 'High-contrast sunlight readability, voice-friendly alerts, and resilient offline-ready screens.',
      rolesHeading: 'One Connected Ecosystem. Four Dedicated Workspaces.',
      rolesSub: 'Jump straight into any role preview below to test live interactions.',
      howHeading: 'How Collective Selling Works',
      step1: 'Check AI mandi rates & lock your harvest estimate in 30 seconds.',
      step2: 'Join a local FPO pool to hit institutional volume and unified grading.',
      step3: 'Receive direct buyer bids and instant digital settlement.',
      footerNote: 'MANDISETU v1.0 · Offline-Ready PWA · Clearly Labeled Demo Environment',
    },
    auth: {
      welcomeBack: 'Welcome back to MANDISETU',
      joinMandiSetu: 'Register Your Farm on MANDISETU',
      subtitle: 'Secure mobile OTP login or instant multi-role demo exploration.',
      tabLogin: 'Farmer Sign In',
      tabRegister: 'New Registration',
      phoneLabel: 'Mobile Number (+91)',
      phonePlaceholder: '98765 43210',
      sendOtp: 'Send Verification OTP',
      otpLabel: 'Enter 4-Digit Demo OTP',
      otpHint: 'Demo tip: Enter 1234 to verify immediately',
      verifyAndEnter: 'Verify & Open Dashboard',
      quickDemoHeading: 'Instant Role Demo Access',
      stepPersonal: 'Farmer Details',
      stepFarm: 'Farm & Crops',
      stepConfirm: 'Confirm Profile',
      fullName: 'Full Name',
      village: 'Village / Gram Panchayat',
      district: 'District',
      state: 'State',
      acreage: 'Cultivated Land (Acres)',
      selectCrops: 'Select Primary Crops',
      nextStep: 'Continue',
      prevStep: 'Back',
      createAccount: 'Complete Registration',
    },
    farmer: {
      greeting: 'Namaste',
      marketRates: 'Nearby Mandi Rates & AI Signals',
      cropOverview: 'My Harvest & Crop Overview',
      quickActions: 'Quick Field Actions',
      sellingActivity: 'Recent Selling & Pool Activity',
      priceForecast: '14-Day AI Price & Pool Uplift Forecast',
      revenueSplit: 'Realization Breakdown by Crop',
      actionSellPool: 'Join FPO Pool',
      actionBookTransport: 'Book Transport',
      actionAddCrop: 'Add Crop Lot',
      actionSimulateLoad: 'Test Skeleton',
      recPool: 'Pool with FPO',
      recSellNow: 'Sell Now',
      recHold: 'Hold 5–7 Days',
      noActivities: 'No selling activities match this filter.',
    },
    buyer: {
      title: 'Verified Buyer Procurement Desk',
      subtitle: 'Bid directly on quality-graded FPO collective lots with transparent moisture & weight logs.',
      availableLots: 'Open Collective Lots',
      activeOrders: 'Active Escrow & Dispatch Orders',
      procurementChart: 'Procurement Volume vs. Traditional Mandi Cost',
      placeBid: 'Place Bid',
    },
    fpo: {
      title: 'FPO Collective Aggregation Hub',
      subtitle: 'Coordinate member harvests, manage grading pools, and unlock bulk buyer premiums.',
      activePools: 'Active Collective Pools',
      memberLots: 'Member Farmer Contributions',
      createPool: 'Create New Pool',
      poolChart: 'Pool Fill Progress by Commodity',
    },
    admin: {
      title: 'MANDISETU Command Center',
      subtitle: 'Monitor FPO/Buyer KYC verification, regional mandi price anomalies, and platform telemetry.',
      verificationQueue: 'KYC & Onboarding Verification Queue',
      regionalAlerts: 'Regional Mandi Price Anomaly Monitor',
      platformGrowth: 'Monthly Pooled Volume & Farmer Reach',
    },
    common: {
      perQuintal: '/ Qtl',
      quintals: 'Qtl',
      acres: 'Acres',
      retry: 'Retry Connection',
      resetDemo: 'Reset Demo Data',
      simulateError: 'Simulate Error',
      simulateSkeleton: 'Preview Loading',
      clearFilters: 'Clear Filters',
      saveChanges: 'Save Changes',
      markAllRead: 'Mark all read',
      installPwa: 'Install PWA App',
      all: 'All',
      unread: 'Unread',
      language: 'Language',
      signOut: 'Sign Out',
    },
    voice: {
      marathiQuickBtn: 'Speak in Marathi (मराठीत बोला)',
      marathiQuickDesc: 'One-tap Marathi voice & text assistant for mandi rates, net income & selling steps.',
      askByVoice: 'Ask by Voice',
      listening: 'Listening... Speak clearly',
      listenAi: 'Listen to Answer',
      stopAudio: 'Stop Audio',
      voiceUnsupported: 'Voice mic is not supported in this browser. Please type your question.',
      ttsUnsupported: 'Audio playback is not supported on this browser/device.',
      simpleTip: 'Tap a big mic button or pick a ready question below.',
    },
    ordersUi: {
      badge: 'Auditable Order & Selling Ledger',
      title: 'Orders & Selling Requests',
      subtitle: 'Track deals from Request Submitted to verified Transaction Completed with downloadable receipts.',
      refresh: 'Refresh',
      newRequestBtn: 'New Selling Request',
      totalOrders: 'Total Orders',
      activePipeline: 'Active Pipeline',
      completed: 'Completed',
      disputedCancelled: 'Disputed / Cancelled',
      myOrders: 'My Orders',
      openRequests: 'Open Selling Requests',
      searchPlaceholder: 'Search Order ID, crop, location...',
      filterAll: 'All Orders',
      filterActive: 'Active',
      filterCompleted: 'Completed',
      filterDisputed: 'Disputed',
      filterCancelled: 'Cancelled',
      emptyTitle: 'No Matching Orders Found',
      emptyDesc: 'Orders are created when you submit a Selling Request, send a Buyer Offer, or place a Collective Lot bid.',
      browseDemands: 'Browse Buyer Demands',
      downloadVerified: 'Download Verified Receipt',
      downloadSummary: 'Download Order Summary',
      cancelOrder: 'Cancel Order',
      reportDispute: 'Report Dispute',
      timelineTitle: 'Order Fulfillment Timeline',
      auditHistory: 'Auditable Status History',
      sellerLabel: 'Seller / Producer',
      buyerLabel: 'Buyer',
    },
    notificationsUi: {
      title: 'Alerts & Notifications',
      subtitle: 'Live order updates, FPO pool actions, buyer approvals, and price signals.',
      liveTitle: 'Live Updates',
      demoTitle: 'Sample Price & System Alerts',
      openWorkspace: 'Open Screen',
      markRead: 'Mark read',
      emptyTitle: 'No notifications yet',
      emptyDesc: 'When buyers bid, offers update, or orders move forward, alerts appear here.',
    },
    profileUi: {
      editHeading: 'Edit Profile & Farm Details',
      savedLanguage: 'Preferred App Language (Saved to Account)',
      complaintHeading: 'Report a Problem / Submit Complaint',
      complaintDesc: 'Report price issues, delayed pickup, quality disputes, or buyer problems directly to MANDISETU Admin.',
      complaintCategory: 'Problem Category',
      complaintSubject: 'Short Subject',
      complaintDetails: 'Explain What Happened',
      submitComplaint: 'Send Complaint to Admin',
      myComplaints: 'My Submitted Complaints',
    },
    settingsUi: {
      title: 'App Settings & Accessibility',
      subtitle: 'Adjust readability, Marathi/Hindi voice support, and low-data offline options.',
      languageTitle: 'Choose Your Language',
      languageDesc: 'Your chosen language stays saved in your account across logins.',
      accessibilityTitle: 'Farmer Readability & Voice Alerts',
      sunlightLabel: 'High-Contrast Sunlight Screen',
      voiceToggleLabel: 'Marathi / Hindi Voice Assistance',
      smsLabel: 'SMS & WhatsApp Price Alerts (Demo)',
      offlineLabel: 'Save Mandi Rates for Offline Use (PWA)',
    },
    errorsUi: {
      signInRequired: 'Please sign in first to continue.',
      genericLoad: 'Could not load information. Please try again.',
    },
  },
  hi: {
    brandTagline: 'एआई मंडी इंटेलिजेंस और सामूहिक बिक्री',
    demoBadge: 'डेमो डेटा',
    demoBannerText:
      'यह इंटरैक्टिव प्रीव्यू स्पष्ट रूप से लेबल किए गए नमूना मंडी भाव, एफपीओ पूल और पायलट डेटा पर आधारित है।',
    nav: {
      home: 'होम',
      farmer: 'किसान',
      buyer: 'खरीदार',
      fpo: 'एफपीओ हब',
      admin: 'एडमिन',
      profile: 'प्रोफ़ाइल',
      notifications: 'सूचनाएं',
      settings: 'सेटिंग्स',
      mandi: 'मंडी भाव',
      finder: 'स्मार्ट मंडी',
      collective: 'किसान समूह',
      marketplace: 'खरीदार मांग',
      orders: 'ऑर्डर',
      advisor: 'एआई मदद',
      mandiShort: 'मंडी',
      finderShort: 'खोजें',
      groupsShort: 'समूह',
      ordersShort: 'ऑर्डर',
      aiShort: 'एआई',
      login: 'लॉगिन',
      register: 'रजिस्टर',
      logout: 'डेमो से बाहर',
    },
    roles: {
      farmer: 'किसान',
      buyer: 'सत्यापित खरीदार',
      fpo: 'एफपीओ समन्वयक',
      admin: 'प्लेटफ़ॉर्म एडमिन',
    },
    landing: {
      eyebrow: 'भारत एग्री-इंटेलिजेंस पीडब्ल्यूए',
      heroTitle: 'साथ मिलकर बेचें। मंडी भाव समझें। प्रति क्विंटल अधिक कमाएं।',
      heroSubtitle:
        'MANDISETU स्थानीय एआई मंडी भाव पूर्वानुमान और एफपीओ सामूहिक पूलिंग को जोड़ता है ताकि छोटे किसान बिना बिचौलियों के बेहतर दाम पा सकें।',
      ctaPrimary: 'किसान लॉगिन / रजिस्ट्रेशन',
      ctaSecondary: 'लाइव डेमो देखें',
      ctaCalculator: 'सामूहिक लाभ जांचें',
      liveSignalTitle: 'एआई भाव संकेत · लासलगांव और नासिक बेल्ट',
      liveSignalDesc: 'स्थानीय मंडी बनाम एफपीओ सामूहिक लॉट मूल्य का नमूना पूर्वानुमान',
      featuresHeading: 'भारत की मंडियों, गांवों और तेज़ धूप के लिए निर्मित',
      featuresSub: '360px–430px मोबाइल स्क्रीन, कम नेटवर्क और हिंदी-मराठी-अंग्रेज़ी के लिए तैयार।',
      f1Title: '14-दिन का एआई मंडी पूर्वानुमान',
      f1Desc: 'फसल ले जाने से पहले नजदीकी एपीएमसी भाव, एमएसपी और बेचने/रोकने की सलाह देखें।',
      f2Title: 'एफपीओ सामूहिक पूलिंग',
      f2Desc: 'छोटे लॉट को 250+ क्विंटल ग्रेड-सत्यापित पूल में जोड़कर बड़े खरीदारों से बेहतर कीमत पाएं।',
      f3Title: 'सीधे सत्यापित B2B खरीदार',
      f3Desc: 'प्रोसेसर और निर्यातक पारदर्शी बोली लगाते हैं—कोई छिपा कमीशन नहीं।',
      f4Title: 'अंग्रेज़ी, हिंदी और मराठी + ऑफ़लाइन PWA',
      f4Desc: 'तेज़ धूप में पढ़ने योग्य हाई-कंट्रास्ट मोड और त्वरित अलर्ट।',
      rolesHeading: 'एक जुड़ा हुआ कृषि नेटवर्क। चार समर्पित डैशबोर्ड।',
      rolesSub: 'सीधे किसी भी भूमिका के लाइव डेमो को आज़माएं।',
      howHeading: 'सामूहिक बिक्री कैसे काम करती है',
      step1: '30 सेकंड में एआई मंडी भाव देखें और अपनी फसल का अनुमान दर्ज करें।',
      step2: 'थोक मात्रा और ग्रेडिंग के लिए स्थानीय एफपीओ पूल से जुड़ें।',
      step3: 'सीधी बोली प्राप्त करें और डिजिटल भुगतान पाएं।',
      footerNote: 'MANDISETU v1.0 · ऑफ़लाइन-सक्षम PWA · डेमो पर्यावरण',
    },
    auth: {
      welcomeBack: 'MANDISETU में आपका स्वागत है',
      joinMandiSetu: 'MANDISETU पर अपना खेत पंजीकृत करें',
      subtitle: 'मोबाइल ओटीपी लॉगिन या त्वरित रोल डेमो चुनें।',
      tabLogin: 'किसान लॉगिन',
      tabRegister: 'नया पंजीकरण',
      phoneLabel: 'मोबाइल नंबर (+91)',
      phonePlaceholder: '98765 43210',
      sendOtp: 'ओटीपी भेजें',
      otpLabel: '4-अंकीय डेमो ओटीपी दर्ज करें',
      otpHint: 'डेमो टिप: तुरंत सत्यापन के लिए 1234 दर्ज करें',
      verifyAndEnter: 'सत्यापित करें और डैशबोर्ड खोलें',
      quickDemoHeading: 'त्वरित डेमो प्रवेश',
      stepPersonal: 'किसान विवरण',
      stepFarm: 'खेत और फसलें',
      stepConfirm: 'प्रोफ़ाइल पुष्टि',
      fullName: 'पूरा नाम',
      village: 'गाँव / ग्राम पंचायत',
      district: 'जिला',
      state: 'राज्य',
      acreage: 'खेती की भूमि (एकड़)',
      selectCrops: 'मुख्य फसलें चुनें',
      nextStep: 'आगे बढ़ें',
      prevStep: 'पीछे',
      createAccount: 'पंजीकरण पूरा करें',
    },
    farmer: {
      greeting: 'नमस्ते',
      marketRates: 'नजदीकी मंडी भाव और एआई संकेत',
      cropOverview: 'मेरी फसल और उत्पादन स्थिति',
      quickActions: 'त्वरित कृषि कार्य',
      sellingActivity: 'हाल की बिक्री और पूल गतिविधि',
      priceForecast: '14-दिन का एआई भाव और सामूहिक लाभ',
      revenueSplit: 'फसल के अनुसार आय विभाजन',
      actionSellPool: 'पूल में जोड़ें',
      actionBookTransport: 'वाहन बुक करें',
      actionAddCrop: 'फसल जोड़ें',
      actionSimulateLoad: 'लोडिंग देखें',
      recPool: 'एफपीओ पूल चुनें',
      recSellNow: 'अभी बेचें',
      recHold: '5–7 दिन रुकें',
      noActivities: 'इस फ़िल्टर से कोई बिक्री गतिविधि मेल नहीं खाती।',
    },
    buyer: {
      title: 'सत्यापित खरीदार प्रोक्योरमेंट डेस्क',
      subtitle: 'नमी और ग्रेड प्रमाणित एफपीओ सामूहिक लॉट पर सीधे बोली लगाएं।',
      availableLots: 'उपलब्ध सामूहिक लॉट',
      activeOrders: 'सक्रिय एस्क्रो और डिस्पैच ऑर्डर',
      procurementChart: 'खरीद मात्रा बनाम पारंपरिक मंडी लागत',
      placeBid: 'बोली लगाएं',
    },
    fpo: {
      title: 'एफपीओ सामूहिक एकत्रीकरण हब',
      subtitle: 'सदस्य किसानों की उपज एकत्र करें, ग्रेडिंग पूल चलाएं और बेहतर दाम दिलाएं।',
      activePools: 'सक्रिय सामूहिक पूल',
      memberLots: 'सदस्य किसान योगदान',
      createPool: 'नया पूल बनाएं',
      poolChart: 'फसल के अनुसार पूल प्रगति',
    },
    admin: {
      title: 'MANDISETU कमांड सेंटर',
      subtitle: 'एफपीओ/खरीदार केवाईसी, क्षेत्रीय मंडी भाव विसंगतियां और प्लेटफ़ॉर्म स्वास्थ्य देखें।',
      verificationQueue: 'केवाईसी सत्यापन कतार',
      regionalAlerts: 'क्षेत्रीय मंडी भाव अलर्ट',
      platformGrowth: 'मासिक पूल मात्रा और किसान पहुंच',
    },
    common: {
      perQuintal: '/ क्विंटल',
      quintals: 'क्विंटल',
      acres: 'एकड़',
      retry: 'पुनः प्रयास करें',
      resetDemo: 'डेमो रीसेट करें',
      simulateError: 'त्रुटि दिखाएं',
      simulateSkeleton: 'लोडिंग प्रीव्यू',
      clearFilters: 'फ़िल्टर हटाएं',
      saveChanges: 'बदलाव सहेजें',
      markAllRead: 'सभी पढ़ा हुआ चिह्नित करें',
      installPwa: 'PWA ऐप इंस्टॉल करें',
      all: 'सभी',
      unread: 'अपठित',
      language: 'भाषा',
      signOut: 'लॉगआउट',
    },
    voice: {
      marathiQuickBtn: 'मराठी में बोलें (मराठीत बोला)',
      marathiQuickDesc: 'मंडी भाव, शुद्ध कमाई और बिक्री की जानकारी के लिए आसान वॉइस मदद।',
      askByVoice: 'बोलकर पूछें',
      listening: 'सुन रहे हैं... साफ बोलें',
      listenAi: 'जवाब सुनें',
      stopAudio: 'आवाज़ रोकें',
      voiceUnsupported: 'इस ब्राउज़र में बोलकर पूछने की सुविधा नहीं है। कृपया नीचे लिखकर पूछें।',
      ttsUnsupported: 'इस डिवाइस पर ऑडियो सुनने की सुविधा उपलब्ध नहीं है।',
      simpleTip: 'बड़ा माइक बटन दबाएं या नीचे दिया गया कोई भी सवाल चुनें।',
    },
    ordersUi: {
      badge: 'प्रमाणित ऑर्डर और बिक्री खाता',
      title: 'ऑर्डर और बिक्री अनुरोध',
      subtitle: 'अनुरोध से लेकर सत्यापित लेन-देन पूरा होने तक हर चरण देखें और रसीद डाउनलोड करें।',
      refresh: 'रीफ़्रेश',
      newRequestBtn: 'नया बिक्री अनुरोध',
      totalOrders: 'कुल ऑर्डर',
      activePipeline: 'सक्रिय ऑर्डर',
      completed: 'पूरे हुए',
      disputedCancelled: 'विवाद / रद्द',
      myOrders: 'मेरे ऑर्डर',
      openRequests: 'खुले किसान अनुरोध',
      searchPlaceholder: 'ऑर्डर नंबर, फसल या स्थान खोजें...',
      filterAll: 'सभी ऑर्डर',
      filterActive: 'सक्रिय',
      filterCompleted: 'पूर्ण',
      filterDisputed: 'विवादित',
      filterCancelled: 'रद्द',
      emptyTitle: 'कोई ऑर्डर नहीं मिला',
      emptyDesc: 'जब आप बिक्री अनुरोध डालते हैं या खरीदार से सौदा पक्का होता है, तो ऑर्डर यहाँ दिखता है।',
      browseDemands: 'खरीदार मांग देखें',
      downloadVerified: 'सत्यापित रसीद डाउनलोड करें',
      downloadSummary: 'ऑर्डर सारांश डाउनलोड करें',
      cancelOrder: 'ऑर्डर रद्द करें',
      reportDispute: 'विवाद दर्ज करें',
      timelineTitle: 'ऑर्डर प्रगति चरण',
      auditHistory: 'पूर्ण ऑडिट इतिहास',
      sellerLabel: 'विक्रेता / किसान',
      buyerLabel: 'खरीदार',
    },
    notificationsUi: {
      title: 'सूचनाएं और अलर्ट',
      subtitle: 'ऑर्डर अपडेट, एफपीओ पूल संदेश, खरीदार अनुमोदन और मंडी भाव संकेत।',
      liveTitle: 'ताज़ा अपडेट',
      demoTitle: 'नमूना भाव और सिस्टम अलर्ट',
      openWorkspace: 'स्क्रीन खोलें',
      markRead: 'पढ़ा हुआ करें',
      emptyTitle: 'अभी कोई सूचना नहीं है',
      emptyDesc: 'ऑर्डर या बोली बदलने पर सूचनाएं यहाँ दिखाई देंगी।',
    },
    profileUi: {
      editHeading: 'प्रोफ़ाइल और खेत का विवरण बदलें',
      savedLanguage: 'पसंदीदा भाषा (खाते में सुरक्षित)',
      complaintHeading: 'शिकायत दर्ज करें / समस्या बताएं',
      complaintDesc: 'भाव, पिकअप में देरी, गुणवत्ता विवाद या खरीदार समस्या की शिकायत सीधे एडमिन को भेजें।',
      complaintCategory: 'समस्या का प्रकार',
      complaintSubject: 'संक्षिप्त विषय',
      complaintDetails: 'पूरी जानकारी लिखें',
      submitComplaint: 'एडमिन को शिकायत भेजें',
      myComplaints: 'मेरी भेजी गई शिकायतें',
    },
    settingsUi: {
      title: 'ऐप सेटिंग्स और सुगमता',
      subtitle: 'बड़े अक्षर, धूप में स्पष्ट मोड, हिंदी/मराठी आवाज़ और ऑफ़लाइन विकल्प चुनें।',
      languageTitle: 'अपनी भाषा चुनें',
      languageDesc: 'आपकी चुनी हुई भाषा आपके खाते में सेव रहती है।',
      accessibilityTitle: 'किसान सुगमता और वॉइस सहायता',
      sunlightLabel: 'तेज़ धूप के लिए हाई-कंट्रास्ट स्क्रीन',
      voiceToggleLabel: 'मराठी / हिंदी वॉइस सहायता',
      smsLabel: 'एसएमएस और व्हाट्सऐप भाव अलर्ट (डेमो)',
      offlineLabel: 'बिना इंटरनेट मंडी भाव सेव करें (PWA)',
    },
    errorsUi: {
      signInRequired: 'आगे बढ़ने के लिए कृपया लॉगिन करें।',
      genericLoad: 'जानकारी लोड नहीं हो सकी। कृपया पुनः प्रयास करें।',
    },
  },
  mr: {
    brandTagline: 'एआय मंडी बुद्धिमत्ता आणि सामूहिक विक्री',
    demoBadge: 'डेमो डेटा',
    demoBannerText:
      'हे परस्परसंवादी पूर्वावलोकन स्पष्टपणे लेबल केलेल्या नमुना मंडी दर, एफपीओ पूल आणि पायलट डेटावर आधारित आहे.',
    nav: {
      home: 'मुख्यपृष्ठ',
      farmer: 'शेतकरी',
      buyer: 'खरेदीदार',
      fpo: 'एफपीओ हब',
      admin: 'प्रशासक',
      profile: 'प्रोफाइल',
      notifications: 'सूचना',
      settings: 'सेटिंग्ज',
      mandi: 'बाजारभाव',
      finder: 'स्मार्ट मंडी',
      collective: 'शेतकरी गट',
      marketplace: 'खरेदीदार मागणी',
      orders: 'ऑर्डर व विक्री',
      advisor: 'एआय मदत',
      mandiShort: 'बाजार',
      finderShort: 'शोध',
      groupsShort: 'गट',
      ordersShort: 'ऑर्डर',
      aiShort: 'एआय',
      login: 'लॉगिन',
      register: 'नोंदणी',
      logout: 'डेमो बंद करा',
    },
    roles: {
      farmer: 'शेतकरी',
      buyer: 'प्रमाणित खरेदीदार',
      fpo: 'एफपीओ समन्वयक',
      admin: 'प्लॅटफॉर्म प्रशासक',
    },
    landing: {
      eyebrow: 'भारत कृषी-बुद्धिमत्ता PWA',
      heroTitle: 'एकत्र विका. बाजारभाव ओळखा. प्रति क्विंटल अधिक कमवा.',
      heroSubtitle:
        'MANDISETU स्थानिक एआय बाजारभाव अंदाज आणि एफपीओ सामूहिक पूलिंग एकत्र आणते, ज्यामुळे अल्पभूधारक शेतकऱ्यांना दलालांशिवाय थेट संस्थात्मक दर मिळतो.',
      ctaPrimary: 'शेतकरी लॉगिन / नोंदणी',
      ctaSecondary: 'थेट डेमो पहा',
      ctaCalculator: 'सामूहिक नफा मोजा',
      liveSignalTitle: 'एआय भाव संकेत · लासलगाव आणि नाशिक पट्टा',
      liveSignalDesc: 'बाजार समिती स्पॉट दर विरुद्ध एफपीओ सामूहिक पूल दराचा नमुना अंदाज',
      featuresHeading: 'भारताच्या बाजार समित्या, रस्ते आणि उन्हासाठी डिझाइन केलेले',
      featuresSub: '360px–430px स्मार्टफोन, कमी इंटरनेट आणि मराठी-हिंदी-इंग्रजी सुस्पष्टतेसाठी तयार.',
      f1Title: '१४ दिवसांचा एआय बाजारभाव अंदाज',
      f1Desc: 'ट्रॅक्टर भरण्यापूर्वी जवळच्या बाजार समितीचे दर, हमीभाव आणि विक्री/थांबण्याचे संकेत पहा.',
      f2Title: 'एफपीओ सामूहिक पूलिंग',
      f2Desc: 'लहान लॉट एकत्र करून २५०+ क्विंटलचा ग्रेड-प्रमाणित पूल तयार करा आणि मोठे खरेदीदार मिळवा.',
      f3Title: 'थेट B2B एस्क्रो खरेदीदार',
      f3Desc: 'प्रक्रिया उद्योग व निर्यातदार पारदर्शक बोली लावतात—कोणतीही छुपी दलाली नाही.',
      f4Title: 'मराठी, हिंदी व इंग्रजी + ऑफलाइन PWA',
      f4Desc: 'कडक उन्हात स्पष्ट दिसणारा हाय-कॉन्ट्रास्ट मोड आणि त्वरित सूचना.',
      rolesHeading: 'एक जोडलेले कृषी जाळे. चार स्वतंत्र डॅशबोर्ड.',
      rolesSub: 'थेट कार्यपद्धती तपासण्यासाठी खालीलपैकी कोणतीही भूमिका निवडा.',
      howHeading: 'सामूहिक विक्री कशी कार्य करते',
      step1: '३० सेकंदात एआय मंडी दर तपासा आणि पिकाचा अंदाज नोंदवा.',
      step2: 'मोठ्या प्रमाणासाठी व ग्रेडिंगसाठी स्थानिक एफपीओ पूलमध्ये सामील व्हा.',
      step3: 'थेट खरेदीदार बोली आणि जलद डिजिटल पेमेंट मिळवा.',
      footerNote: 'MANDISETU v1.0 · ऑफलाइन-सक्षम PWA · डेमो वातावरण',
    },
    auth: {
      welcomeBack: 'MANDISETU मध्ये आपले स्वागत आहे',
      joinMandiSetu: 'MANDISETU वर शेतीची नोंदणी करा',
      subtitle: 'मोबाइल ओटीपी लॉगिन किंवा त्वरित डेमो प्रवेश निवडा.',
      tabLogin: 'शेतकरी लॉगिन',
      tabRegister: 'नवीन नोंदणी',
      phoneLabel: 'मोबाइल क्रमांक (+91)',
      phonePlaceholder: '98765 43210',
      sendOtp: 'ओटीपी पाठवा',
      otpLabel: '४-अंकी डेमो ओटीपी टाका',
      otpHint: 'डेमो टीप: त्वरित पडताळणीसाठी 1234 टाका',
      verifyAndEnter: 'पडताळणी करा व डॅशबोर्ड उघडा',
      quickDemoHeading: 'त्वरित डेमो प्रवेश',
      stepPersonal: 'शेतकरी माहिती',
      stepFarm: 'शेत आणि पिके',
      stepConfirm: 'प्रोफाइल खात्री',
      fullName: 'पूर्ण नाव',
      village: 'गाव / ग्रामपंचायत',
      district: 'जिल्हा',
      state: 'राज्य',
      acreage: 'लागवड क्षेत्र (एकर)',
      selectCrops: 'मुख्य पिके निवडा',
      nextStep: 'पुढे जा',
      prevStep: 'मागे',
      createAccount: 'नोंदणी पूर्ण करा',
    },
    farmer: {
      greeting: 'नमस्कार',
      marketRates: 'जवळचे बाजारभाव आणि एआय संकेत',
      cropOverview: 'माझी पिके आणि उत्पादन स्थिती',
      quickActions: 'त्वरित शेतकरी कृती',
      sellingActivity: 'अलीकडील विक्री व पूल नोंदी',
      priceForecast: '१४-दिवसांचा एआय दर आणि पूल फायदा अंदाज',
      revenueSplit: 'पिकानुसार उत्पन्न विभागणी',
      actionSellPool: 'पूलमध्ये सामील व्हा',
      actionBookTransport: 'वाहतूक बुक करा',
      actionAddCrop: 'पीक जोडा',
      actionSimulateLoad: 'लोडिंग पहा',
      recPool: 'एफपीओ पूल निवडा',
      recSellNow: 'आत्ता विका',
      recHold: '५–७ दिवस थांबा',
      noActivities: 'या फिल्टरशी जुळणारी कोणतीही विक्री नोंद नाही.',
    },
    buyer: {
      title: 'प्रमाणित खरेदीदार प्रोक्योरमेंट डेस्क',
      subtitle: 'ओलावा व ग्रेड तपासलेल्या एफपीओ सामूहिक लॉटवर थेट बोली लावा.',
      availableLots: 'उपलब्ध सामूहिक लॉट',
      activeOrders: 'सक्रिय एस्क्रो व वाहतूक ऑर्डर',
      procurementChart: 'खरेदी प्रमाण विरुद्ध पारंपरिक मंडी खर्च',
      placeBid: 'बोली लावा',
    },
    fpo: {
      title: 'एफपीओ सामूहिक एकत्रीकरण हब',
      subtitle: 'सभासद शेतकऱ्यांचे पीक एकत्र करा, ग्रेडिंग पूल चालवा आणि अधिक दर मिळवून द्या.',
      activePools: 'सक्रिय सामूहिक पूल',
      memberLots: 'सभासद शेतकरी योगदान',
      createPool: 'नवीन पूल तयार करा',
      poolChart: 'पिकानुसार पूल प्रगती',
    },
    admin: {
      title: 'MANDISETU कमांड सेंटर',
      subtitle: 'एफपीओ/खरेदीदार केवायसी, प्रादेशिक मंडी भाव बदल आणि प्लॅटफॉर्म स्थिती पहा.',
      verificationQueue: 'केवायसी पडताळणी रांग',
      regionalAlerts: 'प्रादेशिक मंडी भाव इशारे',
      platformGrowth: 'मासिक पूल प्रमाण आणि शेतकरी सहभाग',
    },
    common: {
      perQuintal: '/ क्विंटल',
      quintals: 'क्विंटल',
      acres: 'एकर',
      retry: 'पुन्हा प्रयत्न करा',
      resetDemo: 'डेमो डेटा रीसेट करा',
      simulateError: 'त्रुटी तपासा',
      simulateSkeleton: 'लोडिंग पूर्वावलोकन',
      clearFilters: 'फिल्टर काढा',
      saveChanges: 'बदल जतन करा',
      markAllRead: 'सर्व वाचलेले करा',
      installPwa: 'PWA अ‍ॅप इंस्टॉल करा',
      all: 'सर्व',
      unread: 'न वाचलेले',
      language: 'भाषा',
      signOut: 'बाहेर पडा',
    },
    voice: {
      marathiQuickBtn: 'मराठीत बोला (आवाज मदत)',
      marathiQuickDesc: 'कांदा भाव, निव्वळ कमाई आणि विक्रीची माहिती एका बटनावर मराठीत ऐका व विचारा.',
      askByVoice: 'बोलून विचारा',
      listening: 'ऐकत आहोत... स्पष्ट बोला',
      listenAi: 'उत्तर ऐका',
      stopAudio: 'आवाज थांबवा',
      voiceUnsupported: 'या ब्राउझरमध्ये आवाज इनपुट उपलब्ध नाही. कृपया खाली टाईप करून विचारा.',
      ttsUnsupported: 'या डिव्हाइसवर आवाज ऐकण्याची सुविधा उपलब्ध नाही.',
      simpleTip: 'मोठे माइक बटण दाबा किंवा खालील सोपा प्रश्न निवडा.',
    },
    ordersUi: {
      badge: 'पडताळलेली ऑर्डर व विक्री नोंदवही',
      title: 'ऑर्डर आणि विक्री विनंत्या',
      subtitle: 'विक्री विनंतीपासून ते खात्रीशीर व्यवहार पूर्ण होईपर्यंत सर्व टप्पे पहा आणि पावती डाउनलोड करा.',
      refresh: 'ताजे करा',
      newRequestBtn: 'नवीन विक्री विनंती',
      totalOrders: 'एकूण ऑर्डर',
      activePipeline: 'सुरू असलेल्या ऑर्डर',
      completed: 'पूर्ण झालेले',
      disputedCancelled: 'वाद / रद्द',
      myOrders: 'माझ्या ऑर्डर',
      openRequests: 'खुल्या शेतकरी विनंत्या',
      searchPlaceholder: 'ऑर्डर क्रमांक, पीक किंवा ठिकाण शोधा...',
      filterAll: 'सर्व ऑर्डर',
      filterActive: 'सुरू असलेले',
      filterCompleted: 'पूर्ण झालेले',
      filterDisputed: 'वादग्रस्त',
      filterCancelled: 'रद्द केलेले',
      emptyTitle: 'कोणतीही ऑर्डर सापडली नाही',
      emptyDesc: 'तुम्ही नवीन विक्री विनंती पाठवल्यावर किंवा खरेदीदाराशी करार झाल्यावर ऑर्डर येथे दिसेल.',
      browseDemands: 'खरेदीदार मागणी पहा',
      downloadVerified: 'खात्रीशीर पावती डाउनलोड करा',
      downloadSummary: 'ऑर्डर सारांश डाउनलोड करा',
      cancelOrder: 'ऑर्डर रद्द करा',
      reportDispute: 'तक्रार / वाद नोंदवा',
      timelineTitle: 'ऑर्डर प्रगती टप्पे',
      auditHistory: 'पूर्ण नोंदींचा इतिहास',
      sellerLabel: 'विक्रेता / शेतकरी',
      buyerLabel: 'खरेदीदार',
    },
    notificationsUi: {
      title: 'सूचना आणि अलर्ट',
      subtitle: 'ऑर्डर अपडेट, एफपीओ गट निरोप, खरेदीदार मान्यता आणि बाजारभाव संकेत.',
      liveTitle: 'ताज्या सूचना',
      demoTitle: 'नमुना भाव व सिस्टम अलर्ट',
      openWorkspace: 'स्क्रीन उघडा',
      markRead: 'वाचलेले करा',
      emptyTitle: 'अजून कोणतीही सूचना नाही',
      emptyDesc: 'ऑर्डर किंवा बोली बदलल्यावर सूचना येथे दिसतील.',
    },
    profileUi: {
      editHeading: 'प्रोफाइल आणि शेतीची माहिती बदला',
      savedLanguage: 'निवडलेली भाषा (खात्यात जतन)',
      complaintHeading: 'तक्रार नोंदवा / अडचण कळवा',
      complaintDesc: 'भाव तफावत, उशिरा पिकअप, वजन वाद किंवा खरेदीदार तक्रार थेट प्रशासकाकडे पाठवा.',
      complaintCategory: 'तक्रारीचा प्रकार',
      complaintSubject: 'थोडक्यात विषय',
      complaintDetails: 'सविस्तर माहिती लिहा',
      submitComplaint: 'प्रशासकाकडे तक्रार पाठवा',
      myComplaints: 'माझ्या नोंदवलेल्या तक्रारी',
    },
    settingsUi: {
      title: 'अ‍ॅप सेटिंग्ज आणि सोपेपणा',
      subtitle: 'मोठी अक्षरे, उन्हात स्पष्ट दिसणारा मोड, मराठी आवाज मदत आणि ऑफलाइन पर्याय.',
      languageTitle: 'तुमची भाषा निवडा',
      languageDesc: 'तुम्ही निवडलेली भाषा प्रत्येक लॉगिनसाठी खात्यात जतन राहते.',
      accessibilityTitle: 'शेतकरी सोपेपणा आणि आवाज मदत',
      sunlightLabel: 'कडक उन्हात स्पष्ट दिसणारा हाय-कॉन्ट्रास्ट मोड',
      voiceToggleLabel: 'मराठी / हिंदी आवाज मदत सुरू ठेवा',
      smsLabel: 'एसएमएस आणि व्हॉट्सअ‍ॅप भाव अलर्ट (डेमो)',
      offlineLabel: 'इंटरनेटशिवाय बाजारभाव जतन करा (PWA)',
    },
    errorsUi: {
      signInRequired: 'पुढे जाण्यासाठी कृपया लॉगिन करा.',
      genericLoad: 'माहिती लोड होऊ शकली नाही. कृपया पुन्हा प्रयत्न करा.',
    },
  },
};
