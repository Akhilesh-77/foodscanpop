export type BarcodeFormatName = 'EAN-13' | 'UPC-A' | 'EAN-8' | 'UPC-E' | 'GTIN-14' | 'Custom';

export interface BarcodeValidation {
  cleaned: string;
  isValidRetail: boolean;
  hasValidCheckDigit: boolean;
  format: BarcodeFormatName;
}

export function normalizeBarcode(raw: string): string {
  return raw.replace(/[\s-]+/g, '').trim();
}

export function hasValidGtinCheckDigit(code: string): boolean {
  if (!/^\d{8}$|^\d{12}$|^\d{13}$|^\d{14}$/.test(code)) return false;
  const digits = code.split('').map(Number);
  const check = digits.pop()!;
  let sum = 0;
  for (let i = digits.length - 1, pos = 0; i >= 0; i--, pos++) {
    sum += digits[i] * (pos % 2 === 0 ? 3 : 1);
  }
  const expected = (10 - (sum % 10)) % 10;
  return check === expected;
}

/**
 * Expands an 8-digit UPC-E barcode (including leading number system 0 or 1 and check digit)
 * to its 12-digit UPC-A equivalent for database lookup.
 */
export function expandUpcEToUpcA(upce: string): string | null {
  if (!/^[01]\d{7}$/.test(upce)) return null;
  const ns = upce[0];
  const d1 = upce[1];
  const d2 = upce[2];
  const d3 = upce[3];
  const d4 = upce[4];
  const d5 = upce[5];
  const d6 = upce[6];
  const check = upce[7];

  let body: string;
  if (d6 === '0' || d6 === '1' || d6 === '2') {
    body = `${d1}${d2}${d6}0000${d3}${d4}${d5}`;
  } else if (d6 === '3') {
    body = `${d1}${d2}${d3}00000${d4}${d5}`;
  } else if (d6 === '4') {
    body = `${d1}${d2}${d3}${d4}00000${d5}`;
  } else {
    body = `${d1}${d2}${d3}${d4}${d5}0000${d6}`;
  }
  return `${ns}${body}${check}`;
}

export function validateBarcodeFormat(raw: string): BarcodeValidation {
  const cleaned = normalizeBarcode(raw);
  if (!/^\d+$/.test(cleaned)) {
    return {cleaned, isValidRetail: false, hasValidCheckDigit: false, format: 'Custom'};
  }

  if (cleaned.length === 13) {
    const valid = hasValidGtinCheckDigit(cleaned);
    return {cleaned, isValidRetail: true, hasValidCheckDigit: valid, format: 'EAN-13'};
  }
  if (cleaned.length === 12) {
    const valid = hasValidGtinCheckDigit(cleaned);
    return {cleaned, isValidRetail: true, hasValidCheckDigit: valid, format: 'UPC-A'};
  }
  if (cleaned.length === 8) {
    const validEan8 = hasValidGtinCheckDigit(cleaned);
    if (validEan8) {
      return {cleaned, isValidRetail: true, hasValidCheckDigit: true, format: 'EAN-8'};
    }
    const expanded = expandUpcEToUpcA(cleaned);
    if (expanded && hasValidGtinCheckDigit(expanded)) {
      return {cleaned, isValidRetail: true, hasValidCheckDigit: true, format: 'UPC-E'};
    }
    return {cleaned, isValidRetail: true, hasValidCheckDigit: false, format: 'EAN-8'};
  }
  if (cleaned.length === 14) {
    const valid = hasValidGtinCheckDigit(cleaned);
    return {cleaned, isValidRetail: true, hasValidCheckDigit: valid, format: 'GTIN-14'};
  }

  return {cleaned, isValidRetail: false, hasValidCheckDigit: false, format: 'Custom'};
}

/**
 * Checks whether two barcode strings represent the exact same retail product
 * (handling UPC-A 12-digit <-> EAN-13 leading-zero equivalence and UPC-E expansion).
 */
export function barcodesMatch(a: string, b: string): boolean {
  const ca = normalizeBarcode(a);
  const cb = normalizeBarcode(b);
  if (!ca || !cb) return false;
  if (ca === cb) return true;

  const variantsOf = (code: string): string[] => {
    const set = new Set<string>([code]);
    if (code.length === 12) set.add(`0${code}`);
    if (code.length === 13 && code.startsWith('0')) set.add(code.slice(1));
    if (code.length === 14 && code.startsWith('0')) {
      set.add(code.slice(1));
      if (code.startsWith('00')) set.add(code.slice(2));
    }
    if (code.length === 8) {
      const exp = expandUpcEToUpcA(code);
      if (exp) {
        set.add(exp);
        set.add(`0${exp}`);
      }
    }
    return Array.from(set);
  };

  const va = variantsOf(ca);
  const vb = new Set(variantsOf(cb));
  return va.some((v) => vb.has(v));
}

export interface ExtractedQrBarcode {
  barcode: string;
  sourceType: 'barcode' | 'qr-url' | 'qr-gs1';
}

/**
 * Extracts a retail barcode or FoodScan product identifier from direct barcode digits OR QR payloads:
 * - FoodScan POP product URLs (/product/0016000170032 or /product/<custom-id>)
 * - Open Food Facts product URLs (/product/0016000170032)
 * - GS1 Digital Link URLs (/01/00016000170032)
 * - URL query params (?upc=, ?ean=, ?gtin=, ?barcode=, ?code=, ?product=)
 * - GS1-128 / QR AI strings like (01)00016000170032
 * - Compact JSON payloads like {"upc":"0016000170032"}
 */
export function extractBarcodeFromScan(raw: string): ExtractedQrBarcode | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1. Direct numeric barcode
  const compact = normalizeBarcode(trimmed);
  if (/^\d{8}$|^\d{12,14}$/.test(compact)) {
    return {barcode: compact, sourceType: 'barcode'};
  }

  // 2. GS1 AI (01) pattern in QR payload
  const gs1Ai = trimmed.match(/\(01\)\s*(\d{12,14})/);
  if (gs1Ai) {
    const gtin = gs1Ai[1].length === 14 && gs1Ai[1].startsWith('0') ? gs1Ai[1].slice(1) : gs1Ai[1];
    return {barcode: gtin, sourceType: 'qr-gs1'};
  }

  // 3. Compact JSON QR payload (e.g. {"upc":"0016000170032"} or {"productId":"..."})
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      for (const key of ['upc', 'barcode', 'ean', 'gtin', 'productId', 'id']) {
        const val = parsed[key];
        if (typeof val === 'string' && val.trim()) {
          const cleanVal = normalizeBarcode(val);
          if (/^\d{8}$|^\d{12,14}$/.test(cleanVal)) {
            return {barcode: cleanVal, sourceType: 'qr-url'};
          }
          if (/^[A-Za-z0-9_-]{4,40}$/.test(val.trim())) {
            return {barcode: val.trim(), sourceType: 'qr-url'};
          }
        }
      }
    } catch {
      // Not valid JSON
    }
  }

  // 4. URL parsing (FoodScan POP, Open Food Facts, GS1 Digital Link, query parameters, product paths)
  try {
    const url = new URL(trimmed);

    // GS1 Digital Link: /01/<gtin>
    const gs1Path = url.pathname.match(/\/01\/(\d{8,14})(?:\/|$)/);
    if (gs1Path) {
      const gtin =
        gs1Path[1].length === 14 && gs1Path[1].startsWith('0')
          ? gs1Path[1].slice(1)
          : gs1Path[1];
      return {barcode: gtin, sourceType: 'qr-gs1'};
    }

    // FoodScan POP or Open Food Facts numeric retail product URL path: /product/<barcode>
    const productPath = url.pathname.match(
      /\/(?:product|products|item|upc|ean|gtin)\/(\d{8,14})(?:\/|$)/i,
    );
    if (productPath) {
      return {barcode: productPath[1], sourceType: 'qr-url'};
    }

    // FoodScan POP custom local product ID path: /product/<id>
    const customProductPath = url.pathname.match(
      /\/product\/([A-Za-z0-9][A-Za-z0-9_-]{3,40})(?:\/|$)/i,
    );
    if (customProductPath) {
      return {barcode: decodeURIComponent(customProductPath[1]), sourceType: 'qr-url'};
    }

    // Query params
    for (const key of ['upc', 'ean', 'gtin', 'barcode', 'code', 'product']) {
      const val = url.searchParams.get(key);
      if (val) {
        const cleanVal = normalizeBarcode(val);
        if (/^\d{8,14}$/.test(cleanVal)) {
          return {barcode: cleanVal, sourceType: 'qr-url'};
        }
      }
    }

    // Fallback: standalone 12-13 digit path segment
    const segment = url.pathname.split('/').find((seg) => /^\d{12,13}$/.test(seg));
    if (segment) {
      return {barcode: segment, sourceType: 'qr-url'};
    }
  } catch {
    // Not a URL — check for embedded 8/12/13-digit UPC/EAN token in QR text
    const embedded = trimmed.match(/(?:upc|ean|gtin|barcode|code)[\s:=#-]*(\d{8}|\d{12,13})\b/i);
    if (embedded) {
      return {barcode: embedded[1], sourceType: 'qr-gs1'};
    }
  }

  return null;
}
