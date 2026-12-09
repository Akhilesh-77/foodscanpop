import React, {useMemo, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {
  ArrowDownAZ,
  ArrowLeft,
  ArrowUpZA,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Database,
  Download,
  QrCode,
  ScanBarcode,
  Search,
  X,
} from 'lucide-react';
import {VERIFIED_UPC_CATALOG} from '../data/upcCatalog';
import {useApp} from '../context/AppContext';
import {formatMsg} from '../i18n/translations';
import {CatalogProductRecord} from '../types';
import {ProductQrModal} from '../components/ProductQrModal';

const PAGE_SIZE = 25;

function escapeCsvCell(value: string): string {
  const escaped = value.replace(/"/g, '""');
  return `"${escaped}"`;
}

export const UpcDirectoryPage: React.FC = () => {
  const {cachedProducts, t} = useApp();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [showAll, setShowAll] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);
  const [qrProduct, setQrProduct] = useState<CatalogProductRecord | null>(null);

  const allDirectoryItems = useMemo(() => {
    const map = new Map<string, CatalogProductRecord>();
    for (const item of VERIFIED_UPC_CATALOG) {
      map.set(item.barcode, item);
    }
    for (const item of Object.values(cachedProducts)) {
      if (item.verificationStatus === 'user_submitted' && !map.has(item.barcode)) {
        map.set(item.barcode, item);
      }
    }
    return Array.from(map.values());
  }, [cachedProducts]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? allDirectoryItems.filter(
          (item) =>
            item.name.toLowerCase().includes(q) || item.barcode.toLowerCase().includes(q),
        )
      : [...allDirectoryItems];

    list.sort((a, b) =>
      sortDir === 'asc'
        ? a.name.localeCompare(b.name)
        : b.name.localeCompare(a.name),
    );
    return list;
  }, [allDirectoryItems, query, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const visibleItems = useMemo(() => {
    if (showAll) return filteredItems;
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, safePage, showAll]);

  const copyText = async (text: string, feedbackMsg: string, singleCode?: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }

    if (singleCode) {
      setCopiedCode(singleCode);
      window.setTimeout(() => {
        setCopiedCode((cur) => (cur === singleCode ? null : cur));
      }, 1800);
    } else {
      setBulkFeedback(feedbackMsg);
      window.setTimeout(() => setBulkFeedback(null), 2600);
    }
  };

  const handleCopyAllUpcs = () => {
    const text = filteredItems.map((i) => i.barcode).join('\n');
    void copyText(text, `${t.copied} (${filteredItems.length})`);
  };

  const handleCopyNamesAndUpcs = () => {
    const text = filteredItems.map((i) => `${i.name} | ${i.barcode}`).join('\n');
    void copyText(text, `${t.copied} (${filteredItems.length})`);
  };

  const handleExportCsv = () => {
    const header = 'Product Name,UPC';
    const rows = filteredItems.map(
      (item) => `${escapeCsvCell(item.name)},${escapeCsvCell(item.barcode)}`,
    );
    const csvContent = `\uFEFF${[header, ...rows].join('\r\n')}`;
    const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'foodscan-upc-directory.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setBulkFeedback(`foodscan-upc-directory.csv (${filteredItems.length})`);
    window.setTimeout(() => setBulkFeedback(null), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/profile"
          className="inline-flex min-h-[38px] items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.back}</span>
        </Link>

        <Link
          to="/project-tools/data-explorer"
          className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-slate-800 bg-[#0D1117] px-3.5 py-2 text-xs font-semibold text-emerald-400 hover:border-emerald-500"
        >
          <Database className="h-4 w-4" />
          <span>{t.openDataExplorerTool}</span>
        </Link>
      </div>

      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
            {t.directorySubtitle} · {VERIFIED_UPC_CATALOG.length}
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            {t.directoryTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.directoryDesc}</p>
        </div>

        <Link
          to="/scan"
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 whitespace-nowrap"
        >
          <ScanBarcode className="h-4 w-4 shrink-0" />
          <span>{t.openScanner}</span>
        </Link>
      </header>

      {/* Search, Sort & Copy/Export Toolbar */}
      <section className="fs-card space-y-4 p-5">
        <div className="grid items-center gap-3 md:grid-cols-12">
          <div className="relative md:col-span-7">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={t.searchDirectoryPlaceholder}
              aria-label={t.searchDirectoryPlaceholder}
              className="fs-input min-h-[42px] w-full pl-10 pr-10 text-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setPage(1);
                }}
                aria-label={t.clearSearch}
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 md:col-span-5 md:justify-end">
            <button
              type="button"
              onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap cursor-pointer"
            >
              {sortDir === 'asc' ? (
                <>
                  <ArrowDownAZ className="h-4 w-4" />
                  <span>{t.sortAZ}</span>
                </>
              ) : (
                <>
                  <ArrowUpZA className="h-4 w-4" />
                  <span>{t.sortZA}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className={`inline-flex min-h-[40px] items-center rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                showAll
                  ? 'border-teal-600 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-100'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              {showAll ? t.paginate : `${t.showAll} (${filteredItems.length})`}
            </button>
          </div>
        </div>

        {/* Copy & Export Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <p className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
            {formatMsg(t.showingCount, {
              visible: visibleItems.length,
              total: filteredItems.length,
            })}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyAllUpcs}
              disabled={filteredItems.length === 0}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{t.copyAllUpcs}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyNamesAndUpcs}
              disabled={filteredItems.length === 0}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{t.copyNameUpc}</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredItems.length === 0}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600 whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t.exportCsv}</span>
            </button>
          </div>
        </div>

        {bulkFeedback && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <Check className="h-4 w-4 shrink-0" />
            <span>{bulkFeedback}</span>
          </div>
        )}
      </section>

      {/* Product Name | UPC | View QR Code */}
      {filteredItems.length === 0 ? (
        <div className="fs-card p-8 text-center">
          <p className="font-display text-lg font-bold">{t.noDirectoryMatches}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setQuery('')}
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
            >
              {t.clearSearch}
            </button>
            <button
              type="button"
              onClick={() => navigate(`/scan?upc=${encodeURIComponent(query.trim())}`)}
              className="min-h-[40px] rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 cursor-pointer"
            >
              {t.lookUpInScanner}
            </button>
          </div>
        </div>
      ) : (
        <section className="fs-card overflow-hidden">
          {/* Mobile View */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
            {visibleItems.map((item) => {
              const isCopied = copiedCode === item.barcode;
              return (
                <div key={item.barcode} className="space-y-2.5 p-4">
                  <div>
                    <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {item.name}
                    </p>
                    <p className="mt-0.5 font-mono-num text-xs font-medium text-teal-700 dark:text-teal-400">
                      UPC {item.barcode}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQrProduct(item)}
                      aria-label={`${t.viewQrCode} — ${item.name} (${item.barcode})`}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 cursor-pointer"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      <span>{t.viewQrCode}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void copyText(item.barcode, '', item.barcode)}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        isCopied
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>{t.copied}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>{t.copyUpc}</span>
                        </>
                      )}
                    </button>

                    <Link
                      to={`/scan?upc=${encodeURIComponent(item.barcode)}`}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <ScanBarcode className="h-3.5 w-3.5" />
                      <span>{t.scanAction}</span>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/70">
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t.colProductName}
                  </th>
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t.colUpc}
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t.colQrActions}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleItems.map((item) => {
                  const isCopied = copiedCode === item.barcode;
                  return (
                    <tr
                      key={item.barcode}
                      className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3 text-sm font-semibold text-slate-900 dark:text-white">
                        {item.name}
                      </td>
                      <td className="px-5 py-3 font-mono-num text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {item.barcode}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setQrProduct(item)}
                            aria-label={`${t.viewQrCode} — ${item.name} (${item.barcode})`}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 cursor-pointer"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            <span>{t.viewQrCode}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void copyText(item.barcode, '', item.barcode)}
                            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                              isCopied
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                            }`}
                          >
                            {isCopied ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>{t.copied}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                <span>{t.copyUpc}</span>
                              </>
                            )}
                          </button>

                          <Link
                            to={`/scan?upc=${encodeURIComponent(item.barcode)}`}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <ScanBarcode className="h-3.5 w-3.5" />
                            <span>{t.scanAction}</span>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          {!showAll && totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900/70">
              <p className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                {formatMsg(t.pageOf, {page: safePage, total: totalPages})}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>{t.prevPage}</span>
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                >
                  <span>{t.nextPage}</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {qrProduct && (
        <ProductQrModal product={qrProduct} onClose={() => setQrProduct(null)} />
      )}
    </div>
  );
};
