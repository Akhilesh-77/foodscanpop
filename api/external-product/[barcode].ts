const OFF_REQUEST_TIMEOUT_MS = 8500;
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

function sanitizeText(raw: unknown, maxLen = 200): string {
  const str = typeof raw === 'string' ? raw : raw instanceof Error ? raw.message : String(raw ?? '');
  return str
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/(?:api[_-]?key|key|token|secret)\s*[:=]\s*[^\s"'&,;}]+/gi, '[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function expandUpcEToUpcA(upce: string): string | null {
  if (!/^[01]\d{7}$/.test(upce)) return null;
  const [ns, d1, d2, d3, d4, d5, d6, check] = upce.split('');
  let body: string;
  if (d6 === '0' || d6 === '1' || d6 === '2') body = `${d1}${d2}${d6}0000${d3}${d4}${d5}`;
  else if (d6 === '3') body = `${d1}${d2}${d3}00000${d4}${d5}`;
  else if (d6 === '4') body = `${d1}${d2}${d3}${d4}00000${d5}`;
  else body = `${d1}${d2}${d3}${d4}${d5}0000${d6}`;
  return `${ns}${body}${check}`;
}

function buildBarcodeVariants(cleaned: string): string[] {
  const variants = new Set<string>([cleaned]);
  if (cleaned.length === 12) variants.add(`0${cleaned}`);
  if (cleaned.length === 13 && cleaned.startsWith('0')) variants.add(cleaned.slice(1));
  if (cleaned.length === 14 && cleaned.startsWith('0')) {
    variants.add(cleaned.slice(1));
    if (cleaned.startsWith('00')) variants.add(cleaned.slice(2));
  }
  if (cleaned.length === 8) {
    const expanded = expandUpcEToUpcA(cleaned);
    if (expanded) {
      variants.add(expanded);
      variants.add(`0${expanded}`);
    }
  }
  return Array.from(variants);
}

function isUsableOffProduct(product: Record<string, unknown> | null | undefined): boolean {
  if (!product || typeof product !== 'object') return false;
  const name = String(product.product_name_en || product.product_name || '').trim();
  const brands = Array.isArray(product.brands)
    ? String(product.brands[0] || '').trim()
    : String(product.brands || '').trim();
  const ingredients = String(product.ingredients_text_en || product.ingredients_text || '').trim();
  const nutr =
    product.nutriments && typeof product.nutriments === 'object'
      ? (product.nutriments as Record<string, unknown>)
      : {};
  const hasCoreNutrient = [
    'energy-kcal_100g',
    'energy_100g',
    'sugars_100g',
    'salt_100g',
    'sodium_100g',
    'fat_100g',
    'proteins_100g',
    'fiber_100g',
  ].some((k) => nutr[k] !== undefined && nutr[k] !== null && nutr[k] !== '');

  return Boolean(name || (brands && (hasCoreNutrient || ingredients)));
}

export async function GET(request: Request): Promise<Response> {
  const startedAt = Date.now();
  const url = new URL(request.url);
  const pathSegment = url.pathname.split('/').filter(Boolean).pop() || '';
  const rawParam = decodeURIComponent(url.searchParams.get('barcode') || pathSegment)
    .replace(/[\s-]+/g, '')
    .trim();

  if (!/^\d{8,14}$/.test(rawParam)) {
    return Response.json(
      {
        found: false,
        barcode: rawParam,
        httpStatus: 400,
        errorCode: 'INVALID_UPC',
        message: 'Barcode must be an 8, 12, 13, or 14-digit numeric UPC/EAN/GTIN.',
        variantsTried: [],
        attempts: 0,
        durationMs: Date.now() - startedAt,
        endpoint: 'Open Food Facts API v2',
      },
      {status: 400},
    );
  }

  const variants = buildBarcodeVariants(rawParam);
  const variantsTried: string[] = [];
  let totalAttempts = 0;
  let lastHttpStatus: number | null = null;
  let lastMessage = `No matching product found in Open Food Facts for UPC ${rawParam}.`;
  let sawConnectionError = false;
  let sawRateLimit = false;
  let matchedHollowStub = false;

  for (const candidate of variants) {
    variantsTried.push(candidate);
    const upstreamUrl = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(candidate)}.json?fields=${OFF_FIELDS}`;
    const maxAttempts = 2;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      totalAttempts += 1;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), OFF_REQUEST_TIMEOUT_MS);

      try {
        const upstream = await fetch(upstreamUrl, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'User-Agent': 'FoodScan/1.0 (Smart Food Health Analyzer)',
          },
          signal: controller.signal,
        });
        clearTimeout(timer);
        lastHttpStatus = upstream.status;

        if (upstream.status === 404) {
          break;
        }

        if (upstream.status === 429) {
          sawRateLimit = true;
          lastMessage = 'Open Food Facts API rate limit exceeded (HTTP 429).';
          if (attempt < maxAttempts) {
            await sleep(600 * attempt);
            continue;
          }
          break;
        }

        if (upstream.status >= 500) {
          sawConnectionError = true;
          lastMessage = `Open Food Facts API returned server error HTTP ${upstream.status}.`;
          if (attempt < maxAttempts) {
            await sleep(500 * attempt);
            continue;
          }
          break;
        }

        if (!upstream.ok) {
          sawConnectionError = true;
          lastMessage = `Open Food Facts API returned unexpected HTTP ${upstream.status}.`;
          break;
        }

        const data = (await upstream.json()) as {
          status?: number;
          status_verbose?: string;
          product?: Record<string, unknown>;
        };

        if (data.status === 1 && data.product) {
          if (isUsableOffProduct(data.product)) {
            return Response.json(
              {
                found: true,
                barcode: rawParam,
                matchedVariant: candidate,
                httpStatus: 200,
                statusVerbose: data.status_verbose || 'product found',
                product: data.product,
                variantsTried,
                attempts: totalAttempts,
                durationMs: Date.now() - startedAt,
                endpoint: `world.openfoodfacts.org/api/v2/product/${candidate}.json`,
              },
              {status: 200},
            );
          }

          matchedHollowStub = true;
          break;
        }

        break;
      } catch (err) {
        clearTimeout(timer);
        sawConnectionError = true;
        const isTimeout = err instanceof Error && err.name === 'AbortError';
        lastHttpStatus = isTimeout ? 504 : 0;
        lastMessage = isTimeout
          ? `Open Food Facts API timed out after ${OFF_REQUEST_TIMEOUT_MS}ms.`
          : `Could not reach Open Food Facts API: ${sanitizeText(err, 140)}`;
        if (attempt < maxAttempts) {
          await sleep(450 * attempt);
          continue;
        }
      }
    }
  }

  const durationMs = Date.now() - startedAt;
  if (sawRateLimit) {
    return Response.json(
      {
        found: false,
        barcode: rawParam,
        httpStatus: 429,
        errorCode: 'API_RATE_LIMIT',
        message: lastMessage,
        variantsTried,
        attempts: totalAttempts,
        durationMs,
        endpoint: 'world.openfoodfacts.org/api/v2/product',
      },
      {status: 429},
    );
  }

  if (sawConnectionError) {
    const code = lastHttpStatus === 504 ? 504 : 502;
    return Response.json(
      {
        found: false,
        barcode: rawParam,
        httpStatus: lastHttpStatus ?? 502,
        errorCode: 'API_CONNECTION_ERROR',
        message: lastMessage,
        variantsTried,
        attempts: totalAttempts,
        durationMs,
        endpoint: 'world.openfoodfacts.org/api/v2/product',
      },
      {status: code},
    );
  }

  if (matchedHollowStub) {
    return Response.json(
      {
        found: false,
        barcode: rawParam,
        httpStatus: 200,
        errorCode: 'INCOMPLETE_PRODUCT_DATA',
        message: `Open Food Facts returned an empty placeholder record for UPC ${rawParam} without product name or nutrition details.`,
        variantsTried,
        attempts: totalAttempts,
        durationMs,
        endpoint: 'world.openfoodfacts.org/api/v2/product',
      },
      {status: 200},
    );
  }

  return Response.json(
    {
      found: false,
      barcode: rawParam,
      httpStatus: lastHttpStatus ?? 404,
      errorCode: 'PRODUCT_NOT_FOUND',
      message: `Open Food Facts responded successfully (HTTP ${lastHttpStatus ?? 404}) but has no product matching UPC ${rawParam}.`,
      variantsTried,
      attempts: totalAttempts,
      durationMs,
      endpoint: 'world.openfoodfacts.org/api/v2/product',
    },
    {status: 200},
  );
}
