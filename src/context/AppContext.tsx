import React, {createContext, useContext, useEffect, useMemo, useState} from 'react';
import {TRANSLATIONS, TranslationBundle} from '../i18n/translations';
import {VERIFIED_UPC_CATALOG} from '../data/upcCatalog';
import {barcodesMatch} from '../utils/barcode';
import {
  AnalyzedReceipt,
  CatalogProductRecord,
  ComparisonRecord,
  DietaryTag,
  ScanRecord,
  UserPreferences,
} from '../types';

export const STORAGE_KEYS = {
  PREFS: 'foodscan_pop_prefs_v2',
  SCANS: 'foodscan_pop_scans_v2',
  SAVED: 'foodscan_pop_saved_v2',
  LOGGED: 'foodscan_pop_logged_today_v2',
  COMPARISONS: 'foodscan_pop_comparisons_v2',
  RECEIPTS: 'foodscan_pop_receipts_v2',
  CACHED_PRODUCTS: 'foodscan_pop_cached_products_v2',
} as const;

const DEFAULT_PREFS: UserPreferences = {
  displayName: 'Alex',
  avatarId: 'zap',
  onboardingComplete: false,
  dietaryPreferences: [],
  language: 'en',
  theme: 'light',
  largeText: false,
  reducedMotion: false,
  highContrast: false,
};

const INITIAL_SCANS: ScanRecord[] = [
  {
    id: 'seed-scan-1',
    productId: '0016000170032',
    barcode: '0016000170032',
    productName: 'Cheerios',
    scannedAt: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
    method: 'directory',
  },
  {
    id: 'seed-scan-2',
    productId: '0857777004195',
    barcode: '0857777004195',
    productName: 'Blueberry RXBAR',
    scannedAt: new Date(Date.now() - 1000 * 60 * 140).toISOString(),
    method: 'barcode',
  },
  {
    id: 'seed-scan-3',
    productId: '0049000050103',
    barcode: '0049000050103',
    productName: 'Coca Cola',
    scannedAt: new Date(Date.now() - 1000 * 60 * 280).toISOString(),
    method: 'manual-upc',
  },
];

const INITIAL_SAVED: string[] = ['0016000170032', '0857777004195', '0190646631727'];

const INITIAL_LOGGED: string[] = ['0016000170032', '0857777004195'];

const INITIAL_COMPARISONS: ComparisonRecord[] = [
  {
    id: 'seed-cmp-1',
    productAId: '0016000122543',
    productBId: '0016000170032',
    comparedAt: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
  },
];

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface AppContextValue {
  preferences: UserPreferences;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  toggleDietaryPreference: (tag: DietaryTag) => void;
  cachedProducts: Record<string, CatalogProductRecord>;
  allKnownProducts: CatalogProductRecord[];
  getProduct: (idOrBarcode: string) => CatalogProductRecord | undefined;
  cacheProduct: (product: CatalogProductRecord) => void;
  scanHistory: ScanRecord[];
  addScanRecord: (
    product: Pick<CatalogProductRecord, 'id' | 'barcode' | 'name'>,
    method: ScanRecord['method'],
  ) => void;
  removeScanRecord: (recordId: string) => void;
  savedIds: string[];
  toggleSavedProduct: (productId: string) => void;
  loggedTodayIds: string[];
  toggleLoggedToday: (productId: string) => void;
  comparisonHistory: ComparisonRecord[];
  addComparisonRecord: (productAId: string, productBId: string) => void;
  receiptHistory: AnalyzedReceipt[];
  addReceiptRecord: (receipt: AnalyzedReceipt) => void;
  clearAllHistory: () => void;
  resetSampleHistory: () => void;
  t: TranslationBundle;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [preferences, setPreferences] = useState<UserPreferences>(() => ({
    ...DEFAULT_PREFS,
    ...readStorage<Partial<UserPreferences>>(STORAGE_KEYS.PREFS, {}),
  }));
  const [cachedProducts, setCachedProducts] = useState<Record<string, CatalogProductRecord>>(() =>
    readStorage<Record<string, CatalogProductRecord>>(STORAGE_KEYS.CACHED_PRODUCTS, {}),
  );
  const [scanHistory, setScanHistory] = useState<ScanRecord[]>(() =>
    readStorage<ScanRecord[]>(STORAGE_KEYS.SCANS, INITIAL_SCANS),
  );
  const [savedIds, setSavedIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.SAVED, INITIAL_SAVED),
  );
  const [loggedTodayIds, setLoggedTodayIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.LOGGED, INITIAL_LOGGED),
  );
  const [comparisonHistory, setComparisonHistory] = useState<ComparisonRecord[]>(() =>
    readStorage<ComparisonRecord[]>(STORAGE_KEYS.COMPARISONS, INITIAL_COMPARISONS),
  );
  const [receiptHistory, setReceiptHistory] = useState<AnalyzedReceipt[]>(() =>
    readStorage<AnalyzedReceipt[]>(STORAGE_KEYS.RECEIPTS, []),
  );

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PREFS, JSON.stringify(preferences));
    } catch {
      // ignore
    }
  }, [preferences]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CACHED_PRODUCTS, JSON.stringify(cachedProducts));
    } catch {
      // ignore
    }
  }, [cachedProducts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SCANS, JSON.stringify(scanHistory));
    } catch {
      // ignore
    }
  }, [scanHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SAVED, JSON.stringify(savedIds));
    } catch {
      // ignore
    }
  }, [savedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.LOGGED, JSON.stringify(loggedTodayIds));
    } catch {
      // ignore
    }
  }, [loggedTodayIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.COMPARISONS, JSON.stringify(comparisonHistory));
    } catch {
      // ignore
    }
  }, [comparisonHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.RECEIPTS, JSON.stringify(receiptHistory));
    } catch {
      // ignore
    }
  }, [receiptHistory]);

  // Apply theme & accessibility classes on <html>
  useEffect(() => {
    const root = document.documentElement;
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const shouldDark =
      preferences.theme === 'dark' || (preferences.theme === 'system' && prefersDark);

    root.classList.toggle('dark', shouldDark);
    root.classList.toggle('a11y-large-text', preferences.largeText);
    root.classList.toggle('a11y-reduced-motion', preferences.reducedMotion);
    root.classList.toggle('a11y-high-contrast', preferences.highContrast);
    root.lang = preferences.language;

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', shouldDark ? '#131217' : '#FFE600');
    }
  }, [
    preferences.theme,
    preferences.largeText,
    preferences.reducedMotion,
    preferences.highContrast,
    preferences.language,
  ]);

  const allKnownProducts = useMemo(() => {
    const map = new Map<string, CatalogProductRecord>();
    for (const p of VERIFIED_UPC_CATALOG) {
      map.set(p.barcode, p);
    }
    for (const p of Object.values(cachedProducts)) {
      map.set(p.barcode, p);
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [cachedProducts]);

  const getProduct = (idOrBarcode: string): CatalogProductRecord | undefined => {
    if (!idOrBarcode) return undefined;
    if (cachedProducts[idOrBarcode]) return cachedProducts[idOrBarcode];
    const cachedMatch = Object.values(cachedProducts).find(
      (p) => p.id === idOrBarcode || barcodesMatch(p.barcode, idOrBarcode),
    );
    if (cachedMatch) return cachedMatch;
    return VERIFIED_UPC_CATALOG.find(
      (p) => p.id === idOrBarcode || barcodesMatch(p.barcode, idOrBarcode),
    );
  };

  const cacheProduct = (product: CatalogProductRecord) => {
    setCachedProducts((prev) => ({
      ...prev,
      [product.barcode]: product,
    }));
  };

  const updatePreferences = (patch: Partial<UserPreferences>) => {
    setPreferences((prev) => ({...prev, ...patch}));
  };

  const toggleDietaryPreference = (tag: DietaryTag) => {
    setPreferences((prev) => {
      const exists = prev.dietaryPreferences.includes(tag);
      return {
        ...prev,
        dietaryPreferences: exists
          ? prev.dietaryPreferences.filter((item) => item !== tag)
          : [...prev.dietaryPreferences, tag],
      };
    });
  };

  const addScanRecord = (
    product: Pick<CatalogProductRecord, 'id' | 'barcode' | 'name'>,
    method: ScanRecord['method'],
  ) => {
    const record: ScanRecord = {
      id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      productId: product.barcode,
      barcode: product.barcode,
      productName: product.name,
      scannedAt: new Date().toISOString(),
      method,
    };
    setScanHistory((prev) => [record, ...prev.slice(0, 49)]);
  };

  const removeScanRecord = (recordId: string) => {
    setScanHistory((prev) => prev.filter((r) => r.id !== recordId));
  };

  const toggleSavedProduct = (productId: string) => {
    setSavedIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [productId, ...prev],
    );
  };

  const toggleLoggedToday = (productId: string) => {
    setLoggedTodayIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [productId, ...prev],
    );
  };

  const addComparisonRecord = (productAId: string, productBId: string) => {
    if (!productAId || !productBId || productAId === productBId) return;
    setComparisonHistory((prev) => {
      const filtered = prev.filter(
        (c) =>
          !(
            (c.productAId === productAId && c.productBId === productBId) ||
            (c.productAId === productBId && c.productBId === productAId)
          ),
      );
      return [
        {
          id: `cmp-${Date.now()}`,
          productAId,
          productBId,
          comparedAt: new Date().toISOString(),
        },
        ...filtered.slice(0, 19),
      ];
    });
  };

  const addReceiptRecord = (receipt: AnalyzedReceipt) => {
    setReceiptHistory((prev) => [receipt, ...prev.slice(0, 14)]);
  };

  const clearAllHistory = () => {
    setScanHistory([]);
    setSavedIds([]);
    setLoggedTodayIds([]);
    setComparisonHistory([]);
    setReceiptHistory([]);
  };

  const resetSampleHistory = () => {
    setScanHistory(INITIAL_SCANS);
    setSavedIds(INITIAL_SAVED);
    setLoggedTodayIds(INITIAL_LOGGED);
    setComparisonHistory(INITIAL_COMPARISONS);
    setReceiptHistory([]);
  };

  const t = useMemo(
    () => TRANSLATIONS[preferences.language] ?? TRANSLATIONS.en,
    [preferences.language],
  );

  const value: AppContextValue = {
    preferences,
    updatePreferences,
    toggleDietaryPreference,
    cachedProducts,
    allKnownProducts,
    getProduct,
    cacheProduct,
    scanHistory,
    addScanRecord,
    removeScanRecord,
    savedIds,
    toggleSavedProduct,
    loggedTodayIds,
    toggleLoggedToday,
    comparisonHistory,
    addComparisonRecord,
    receiptHistory,
    addReceiptRecord,
    clearAllHistory,
    resetSampleHistory,
    t,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
