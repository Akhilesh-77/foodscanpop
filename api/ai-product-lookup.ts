import {GoogleGenAI} from '@google/genai';

const MODEL_NAME = 'gemini-4-hydrogen';
const GEMINI_REQUEST_TIMEOUT_MS = 22000;

type AiFieldStatus = 'verified' | 'uncertain' | 'missing';

function sanitizeDiagnosticText(raw: unknown, maxLen = 280): string {
  const str = typeof raw === 'string' ? raw : raw instanceof Error ? raw.message : String(raw ?? '');
  return str
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/(?:api[_-]?key|key|token|secret)\s*[:=]\s*[^\s"'&,;}]+/gi, '[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function isPrivateOrLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  return false;
}

function sanitizeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1000) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (isPrivateOrLocalHost(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function sanitizeNutrient(val: unknown, max: number): number | null {
  if (val === undefined || val === null || val === '') return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0 || n > max) return null;
  return Number(n.toFixed(2));
}

function normalizeCategory(
  raw: unknown,
): 'Cereals' | 'Beverages' | 'Snacks' | 'Dairy & Yogurt' | 'Instant Meals' {
  const s = String(raw || '').toLowerCase();
  if (s.includes('cereal') || s.includes('oat') || s.includes('breakfast') || s.includes('bread')) {
    return 'Cereals';
  }
  if (s.includes('beverage') || s.includes('drink') || s.includes('soda') || s.includes('juice')) {
    return 'Beverages';
  }
  if (s.includes('dairy') || s.includes('yogurt') || s.includes('milk') || s.includes('cheese')) {
    return 'Dairy & Yogurt';
  }
  if (
    s.includes('meal') ||
    s.includes('noodle') ||
    s.includes('pasta') ||
    s.includes('soup') ||
    s.includes('sauce')
  ) {
    return 'Instant Meals';
  }
  return 'Snacks';
}

function normalizeFieldStatus(raw: unknown, hasValue: boolean): AiFieldStatus {
  if (raw === 'verified' && hasValue) return 'verified';
  if (raw === 'uncertain' && hasValue) return 'uncertain';
  return hasValue ? 'uncertain' : 'missing';
}

function extractJsonObject(rawText: string): Record<string, unknown> | null {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    const first = cleaned.indexOf('{');
    const last = cleaned.lastIndexOf('}');
    if (first !== -1 && last > first) {
      try {
        const parsed = JSON.parse(cleaned.slice(first, last + 1));
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as Record<string, unknown>;
        }
      } catch {
        return null;
      }
    }
  }
  return null;
}

function classifyGeminiError(err: unknown) {
  const errObj = err && typeof err === 'object' ? (err as Record<string, unknown>) : {};
  let statusNum: number | null =
    typeof errObj.status === 'number'
      ? errObj.status
      : typeof errObj.statusCode === 'number'
        ? errObj.statusCode
        : null;
  let rawMessage =
    err instanceof Error ? err.message : typeof errObj.message === 'string' ? errObj.message : String(err ?? '');
  let rpcStatus = typeof errObj.code === 'string' ? errObj.code : '';

  const firstBrace = rawMessage.indexOf('{');
  const lastBrace = rawMessage.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      const parsed = JSON.parse(rawMessage.slice(firstBrace, lastBrace + 1)) as {
        error?: {code?: number; status?: string; message?: string};
      };
      if (parsed?.error) {
        if (typeof parsed.error.code === 'number') statusNum = parsed.error.code;
        if (typeof parsed.error.status === 'string') rpcStatus = parsed.error.status;
        if (typeof parsed.error.message === 'string') rawMessage = parsed.error.message;
      }
    } catch {
      // keep rawMessage
    }
  }

  const lower = `${rpcStatus} ${rawMessage}`.toLowerCase();
  const safeMsg = sanitizeDiagnosticText(rawMessage, 240);

  if (
    errObj.name === 'AbortError' ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('econnrefused') ||
    lower.includes('enotfound') ||
    lower.includes('fetch failed') ||
    lower.includes('network')
  ) {
    return {
      httpStatus: 504,
      upstreamStatus: statusNum,
      errorCode: 'API_CONNECTION_ERROR',
      message: safeMsg || 'Could not reach the Gemini API before the request timed out.',
      searchGroundingError: false,
    };
  }

  if (
    statusNum === 401 ||
    statusNum === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('invalid api key') ||
    lower.includes('permission_denied') ||
    lower.includes('unauthenticated')
  ) {
    return {
      httpStatus: statusNum === 401 ? 401 : 403,
      upstreamStatus: statusNum,
      errorCode: 'API_KEY_ERROR',
      message: safeMsg || 'Gemini API authentication failed. Verify the configured server API key.',
      searchGroundingError: false,
    };
  }

  if (
    statusNum === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    const isQuota =
      lower.includes('exceeded your current quota') ||
      lower.includes('billing') ||
      lower.includes('quota') ||
      lower.includes('resource_exhausted');
    const isRateLimit =
      lower.includes('rate limit') ||
      lower.includes('too many requests') ||
      lower.includes('requests per minute');

    if (isQuota && !isRateLimit) {
      return {
        httpStatus: 429,
        upstreamStatus: statusNum ?? 429,
        errorCode: 'API_QUOTA_EXHAUSTED',
        message: `Gemini API quota exhausted (HTTP 429 RESOURCE_EXHAUSTED) while running Google Search grounding: ${safeMsg}`,
        searchGroundingError: true,
      };
    }

    return {
      httpStatus: 429,
      upstreamStatus: statusNum ?? 429,
      errorCode: 'API_RATE_LIMIT',
      message: safeMsg || 'Gemini API rate limit exceeded. Please wait briefly and retry.',
      searchGroundingError: false,
    };
  }

  if (
    lower.includes('google_search') ||
    lower.includes('googlesearch') ||
    lower.includes('grounding') ||
    lower.includes('search tool') ||
    lower.includes('failed_precondition')
  ) {
    return {
      httpStatus: 503,
      upstreamStatus: statusNum,
      errorCode: 'SEARCH_UNAVAILABLE',
      message: safeMsg || 'Gemini online search grounding is currently unavailable.',
      searchGroundingError: true,
    };
  }

  return {
    httpStatus: statusNum && statusNum >= 400 && statusNum < 600 ? statusNum : 502,
    upstreamStatus: statusNum,
    errorCode: 'GEMINI_ERROR',
    message: safeMsg || 'Gemini backend request failed.',
    searchGroundingError: false,
  };
}

async function runWithTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`${label} timed out after ${timeoutMs}ms`);
      err.name = 'AbortError';
      reject(err);
    }, timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function POST(request: Request): Promise<Response> {
  const startedAt = Date.now();
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return Response.json(
      {
        found: false,
        errorCode: 'API_KEY_ERROR',
        code: 'API_KEY_ERROR',
        httpStatus: 503,
        error: 'Gemini API key is not configured on the deployment environment.',
        model: MODEL_NAME,
        searchGroundingUsed: false,
        durationMs: Date.now() - startedAt,
      },
      {status: 503},
    );
  }

  let body: {barcode?: unknown; query?: unknown; nameHint?: unknown; brandHint?: unknown};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json(
      {
        found: false,
        errorCode: 'INVALID_UPC',
        code: 'INVALID_UPC',
        httpStatus: 400,
        error: 'Invalid JSON request body.',
        durationMs: Date.now() - startedAt,
      },
      {status: 400},
    );
  }

  const rawBarcode = typeof body.barcode === 'string' ? body.barcode.replace(/[\s-]+/g, '').trim() : '';
  const rawQuery = typeof body.query === 'string' ? body.query.trim().slice(0, 120) : '';
  const nameHint = typeof body.nameHint === 'string' ? body.nameHint.trim().slice(0, 100) : '';
  const brandHint = typeof body.brandHint === 'string' ? body.brandHint.trim().slice(0, 80) : '';

  if (rawBarcode && !/^\d{8,14}$/.test(rawBarcode)) {
    return Response.json(
      {
        found: false,
        errorCode: 'INVALID_UPC',
        code: 'INVALID_UPC',
        httpStatus: 400,
        error: 'Barcode must be an 8 to 14 digit numeric UPC/EAN.',
        durationMs: Date.now() - startedAt,
      },
      {status: 400},
    );
  }

  if (!rawBarcode && rawQuery.length < 2) {
    return Response.json(
      {
        found: false,
        errorCode: 'INVALID_UPC',
        code: 'INVALID_UPC',
        httpStatus: 400,
        error: 'Provide a valid numeric UPC/EAN barcode or a product search query.',
        durationMs: Date.now() - startedAt,
      },
      {status: 400},
    );
  }

  const searchDescriptor = rawBarcode
    ? `UPC/EAN barcode "${rawBarcode}"${nameHint ? ` (product hint: "${nameHint}")` : ''}${brandHint ? ` (brand hint: "${brandHint}")` : ''}`
    : `packaged food product "${rawQuery}"`;

  const prompt = `You are a strict, evidence-based food product verification assistant for FoodScan.
Search the web using Google Search to find verified packaged food product information for: ${searchDescriptor}.

STRICT ANTI-HALLUCINATION RULES:
1. Only return "found": true if you find real online evidence of this specific packaged food product.
2. NEVER invent, guess, or fabricate nutrition numbers, ingredients, or barcodes. Use null for any value you cannot verify from search results.
3. Convert sodium to salt only if sodium is explicitly found (salt_g = sodium_mg / 400).
4. Return ONLY a single valid JSON object with keys: found, confidence, barcode, name, brand, category, servingLabel, servingGrams, unitType, per100 ({calories,sugar,salt,fat,saturatedFat,protein,fiber}), perServing ({calories,sugar,salt,fat,saturatedFat,protein,fiber}), ingredientsText, allergens, imageUrl, fieldStatus, notes.`;

  try {
    const ai = new GoogleGenAI({apiKey});
    const response = await runWithTimeout(
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          temperature: 0.1,
          tools: [{googleSearch: {}}],
        },
      }),
      GEMINI_REQUEST_TIMEOUT_MS,
      'Gemini grounded search',
    );

    const parsed = extractJsonObject(response.text || '');
    const groundingChunks =
      response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const sources: {title: string; url: string}[] = [];
    const seenUrls = new Set<string>();
    for (const chunk of groundingChunks) {
      const web = chunk?.web;
      const safeUrl = sanitizeHttpUrl(web?.uri);
      if (safeUrl && !seenUrls.has(safeUrl)) {
        seenUrls.add(safeUrl);
        sources.push({
          title:
            typeof web?.title === 'string' && web.title.trim()
              ? web.title.trim().slice(0, 100)
              : new URL(safeUrl).hostname,
          url: safeUrl,
        });
      }
      if (sources.length >= 6) break;
    }

    if (!parsed || parsed.found !== true || typeof parsed.name !== 'string' || !parsed.name.trim()) {
      return Response.json(
        {
          found: false,
          errorCode: 'PRODUCT_NOT_FOUND',
          code: 'PRODUCT_NOT_FOUND',
          httpStatus: 200,
          message:
            typeof parsed?.notes === 'string' && parsed.notes.trim()
              ? sanitizeDiagnosticText(parsed.notes, 240)
              : 'No verified product record matched this barcode in online search results.',
          sources,
          model: MODEL_NAME,
          searchGroundingUsed: true,
          attempts: 1,
          durationMs: Date.now() - startedAt,
        },
        {status: 200},
      );
    }

    const rawPer100 = (parsed.per100 && typeof parsed.per100 === 'object'
      ? parsed.per100
      : {}) as Record<string, unknown>;
    const rawPerServing = (parsed.perServing && typeof parsed.perServing === 'object'
      ? parsed.perServing
      : {}) as Record<string, unknown>;

    const per100 = {
      calories: sanitizeNutrient(rawPer100.calories, 950),
      sugar: sanitizeNutrient(rawPer100.sugar, 100),
      salt: sanitizeNutrient(rawPer100.salt, 50),
      fat: sanitizeNutrient(rawPer100.fat, 100),
      saturatedFat: sanitizeNutrient(rawPer100.saturatedFat, 100),
      protein: sanitizeNutrient(rawPer100.protein, 100),
      fiber: sanitizeNutrient(rawPer100.fiber, 100),
    };
    const perServing = {
      calories: sanitizeNutrient(rawPerServing.calories, 2500),
      sugar: sanitizeNutrient(rawPerServing.sugar, 250),
      salt: sanitizeNutrient(rawPerServing.salt, 50),
      fat: sanitizeNutrient(rawPerServing.fat, 250),
      saturatedFat: sanitizeNutrient(rawPerServing.saturatedFat, 250),
      protein: sanitizeNutrient(rawPerServing.protein, 250),
      fiber: sanitizeNutrient(rawPerServing.fiber, 250),
    };

    const nameStr = parsed.name.trim().slice(0, 120);
    const brandStr =
      typeof parsed.brand === 'string' && parsed.brand.trim()
        ? parsed.brand.trim().slice(0, 80)
        : null;
    const ingredientsText =
      typeof parsed.ingredientsText === 'string' && parsed.ingredientsText.trim().length >= 3
        ? parsed.ingredientsText.trim().slice(0, 1800)
        : null;
    const allergens = Array.isArray(parsed.allergens)
      ? parsed.allergens
          .filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
          .map((a) => a.trim().slice(0, 40))
          .slice(0, 12)
      : [];
    const safeImageUrl = sanitizeHttpUrl(parsed.imageUrl);
    const rawFieldStatus = (parsed.fieldStatus && typeof parsed.fieldStatus === 'object'
      ? parsed.fieldStatus
      : {}) as Record<string, unknown>;

    const resolvedBarcode =
      rawBarcode ||
      (typeof parsed.barcode === 'string' && /^\d{8,14}$/.test(parsed.barcode.replace(/[\s-]+/g, ''))
        ? parsed.barcode.replace(/[\s-]+/g, '')
        : `AI-${Date.now().toString(36).toUpperCase()}`);

    const missingFields: string[] = [];
    if (per100.calories === null) missingFields.push('calories');
    if (per100.sugar === null) missingFields.push('sugar');
    if (per100.salt === null) missingFields.push('salt');
    if (per100.fat === null) missingFields.push('fat');
    if (per100.protein === null) missingFields.push('protein');
    if (!ingredientsText) missingFields.push('ingredients');
    if (!safeImageUrl) missingFields.push('image');

    return Response.json(
      {
        found: true,
        confidence:
          parsed.confidence === 'high' || parsed.confidence === 'medium' || parsed.confidence === 'low'
            ? parsed.confidence
            : sources.length > 0
              ? 'medium'
              : 'low',
        barcode: resolvedBarcode,
        name: nameStr,
        brand: brandStr,
        category: normalizeCategory(parsed.category),
        servingLabel:
          typeof parsed.servingLabel === 'string' && parsed.servingLabel.trim()
            ? parsed.servingLabel.trim().slice(0, 60)
            : null,
        servingGrams: sanitizeNutrient(parsed.servingGrams, 2000),
        unitType: parsed.unitType === 'ml' ? 'ml' : 'g',
        per100,
        perServing,
        ingredientsText,
        allergens,
        imageUrl: safeImageUrl,
        sources,
        fieldStatus: {
          name: normalizeFieldStatus(rawFieldStatus.name, Boolean(nameStr)),
          brand: normalizeFieldStatus(rawFieldStatus.brand, Boolean(brandStr)),
          calories: normalizeFieldStatus(rawFieldStatus.calories, per100.calories !== null),
          sugar: normalizeFieldStatus(rawFieldStatus.sugar, per100.sugar !== null),
          salt: normalizeFieldStatus(rawFieldStatus.salt, per100.salt !== null),
          fat: normalizeFieldStatus(rawFieldStatus.fat, per100.fat !== null),
          saturatedFat: normalizeFieldStatus(rawFieldStatus.saturatedFat, per100.saturatedFat !== null),
          protein: normalizeFieldStatus(rawFieldStatus.protein, per100.protein !== null),
          fiber: normalizeFieldStatus(rawFieldStatus.fiber, per100.fiber !== null),
          ingredients: normalizeFieldStatus(rawFieldStatus.ingredients, Boolean(ingredientsText)),
          allergens: normalizeFieldStatus(rawFieldStatus.allergens, allergens.length > 0),
          image: normalizeFieldStatus(rawFieldStatus.image, Boolean(safeImageUrl)),
        },
        notes:
          typeof parsed.notes === 'string' && parsed.notes.trim()
            ? sanitizeDiagnosticText(parsed.notes, 280)
            : 'Retrieved via AI-assisted online search grounding. Verify against the physical package label.',
        model: MODEL_NAME,
        retrievedAt: new Date().toISOString(),
        httpStatus: 200,
        searchGroundingUsed: true,
        attempts: 1,
        durationMs: Date.now() - startedAt,
        incomplete: missingFields.length > 0,
        missingFields,
      },
      {status: 200},
    );
  } catch (err) {
    const classified = classifyGeminiError(err);
    return Response.json(
      {
        found: false,
        errorCode: classified.errorCode,
        code: classified.errorCode,
        httpStatus: classified.httpStatus,
        upstreamStatus: classified.upstreamStatus,
        error: classified.message,
        model: MODEL_NAME,
        searchGroundingUsed: true,
        searchGroundingError: classified.searchGroundingError,
        attempts: 1,
        durationMs: Date.now() - startedAt,
      },
      {status: classified.httpStatus},
    );
  }
}
