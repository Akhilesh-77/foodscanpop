import {CatalogProductRecord, LanguageCode} from '../types';
import {extractBarcodeFromScan} from './barcode';

export type VoiceCommandAction =
  | {type: 'navigate'; path: string; labelKey: 'navScan' | 'navSaved' | 'navHome' | 'navCompare' | 'navAlternatives' | 'navProfile' | 'navReceipt' | 'navHowItWorks' | 'directoryTitle' | 'explorerTitle'}
  | {type: 'search'; query: string}
  | {type: 'product_details'; productId?: string; productName?: string}
  | {type: 'change_language'; language: LanguageCode}
  | {type: 'unknown'; raw: string};

const LANGUAGE_PATTERNS: {code: LanguageCode; patterns: string[]}[] = [
  {code: 'kn', patterns: ['kannada', 'ಕನ್ನಡ', 'कन्नड़', 'कन्नड', 'కన్నడ', 'கன்னடம்']},
  {code: 'hi', patterns: ['hindi', 'हिन्दी', 'हिंदी', 'ಹಿಂದಿ', 'హిందీ', 'இந்தி']},
  {code: 'te', patterns: ['telugu', 'తెలుగు', 'तेलुगु', 'तेलुगू', 'ತೆಲುಗು', 'தெலுங்கு']},
  {code: 'ta', patterns: ['tamil', 'தமிழ்', 'तमिल', 'ತಮಿಳು', 'తమిళం']},
  {code: 'ml', patterns: ['malayalam', 'മലയാളം', 'मलयालम', 'ಮಲಯಾಳಂ', 'మలయాళం']},
  {code: 'mr', patterns: ['marathi', 'मराठी', 'ಮರಾಠಿ', 'మరాఠీ']},
  {code: 'bn', patterns: ['bengali', 'bangla', 'বাংলা', 'बंगाली', 'ಬಂಗಾಳಿ']},
  {code: 'gu', patterns: ['gujarati', 'ગુજરાતી', 'गुजराती', 'ಗುಜರಾತಿ']},
  {code: 'pa', patterns: ['punjabi', 'ਪੰਜਾਬੀ', 'पंजाबी', 'ಪಂಜಾಬಿ']},
  {code: 'es', patterns: ['spanish', 'español', 'espanol', 'स्पेनिश']},
  {code: 'fr', patterns: ['french', 'français', 'francais', 'फ्रेंच']},
  {code: 'en', patterns: ['english', 'अंग्रेजी', 'अंग्रेज़ी', 'ಇಂಗ್ಲಿಷ್', 'ఇంగ్లీష్', 'ஆங்கிலம்', 'ഇംഗ്ലീഷ്', 'इंग्रजी', 'ইংরেজি', 'અંગ્રેજી', 'ਅੰਗਰੇਜ਼ੀ', 'inglés', 'anglais']},
];

const LANGUAGE_TRIGGER_WORDS = [
  'language',
  'change to',
  'switch to',
  'set to',
  'speak',
  'भाषा',
  'ಭಾಷೆ',
  'భాష',
  'மொழி',
  'ഭാഷ',
  'ভাষা',
  'ભાષા',
  'ਭਾਸ਼ਾ',
  'idioma',
  'langue',
  'बदलो',
  'बदलें',
  'ಬದಲಾಯಿಸಿ',
  'మార్చండి',
  'மாற்று',
  'മാറ്റുക',
  'बदला',
  'বদলান',
  'બદલો',
  'ਬਦਲੋ',
];

const DIRECTORY_KEYWORDS = [
  'upc directory',
  'upc list',
  'product directory',
  'open directory',
  'directory',
  'यूपीसी सूची',
  'यूपीसी डायरेक्टरी',
  'ಯುಪಿಸಿ ಪಟ್ಟಿ',
  'యుపిసి జాబితా',
  'யுபிசி பட்டியல்',
  'യുപിസി പട്ടിക',
  'यूपीसी यादी',
  'ইউপিসি তালিকা',
  'યુપીસી યાદી',
  'ਯੂਪੀਸੀ ਸੂਚੀ',
  'directorio upc',
  'répertoire upc',
];

const DATA_EXPLORER_KEYWORDS = [
  'data explorer',
  'database explorer',
  'open database',
  'data store',
  'डेटा एक्सप्लोरर',
  'ಡೇಟಾ ಎಕ್ಸ್‌ಪ್ಲೋರರ್',
  'డేటా ఎక్స్‌ప్లోరర్',
];

const SCAN_KEYWORDS = [
  'scan',
  'scanner',
  'barcode',
  'qr code',
  'camera',
  'स्कैन',
  'बारकोड',
  'ಸ್ಕ್ಯಾನ್',
  'ಬಾರ್‌ಕೋಡ್',
  'స్కాన్',
  'బార్‌కోడ్',
  'ஸ்கேன்',
  'பார்கோடு',
  'സ്കാൻ',
  'बार्कोड',
  'স্ক্যান',
  'સ્કેન',
  'ਸਕੈਨ',
  'escanear',
  'código de barras',
];

const SAVED_KEYWORDS = [
  'saved',
  'favourite',
  'favorite',
  'history',
  'my products',
  'सहेजे',
  'सेव',
  'इतिहास',
  'ಉಳಿಸಿದ',
  'ಇತಿಹಾಸ',
  'సేవ్',
  'చరిత్ర',
  'சேமித்த',
  'സേവ്',
  'जतन',
  'সংরক্ষিত',
  'સાચવેલ',
  'ਸੁਰੱਖਿਅਤ',
  'guardados',
  'enregistrés',
];

const COMPARE_KEYWORDS = [
  'compare',
  'comparison',
  'तुलना',
  'ಹೋಲಿಕೆ',
  'ಹೋಲಿಸಿ',
  'పోలిక',
  'పోల్చండి',
  'ஒப்பிடு',
  'താരതമ്യം',
  'তুলনা',
  'તુલના',
  'ਤੁਲਨਾ',
  'comparar',
  'comparer',
];

const ALTERNATIVES_KEYWORDS = [
  'alternative',
  'better swap',
  'swaps',
  'healthier',
  'विकल्प',
  'ಬದಲಿ',
  'ప్రత్యామ్నాయ',
  'மாற்று',
  'ബദൽ',
  'पर्याय',
  'বিকল্প',
  'વિકલ્પ',
  'ਵਿਕਲਪ',
  'alternativas',
  'meilleurs choix',
];

const RECEIPT_KEYWORDS = [
  'receipt',
  'bill',
  'रसीद',
  'ರಸೀದಿ',
  'రసీదు',
  'ரசீது',
  'രസീത്',
  'पावती',
  'রসিদ',
  'રસીદ',
  'ਰਸੀਦ',
  'recibo',
  'reçu',
];

const PROFILE_KEYWORDS = [
  'profile',
  'setting',
  'preferences',
  'प्रोफ़ाइल',
  'प्रोफाइल',
  'सेटिंग',
  'ಪ್ರೊಫೈಲ್',
  'ಸೆಟ್ಟಿಂಗ್',
  'ప్రొఫైల్',
  'సెట్టింగ్',
  'சுயவிவரம்',
  'പ്രൊഫൈൽ',
  'প্রোফাইল',
  'પ્રોફાઇલ',
  'ਪ੍ਰੋਫ਼ਾਈਲ',
  'perfil',
  'profil',
];

const HOW_IT_WORKS_KEYWORDS = [
  'how it works',
  'how foodscan works',
  'model',
  'algorithm',
  'methodology',
  'कैसे काम करता',
  'ಹೇಗೆ ಕೆಲಸ',
  'ఎలా పనిచేస్తుంది',
  'எப்படி செயல்படுகிறது',
  'എങ്ങനെ പ്രവർത്തിക്കുന്നു',
  'कसे काम करते',
  'কিভাবে কাজ করে',
  'કેવી રીતે કામ કરે',
  'ਕਿਵੇਂ ਕੰਮ ਕਰਦਾ',
  'cómo funciona',
  'comment ça marche',
];

const HOME_KEYWORDS = [
  'go to home',
  'go home',
  'open home',
  'home',
  'dashboard',
  'होम',
  'मुख्य पृष्ठ',
  'ಮುಖಪುಟ',
  'ಹೋಮ್',
  'హోమ్',
  'முகப்பு',
  'ഹോം',
  'হোম',
  'હોમ',
  'ਹੋਮ',
  'inicio',
  'accueil',
];

const DETAILS_KEYWORDS = [
  'product details',
  'show details',
  'open details',
  'show product',
  'उत्पाद विवरण',
  'विवरण दिखाएं',
  'ಉತ್ಪನ್ನದ ವಿವರ',
  'ವಿವರ ತೋರಿಸಿ',
  'ఉత్పత్తి వివరాలు',
  'వివరాలు చూపించు',
  'தயாரிப்பு விவரங்கள்',
  'ഉൽപ്പന്ന വിവരങ്ങൾ',
  'उत्पादनाचे तपशील',
  'পণ্যের বিবরণ',
  'પ્રોડક્ટ વિગતો',
  'ਉਤਪਾਦ ਵੇਰਵੇ',
  'detalles del producto',
  'détails du produit',
];

const SEARCH_PREFIXES = [
  'search for a product',
  'search for',
  'search product',
  'search',
  'find product',
  'find',
  'look up',
  'lookup',
  'खोजें',
  'खोजो',
  'सर्च',
  'ಹುಡುಕಿ',
  'ಸರ್ಚ್',
  'వెతకండి',
  'సెర్చ్',
  'தேடு',
  'തിരയുക',
  'शोधा',
  'খুঁজুন',
  'શોધો',
  'ਖੋਜੋ',
  'buscar',
  'rechercher',
];

function includesAny(text: string, list: string[]): boolean {
  return list.some((kw) => text.includes(kw));
}

function findMatchingProduct(
  query: string,
  products: CatalogProductRecord[],
): CatalogProductRecord | undefined {
  const clean = query.trim().toLowerCase();
  if (clean.length < 3) return undefined;

  const extractedBarcode = extractBarcodeFromScan(clean);
  if (extractedBarcode) {
    const byCode = products.find((p) => p.barcode === extractedBarcode.barcode);
    if (byCode) return byCode;
  }

  // Exact or substring match against product name
  const exact = products.find((p) => p.name.toLowerCase() === clean);
  if (exact) return exact;

  const starts = products.find(
    (p) => p.name.toLowerCase().includes(clean) || clean.includes(p.name.toLowerCase()),
  );
  return starts;
}

export function parseVoiceCommand(
  rawTranscript: string,
  products: CatalogProductRecord[],
  fallbackProductId?: string,
): VoiceCommandAction {
  const raw = rawTranscript.trim();
  if (!raw) return {type: 'unknown', raw: ''};

  const normalized = raw.toLowerCase().replace(/[.,!?।]/g, ' ').replace(/\s+/g, ' ').trim();

  // 1. Language switch commands (check first so "Change language to Kannada" never triggers something else)
  const hasLangTrigger = includesAny(normalized, LANGUAGE_TRIGGER_WORDS);
  for (const lang of LANGUAGE_PATTERNS) {
    const matchedLangName = lang.patterns.some((p) => normalized.includes(p));
    if (matchedLangName && (hasLangTrigger || normalized.split(' ').length <= 3)) {
      return {type: 'change_language', language: lang.code};
    }
  }

  // 2. Hidden Project Tools (UPC Directory & Data Explorer)
  if (includesAny(normalized, DATA_EXPLORER_KEYWORDS)) {
    return {type: 'navigate', path: '/project-tools/data-explorer', labelKey: 'explorerTitle'};
  }
  if (includesAny(normalized, DIRECTORY_KEYWORDS)) {
    return {type: 'navigate', path: '/directory', labelKey: 'directoryTitle'};
  }

  // 3. Explicit search commands with query extraction
  for (const prefix of SEARCH_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const rest = normalized.slice(prefix.length).replace(/^(for|product|food|about|a|the)\s+/i, '').trim();
      if (rest && rest !== 'a product' && rest !== 'product') {
        const directProduct = findMatchingProduct(rest, products);
        if (directProduct && rest.length >= 4 && normalized.startsWith('open ')) {
          return {type: 'product_details', productId: directProduct.barcode, productName: directProduct.name};
        }
        return {type: 'search', query: rest};
      }
      return {type: 'search', query: ''};
    }
    // Also support suffix order common in Indian languages (e.g. "Cheerios खोजें", "Cheerios ಹುಡುಕಿ", "Cheerios వెతకండి")
    if (normalized.endsWith(` ${prefix}`) || normalized === prefix) {
      const rest = normalized.slice(0, normalized.length - prefix.length).trim();
      return {type: 'search', query: rest};
    }
  }

  // 4. Show product details
  if (includesAny(normalized, DETAILS_KEYWORDS)) {
    // Check if user mentioned a specific product in the same phrase
    const matched = products.find((p) => normalized.includes(p.name.toLowerCase()));
    if (matched) {
      return {type: 'product_details', productId: matched.barcode, productName: matched.name};
    }
    return {type: 'product_details', productId: fallbackProductId};
  }

  // 5. Direct barcode spoken
  const spokenBarcode = extractBarcodeFromScan(normalized.replace(/\s+/g, ''));
  if (spokenBarcode) {
    return {type: 'product_details', productId: spokenBarcode.barcode};
  }

  // 6. Navigation intents
  if (includesAny(normalized, SAVED_KEYWORDS)) {
    return {type: 'navigate', path: '/history?tab=saved', labelKey: 'navSaved'};
  }
  if (includesAny(normalized, COMPARE_KEYWORDS)) {
    return {type: 'navigate', path: '/compare', labelKey: 'navCompare'};
  }
  if (includesAny(normalized, ALTERNATIVES_KEYWORDS)) {
    return {type: 'navigate', path: '/alternatives', labelKey: 'navAlternatives'};
  }
  if (includesAny(normalized, RECEIPT_KEYWORDS)) {
    return {type: 'navigate', path: '/receipt', labelKey: 'navReceipt'};
  }
  if (includesAny(normalized, PROFILE_KEYWORDS)) {
    return {type: 'navigate', path: '/profile', labelKey: 'navProfile'};
  }
  if (includesAny(normalized, HOW_IT_WORKS_KEYWORDS)) {
    return {type: 'navigate', path: '/how-it-works', labelKey: 'navHowItWorks'};
  }
  if (includesAny(normalized, HOME_KEYWORDS)) {
    return {type: 'navigate', path: '/home', labelKey: 'navHome'};
  }
  if (includesAny(normalized, SCAN_KEYWORDS)) {
    return {type: 'navigate', path: '/scan', labelKey: 'navScan'};
  }

  // 7. Direct product name spoken (e.g., "Cheerios", "Coca Cola", "Nutella")
  const directProduct = findMatchingProduct(normalized, products);
  if (directProduct) {
    return {type: 'product_details', productId: directProduct.barcode, productName: directProduct.name};
  }

  return {type: 'unknown', raw};
}
