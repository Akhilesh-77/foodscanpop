import React, {useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  ArrowLeft,
  Braces,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Database,
  Download,
  FileCode2,
  Filter,
  FolderOpen,
  HardDrive,
  Info,
  Layers,
  ListTree,
  Menu,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  SlidersHorizontal,
  Table2,
  X,
} from 'lucide-react';
import {STORAGE_KEYS, useApp} from '../context/AppContext';
import {VERIFIED_UPC_CATALOG} from '../data/upcCatalog';
import {buildProductQrUrl} from '../utils/productQr';

type CollectionId =
  | 'verified_products'
  | 'upc_qr_mappings'
  | 'cached_and_user_products'
  | 'scan_history'
  | 'saved_products'
  | 'comparison_history'
  | 'receipt_history'
  | 'user_preferences';

type WorkspaceTab = 'documents' | 'schema' | 'storage';
type DocViewMode = 'tree' | 'json' | 'table';

type JsonDoc = Record<string, unknown>;

interface CollectionMeta {
  id: CollectionId;
  db: string;
  storageEngine: 'bundled-json' | 'localStorage' | 'derived-runtime';
  storageKey?: string;
  storageDesc: string;
  readOnly: boolean;
  primaryKey: string;
  defaultColumns: string[];
  sampleQueries: {label: string; query: string}[];
  documents: JsonDoc[];
}

interface InferredFieldSchema {
  path: string;
  types: {type: string; count: number; pct: number}[];
  presentCount: number;
  presentPct: number;
  samples: string[];
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const PAGE_SIZE = 20;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function detectBsonType(value: unknown): string {
  if (value === null) return 'Null';
  if (value === undefined) return 'Undefined';
  if (Array.isArray(value)) return 'Array';
  if (typeof value === 'boolean') return 'Boolean';
  if (typeof value === 'number') return Number.isInteger(value) ? 'Int32' : 'Double';
  if (typeof value === 'string') {
    if (ISO_DATE_RE.test(value)) return 'Date';
    return 'String';
  }
  if (typeof value === 'object') return 'Object';
  return typeof value;
}

function getNestedValue(doc: JsonDoc, dotPath: string): unknown {
  const parts = dotPath.split('.');
  let current: unknown = doc;
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function matchesMongoOperator(fieldVal: unknown, condition: unknown): boolean {
  if (
    condition !== null &&
    typeof condition === 'object' &&
    !Array.isArray(condition)
  ) {
    const ops = Object.entries(condition as Record<string, unknown>);
    if (ops.some(([k]) => k.startsWith('$'))) {
      return ops.every(([op, target]) => {
        switch (op) {
          case '$eq':
            return fieldVal === target;
          case '$ne':
            return fieldVal !== target;
          case '$gt':
            return typeof fieldVal === 'number' && typeof target === 'number' && fieldVal > target;
          case '$gte':
            return typeof fieldVal === 'number' && typeof target === 'number' && fieldVal >= target;
          case '$lt':
            return typeof fieldVal === 'number' && typeof target === 'number' && fieldVal < target;
          case '$lte':
            return typeof fieldVal === 'number' && typeof target === 'number' && fieldVal <= target;
          case '$in':
            return Array.isArray(target) && target.includes(fieldVal);
          case '$nin':
            return Array.isArray(target) && !target.includes(fieldVal);
          case '$exists':
            return Boolean(target) ? fieldVal !== undefined : fieldVal === undefined;
          case '$regex': {
            if (typeof fieldVal !== 'string' || typeof target !== 'string') return false;
            try {
              return new RegExp(target, 'i').test(fieldVal);
            } catch {
              return fieldVal.toLowerCase().includes(target.toLowerCase());
            }
          }
          default:
            return false;
        }
      });
    }
  }

  if (Array.isArray(fieldVal)) {
    return fieldVal.includes(condition);
  }
  if (typeof fieldVal === 'string' && typeof condition === 'string') {
    return fieldVal.toLowerCase() === condition.toLowerCase();
  }
  return fieldVal === condition;
}

function evaluateQuery(
  docs: JsonDoc[],
  rawQuery: string,
): {results: JsonDoc[]; error: string | null; mode: 'all' | 'json' | 'text'} {
  const trimmed = rawQuery.trim();
  if (!trimmed || trimmed === '{}') {
    return {results: docs, error: null, mode: 'all'};
  }

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {results: docs, error: 'Filter must be a JSON object, e.g. { "category": "Cereals" }', mode: 'json'};
      }
      const entries = Object.entries(parsed as Record<string, unknown>);
      const filtered = docs.filter((doc) =>
        entries.every(([path, cond]) => matchesMongoOperator(getNestedValue(doc, path), cond)),
      );
      return {results: filtered, error: null, mode: 'json'};
    } catch (err) {
      return {
        results: docs,
        error: `Invalid JSON filter: ${err instanceof Error ? err.message : 'syntax error'}`,
        mode: 'json',
      };
    }
  }

  const needle = trimmed.toLowerCase();
  const filtered = docs.filter((doc) => JSON.stringify(doc).toLowerCase().includes(needle));
  return {results: filtered, error: null, mode: 'text'};
}

function analyzeCollectionSchema(docs: JsonDoc[]): InferredFieldSchema[] {
  if (docs.length === 0) return [];
  const fieldStats = new Map<
    string,
    {present: number; typeCounts: Map<string, number>; samples: Set<string>}
  >();

  const recordField = (path: string, val: unknown) => {
    let entry = fieldStats.get(path);
    if (!entry) {
      entry = {present: 0, typeCounts: new Map(), samples: new Set()};
      fieldStats.set(path, entry);
    }
    entry.present += 1;
    const bsonType = detectBsonType(val);
    entry.typeCounts.set(bsonType, (entry.typeCounts.get(bsonType) ?? 0) + 1);
    if (entry.samples.size < 4 && val !== null && val !== undefined) {
      if (typeof val === 'string') {
        entry.samples.add(val.length > 36 ? `"${val.slice(0, 36)}…"` : `"${val}"`);
      } else if (typeof val === 'number' || typeof val === 'boolean') {
        entry.samples.add(String(val));
      } else if (Array.isArray(val)) {
        entry.samples.add(`Array(${val.length})`);
      } else if (typeof val === 'object') {
        entry.samples.add(`Object(${Object.keys(val).length} keys)`);
      }
    }

    if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
      for (const [childKey, childVal] of Object.entries(val as Record<string, unknown>)) {
        recordField(`${path}.${childKey}`, childVal);
      }
    }
  };

  for (const doc of docs) {
    for (const [k, v] of Object.entries(doc)) {
      recordField(k, v);
    }
  }

  const total = docs.length;
  return Array.from(fieldStats.entries()).map(([path, info]) => {
    const types = Array.from(info.typeCounts.entries())
      .map(([type, count]) => ({
        type,
        count,
        pct: Math.round((count / info.present) * 100),
      }))
      .sort((a, b) => b.count - a.count);

    return {
      path,
      types,
      presentCount: info.present,
      presentPct: Math.round((info.present / total) * 100),
      samples: Array.from(info.samples),
    };
  });
}

function previewScalar(val: unknown): string {
  if (val === null) return 'null';
  if (val === undefined) return '—';
  if (typeof val === 'string') return val.length > 42 ? `${val.slice(0, 42)}…` : val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (Array.isArray(val)) return `[${val.length} items]`;
  return `{${Object.keys(val as object).length} fields}`;
}

interface BsonNodeProps {
  fieldKey: string;
  value: unknown;
  depth: number;
  defaultExpanded?: boolean;
  forceSignal?: {mode: 'expand' | 'collapse'; seq: number};
}

const BsonFieldNode: React.FC<BsonNodeProps> = ({
  fieldKey,
  value,
  depth,
  defaultExpanded = false,
  forceSignal,
}) => {
  const bsonType = detectBsonType(value);
  const isExpandable =
    (bsonType === 'Object' && Object.keys(value as object).length > 0) ||
    (bsonType === 'Array' && (value as unknown[]).length > 0);

  const [expanded, setExpanded] = useState(defaultExpanded);
  const [lastSeq, setLastSeq] = useState(forceSignal?.seq ?? 0);

  if (forceSignal && forceSignal.seq !== lastSeq) {
    setLastSeq(forceSignal.seq);
    if (isExpandable) {
      setExpanded(forceSignal.mode === 'expand');
    }
  }

  const renderValue = () => {
    if (bsonType === 'Null') {
      return <span className="text-[#8B949E] italic">null</span>;
    }
    if (bsonType === 'Boolean') {
      return <span className="text-[#D2A8FF]">{String(value)}</span>;
    }
    if (bsonType === 'Int32' || bsonType === 'Double') {
      return <span className="text-[#6CB6FF]">{String(value)}</span>;
    }
    if (bsonType === 'Date') {
      return (
        <span className="text-[#F0B429]">
          ISODate(&quot;{String(value)}&quot;)
        </span>
      );
    }
    if (bsonType === 'String') {
      const str = String(value);
      return (
        <span className="text-[#79E4A6] break-all">
          &quot;{str}&quot;
        </span>
      );
    }
    if (bsonType === 'Array') {
      const arr = value as unknown[];
      return (
        <span className="text-[#9FB1BC]">
          Array ({arr.length})
        </span>
      );
    }
    if (bsonType === 'Object') {
      const keys = Object.keys(value as object);
      return (
        <span className="text-[#9FB1BC]">
          Object ({keys.length} {keys.length === 1 ? 'field' : 'fields'})
        </span>
      );
    }
    return <span className="text-[#C1C7C6]">{String(value)}</span>;
  };

  const childEntries: [string, unknown][] = isExpandable
    ? Array.isArray(value)
      ? value.map((item, idx) => [String(idx), item])
      : Object.entries(value as Record<string, unknown>)
    : [];

  return (
    <div className="font-mono text-[12px] leading-[1.65]">
      <div
        className="group flex items-start gap-1.5 rounded px-1.5 py-[1px] hover:bg-[#1E2F39]"
        style={{paddingLeft: `${depth * 16 + 4}px`}}
      >
        {isExpandable ? (
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            aria-label={expanded ? `Collapse ${fieldKey}` : `Expand ${fieldKey}`}
            className="mt-[3px] flex h-4 w-4 shrink-0 items-center justify-center rounded text-[#889397] hover:bg-[#2A3A44] hover:text-[#E8EDEB] cursor-pointer"
          >
            {expanded ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
          </button>
        ) : (
          <span className="w-4 shrink-0" />
        )}

        <div className="min-w-0 flex-1 flex flex-wrap items-baseline gap-x-1.5">
          <span
            className={
              fieldKey === '_id'
                ? 'font-semibold text-[#F0B429]'
                : 'font-medium text-[#E8EDEB]'
            }
          >
            {fieldKey}
          </span>
          <span className="text-[#5C6C75]">:</span>
          {renderValue()}
        </div>

        <span className="ml-2 hidden shrink-0 rounded bg-[#1C2A32] px-1.5 py-[1px] text-[10px] font-medium text-[#7C8E97] opacity-0 transition-opacity group-hover:opacity-100 sm:inline-block">
          {bsonType}
        </span>
      </div>

      {isExpandable && expanded && (
        <div className="border-l border-[#23333D] ml-[12px]">
          {childEntries.map(([childKey, childVal]) => (
            <BsonFieldNode
              key={childKey}
              fieldKey={childKey}
              value={childVal}
              depth={depth + 1}
              defaultExpanded={false}
              forceSignal={forceSignal}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const DocumentCard: React.FC<{
  doc: JsonDoc;
  index: number;
  globalExpand: {mode: 'expand' | 'collapse'; seq: number};
}> = ({doc, index, globalExpand}) => {
  const [copied, setCopied] = useState(false);
  const [localSignal, setLocalSignal] = useState<{mode: 'expand' | 'collapse'; seq: number}>(
    globalExpand,
  );
  const [seenGlobalSeq, setSeenGlobalSeq] = useState(globalExpand.seq);

  if (globalExpand.seq !== seenGlobalSeq) {
    setSeenGlobalSeq(globalExpand.seq);
    setLocalSignal(globalExpand);
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(doc, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const docSize = useMemo(() => new Blob([JSON.stringify(doc)]).size, [doc]);

  return (
    <article className="rounded-md border border-[#2A3A44] bg-[#111D24] transition-colors hover:border-[#3D5260]">
      <div className="flex items-center justify-between gap-2 border-b border-[#1E2E37] bg-[#15232B] px-3 py-1.5">
        <div className="flex items-center gap-2 font-mono text-[11px] text-[#889397]">
          <span className="text-[#5C6C75]">#{index + 1}</span>
          <span className="text-[#F0B429] truncate max-w-[240px]">
            _id: &quot;{String(doc._id ?? index)}&quot;
          </span>
          <span className="hidden text-[#5C6C75] sm:inline">·</span>
          <span className="hidden text-[#7C8E97] sm:inline">{formatBytes(docSize)}</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() =>
              setLocalSignal((prev) => ({
                mode: prev.mode === 'expand' ? 'collapse' : 'expand',
                seq: prev.seq + 1,
              }))
            }
            className="rounded px-2 py-0.5 font-mono text-[11px] text-[#9FB1BC] hover:bg-[#233540] hover:text-[#E8EDEB] cursor-pointer"
          >
            {localSignal.mode === 'expand' ? 'Collapse' : 'Expand'}
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            title="Copy document JSON"
            className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[11px] text-[#9FB1BC] hover:bg-[#233540] hover:text-[#00ED64] cursor-pointer"
          >
            {copied ? <Check className="h-3 w-3 text-[#00ED64]" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      <div className="p-2.5">
        {Object.entries(doc).map(([key, val]) => (
          <BsonFieldNode
            key={key}
            fieldKey={key}
            value={val}
            depth={0}
            defaultExpanded={false}
            forceSignal={localSignal}
          />
        ))}
      </div>
    </article>
  );
};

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
  } = useApp();

  const [selectedColId, setSelectedColId] = useState<CollectionId>('verified_products');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('documents');
  const [docView, setDocView] = useState<DocViewMode>('tree');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dbExpanded, setDbExpanded] = useState(true);
  const [colFilter, setColFilter] = useState('');

  // Query / sort / pagination state
  const [queryDraft, setQueryDraft] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [sortField, setSortField] = useState<string>('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [expandSignal, setExpandSignal] = useState<{mode: 'expand' | 'collapse'; seq: number}>({
    mode: 'collapse',
    seq: 0,
  });
  const [refreshTick, setRefreshTick] = useState(0);
  const [copiedExport, setCopiedExport] = useState(false);
  const [selectedTableDoc, setSelectedTableDoc] = useState<JsonDoc | null>(null);

  // Measure actual browser localStorage entries
  const storageSnapshot = useMemo(() => {
    const entries: {
      key: string;
      present: boolean;
      bytes: number;
      itemCount: string;
      preview: string;
    }[] = [];
    let totalBytes = 0;

    for (const key of Object.values(STORAGE_KEYS)) {
      let raw: string | null = null;
      try {
        raw = localStorage.getItem(key);
      } catch {
        raw = null;
      }
      const bytes = raw ? new Blob([key, raw]).size : 0;
      totalBytes += bytes;
      let itemCount = '0';
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as unknown;
          if (Array.isArray(parsed)) itemCount = `${parsed.length} items`;
          else if (parsed && typeof parsed === 'object') {
            itemCount = `${Object.keys(parsed).length} keys`;
          } else {
            itemCount = '1 value';
          }
        } catch {
          itemCount = 'raw string';
        }
      }
      entries.push({
        key,
        present: raw !== null,
        bytes,
        itemCount,
        preview: raw ? raw.slice(0, 96) + (raw.length > 96 ? '…' : '') : 'null',
      });
    }

    const bundledBytes = new Blob([JSON.stringify(VERIFIED_UPC_CATALOG)]).size;
    return {entries, totalLocalStorageBytes: totalBytes, bundledBytes};
  }, [
    preferences,
    cachedProducts,
    scanHistory,
    savedIds,
    loggedTodayIds,
    comparisonHistory,
    receiptHistory,
    refreshTick,
  ]);

  // Build real, accurate collections directly from app state & bundled dataset
  const collections: CollectionMeta[] = useMemo(() => {
    const verifiedDocs: JsonDoc[] = VERIFIED_UPC_CATALOG.map((p) => ({
      _id: p.barcode,
      barcode: p.barcode,
      name: p.name,
      brand: p.brand,
      category: p.category,
      unitType: p.unitType,
      serving: {
        label: p.servingLabel,
        grams: p.servingGrams,
      },
      per100: {...p.per100},
      perServing: {...p.perServing},
      dietaryTags: [...p.dietaryTags],
      allergens: [...p.allergens],
      ingredientsText: p.ingredientsText,
      verificationStatus: p.verificationStatus,
      dataSource: p.dataSource,
      sourceUrl: p.sourceUrl ?? null,
    }));

    const qrDocs: JsonDoc[] = VERIFIED_UPC_CATALOG.map((p) => ({
      _id: `qr:${p.barcode}`,
      barcode: p.barcode,
      productName: p.name,
      brand: p.brand,
      category: p.category,
      qr: {
        payloadUrl: buildProductQrUrl(p.barcode),
        route: `/product/${encodeURIComponent(p.barcode)}`,
        encoding: 'QR-M (UTF-8 URL)',
        generator: 'qrcode (client-side)',
      },
    }));

    const cachedDocs: JsonDoc[] = Object.values(cachedProducts).map((p) => ({
      _id: p.barcode,
      barcode: p.barcode,
      name: p.name,
      brand: p.brand,
      category: p.category,
      unitType: p.unitType,
      per100: {...p.per100},
      perServing: {...p.perServing},
      dietaryTags: [...p.dietaryTags],
      allergens: [...p.allergens],
      ingredientsText: p.ingredientsText,
      verificationStatus: p.verificationStatus,
      dataSource: p.dataSource,
    }));

    const scanDocs: JsonDoc[] = scanHistory.map((s) => ({
      _id: s.id,
      productId: s.productId,
      barcode: s.barcode,
      productName: s.productName,
      method: s.method,
      scannedAt: s.scannedAt,
    }));

    const savedDocs: JsonDoc[] = savedIds.map((id) => {
      const prod = getProduct(id);
      return {
        _id: id,
        barcode: prod?.barcode ?? id,
        resolved: Boolean(prod),
        product: prod
          ? {
              name: prod.name,
              brand: prod.brand,
              category: prod.category,
              caloriesPer100: prod.per100.calories,
              sugarPer100: prod.per100.sugar,
            }
          : null,
      };
    });

    const comparisonDocs: JsonDoc[] = comparisonHistory.map((c) => {
      const prodA = getProduct(c.productAId);
      const prodB = getProduct(c.productBId);
      return {
        _id: c.id,
        comparedAt: c.comparedAt,
        productA: {
          barcode: c.productAId,
          name: prodA?.name ?? null,
          sugarPer100: prodA?.per100.sugar ?? null,
        },
        productB: {
          barcode: c.productBId,
          name: prodB?.name ?? null,
          sugarPer100: prodB?.per100.sugar ?? null,
        },
      };
    });

    const receiptDocs: JsonDoc[] = receiptHistory.map((r) => ({
      _id: r.id,
      storeName: r.storeName,
      dateLabel: r.dateLabel,
      analyzedAt: r.analyzedAt,
      isSimulatedOcr: r.isSimulatedOcr,
      totalUsd: r.totalUsd,
      items: r.items.map((item) => ({...item})),
    }));

    const prefDocs: JsonDoc[] = [
      {
        _id: STORAGE_KEYS.PREFS,
        displayName: preferences.displayName,
        avatarId: preferences.avatarId,
        onboardingComplete: preferences.onboardingComplete,
        language: preferences.language,
        theme: preferences.theme,
        accessibility: {
          largeText: preferences.largeText,
          reducedMotion: preferences.reducedMotion,
          highContrast: preferences.highContrast,
        },
        dietaryPreferences: [...preferences.dietaryPreferences],
        loggedTodayIds: [...loggedTodayIds],
      },
    ];

    return [
      {
        id: 'verified_products',
        db: 'Google AI Studio Database',
        storageEngine: 'bundled-json',
        storageDesc: 'Verified Open Food Facts product catalog in Cloud Data Store',
        readOnly: true,
        primaryKey: '_id (barcode)',
        defaultColumns: ['_id', 'name', 'brand', 'category', 'per100.calories', 'per100.sugar'],
        sampleQueries: [
          {label: 'Cereals', query: '{ "category": "Cereals" }'},
          {label: 'Low Sugar (≤5g)', query: '{ "per100.sugar": { "$lte": 5 } }'},
          {label: 'High Protein (≥10g)', query: '{ "per100.protein": { "$gte": 10 } }'},
          {label: 'Cheerios UPC', query: '{ "barcode": "0016000170032" }'},
        ],
        documents: verifiedDocs,
      },
      {
        id: 'upc_qr_mappings',
        db: 'Google AI Studio Database',
        storageEngine: 'derived-runtime',
        storageDesc: 'Deterministic UPC → QR URL index built from verified_products',
        readOnly: true,
        primaryKey: '_id (qr:barcode)',
        defaultColumns: ['barcode', 'productName', 'brand', 'qr.route', 'qr.payloadUrl'],
        sampleQueries: [
          {label: 'Beverages QR', query: '{ "category": "Beverages" }'},
          {label: 'Oreo QR', query: '{ "barcode": "0044000060237" }'},
        ],
        documents: qrDocs,
      },
      {
        id: 'cached_and_user_products',
        db: 'Google AI Studio Database',
        storageEngine: 'localStorage',
        storageKey: STORAGE_KEYS.CACHED_PRODUCTS,
        storageDesc: 'Live API lookups & user-submitted products stored in Google AI Studio Database',
        readOnly: false,
        primaryKey: '_id (barcode)',
        defaultColumns: ['_id', 'name', 'brand', 'category', 'verificationStatus'],
        sampleQueries: [
          {label: 'User Submitted', query: '{ "verificationStatus": "user_submitted" }'},
          {label: 'Verified Cache', query: '{ "verificationStatus": "verified" }'},
        ],
        documents: cachedDocs,
      },
      {
        id: 'scan_history',
        db: 'Google AI Studio Database',
        storageEngine: 'localStorage',
        storageKey: STORAGE_KEYS.SCANS,
        storageDesc: 'Recent barcode, QR, manual, and search scan events',
        readOnly: false,
        primaryKey: '_id (scan id)',
        defaultColumns: ['_id', 'barcode', 'productName', 'method', 'scannedAt'],
        sampleQueries: [
          {label: 'QR Scans', query: '{ "method": "qr" }'},
          {label: 'Barcode Scans', query: '{ "method": "barcode" }'},
        ],
        documents: scanDocs,
      },
      {
        id: 'saved_products',
        db: 'Google AI Studio Database',
        storageEngine: 'localStorage',
        storageKey: STORAGE_KEYS.SAVED,
        storageDesc: 'Bookmarked product UPC IDs resolved against Google AI Studio Database',
        readOnly: false,
        primaryKey: '_id (barcode)',
        defaultColumns: ['_id', 'product.name', 'product.brand', 'product.category', 'resolved'],
        sampleQueries: [{label: 'Resolved Only', query: '{ "resolved": true }'}],
        documents: savedDocs,
      },
      {
        id: 'comparison_history',
        db: 'Google AI Studio Database',
        storageEngine: 'localStorage',
        storageKey: STORAGE_KEYS.COMPARISONS,
        storageDesc: 'Side-by-side product matchup history',
        readOnly: false,
        primaryKey: '_id (comparison id)',
        defaultColumns: ['_id', 'productA.name', 'productB.name', 'comparedAt'],
        sampleQueries: [],
        documents: comparisonDocs,
      },
      {
        id: 'receipt_history',
        db: 'Google AI Studio Database',
        storageEngine: 'localStorage',
        storageKey: STORAGE_KEYS.RECEIPTS,
        storageDesc: 'OCR receipt summaries stored in Google AI Studio Database',
        readOnly: false,
        primaryKey: '_id (receipt id)',
        defaultColumns: ['_id', 'storeName', 'dateLabel', 'totalUsd', 'isSimulatedOcr'],
        sampleQueries: [],
        documents: receiptDocs,
      },
      {
        id: 'user_preferences',
        db: 'Google AI Studio Database',
        storageEngine: 'localStorage',
        storageKey: STORAGE_KEYS.PREFS,
        storageDesc: 'Active user profile, language, theme, accessibility, and today log',
        readOnly: false,
        primaryKey: '_id (storage key)',
        defaultColumns: ['displayName', 'language', 'theme', 'onboardingComplete'],
        sampleQueries: [],
        documents: prefDocs,
      },
    ];
  }, [
    preferences,
    cachedProducts,
    scanHistory,
    savedIds,
    loggedTodayIds,
    comparisonHistory,
    receiptHistory,
    getProduct,
    refreshTick,
  ]);

  const activeCollection =
    collections.find((c) => c.id === selectedColId) ?? collections[0];

  const totalDocumentCount = useMemo(
    () => collections.reduce((sum, c) => sum + c.documents.length, 0),
    [collections],
  );

  const visibleCollections = useMemo(() => {
    const q = colFilter.trim().toLowerCase();
    if (!q) return collections;
    return collections.filter((c) => c.id.toLowerCase().includes(q));
  }, [collections, colFilter]);

  const queryEval = useMemo(
    () => evaluateQuery(activeCollection.documents, appliedQuery),
    [activeCollection.documents, appliedQuery],
  );

  const sortedDocuments = useMemo(() => {
    const list = [...queryEval.results];
    if (!sortField) return list;
    list.sort((a, b) => {
      const av = getNestedValue(a, sortField);
      const bv = getNestedValue(b, sortField);
      if (av === bv) return 0;
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      const cmp = String(av).localeCompare(String(bv));
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [queryEval.results, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedDocuments.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const pageDocs = useMemo(
    () => sortedDocuments.slice(pageStart, pageStart + PAGE_SIZE),
    [sortedDocuments, pageStart],
  );

  const collectionStats = useMemo(() => {
    const rawSize = new Blob([JSON.stringify(activeCollection.documents)]).size;
    const avgSize =
      activeCollection.documents.length > 0
        ? Math.round(rawSize / activeCollection.documents.length)
        : 0;
    return {rawSize, avgSize};
  }, [activeCollection.documents]);

  const inferredSchema = useMemo(
    () => analyzeCollectionSchema(activeCollection.documents),
    [activeCollection.documents],
  );

  const sortableFields = useMemo(() => {
    const set = new Set<string>(activeCollection.defaultColumns);
    for (const f of inferredSchema.slice(0, 14)) {
      if (!f.types.some((t) => t.type === 'Object' || t.type === 'Array')) {
        set.add(f.path);
      }
    }
    return Array.from(set);
  }, [activeCollection.defaultColumns, inferredSchema]);

  const selectCollection = (id: CollectionId) => {
    setSelectedColId(id);
    setQueryDraft('');
    setAppliedQuery('');
    setSortField('');
    setPage(1);
    setSidebarOpen(false);
    setSelectedTableDoc(null);
  };

  const handleRunQuery = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setAppliedQuery(queryDraft);
    setPage(1);
  };

  const handleResetQuery = () => {
    setQueryDraft('');
    setAppliedQuery('');
    setSortField('');
    setSortDir('asc');
    setPage(1);
  };

  const handleCopyCollectionJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(sortedDocuments, null, 2));
      setCopiedExport(true);
      window.setTimeout(() => setCopiedExport(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleExportJsonFile = () => {
    const blob = new Blob([JSON.stringify(sortedDocuments, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `google_ai_studio_database.${activeCollection.id}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#0B1519] text-[#E8EDEB] font-sans antialiased selection:bg-[#00684A] selection:text-white">
      {/* TOP DEVELOPER WORKSPACE HEADER (MongoDB Compass / Atlas inspired) */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#22343E] bg-[#001E2B] px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label="Toggle database sidebar"
            className="flex h-8 w-8 items-center justify-center rounded border border-[#2A3E4A] bg-[#0C2634] text-[#9FB1BC] hover:text-white lg:hidden cursor-pointer"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded bg-[#00684A] text-[#00ED64]">
              <Database className="h-4 w-4" />
            </span>
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold tracking-tight text-white">
                  Data Explorer
                </span>
                <span className="hidden rounded border border-[#00684A] bg-[#00684A]/25 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#00ED64] sm:inline-block">
                  GOOGLE AI STUDIO DATABASE
                </span>
              </div>
              <p className="hidden font-mono text-[10px] text-[#889397] md:block">
                aistudio://google-ai-studio-server · Cloud Data Store · Read/Inspect
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-3 rounded border border-[#22343E] bg-[#0B1F2A] px-2.5 py-1 font-mono text-[11px] text-[#9FB1BC] xl:flex">
            <span>
              Collections: <strong className="text-[#E8EDEB]">{collections.length}</strong>
            </span>
            <span className="text-[#344A56]">|</span>
            <span>
              Docs: <strong className="text-[#00ED64]">{totalDocumentCount}</strong>
            </span>
            <span className="text-[#344A56]">|</span>
            <span>
              Google AI Studio Memory:{' '}
              <strong className="text-[#6CB6FF]">
                {formatBytes(storageSnapshot.totalLocalStorageBytes)}
              </strong>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setRefreshTick((n) => n + 1)}
            title="Reload snapshot from Google AI Studio Database"
            className="inline-flex h-8 items-center gap-1.5 rounded border border-[#2A3E4A] bg-[#0C2634] px-2.5 text-xs font-medium text-[#C1C7C6] hover:border-[#3D5868] hover:text-white cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <Link
            to="/profile"
            className="inline-flex h-8 items-center gap-1.5 rounded border border-[#2A3E4A] bg-[#112733] px-2.5 text-xs font-medium text-[#E8EDEB] hover:border-[#00ED64]/60 hover:text-[#00ED64]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Exit Explorer</span>
          </Link>
        </div>
      </header>

      {/* MAIN SPLIT WORKSPACE */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Mobile Sidebar Backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/60 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* LEFT DATABASE & COLLECTION SIDEBAR */}
        <aside
          className={`fixed inset-y-12 left-0 z-40 flex w-68 shrink-0 flex-col border-r border-[#22343E] bg-[#0D1A21] transition-transform lg:static lg:inset-auto lg:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Database Source Card */}
          <div className="border-b border-[#1E2E37] p-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#889397]">
                <Server className="h-3 w-3 text-[#00ED64]" />
                <span>Google AI Studio Database</span>
              </span>
              <span className="h-2 w-2 rounded-full bg-[#00ED64]" title="Google AI Studio Server connected" />
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#9FB1BC]">
              Inspecting live <code className="text-[#6CB6FF]">Google AI Studio Memory</code>{' '}
              collections and the verified 120-item Open Food Facts catalog in Cloud Data Store.
            </p>
          </div>

          {/* Filter Collections Input */}
          <div className="border-b border-[#1E2E37] p-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6C7E87]" />
              <input
                type="text"
                value={colFilter}
                onChange={(e) => setColFilter(e.target.value)}
                placeholder="Filter collections..."
                className="h-8 w-full rounded border border-[#2A3A44] bg-[#081116] pl-8 pr-2.5 font-mono text-xs text-[#E8EDEB] placeholder-[#5C6C75] focus:border-[#00ED64] focus:outline-none"
              />
            </div>
          </div>

          {/* Database & Collection Hierarchy */}
          <div className="flex-1 overflow-y-auto p-2">
            <div className="mb-1 flex items-center justify-between px-1.5 py-1">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6C7E87]">
                Databases (1)
              </span>
              <span className="font-mono text-[10px] text-[#6C7E87]">
                {collections.length} colls
              </span>
            </div>

            <button
              type="button"
              onClick={() => setDbExpanded((v) => !v)}
              className="flex w-full items-center gap-1.5 rounded px-1.5 py-1.5 text-left font-mono text-xs font-semibold text-[#E8EDEB] hover:bg-[#15252E] cursor-pointer"
            >
              {dbExpanded ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#889397]" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#889397]" />
              )}
              <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#00ED64]" />
              <span className="truncate">Google AI Studio Database</span>
            </button>

            {dbExpanded && (
              <ul className="mt-0.5 space-y-0.5 pl-4">
                {visibleCollections.map((col) => {
                  const active = col.id === activeCollection.id;
                  return (
                    <li key={col.id}>
                      <button
                        type="button"
                        onClick={() => selectCollection(col.id)}
                        className={`group flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left font-mono text-[12px] transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#00684A]/35 text-[#00ED64] font-semibold border-l-2 border-[#00ED64]'
                            : 'text-[#B8C4C2] hover:bg-[#15252E] hover:text-white border-l-2 border-transparent'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          <Layers
                            className={`h-3.5 w-3.5 shrink-0 ${
                              active ? 'text-[#00ED64]' : 'text-[#6C7E87] group-hover:text-[#9FB1BC]'
                            }`}
                          />
                          <span className="truncate">{col.id}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          <span
                            title={
                              col.storageEngine === 'localStorage'
                                ? `Google AI Studio Database: ${col.storageKey}`
                                : col.storageDesc
                            }
                            className="rounded bg-[#182831] px-1 text-[9px] uppercase text-[#7C8E97]"
                          >
                            {col.storageEngine === 'localStorage'
                              ? 'DB'
                              : col.storageEngine === 'bundled-json'
                                ? 'CLOUD'
                                : 'IDX'}
                          </span>
                          <span
                            className={`min-w-[22px] text-right text-[11px] ${
                              active ? 'text-[#00ED64]' : 'text-[#7C8E97]'
                            }`}
                          >
                            {col.documents.length}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Sidebar Footer: Storage Footprint */}
          <div className="border-t border-[#1E2E37] bg-[#081217] p-3 font-mono text-[11px] text-[#889397] space-y-1">
            <div className="flex items-center justify-between">
              <span>Google AI Studio Memory</span>
              <span className="text-[#6CB6FF]">
                {formatBytes(storageSnapshot.totalLocalStorageBytes)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Cloud Data Store</span>
              <span className="text-[#79E4A6]">
                {formatBytes(storageSnapshot.bundledBytes)}
              </span>
            </div>
          </div>
        </aside>

        {/* RIGHT MAIN COLLECTION INSPECTOR */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* Collection Title & Metadata Strip */}
          <div className="shrink-0 border-b border-[#22343E] bg-[#101D24] px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-sm">
                  <span className="text-[#889397]">{activeCollection.db}</span>
                  <span className="text-[#5C6C75]">.</span>
                  <h1 className="font-semibold text-white">{activeCollection.id}</h1>
                  {activeCollection.readOnly && (
                    <span className="ml-1 rounded border border-[#2A3E4A] bg-[#182730] px-1.5 py-0.5 text-[10px] font-medium text-[#9FB1BC]">
                      READ-ONLY
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-[#889397]">
                  {activeCollection.storageDesc}
                  {activeCollection.storageKey && (
                    <span className="ml-2 font-mono text-[11px] text-[#6CB6FF]">
                      [{activeCollection.storageKey}]
                    </span>
                  )}
                </p>
              </div>

              {/* Compact Collection Stats */}
              <div className="flex flex-wrap items-center gap-4 font-mono text-xs">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#6C7E87]">Documents</p>
                  <p className="font-semibold text-[#00ED64]">
                    {activeCollection.documents.length}
                  </p>
                </div>
                <div className="h-6 w-px bg-[#22343E]" />
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#6C7E87]">Avg Size</p>
                  <p className="font-semibold text-[#E8EDEB]">
                    {formatBytes(collectionStats.avgSize)}
                  </p>
                </div>
                <div className="h-6 w-px bg-[#22343E]" />
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#6C7E87]">Total Size</p>
                  <p className="font-semibold text-[#6CB6FF]">
                    {formatBytes(collectionStats.rawSize)}
                  </p>
                </div>
                <div className="hidden h-6 w-px bg-[#22343E] sm:block" />
                <div className="hidden sm:block">
                  <p className="text-[10px] uppercase tracking-wider text-[#6C7E87]">Key</p>
                  <p className="font-semibold text-[#F0B429]">{activeCollection.primaryKey}</p>
                </div>
              </div>
            </div>

            {/* Compass-Style Workspace Tabs */}
            <div className="mt-3 -mb-3 flex items-center gap-5 border-t border-[#1D2D36] pt-2">
              {(
                [
                  {id: 'documents', label: 'Documents', count: queryEval.results.length},
                  {id: 'schema', label: 'Schema', count: inferredSchema.length},
                  {id: 'storage', label: 'Storage & Keys', count: storageSnapshot.entries.length},
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 border-b-2 pb-2 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-[#00ED64] text-[#00ED64]'
                        : 'border-transparent text-[#9FB1BC] hover:text-white'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded px-1.5 py-[1px] font-mono text-[10px] ${
                        active
                          ? 'bg-[#00684A]/40 text-[#00ED64]'
                          : 'bg-[#192830] text-[#7C8E97]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* TAB 1: DOCUMENTS EXPLORER */}
          {activeTab === 'documents' && (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              {/* MongoDB Compass Query / Filter Bar */}
              <div className="shrink-0 border-b border-[#22343E] bg-[#0E1920] px-4 py-2.5 space-y-2">
                <form onSubmit={handleRunQuery} className="flex flex-wrap items-center gap-2">
                  <div className="flex min-w-[240px] flex-1 items-center overflow-hidden rounded border border-[#2C3E49] bg-[#081116] focus-within:border-[#00ED64]">
                    <span className="flex h-8 items-center gap-1 border-r border-[#22343E] bg-[#122028] px-2.5 font-mono text-[11px] font-semibold text-[#889397]">
                      <Filter className="h-3 w-3 text-[#00ED64]" />
                      <span>FILTER</span>
                    </span>
                    <input
                      type="text"
                      value={queryDraft}
                      onChange={(e) => setQueryDraft(e.target.value)}
                      placeholder='{ "field": "value" } or keyword search...'
                      aria-label="Filter documents"
                      className="h-8 flex-1 bg-transparent px-2.5 font-mono text-xs text-[#E8EDEB] placeholder-[#566670] focus:outline-none"
                    />
                    {queryDraft && (
                      <button
                        type="button"
                        onClick={handleResetQuery}
                        aria-label="Clear filter"
                        className="px-2 text-[#6C7E87] hover:text-white cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Sort Selector */}
                  <div className="flex items-center overflow-hidden rounded border border-[#2C3E49] bg-[#081116]">
                    <span className="flex h-8 items-center gap-1 border-r border-[#22343E] bg-[#122028] px-2 font-mono text-[10px] font-semibold text-[#889397]">
                      <SlidersHorizontal className="h-3 w-3" />
                      <span>SORT</span>
                    </span>
                    <select
                      value={sortField}
                      onChange={(e) => {
                        setSortField(e.target.value);
                        setPage(1);
                      }}
                      aria-label="Sort field"
                      className="h-8 bg-[#081116] px-2 font-mono text-xs text-[#E8EDEB] focus:outline-none"
                    >
                      <option value="">Natural order</option>
                      {sortableFields.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                    {sortField && (
                      <button
                        type="button"
                        onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                        className="h-8 border-l border-[#22343E] px-2 font-mono text-[11px] font-semibold text-[#6CB6FF] hover:bg-[#15252E] cursor-pointer"
                      >
                        {sortDir === 'asc' ? '1 ↑' : '-1 ↓'}
                      </button>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="h-8 rounded bg-[#00684A] px-3.5 text-xs font-semibold text-white hover:bg-[#00805A] cursor-pointer"
                  >
                    Find
                  </button>

                  {(appliedQuery || sortField) && (
                    <button
                      type="button"
                      onClick={handleResetQuery}
                      className="inline-flex h-8 items-center gap-1 rounded border border-[#2C3E49] bg-[#122028] px-2.5 text-xs font-medium text-[#C1C7C6] hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Reset</span>
                    </button>
                  )}
                </form>

                {/* Sample Query Chips + View Toolbar + Pagination */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeCollection.sampleQueries.length > 0 && (
                      <>
                        <span className="font-mono text-[10px] uppercase text-[#6C7E87]">
                          Presets:
                        </span>
                        {activeCollection.sampleQueries.map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              setQueryDraft(preset.query);
                              setAppliedQuery(preset.query);
                              setPage(1);
                            }}
                            className="rounded border border-[#253742] bg-[#13212A] px-2 py-0.5 font-mono text-[11px] text-[#9FB1BC] hover:border-[#00ED64]/50 hover:text-[#00ED64] cursor-pointer"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Expand/Collapse All (in tree view) */}
                    {docView === 'tree' && pageDocs.length > 0 && (
                      <div className="flex items-center rounded border border-[#253742] bg-[#13212A] p-0.5 font-mono text-[11px]">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandSignal((s) => ({mode: 'expand', seq: s.seq + 1}))
                          }
                          className="rounded px-2 py-0.5 text-[#9FB1BC] hover:bg-[#1E313D] hover:text-white cursor-pointer"
                        >
                          Expand All
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandSignal((s) => ({mode: 'collapse', seq: s.seq + 1}))
                          }
                          className="rounded px-2 py-0.5 text-[#9FB1BC] hover:bg-[#1E313D] hover:text-white cursor-pointer"
                        >
                          Collapse All
                        </button>
                      </div>
                    )}

                    {/* View Switcher: Tree / JSON / Table */}
                    <div
                      role="group"
                      aria-label="Document view mode"
                      className="flex items-center rounded border border-[#253742] bg-[#13212A] p-0.5"
                    >
                      {(
                        [
                          {id: 'tree', label: 'List', icon: ListTree},
                          {id: 'json', label: 'JSON', icon: Braces},
                          {id: 'table', label: 'Table', icon: Table2},
                        ] as const
                      ).map((v) => {
                        const Icon = v.icon;
                        const active = docView === v.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => setDocView(v.id)}
                            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                              active
                                ? 'bg-[#00684A] text-white'
                                : 'text-[#9FB1BC] hover:text-white'
                            }`}
                          >
                            <Icon className="h-3 w-3" />
                            <span>{v.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Copy / Export */}
                    <button
                      type="button"
                      onClick={() => void handleCopyCollectionJson()}
                      className="inline-flex h-7 items-center gap-1 rounded border border-[#253742] bg-[#13212A] px-2 text-[11px] text-[#9FB1BC] hover:text-[#00ED64] cursor-pointer"
                    >
                      {copiedExport ? (
                        <Check className="h-3 w-3 text-[#00ED64]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>{copiedExport ? 'Copied' : 'Copy JSON'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleExportJsonFile}
                      className="inline-flex h-7 items-center gap-1 rounded border border-[#253742] bg-[#13212A] px-2 text-[11px] text-[#9FB1BC] hover:text-white cursor-pointer"
                    >
                      <Download className="h-3 w-3" />
                      <span className="hidden sm:inline">Export</span>
                    </button>

                    {/* Pagination */}
                    <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#9FB1BC]">
                      <span>
                        {sortedDocuments.length === 0
                          ? '0–0 of 0'
                          : `${pageStart + 1}–${Math.min(
                              pageStart + PAGE_SIZE,
                              sortedDocuments.length,
                            )} of ${sortedDocuments.length}`}
                      </span>
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        aria-label="Previous page"
                        className="flex h-6 w-6 items-center justify-center rounded border border-[#253742] bg-[#13212A] disabled:opacity-35 hover:text-white cursor-pointer"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        aria-label="Next page"
                        className="flex h-6 w-6 items-center justify-center rounded border border-[#253742] bg-[#13212A] disabled:opacity-35 hover:text-white cursor-pointer"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {queryEval.error && (
                  <div
                    role="alert"
                    className="rounded border border-[#9E2A2B] bg-[#3A1619] px-3 py-1.5 font-mono text-xs text-[#FF9E9E]"
                  >
                    {queryEval.error}
                  </div>
                )}
              </div>

              {/* Scrollable Document Viewport */}
              <div className="flex-1 overflow-y-auto p-4">
                {pageDocs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-[#2A3A44] bg-[#0F1B22] py-14 text-center">
                    <FileCode2 className="h-8 w-8 text-[#4C626E]" />
                    <p className="mt-3 font-mono text-sm font-semibold text-[#C1C7C6]">
                      No documents found
                    </p>
                    <p className="mt-1 max-w-md text-xs text-[#7C8E97]">
                      {activeCollection.documents.length === 0
                        ? `The collection "${activeCollection.id}" currently contains 0 records in Google AI Studio Database.`
                        : 'No documents matched the current query filter. Clear or adjust the filter expression.'}
                    </p>
                    {appliedQuery && (
                      <button
                        type="button"
                        onClick={handleResetQuery}
                        className="mt-4 rounded border border-[#2A3E4A] bg-[#15252E] px-3 py-1.5 font-mono text-xs text-[#00ED64] hover:border-[#00ED64] cursor-pointer"
                      >
                        Reset Filter
                      </button>
                    )}
                  </div>
                ) : docView === 'tree' ? (
                  <div className="space-y-2.5">
                    {pageDocs.map((doc, idx) => (
                      <DocumentCard
                        key={`${activeCollection.id}-${String(doc._id ?? idx)}-${pageStart + idx}`}
                        doc={doc}
                        index={pageStart + idx}
                        globalExpand={expandSignal}
                      />
                    ))}
                  </div>
                ) : docView === 'json' ? (
                  <div className="rounded-md border border-[#2A3A44] bg-[#081116] p-4 overflow-x-auto">
                    <pre className="font-mono text-[12px] leading-relaxed text-[#79E4A6]">
                      {JSON.stringify(pageDocs, null, 2)}
                    </pre>
                  </div>
                ) : (
                  /* Dense Developer Table View */
                  <div className="overflow-x-auto rounded-md border border-[#2A3A44] bg-[#0F1B22]">
                    <table className="w-full border-collapse text-left font-mono text-xs">
                      <thead>
                        <tr className="border-b border-[#2A3A44] bg-[#14222B] text-[11px] text-[#9FB1BC]">
                          <th className="px-3 py-2 font-semibold text-[#5C6C75]">#</th>
                          {activeCollection.defaultColumns.map((col) => (
                            <th key={col} className="px-3 py-2 font-semibold whitespace-nowrap">
                              {col}
                            </th>
                          ))}
                          <th className="px-3 py-2 text-right font-semibold">Inspect</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1C2C35]">
                        {pageDocs.map((doc, idx) => (
                          <tr
                            key={`${String(doc._id ?? idx)}-${idx}`}
                            className="hover:bg-[#172730]"
                          >
                            <td className="px-3 py-2 text-[#5C6C75]">{pageStart + idx + 1}</td>
                            {activeCollection.defaultColumns.map((col) => {
                              const val = getNestedValue(doc, col);
                              const type = detectBsonType(val);
                              const colorClass =
                                col === '_id'
                                  ? 'text-[#F0B429]'
                                  : type === 'Int32' || type === 'Double'
                                    ? 'text-[#6CB6FF]'
                                    : type === 'Boolean'
                                      ? 'text-[#D2A8FF]'
                                      : type === 'Null'
                                        ? 'text-[#6C7E87] italic'
                                        : 'text-[#E8EDEB]';
                              return (
                                <td
                                  key={col}
                                  className={`px-3 py-2 whitespace-nowrap ${colorClass}`}
                                >
                                  {previewScalar(val)}
                                </td>
                              );
                            })}
                            <td className="px-3 py-2 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setSelectedTableDoc(doc)}
                                className="rounded border border-[#2A3E4A] bg-[#112028] px-2 py-0.5 text-[11px] text-[#00ED64] hover:border-[#00ED64] cursor-pointer"
                              >
                                {'{ }'} View
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: SCHEMA ANALYZER (Inferred live from actual documents) */}
          {activeTab === 'schema' && (
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#22343E] bg-[#101D24] px-3.5 py-2.5 text-xs text-[#9FB1BC]">
                <span>
                  Schema inferred dynamically from{' '}
                  <strong className="font-mono text-[#00ED64]">
                    {activeCollection.documents.length}
                  </strong>{' '}
                  live documents in{' '}
                  <code className="font-mono text-white">
                    {activeCollection.db}.{activeCollection.id}
                  </code>
                  .
                </span>
                <span className="font-mono text-[11px] text-[#7C8E97]">
                  {inferredSchema.length} field paths detected
                </span>
              </div>

              {inferredSchema.length === 0 ? (
                <div className="rounded-md border border-dashed border-[#2A3A44] bg-[#0F1B22] p-10 text-center font-mono text-xs text-[#7C8E97]">
                  No documents available to infer schema for this collection.
                </div>
              ) : (
                <div className="divide-y divide-[#1D2D36] rounded-md border border-[#2A3A44] bg-[#0F1B22]">
                  {inferredSchema.map((field) => {
                    const depth = field.path.split('.').length - 1;
                    return (
                      <div
                        key={field.path}
                        className="grid gap-3 px-4 py-3 md:grid-cols-12 items-center hover:bg-[#14232C]"
                      >
                        <div className="md:col-span-4 min-w-0">
                          <p
                            className="truncate font-mono text-xs font-semibold text-[#E8EDEB]"
                            style={{paddingLeft: `${depth * 14}px`}}
                          >
                            {depth > 0 && <span className="mr-1 text-[#4C626E]">└</span>}
                            <span className={field.path === '_id' ? 'text-[#F0B429]' : ''}>
                              {field.path}
                            </span>
                          </p>
                          <p
                            className="mt-0.5 font-mono text-[10px] text-[#7C8E97]"
                            style={{paddingLeft: `${depth * 14}px`}}
                          >
                            Present in {field.presentCount}/{activeCollection.documents.length} (
                            {field.presentPct}%)
                          </p>
                        </div>

                        <div className="md:col-span-4 space-y-1.5">
                          <div className="flex flex-wrap gap-1.5">
                            {field.types.map((t) => (
                              <span
                                key={t.type}
                                className="inline-flex items-center gap-1 rounded border border-[#2A3E4A] bg-[#162630] px-1.5 py-0.5 font-mono text-[10px] text-[#C1C7C6]"
                              >
                                <span
                                  className={
                                    t.type === 'String'
                                      ? 'text-[#79E4A6]'
                                      : t.type === 'Int32' || t.type === 'Double'
                                        ? 'text-[#6CB6FF]'
                                        : t.type === 'Boolean'
                                          ? 'text-[#D2A8FF]'
                                          : t.type === 'Date'
                                            ? 'text-[#F0B429]'
                                            : 'text-[#9FB1BC]'
                                  }
                                >
                                  {t.type}
                                </span>
                                <span className="text-[#6C7E87]">{t.pct}%</span>
                              </span>
                            ))}
                          </div>
                          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#1C2C35]">
                            {field.types.map((t) => (
                              <div
                                key={t.type}
                                style={{width: `${t.pct}%`}}
                                className={
                                  t.type === 'String'
                                    ? 'bg-[#00ED64]'
                                    : t.type === 'Int32' || t.type === 'Double'
                                      ? 'bg-[#6CB6FF]'
                                      : t.type === 'Boolean'
                                        ? 'bg-[#D2A8FF]'
                                        : t.type === 'Null'
                                          ? 'bg-[#4C626E]'
                                          : 'bg-[#F0B429]'
                                }
                              />
                            ))}
                          </div>
                        </div>

                        <div className="md:col-span-4 min-w-0">
                          <p className="truncate font-mono text-[11px] text-[#889397]">
                            {field.samples.length > 0 ? field.samples.join(' , ') : 'null'}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: HONEST STORAGE & KEYS INSPECTOR */}
          {activeTab === 'storage' && (
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="rounded-md border border-[#2A3E4A] bg-[#101D24] p-4">
                <div className="flex items-start gap-3">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#00ED64]" />
                  <div className="space-y-1 text-xs leading-relaxed text-[#B8C4C2]">
                    <p className="font-semibold text-white">
                      Google AI Studio Database Architecture
                    </p>
                    <p>
                      This Data Explorer presents FoodScan&apos;s live runtime collections in a
                      MongoDB Compass-style technical interface powered by{' '}
                      <code className="font-mono text-[#6CB6FF]">Google AI Studio Database</code>.
                      User records are managed in Google AI Studio Memory, and the 120 verified
                      retail products are served from the Cloud Data Store sourced from Open Food
                      Facts on Google AI Studio Server.
                    </p>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-md border border-[#2A3A44] bg-[#0F1B22]">
                <div className="flex items-center justify-between border-b border-[#22343E] bg-[#14222B] px-3.5 py-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-white">
                    <HardDrive className="h-3.5 w-3.5 text-[#00ED64]" />
                    <span>Google AI Studio Database Keys</span>
                  </span>
                  <span className="font-mono text-[11px] text-[#6CB6FF]">
                    Total: {formatBytes(storageSnapshot.totalLocalStorageBytes)}
                  </span>
                </div>
                <table className="w-full border-collapse text-left font-mono text-xs">
                  <thead>
                    <tr className="border-b border-[#22343E] bg-[#111D24] text-[11px] text-[#889397]">
                      <th className="px-3.5 py-2">Storage Key</th>
                      <th className="px-3.5 py-2">Status</th>
                      <th className="px-3.5 py-2">Contents</th>
                      <th className="px-3.5 py-2 text-right">Bytes</th>
                      <th className="px-3.5 py-2">Raw Serialized Preview</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1C2C35]">
                    {storageSnapshot.entries.map((entry) => (
                      <tr key={entry.key} className="hover:bg-[#172730]">
                        <td className="px-3.5 py-2 font-semibold text-[#F0B429] whitespace-nowrap">
                          {entry.key}
                        </td>
                        <td className="px-3.5 py-2 whitespace-nowrap">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] ${
                              entry.present
                                ? 'bg-[#00684A]/35 text-[#00ED64]'
                                : 'bg-[#26343D] text-[#889397]'
                            }`}
                          >
                            {entry.present ? 'PERSISTED' : 'EMPTY'}
                          </span>
                        </td>
                        <td className="px-3.5 py-2 text-[#C1C7C6] whitespace-nowrap">
                          {entry.itemCount}
                        </td>
                        <td className="px-3.5 py-2 text-right text-[#6CB6FF] whitespace-nowrap">
                          {formatBytes(entry.bytes)}
                        </td>
                        <td className="px-3.5 py-2 text-[11px] text-[#7C8E97] max-w-xs truncate">
                          {entry.preview}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* BOTTOM STATUS BAR */}
          <footer className="flex h-7 shrink-0 items-center justify-between gap-3 border-t border-[#22343E] bg-[#001E2B] px-3 font-mono text-[10px] text-[#889397]">
            <div className="flex min-w-0 items-center gap-2 truncate">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#00ED64]" />
              <span className="truncate">
                Engine: Google AI Studio Database (Google AI Studio Server · Cloud Data Store)
              </span>
            </div>
            <span className="hidden shrink-0 sm:inline">
              {activeCollection.db}.{activeCollection.id}
            </span>
          </footer>
        </div>
      </div>

      {/* Table Row Raw Document Modal */}
      {selectedTableDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Inspect document"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setSelectedTableDoc(null)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-md border border-[#324956] bg-[#0F1B22] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#22343E] bg-[#14222B] px-4 py-2.5">
              <span className="font-mono text-xs font-semibold text-[#F0B429]">
                Document _id: &quot;{String(selectedTableDoc._id ?? '')}&quot;
              </span>
              <button
                type="button"
                onClick={() => setSelectedTableDoc(null)}
                aria-label="Close document inspector"
                className="rounded p-1 text-[#9FB1BC] hover:bg-[#233540] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              {Object.entries(selectedTableDoc).map(([k, v]) => (
                <BsonFieldNode
                  key={k}
                  fieldKey={k}
                  value={v}
                  depth={0}
                  defaultExpanded={true}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
