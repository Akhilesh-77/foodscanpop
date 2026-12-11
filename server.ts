import 'dotenv/config';
import express, {Request, Response} from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-4-hydrogen';
const OFF_REQUEST_TIMEOUT_MS = 8500;
const GEMINI_REQUEST_TIMEOUT_MS = 22000;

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

type ServerLookupErrorCode =
  | 'API_CONNECTION_ERROR'
  | 'API_KEY_ERROR'
  | 'API_RATE_LIMIT'
  | 'API_QUOTA_EXHAUSTED'
  | 'PRODUCT_NOT_FOUND'
  | 'INCOMPLETE_PRODUCT_DATA'
  | 'GEMINI_ERROR'
  | 'SEARCH_UNAVAILABLE'
  | 'INVALID_UPC';

type AiFieldStatus = 'verified' | 'uncertain' | 'missing';

interface AiReferenceSource {
  title: string;
  url: string;
}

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function expandUpcEToUpcAServer(upce: string): string | null {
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
    const expanded = expandUpcEToUpcAServer(cleaned);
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

interface ClassifiedGeminiError {
  httpStatus: number;
  upstreamStatus: number | null;
  errorCode: ServerLookupErrorCode;
  message: string;
  retryable: boolean;
  searchGroundingError: boolean;
}

function classifyGeminiError(err: unknown, usedSearchGrounding: boolean): ClassifiedGeminiError {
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

  // Many @google/genai errors wrap a JSON payload inside err.message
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

  // Timeout / network connectivity errors
  if (
    errObj.name === 'AbortError' ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('econnrefused') ||
    lower.includes('enotfound') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed') ||
    lower.includes('network')
  ) {
    return {
      httpStatus: 504,
      upstreamStatus: statusNum,
      errorCode: 'API_CONNECTION_ERROR',
      message: safeMsg || 'Could not reach the Gemini API before the request timed out.',
      retryable: true,
      searchGroundingError: false,
    };
  }

  // API key / authentication / permission errors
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
      message:
        safeMsg ||
        'Gemini API authentication failed. Verify the configured server API key permissions.',
      retryable: false,
      searchGroundingError: false,
    };
  }

  // Quota exhaustion vs rate limiting (429 / RESOURCE_EXHAUSTED)
  if (statusNum === 429 || lower.includes('resource_exhausted') || lower.includes('quota') || lower.includes('rate limit')) {
    const isQuota =
      lower.includes('exceeded your current quota') ||
      lower.includes('billing') ||
      lower.includes('quota') ||
      lower.includes('resource_exhausted');
    const isRateLimit =
      lower.includes('rate limit') ||
      lower.includes('too many requests') ||
      lower.includes('requests per minute') ||
      lower.includes('rpm');

    if (isQuota && !isRateLimit) {
      return {
        httpStatus: 429,
        upstreamStatus: statusNum ?? 429,
        errorCode: 'API_QUOTA_EXHAUSTED',
        message: usedSearchGrounding
          ? `Gemini API quota exhausted (HTTP 429 RESOURCE_EXHAUSTED) while running Google Search grounding: ${safeMsg}`
          : `Gemini API quota exhausted (HTTP 429 RESOURCE_EXHAUSTED): ${safeMsg}`,
        retryable: false,
        searchGroundingError: usedSearchGrounding,
      };
    }

    return {
      httpStatus: 429,
      upstreamStatus: statusNum ?? 429,
      errorCode: 'API_RATE_LIMIT',
      message: safeMsg || 'Gemini API rate limit exceeded. Please wait briefly and retry.',
      retryable: true,
      searchGroundingError: false,
    };
  }

  // Google Search grounding specifically unsupported or unavailable
  if (
    usedSearchGrounding &&
    (lower.includes('google_search') ||
      lower.includes('googlesearch') ||
      lower.includes('grounding') ||
      lower.includes('search tool') ||
      lower.includes('failed_precondition'))
  ) {
    return {
      httpStatus: 503,
      upstreamStatus: statusNum,
      errorCode: 'SEARCH_UNAVAILABLE',
      message: safeMsg || 'Gemini online search grounding is currently unavailable.',
      retryable: false,
      searchGroundingError: true,
    };
  }

  // Transient server overload / 5xx
  const isTransient = statusNum !== null && statusNum >= 500;
  return {
    httpStatus: statusNum && statusNum >= 400 && statusNum < 600 ? statusNum : 502,
    upstreamStatus: statusNum,
    errorCode: 'GEMINI_ERROR',
    message: safeMsg || 'Gemini backend request failed.',
    retryable: isTransient,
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

interface ValidatedAiLookupPayload {
  found: boolean;
  confidence: 'high' | 'medium' | 'low';
  barcode: string;
  name: string | null;
  brand: string | null;
  category: 'Cereals' | 'Beverages' | 'Snacks' | 'Dairy & Yogurt' | 'Instant Meals';
  servingLabel: string | null;
  servingGrams: number | null;
  unitType: 'g' | 'ml';
  per100: {
    calories: number | null;
    sugar: number | null;
    salt: number | null;
    fat: number | null;
    saturatedFat: number | null;
    protein: number | null;
    fiber: number | null;
  };
  perServing: {
    calories: number | null;
    sugar: number | null;
    salt: number | null;
    fat: number | null;
    saturatedFat: number | null;
    protein: number | null;
    fiber: number | null;
  };
  ingredientsText: string | null;
  allergens: string[];
  imageUrl: string | null;
  sources: AiReferenceSource[];
  fieldStatus: Record<string, AiFieldStatus>;
  notes: string;
  model: string;
  retrievedAt: string;
}

// Server-side 15-minute cache to prevent redundant AI searches for the same barcode/query
const AI_CACHE = new Map<string, {timestamp: number; data: ValidatedAiLookupPayload}>();
const AI_CACHE_TTL_MS = 1000 * 60 * 15;

// Lightweight per-IP rate limiting (max 20 lookups / minute)
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 20;
const RATE_TRACKER = new Map<string, {count: number; resetAt: number}>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = RATE_TRACKER.get(ip);
  if (!entry || now > entry.resetAt) {
    RATE_TRACKER.set(ip, {count: 1, resetAt: now + RATE_WINDOW_MS});
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT_MAX;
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
  // IPv4 private / loopback / link-local ranges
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

function normalizeFieldStatus(
  rawStatus: unknown,
  hasValue: boolean,
): AiFieldStatus {
  if (!hasValue) return 'missing';
  const s = String(rawStatus || '').toLowerCase();
  if (s === 'verified') return 'verified';
  if (s === 'uncertain') return 'uncertain';
  return 'uncertain';
}

function extractJsonObject(rawText: string): Record<string, unknown> | null {
  const stripped = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(stripped);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Try extracting the outermost JSON object if extra text surrounded it
  }

  const firstBrace = stripped.indexOf('{');
  const lastBrace = stripped.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      const candidate = stripped.slice(firstBrace, lastBrace + 1);
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }
  return null;
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '128kb'}));

  // Health & AI capability status (never exposes secrets)
  app.get('/api/ai-lookup-status', (_req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const configured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
    res.json({
      configured,
      provider: 'Gemini + Google Search Grounding',
      model: MODEL_NAME,
    });
  });

  // Step 2: Reliable Server-Side External Product API Proxy (Open Food Facts v2)
  // Avoids browser CORS / User-Agent restrictions and provides exact HTTP status + retry diagnostics
  app.get('/api/external-product/:barcode', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    const rawParam = String(req.params.barcode || '').replace(/[\s-]+/g, '').trim();
    if (!/^\d{8,14}$/.test(rawParam)) {
      res.status(400).json({
        found: false,
        barcode: rawParam,
        httpStatus: 400,
        errorCode: 'INVALID_UPC' as ServerLookupErrorCode,
        message: 'Barcode must be an 8, 12, 13, or 14-digit numeric UPC/EAN/GTIN.',
        variantsTried: [],
        attempts: 0,
        durationMs: Date.now() - startedAt,
        endpoint: 'Open Food Facts API v2',
      });
      return;
    }

    const variants = buildBarcodeVariants(rawParam);
    const variantsTried: string[] = [];
    let totalAttempts = 0;
    let lastHttpStatus: number | null = null;
    let lastErrorCode: ServerLookupErrorCode = 'PRODUCT_NOT_FOUND';
    let lastMessage = `No matching product found in Open Food Facts for UPC ${rawParam}.`;
    let sawConnectionError = false;
    let sawRateLimit = false;
    let matchedHollowStub = false;

    console.info(`[FoodScan Server][OFF] Looking up UPC=${rawParam} variants=${variants.join(',')}`);

    for (const candidate of variants) {
      variantsTried.push(candidate);
      const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(candidate)}.json?fields=${OFF_FIELDS}`;
      const maxAttempts = 2;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        totalAttempts += 1;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), OFF_REQUEST_TIMEOUT_MS);

        try {
          const upstream = await fetch(url, {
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
            console.info(
              `[FoodScan Server][OFF] UPC=${candidate} attempt=${attempt} -> HTTP 404 (not found)`,
            );
            break; // 404 is definitive for this variant; move to next variant
          }

          if (upstream.status === 429) {
            sawRateLimit = true;
            lastErrorCode = 'API_RATE_LIMIT';
            lastMessage = 'Open Food Facts API rate limit exceeded (HTTP 429).';
            console.warn(
              `[FoodScan Server][OFF] UPC=${candidate} attempt=${attempt} -> HTTP 429 rate limited`,
            );
            if (attempt < maxAttempts) {
              await sleep(600 * attempt);
              continue;
            }
            break;
          }

          if (upstream.status >= 500) {
            sawConnectionError = true;
            lastErrorCode = 'API_CONNECTION_ERROR';
            lastMessage = `Open Food Facts API returned server error HTTP ${upstream.status}.`;
            console.warn(
              `[FoodScan Server][OFF] UPC=${candidate} attempt=${attempt} -> HTTP ${upstream.status}`,
            );
            if (attempt < maxAttempts) {
              await sleep(500 * attempt);
              continue;
            }
            break;
          }

          if (!upstream.ok) {
            sawConnectionError = true;
            lastErrorCode = 'API_CONNECTION_ERROR';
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
              const durationMs = Date.now() - startedAt;
              console.info(
                `[FoodScan Server][OFF] UPC=${candidate} -> HTTP 200 FOUND (${durationMs}ms, attempts=${totalAttempts})`,
              );
              res.json({
                found: true,
                barcode: rawParam,
                matchedVariant: candidate,
                httpStatus: 200,
                statusVerbose: data.status_verbose || 'product found',
                product: data.product,
                variantsTried,
                attempts: totalAttempts,
                durationMs,
                endpoint: `world.openfoodfacts.org/api/v2/product/${candidate}.json`,
              });
              return;
            }

            matchedHollowStub = true;
            console.warn(
              `[FoodScan Server][OFF] UPC=${candidate} -> HTTP 200 but record has no usable product name/nutrition`,
            );
            break;
          }

          console.info(
            `[FoodScan Server][OFF] UPC=${candidate} -> HTTP 200 status=${String(data.status)} (${data.status_verbose || 'product not found'})`,
          );
          break;
        } catch (err) {
          clearTimeout(timer);
          sawConnectionError = true;
          const isTimeout = err instanceof Error && err.name === 'AbortError';
          lastHttpStatus = isTimeout ? 504 : 0;
          lastErrorCode = 'API_CONNECTION_ERROR';
          lastMessage = isTimeout
            ? `Open Food Facts API timed out after ${OFF_REQUEST_TIMEOUT_MS}ms.`
            : `Could not reach Open Food Facts API: ${sanitizeDiagnosticText(err, 140)}`;
          console.warn(
            `[FoodScan Server][OFF] UPC=${candidate} attempt=${attempt} error: ${lastMessage}`,
          );
          if (attempt < maxAttempts) {
            await sleep(450 * attempt);
            continue;
          }
        }
      }
    }

    const durationMs = Date.now() - startedAt;
    if (sawRateLimit) {
      res.status(429).json({
        found: false,
        barcode: rawParam,
        httpStatus: 429,
        errorCode: 'API_RATE_LIMIT' as ServerLookupErrorCode,
        message: lastMessage,
        variantsTried,
        attempts: totalAttempts,
        durationMs,
        endpoint: 'world.openfoodfacts.org/api/v2/product',
      });
      return;
    }

    if (sawConnectionError) {
      res.status(lastHttpStatus === 504 ? 504 : 502).json({
        found: false,
        barcode: rawParam,
        httpStatus: lastHttpStatus ?? 502,
        errorCode: 'API_CONNECTION_ERROR' as ServerLookupErrorCode,
        message: lastMessage,
        variantsTried,
        attempts: totalAttempts,
        durationMs,
        endpoint: 'world.openfoodfacts.org/api/v2/product',
      });
      return;
    }

    res.json({
      found: false,
      barcode: rawParam,
      httpStatus: lastHttpStatus ?? 404,
      errorCode: 'PRODUCT_NOT_FOUND' as ServerLookupErrorCode,
      message: matchedHollowStub
        ? `Open Food Facts returned an empty placeholder entry without usable product details for UPC ${rawParam}.`
        : `Open Food Facts responded successfully (HTTP ${lastHttpStatus ?? 404}) but has no product matching UPC ${rawParam}.`,
      variantsTried,
      attempts: totalAttempts,
      durationMs,
      endpoint: 'world.openfoodfacts.org/api/v2/product',
    });
  });

  // Step 3: Server-Side AI-Assisted Online Product Lookup via Gemini + Google Search Grounding
  app.post('/api/ai-product-lookup', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        found: false,
        errorCode: 'API_RATE_LIMIT' as ServerLookupErrorCode,
        code: 'API_RATE_LIMIT',
        httpStatus: 429,
        error: 'Too many lookup requests from this session. Please wait a minute and try again.',
        model: MODEL_NAME,
        searchGroundingUsed: true,
        durationMs: Date.now() - startedAt,
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const rawBarcode = typeof body.barcode === 'string' ? body.barcode.replace(/\D/g, '') : '';
    const rawQuery = typeof body.query === 'string' ? body.query.trim().slice(0, 120) : '';
    const existingPartial =
      body.existingPartial && typeof body.existingPartial === 'object'
        ? body.existingPartial
        : null;

    const validBarcode = /^\d{8,14}$/.test(rawBarcode) ? rawBarcode : '';
    const validQuery = rawQuery.length >= 2 ? rawQuery : '';

    if (!validBarcode && !validQuery) {
      res.status(400).json({
        found: false,
        errorCode: 'INVALID_UPC' as ServerLookupErrorCode,
        code: 'INVALID_UPC',
        httpStatus: 400,
        error: 'Provide a valid 8–14 digit barcode (UPC/EAN) or a product search query.',
        model: MODEL_NAME,
        searchGroundingUsed: false,
        durationMs: Date.now() - startedAt,
      });
      return;
    }

    const cacheKey = `${validBarcode || 'no-upc'}::${validQuery.toLowerCase()}::${existingPartial?.name || ''}`;
    const cached = AI_CACHE.get(cacheKey);
    if (cached && cached.data.found && Date.now() - cached.timestamp < AI_CACHE_TTL_MS) {
      console.info(`[FoodScan Server][Gemini] Cache hit for UPC=${validBarcode || 'query'}`);
      res.json({
        ...cached.data,
        httpStatus: 200,
        searchGroundingUsed: true,
        durationMs: Date.now() - startedAt,
      });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      console.error('[FoodScan Server][Gemini] GEMINI_API_KEY is missing or unconfigured.');
      res.status(503).json({
        found: false,
        errorCode: 'API_KEY_ERROR' as ServerLookupErrorCode,
        code: 'API_KEY_ERROR',
        httpStatus: 503,
        error: 'Gemini backend API key is not configured on this server.',
        model: MODEL_NAME,
        searchGroundingUsed: false,
        durationMs: Date.now() - startedAt,
      });
      return;
    }

    const partialContext = existingPartial
      ? `\nExisting partial record already retrieved from Open Food Facts (use to confirm product identity and ONLY fill missing fields):
- Name: ${String(existingPartial.name || 'unknown').slice(0, 120)}
- Brand: ${String(existingPartial.brand || 'unknown').slice(0, 80)}
- Existing ingredients present: ${Boolean(existingPartial.ingredientsText)}
- Missing nutrient fields to search for: ${Array.isArray(existingPartial.missingFields) ? existingPartial.missingFields.slice(0, 12).join(', ') : 'any missing fields'}`
      : '';

    const prompt = `Look up this packaged food or beverage product using Google Search across reliable food databases, manufacturer pages, or major grocery retailers:
${validBarcode ? `- Barcode (UPC/EAN): ${validBarcode}` : ''}
${validQuery ? `- Product query: ${validQuery}` : ''}${partialContext}

STRICT ACCURACY RULES:
1. Search online sources for this exact barcode or product. Do NOT guess or fabricate nutrition values, ingredients, brand names, or image URLs.
2. If you cannot reliably confirm a real food/beverage product matching this barcode/query from search results, set "found": false and leave product fields null.
3. Convert nutrition facts per 100g (or 100ml for beverages) ONLY when exact numbers are supported by a real source (note: salt in grams = sodium in mg / 1000 * 2.5). If a nutrient is not reported online, return null — NEVER invent 0 or guessed values.
4. For "imageUrl", ONLY include a direct public HTTPS product photo URL if you found an exact verified URL in search results; otherwise set "imageUrl": null.
5. In "fieldStatus", mark each key ("name", "brand", "calories", "sugar", "salt", "fat", "saturatedFat", "protein", "fiber", "ingredients", "allergens", "image") as "verified" (explicitly confirmed on a reliable product page), "uncertain" (derived/converted or only partially confirmed), or "missing" (not found online).

Return ONLY a single valid JSON object matching this exact structure (no markdown fences, no extra text):
{
  "found": boolean,
  "confidence": "high" | "medium" | "low",
  "barcode": string | null,
  "name": string | null,
  "brand": string | null,
  "category": "Cereals" | "Beverages" | "Snacks" | "Dairy & Yogurt" | "Instant Meals",
  "servingLabel": string | null,
  "servingGrams": number | null,
  "unitType": "g" | "ml",
  "per100": {
    "calories": number | null,
    "sugar": number | null,
    "salt": number | null,
    "fat": number | null,
    "saturatedFat": number | null,
    "protein": number | null,
    "fiber": number | null
  },
  "perServing": {
    "calories": number | null,
    "sugar": number | null,
    "salt": number | null,
    "fat": number | null,
    "saturatedFat": number | null,
    "protein": number | null,
    "fiber": number | null
  },
  "ingredientsText": string | null,
  "allergens": string[],
  "imageUrl": string | null,
  "fieldStatus": {
    "name": "verified" | "uncertain" | "missing",
    "brand": "verified" | "uncertain" | "missing",
    "calories": "verified" | "uncertain" | "missing",
    "sugar": "verified" | "uncertain" | "missing",
    "salt": "verified" | "uncertain" | "missing",
    "fat": "verified" | "uncertain" | "missing",
    "saturatedFat": "verified" | "uncertain" | "missing",
    "protein": "verified" | "uncertain" | "missing",
    "fiber": "verified" | "uncertain" | "missing",
    "ingredients": "verified" | "uncertain" | "missing",
    "allergens": "verified" | "uncertain" | "missing",
    "image": "verified" | "uncertain" | "missing"
  },
  "notes": string
}`;

    let attempts = 0;
    const maxAttempts = 2;
    let lastClassified: ClassifiedGeminiError | null = null;
    let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;

    console.info(
      `[FoodScan Server][Gemini] Starting grounded lookup model=${MODEL_NAME} upc=${validBarcode || 'none'} query=${validQuery ? 'yes' : 'no'}`,
    );

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      attempts = attempt;
      try {
        response = await runWithTimeout(
          ai.models.generateContent({
            model: MODEL_NAME,
            contents: prompt,
            config: {
              systemInstruction:
                'You are a careful food nutrition data verification assistant. Use Google Search grounding to retrieve real packaged food label information. Never hallucinate barcodes, nutrition numbers, ingredients, or image URLs. Always return valid JSON only.',
              tools: [{googleSearch: {}}],
            },
          }),
          GEMINI_REQUEST_TIMEOUT_MS,
          'Gemini grounded product lookup',
        );
        lastClassified = null;
        break;
      } catch (err) {
        const classified = classifyGeminiError(err, true);
        lastClassified = classified;
        console.warn(
          `[FoodScan Server][Gemini] Attempt ${attempt}/${maxAttempts} failed: code=${classified.errorCode} http=${classified.httpStatus} upstream=${String(classified.upstreamStatus)} msg=${classified.message}`,
        );
        if (classified.retryable && attempt < maxAttempts) {
          await sleep(750 * attempt);
          continue;
        }
        break;
      }
    }

    if (!response || lastClassified) {
      const failure = lastClassified ?? {
        httpStatus: 502,
        upstreamStatus: null,
        errorCode: 'GEMINI_ERROR' as ServerLookupErrorCode,
        message: 'Gemini request failed without returning a response.',
        retryable: false,
        searchGroundingError: false,
      };
      res.status(failure.httpStatus).json({
        found: false,
        errorCode: failure.errorCode,
        code: failure.errorCode,
        httpStatus: failure.httpStatus,
        upstreamStatus: failure.upstreamStatus,
        error: failure.message,
        searchGroundingUsed: true,
        searchGroundingError: failure.searchGroundingError,
        model: MODEL_NAME,
        attempts,
        durationMs: Date.now() - startedAt,
      });
      return;
    }

    try {
      const rawText = response.text ?? '';
      const parsed = extractJsonObject(rawText);

      // Extract grounded web sources directly from Gemini Search grounding metadata
      const groundingChunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const seenUrls = new Set<string>();
      const sources: AiReferenceSource[] = [];
      for (const chunk of groundingChunks) {
        const web = (chunk as {web?: {uri?: string; title?: string}})?.web;
        const safeUrl = sanitizeHttpUrl(web?.uri);
        if (safeUrl && !seenUrls.has(safeUrl)) {
          seenUrls.add(safeUrl);
          sources.push({
            title: String(web?.title || new URL(safeUrl).hostname).slice(0, 120),
            url: safeUrl,
          });
        }
        if (sources.length >= 6) break;
      }

      if (!parsed) {
        console.warn(
          `[FoodScan Server][Gemini] Unparseable response for UPC=${validBarcode || validQuery} (sources=${sources.length})`,
        );
        res.status(502).json({
          found: false,
          errorCode: 'GEMINI_ERROR' as ServerLookupErrorCode,
          code: 'GEMINI_ERROR',
          httpStatus: 502,
          error: 'Gemini returned an unstructured response that could not be safely validated.',
          sources,
          model: MODEL_NAME,
          searchGroundingUsed: true,
          attempts,
          durationMs: Date.now() - startedAt,
        });
        return;
      }

      if (parsed.found !== true) {
        console.info(
          `[FoodScan Server][Gemini] Grounded search completed: PRODUCT_NOT_FOUND for UPC=${validBarcode || validQuery} (${Date.now() - startedAt}ms)`,
        );
        const notFoundPayload: ValidatedAiLookupPayload & {
          errorCode: ServerLookupErrorCode;
          httpStatus: number;
          searchGroundingUsed: boolean;
          attempts: number;
          durationMs: number;
        } = {
          found: false,
          errorCode: 'PRODUCT_NOT_FOUND',
          httpStatus: 200,
          searchGroundingUsed: true,
          attempts,
          durationMs: Date.now() - startedAt,
          confidence: 'low',
          barcode: validBarcode,
          name: null,
          brand: null,
          category: 'Snacks',
          servingLabel: null,
          servingGrams: null,
          unitType: 'g',
          per100: {
            calories: null,
            sugar: null,
            salt: null,
            fat: null,
            saturatedFat: null,
            protein: null,
            fiber: null,
          },
          perServing: {
            calories: null,
            sugar: null,
            salt: null,
            fat: null,
            saturatedFat: null,
            protein: null,
            fiber: null,
          },
          ingredientsText: null,
          allergens: [],
          imageUrl: null,
          sources,
          fieldStatus: {},
          notes:
            typeof parsed?.notes === 'string' && parsed.notes.trim()
              ? sanitizeDiagnosticText(parsed.notes, 260)
              : 'Gemini online search completed, but no verified matching product listing was found for this UPC.',
          model: MODEL_NAME,
          retrievedAt: new Date().toISOString(),
        };
        res.json(notFoundPayload);
        return;
      }

      const nameStr =
        typeof parsed.name === 'string' && parsed.name.trim()
          ? parsed.name.trim().slice(0, 140)
          : null;
      const brandStr =
        typeof parsed.brand === 'string' && parsed.brand.trim()
          ? parsed.brand.trim().slice(0, 90)
          : null;

      if (!nameStr) {
        res.json({
          found: false,
          errorCode: 'PRODUCT_NOT_FOUND' as ServerLookupErrorCode,
          httpStatus: 200,
          searchGroundingUsed: true,
          attempts,
          durationMs: Date.now() - startedAt,
          confidence: 'low',
          barcode: validBarcode,
          name: null,
          brand: null,
          category: 'Snacks',
          servingLabel: null,
          servingGrams: null,
          unitType: 'g',
          per100: {
            calories: null,
            sugar: null,
            salt: null,
            fat: null,
            saturatedFat: null,
            protein: null,
            fiber: null,
          },
          perServing: {
            calories: null,
            sugar: null,
            salt: null,
            fat: null,
            saturatedFat: null,
            protein: null,
            fiber: null,
          },
          ingredientsText: null,
          allergens: [],
          imageUrl: null,
          sources,
          fieldStatus: {},
          notes: 'Product name could not be confirmed from online search results.',
          model: MODEL_NAME,
          retrievedAt: new Date().toISOString(),
        });
        return;
      }

      const p100 =
        parsed.per100 && typeof parsed.per100 === 'object'
          ? (parsed.per100 as Record<string, unknown>)
          : {};
      const pServ =
        parsed.perServing && typeof parsed.perServing === 'object'
          ? (parsed.perServing as Record<string, unknown>)
          : {};
      const rawFieldStatus =
        parsed.fieldStatus && typeof parsed.fieldStatus === 'object'
          ? (parsed.fieldStatus as Record<string, unknown>)
          : {};

      const per100 = {
        calories: sanitizeNutrient(p100.calories, 1000),
        sugar: sanitizeNutrient(p100.sugar, 100),
        salt: sanitizeNutrient(p100.salt, 100),
        fat: sanitizeNutrient(p100.fat, 100),
        saturatedFat: sanitizeNutrient(p100.saturatedFat, 100),
        protein: sanitizeNutrient(p100.protein, 100),
        fiber: sanitizeNutrient(p100.fiber, 100),
      };

      const servingGrams = sanitizeNutrient(parsed.servingGrams, 2000);
      const scale = servingGrams && servingGrams > 0 ? servingGrams / 100 : null;
      const calcServ = (v: number | null) =>
        v !== null && scale !== null ? Number((v * scale).toFixed(2)) : null;

      const perServing = {
        calories: sanitizeNutrient(pServ.calories, 2500) ?? calcServ(per100.calories),
        sugar: sanitizeNutrient(pServ.sugar, 300) ?? calcServ(per100.sugar),
        salt: sanitizeNutrient(pServ.salt, 100) ?? calcServ(per100.salt),
        fat: sanitizeNutrient(pServ.fat, 300) ?? calcServ(per100.fat),
        saturatedFat: sanitizeNutrient(pServ.saturatedFat, 200) ?? calcServ(per100.saturatedFat),
        protein: sanitizeNutrient(pServ.protein, 300) ?? calcServ(per100.protein),
        fiber: sanitizeNutrient(pServ.fiber, 200) ?? calcServ(per100.fiber),
      };

      const ingredientsText =
        typeof parsed.ingredientsText === 'string' && parsed.ingredientsText.trim().length >= 3
          ? parsed.ingredientsText.trim().slice(0, 2000)
          : null;

      const allergens = Array.isArray(parsed.allergens)
        ? Array.from(
            new Set<string>(
              parsed.allergens
                .map((a: unknown) => String(a).trim())
                .filter((a: string) => a.length >= 2 && a.length <= 40),
            ),
          ).slice(0, 10)
        : [];

      const safeImageUrl = sanitizeHttpUrl(parsed.imageUrl);

      const resolvedBarcode =
        validBarcode ||
        (typeof parsed.barcode === 'string' && /^\d{8,14}$/.test(parsed.barcode.replace(/\D/g, ''))
          ? parsed.barcode.replace(/\D/g, '')
          : `ai-${Date.now()}`);

      const confidence =
        parsed.confidence === 'high' || parsed.confidence === 'medium' || parsed.confidence === 'low'
          ? parsed.confidence
          : sources.length > 0
            ? 'medium'
            : 'low';

      const fieldStatus: Record<string, AiFieldStatus> = {
        name: normalizeFieldStatus(rawFieldStatus.name, Boolean(nameStr)),
        brand: normalizeFieldStatus(rawFieldStatus.brand, Boolean(brandStr)),
        calories: normalizeFieldStatus(rawFieldStatus.calories, per100.calories !== null),
        sugar: normalizeFieldStatus(rawFieldStatus.sugar, per100.sugar !== null),
        salt: normalizeFieldStatus(rawFieldStatus.salt, per100.salt !== null),
        fat: normalizeFieldStatus(rawFieldStatus.fat, per100.fat !== null),
        saturatedFat: normalizeFieldStatus(
          rawFieldStatus.saturatedFat,
          per100.saturatedFat !== null,
        ),
        protein: normalizeFieldStatus(rawFieldStatus.protein, per100.protein !== null),
        fiber: normalizeFieldStatus(rawFieldStatus.fiber, per100.fiber !== null),
        ingredients: normalizeFieldStatus(rawFieldStatus.ingredients, Boolean(ingredientsText)),
        allergens: normalizeFieldStatus(rawFieldStatus.allergens, allergens.length > 0),
        image: normalizeFieldStatus(rawFieldStatus.image, Boolean(safeImageUrl)),
      };

      const payload: ValidatedAiLookupPayload = {
        found: true,
        confidence,
        barcode: resolvedBarcode,
        name: nameStr,
        brand: brandStr,
        category: normalizeCategory(parsed.category),
        servingLabel:
          typeof parsed.servingLabel === 'string' && parsed.servingLabel.trim()
            ? parsed.servingLabel.trim().slice(0, 60)
            : null,
        servingGrams,
        unitType: parsed.unitType === 'ml' ? 'ml' : 'g',
        per100,
        perServing,
        ingredientsText,
        allergens,
        imageUrl: safeImageUrl,
        sources,
        fieldStatus,
        notes:
          typeof parsed.notes === 'string' && parsed.notes.trim()
            ? sanitizeDiagnosticText(parsed.notes, 280)
            : 'Retrieved via AI-assisted online search grounding. Verify against the physical package label.',
        model: MODEL_NAME,
        retrievedAt: new Date().toISOString(),
      };

      const missingFields: string[] = [];
      if (per100.calories === null) missingFields.push('calories');
      if (per100.sugar === null) missingFields.push('sugar');
      if (per100.salt === null) missingFields.push('salt');
      if (per100.fat === null) missingFields.push('fat');
      if (per100.protein === null) missingFields.push('protein');
      if (!ingredientsText) missingFields.push('ingredients');
      if (!safeImageUrl) missingFields.push('image');

      AI_CACHE.set(cacheKey, {timestamp: Date.now(), data: payload});
      console.info(
        `[FoodScan Server][Gemini] Grounded lookup FOUND "${nameStr}" (${Date.now() - startedAt}ms, sources=${sources.length}, missing=${missingFields.length})`,
      );
      res.json({
        ...payload,
        httpStatus: 200,
        searchGroundingUsed: true,
        attempts,
        durationMs: Date.now() - startedAt,
        incomplete: missingFields.length > 0,
        missingFields,
      });
    } catch (err) {
      const classified = classifyGeminiError(err, true);
      console.error(
        `[FoodScan Server][Gemini] Post-processing error: ${classified.errorCode} - ${classified.message}`,
      );
      res.status(classified.httpStatus).json({
        found: false,
        errorCode: classified.errorCode,
        code: classified.errorCode,
        httpStatus: classified.httpStatus,
        upstreamStatus: classified.upstreamStatus,
        error: classified.message,
        model: MODEL_NAME,
        searchGroundingUsed: true,
        attempts,
        durationMs: Date.now() - startedAt,
      });
    }
  });

  const httpServer = http.createServer(app);

  // Serve Vite dev middleware in development or compiled static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: {server: httpServer},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use('/api', (_req: Request, res: Response) => {
      res.status(404).json({error: 'API endpoint not found', code: 'NOT_FOUND'});
    });
    app.get('*', (req: Request, res: Response) => {
      if (/\.[a-zA-Z0-9]+$/.test(req.path)) {
        res.status(404).send('Not Found');
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`FoodScan server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
