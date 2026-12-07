import React, {useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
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

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.round(diffMs / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString();
}

export const HistoryPage: React.FC = () => {
  const {
    getProduct,
    scanHistory,
    removeScanRecord,
    savedIds,
    toggleSavedProduct,
    comparisonHistory,
    receiptHistory,
  } = useApp();

  const [tab, setTab] = useState<HistoryTab>('scanned');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | ProductCategory>('All');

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
            Stored Locally · Offline Accessible
          </p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            My Food History
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="History sections"
          className="inline-flex flex-wrap rounded-xl border-[2.5px] border-[#141414] dark:border-[#4A455C] bg-white dark:bg-[#1D1B24] p-1 shadow-[3px_3px_0px_#141414]"
        >
          {(
            [
              {id: 'scanned', label: `Scanned (${scanHistory.length})`, icon: Clock},
              {id: 'saved', label: `Saved (${savedIds.length})`, icon: Bookmark},
              {id: 'compared', label: `Compared (${comparisonHistory.length})`, icon: ArrowLeftRight},
              {id: 'receipts', label: `Receipts (${receiptHistory.length})`, icon: ReceiptText},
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
                onClick={() => setTab(item.id)}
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
              placeholder="Filter history by product name, brand, or UPC..."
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
                {cat}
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
              <h2 className="mt-3 font-display text-xl font-extrabold">
                No scanned items found
              </h2>
              <p className="mt-1 text-xs text-[#141414]/70 dark:text-[#FAF7F0]/70">
                {scanHistory.length === 0
                  ? 'Scan a barcode or enter a UPC from the Directory to build your scan timeline.'
                  : 'Try clearing your search or category filter.'}
              </p>
              <Link
                to="/scan"
                className="pop-btn mt-4 inline-flex min-h-[44px] items-center gap-2 bg-[#FFE600] px-5 py-2 text-xs font-extrabold text-[#141414]"
              >
                <ScanBarcode className="h-4 w-4" />
                <span>Go to Scanner</span>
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
                          {prod.brand} · UPC {prod.barcode} · {formatRelativeTime(rec.scannedAt)}
                        </p>
                        <h2 className="truncate font-display text-lg font-extrabold hover:underline">
                          {prod.name}
                        </h2>
                        <p className="font-mono-num text-xs font-bold">
                          {prod.per100.calories !== null ? `${prod.per100.calories} kcal` : 'kcal N/A'} ·{' '}
                          {prod.per100.sugar !== null
                            ? `${prod.per100.sugar}g sugar/100${prod.unitType}`
                            : 'Sugar N/A'}
                        </p>
                      </div>
                    </Link>

                    <div className="flex items-center gap-2">
                      <Link
                        to={`/compare?a=${encodeURIComponent(prod.barcode)}`}
                        className="pop-btn inline-flex min-h-[40px] items-center bg-[#FAF7F0] dark:bg-[#272433] px-3 py-1.5 text-xs font-bold whitespace-nowrap"
                      >
                        Compare
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeScanRecord(rec.id)}
                        aria-label={`Remove ${prod.name} from scan history`}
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
              <h2 className="mt-3 font-display text-xl font-extrabold">
                No saved favourites yet
              </h2>
              <p className="mt-1 text-xs text-[#141414]/70 dark:text-[#FAF7F0]/70">
                Tap &ldquo;Save Item&rdquo; on any product details page to bookmark it for offline viewing.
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
                        {prod.brand} · UPC {prod.barcode}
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
                        Open Details
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggleSavedProduct(prod.barcode)}
                        aria-label={`Remove ${prod.name} from saved favourites`}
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
              <h2 className="mt-3 font-display text-xl font-extrabold">
                No comparisons recorded yet
              </h2>
              <p className="mt-1 text-xs text-[#141414]/70 dark:text-[#FAF7F0]/70">
                Compare any two products side-by-side and your recent matchups will be saved here.
              </p>
              <Link
                to="/compare"
                className="pop-btn mt-4 inline-flex min-h-[44px] items-center gap-2 bg-[#38E59D] px-5 py-2 text-xs font-extrabold text-[#141414]"
              >
                <ArrowLeftRight className="h-4 w-4" />
                <span>Start a Comparison</span>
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
                        Compared {formatRelativeTime(cmp.comparedAt)}
                      </p>
                      <p className="mt-1 font-display text-base font-extrabold">
                        {prodA.name} <span className="text-[#FF4D94]">vs</span> {prodB.name}
                      </p>
                    </div>
                    <span className="pop-btn shrink-0 bg-[#FFE600] px-3 py-1.5 text-xs font-extrabold text-[#141414]">
                      Re-open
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
              <h2 className="mt-3 font-display text-xl font-extrabold">
                No analyzed receipts yet
              </h2>
              <p className="mt-1 text-xs text-[#141414]/70 dark:text-[#FAF7F0]/70">
                Try the Receipt Scanner with a sample receipt to save basket summaries here.
              </p>
              <Link
                to="/receipt"
                className="pop-btn mt-4 inline-flex min-h-[44px] items-center gap-2 bg-[#FF4D94] px-5 py-2 text-xs font-extrabold text-[#141414]"
              >
                <ReceiptText className="h-4 w-4" />
                <span>Open Receipt Scanner</span>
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
                      {rcpt.dateLabel} · {rcpt.items.length} line items · Simulated OCR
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
