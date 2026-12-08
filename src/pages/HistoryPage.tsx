import React, {useEffect, useMemo, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {
  ArrowLeftRight,
  Bookmark,
  Clock,
  ReceiptText,
  ScanBarcode,
  Search,
  Trash2,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatMsg} from '../i18n/translations';
import {ProductCategory} from '../types';
import {ProductVisual} from '../components/ProductVisual';

type HistoryTab = 'scanned' | 'saved' | 'compared' | 'receipts';

const CATEGORIES: ('All' | ProductCategory)[] = [
  'All',
  'Cereals',
  'Beverages',
  'Snacks',
  'Dairy & Yogurt',
  'Instant Meals',
];

export const HistoryPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    getProduct,
    scanHistory,
    removeScanRecord,
    savedIds,
    toggleSavedProduct,
    comparisonHistory,
    receiptHistory,
    t,
  } = useApp();

  const initialTab = (searchParams.get('tab') as HistoryTab | null) || 'scanned';
  const validInitialTab: HistoryTab = ['scanned', 'saved', 'compared', 'receipts'].includes(
    initialTab,
  )
    ? initialTab
    : 'scanned';

  const [tab, setTab] = useState<HistoryTab>(validInitialTab);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | ProductCategory>('All');

  useEffect(() => {
    const paramTab = searchParams.get('tab') as HistoryTab | null;
    if (paramTab && ['scanned', 'saved', 'compared', 'receipts'].includes(paramTab)) {
      setTab(paramTab);
    }
  }, [searchParams]);

  const handleTabChange = (next: HistoryTab) => {
    setTab(next);
    setSearchParams({tab: next}, {replace: true});
  };

  const formatRelativeTime = (iso: string): string => {
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.max(1, Math.round(diffMs / 60000));
    if (mins < 60) return formatMsg(t.minsAgo, {n: mins});
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return formatMsg(t.hrsAgo, {n: hrs});
    return new Date(iso).toLocaleDateString();
  };

  const matchesFilter = (productId: string) => {
    const prod = getProduct(productId);
    if (!prod) return false;
    if (category !== 'All' && prod.category !== category) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      prod.name.toLowerCase().includes(q) ||
      prod.brand.toLowerCase().includes(q) ||
      prod.barcode.includes(q) ||
      prod.category.toLowerCase().includes(q)
    );
  };

  const filteredScans = useMemo(
    () => scanHistory.filter((rec) => matchesFilter(rec.productId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scanHistory, query, category],
  );

  const filteredSaved = useMemo(
    () => savedIds.filter((id) => matchesFilter(id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [savedIds, query, category],
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[#8B5CF6] dark:text-[#C4B5FD]">
            {t.historySubtitle}
          </p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            {t.historyTitle}
          </h1>
        </div>

        <div
          role="tablist"
          aria-label={t.historyTitle}
          className="inline-flex flex-wrap rounded-xl border-[2.5px] border-[#141414] dark:border-[#4A455C] bg-white dark:bg-[#1D1B24] p-1 shadow-[3px_3px_0px_#141414]"
        >
          {(
            [
              {id: 'scanned', label: `${t.tabScanned} (${scanHistory.length})`, icon: Clock},
              {id: 'saved', label: `${t.tabSaved} (${savedIds.length})`, icon: Bookmark},
              {
                id: 'compared',
                label: `${t.tabCompared} (${comparisonHistory.length})`,
                icon: ArrowLeftRight,
              },
              {
                id: 'receipts',
                label: `${t.tabReceipts} (${receiptHistory.length})`,
                icon: ReceiptText,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleTabChange(item.id)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-2 border-[#141414] bg-[#FFE600] text-[#141414]'
                    : 'text-[#141414]/75 dark:text-[#FAF7F0]/75'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {(tab === 'scanned' || tab === 'saved') && (
        <div className="pop-card-alt space-y-3 bg-white dark:bg-[#1D1B24] p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#141414]/60 dark:text-[#FAF7F0]/60" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.filterHistoryPlaceholder}
              className="pop-input min-h-[44px] w-full bg-[#FAF7F0] dark:bg-[#272433] pl-10 pr-4 text-sm font-semibold text-[#141414] dark:text-[#FAF7F0]"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[36px] rounded-lg border-2 border-[#141414] dark:border-[#4A455C] px-3 py-1 text-xs font-bold whitespace-nowrap cursor-pointer ${
                  category === cat
                    ? 'bg-[#38E59D] text-[#141414]'
                    : 'bg-[#FAF7F0] dark:bg-[#272433]'
                }`}
              >
                {cat === 'All' ? t.categoryAll : t.categories[cat]}
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === 'scanned' && (
        <>
          {filteredScans.length === 0 ? (
            <div className="pop-card-alt bg-white dark:bg-[#1D1B24] p-8 text-center">
              <ScanBarcode className="mx-auto h-9 w-9 text-[#8B5CF6]" />
              <h2 className="mt-3 font-display text-xl font-extrabold">{t.noScansTitle}</h2>
              <p className="mt-1 text-xs text-[#141414]/70 dark:text-[#FAF7F0]/70">
                {t.noScansDesc}
              </p>
              <Link
                to="/scan"
                className="pop-btn mt-4 inline-flex min-h-[44px] items-center gap-2 bg-[#FFE600] px-5 py-2 text-xs font-extrabold text-[#141414]"
              >
                <ScanBarcode className="h-4 w-4" />
                <span>{t.goToScanner}</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredScans.map((rec) => {
                const prod = getProduct(rec.productId);
                if (!prod) return null;
                return (
                  <div
                    key={rec.id}
                    className="pop-card-alt flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-[#1D1B24] p-4"
                  >
                    <Link
                      to={`/product/${encodeURIComponent(prod.barcode)}`}
                      className="flex min-w-0 flex-1 items-center gap-3.5"
                    >
                      <ProductVisual
                        product={prod}
                        className="h-16 w-20 shrink-0 rounded-lg"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#141414]/60 dark:text-[#FAF7F0]/60">
                          {prod.brand} · {prod.barcode} · {formatRelativeTime(rec.scannedAt)}
                        </p>
                        <h2 className="truncate font-display text-lg font-extrabold hover:underline">
                          {prod.name}
                        </h2>
                        <p className="font-mono-num text-xs font-bold">
                          {prod.per100.calories !== null
                            ? `${prod.per100.calories} kcal`
                            : t.notListed}{' '}
                          ·{' '}
                          {prod.per100.sugar !== null
                            ? `${prod.per100.sugar}g ${t.sugar}`
                            : t.notListed}
                        </p>
                      </div>
                    </Link>

                    <div className="flex items-center gap-2">
                      <Link
                        to={`/compare?a=${encodeURIComponent(prod.barcode)}`}
                        className="pop-btn inline-flex min-h-[40px] items-center bg-[#FAF7F0] dark:bg-[#272433] px-3 py-1.5 text-xs font-bold whitespace-nowrap"
                      >
                        {t.navCompare}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeScanRecord(rec.id)}
                        aria-label={t.clear}
                        className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#141414] dark:border-[#4A455C] bg-[#FFD0E3] text-[#141414] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'saved' && (
        <>
          {filteredSaved.length === 0 ? (
            <div className="pop-card-alt bg-white dark:bg-[#1D1B24] p-8 text-center">
              <Bookmark className="mx-auto h-9 w-9 text-[#FF4D94]" />
              <h2 className="mt-3 font-display text-xl font-extrabold">{t.noSavedTitle}</h2>
              <p className="mt-1 text-xs text-[#141414]/70 dark:text-[#FAF7F0]/70">
                {t.noSavedDesc}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSaved.map((id) => {
                const prod = getProduct(id);
                if (!prod) return null;
                return (
                  <div
                    key={prod.barcode}
                    className="pop-card-alt flex flex-col justify-between bg-white dark:bg-[#1D1B24] p-4"
                  >
                    <Link to={`/product/${encodeURIComponent(prod.barcode)}`}>
                      <ProductVisual
                        product={prod}
                        className="aspect-[4/3] w-full rounded-[12px]"
                      />
                      <p className="mt-3 font-mono-num text-xs font-semibold text-[#141414]/60 dark:text-[#FAF7F0]/60">
                        {prod.brand} · {prod.barcode}
                      </p>
                      <h2 className="mt-0.5 font-display text-lg font-extrabold hover:underline">
                        {prod.name}
                      </h2>
                    </Link>
                    <div className="mt-4 flex items-center justify-between gap-2">
                      <Link
                        to={`/product/${encodeURIComponent(prod.barcode)}`}
                        className="pop-btn flex min-h-[40px] flex-1 items-center justify-center bg-[#FFE600] px-3 py-1.5 text-xs font-extrabold text-[#141414]"
                      >
                        {t.openDetails}
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggleSavedProduct(prod.barcode)}
                        aria-label={t.savedItem}
                        className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#141414] bg-[#FF4D94] text-[#141414] cursor-pointer"
                      >
                        <Bookmark className="h-4 w-4 fill-current" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'compared' && (
        <>
          {comparisonHistory.length === 0 ? (
            <div className="pop-card-alt bg-white dark:bg-[#1D1B24] p-8 text-center">
              <ArrowLeftRight className="mx-auto h-9 w-9 text-[#38E59D]" />
              <h2 className="mt-3 font-display text-xl font-extrabold">{t.noComparedTitle}</h2>
              <p className="mt-1 text-xs text-[#141414]/70 dark:text-[#FAF7F0]/70">
                {t.noComparedDesc}
              </p>
              <Link
                to="/compare"
                className="pop-btn mt-4 inline-flex min-h-[44px] items-center gap-2 bg-[#38E59D] px-5 py-2 text-xs font-extrabold text-[#141414]"
              >
                <ArrowLeftRight className="h-4 w-4" />
                <span>{t.startComparison}</span>
              </Link>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {comparisonHistory.map((cmp) => {
                const prodA = getProduct(cmp.productAId);
                const prodB = getProduct(cmp.productBId);
                if (!prodA || !prodB) return null;
                return (
                  <Link
                    key={cmp.id}
                    to={`/compare?a=${encodeURIComponent(prodA.barcode)}&b=${encodeURIComponent(prodB.barcode)}`}
                    className="pop-card-alt flex items-center justify-between gap-4 bg-white dark:bg-[#1D1B24] p-4 transition-transform hover:-translate-y-0.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#141414]/60 dark:text-[#FAF7F0]/60">
                        {formatRelativeTime(cmp.comparedAt)}
                      </p>
                      <p className="mt-1 font-display text-base font-extrabold">
                        {prodA.name} <span className="text-[#FF4D94]">vs</span> {prodB.name}
                      </p>
                    </div>
                    <span className="pop-btn shrink-0 bg-[#FFE600] px-3 py-1.5 text-xs font-extrabold text-[#141414]">
                      {t.reopen}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'receipts' && (
        <>
          {receiptHistory.length === 0 ? (
            <div className="pop-card-alt bg-white dark:bg-[#1D1B24] p-8 text-center">
              <ReceiptText className="mx-auto h-9 w-9 text-[#FF4D94]" />
              <h2 className="mt-3 font-display text-xl font-extrabold">{t.noReceiptsTitle}</h2>
              <p className="mt-1 text-xs text-[#141414]/70 dark:text-[#FAF7F0]/70">
                {t.noReceiptsDesc}
              </p>
              <Link
                to="/receipt"
                className="pop-btn mt-4 inline-flex min-h-[44px] items-center gap-2 bg-[#FF4D94] px-5 py-2 text-xs font-extrabold text-[#141414]"
              >
                <ReceiptText className="h-4 w-4" />
                <span>{t.openReceiptScanner}</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {receiptHistory.map((rcpt) => (
                <div
                  key={rcpt.id}
                  className="pop-card-alt flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#1D1B24] p-4"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#141414]/60 dark:text-[#FAF7F0]/60">
                      {rcpt.dateLabel} · {rcpt.items.length}
                    </p>
                    <h2 className="font-display text-lg font-extrabold">{rcpt.storeName}</h2>
                  </div>
                  <span className="font-mono-num text-lg font-extrabold">
                    ${rcpt.totalUsd.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
