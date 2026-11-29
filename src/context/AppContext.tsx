import React, {createContext, useContext, useEffect, useMemo, useState} from 'react';
import {TRANSLATIONS, TranslationBundle} from '../i18n/translations';
import {
  AnalyzedReceipt,
  ComparisonRecord,
  DietaryTag,
  ScanRecord,
  UserPreferences,
} from '../types';

const STORAGE_KEYS = {
  PREFS: 'foodscan_pop_prefs_v1',
  SCANS: 'foodscan_pop_scans_v1',
  SAVED: 'foodscan_pop_saved_v1',
  LOGGED: 'foodscan_pop_logged_today_v1',
  COMPARISONS: 'foodscan_pop_comparisons_v1',
  RECEIPTS: 'foodscan_pop_receipts_v1',
};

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
    productId: 'zap-os-honey',
    scannedAt: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
    method: 'demo-tap',
  },
  {
    id: 'seed-scan-2',
    productId: 'cloud-greek-berry',
    scannedAt: new Date(Date.now() - 1000 * 60 * 140).toISOString(),
    method: 'barcode',
  },
  {
    id: 'seed-scan-3',
    productId: 'oat-almond-bar',
    scannedAt: new Date(Date.now() - 1000 * 60 * 280).toISOString(),
    method: 'demo-tap',
  },
];

const INITIAL_SAVED: string[] = ['oat-almond-bar', 'plain-skyr-tub'];

const INITIAL_LOGGED: string[] = ['zap-os-honey', 'cloud-greek-berry', 'oat-almond-bar'];

const INITIAL_COMPARISONS: ComparisonRecord[] = [
  {
    id: 'seed-cmp-1',
    productAId: 'zap-os-honey',
    productBId: 'oats-plain-pop',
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
  scanHistory: ScanRecord[];
  addScanRecord: (productId: string, method: ScanRecord['method']) => void;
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
  resetDemoData: () => void;
  t: TranslationBundle;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [preferences, setPreferences] = useState<UserPreferences>(() => ({
    ...DEFAULT_PREFS,
    ...readStorage<Partial<UserPreferences>>(STORAGE_KEYS.PREFS, {}),
  }));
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
      // Ignore storage quota errors
    }
  }, [preferences]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SCANS, JSON.stringify(scanHistory));
    } catch {
      // Ignore storage quota errors
    }
  }, [scanHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SAVED, JSON.stringify(savedIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.LOGGED, JSON.stringify(loggedTodayIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [loggedTodayIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.COMPARISONS, JSON.stringify(comparisonHistory));
    } catch {
      // Ignore storage quota errors
    }
  }, [comparisonHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.RECEIPTS, JSON.stringify(receiptHistory));
    } catch {
      // Ignore storage quota errors
    }
  }, [receiptHistory]);

  // Apply Theme & Accessibility classes on documentElement
  useEffect(() => {
    const root = document.documentElement;
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const shouldDark =
      preferences.theme === 'dark' || (preferences.theme === 'system' && prefersDark);

    root.classList.toggle('dark', shouldDark);
    root.classList.toggle('a11y-large-text', preferences.largeText);
    root.classList.toggle('a11y-reduced-motion', preferences.reducedMotion);
    root.classList.toggle('a11y-high-contrast', preferences.highContrast);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', shouldDark ? '#131217' : '#FFE600');
    }
  }, [
    preferences.theme,
    preferences.largeText,
    preferences.reducedMotion,
    preferences.highContrast,
  ]);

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

  const addScanRecord = (productId: string, method: ScanRecord['method']) => {
    const record: ScanRecord = {
      id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      productId,
      scannedAt: new Date().toISOString(),
      method,
    };
    setScanHistory((prev) => [record, ...prev.slice(0, 39)]);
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

  const resetDemoData = () => {
    setScanHistory(INITIAL_SCANS);
    setSavedIds(INITIAL_SAVED);
    setLoggedTodayIds(INITIAL_LOGGED);
    setComparisonHistory(INITIAL_COMPARISONS);
    setReceiptHistory([]);
  };

  const t = useMemo(() => TRANSLATIONS[preferences.language] ?? TRANSLATIONS.en, [preferences.language]);

  const value: AppContextValue = {
    preferences,
    updatePreferences,
    toggleDietaryPreference,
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
    resetDemoData,
    t,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
