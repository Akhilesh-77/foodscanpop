export type ProductCategory =
  | 'Cereals'
  | 'Beverages'
  | 'Snacks'
  | 'Dairy & Yogurt'
  | 'Instant Meals';

export type DietaryTag =
  | 'Vegetarian'
  | 'Vegan'
  | 'Gluten-Free'
  | 'Dairy-Free'
  | 'Nut-Free'
  | 'Low-Sugar Focus'
  | 'High-Protein Focus';

export type VerificationStatus = 'verified' | 'ai_assisted' | 'user_submitted' | 'unverified';

export type AiFieldStatus = 'verified' | 'uncertain' | 'missing';

export interface AiReferenceSource {
  title: string;
  url: string;
}

export interface AiLookupMetadata {
  mode: 'discovered' | 'enriched';
  confidence: 'high' | 'medium' | 'low';
  retrievedAt: string;
  model: string;
  sources: AiReferenceSource[];
  fieldStatus: Record<string, AiFieldStatus>;
  notes?: string;
}

export type LookupErrorCode =
  | 'API_CONNECTION_ERROR'
  | 'API_KEY_ERROR'
  | 'API_RATE_LIMIT'
  | 'API_QUOTA_EXHAUSTED'
  | 'PRODUCT_NOT_FOUND'
  | 'INCOMPLETE_PRODUCT_DATA'
  | 'GEMINI_ERROR'
  | 'SEARCH_UNAVAILABLE'
  | 'INVALID_UPC';

export type LookupStageName =
  | 'validation'
  | 'catalog'
  | 'external_api'
  | 'gemini_fallback'
  | 'gemini_enrichment';

export type LookupStageStatus = 'success' | 'miss' | 'partial' | 'error' | 'skipped';

export type LookupResolvedSource =
  | 'local-catalog'
  | 'local-cache'
  | 'openfoodfacts-live'
  | 'openfoodfacts-ai-enriched'
  | 'ai-online-lookup';

export interface LookupStageLog {
  stage: LookupStageName;
  label: string;
  status: LookupStageStatus;
  durationMs: number;
  httpStatus?: number | null;
  errorCode?: LookupErrorCode | null;
  detail: string;
  endpoint?: string;
  attempts?: number;
  variantsTried?: string[];
  model?: string;
  searchGroundingUsed?: boolean;
  missingFields?: string[];
}

export interface LookupDiagnostics {
  input: string;
  normalizedBarcode: string;
  barcodeFormat?: string;
  hasValidCheckDigit?: boolean;
  timestamp: string;
  totalDurationMs: number;
  finalOutcome: 'found' | 'incomplete' | 'failed';
  resolvedSource?: LookupResolvedSource;
  primaryErrorCode?: LookupErrorCode;
  userTitle?: string;
  userMessage?: string;
  missingFields?: string[];
  stages: LookupStageLog[];
}

export interface NullableNutritionValues {
  calories: number | null; // kcal
  sugar: number | null; // g
  salt: number | null; // g
  fat: number | null; // g
  saturatedFat: number | null; // g
  protein: number | null; // g
  fiber: number | null; // g
}

export interface IngredientItem {
  name: string;
  explanation: string;
  role: 'Base' | 'Sweetener' | 'Flavoring' | 'Additive' | 'Nutrient' | 'Other';
}

export interface CatalogProductRecord {
  id: string;
  barcode: string; // Stored strictly as string to preserve leading zeros
  name: string;
  brand: string;
  category: ProductCategory;
  imageUrl: string | null;
  servingLabel: string | null;
  servingGrams: number | null;
  unitType: 'g' | 'ml';
  per100: NullableNutritionValues;
  perServing: NullableNutritionValues;
  ingredientsText: string | null;
  allergens: string[];
  dietaryTags: DietaryTag[];
  verificationStatus: VerificationStatus;
  dataSource: string;
  sourceUrl?: string;
  cachedAt?: string;
  nutriScoreGrade?: string | null;
  novaGroup?: number | null;
  nutritionImageUrl?: string | null;
  aiLookupMeta?: AiLookupMetadata;
}

export interface ScanRecord {
  id: string;
  productId: string;
  barcode: string;
  productName: string;
  scannedAt: string;
  method: 'barcode' | 'qr' | 'manual-upc' | 'search' | 'directory' | 'label-photo' | 'user-entry';
}

export interface ComparisonRecord {
  id: string;
  productAId: string;
  productBId: string;
  comparedAt: string;
}

export interface ReceiptLineItem {
  rawText: string;
  productId: string | null;
  quantity: number;
  priceUsd: number;
}

export interface AnalyzedReceipt {
  id: string;
  storeName: string;
  dateLabel: string;
  analyzedAt: string;
  isSimulatedOcr: true;
  items: ReceiptLineItem[];
  totalUsd: number;
}

export type ThemePreference = 'light' | 'dark' | 'system';
export type LanguageCode =
  | 'en'
  | 'hi'
  | 'kn'
  | 'te'
  | 'ta'
  | 'ml'
  | 'mr'
  | 'bn'
  | 'gu'
  | 'pa'
  | 'es'
  | 'fr';

export interface UserPreferences {
  displayName: string;
  avatarId: 'zap' | 'berry' | 'avocado' | 'bolt';
  onboardingComplete: boolean;
  dietaryPreferences: DietaryTag[];
  language: LanguageCode;
  theme: ThemePreference;
  largeText: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
}
