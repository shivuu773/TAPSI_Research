export const en = {
  // Common / Labels
  safe: 'Safe',
  unsafe: 'Unsafe',
  loading: 'Loading...',
  tryAgain: 'Try again',

  // Header
  navRiskMap: 'Risk map',
  navCompare: 'Compare',
  navGuides: 'Guides',
  navAbout: 'About',
  signIn: 'Sign in',
  signOut: 'Sign out',
  languageSwitchLabel: 'Language',

  // FilterBar
  filtersRegion: 'Map filters',
  monthLabel: 'Month',
  yearLabel: 'Year',
  avgAllYears: 'Average of all years',
  stateLabel: 'State',
  allStates: 'All states',
  placeTypeLabel: 'Place type',
  allTypes: 'All types',
  searchLabel: 'Search by name',
  searchPlaceholder: 'e.g. Shimla, Goa...',
  legendLabel: 'Risk legend',
  month_1: 'January',
  month_2: 'February',
  month_3: 'March',
  month_4: 'April',
  month_5: 'May',
  month_6: 'June',
  month_7: 'July',
  month_8: 'August',
  month_9: 'September',
  month_10: 'October',
  month_11: 'November',
  month_12: 'December',

  // StatTiles
  statsRegion: 'Summary statistics',
  locationsShown: 'Locations shown',
  labelledUnsafe: 'Labelled Unsafe',
  shareUnsafe: 'Share Unsafe',

  // LocationCard
  selectedLocation: 'Selected location',
  selectPrompt:
    'Click a marker on the map or a name in the list to see its details.',
  addToCompare: 'Add to compare',
  addedToCompare: 'Added to compare',
  riskScoreCaption: 'Rule-based risk score (0-1)',
  thresholdNote: 'Unsafe if score > {threshold} (median)',
  inputsHeading: 'Inputs for this month',
  inputRainfall: 'Rainfall (mm)',
  inputTemperature: 'Temperature (°C)',
  inputHumidity: 'Humidity (%)',
  inputLandslide: 'Landslide class (0-2)',
  inputCrime: 'Crime rate per 100,000',
  inputTouristDensity: 'Tourist density',

  // TopList
  topListTitle: 'Highest risk scores (current filters)',
  topListEmpty: 'No locations match the filters.',

  // ImportanceChart
  importanceTitle: 'What the model relies on',
  importanceCaption:
    'Random Forest permutation importance (drop in F1). It reflects how the rule-based label was built, not real causes.',
  importanceEmpty: 'No importance data.',

  // Disclaimer
  disclaimerHeading: 'Read this first',
  disclaimerBody:
    'Rule-based risk score for research use; not a prediction of real safety incidents. Scores combine rainfall, humidity, temperature, crime and landslide data. Months use 2020-2022 data (the average or the year you pick); they are not a forecast.',

  // About
  aboutTitle: 'About TAPSI',
  aboutIntro:
    'TAPSI is a research prototype showing a rule-based risk score for tourist locations in India month by month.',
  aboutHowTitle: 'How the score is built',
  aboutHowBody:
    'Environmental risk (rainfall, humidity, temperature deviation), crime rate and landslide class become percentile ranks combined with weights 0.5, 0.375 and 0.125, and records above the median score are labelled Unsafe.',
  aboutLimitsTitle: 'Limitations',
  aboutLimit1:
    'The label is a rule applied to the inputs and is not checked against recorded incidents.',
  aboutLimit2:
    'Crime and tourism data are state-level and annual, so places in one state share a value in a year.',
  aboutLimit3: 'Weather comes from a coarse grid of about 50 km.',
  aboutLimit4: 'Landslide risk is a static three-class proxy.',
  aboutLimit5: 'Months use 2020-2022 data and are not a forecast.',

  // SignIn
  signInTitle: 'Sign in',
  signInSubtitle:
    'We send a one-time code. There is no password to remember.',
  mobileLabel: 'Mobile number',
  emailLabel: 'Email address',
  consentText:
    'I have read the Privacy Notice. TAPSI keeps only my contact detail and my saved trips, and I can delete my account at any time.',
  sendCode: 'Send code',
  sendingCode: 'Sending code...',
  browseWithoutAccount: 'Browsing the risk map needs no account.',
  sendCodeFallbackError: 'Could not send the code. Please try again.',

  // VerifyOtp
  verifyTitle: 'Enter the 6-digit code',
  sentTo: 'Sent to',
  changeNumber: 'Change number',
  changeEmail: 'Change email',
  demoCodeHint: 'Demo mode: the code is',
  verifyButton: 'Verify and continue',
  verifyingButton: 'Verifying...',
  resendIn: 'Resend code in',
  resendButton: 'Resend code',
  resendingButton: 'Sending...',
  codeNote:
    'The code works once and expires in 5 minutes. TAPSI will never ask you to read it out.',
  errInvalidCode: 'Wrong or expired code. {attempts} attempts left.',
  errLocked: 'Too many wrong attempts. Try again in {minutes} minutes.',
  errResendSoon:
    'Please wait {seconds} seconds before requesting another code.',
  errRateLimited: 'Too many code requests. Please try again later.',
  errVerifyFallback: 'Verification failed. Please try again.',
} as const;

export type I18nKey = keyof typeof en;