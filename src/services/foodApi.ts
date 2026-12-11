import {
  CatalogProductRecord,
  DietaryTag,
  LookupDiagnostics,
  LookupErrorCode,
  LookupResolvedSource,
  LookupStageLog,
  ProductCategory,
} from '../types';
import {VERIFIED_UPC_CATALOG} from '../data/upcCatalog';
import {barcodesMatch, normalizeBarcode, validateBarcodeFormat} from '../utils/barcode';

const OFF_FIELDS = [
  'code',
  'product_name',
  'product_name_en',
  'brands',
  'categories_tags_en',
  'image_front_url',
  'image_front_small_url',
  'image_url',
  'image_nutrition_url',
  'serving_size',
  'serving_quantity',
  'quantity',
  'nutriments',
  'ingredients_text_en',
  'ingredients_text',
  'allergens_tags',
  'labels_tags',
  'nutriscore_grade',
  'nova_group',
].join(',');

// In-memory 5-minute search cache to reduce redundant Open Food Facts API calls
const LIVE_SEARCH_CACHE = new Map<string, {timestamp: number; results: CatalogProductRecord[]}>();
const SEARCH_CACHE_TTL_MS = 1000 * 60 * 5;

function numOrNull(v: unknown): number | null {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Number(n.toFixed(2)) : null;
}

function mapCategory(tags: string[] | undefined): ProductCategory {
  const joined = (tags || []).join(' ').toLowerCase();
  if (
    joined.includes('cereal') ||
    joined.includes('oat') ||
    joined.includes('breakfast') ||
    joined.includes('granola') ||
    joined.includes('bread') ||
    joined.includes('bagel') ||
    joined.includes('muffin') ||
    joined.includes('waffle')
  ) {
    return 'Cereals';
  }
  if (
    joined.includes('beverage') ||
    joined.includes('soda') ||
    joined.includes('drink') ||
    joined.includes('juice') ||
    joined.includes('coffee') ||
    joined.includes('tea') ||
    joined.includes('water') ||
    joined.includes('cola') ||
    joined.includes('energy')
  ) {
    return 'Beverages';
  }
  if (
    joined.includes('yogurt') ||
    joined.includes('dairy') ||
    joined.includes('milk') ||
    joined.includes('cheese') ||
    joined.includes('kefir')
  ) {
    return 'Dairy & Yogurt';
  }
  if (
    joined.includes('noodle') ||
    joined.includes('pasta') ||
    joined.includes('soup') ||
    joined.includes('meal') ||
    joined.includes('macaroni') ||
    joined.includes('sauce') ||
    joined.includes('ketchup') ||
    joined.includes('mustard') ||
    joined.includes('mayonnaise') ||
    joined.includes('spread') ||
    joined.includes('peanut-butter') ||
    joined.includes('condiment') ||
    joined.includes('bean') ||
    joined.includes('rice') ||
    joined.includes('oil')
  ) {
    return 'Instant Meals';
  }
  return 'Snacks';
}

function mapDietaryTags(
  labels: string[] | undefined,
  per100Sugar: number | null,
  per100Protein: number | null,
): DietaryTag[] {
  const tags = new Set<DietaryTag>();
  for (const raw of labels || []) {
    const clean = String(raw).replace(/^en:/, '').replace(/-/g, ' ').toLowerCase();
    if (clean === 'vegetarian') tags.add('Vegetarian');
    if (clean === 'vegan') {
      tags.add('Vegan');
      tags.add('Vegetarian');
    }
    if (clean === 'gluten free' || clean === 'no gluten') tags.add('Gluten-Free');
    if (clean === 'dairy free') tags.add('Dairy-Free');
    if (clean === 'nut free' || clean === 'peanut free') tags.add('Nut-Free');
  }
  if (per100Sugar !== null && per100Sugar <= 5) tags.add('Low-Sugar Focus');
  if (per100Protein !== null && per100Protein >= 10) tags.add('High-Protein Focus');
  return Array.from(tags);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapOffProductToRecord(p: any, fallbackBarcode: string): CatalogProductRecord {
  const barcode = String(p.code || fallbackBarcode).trim();
  const rawName = String(p.product_name_en || p.product_name || '').trim();
  const rawBrands = Array.isArray(p.brands)
    ? String(p.brands[0] || '')
    : String(p.brands || '');
  const brand =
    rawBrands
      .split(',')[0]
      .replace(/^[a-z]{2}:/, '')
      .replace(/-/g, ' ')
      .trim() || '';
  const name = rawName || (brand ? `${brand} (${barcode})` : `Product ${barcode}`);
  const category = mapCategory(p.categories_tags_en || p.categories);

  const servingLabel = String(p.serving_size || '').trim() || null;
  const servingGrams = numOrNull(p.serving_quantity);
  const isLiquid =
    category === 'Beverages' ||
    /\b(ml|fl\s*oz|l)\b/i.test(String(servingLabel || p.quantity || ''));

  const nutr = p.nutriments || {};
  // Energy: use energy-kcal_100g, or exact physical conversion from energy-kj_100g if kcal absent
  const kj100 = numOrNull(nutr['energy-kj_100g'] ?? nutr['energy_100g']);
  const kcal100 =
    numOrNull(nutr['energy-kcal_100g']) ??
    (kj100 !== null ? Math.round(kj100 / 4.184) : null);

  const sugar100 = numOrNull(nutr['sugars_100g']);
  // Salt: use salt_100g, or exact stoichiometry from sodium_100g (salt = sodium * 2.5) if salt absent
  const sodium100 = numOrNull(nutr['sodium_100g']);
  const salt100 =
    numOrNull(nutr['salt_100g']) ??
    (sodium100 !== null ? Number((sodium100 * 2.5).toFixed(2)) : null);

  const fat100 = numOrNull(nutr['fat_100g']);
  const satFat100 = numOrNull(nutr['saturated-fat_100g']);
  const protein100 = numOrNull(nutr['proteins_100g']);
  const fiber100 = numOrNull(nutr['fiber_100g']);

  const scale = servingGrams && servingGrams > 0 ? servingGrams / 100 : null;
  const calcServ = (v: number | null) =>
    v !== null && scale !== null ? Number((v * scale).toFixed(2)) : null;

  let imageUrl: string | null =
    p.image_front_url || p.image_url || p.image_front_small_url || null;
  if (!imageUrl && p.images?.selected?.front) {
    const front = p.images.selected.front;
    const lang = front.en ? 'en' : Object.keys(front)[0];
    if (lang && front[lang]?.rev) {
      const folder =
        barcode.length <= 8
          ? barcode
          : `${barcode.slice(0, 3)}/${barcode.slice(3, 6)}/${barcode.slice(6, 9)}/${barcode.slice(9)}`;
      imageUrl = `https://images.openfoodfacts.org/images/products/${folder}/front_${lang}.${front[lang].rev}.400.jpg`;
    }
  }

  const ingText = String(p.ingredients_text_en || p.ingredients_text || '')
    .replace(/\s+/g, ' ')
    .trim();

  const allergens: string[] = Array.isArray(p.allergens_tags)
    ? Array.from(
        new Set<string>(
          p.allergens_tags
            .map((a: unknown) => String(a).replace(/^[a-z]{2}:/, '').replace(/-/g, ' ').trim())
            .filter((a: string) => Boolean(a) && !a.includes(':')),
        ),
      ).slice(0, 8)
    : [];

  const rawNutriScore =
    typeof p.nutriscore_grade === 'string' && /^[a-e]$/i.test(p.nutriscore_grade)
      ? p.nutriscore_grade.toUpperCase()
      : null;

  const rawNova =
    Number.isInteger(Number(p.nova_group)) &&
    Number(p.nova_group) >= 1 &&
    Number(p.nova_group) <= 4
      ? Number(p.nova_group)
      : null;

  const sodiumServing = numOrNull(nutr['sodium_serving']);
  const saltServing =
    numOrNull(nutr['salt_serving']) ??
    (sodiumServing !== null ? Number((sodiumServing * 2.5).toFixed(2)) : null) ??
    calcServ(salt100);

  return {
    id: barcode,
    barcode,
    name,
    brand: brand || '—',
    category,
    imageUrl,
    nutritionImageUrl: p.image_nutrition_url || null,
    servingLabel,
    servingGrams,
    unitType: isLiquid ? 'ml' : 'g',
    per100: {
      calories: kcal100,
      sugar: sugar100,
      salt: salt100,
      fat: fat100,
      saturatedFat: satFat100,
      protein: protein100,
      fiber: fiber100,
    },
    perServing: {
      calories:
        numOrNull(nutr['energy-kcal_serving']) ??
        (kcal100 !== null && scale !== null ? Math.round(kcal100 * scale) : null),
      sugar: numOrNull(nutr['sugars_serving']) ?? calcServ(sugar100),
      salt: saltServing,
      fat: numOrNull(nutr['fat_serving']) ?? calcServ(fat100),
      saturatedFat: numOrNull(nutr['saturated-fat_serving']) ?? calcServ(satFat100),
      protein: numOrNull(nutr['proteins_serving']) ?? calcServ(protein100),
      fiber: numOrNull(nutr['fiber_serving']) ?? calcServ(fiber100),
    },
    ingredientsText: ingText || null,
    allergens,
    dietaryTags: mapDietaryTags(p.labels_tags, sugar100, protein100),
    verificationStatus: 'verified',
    dataSource: 'Open Food Facts (Live API v2)',
    sourceUrl: `https://world.openfoodfacts.org/product/${barcode}`,
    cachedAt: new Date().toISOString(),
    nutriScoreGrade: rawNutriScore,
    novaGroup: rawNova,
  };
}

export type LookupProgressStep = 'local' | 'api' | 'ai' | 'enrich';

export type BarcodeLookupResult =
  | {
      status: 'found';
      product: CatalogProductRecord;
      origin: LookupResolvedSource;
      incompleteData: boolean;
      missingFields: string[];
      diagnostics: LookupDiagnostics;
    }
  | {
      status: 'error';
      barcode: string;
      errorCode: LookupErrorCode;
      userTitle: string;
      userMessage: string;
      diagnostics: LookupDiagnostics;
    };

export function getSourceDisplayLabel(
  origin: LookupResolvedSource | undefined,
  product?: CatalogProductRecord,
): string {
  if (origin === 'local-catalog') return 'Built-in Verified Product Catalogue';
  if (origin === 'local-cache') {
    if (product?.verificationStatus === 'user_submitted') return 'User-Submitted Product';
    if (product?.verificationStatus === 'ai_assisted') return 'Cached Gemini Online Lookup';
    return 'Cached Product Record';
  }
  if (origin === 'openfoodfacts-live') return 'Open Food Facts (External Product API v2)';
  if (origin === 'openfoodfacts-ai-enriched') return 'Open Food Facts API + Gemini Online Search';
  if (origin === 'ai-online-lookup') return 'Gemini AI Online Search';
  return product?.dataSource || 'FoodScan Catalogue';
}

export function getUserFriendlyErrorCopy(
  errorCode: LookupErrorCode,
  barcode: string,
  extraDetail?: string,
): {title: string; message: string} {
  switch (errorCode) {
    case 'INVALID_UPC':
      return {
        title: 'Invalid Barcode Format',
        message:
          extraDetail ||
          `“${barcode || 'Empty code'}” is not a valid retail barcode. Enter a valid 8, 12, 13, or 14-digit UPC/EAN code with a valid check digit.`,
      };
    case 'API_CONNECTION_ERROR':
      return {
        title: 'Unable to Reach Product Services',
        message:
          'The product lookup service could not be reached right now due to a network or timeout issue. Check your internet connection and try again.',
      };
    case 'API_KEY_ERROR':
      return {
        title: 'AI Service Configuration Issue',
        message:
          'This barcode was not in Open Food Facts, and the Gemini backend could not authenticate with its API key. Check the server API key settings.',
      };
    case 'API_RATE_LIMIT':
      return {
        title: 'Too Many Requests — Please Wait',
        message:
          'The lookup service temporarily limited requests to protect stability. Wait a few moments and try scanning or searching again.',
      };
    case 'API_QUOTA_EXHAUSTED':
      return {
        title: 'AI Lookup Quota Exhausted',
        message:
          'This barcode was not found in the Open Food Facts database, and the Gemini online search quota is currently exhausted. You can add this product manually or try again after quota resets.',
      };
    case 'SEARCH_UNAVAILABLE':
      return {
        title: 'Online Search Retrieval Unavailable',
        message:
          'This barcode was not found in Open Food Facts, and Gemini online search grounding is currently unavailable to verify external web listings.',
      };
    case 'GEMINI_ERROR':
      return {
        title: 'AI Product Lookup Failed',
        message:
          'This barcode was not found in Open Food Facts, and the Gemini backup lookup encountered a server error. Please retry shortly or enter the label manually.',
      };
    case 'INCOMPLETE_PRODUCT_DATA':
      return {
        title: 'Partial Product Information Available',
        message:
          'The product was found, but some nutrition facts or ingredient details are missing from the source record. FoodScan never invents missing values.',
      };
    case 'PRODUCT_NOT_FOUND':
    default:
      return {
        title: 'No Matching Product Found',
        message: `Both Open Food Facts and online lookup responded normally, but no verified food product matched barcode ${barcode}. You can add it from the package label.`,
      };
  }
}

interface ServerExternalLookupResponse {
  found: boolean;
  barcode?: string;
  matchedVariant?: string;
  httpStatus?: number;
  statusVerbose?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  product?: any;
  errorCode?: LookupErrorCode;
  message?: string;
  variantsTried?: string[];
  attempts?: number;
  durationMs?: number;
  endpoint?: string;
}

interface ServerAiLookupResponse {
  found?: boolean;
  confidence?: 'high' | 'medium' | 'low';
  barcode?: string;
  name?: string | null;
  brand?: string | null;
  category?: ProductCategory;
  servingLabel?: string | null;
  servingGrams?: number | null;
  unitType?: 'g' | 'ml';
  per100?: CatalogProductRecord['per100'];
  perServing?: CatalogProductRecord['perServing'];
  ingredientsText?: string | null;
  allergens?: string[];
  imageUrl?: string | null;
  sources?: {title: string; url: string}[];
  fieldStatus?: Record<string, 'verified' | 'uncertain' | 'missing'>;
  notes?: string;
  model?: string;
  retrievedAt?: string;
  errorCode?: LookupErrorCode;
  code?: string;
  error?: string;
  httpStatus?: number;
  upstreamStatus?: number | null;
  searchGroundingUsed?: boolean;
  searchGroundingError?: boolean;
  attempts?: number;
  durationMs?: number;
  incomplete?: boolean;
  missingFields?: string[];
}

function sanitizeClientHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function sanitizeClientErrorMessage(raw: unknown): string {
  const s = raw instanceof Error ? raw.message : String(raw ?? '');
  return s
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/(?:api[_-]?key|token|secret)\s*[:=]\s*[^\s"'&,;}]+/gi, '[REDACTED]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 260);
}

export function isProductDataIncomplete(product: CatalogProductRecord): boolean {
  const nutrientCount = Object.values(product.per100).filter(
    (v) => v !== null && Number.isFinite(v),
  ).length;
  return nutrientCount < 3 || !product.ingredientsText;
}

export function getMissingFieldNames(product: CatalogProductRecord): string[] {
  const missing: string[] = [];
  if (product.per100.calories === null) missing.push('calories');
  if (product.per100.sugar === null) missing.push('sugar');
  if (product.per100.salt === null) missing.push('salt');
  if (product.per100.fat === null) missing.push('fat');
  if (product.per100.saturatedFat === null) missing.push('saturatedFat');
  if (product.per100.protein === null) missing.push('protein');
  if (product.per100.fiber === null) missing.push('fiber');
  if (!product.ingredientsText) missing.push('ingredients');
  if (!product.imageUrl) missing.push('image');
  return missing;
}

function mergeAiEnrichment(
  base: CatalogProductRecord,
  aiData: ServerAiLookupResponse,
): CatalogProductRecord {
  const safeSources = (aiData.sources ?? [])
    .map((s) => {
      const url = sanitizeClientHttpUrl(s.url);
      return url ? {title: s.title || url, url} : null;
    })
    .filter((s): s is {title: string; url: string} => Boolean(s));

  const aiPer100 = aiData.per100;
  const aiPerServ = aiData.perServing;

  const mergedPer100 = {
    calories: base.per100.calories ?? aiPer100?.calories ?? null,
    sugar: base.per100.sugar ?? aiPer100?.sugar ?? null,
    salt: base.per100.salt ?? aiPer100?.salt ?? null,
    fat: base.per100.fat ?? aiPer100?.fat ?? null,
    saturatedFat: base.per100.saturatedFat ?? aiPer100?.saturatedFat ?? null,
    protein: base.per100.protein ?? aiPer100?.protein ?? null,
    fiber: base.per100.fiber ?? aiPer100?.fiber ?? null,
  };

  const mergedPerServing = {
    calories: base.perServing.calories ?? aiPerServ?.calories ?? null,
    sugar: base.perServing.sugar ?? aiPerServ?.sugar ?? null,
    salt: base.perServing.salt ?? aiPerServ?.salt ?? null,
    fat: base.perServing.fat ?? aiPerServ?.fat ?? null,
    saturatedFat: base.perServing.saturatedFat ?? aiPerServ?.saturatedFat ?? null,
    protein: base.perServing.protein ?? aiPerServ?.protein ?? null,
    fiber: base.perServing.fiber ?? aiPerServ?.fiber ?? null,
  };

  const mergedIngredients = base.ingredientsText || aiData.ingredientsText || null;
  const mergedAllergens =
    base.allergens.length > 0 ? base.allergens : (aiData.allergens ?? []);
  const mergedImage = base.imageUrl || sanitizeClientHttpUrl(aiData.imageUrl);

  const mergedFieldStatus: Record<string, 'verified' | 'uncertain' | 'missing'> = {
    name: 'verified',
    brand: base.brand && base.brand !== '—' ? 'verified' : (aiData.fieldStatus?.brand ?? 'missing'),
    calories:
      base.per100.calories !== null
        ? 'verified'
        : (aiData.fieldStatus?.calories ?? (mergedPer100.calories !== null ? 'uncertain' : 'missing')),
    sugar:
      base.per100.sugar !== null
        ? 'verified'
        : (aiData.fieldStatus?.sugar ?? (mergedPer100.sugar !== null ? 'uncertain' : 'missing')),
    salt:
      base.per100.salt !== null
        ? 'verified'
        : (aiData.fieldStatus?.salt ?? (mergedPer100.salt !== null ? 'uncertain' : 'missing')),
    fat:
      base.per100.fat !== null
        ? 'verified'
        : (aiData.fieldStatus?.fat ?? (mergedPer100.fat !== null ? 'uncertain' : 'missing')),
    saturatedFat:
      base.per100.saturatedFat !== null
        ? 'verified'
        : (aiData.fieldStatus?.saturatedFat ??
          (mergedPer100.saturatedFat !== null ? 'uncertain' : 'missing')),
    protein:
      base.per100.protein !== null
        ? 'verified'
        : (aiData.fieldStatus?.protein ?? (mergedPer100.protein !== null ? 'uncertain' : 'missing')),
    fiber:
      base.per100.fiber !== null
        ? 'verified'
        : (aiData.fieldStatus?.fiber ?? (mergedPer100.fiber !== null ? 'uncertain' : 'missing')),
    ingredients: base.ingredientsText
      ? 'verified'
      : (aiData.fieldStatus?.ingredients ?? (mergedIngredients ? 'uncertain' : 'missing')),
    allergens:
      base.allergens.length > 0
        ? 'verified'
        : (aiData.fieldStatus?.allergens ?? (mergedAllergens.length > 0 ? 'uncertain' : 'missing')),
    image: base.imageUrl
      ? 'verified'
      : (aiData.fieldStatus?.image ?? (mergedImage ? 'uncertain' : 'missing')),
  };

  return {
    ...base,
    brand: base.brand && base.brand !== '—' ? base.brand : aiData.brand || '—',
    imageUrl: mergedImage,
    servingLabel: base.servingLabel || aiData.servingLabel || null,
    servingGrams: base.servingGrams ?? aiData.servingGrams ?? null,
    per100: mergedPer100,
    perServing: mergedPerServing,
    ingredientsText: mergedIngredients,
    allergens: mergedAllergens,
    dietaryTags: mapDietaryTags(undefined, mergedPer100.sugar, mergedPer100.protein).length
      ? Array.from(
          new Set([
            ...base.dietaryTags,
            ...mapDietaryTags(undefined, mergedPer100.sugar, mergedPer100.protein),
          ]),
        )
      : base.dietaryTags,
    dataSource: `${base.dataSource} + AI Online Enrichment`,
    cachedAt: new Date().toISOString(),
    aiLookupMeta: {
      mode: 'enriched',
      confidence: aiData.confidence ?? 'medium',
      retrievedAt: aiData.retrievedAt ?? new Date().toISOString(),
      model: aiData.model ?? 'gemini-4-hydrogen',
      sources: safeSources,
      fieldStatus: mergedFieldStatus,
      notes: aiData.notes,
    },
  };
}

function mapAiResponseToRecord(
  aiData: ServerAiLookupResponse,
  fallbackBarcode: string,
): CatalogProductRecord {
  const safeSources = (aiData.sources ?? [])
    .map((s) => {
      const url = sanitizeClientHttpUrl(s.url);
      return url ? {title: s.title || url, url} : null;
    })
    .filter((s): s is {title: string; url: string} => Boolean(s));

  const barcode = aiData.barcode || fallbackBarcode || `ai-${Date.now()}`;
  const per100 = aiData.per100 ?? {
    calories: null,
    sugar: null,
    salt: null,
    fat: null,
    saturatedFat: null,
    protein: null,
    fiber: null,
  };
  const perServing = aiData.perServing ?? {
    calories: null,
    sugar: null,
    salt: null,
    fat: null,
    saturatedFat: null,
    protein: null,
    fiber: null,
  };

  return {
    id: barcode,
    barcode,
    name: aiData.name || `Product ${barcode}`,
    brand: aiData.brand || '—',
    category: aiData.category || 'Snacks',
    imageUrl: sanitizeClientHttpUrl(aiData.imageUrl),
    servingLabel: aiData.servingLabel ?? null,
    servingGrams: aiData.servingGrams ?? null,
    unitType: aiData.unitType === 'ml' ? 'ml' : 'g',
    per100,
    perServing,
    ingredientsText: aiData.ingredientsText ?? null,
    allergens: aiData.allergens ?? [],
    dietaryTags: mapDietaryTags(undefined, per100.sugar, per100.protein),
    verificationStatus: 'ai_assisted',
    dataSource: 'AI-Assisted Online Lookup (Gemini + Google Search)',
    sourceUrl: safeSources[0]?.url,
    cachedAt: new Date().toISOString(),
    aiLookupMeta: {
      mode: 'discovered',
      confidence: aiData.confidence ?? 'medium',
      retrievedAt: aiData.retrievedAt ?? new Date().toISOString(),
      model: aiData.model ?? 'gemini-4-hydrogen',
      sources: safeSources,
      fieldStatus: aiData.fieldStatus ?? {},
      notes: aiData.notes,
    },
  };
}

interface AiCallOutcome {
  ok: boolean;
  httpStatus: number;
  errorCode?: LookupErrorCode;
  errorMessage?: string;
  model?: string;
  searchGroundingUsed?: boolean;
  attempts?: number;
  durationMs: number;
  data?: ServerAiLookupResponse;
}

async function callServerAiLookup(payload: {
  barcode?: string;
  query?: string;
  existingPartial?: {
    name?: string;
    brand?: string;
    ingredientsText?: string | null;
    missingFields?: string[];
  };
}): Promise<AiCallOutcome> {
  const startedAt = performance.now();
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 26000);
  try {
    const res = await fetch('/api/ai-product-lookup', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    let parsed: ServerAiLookupResponse | undefined;
    try {
      parsed = (await res.json()) as ServerAiLookupResponse;
    } catch {
      parsed = undefined;
    }

    const durationMs = Math.round(performance.now() - startedAt);

    if (!res.ok) {
      const derivedCode: LookupErrorCode =
        parsed?.errorCode ??
        (res.status === 401 || res.status === 403
          ? 'API_KEY_ERROR'
          : res.status === 429
            ? 'API_RATE_LIMIT'
            : res.status === 504
              ? 'API_CONNECTION_ERROR'
              : 'GEMINI_ERROR');

      return {
        ok: false,
        httpStatus: res.status,
        errorCode: derivedCode,
        errorMessage:
          sanitizeClientErrorMessage(parsed?.error || `Gemini backend returned HTTP ${res.status}.`),
        model: parsed?.model ?? 'gemini-4-hydrogen',
        searchGroundingUsed: parsed?.searchGroundingUsed ?? true,
        attempts: parsed?.attempts ?? 1,
        durationMs,
        data: parsed,
      };
    }

    return {
      ok: true,
      httpStatus: res.status,
      errorCode: parsed?.found ? undefined : (parsed?.errorCode ?? 'PRODUCT_NOT_FOUND'),
      errorMessage: parsed?.notes,
      model: parsed?.model ?? 'gemini-4-hydrogen',
      searchGroundingUsed: parsed?.searchGroundingUsed ?? true,
      attempts: parsed?.attempts ?? 1,
      durationMs,
      data: parsed,
    };
  } catch (err) {
    const durationMs = Math.round(performance.now() - startedAt);
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      httpStatus: isTimeout ? 504 : 0,
      errorCode: 'API_CONNECTION_ERROR',
      errorMessage: isTimeout
        ? 'Gemini backend request timed out after 26s.'
        : sanitizeClientErrorMessage(err) || 'Could not reach the FoodScan backend server.',
      model: 'gemini-4-hydrogen',
      searchGroundingUsed: true,
      attempts: 1,
      durationMs,
    };
  } finally {
    window.clearTimeout(timeout);
  }
}

interface ExternalApiCallOutcome {
  found: boolean;
  product?: CatalogProductRecord;
  httpStatus: number;
  errorCode?: LookupErrorCode;
  message: string;
  endpoint: string;
  variantsTried: string[];
  attempts: number;
  durationMs: number;
}

async function callServerExternalProductApi(barcode: string): Promise<ExternalApiCallOutcome> {
  const startedAt = performance.now();
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 18000);
  try {
    const res = await fetch(`/api/external-product/${encodeURIComponent(barcode)}`, {
      method: 'GET',
      headers: {Accept: 'application/json'},
      signal: controller.signal,
    });
    const durationMs = Math.round(performance.now() - startedAt);

    let payload: ServerExternalLookupResponse | null = null;
    try {
      payload = (await res.json()) as ServerExternalLookupResponse;
    } catch {
      payload = null;
    }

    if (res.ok && payload?.found && payload.product) {
      const mapped = mapOffProductToRecord(payload.product, payload.matchedVariant || barcode);
      return {
        found: true,
        product: mapped,
        httpStatus: payload.httpStatus ?? 200,
        message: `Found in Open Food Facts (${payload.statusVerbose || 'product found'}) via variant ${payload.matchedVariant || barcode}.`,
        endpoint: payload.endpoint || `/api/external-product/${barcode}`,
        variantsTried: payload.variantsTried ?? [barcode],
        attempts: payload.attempts ?? 1,
        durationMs: payload.durationMs ?? durationMs,
      };
    }

    const errorCode: LookupErrorCode =
      payload?.errorCode ??
      (res.status === 429
        ? 'API_RATE_LIMIT'
        : res.status === 400
          ? 'INVALID_UPC'
          : res.status >= 500
            ? 'API_CONNECTION_ERROR'
            : 'PRODUCT_NOT_FOUND');

    return {
      found: false,
      httpStatus: payload?.httpStatus ?? res.status,
      errorCode,
      message:
        sanitizeClientErrorMessage(
          payload?.message || `External product API returned HTTP ${res.status}.`,
        ),
      endpoint: payload?.endpoint || 'world.openfoodfacts.org/api/v2/product',
      variantsTried: payload?.variantsTried ?? [barcode],
      attempts: payload?.attempts ?? 1,
      durationMs: payload?.durationMs ?? durationMs,
    };
  } catch (err) {
    const durationMs = Math.round(performance.now() - startedAt);
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    return {
      found: false,
      httpStatus: isTimeout ? 504 : 0,
      errorCode: 'API_CONNECTION_ERROR',
      message: isTimeout
        ? 'External product API request timed out after 18s.'
        : sanitizeClientErrorMessage(err) || 'Could not reach the external product API.',
      endpoint: '/api/external-product',
      variantsTried: [barcode],
      attempts: 1,
      durationMs,
    };
  } finally {
    window.clearTimeout(timeout);
  }
}

function logLookupDiagnostics(diag: LookupDiagnostics): void {
  const header = `[FoodScan Lookup] UPC="${diag.normalizedBarcode || diag.input}" outcome=${diag.finalOutcome.toUpperCase()}${
    diag.resolvedSource ? ` source=${diag.resolvedSource}` : ''
  }${diag.primaryErrorCode ? ` code=${diag.primaryErrorCode}` : ''} (${diag.totalDurationMs}ms)`;

  if (typeof console.groupCollapsed === 'function') {
    console.groupCollapsed(header);
  } else {
    console.info(header);
  }
  for (const s of diag.stages) {
    const line = `[Stage: ${s.label}] status=${s.status} duration=${s.durationMs}ms${
      s.httpStatus !== undefined && s.httpStatus !== null ? ` http=${s.httpStatus}` : ''
    }${s.errorCode ? ` code=${s.errorCode}` : ''} — ${s.detail}`;
    if (s.status === 'error') {
      console.error(line);
    } else if (s.status === 'partial' || s.status === 'miss') {
      console.warn(line);
    } else {
      console.info(line);
    }
  }
  if (typeof console.groupEnd === 'function') {
    console.groupEnd();
  }
}

export async function searchProductViaAiOnline(
  query: string,
): Promise<{
  status: 'found' | 'not_found' | 'error';
  product?: CatalogProductRecord;
  errorCode?: LookupErrorCode;
  httpStatus?: number;
  userMessage?: string;
  detail?: string;
}> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const copy = getUserFriendlyErrorCopy('API_CONNECTION_ERROR', query);
    return {
      status: 'error',
      errorCode: 'API_CONNECTION_ERROR',
      httpStatus: 0,
      userMessage: copy.message,
      detail: 'Device is offline.',
    };
  }
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return {status: 'not_found', errorCode: 'PRODUCT_NOT_FOUND'};
  }

  console.info(`[FoodScan Lookup][AI Search] Querying Gemini backend for "${trimmed}"`);
  const aiRes = await callServerAiLookup({query: trimmed});
  if (aiRes.ok && aiRes.data?.found) {
    console.info(
      `[FoodScan Lookup][AI Search] FOUND "${aiRes.data.name}" (${aiRes.durationMs}ms, HTTP ${aiRes.httpStatus})`,
    );
    return {
      status: 'found',
      product: mapAiResponseToRecord(aiRes.data, ''),
      httpStatus: aiRes.httpStatus,
    };
  }
  if (!aiRes.ok) {
    const code = aiRes.errorCode ?? 'GEMINI_ERROR';
    const copy = getUserFriendlyErrorCopy(code, trimmed);
    console.error(
      `[FoodScan Lookup][AI Search] FAILED code=${code} http=${aiRes.httpStatus} detail=${aiRes.errorMessage}`,
    );
    return {
      status: 'error',
      errorCode: code,
      httpStatus: aiRes.httpStatus,
      userMessage: copy.message,
      detail: aiRes.errorMessage,
    };
  }
  console.warn(`[FoodScan Lookup][AI Search] No verified match for "${trimmed}"`);
  return {
    status: 'not_found',
    errorCode: 'PRODUCT_NOT_FOUND',
    httpStatus: aiRes.httpStatus,
    userMessage: getUserFriendlyErrorCopy('PRODUCT_NOT_FOUND', trimmed).message,
    detail: aiRes.errorMessage,
  };
}

export async function enrichExistingProductWithAi(
  product: CatalogProductRecord,
): Promise<{
  status: 'enriched' | 'unchanged' | 'error';
  product: CatalogProductRecord;
  errorCode?: LookupErrorCode;
  httpStatus?: number;
  userMessage?: string;
  detail?: string;
}> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const copy = getUserFriendlyErrorCopy('API_CONNECTION_ERROR', product.barcode);
    return {
      status: 'error',
      product,
      errorCode: 'API_CONNECTION_ERROR',
      httpStatus: 0,
      userMessage: copy.message,
      detail: 'Device is offline.',
    };
  }
  const missingFields = getMissingFieldNames(product);
  if (missingFields.length === 0) {
    return {status: 'unchanged', product};
  }

  console.info(
    `[FoodScan Lookup][AI Enrichment] Enriching UPC=${product.barcode} missing=[${missingFields.join(', ')}]`,
  );
  const aiRes = await callServerAiLookup({
    barcode: /^\d{8,14}$/.test(product.barcode) ? product.barcode : undefined,
    query: `${product.brand !== '—' ? product.brand : ''} ${product.name}`.trim(),
    existingPartial: {
      name: product.name,
      brand: product.brand,
      ingredientsText: product.ingredientsText,
      missingFields,
    },
  });
  if (aiRes.ok && aiRes.data?.found) {
    console.info(
      `[FoodScan Lookup][AI Enrichment] Enriched "${product.name}" (${aiRes.durationMs}ms)`,
    );
    return {
      status: 'enriched',
      product: mergeAiEnrichment(product, aiRes.data),
      httpStatus: aiRes.httpStatus,
    };
  }
  if (!aiRes.ok) {
    const code = aiRes.errorCode ?? 'GEMINI_ERROR';
    const copy = getUserFriendlyErrorCopy(code, product.barcode);
    console.error(
      `[FoodScan Lookup][AI Enrichment] FAILED code=${code} http=${aiRes.httpStatus} detail=${aiRes.errorMessage}`,
    );
    return {
      status: 'error',
      product,
      errorCode: code,
      httpStatus: aiRes.httpStatus,
      userMessage: copy.message,
      detail: aiRes.errorMessage,
    };
  }
  return {
    status: 'unchanged',
    product,
    httpStatus: aiRes.httpStatus,
    detail: aiRes.errorMessage,
  };
}

export async function lookupProductByBarcode(
  rawBarcode: string,
  extraProducts: Record<string, CatalogProductRecord>,
  options?: {
    forceRefresh?: boolean;
    skipAiFallback?: boolean;
    onStep?: (step: LookupProgressStep) => void;
  },
): Promise<BarcodeLookupResult> {
  const totalStart = performance.now();
  const timestamp = new Date().toISOString();
  const trimmedRaw = rawBarcode.trim();
  const cleaned = normalizeBarcode(trimmedRaw);
  const stages: LookupStageLog[] = [];

  // Stage 1A: Check if this matches a known custom local/cached product ID before rejecting non-numeric IDs
  const validationStart = performance.now();
  const validation = validateBarcodeFormat(trimmedRaw);

  if (!options?.forceRefresh && cleaned) {
    const customCacheMatch = Object.values(extraProducts).find(
      (p) =>
        p.id === trimmedRaw ||
        p.barcode === trimmedRaw ||
        barcodesMatch(p.barcode, cleaned),
    );
    const localCatalogMatch = VERIFIED_UPC_CATALOG.find((p) => barcodesMatch(p.barcode, cleaned));

    if (customCacheMatch || localCatalogMatch) {
      const matched = customCacheMatch ?? localCatalogMatch!;
      const origin: LookupResolvedSource = customCacheMatch ? 'local-cache' : 'local-catalog';
      const missingFields = getMissingFieldNames(matched);
      const incompleteData = isProductDataIncomplete(matched);

      stages.push({
        stage: 'validation',
        label: '1. Barcode Validation',
        status: 'success',
        durationMs: Math.round(performance.now() - validationStart),
        detail: validation.isValidRetail
          ? `Valid ${validation.format} barcode (${cleaned}).`
          : `Matched stored product identifier (${matched.barcode}).`,
      });
      options?.onStep?.('local');
      stages.push({
        stage: 'catalog',
        label: '2. Product Catalogue Check',
        status: incompleteData ? 'partial' : 'success',
        durationMs: 1,
        errorCode: incompleteData ? 'INCOMPLETE_PRODUCT_DATA' : null,
        missingFields: incompleteData ? missingFields : undefined,
        detail:
          origin === 'local-catalog'
            ? `Exact match found in built-in verified product catalogue: "${matched.name}".`
            : `Exact match found in saved product cache: "${matched.name}" (${matched.dataSource}).`,
      });
      stages.push({
        stage: 'external_api',
        label: '3. External Product API (Open Food Facts)',
        status: 'skipped',
        durationMs: 0,
        detail: 'Skipped — exact match already found in catalogue.',
      });
      stages.push({
        stage: 'gemini_fallback',
        label: '4. Gemini Backend Fallback',
        status: 'skipped',
        durationMs: 0,
        detail: 'Skipped — product already resolved from catalogue.',
      });

      const diagnostics: LookupDiagnostics = {
        input: trimmedRaw,
        normalizedBarcode: matched.barcode,
        barcodeFormat: validation.format,
        hasValidCheckDigit: validation.hasValidCheckDigit,
        timestamp,
        totalDurationMs: Math.round(performance.now() - totalStart),
        finalOutcome: incompleteData ? 'incomplete' : 'found',
        resolvedSource: origin,
        primaryErrorCode: incompleteData ? 'INCOMPLETE_PRODUCT_DATA' : undefined,
        missingFields: incompleteData ? missingFields : undefined,
        stages,
      };
      logLookupDiagnostics(diagnostics);
      return {
        status: 'found',
        product: matched,
        origin,
        incompleteData,
        missingFields,
        diagnostics,
      };
    }
  }

  // Stage 1B: Strict retail barcode format + GS1 check-digit validation
  if (!cleaned || !validation.isValidRetail || !validation.hasValidCheckDigit) {
    const reasonDetail = !cleaned
      ? 'No barcode digits were entered.'
      : !validation.isValidRetail
        ? `"${cleaned}" has ${cleaned.length} characters and is not a valid 8, 12, 13, or 14-digit UPC/EAN/GTIN barcode.`
        : `"${cleaned}" (${validation.format}) failed GS1 check-digit validation. Please double-check the digits on the package.`;

    stages.push({
      stage: 'validation',
      label: '1. Barcode Validation',
      status: 'error',
      durationMs: Math.round(performance.now() - validationStart),
      errorCode: 'INVALID_UPC',
      detail: reasonDetail,
    });

    const copy = getUserFriendlyErrorCopy('INVALID_UPC', trimmedRaw, reasonDetail);
    const diagnostics: LookupDiagnostics = {
      input: trimmedRaw,
      normalizedBarcode: cleaned,
      barcodeFormat: validation.format,
      hasValidCheckDigit: validation.hasValidCheckDigit,
      timestamp,
      totalDurationMs: Math.round(performance.now() - totalStart),
      finalOutcome: 'failed',
      primaryErrorCode: 'INVALID_UPC',
      userTitle: copy.title,
      userMessage: copy.message,
      stages,
    };
    logLookupDiagnostics(diagnostics);
    return {
      status: 'error',
      barcode: trimmedRaw,
      errorCode: 'INVALID_UPC',
      userTitle: copy.title,
      userMessage: copy.message,
      diagnostics,
    };
  }

  stages.push({
    stage: 'validation',
    label: '1. Barcode Validation',
    status: 'success',
    durationMs: Math.round(performance.now() - validationStart),
    detail: `Valid ${validation.format} barcode (${cleaned}, GTIN check digit verified).`,
  });

  // Stage 2: Product Catalogue Miss (when not force-refreshed, already checked above)
  options?.onStep?.('local');
  stages.push({
    stage: 'catalog',
    label: '2. Product Catalogue Check',
    status: options?.forceRefresh ? 'skipped' : 'miss',
    durationMs: 1,
    detail: options?.forceRefresh
      ? 'Bypassed catalogue cache because live refresh was requested.'
      : `UPC ${cleaned} is not in the built-in 120-product catalogue or saved cache.`,
  });

  // Offline check before network calls
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    stages.push({
      stage: 'external_api',
      label: '3. External Product API (Open Food Facts)',
      status: 'error',
      durationMs: 0,
      httpStatus: 0,
      errorCode: 'API_CONNECTION_ERROR',
      detail: 'Browser reports no internet connection (navigator.onLine is false).',
    });
    stages.push({
      stage: 'gemini_fallback',
      label: '4. Gemini Backend Fallback',
      status: 'skipped',
      durationMs: 0,
      detail: 'Skipped — device is offline.',
    });
    const copy = getUserFriendlyErrorCopy('API_CONNECTION_ERROR', cleaned);
    const diagnostics: LookupDiagnostics = {
      input: trimmedRaw,
      normalizedBarcode: cleaned,
      barcodeFormat: validation.format,
      hasValidCheckDigit: validation.hasValidCheckDigit,
      timestamp,
      totalDurationMs: Math.round(performance.now() - totalStart),
      finalOutcome: 'failed',
      primaryErrorCode: 'API_CONNECTION_ERROR',
      userTitle: copy.title,
      userMessage: copy.message,
      stages,
    };
    logLookupDiagnostics(diagnostics);
    return {
      status: 'error',
      barcode: cleaned,
      errorCode: 'API_CONNECTION_ERROR',
      userTitle: copy.title,
      userMessage: copy.message,
      diagnostics,
    };
  }

  // Stage 3: External Product API (Open Food Facts v2 via reliable Express server proxy)
  options?.onStep?.('api');
  const offRes = await callServerExternalProductApi(cleaned);

  if (offRes.found && offRes.product) {
    const missingFields = getMissingFieldNames(offRes.product);
    const incompleteData = isProductDataIncomplete(offRes.product);

    stages.push({
      stage: 'external_api',
      label: '3. External Product API (Open Food Facts)',
      status: incompleteData ? 'partial' : 'success',
      durationMs: offRes.durationMs,
      httpStatus: offRes.httpStatus,
      errorCode: incompleteData ? 'INCOMPLETE_PRODUCT_DATA' : null,
      endpoint: offRes.endpoint,
      attempts: offRes.attempts,
      variantsTried: offRes.variantsTried,
      missingFields: incompleteData ? missingFields : undefined,
      detail: incompleteData
        ? `${offRes.message} Missing fields: ${missingFields.join(', ')}.`
        : offRes.message,
    });

    // Gemini fallback runs ONLY when the external API does not provide a usable result
    stages.push({
      stage: 'gemini_fallback',
      label: '4. Gemini Backend Fallback',
      status: 'skipped',
      durationMs: 0,
      detail:
        'Skipped — Open Food Facts returned a usable product record. Use "Fill missing info with AI" on the product page if you want optional enrichment.',
    });

    const diagnostics: LookupDiagnostics = {
      input: trimmedRaw,
      normalizedBarcode: cleaned,
      barcodeFormat: validation.format,
      hasValidCheckDigit: validation.hasValidCheckDigit,
      timestamp,
      totalDurationMs: Math.round(performance.now() - totalStart),
      finalOutcome: incompleteData ? 'incomplete' : 'found',
      resolvedSource: 'openfoodfacts-live',
      primaryErrorCode: incompleteData ? 'INCOMPLETE_PRODUCT_DATA' : undefined,
      missingFields: incompleteData ? missingFields : undefined,
      stages,
    };
    logLookupDiagnostics(diagnostics);
    return {
      status: 'found',
      product: offRes.product,
      origin: 'openfoodfacts-live',
      incompleteData,
      missingFields,
      diagnostics,
    };
  }

  // Record Stage 3 miss / failure accurately
  const offErrorCode = offRes.errorCode ?? 'PRODUCT_NOT_FOUND';
  stages.push({
    stage: 'external_api',
    label: '3. External Product API (Open Food Facts)',
    status: offErrorCode === 'PRODUCT_NOT_FOUND' ? 'miss' : 'error',
    durationMs: offRes.durationMs,
    httpStatus: offRes.httpStatus,
    errorCode: offErrorCode,
    endpoint: offRes.endpoint,
    attempts: offRes.attempts,
    variantsTried: offRes.variantsTried,
    detail: offRes.message,
  });

  // Stage 4: Gemini Backend Fallback (only when external API did not provide a usable result)
  if (!options?.skipAiFallback) {
    options?.onStep?.('ai');
    const aiRes = await callServerAiLookup({barcode: cleaned});

    if (aiRes.ok && aiRes.data?.found) {
      const mappedAiProduct = mapAiResponseToRecord(aiRes.data, cleaned);
      const missingFields = getMissingFieldNames(mappedAiProduct);
      const incompleteData = isProductDataIncomplete(mappedAiProduct);

      stages.push({
        stage: 'gemini_fallback',
        label: '4. Gemini Backend Fallback',
        status: incompleteData ? 'partial' : 'success',
        durationMs: aiRes.durationMs,
        httpStatus: aiRes.httpStatus,
        errorCode: incompleteData ? 'INCOMPLETE_PRODUCT_DATA' : null,
        endpoint: '/api/ai-product-lookup',
        attempts: aiRes.attempts,
        model: aiRes.model,
        searchGroundingUsed: aiRes.searchGroundingUsed,
        missingFields: incompleteData ? missingFields : undefined,
        detail: incompleteData
          ? `Identified "${mappedAiProduct.name}" via ${aiRes.model} + Google Search grounding, with partial data (missing: ${missingFields.join(', ')}).`
          : `Identified "${mappedAiProduct.name}" via ${aiRes.model} + Google Search grounding.`,
      });

      const diagnostics: LookupDiagnostics = {
        input: trimmedRaw,
        normalizedBarcode: cleaned,
        barcodeFormat: validation.format,
        hasValidCheckDigit: validation.hasValidCheckDigit,
        timestamp,
        totalDurationMs: Math.round(performance.now() - totalStart),
        finalOutcome: incompleteData ? 'incomplete' : 'found',
        resolvedSource: 'ai-online-lookup',
        primaryErrorCode: incompleteData ? 'INCOMPLETE_PRODUCT_DATA' : undefined,
        missingFields: incompleteData ? missingFields : undefined,
        stages,
      };
      logLookupDiagnostics(diagnostics);
      return {
        status: 'found',
        product: mappedAiProduct,
        origin: 'ai-online-lookup',
        incompleteData,
        missingFields,
        diagnostics,
      };
    }

    const aiErrorCode: LookupErrorCode = aiRes.ok
      ? (aiRes.errorCode ?? 'PRODUCT_NOT_FOUND')
      : (aiRes.errorCode ?? 'GEMINI_ERROR');

    stages.push({
      stage: 'gemini_fallback',
      label: '4. Gemini Backend Fallback',
      status: aiErrorCode === 'PRODUCT_NOT_FOUND' ? 'miss' : 'error',
      durationMs: aiRes.durationMs,
      httpStatus: aiRes.httpStatus,
      errorCode: aiErrorCode,
      endpoint: '/api/ai-product-lookup',
      attempts: aiRes.attempts,
      model: aiRes.model,
      searchGroundingUsed: aiRes.searchGroundingUsed,
      detail:
        aiRes.errorMessage ||
        (aiErrorCode === 'PRODUCT_NOT_FOUND'
          ? 'Gemini search completed without finding a verified product listing.'
          : `Gemini fallback failed with ${aiErrorCode} (HTTP ${aiRes.httpStatus}).`),
    });

    // Choose the true root-cause error code instead of masking failures as PRODUCT_NOT_FOUND
    const primaryErrorCode: LookupErrorCode =
      aiErrorCode !== 'PRODUCT_NOT_FOUND'
        ? aiErrorCode
        : offErrorCode !== 'PRODUCT_NOT_FOUND'
          ? offErrorCode
          : 'PRODUCT_NOT_FOUND';

    const copy = getUserFriendlyErrorCopy(primaryErrorCode, cleaned);
    const diagnostics: LookupDiagnostics = {
      input: trimmedRaw,
      normalizedBarcode: cleaned,
      barcodeFormat: validation.format,
      hasValidCheckDigit: validation.hasValidCheckDigit,
      timestamp,
      totalDurationMs: Math.round(performance.now() - totalStart),
      finalOutcome: 'failed',
      primaryErrorCode,
      userTitle: copy.title,
      userMessage: copy.message,
      stages,
    };
    logLookupDiagnostics(diagnostics);
    return {
      status: 'error',
      barcode: cleaned,
      errorCode: primaryErrorCode,
      userTitle: copy.title,
      userMessage: copy.message,
      diagnostics,
    };
  }

  stages.push({
    stage: 'gemini_fallback',
    label: '4. Gemini Backend Fallback',
    status: 'skipped',
    durationMs: 0,
    detail: 'Skipped by lookup configuration.',
  });

  const copy = getUserFriendlyErrorCopy(offErrorCode, cleaned);
  const diagnostics: LookupDiagnostics = {
    input: trimmedRaw,
    normalizedBarcode: cleaned,
    barcodeFormat: validation.format,
    hasValidCheckDigit: validation.hasValidCheckDigit,
    timestamp,
    totalDurationMs: Math.round(performance.now() - totalStart),
    finalOutcome: 'failed',
    primaryErrorCode: offErrorCode,
    userTitle: copy.title,
    userMessage: copy.message,
    stages,
  };
  logLookupDiagnostics(diagnostics);
  return {
    status: 'error',
    barcode: cleaned,
    errorCode: offErrorCode,
    userTitle: copy.title,
    userMessage: copy.message,
    diagnostics,
  };
}

export async function searchOpenFoodFactsLive(query: string): Promise<CatalogProductRecord[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const cacheKey = q.toLowerCase();
  const cached = LIVE_SEARCH_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < SEARCH_CACHE_TTL_MS) {
    return cached.results;
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) return [];

  // Prefer official Open Food Facts Search-a-licious API, then fall back to world v2 search
  const tryEndpoint = async (url: string, arrayKey: 'hits' | 'products') => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8500);
    try {
      const res = await fetch(url, {signal: controller.signal});
      if (!res.ok) return null;
      const data = await res.json();
      const rawItems = Array.isArray(data[arrayKey]) ? data[arrayKey] : [];
      const mapped: CatalogProductRecord[] = [];
      const seen = new Set<string>();
      for (const h of rawItems) {
        const code = String(h.code || '').trim();
        if (!code || !/^\d{8,14}$/.test(code) || seen.has(code)) continue;
        seen.add(code);
        mapped.push(mapOffProductToRecord(h, code));
      }
      return mapped;
    } catch {
      return null;
    } finally {
      window.clearTimeout(timeout);
    }
  };

  let results = await tryEndpoint(
    `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=12&page=1`,
    'hits',
  );

  if (!results || results.length === 0) {
    results = await tryEndpoint(
      `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=12&fields=${OFF_FIELDS}`,
      'products',
    );
  }

  const finalResults = results ?? [];
  if (finalResults.length > 0) {
    LIVE_SEARCH_CACHE.set(cacheKey, {timestamp: Date.now(), results: finalResults});
  }
  return finalResults;
}

export function getNutritionalHighlights(
  product: CatalogProductRecord,
  bundle?: {
    hlLowSugar: string;
    hlHigherSugar: string;
    hlGoodProtein: string;
    hlHighFiber: string;
    hlHigherSalt: string;
    hlLowSalt: string;
  },
): {
  label: string;
  detail: string;
  tone: 'good' | 'caution' | 'limit' | 'info';
}[] {
  const {sugar, salt, protein, fiber} = product.per100;
  const highlights: {
    label: string;
    detail: string;
    tone: 'good' | 'caution' | 'limit' | 'info';
  }[] = [];

  if (sugar !== null) {
    if (product.unitType === 'ml') {
      if (sugar <= 2.5) {
        highlights.push({
          label: bundle?.hlLowSugar ?? 'Low Sugar',
          detail: `${sugar}g / 100ml`,
          tone: 'good',
        });
      } else if (sugar > 7.5) {
        highlights.push({
          label: bundle?.hlHigherSugar ?? 'Higher Sugar',
          detail: `${sugar}g / 100ml`,
          tone: 'limit',
        });
      }
    } else {
      if (sugar <= 5) {
        highlights.push({
          label: bundle?.hlLowSugar ?? 'Low Sugar',
          detail: `${sugar}g / 100g`,
          tone: 'good',
        });
      } else if (sugar >= 15) {
        highlights.push({
          label: bundle?.hlHigherSugar ?? 'Higher Sugar',
          detail: `${sugar}g / 100g`,
          tone: 'limit',
        });
      }
    }
  }

  if (salt !== null) {
    if (salt >= 1.5) {
      highlights.push({
        label: bundle?.hlHigherSalt ?? 'Higher Salt',
        detail: `${salt}g / 100${product.unitType}`,
        tone: 'limit',
      });
    } else if (salt <= 0.3 && product.unitType === 'g') {
      highlights.push({
        label: bundle?.hlLowSalt ?? 'Low Salt',
        detail: `${salt}g / 100g`,
        tone: 'good',
      });
    }
  }

  if (protein !== null && (protein >= 10 || (product.perServing.protein ?? 0) >= 12)) {
    highlights.push({
      label: bundle?.hlGoodProtein ?? 'Good Protein',
      detail: `${protein}g / 100${product.unitType}`,
      tone: 'info',
    });
  }

  if (fiber !== null && fiber >= 6) {
    highlights.push({
      label: bundle?.hlHighFiber ?? 'High Fiber',
      detail: `${fiber}g / 100${product.unitType}`,
      tone: 'good',
    });
  }

  return highlights;
}
