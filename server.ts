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

type AiFieldStatus = 'verified' | 'uncertain' | 'missing';

interface AiReferenceSource {
  title: string;
  url: string;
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

  // Step 3: Server-Side AI-Assisted Online Product Lookup via Gemini + Google Search Grounding
  app.post('/api/ai-product-lookup', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Too many lookup requests. Please wait a minute and try again.',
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
        error: 'Provide a valid 8–14 digit barcode (UPC/EAN) or a product search query.',
      });
      return;
    }

    const cacheKey = `${validBarcode || 'no-upc'}::${validQuery.toLowerCase()}::${existingPartial?.name || ''}`;
    const cached = AI_CACHE.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < AI_CACHE_TTL_MS) {
      res.json(cached.data);
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_NOT_CONFIGURED',
        error: 'AI-assisted online lookup is not configured on this server.',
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

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'You are a careful food nutrition data verification assistant. Use Google Search grounding to retrieve real packaged food label information. Never hallucinate barcodes, nutrition numbers, ingredients, or image URLs. Always return valid JSON only.',
          tools: [{googleSearch: {}}],
        },
      });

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

      if (!parsed || parsed.found !== true) {
        const notFoundPayload: ValidatedAiLookupPayload = {
          found: false,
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
              ? parsed.notes.trim().slice(0, 260)
              : 'No reliable matching product listing was confirmed online.',
          model: MODEL_NAME,
          retrievedAt: new Date().toISOString(),
        };
        AI_CACHE.set(cacheKey, {timestamp: Date.now(), data: notFoundPayload});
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
            ? parsed.notes.trim().slice(0, 280)
            : 'Retrieved via AI-assisted online search grounding. Verify against the physical package label.',
        model: MODEL_NAME,
        retrievedAt: new Date().toISOString(),
      };

      AI_CACHE.set(cacheKey, {timestamp: Date.now(), data: payload});
      res.json(payload);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'AI-assisted online lookup request failed.';
      res.status(502).json({
        code: 'AI_LOOKUP_FAILED',
        error: message,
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
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`FoodScan server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
