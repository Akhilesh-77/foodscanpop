import {VERIFIED_UPC_CATALOG} from './upcCatalog';
import {CatalogProductRecord} from '../types';
import {barcodesMatch} from '../utils/barcode';
import {getNutritionalHighlights} from '../services/foodApi';

export {VERIFIED_UPC_CATALOG, getNutritionalHighlights};

export function findCatalogProduct(
  idOrBarcode: string,
  extraProducts?: Record<string, CatalogProductRecord>,
): CatalogProductRecord | undefined {
  if (!idOrBarcode) return undefined;
  if (extraProducts) {
    if (extraProducts[idOrBarcode]) return extraProducts[idOrBarcode];
    const extraMatch = Object.values(extraProducts).find((p) =>
      barcodesMatch(p.barcode, idOrBarcode),
    );
    if (extraMatch) return extraMatch;
  }
  return VERIFIED_UPC_CATALOG.find(
    (p) => p.id === idOrBarcode || barcodesMatch(p.barcode, idOrBarcode),
  );
}

/**
 * Curated spotlight barcodes from our verified 120-item Open Food Facts catalog
 * for instant access on Home & Comparison presets.
 */
export function getFeaturedProducts(): CatalogProductRecord[] {
  return VERIFIED_UPC_CATALOG.slice(0, 12);
}
