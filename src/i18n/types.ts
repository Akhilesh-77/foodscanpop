import {DietaryTag, IngredientItem, ProductCategory} from '../types';

export type IngredientRuleId =
  | 'corn_syrup'
  | 'added_sugar'
  | 'low_cal_sweetener'
  | 'whole_grain'
  | 'flour_starch'
  | 'dairy'
  | 'protein_source'
  | 'oil_fat'
  | 'salt'
  | 'emulsifier'
  | 'thickener'
  | 'food_acid'
  | 'preservative'
  | 'leavening'
  | 'modified_starch'
  | 'savory_enhancer'
  | 'flavoring'
  | 'vitamin_mineral'
  | 'water'
  | 'coloring'
  | 'default';

export interface TranslationBundle {
  // Brand & Core Navigation
  appName: string;
  tagline: string;
  navHome: string;
  navScan: string;
  navSaved: string;
  navCompare: string;
  navAlternatives: string;
  navReceipt: string;
  navProfile: string;
  navMoreTools: string;
  navProfileSubtitle: string;
  navDietFiltersCount: string; // "{count} diet filters"

  // Common Actions & Status
  back: string;
  next: string;
  cancel: string;
  close: string;
  clear: string;
  reset: string;
  details: string;
  openDetails: string;
  copy: string;
  copied: string;
  loading: string;
  onlineStatus: string;
  offlineStatus: string;
  offlineBanner: string;
  installApp: string;
  installedStandalone: string;
  howToInstall: string;
  installOnIos: string;
  gotIt: string;

  // Language Selector
  language: string;
  chooseLanguage: string;
  languageChangedTo: string; // "Language changed to {lang}"

  // Greetings & Home
  greetingMorning: string;
  greetingAfternoon: string;
  greetingEvening: string;
  homeSubtitle: string;
  homeHeroDesc: string;
  scanYourFood: string;
  typeBarcode: string;
  quickSearchTitle: string;
  searchPlaceholder: string;
  noLocalSearchMatch: string; // "No match found locally for \"{query}\"."
  searchOnlineCta: string;
  compareCardTitle: string;
  compareCardSub: string;
  alternativesCardTitle: string;
  alternativesCardSub: string;
  dailyOverviewTitle: string;
  dailyOverviewSub: string; // "Based on {count} food(s) logged today · For simple tracking only"
  scanAndLogItem: string;
  loggedItemsLabel: string;
  ofDailyRef: string; // "{pct}% of daily guide"
  recentlyScanned: string;
  recentlyScannedSub: string;
  viewAll: string;
  noScannedYet: string;
  noScannedYetSub: string;
  openScanner: string;
  quickSwapsTitle: string;
  quickSwapsSub: string;
  exploreSwaps: string;
  compareWith: string; // "Compare with {name}"
  comparePair: string;

  // Onboarding
  onboardingBadge: string;
  onboardingIntro: string;
  onboardingSkip: string;
  onboardingStepOf: string; // "Step {step} of 4"
  onboardingSlide1Title: string;
  onboardingSlide1Desc: string;
  onboardingSlide2Title: string;
  onboardingSlide2Desc: string;
  onboardingSlide3Title: string;
  onboardingSlide3Desc: string;
  onboardingPersonalizeTitle: string;
  onboardingPersonalizeDesc: string;
  onboardingNameLabel: string;
  onboardingDietLabel: string;
  onboardingGetStarted: string;
  onboardingFooter: string;

  // Scanner
  scannerSubtitle: string;
  scannerTitle: string;
  tabCamera: string;
  tabManual: string;
  tabSearch: string;
  liveCameraTitle: string;
  liveCameraDesc: string;
  startCamera: string;
  stopCamera: string;
  scanQrImage: string;
  flashlightOn: string;
  flashlightOff: string;
  noFlashlight: string;
  cameraPromptTitle: string;
  cameraPromptDesc: string;
  cameraRequesting: string;
  readingQrImage: string;
  cameraTip: string;
  cameraUnavailableTitle: string;
  cameraUnavailableDesc: string;
  quickBarcodeTitle: string;
  quickBarcodeDesc: string;
  barcodePlaceholder: string;
  lookUp: string;
  quickTryTitle: string;
  scanAction: string;
  manualTitle: string;
  manualDesc: string;
  manualFieldLabel: string;
  qrDetectedLabel: string; // "Code found in QR: {code}"
  validBarcodeLabel: string; // "Valid {format} barcode"
  barcodeHint: string;
  lookUpProduct: string;
  addCustomProduct: string;
  testVerifiedTitle: string;
  testQrButton: string;
  searchOnlineTitle: string;
  searchOnlinePlaceholder: string;
  searchOnlineBtn: string;
  liveResultsTitle: string; // "Online results ({count})"
  searchingOnline: string;
  noOnlineResults: string;
  localMatchesTitle: string; // "Matching foods ({count})"
  featuredFoodsTitle: string;
  noLocalMatches: string;
  lookingUpTitle: string;
  lookingUpDesc: string;
  notFoundTitle: string;
  unsupportedQrTitle: string;
  offlineMissTitle: string;
  scannedValueLabel: string; // "Scanned: {value}"
  unsupportedQrDesc: string;
  offlineMissDesc: string;
  notFoundDesc: string;
  networkErrorDesc: string;
  addMissingProductBtn: string;
  tryAnotherCode: string;

  // Product Details & Nutrition
  fetchingProduct: string;
  productNotFoundBack: string;
  verifiedRecord: string;
  userAddedRecord: string;
  servingSizeLabel: string;
  servingNotListed: string;
  labelAttributes: string;
  matchesYourPrefs: string;
  viewQrCode: string;
  saveItem: string;
  savedItem: string;
  logServing: string;
  loggedToday: string;
  similarOptions: string;
  nutritionFacts: string;
  perServing: string;
  per100Unit: string; // "Per 100{unit}"
  notListed: string;
  allergensLabel: string;
  allergensFallback: string;
  ingredientsTitle: string;
  ingredientsDesc: string;
  ingredientsUnavailable: string;
  ingredientCategory: string;
  similarAlternativesTitle: string;
  similarAlternativesSub: string;
  viewAllOptions: string;
  dataSourceLabel: string;
  disclaimerText: string;
  openSourceLink: string;
  copyUpc: string;
  copiedUpc: string;

  // Nutrients
  calories: string;
  sugar: string;
  protein: string;
  fat: string;
  saturatedFat: string;
  salt: string;
  fiber: string;

  // Nutritional Highlights
  hlLowSugar: string;
  hlHigherSugar: string;
  hlGoodProtein: string;
  hlHighFiber: string;
  hlHigherSalt: string;
  hlLowSalt: string;

  // Product QR Modal
  qrModalBadge: string;
  qrModalExistingUpc: string;
  qrModalHelper: string;
  qrGenerating: string;
  qrError: string;
  qrDownload: string;
  qrShare: string;
  qrCopyLink: string;
  qrCopiedLink: string;
  qrDownloadedMsg: string;
  qrSharedMsg: string;
  qrCopiedForShareMsg: string;

  // Manual Product Modal
  addProductSubtitle: string;
  addProductTitle: string;
  addProductDesc: string;
  fieldBarcode: string;
  fieldCategory: string;
  fieldProductName: string;
  fieldBrand: string;
  fieldServing: string;
  fieldUnit: string;
  unitSolid: string;
  unitLiquid: string;
  optionalNutrition: string;
  fieldIngredients: string;
  saveAndOpen: string;
  errEnterBarcode: string;
  errEnterName: string;

  // Compare Page
  compareSubtitle: string;
  compareTitle: string;
  quickMatchups: string;
  productA: string;
  productB: string;
  swapProducts: string;
  breakdownTitle: string;
  sameProductSelected: string;
  notOnBothLabels: string;
  sameValueBoth: string;
  hasLower: string; // "{name} has less {metric} ({diff}{unit} less)"
  hasHigher: string; // "{name} has more {metric} ({diff}{unit} more)"
  summaryTitle: string;
  summaryDisclaimer: string;
  ingredientDiffTitle: string;
  onlyInProduct: string; // "Only in {name}"
  noneListed: string;
  sharedIngredients: string; // "Shared ingredients ({count})"
  noSharedIngredients: string;

  // Alternatives Page
  alternativesSubtitle: string;
  alternativesTitle: string;
  alternativesDesc: string;
  findAlternativesFor: string;
  sameCategory: string;
  allCategories: string;
  lowerSugarOnly: string;
  noAlternativesMatch: string;
  noAlternativesDesc: string;
  includeAllCategories: string;
  clearFilters: string;
  whySuggested: string; // "Why suggested vs {name}:"
  compareSideBySide: string;
  lessSugarReason: string; // "{diff}g less sugar per 100{unit}"
  lessSaltReason: string; // "{diff}g less salt per 100{unit}"
  lessFatReason: string; // "{diff}g less fat per 100{unit}"
  moreProteinReason: string; // "+{diff}g more protein per 100{unit}"
  moreFiberReason: string; // "+{diff}g more fiber per 100{unit}"
  sameCategoryReason: string;

  // History & Saved Page
  historySubtitle: string;
  historyTitle: string;
  tabScanned: string;
  tabSaved: string;
  tabCompared: string;
  tabReceipts: string;
  filterHistoryPlaceholder: string;
  noScansTitle: string;
  noScansDesc: string;
  goToScanner: string;
  noSavedTitle: string;
  noSavedDesc: string;
  noComparedTitle: string;
  noComparedDesc: string;
  startComparison: string;
  reopen: string;
  noReceiptsTitle: string;
  noReceiptsDesc: string;
  openReceiptScanner: string;
  minsAgo: string; // "{n}m ago"
  hrsAgo: string; // "{n}h ago"

  // Receipt Scanner Page
  receiptSubtitle: string;
  receiptTitle: string;
  receiptDesc: string;
  uploadReceiptTitle: string;
  uploadReceiptDesc: string;
  captureOrUpload: string;
  runReceiptDemo: string;
  sampleReceiptsTitle: string;
  sampleReceiptsDesc: string;
  scanningReceipt: string;
  shoppingSummaryTitle: string;
  totalKcal: string;
  totalSugar: string;
  totalProtein: string;
  highestSugarBasket: string;
  highestProteinBasket: string;
  checkLowerSugar: string;
  receiptNote: string;

  // Profile & Settings + Hidden Project Tools
  profileSubtitle: string;
  profileTitle: string;
  displayNameLabel: string;
  avatarLabel: string;
  dietPrefsTitle: string;
  dietPrefsDesc: string;
  themeTitle: string;
  themeLight: string;
  themeDark: string;
  themeSystem: string;
  accessibilityTitle: string;
  largeTextLabel: string;
  largeTextDesc: string;
  reducedMotionLabel: string;
  reducedMotionDesc: string;
  highContrastLabel: string;
  highContrastDesc: string;
  installSectionTitle: string;
  installSectionDesc: string;
  dataControlsTitle: string;
  replayOnboarding: string;
  restoreSample: string;
  clearAllHistory: string;
  confirmClearText: string;
  yesClearAll: string;
  historyRestoredMsg: string;
  historyClearedMsg: string;

  // Hidden Project Tools Panel
  projectToolsLabel: string;
  projectToolsTitle: string;
  projectToolsDesc: string;
  openDirectoryTool: string;
  openDirectoryToolDesc: string;
  openDataExplorerTool: string;
  openDataExplorerToolDesc: string;

  // UPC Product Directory (Hidden inside Project Tools)
  directorySubtitle: string;
  directoryTitle: string;
  directoryDesc: string;
  searchDirectoryPlaceholder: string;
  sortAZ: string;
  sortZA: string;
  showAll: string;
  paginate: string;
  showingCount: string; // "Showing {visible} of {total} products"
  copyAllUpcs: string;
  copyNameUpc: string;
  exportCsv: string;
  colProductName: string;
  colUpc: string;
  colQrActions: string;
  noDirectoryMatches: string;
  clearSearch: string;
  lookUpInScanner: string;
  prevPage: string;
  nextPage: string;
  pageOf: string; // "Page {page} of {total}"

  // FoodScan Data Explorer (Hidden inside Project Tools)
  explorerTitle: string;
  explorerStoreName: string;
  explorerHonestNote: string;
  explorerCollections: string;
  explorerTotalRecords: string;
  explorerStorageUsed: string;
  explorerTableView: string;
  explorerJsonView: string;
  explorerSchemaView: string;
  explorerSearchPlaceholder: string;
  explorerCopyJson: string;
  explorerInspectRecord: string;
  explorerNoRecords: string;

  // Voice Command Assistant
  voiceButtonLabel: string;
  voiceTitle: string;
  voiceSubtitle: string;
  voiceStartListening: string;
  voiceStopListening: string;
  voiceListeningNow: string;
  voiceHeardLabel: string;
  voiceExecutedPrefix: string;
  voiceNotUnderstood: string;
  voicePermissionDenied: string;
  voiceUnsupported: string;
  voiceHonestNote: string;
  voiceExamplesTitle: string;
  voiceTypeFallbackPlaceholder: string;
  voiceRunCommand: string;
  voiceCmdScan: string;
  voiceCmdSearch: string;
  voiceCmdSaved: string;
  voiceCmdHome: string;
  voiceCmdDetails: string;
  voiceCmdDirectory: string;
  voiceCmdLanguage: string;

  // Categories, Dietary Tags, Ingredient Roles & Explanations
  categoryAll: string;
  categories: Record<ProductCategory, string>;
  dietaryTags: Record<DietaryTag, string>;
  ingredientRoles: Record<IngredientItem['role'], string>;
  ingredientExplanations: Record<IngredientRuleId, string>;
}

export function formatMsg(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    vars[key] !== undefined ? String(vars[key]) : `{${key}}`,
  );
}
