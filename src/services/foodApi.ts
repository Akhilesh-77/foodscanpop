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
  'image_url',
  'serving_size',
  'serving_quantity',
  'quantity',
  'nutriments',
  'ingredients_text_en',
  'ingredients_text',
  'allergens_tags',
  'labels_tags',
].join(',');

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

function mapDietaryTags(labels: string[] | undefined, per100Sugar: number | null, per100Protein: number | null): DietaryTag[] {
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
  const brand = String(p.brands || '').split(',')[0].trim() || 'Brand not listed';
  const name = rawName || `${brand} (${barcode})`;
  const category = mapCategory(p.categories_tags_en || p.categories);

  const servingLabel = String(p.serving_size || '').trim() || null;
  const servingGrams = numOrNull(p.serving_quantity);
  const isLiquid =
    category === 'Beverages' ||
    /\b(ml|fl\s*oz|l)\b/i.test(String(servingLabel || p.quantity || ''));

  const nutr = p.nutriments || {};
  const kcal100 = numOrNull(nutr['energy-kcal_100g']);
  const sugar100 = numOrNull(nutr['sugars_100g']);
  const salt100 = numOrNull(nutr['salt_100g']);
  const fat100 = numOrNull(nutr['fat_100g']);
  const satFat100 = numOrNull(nutr['saturated-fat_100g']);
  const protein100 = numOrNull(nutr['proteins_100g']);
  const fiber100 = numOrNull(nutr['fiber_100g']);

  const scale = servingGrams && servingGrams > 0 ? servingGrams / 100 : null;
  const calcServ = (v: number | null) =>
    v !== null && scale !== null ? Number((v * scale).toFixed(2)) : null;

  let imageUrl: string | null = p.image_front_url || p.image_url || null;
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
    ? p.allergens_tags
        .map((a: string) => String(a).replace(/^en:/, '').replace(/-/g, ' '))
        .filter((a: string) => a && !a.includes(':'))
        .slice(0, 6)
    : [];

  return {
    id: barcode,
    barcode,
    name,
    brand,
    category,
    imageUrl,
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
      salt: numOrNull(nutr['salt_serving']) ?? calcServ(salt100),
      fat: numOrNull(nutr['fat_serving']) ?? calcServ(fat100),
      saturatedFat: numOrNull(nutr['saturated-fat_serving']) ?? calcServ(satFat100),
      protein: numOrNull(nutr['proteins_serving']) ?? calcServ(protein100),
      fiber: numOrNull(nutr['fiber_serving']) ?? calcServ(fiber100),
    },
    ingredientsText: ingText || null,
    allergens,
    dietaryTags: mapDietaryTags(p.labels_tags, sugar100, protein100),
    verificationStatus: 'verified',
    dataSource: 'Open Food Facts (Live API)',
    sourceUrl: `https://world.openfoodfacts.org/product/${barcode}`,
  };
}

export type BarcodeLookupResult =
  | {
      status: 'found';
      product: CatalogProductRecord;
      origin: 'local-catalog' | 'local-cache' | 'openfoodfacts-live';
    }
  | {
      status: 'not_found';
      barcode: string;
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

async function fetchOffSingleBarcode(code: string): Promise<CatalogProductRecord | null> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 9000);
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
): Promise<BarcodeLookupResult> {
  const trimmedRaw = rawBarcode.trim();
  const cleaned = normalizeBarcode(trimmedRaw);
  if (!cleaned) {
    return {status: 'not_found', barcode: ''};
  }

  // 1. Search cached / user-submitted products first (supports both numeric UPCs and custom IDs)
  const cachedMatch = Object.values(extraProducts).find(
    (p) =>
      p.id === trimmedRaw ||
      p.barcode === trimmedRaw ||
      barcodesMatch(p.barcode, cleaned),
  );
  if (cachedMatch) {
    return {status: 'found', product: cachedMatch, origin: 'local-cache'};
  }

  // 2. Search verified local 120-product UPC directory (instant & works offline)
  const localMatch = VERIFIED_UPC_CATALOG.find((p) => barcodesMatch(p.barcode, cleaned));
  if (localMatch) {
    return {status: 'found', product: localMatch, origin: 'local-catalog'};
  }

  // Only numeric retail barcodes can be queried on Open Food Facts
  if (!/^\d{8,14}$/.test(cleaned)) {
    return {status: 'not_found', barcode: trimmedRaw};
  }

  // 3. Offline check before live API call
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {status: 'offline_miss', barcode: cleaned};
  }

  // 4. Query Open Food Facts live API with exact barcode + UPC-A/EAN-13/UPC-E variants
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

  try {
    for (const candidate of variants) {
      const found = await fetchOffSingleBarcode(candidate);
      if (found) {
        return {status: 'found', product: found, origin: 'openfoodfacts-live'};
      }
    }
    return {status: 'not_found', barcode: cleaned};
  } catch (err) {
    return {
      status: 'network_error',
      barcode: cleaned,
      message:
        err instanceof Error
          ? err.message
          : 'Could not reach Open Food Facts database right now.',
    };
  }
}

export async function searchOpenFoodFactsLive(query: string): Promise<CatalogProductRecord[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  if (typeof navigator !== 'undefined' && !navigator.onLine) return [];

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(
      `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&langs=en&page_size=12&page=1`,
      {signal: controller.signal},
    );
    if (!res.ok) return [];
    const data = await res.json();
    const hits = Array.isArray(data.hits) ? data.hits : [];
    const mapped: CatalogProductRecord[] = [];
    const seen = new Set<string>();
    for (const h of hits) {
      const code = String(h.code || '').trim();
      if (!code || !/^\d{8,14}$/.test(code) || seen.has(code)) continue;
      seen.add(code);
      const brand = Array.isArray(h.brands)
        ? String(h.brands[0] || '').replace(/^[a-z]{2}:/, '').replace(/-/g, ' ').trim()
        : String(h.brands || '');
      mapped.push(
        mapOffProductToRecord(
          {
            ...h,
            brands: brand,
          },
          code,
        ),
      );
    }
    return mapped;
  } catch {
    return [];
  } finally {
    window.clearTimeout(timeout);
  }
}

export function getNutritionalHighlights(product: CatalogProductRecord): {
  label: string;
  detail: string;
  tone: 'mint' | 'yellow' | 'pink' | 'violet';
}[] {
  const {sugar, salt, fat, protein, fiber} = product.per100;
  const highlights: {
    label: string;
    detail: string;
    tone: 'mint' | 'yellow' | 'pink' | 'violet';
  }[] = [];

  if (sugar !== null) {
    if (product.unitType === 'ml') {
      if (sugar === 0) {
        highlights.push({label: 'Zero Sugar', detail: '0g sugar per 100ml', tone: 'mint'});
      } else if (sugar > 7.5) {
        highlights.push({
          label: 'Elevated Sugar',
          detail: `${sugar}g per 100ml`,
          tone: 'pink',
        });
      } else {
        highlights.push({
          label: 'Moderate Sugar',
          detail: `${sugar}g per 100ml`,
          tone: 'yellow',
        });
      }
    } else {
      if (sugar <= 5) {
        highlights.push({
          label: 'Low Sugar',
          detail: `${sugar}g per 100g (≤5g reference)`,
          tone: 'mint',
        });
      } else if (sugar >= 15) {
        highlights.push({
          label: 'High Sugar Content',
          detail: `${sugar}g per 100g (≥15g reference)`,
          tone: 'pink',
        });
      }
    }
  }

  if (salt !== null) {
    if (salt >= 1.5) {
      highlights.push({
        label: 'High Salt Content',
        detail: `${salt}g per 100${product.unitType} (≥1.5g reference)`,
        tone: 'pink',
      });
    } else if (salt <= 0.3 && product.unitType === 'g') {
      highlights.push({
        label: 'Low Salt',
        detail: `${salt}g per 100g (≤0.3g reference)`,
        tone: 'mint',
      });
    }
  }

  if (protein !== null && (protein >= 10 || (product.perServing.protein ?? 0) >= 12)) {
    highlights.push({
      label: 'Notable Protein',
      detail: `${protein}g per 100${product.unitType}`,
      tone: 'violet',
    });
  }

  if (fiber !== null && fiber >= 6) {
    highlights.push({
      label: 'High Fiber',
      detail: `${fiber}g per 100${product.unitType}`,
      tone: 'mint',
    });
  }

  if (fat !== null && fat >= 17.5) {
    highlights.push({
      label: 'Higher Fat Density',
      detail: `${fat}g fat per 100${product.unitType}`,
      tone: 'yellow',
    });
  }

  return highlights;
}
