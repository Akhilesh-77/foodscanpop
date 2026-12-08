import React, {useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  Database,
  Eye,
  FileJson,
  HardDrive,
  QrCode,
  Search,
  Table2,
  X,
} from 'lucide-react';
import {STORAGE_KEYS, useApp} from '../context/AppContext';
import {VERIFIED_UPC_CATALOG} from '../data/upcCatalog';
import {buildProductQrUrl} from '../utils/productQr';

type CollectionKey =
  | 'verified_products'
  | 'upc_qr_mappings'
  | 'cached_and_user_products'
  | 'scan_history'
  | 'saved_products'
  | 'comparison_history'
  | 'user_preferences';

type ViewMode = 'table' | 'json' | 'schema';

interface SchemaField {
  field: string;
  type: string;
  key?: string;
  notes: string;
}

interface CollectionDef {
  id: CollectionKey;
  storageSource: string;
  storageKey?: string;
  columns: string[];
  schema: SchemaField[];
  records: Record<string, unknown>[];
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function cellPreview(val: unknown): string {
  if (val === null || val === undefined) return 'null';
  if (typeof val === 'string') return val.length > 52 ? `${val.slice(0, 52)}…` : val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (Array.isArray(val)) return `[${val.length} items]`;
  return JSON.stringify(val).slice(0, 52);
}

export const DataExplorerPage: React.FC = () => {
  const {
    preferences,
    cachedProducts,
    scanHistory,
    savedIds,
    loggedTodayIds,
    comparisonHistory,
    receiptHistory,
    getProduct,
    t,
  } = useApp();

  const [selectedCollection, setSelectedCollection] = useState<CollectionKey>('verified_products');
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [query, setQuery] = useState('');
  const [copiedJson, setCopiedJson] = useState(false);
  const [inspectedRecord, setInspectedRecord] = useState<Record<string, unknown> | null>(null);

  const storageBytes = useMemo(() => {
    let total = 0;
    try {
      for (const key of Object.values(STORAGE_KEYS)) {
        const raw = localStorage.getItem(key);
        if (raw) {
          total += new Blob([key, raw]).size;
        }
      }
    } catch {
      // ignore
    }
    return total;
  }, [preferences, cachedProducts, scanHistory, savedIds, loggedTodayIds, comparisonHistory, receiptHistory]);

  const collections: CollectionDef[] = useMemo(() => {
    const verifiedRecords = VERIFIED_UPC_CATALOG.map((p) => ({
      barcode: p.barcode,
      name: p.name,
      brand: p.brand,
      category: p.category,
      unitType: p.unitType,
      calories: p.per100.calories,
      sugar: p.per100.sugar,
      protein: p.per100.protein,
      salt: p.per100.salt,
      dataSource: p.dataSource,
    }));

    const qrMappingRecords = VERIFIED_UPC_CATALOG.map((p) => ({
      barcode: p.barcode,
      productName: p.name,
      brand: p.brand,
      qrPayload: buildProductQrUrl(p.barcode),
      route: `/product/${p.barcode}`,
    }));

    const cachedRecords = Object.values(cachedProducts).map((p) => ({
      barcode: p.barcode,
      name: p.name,
      brand: p.brand,
      category: p.category,
      dataSource: p.dataSource,
      verificationStatus: p.verificationStatus,
    }));

    const scanRecords = scanHistory.map((s) => ({
      id: s.id,
      barcode: s.barcode,
      productName: s.productName,
      method: s.method,
      scannedAt: s.scannedAt,
    }));

    const savedRecords = savedIds.map((id) => {
      const prod = getProduct(id);
      return {
        productId: id,
        barcode: prod?.barcode ?? id,
        name: prod?.name ?? 'Unknown',
        brand: prod?.brand ?? '—',
        category: prod?.category ?? '—',
      };
    });

    const comparisonRecords = comparisonHistory.map((c) => {
      const prodA = getProduct(c.productAId);
      const prodB = getProduct(c.productBId);
      return {
        id: c.id,
        productAId: c.productAId,
        productAName: prodA?.name ?? c.productAId,
        productBId: c.productBId,
        productBName: prodB?.name ?? c.productBId,
        comparedAt: c.comparedAt,
      };
    });

    const prefRecords = [
      {
        storageKey: STORAGE_KEYS.PREFS,
        displayName: preferences.displayName,
        language: preferences.language,
        theme: preferences.theme,
        dietaryPreferences: preferences.dietaryPreferences,
        largeText: preferences.largeText,
        reducedMotion: preferences.reducedMotion,
        highContrast: preferences.highContrast,
        loggedTodayCount: loggedTodayIds.length,
        receiptsCount: receiptHistory.length,
      },
    ];

    return [
      {
        id: 'verified_products',
        storageSource: 'Bundled Open Food Facts JSON (Read-Only)',
        columns: ['barcode', 'name', 'brand', 'category', 'calories', 'sugar'],
        schema: [
          {field: 'barcode', type: 'string', key: 'PRIMARY', notes: 'Exact GS1 UPC/EAN string with leading zeros'},
          {field: 'name', type: 'string', notes: 'Original retail product name'},
          {field: 'brand', type: 'string', notes: 'Manufacturer or brand label'},
          {field: 'category', type: 'ProductCategory', notes: 'Normalized category'},
          {field: 'unitType', type: 'g | ml', notes: 'Solid or liquid nutrition unit'},
          {field: 'calories', type: 'number | null', notes: 'Calories per 100g/ml'},
          {field: 'sugar', type: 'number | null', notes: 'Sugar (g) per 100g/ml'},
          {field: 'protein', type: 'number | null', notes: 'Protein (g) per 100g/ml'},
          {field: 'salt', type: 'number | null', notes: 'Salt (g) per 100g/ml'},
          {field: 'dataSource', type: 'string', notes: 'Verification dataset origin'},
        ],
        records: verifiedRecords,
      },
      {
        id: 'upc_qr_mappings',
        storageSource: 'Dynamic Client QR Generator (qrcode)',
        columns: ['barcode', 'productName', 'brand', 'qrPayload'],
        schema: [
          {field: 'barcode', type: 'string', key: 'FOREIGN -> verified_products.barcode', notes: 'Existing product UPC'},
          {field: 'productName', type: 'string', notes: 'Linked product name'},
          {field: 'brand', type: 'string', notes: 'Product brand'},
          {field: 'qrPayload', type: 'string (URL)', notes: 'Exact scannable URL encoded into QR'},
          {field: 'route', type: 'string', notes: 'Target SPA detail route'},
        ],
        records: qrMappingRecords,
      },
      {
        id: 'cached_and_user_products',
        storageSource: 'Browser localStorage',
        storageKey: STORAGE_KEYS.CACHED_PRODUCTS,
        columns: ['barcode', 'name', 'brand', 'category', 'verificationStatus'],
        schema: [
          {field: 'barcode', type: 'string', key: 'PRIMARY', notes: 'Barcode key in localStorage map'},
          {field: 'name', type: 'string', notes: 'Product name'},
          {field: 'brand', type: 'string', notes: 'Brand name'},
          {field: 'category', type: 'ProductCategory', notes: 'Assigned category'},
          {field: 'dataSource', type: 'string', notes: 'Origin of cached record'},
          {field: 'verificationStatus', type: 'verified | user_submitted | unverified', notes: 'Verification state'},
        ],
        records: cachedRecords,
      },
      {
        id: 'scan_history',
        storageSource: 'Browser localStorage',
        storageKey: STORAGE_KEYS.SCANS,
        columns: ['barcode', 'productName', 'method', 'scannedAt'],
        schema: [
          {field: 'id', type: 'string', key: 'PRIMARY', notes: 'Unique scan entry ID'},
          {field: 'barcode', type: 'string', key: 'INDEX', notes: 'Scanned UPC/EAN'},
          {field: 'productName', type: 'string', notes: 'Display name at scan time'},
          {field: 'method', type: 'barcode | qr | manual-upc | search | directory', notes: 'How item was opened'},
          {field: 'scannedAt', type: 'ISO-8601 string', notes: 'Timestamp of scan'},
        ],
        records: scanRecords,
      },
      {
        id: 'saved_products',
        storageSource: 'Browser localStorage',
        storageKey: STORAGE_KEYS.SAVED,
        columns: ['barcode', 'name', 'brand', 'category'],
        schema: [
          {field: 'productId', type: 'string', key: 'PRIMARY', notes: 'Saved product UPC/ID'},
          {field: 'barcode', type: 'string', notes: 'Resolved UPC code'},
          {field: 'name', type: 'string', notes: 'Resolved product name'},
          {field: 'brand', type: 'string', notes: 'Resolved brand'},
          {field: 'category', type: 'string', notes: 'Resolved category'},
        ],
        records: savedRecords,
      },
      {
        id: 'comparison_history',
        storageSource: 'Browser localStorage',
        storageKey: STORAGE_KEYS.COMPARISONS,
        columns: ['productAName', 'productBName', 'comparedAt'],
        schema: [
          {field: 'id', type: 'string', key: 'PRIMARY', notes: 'Comparison entry ID'},
          {field: 'productAId', type: 'string', notes: 'First product barcode'},
          {field: 'productAName', type: 'string', notes: 'First product name'},
          {field: 'productBId', type: 'string', notes: 'Second product barcode'},
          {field: 'productBName', type: 'string', notes: 'Second product name'},
          {field: 'comparedAt', type: 'ISO-8601 string', notes: 'Timestamp'},
        ],
        records: comparisonRecords,
      },
      {
        id: 'user_preferences',
        storageSource: 'Browser localStorage',
        storageKey: STORAGE_KEYS.PREFS,
        columns: ['displayName', 'language', 'theme', 'dietaryPreferences', 'loggedTodayCount'],
        schema: [
          {field: 'displayName', type: 'string', notes: 'User display name'},
          {field: 'language', type: 'LanguageCode (12 locales)', notes: 'Active UI language code'},
          {field: 'theme', type: 'light | dark | system', notes: 'Color mode'},
          {field: 'dietaryPreferences', type: 'DietaryTag[]', notes: 'Active dietary filters'},
          {field: 'largeText', type: 'boolean', notes: 'Accessibility scale toggle'},
          {field: 'reducedMotion', type: 'boolean', notes: 'Animation toggle'},
          {field: 'highContrast', type: 'boolean', notes: 'Border contrast toggle'},
        ],
        records: prefRecords,
      },
    ];
  }, [preferences, cachedProducts, scanHistory, savedIds, loggedTodayIds, comparisonHistory, receiptHistory, getProduct]);

  const activeCol = collections.find((c) => c.id === selectedCollection) ?? collections[0];
  const totalRecords = useMemo(
    () => collections.reduce((sum, c) => sum + c.records.length, 0),
    [collections],
  );

  const filteredRecords = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return activeCol.records;
    return activeCol.records.filter((rec) => JSON.stringify(rec).toLowerCase().includes(q));
  }, [activeCol, query]);

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(filteredRecords, null, 2));
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/profile"
          className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-bold hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.back}</span>
        </Link>

        <Link
          to="/directory"
          className="pop-btn inline-flex min-h-[40px] items-center gap-2 bg-[#FFE600] px-3.5 py-2 text-xs font-extrabold text-[#141414]"
        >
          <QrCode className="h-4 w-4" />
          <span>{t.openDirectoryTool}</span>
        </Link>
      </div>

      <section className="pop-card bg-[#141414] p-5 sm:p-6 text-[#FAF7F0]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-lg border-2 border-[#38E59D] bg-[#38E59D]/15 px-3 py-1 text-xs font-extrabold text-[#38E59D]">
              <Database className="h-3.5 w-3.5" />
              <span>{t.explorerStoreName}</span>
            </div>
            <h1 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              {t.explorerTitle}
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#FAF7F0]/80">
              {t.explorerHonestNote}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border-2 border-[#4A455C] bg-[#1D1B24] px-3.5 py-2.5 text-center">
              <p className="text-[10px] font-bold text-[#FAF7F0]/65">{t.explorerCollections}</p>
              <p className="mt-0.5 font-display text-xl font-extrabold text-[#FFE600]">
                {collections.length}
              </p>
            </div>
            <div className="rounded-xl border-2 border-[#4A455C] bg-[#1D1B24] px-3.5 py-2.5 text-center">
              <p className="text-[10px] font-bold text-[#FAF7F0]/65">{t.explorerTotalRecords}</p>
              <p className="mt-0.5 font-display text-xl font-extrabold text-[#38E59D]">
                {totalRecords}
              </p>
            </div>
            <div className="rounded-xl border-2 border-[#4A455C] bg-[#1D1B24] px-3.5 py-2.5 text-center">
              <p className="text-[10px] font-bold text-[#FAF7F0]/65">{t.explorerStorageUsed}</p>
              <p className="mt-0.5 font-display text-xl font-extrabold text-[#FF4D94]">
                {formatBytes(storageBytes)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Split Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Collections List */}
        <aside className="pop-card bg-white dark:bg-[#1D1B24] p-4 lg:col-span-4 space-y-2">
          <p className="px-2 text-xs font-extrabold text-[#141414]/60 dark:text-[#FAF7F0]/60">
            {t.explorerCollections}
          </p>
          {collections.map((col) => {
            const active = col.id === activeCol.id;
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => {
                  setSelectedCollection(col.id);
                  setQuery('');
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border-2 px-3 py-2.5 text-left transition-all cursor-pointer ${
                  active
                    ? 'border-[#141414] bg-[#FFE600] text-[#141414] shadow-[3px_3px_0px_#141414]'
                    : 'border-transparent hover:border-[#141414]/30 dark:hover:border-white/20 bg-[#FAF7F0] dark:bg-[#272433]'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate font-mono text-xs font-extrabold">{col.id}</p>
                  <p
                    className={`truncate text-[10px] font-semibold ${
                      active ? 'text-[#141414]/75' : 'text-[#141414]/60 dark:text-[#FAF7F0]/60'
                    }`}
                  >
                    {col.storageKey ?? col.storageSource}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-lg border-2 border-[#141414] px-2 py-0.5 font-mono text-xs font-extrabold ${
                    active ? 'bg-white text-[#141414]' : 'bg-[#38E59D] text-[#141414]'
                  }`}
                >
                  {col.records.length}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Data Viewer */}
        <section className="pop-card bg-white dark:bg-[#1D1B24] p-4 sm:p-5 lg:col-span-8 space-y-4 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#141414]/15 dark:border-white/10 pb-4">
            <div>
              <p className="font-mono text-base font-extrabold">{activeCol.id}</p>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#141414]/65 dark:text-[#FAF7F0]/65">
                <HardDrive className="h-3.5 w-3.5" />
                <span>
                  {activeCol.storageSource}
                  {activeCol.storageKey ? ` (${activeCol.storageKey})` : ''}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  {id: 'table', label: t.explorerTableView, icon: Table2},
                  {id: 'json', label: t.explorerJsonView, icon: FileJson},
                  {id: 'schema', label: t.explorerSchemaView, icon: Code2},
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = viewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setViewMode(tab.id)}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 border-[#141414] dark:border-[#4A455C] px-3 py-1.5 text-xs font-extrabold cursor-pointer ${
                      active
                        ? 'bg-[#8B5CF6] text-white shadow-[2px_2px_0px_#141414]'
                        : 'bg-[#FAF7F0] dark:bg-[#272433]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={handleCopyJson}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 border-[#141414] dark:border-[#4A455C] bg-[#38E59D] px-3 py-1.5 text-xs font-extrabold text-[#141414] cursor-pointer"
              >
                {copiedJson ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedJson ? t.copied : t.explorerCopyJson}</span>
              </button>
            </div>
          </div>

          {/* Search bar */}
          {viewMode !== 'schema' && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#141414]/50 dark:text-[#FAF7F0]/50" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.explorerSearchPlaceholder}
                className="pop-input min-h-[42px] w-full bg-[#FAF7F0] dark:bg-[#272433] pl-10 pr-4 text-xs font-mono font-semibold text-[#141414] dark:text-[#FAF7F0]"
              />
            </div>
          )}

          {/* TABLE VIEW */}
          {viewMode === 'table' && (
            <>
              {filteredRecords.length === 0 ? (
                <div className="rounded-xl border-2 border-dashed border-[#141414]/30 dark:border-white/20 p-8 text-center text-xs font-bold text-[#141414]/65 dark:text-[#FAF7F0]/65">
                  {t.explorerNoRecords}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border-2 border-[#141414] dark:border-[#4A455C]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b-2 border-[#141414] bg-[#FFE600] text-[#141414]">
                        {activeCol.columns.map((col) => (
                          <th key={col} className="px-3 py-2.5 font-mono font-extrabold whitespace-nowrap">
                            {col}
                          </th>
                        ))}
                        <th className="px-3 py-2.5 text-right font-extrabold whitespace-nowrap">
                          {t.explorerInspectRecord}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#141414]/15 dark:divide-white/10">
                      {filteredRecords.slice(0, 60).map((row, idx) => (
                        <tr
                          key={idx}
                          className="hover:bg-[#FAF7F0] dark:hover:bg-[#272433]"
                        >
                          {activeCol.columns.map((col) => (
                            <td key={col} className="px-3 py-2 font-mono text-[11px] whitespace-nowrap">
                              {cellPreview(row[col])}
                            </td>
                          ))}
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => setInspectedRecord(row)}
                              className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border-2 border-[#141414] dark:border-[#4A455C] bg-[#FAF7F0] dark:bg-[#272433] px-2.5 py-1 text-[11px] font-bold hover:bg-[#38E59D] hover:text-[#141414] cursor-pointer"
                            >
                              <Eye className="h-3 w-3" />
                              <span>JSON</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {/* JSON VIEW */}
          {viewMode === 'json' && (
            <pre className="max-h-[480px] overflow-auto rounded-xl border-2 border-[#141414] bg-[#141414] p-4 font-mono text-[11px] leading-relaxed text-[#38E59D]">
              {JSON.stringify(filteredRecords.slice(0, 40), null, 2)}
            </pre>
          )}

          {/* SCHEMA VIEW */}
          {viewMode === 'schema' && (
            <div className="overflow-x-auto rounded-xl border-2 border-[#141414] dark:border-[#4A455C]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b-2 border-[#141414] bg-[#38E59D] text-[#141414]">
                    <th className="px-3 py-2.5 font-mono font-extrabold">field</th>
                    <th className="px-3 py-2.5 font-mono font-extrabold">type</th>
                    <th className="px-3 py-2.5 font-mono font-extrabold">key</th>
                    <th className="px-3 py-2.5 font-extrabold">description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#141414]/15 dark:divide-white/10">
                  {activeCol.schema.map((s) => (
                    <tr key={s.field}>
                      <td className="px-3 py-2.5 font-mono font-extrabold">{s.field}</td>
                      <td className="px-3 py-2.5 font-mono text-[#8B5CF6] dark:text-[#C4B5FD]">
                        {s.type}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] font-bold">
                        {s.key ?? '—'}
                      </td>
                      <td className="px-3 py-2.5 text-xs">{s.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Record Inspector Modal */}
      {inspectedRecord && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141414]/75 p-4 backdrop-blur-[2px]"
          onClick={() => setInspectedRecord(null)}
        >
          <div
            className="pop-card w-full max-w-lg bg-[#FAF7F0] dark:bg-[#1D1B24] p-5 text-[#141414] dark:text-[#FAF7F0]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold">{t.explorerInspectRecord}</h2>
              <button
                type="button"
                onClick={() => setInspectedRecord(null)}
                aria-label={t.close}
                className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#141414] dark:border-[#FAF7F0] bg-white dark:bg-[#272433] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <pre className="mt-3 max-h-[60vh] overflow-auto rounded-xl border-2 border-[#141414] bg-[#141414] p-4 font-mono text-xs text-[#FFE600]">
              {JSON.stringify(inspectedRecord, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
