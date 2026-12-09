import {CatalogProductRecord, DietaryTag, ProductCategory} from '../types';
import {VERIFIED_UPC_CATALOG} from '../data/upcCatalog';
import {barcodesMatch, expandUpcEToUpcA, normalizeBarcode} from '../utils/barcode';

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
      origin:
        | 'local-catalog'
        | 'local-cache'
        | 'openfoodfacts-live'
        | 'openfoodfacts-ai-enriched'
        | 'ai-online-lookup';
    }
  | {
      status: 'not_found';
      barcode: string;
      aiAttempted?: boolean;
      aiUnavailable?: boolean;
    }
  | {
      status: 'offline_miss';
      barcode: string;
    }
  | {
      status: 'network_error';
      barcode: string;
      message: string;
    };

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
  code?: string;
  error?: string;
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

export function isProductDataIncomplete(product: CatalogProductRecord): boolean {
  const nutrientCount = Object.values(product.per100).filter(
    (v) => v !== null && Number.isFinite(v),
  ).length;
  return nutrientCount < 3 || !product.ingredientsText;
}

function getMissingFieldNames(product: CatalogProductRecord): string[] {
  const missing: string[] = [];
  if (product.per100.calories === null) missing.push('calories');
  if (product.per100.sugar === null) missing.push('sugar');
  if (product.per100.salt === null) missing.push('salt');
  if (product.per100.fat === null) missing.push('fat');
  if (product.per100.saturatedFat === null) missing.push('saturatedFat');
  if (product.per100.protein === null) missing.push('protein');
  if (product.per100.fiber === null) missing.push('fiber');
  if (!product.ingredientsText) missing.push('ingredients');
  if (product.allergens.length === 0) missing.push('allergens');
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

  // Mark fields already present from Open Food Facts as verified, and preserve AI statuses for newly filled fields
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

async function callServerAiLookup(payload: {
  barcode?: string;
  query?: string;
  existingPartial?: {
    name?: string;
    brand?: string;
    ingredientsText?: string | null;
    missingFields?: string[];
  };
}): Promise<{
  ok: boolean;
  unavailable?: boolean;
  data?: ServerAiLookupResponse;
}> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 18000);
  try {
    const res = await fetch('/api/ai-product-lookup', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (res.status === 503) {
      return {ok: false, unavailable: true};
    }
    if (!res.ok) {
      return {ok: false, unavailable: false};
    }
    const data = (await res.json()) as ServerAiLookupResponse;
    return {ok: true, data};
  } catch {
    return {ok: false, unavailable: false};
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function searchProductViaAiOnline(
  query: string,
): Promise<{
  status: 'found' | 'not_found' | 'unavailable';
  product?: CatalogProductRecord;
}> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {status: 'unavailable'};
  }
  const trimmed = query.trim();
  if (trimmed.length < 2) return {status: 'not_found'};

  const aiRes = await callServerAiLookup({query: trimmed});
  if (aiRes.unavailable) return {status: 'unavailable'};
  if (aiRes.ok && aiRes.data?.found) {
    return {
      status: 'found',
      product: mapAiResponseToRecord(aiRes.data, ''),
    };
  }
  return {status: 'not_found'};
}

export async function enrichExistingProductWithAi(
  product: CatalogProductRecord,
): Promise<{
  status: 'enriched' | 'unchanged' | 'unavailable';
  product: CatalogProductRecord;
}> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {status: 'unavailable', product};
  }
  const missingFields = getMissingFieldNames(product);
  if (missingFields.length === 0) {
    return {status: 'unchanged', product};
  }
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
  if (aiRes.unavailable) return {status: 'unavailable', product};
  if (aiRes.ok && aiRes.data?.found) {
    return {
      status: 'enriched',
      product: mergeAiEnrichment(product, aiRes.data),
    };
  }
  return {status: 'unchanged', product};
}

async function fetchOffSingleBarcode(code: string): Promise<CatalogProductRecord | null> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 9500);
  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${OFF_FIELDS}`,
      {signal: controller.signal},
    );
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data.status !== 1 || !data.product) return null;
    return mapOffProductToRecord(data.product, code);
  } finally {
    window.clearTimeout(timeout);
  }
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
  const trimmedRaw = rawBarcode.trim();
  const cleaned = normalizeBarcode(trimmedRaw);
  if (!cleaned) {
    return {status: 'not_found', barcode: ''};
  }

  // STEP 1 — Existing Local Cache & Built-in 120+ Product Catalogue
  if (!options?.forceRefresh) {
    options?.onStep?.('local');
    const cachedMatch = Object.values(extraProducts).find(
      (p) =>
        p.id === trimmedRaw ||
        p.barcode === trimmedRaw ||
        barcodesMatch(p.barcode, cleaned),
    );
    if (cachedMatch) {
      return {status: 'found', product: cachedMatch, origin: 'local-cache'};
    }

    const localMatch = VERIFIED_UPC_CATALOG.find((p) => barcodesMatch(p.barcode, cleaned));
    if (localMatch) {
      return {status: 'found', product: localMatch, origin: 'local-catalog'};
    }
  }

  // Only numeric retail barcodes can be queried on external APIs / UPC search
  if (!/^\d{8,14}$/.test(cleaned)) {
    return {status: 'not_found', barcode: trimmedRaw};
  }

  // Offline check before external API / AI network calls
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {status: 'offline_miss', barcode: cleaned};
  }

  // STEP 2 — External Product API (Open Food Facts v2)
  options?.onStep?.('api');
  const variants = new Set<string>([cleaned]);
  if (cleaned.length === 12) variants.add(`0${cleaned}`);
  if (cleaned.length === 13 && cleaned.startsWith('0')) variants.add(cleaned.slice(1));
  if (cleaned.length === 8) {
    const expanded = expandUpcEToUpcA(cleaned);
    if (expanded) {
      variants.add(expanded);
      variants.add(`0${expanded}`);
    }
  }

  let offFound: CatalogProductRecord | null = null;
  let offNetworkError: string | null = null;

  try {
    for (const candidate of variants) {
      const found = await fetchOffSingleBarcode(candidate);
      if (found) {
        offFound = found;
        break;
      }
    }
  } catch (err) {
    offNetworkError =
      err instanceof Error
        ? err.message
        : 'Could not reach Open Food Facts database right now.';
  }

  if (offFound) {
    // If Open Food Facts returned incomplete data, attempt Step 3 AI enrichment for missing fields only
    if (!options?.skipAiFallback && isProductDataIncomplete(offFound)) {
      options?.onStep?.('enrich');
      const aiEnrich = await callServerAiLookup({
        barcode: offFound.barcode,
        query: `${offFound.brand !== '—' ? offFound.brand : ''} ${offFound.name}`.trim(),
        existingPartial: {
          name: offFound.name,
          brand: offFound.brand,
          ingredientsText: offFound.ingredientsText,
          missingFields: getMissingFieldNames(offFound),
        },
      });
      if (aiEnrich.ok && aiEnrich.data?.found) {
        return {
          status: 'found',
          product: mergeAiEnrichment(offFound, aiEnrich.data),
          origin: 'openfoodfacts-ai-enriched',
        };
      }
    }
    return {status: 'found', product: offFound, origin: 'openfoodfacts-live'};
  }

  // STEP 3 — AI-Assisted Online Lookup via Server-Side Gemini + Google Search Grounding
  if (!options?.skipAiFallback) {
    options?.onStep?.('ai');
    const aiRes = await callServerAiLookup({barcode: cleaned});
    if (aiRes.ok && aiRes.data?.found) {
      return {
        status: 'found',
        product: mapAiResponseToRecord(aiRes.data, cleaned),
        origin: 'ai-online-lookup',
      };
    }
    if (offNetworkError && !aiRes.ok) {
      return {
        status: 'network_error',
        barcode: cleaned,
        message: offNetworkError,
      };
    }
    return {
      status: 'not_found',
      barcode: cleaned,
      aiAttempted: true,
      aiUnavailable: Boolean(aiRes.unavailable),
    };
  }

  if (offNetworkError) {
    return {
      status: 'network_error',
      barcode: cleaned,
      message: offNetworkError,
    };
  }

  return {status: 'not_found', barcode: cleaned};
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
