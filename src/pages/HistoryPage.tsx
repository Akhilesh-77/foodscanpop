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
import {HealthScoreInline} from '../components/HealthScoreCard';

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
          <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
            {t.historySubtitle}
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            {t.historyTitle}
          </h1>
        </div>

        <div
          role="tablist"
          aria-label={t.historyTitle}
          className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900"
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
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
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
        <div className="fs-card space-y-3 p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.filterHistoryPlaceholder}
              className="fs-input min-h-[42px] w-full pl-10 pr-4 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[34px] rounded-lg border px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  category === cat
                    ? 'border-teal-600 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-100'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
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
            <div className="fs-card p-8 text-center">
              <ScanBarcode className="mx-auto h-8 w-8 text-teal-700 dark:text-teal-400" />
              <h2 className="mt-3 font-display text-lg font-bold">{t.noScansTitle}</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t.noScansDesc}</p>
              <Link
                to="/scan"
                className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-teal-700 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600"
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
                    className="fs-card flex flex-wrap items-center justify-between gap-4 p-4"
                  >
                    <Link
                      to={`/product/${encodeURIComponent(prod.barcode)}`}
                      className="flex min-w-0 flex-1 items-center gap-3.5"
                    >
                      <ProductVisual product={prod} className="h-16 w-20 shrink-0 rounded-xl" />
                      <div className="min-w-0 space-y-1">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {prod.brand} · <span className="font-mono-num">{prod.barcode}</span> ·{' '}
                          {formatRelativeTime(rec.scannedAt)}
                        </p>
                        <h2 className="truncate font-display text-base font-bold text-slate-900 hover:text-teal-700 hover:underline dark:text-white dark:hover:text-teal-300">
                          {prod.name}
                        </h2>
                        <HealthScoreInline product={prod} />
                      </div>
                    </Link>

                    <div className="flex items-center gap-2">
                      <Link
                        to={`/compare?a=${encodeURIComponent(prod.barcode)}`}
                        className="inline-flex min-h-[38px] items-center rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
                      >
                        {t.navCompare}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeScanRecord(rec.id)}
                        aria-label={t.clear}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 cursor-pointer"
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
            <div className="fs-card p-8 text-center">
              <Bookmark className="mx-auto h-8 w-8 text-teal-700 dark:text-teal-400" />
              <h2 className="mt-3 font-display text-lg font-bold">{t.noSavedTitle}</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t.noSavedDesc}</p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSaved.map((id) => {
                const prod = getProduct(id);
                if (!prod) return null;
                return (
                  <div key={prod.barcode} className="fs-card flex flex-col justify-between p-4">
                    <Link to={`/product/${encodeURIComponent(prod.barcode)}`}>
                      <ProductVisual product={prod} className="aspect-[4/3] w-full rounded-xl" />
                      <p className="mt-3 font-mono-num text-xs text-slate-500 dark:text-slate-400">
                        {prod.brand} · {prod.barcode}
                      </p>
                      <h2 className="mt-0.5 font-display text-base font-bold text-slate-900 hover:text-teal-700 hover:underline dark:text-white">
                        {prod.name}
                      </h2>
                      <div className="mt-2">
                        <HealthScoreInline product={prod} showBar />
                      </div>
                    </Link>
                    <div className="mt-4 flex items-center justify-between gap-2">
                      <Link
                        to={`/product/${encodeURIComponent(prod.barcode)}`}
                        className="flex min-h-[38px] flex-1 items-center justify-center rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600"
                      >
                        {t.openDetails}
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggleSavedProduct(prod.barcode)}
                        aria-label={t.savedItem}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300 cursor-pointer"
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
            <div className="fs-card p-8 text-center">
              <ArrowLeftRight className="mx-auto h-8 w-8 text-teal-700 dark:text-teal-400" />
              <h2 className="mt-3 font-display text-lg font-bold">{t.noComparedTitle}</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {t.noComparedDesc}
              </p>
              <Link
                to="/compare"
                className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-teal-700 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600"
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
                    className="fs-card flex items-center justify-between gap-4 p-4 transition-colors hover:border-teal-500/60"
                  >
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {formatRelativeTime(cmp.comparedAt)}
                      </p>
                      <p className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">
                        {prodA.name}{' '}
                        <span className="text-teal-700 dark:text-teal-400">{t.versusLabel}</span>{' '}
                        {prodB.name}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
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
            <div className="fs-card p-8 text-center">
              <ReceiptText className="mx-auto h-8 w-8 text-teal-700 dark:text-teal-400" />
              <h2 className="mt-3 font-display text-lg font-bold">{t.noReceiptsTitle}</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {t.noReceiptsDesc}
              </p>
              <Link
                to="/receipt"
                className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-teal-700 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600"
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
                  className="fs-card flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {rcpt.dateLabel} · {rcpt.items.length}
                    </p>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {rcpt.storeName}
                    </h2>
                  </div>
                  <span className="font-mono-num text-base font-bold text-slate-900 dark:text-white">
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
