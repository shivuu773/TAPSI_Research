import type { I18nKey } from './en';

export const hi: Record<I18nKey, string> = {
  // Common / Labels
  safe: 'सुरक्षित',
  unsafe: 'असुरक्षित',
  loading: 'लोड हो रहा है...',
  tryAgain: 'फिर से कोशिश करें',

  // Header
  navRiskMap: 'जोखिम मानचित्र',
  navCompare: 'तुलना करें',
  navGuides: 'गाइड्स',
  navAbout: 'परिचय',
  signIn: 'साइन इन',
  signOut: 'साइन आउट',
  languageSwitchLabel: 'भाषा',

  // FilterBar
  filtersRegion: 'मानचित्र फ़िल्टर',
  monthLabel: 'महीना',
  yearLabel: 'वर्ष',
  avgAllYears: 'सभी वर्षों का औसत',
  stateLabel: 'राज्य',
  allStates: 'सभी राज्य',
  placeTypeLabel: 'स्थान का प्रकार',
  allTypes: 'सभी प्रकार',
  searchLabel: 'नाम से खोजें',
  searchPlaceholder: 'जैसे शिमला, गोवा...',
  legendLabel: 'जोखिम संकेत',
  month_1: 'जनवरी',
  month_2: 'फ़रवरी',
  month_3: 'मार्च',
  month_4: 'अप्रैल',
  month_5: 'मई',
  month_6: 'जून',
  month_7: 'जुलाई',
  month_8: 'अगस्त',
  month_9: 'सितंबर',
  month_10: 'अक्तूबर',
  month_11: 'नवंबर',
  month_12: 'दिसंबर',

  // StatTiles
  statsRegion: 'सारांश आँकड़े',
  locationsShown: 'दिखाए गए स्थान',
  labelledUnsafe: 'असुरक्षित चिह्नित',
  shareUnsafe: 'असुरक्षित प्रतिशत',

  // LocationCard
  selectedLocation: 'चुना गया स्थान',
  selectPrompt:
    'विवरण देखने के लिए मानचित्र पर किसी मार्कर या सूची में किसी नाम पर क्लिक करें।',
  addToCompare: 'तुलना में जोड़ें',
  addedToCompare: 'तुलना में जोड़ा गया',
  riskScoreCaption: 'नियम-आधारित जोखिम स्कोर (0-1)',
  thresholdNote: 'यदि स्कोर > {threshold} (माध्यिका) हो तो असुरक्षित',
  inputsHeading: 'इस महीने के इनपुट',
  inputRainfall: 'वर्षा (मिमी)',
  inputTemperature: 'तापमान (°C)',
  inputHumidity: 'आर्द्रता (%)',
  inputLandslide: 'भूस्खलन वर्ग (0-2)',
  inputCrime: 'अपराध दर प्रति 1,00,000',
  inputTouristDensity: 'पर्यटक घनत्व',

  // TopList
  topListTitle: 'उच्चतम जोखिम स्कोर (वर्तमान फ़िल्टर)',
  topListEmpty: 'फ़िल्टर से कोई स्थान मेल नहीं खाता।',

  // ImportanceChart
  importanceTitle: 'मॉडल किन कारकों पर निर्भर है',
  importanceCaption:
    'रैंडम फ़ॉरेस्ट पर्म्यूटेशन इम्पॉर्टेंस (F1 में गिरावट)। यह दर्शाता है कि नियम-आधारित लेबल कैसे बना, वास्तविक कारण नहीं।',
  importanceEmpty: 'कोई महत्व डेटा उपलब्ध नहीं है।',

  // Disclaimer
  disclaimerHeading: 'पहले यह पढ़ें',
  disclaimerBody:
    'शोध उपयोग के लिए नियम-आधारित जोखिम स्कोर; यह वास्तविक सुरक्षा घटनाओं की भविष्यवाणी नहीं है। स्कोर वर्षा, आर्द्रता, तापमान, अपराध और भूस्खलन डेटा को मिलाते हैं। महीने 2020-2022 के डेटा (औसत या आपके चुने हुए वर्ष) का उपयोग करते हैं; यह कोई पूर्वानुमान नहीं है।',

  // About
  aboutTitle: 'TAPSI के बारे में',
  aboutIntro:
    'TAPSI एक शोध प्रोटोटाइप है जो भारत के पर्यटन स्थलों के लिए महीने-दर-महीने नियम-आधारित जोखिम स्कोर दिखाता है।',
  aboutHowTitle: 'स्कोर कैसे बनाया गया है',
  aboutHowBody:
    'पर्यावरणीय जोखिम (वर्षा, आर्द्रता, तापमान विचलन), अपराध दर और भूस्खलन वर्ग को प्रतिशतक रैंक में बदलकर 0.5, 0.375 और 0.125 के भार से जोड़ा जाता है, और माध्यिका स्कोर से ऊपर के रिकॉर्ड को असुरक्षित लेबल किया जाता है।',
  aboutLimitsTitle: 'सीमाएँ',
  aboutLimit1:
    'लेबल इनपुट पर लागू एक नियम है और इसे दर्ज की गई घटनाओं से सत्यापित नहीं किया गया है।',
  aboutLimit2:
    'अपराध और पर्यटन डेटा राज्य-स्तरीय और वार्षिक हैं, इसलिए एक राज्य के स्थान एक वर्ष में समान मान साझा करते हैं।',
  aboutLimit3: 'मौसम डेटा लगभग 50 किमी के मोटे ग्रिड से आता है।',
  aboutLimit4: 'भूस्खलन जोखिम एक स्थिर तीन-वर्ग प्रॉक्सी है।',
  aboutLimit5:
    'महीने 2020-2022 के डेटा का उपयोग करते हैं और यह कोई पूर्वानुमान नहीं है।',

  // SignIn
  signInTitle: 'साइन इन',
  signInSubtitle:
    'हम एक वन-टाइम कोड भेजते हैं। कोई पासवर्ड याद रखने की ज़रूरत नहीं है।',
  mobileLabel: 'मोबाइल नंबर',
  emailLabel: 'ईमेल पता',
  consentText:
    'मैंने गोपनीयता सूचना पढ़ ली है। TAPSI केवल मेरा संपर्क विवरण और मेरी सहेजी गई यात्राएँ रखता है, और मैं किसी भी समय अपना खाता हटा सकता/सकती हूँ।',
  sendCode: 'कोड भेजें',
  sendingCode: 'कोड भेजा जा रहा है...',
  browseWithoutAccount: 'जोखिम मानचित्र देखने के लिए खाते की आवश्यकता नहीं है।',
  sendCodeFallbackError: 'कोड नहीं भेजा जा सका। कृपया फिर से कोशिश करें।',

  // VerifyOtp
  verifyTitle: '6-अंकीय कोड दर्ज करें',
  sentTo: 'भेजा गया:',
  changeNumber: 'नंबर बदलें',
  changeEmail: 'ईमेल बदलें',
  demoCodeHint: 'डेमो मोड: कोड है',
  verifyButton: 'सत्यापित करें और आगे बढ़ें',
  verifyingButton: 'सत्यापन हो रहा है...',
  resendIn: 'कोड फिर से भेजें:',
  resendButton: 'कोड फिर से भेजें',
  resendingButton: 'भेजा जा रहा है...',
  codeNote:
    'कोड एक बार काम करता है और 5 मिनट में समाप्त हो जाता है। TAPSI आपसे कभी इसे बोलकर बताने को नहीं कहेगा।',
  errInvalidCode: 'गलत या समाप्त कोड। {attempts} प्रयास शेष हैं।',
  errLocked: 'बहुत अधिक गलत प्रयास। {minutes} मिनट बाद फिर से कोशिश करें।',
  errResendSoon:
    'कृपया नया कोड माँगने से पहले {seconds} सेकंड प्रतीक्षा करें।',
  errRateLimited: 'बहुत अधिक कोड अनुरोध। कृपया बाद में फिर से कोशिश करें।',
  errVerifyFallback: 'सत्यापन विफल रहा। कृपया फिर से कोशिश करें।',
};