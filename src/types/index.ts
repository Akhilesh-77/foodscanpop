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

export interface NutritionValues {
  calories: number; // kcal
  sugar: number; // g
  salt: number; // g
  fat: number; // g
  saturatedFat: number; // g
  protein: number; // g
  fiber: number; // g
}

export interface IngredientItem {
  name: string;
  explanation: string;
  role: 'Base' | 'Sweetener' | 'Flavoring' | 'Additive' | 'Nutrient';
}

export interface Product {
  id: string;
  barcode: string;
  name: string;
  brand: string;
  category: ProductCategory;
  priceUsd: number;
  servingLabel: string;
  servingGrams: number;
  unitType: 'g' | 'ml';
  imageUrl?: string;
  illustrationVariant:
    | 'cereal'
    | 'oats'
    | 'soda'
    | 'sparkling'
    | 'oat-latte'
    | 'chips'
    | 'bar'
    | 'chickpea'
    | 'yogurt'
    | 'skyr'
    | 'ramen'
    | 'lentil';
  accentColor: 'yellow' | 'pink' | 'violet' | 'mint';
  per100: NutritionValues;
  perServing: NutritionValues;
  ingredients: IngredientItem[];
  dietaryTags: DietaryTag[];
  allergens: string[];
  dataSource: string;
  isDemoData: true;
  shortNote: string;
}

export interface ScanRecord {
  id: string;
  productId: string;
  scannedAt: string;
  method: 'barcode' | 'label-demo' | 'demo-tap' | 'manual';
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
export type LanguageCode = 'en' | 'es' | 'fr' | 'hi';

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
