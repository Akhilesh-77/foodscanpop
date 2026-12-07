import React, {useMemo, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {
  ArrowDownAZ,
  ArrowUpZA,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  QrCode,
  ScanBarcode,
  Search,
  X,
} from 'lucide-react';
import {VERIFIED_UPC_CATALOG} from '../data/upcCatalog';
import {useApp} from '../context/AppContext';
import {CatalogProductRecord} from '../types';
import {ProductQrModal} from '../components/ProductQrModal';

const PAGE_SIZE = 25;

function escapeCsvCell(value: string): string {
  const escaped = value.replace(/"/g, '""');
  return `"${escaped}"`;
}

export const UpcDirectoryPage: React.FC = () => {
  const {cachedProducts} = useApp();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [showAll, setShowAll] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);
  const [qrProduct, setQrProduct] = useState<CatalogProductRecord | null>(null);

  // Combine the 120 verified Open Food Facts catalog records + any user-submitted items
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
    void copyText(text, `Copied ${filteredItems.length} UPC codes to clipboard.`);
  };

  const handleCopyNamesAndUpcs = () => {
    const text = filteredItems.map((i) => `${i.name} | ${i.barcode}`).join('\n');
    void copyText(text, `Copied ${filteredItems.length} product names with UPC codes.`);
  };

  const handleExportCsv = () => {
    const header = 'Product Name,UPC';
    const rows = filteredItems.map(
      (item) => `${escapeCsvCell(item.name)},${escapeCsvCell(item.barcode)}`,
    );
    // Include UTF-8 BOM so Excel opens cleanly and respects quoted barcode strings
    const csvContent = `\uFEFF${[header, ...rows].join('\r\n')}`;
    const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'foodscan-pop-upc-directory.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setBulkFeedback(`Exported ${filteredItems.length} records to foodscan-pop-upc-directory.csv.`);
    window.setTimeout(() => setBulkFeedback(null), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[#8B5CF6] dark:text-[#C4B5FD]">
            Module B · {VERIFIED_UPC_CATALOG.length} Verified Open Food Facts Records · Offline Ready
          </p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            UPC Product Directory
          </h1>
          <p className="mt-1 text-sm text-[#141414]/75 dark:text-[#FAF7F0]/75">
            Clean catalogue of real retail packaged-food names and exact UPC/EAN strings (leading zeros preserved). Generate a scannable QR code for any product&apos;s UPC, copy codes, or open directly in the Product Scanner.
          </p>
        </div>

        <Link
          to="/scan"
          className="pop-btn inline-flex min-h-[46px] items-center gap-2 bg-[#FFE600] px-5 py-2 text-sm font-extrabold text-[#141414] whitespace-nowrap"
        >
          <ScanBarcode className="h-4 w-4 shrink-0" />
          <span>Open Scanner</span>
        </Link>
      </header>

      {/* Search, Sort & Bulk Copy/Export Toolbar */}
      <section className="pop-card bg-white dark:bg-[#1D1B24] p-5 space-y-4">
        <div className="grid gap-3 md:grid-cols-12 items-center">
          <div className="relative md:col-span-7">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#141414]/60 dark:text-[#FAF7F0]/60" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search by product name or UPC barcode..."
              aria-label="Search UPC product directory"
              className="pop-input min-h-[46px] w-full bg-[#FAF7F0] dark:bg-[#272433] pl-10 pr-10 text-sm font-semibold text-[#141414] dark:text-[#FAF7F0]"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setPage(1);
                }}
                aria-label="Clear directory search"
                className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg hover:bg-black/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 md:col-span-5 md:justify-end">
            <button
              type="button"
              onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
              className="pop-btn inline-flex min-h-[44px] items-center gap-2 bg-[#FAF7F0] dark:bg-[#272433] px-3.5 py-2 text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              {sortDir === 'asc' ? (
                <>
                  <ArrowDownAZ className="h-4 w-4" />
                  <span>Sort A–Z</span>
                </>
              ) : (
                <>
                  <ArrowUpZA className="h-4 w-4" />
                  <span>Sort Z–A</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className={`pop-btn inline-flex min-h-[44px] items-center px-3.5 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                showAll ? 'bg-[#38E59D] text-[#141414]' : 'bg-[#FAF7F0] dark:bg-[#272433]'
              }`}
            >
              {showAll ? 'Paginate (25/page)' : `Show All (${filteredItems.length})`}
            </button>
          </div>
        </div>

        {/* Copy & Export Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-[#141414]/10 dark:border-white/10 pt-4">
          <p className="font-mono-num text-xs font-bold text-[#141414]/70 dark:text-[#FAF7F0]/70">
            Showing {visibleItems.length} of {filteredItems.length} products
            {query ? ` matching "${query}"` : ''}
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopyAllUpcs}
              disabled={filteredItems.length === 0}
              className="pop-btn inline-flex min-h-[42px] items-center gap-1.5 bg-[#FFE600] px-3.5 py-1.5 text-xs font-extrabold text-[#141414] disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy All UPCs</span>
            </button>

            <button
              type="button"
              onClick={handleCopyNamesAndUpcs}
              disabled={filteredItems.length === 0}
              className="pop-btn inline-flex min-h-[42px] items-center gap-1.5 bg-[#38E59D] px-3.5 py-1.5 text-xs font-extrabold text-[#141414] disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy Name + UPC</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredItems.length === 0}
              className="pop-btn inline-flex min-h-[42px] items-center gap-1.5 bg-[#FF4D94] px-3.5 py-1.5 text-xs font-extrabold text-[#141414] disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {bulkFeedback && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 rounded-xl border-2 border-[#141414] bg-[#C7F9E2] px-3.5 py-2.5 text-xs font-extrabold text-[#141414]"
          >
            <Check className="h-4 w-4 shrink-0" />
            <span>{bulkFeedback}</span>
          </div>
        )}
      </section>

      {/* Clean Product Name | UPC Table (strictly no nutrition/ingredients clutter) */}
      {filteredItems.length === 0 ? (
        <div className="pop-card-alt bg-white dark:bg-[#1D1B24] p-8 text-center">
          <p className="font-display text-xl font-extrabold">No matching UPC records</p>
          <p className="mt-1 text-xs text-[#141414]/70 dark:text-[#FAF7F0]/70">
            Clear your search to browse all {allDirectoryItems.length} packaged-food records, or look up a new barcode live in the Product Scanner.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setQuery('')}
              className="pop-btn min-h-[44px] bg-[#FFE600] px-4 py-2 text-xs font-extrabold text-[#141414] cursor-pointer"
            >
              Clear Search
            </button>
            <button
              type="button"
              onClick={() => navigate(`/scan?upc=${encodeURIComponent(query.trim())}`)}
              className="pop-btn min-h-[44px] bg-[#38E59D] px-4 py-2 text-xs font-extrabold text-[#141414] cursor-pointer"
            >
              Look Up in Scanner
            </button>
          </div>
        </div>
      ) : (
        <section className="pop-card overflow-hidden bg-white dark:bg-[#1D1B24]">
          {/* Mobile View: Every Product Name, UPC, and View QR Code button immediately visible */}
          <div className="divide-y-2 divide-[#141414]/15 dark:divide-white/10 md:hidden">
            {visibleItems.map((item) => {
              const isCopied = copiedCode === item.barcode;
              return (
                <div key={item.barcode} className="p-4 space-y-2.5">
                  <div>
                    <p className="font-display text-sm font-extrabold leading-snug">
                      {item.name}
                    </p>
                    <p className="mt-0.5 font-mono-num text-xs font-bold tracking-wide text-[#8B5CF6] dark:text-[#C4B5FD]">
                      UPC {item.barcode}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQrProduct(item)}
                      aria-label={`View QR code for ${item.name} (UPC ${item.barcode})`}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border-2 border-[#141414] bg-[#FFE600] px-3 py-1.5 text-xs font-extrabold text-[#141414] cursor-pointer"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      <span>View QR Code</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void copyText(item.barcode, '', item.barcode)}
                      aria-label={`Copy UPC ${item.barcode} for ${item.name}`}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border-2 border-[#141414] dark:border-[#4A455C] px-3 py-1.5 text-xs font-bold cursor-pointer ${
                        isCopied
                          ? 'bg-[#38E59D] text-[#141414]'
                          : 'bg-[#FAF7F0] dark:bg-[#272433]'
                      }`}
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy UPC</span>
                        </>
                      )}
                    </button>

                    <Link
                      to={`/scan?upc=${encodeURIComponent(item.barcode)}`}
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border-2 border-[#141414] dark:border-[#4A455C] bg-[#8B5CF6] px-3 py-1.5 text-xs font-bold text-white"
                    >
                      <ScanBarcode className="h-3.5 w-3.5" />
                      <span>Scan</span>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View: Product Name | UPC | View QR Code & Actions */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b-[2.5px] border-[#141414] dark:border-[#3E3A4D] bg-[#FFE600] text-[#141414]">
                  <th className="px-4 py-3.5 font-display text-sm font-extrabold sm:px-5">
                    Product Name
                  </th>
                  <th className="px-4 py-3.5 font-display text-sm font-extrabold sm:px-5">
                    UPC
                  </th>
                  <th className="px-4 py-3.5 text-right font-display text-sm font-extrabold sm:px-5">
                    QR &amp; Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-[#141414]/10 dark:divide-white/10">
                {visibleItems.map((item) => {
                  const isCopied = copiedCode === item.barcode;
                  return (
                    <tr
                      key={item.barcode}
                      className="transition-colors hover:bg-[#FAF7F0] dark:hover:bg-[#272433]"
                    >
                      <td className="px-4 py-3 text-sm font-bold sm:px-5">
                        {item.name}
                      </td>
                      <td className="px-4 py-3 font-mono-num text-sm font-bold tracking-wide whitespace-nowrap sm:px-5">
                        {item.barcode}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap sm:px-5">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setQrProduct(item)}
                            aria-label={`View QR code for ${item.name} (UPC ${item.barcode})`}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border-2 border-[#141414] bg-[#FFE600] px-3 py-1 text-xs font-extrabold text-[#141414] transition-transform hover:-translate-y-0.5 cursor-pointer"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            <span>View QR Code</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void copyText(item.barcode, '', item.barcode)
                            }
                            aria-label={`Copy UPC ${item.barcode} for ${item.name}`}
                            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border-2 border-[#141414] dark:border-[#4A455C] px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                              isCopied
                                ? 'bg-[#38E59D] text-[#141414]'
                                : 'bg-[#FAF7F0] dark:bg-[#272433] hover:bg-[#38E59D]/40'
                            }`}
                          >
                            {isCopied ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                <span>Copy UPC</span>
                              </>
                            )}
                          </button>

                          <Link
                            to={`/scan?upc=${encodeURIComponent(item.barcode)}`}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border-2 border-[#141414] dark:border-[#4A455C] bg-[#8B5CF6] px-3 py-1 text-xs font-bold text-white hover:opacity-90"
                          >
                            <ScanBarcode className="h-3.5 w-3.5" />
                            <span>Scan</span>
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
            <div className="flex flex-wrap items-center justify-between gap-3 border-t-[2.5px] border-[#141414]/15 dark:border-white/10 bg-[#FAF7F0] dark:bg-[#272433] px-5 py-3.5">
              <p className="font-mono-num text-xs font-bold">
                Page {safePage} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="pop-btn inline-flex min-h-[40px] items-center gap-1 bg-white dark:bg-[#1D1B24] px-3 py-1.5 text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="pop-btn inline-flex min-h-[40px] items-center gap-1 bg-white dark:bg-[#1D1B24] px-3 py-1.5 text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  <span>Next</span>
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
