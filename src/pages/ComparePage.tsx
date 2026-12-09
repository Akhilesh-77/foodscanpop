import React, {useEffect, useMemo, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {
  ArrowLeftRight,
  CheckCircle2,
  Globe,
  Info,
  Loader2,
  Plus,
  Scale,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatMsg} from '../i18n/translations';
import {searchOpenFoodFactsLive} from '../services/foodApi';
import {
  calculateFoodHealthScore,
  HealthScoreResult,
  saltToSodiumMg,
} from '../utils/healthScore';
import {parseAndExplainIngredients} from '../utils/ingredients';
import {normalizeBarcode} from '../utils/barcode';
import {CatalogProductRecord, NullableNutritionValues} from '../types';
import {ProductVisual} from '../components/ProductVisual';
import {getVerdictTheme, HealthScoreInline} from '../components/HealthScoreCard';

interface MetricSpec {
  key: keyof NullableNutritionValues;
  label: string;
  unit: string;
  preference: 'lower' | 'higher';
}

const QUICK_PAIRS: {a: string; b: string; nameA: string; nameB: string}[] = [
  {
    a: '0016000122543',
    b: '0016000170032',
    nameA: 'Cinnamon Toast Crunch',
    nameB: 'Cheerios',
  },
  {
    a: '0049000050103',
    b: '0012993441111',
    nameA: 'Coca Cola',
    nameB: 'LaCroix Sparkling',
  },
  {
    a: '0044000060237',
    b: '0857777004195',
    nameA: 'Oreo',
    nameB: 'Blueberry RXBAR',
  },
  {
    a: '0028400047456',
    b: '0014100085461',
    nameA: 'Doritos',
    nameB: 'Goldfish Crackers',
  },
];

interface ProductSlotPickerProps {
  slotLabel: string;
  product: CatalogProductRecord;
  scoreResult: HealthScoreResult;
  allProducts: CatalogProductRecord[];
  onSelect: (product: CatalogProductRecord) => void;
  onRemove?: () => void;
}

const ProductSlotPicker: React.FC<ProductSlotPickerProps> = ({
  slotLabel,
  product,
  scoreResult,
  allProducts,
  onSelect,
  onRemove,
}) => {
  const {t} = useApp();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [apiResults, setApiResults] = useState<CatalogProductRecord[]>([]);
  const [searchingApi, setSearchingApi] = useState(false);
  const [apiSearched, setApiSearched] = useState(false);

  const localFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allProducts.slice(0, 18);
    const norm = normalizeBarcode(q);
    return allProducts
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.barcode.includes(norm),
      )
      .slice(0, 18);
  }, [allProducts, query]);

  const handleApiSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 2) return;
    setSearchingApi(true);
    setApiSearched(true);
    const hits = await searchOpenFoodFactsLive(query.trim());
    setApiResults(hits);
    setSearchingApi(false);
  };

  const theme = getVerdictTheme(scoreResult.verdict);
  const VerdictIcon = theme.icon;
  const verdictShort =
    scoreResult.verdict === 'recommended'
      ? t.verdictRecommendedShort
      : scoreResult.verdict === 'limit'
        ? t.verdictLimitShort
        : scoreResult.verdict === 'avoid'
          ? t.verdictAvoidShort
          : t.verdictInsufficient;

  const choose = (item: CatalogProductRecord) => {
    onSelect(item);
    setPickerOpen(false);
    setQuery('');
    setApiResults([]);
    setApiSearched(false);
  };

  return (
    <div className="fs-card flex flex-col justify-between p-4">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
            {slotLabel}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span>{pickerOpen ? t.close : t.tabSearch}</span>
            </button>
            {onRemove && (
              <button
                type="button"
                onClick={onRemove}
                aria-label={t.compareRemoveThird}
                title={t.compareRemoveThird}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:text-slate-400 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Selected Product Summary */}
        <div className="mt-3 flex items-center gap-3">
          <ProductVisual product={product} className="h-16 w-20 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1">
            <Link
              to={`/product/${encodeURIComponent(product.barcode)}`}
              className="line-clamp-2 font-display text-sm font-bold leading-snug text-slate-900 hover:text-teal-700 hover:underline dark:text-white dark:hover:text-teal-300"
            >
              {product.name}
            </Link>
            <p className="mt-0.5 truncate font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
              {product.brand} · {product.barcode}
            </p>
          </div>
        </div>

        {/* Compact Health Score Bar inside slot card */}
        <div className={`mt-3.5 rounded-xl border p-3 ${theme.surface}`}>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className={`inline-flex items-center gap-1 font-semibold ${theme.text}`}>
              <VerdictIcon className="h-3.5 w-3.5 shrink-0" />
              <span>{verdictShort}</span>
            </span>
            <span className={`font-mono-num text-sm font-bold ${theme.text}`}>
              {scoreResult.score !== null ? `${scoreResult.score}%` : '—'}
            </span>
          </div>
          {scoreResult.score !== null && (
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/80 dark:bg-slate-900/70">
              <div
                className={`h-full rounded-full ${theme.barFill}`}
                style={{width: `${Math.max(4, scoreResult.score)}%`}}
              />
            </div>
          )}
        </div>
      </div>

      {/* Quick Select Dropdown when search panel closed */}
      {!pickerOpen ? (
        <select
          aria-label={slotLabel}
          value={product.barcode}
          onChange={(e) => {
            const match = allProducts.find((p) => p.barcode === e.target.value);
            if (match) onSelect(match);
          }}
          className="fs-input mt-3.5 min-h-[40px] w-full px-3 text-xs font-medium"
        >
          {allProducts.map((p) => (
            <option key={p.barcode} value={p.barcode}>
              {p.name} — {p.brand}
            </option>
          ))}
        </select>
      ) : (
        <div className="mt-3.5 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/70">
          <form onSubmit={handleApiSearch} className="flex gap-1.5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.compareSearchPlaceholder}
                className="fs-input min-h-[38px] w-full pl-8 pr-2.5 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={searchingApi || query.trim().length < 2}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-teal-700 px-2.5 text-[11px] font-semibold text-white hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600 cursor-pointer whitespace-nowrap"
            >
              {searchingApi ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Globe className="h-3.5 w-3.5" />
              )}
              <span>{t.compareSearchApiBtn}</span>
            </button>
          </form>

          {/* Live Open Food Facts API Results */}
          {apiSearched && (
            <div className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                {t.compareApiBadge}
              </p>
              {searchingApi ? (
                <p className="py-2 text-xs text-slate-500">{t.compareSearchingApi}</p>
              ) : apiResults.length === 0 ? (
                <p className="py-1.5 text-xs text-slate-500">{t.compareNoApiHits}</p>
              ) : (
                <ul className="max-h-40 divide-y divide-slate-200/80 overflow-y-auto rounded-lg border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950">
                  {apiResults.map((item) => (
                    <li key={item.barcode}>
                      <button
                        type="button"
                        onClick={() => choose(item)}
                        className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-xs hover:bg-teal-50/70 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900 dark:text-white">
                            {item.name}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">{item.brand}</p>
                        </div>
                        <HealthScoreInline product={item} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Local Catalog Matches */}
          <div className="space-y-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t.compareLocalBadge} ({localFiltered.length})
            </p>
            <ul className="max-h-44 divide-y divide-slate-200/80 overflow-y-auto rounded-lg border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950">
              {localFiltered.map((item) => (
                <li key={item.barcode}>
                  <button
                    type="button"
                    onClick={() => choose(item)}
                    className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900 dark:text-white">
                        {item.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">{item.brand}</p>
                    </div>
                    <HealthScoreInline product={item} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};

export const ComparePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {allKnownProducts, getProduct, cacheProduct, addComparisonRecord, t} = useApp();

  const metrics: MetricSpec[] = [
    {key: 'calories', label: t.energyCalories, unit: 'kcal', preference: 'lower'},
    {key: 'sugar', label: t.sugar, unit: 'g', preference: 'lower'},
    {key: 'salt', label: t.saltAndSodium, unit: 'g', preference: 'lower'},
    {key: 'fat', label: t.totalFat, unit: 'g', preference: 'lower'},
    {key: 'saturatedFat', label: t.saturatedFat, unit: 'g', preference: 'lower'},
    {key: 'protein', label: t.protein, unit: 'g', preference: 'higher'},
    {key: 'fiber', label: t.fiber, unit: 'g', preference: 'higher'},
  ];

  const fallbackA = getProduct('0016000122543')?.barcode ?? allKnownProducts[0].barcode;
  const fallbackB = getProduct('0016000170032')?.barcode ?? allKnownProducts[1].barcode;
  const fallbackC = getProduct('0857777004195')?.barcode ?? allKnownProducts[2]?.barcode;

  const initialA = searchParams.get('a') || fallbackA;
  const initialB =
    searchParams.get('b') || (initialA === fallbackB ? fallbackA : fallbackB);
  const initialC = searchParams.get('c') || '';

  const [productAId, setProductAId] = useState(getProduct(initialA) ? initialA : fallbackA);
  const [productBId, setProductBId] = useState(getProduct(initialB) ? initialB : fallbackB);
  const [productCId, setProductCId] = useState<string | null>(
    initialC && getProduct(initialC) ? initialC : null,
  );
  const [unitMode, setUnitMode] = useState<'100' | 'serving'>('100');

  const productA: CatalogProductRecord = getProduct(productAId) ?? allKnownProducts[0];
  const productB: CatalogProductRecord = getProduct(productBId) ?? allKnownProducts[1];
  const productC: CatalogProductRecord | null = productCId
    ? getProduct(productCId) ?? null
    : null;

  const comparedProducts = useMemo(
    () => (productC ? [productA, productB, productC] : [productA, productB]),
    [productA, productB, productC],
  );

  const scoreResults = useMemo(
    () => comparedProducts.map((p) => calculateFoodHealthScore(p)),
    [comparedProducts],
  );

  useEffect(() => {
    const nextParams: Record<string, string> = {
      a: productA.barcode,
      b: productB.barcode,
    };
    if (productC) nextParams.c = productC.barcode;
    setSearchParams(nextParams, {replace: true});
    if (productA.barcode !== productB.barcode) {
      addComparisonRecord(productA.barcode, productB.barcode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productA.barcode, productB.barcode, productC?.barcode]);

  const swapProducts = () => {
    setProductAId(productB.barcode);
    setProductBId(productA.barcode);
  };

  const selectForSlot = (slot: 'a' | 'b' | 'c', prod: CatalogProductRecord) => {
    cacheProduct(prod);
    if (slot === 'a') setProductAId(prod.barcode);
    else if (slot === 'b') setProductBId(prod.barcode);
    else setProductCId(prod.barcode);
  };

  const valueSets = useMemo(
    () => comparedProducts.map((p) => (unitMode === '100' ? p.per100 : p.perServing)),
    [comparedProducts, unitMode],
  );

  // Determine winning index(es) for a numeric array
  const getBestIndices = (
    vals: (number | null)[],
    preference: 'lower' | 'higher',
  ): Set<number> => {
    const valid = vals
      .map((v, i) => ({v, i}))
      .filter((item): item is {v: number; i: number} => item.v !== null);
    if (valid.length < 2) return new Set();
    const target =
      preference === 'lower'
        ? Math.min(...valid.map((x) => x.v))
        : Math.max(...valid.map((x) => x.v));
    const winners = valid.filter((x) => Math.abs(x.v - target) < 0.01);
    if (winners.length === valid.length) return new Set(); // all tied
    return new Set(winners.map((x) => x.i));
  };

  const bestScoreIndices = useMemo(
    () => getBestIndices(scoreResults.map((r) => r.score), 'higher'),
    [scoreResults],
  );

  const ingredientDiff = useMemo(() => {
    const namesA = parseAndExplainIngredients(productA.ingredientsText, t).map((i) => i.name);
    const namesB = parseAndExplainIngredients(productB.ingredientsText, t).map((i) => i.name);
    const lowerB = new Set(namesB.map((n) => n.toLowerCase()));
    const lowerA = new Set(namesA.map((n) => n.toLowerCase()));

    return {
      shared: namesA.filter((n) => lowerB.has(n.toLowerCase())),
      onlyA: namesA.filter((n) => !lowerB.has(n.toLowerCase())).slice(0, 10),
      onlyB: namesB.filter((n) => !lowerA.has(n.toLowerCase())).slice(0, 10),
    };
  }, [productA.ingredientsText, productB.ingredientsText, t]);

  const summaryPoints = useMemo(() => {
    if (productA.barcode === productB.barcode && !productC) {
      return [t.sameProductSelected];
    }
    const notes: string[] = [];

    const checkMetric = (
      key: keyof NullableNutritionValues,
      metricLabel: string,
      unit: string,
      preference: 'lower' | 'higher',
      minDelta: number,
    ) => {
      const pairs = comparedProducts
        .map((p, i) => ({p, v: valueSets[i][key]}))
        .filter((x): x is {p: CatalogProductRecord; v: number} => x.v !== null);
      if (pairs.length < 2) return;
      const sorted = [...pairs].sort((x, y) =>
        preference === 'lower' ? x.v - y.v : y.v - x.v,
      );
      const best = sorted[0];
      const worst = sorted[sorted.length - 1];
      const diff = Number(Math.abs(worst.v - best.v).toFixed(2));
      if (diff >= minDelta) {
        notes.push(
          formatMsg(preference === 'lower' ? t.hasLower : t.hasHigher, {
            name: best.p.name,
            metric: metricLabel,
            diff,
            unit,
          }),
        );
      }
    };

    checkMetric('sugar', t.sugar, 'g', 'lower', 0.2);
    checkMetric('salt', t.salt, 'g', 'lower', 0.05);
    checkMetric('protein', t.protein, 'g', 'higher', 0.5);
    checkMetric('saturatedFat', t.saturatedFat, 'g', 'lower', 0.3);
    checkMetric('calories', t.calories, ' kcal', 'lower', 5);

    return notes.length > 0 ? notes : [t.notOnBothLabels];
  }, [comparedProducts, valueSets, productA.barcode, productB.barcode, productC, t]);

  const barColors = [
    'bg-teal-600 dark:bg-teal-500',
    'bg-sky-600 dark:bg-sky-500',
    'bg-indigo-600 dark:bg-indigo-500',
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
            {t.compareSubtitle}
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            {t.compareTitle}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!productC && fallbackC && (
            <button
              type="button"
              onClick={() => setProductCId(fallbackC)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
              <span>{t.compareAddThird}</span>
            </button>
          )}

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setUnitMode('100')}
              className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                unitMode === '100'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {formatMsg(t.per100Unit, {unit: 'g/ml'})}
            </button>
            <button
              type="button"
              onClick={() => setUnitMode('serving')}
              className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                unitMode === 'serving'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.perServing}
            </button>
          </div>
        </div>
      </header>

      {/* Quick Matchups */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {t.quickMatchups}
        </span>
        {QUICK_PAIRS.map((pair) => (
          <button
            key={`${pair.a}-${pair.b}`}
            type="button"
            onClick={() => {
              setProductAId(pair.a);
              setProductBId(pair.b);
            }}
            className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-teal-500 hover:bg-teal-50 hover:text-teal-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-teal-950/40 whitespace-nowrap cursor-pointer"
          >
            {pair.nameA} {t.versusLabel} {pair.nameB}
          </button>
        ))}
      </div>

      {/* Product Selector Cards (2 or 3 slots) with Live Open Food Facts Search */}
      <section className="space-y-3">
        <div
          className={`grid gap-4 ${
            productC ? 'lg:grid-cols-3' : 'md:grid-cols-11 items-stretch'
          }`}
        >
          <div className={productC ? '' : 'md:col-span-5'}>
            <ProductSlotPicker
              slotLabel={t.productA}
              product={productA}
              scoreResult={scoreResults[0]}
              allProducts={allKnownProducts}
              onSelect={(p) => selectForSlot('a', p)}
            />
          </div>

          {!productC && (
            <div className="flex items-center justify-center md:col-span-1">
              <button
                type="button"
                onClick={swapProducts}
                aria-label={t.swapProducts}
                title={t.swapProducts}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-teal-700 shadow-xs transition-colors hover:bg-teal-50 dark:border-slate-700 dark:bg-slate-900 dark:text-teal-400 cursor-pointer"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className={productC ? '' : 'md:col-span-5'}>
            <ProductSlotPicker
              slotLabel={t.productB}
              product={productB}
              scoreResult={scoreResults[1]}
              allProducts={allKnownProducts}
              onSelect={(p) => selectForSlot('b', p)}
            />
          </div>

          {productC && scoreResults[2] && (
            <div>
              <ProductSlotPicker
                slotLabel={t.compareProductC}
                product={productC}
                scoreResult={scoreResults[2]}
                allProducts={allKnownProducts}
                onSelect={(p) => selectForSlot('c', p)}
                onRemove={() => setProductCId(null)}
              />
            </div>
          )}
        </div>

        {productC && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setProductCId(null)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-rose-700 dark:text-slate-400 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>{t.compareRemoveThird}</span>
            </button>
          </div>
        )}
      </section>

      {/* Complete Side-by-Side Comparison Table */}
      <section className="fs-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white sm:text-lg">
            {t.compareTableTitle}
          </h2>
          <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
            {unitMode === '100' ? formatMsg(t.per100Unit, {unit: 'g/ml'}) : t.perServing}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/70">
                <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t.compareTableMetric}
                </th>
                {comparedProducts.map((p) => (
                  <th key={p.barcode} className="px-5 py-3.5">
                    <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {p.name}
                    </p>
                    <p className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                      {p.brand}
                    </p>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {/* Food Health Score Row */}
              <tr>
                <td className="px-5 py-3.5 font-semibold text-slate-700 dark:text-slate-200">
                  {t.compareHealthScoreRow}
                </td>
                {scoreResults.map((res, idx) => {
                  const isBest = bestScoreIndices.has(idx);
                  return (
                    <td
                      key={comparedProducts[idx].barcode}
                      className={`px-5 py-3.5 ${
                        isBest ? 'bg-emerald-50/60 dark:bg-emerald-950/25' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-base font-bold text-slate-900 dark:text-white">
                          {res.score !== null ? `${res.score}%` : '—'}
                        </span>
                        {isBest && (
                          <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            · {t.compareBetterHighlight}
                          </span>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>

              {/* Eat / Limit / Avoid Recommendation Row */}
              <tr>
                <td className="px-5 py-3.5 font-semibold text-slate-700 dark:text-slate-200">
                  {t.compareVerdictRow}
                </td>
                {scoreResults.map((res, idx) => {
                  const theme = getVerdictTheme(res.verdict);
                  const Icon = theme.icon;
                  const label =
                    res.verdict === 'recommended'
                      ? t.verdictRecommendedShort
                      : res.verdict === 'limit'
                        ? t.verdictLimitShort
                        : res.verdict === 'avoid'
                          ? t.verdictAvoidShort
                          : t.verdictInsufficient;
                  return (
                    <td key={comparedProducts[idx].barcode} className="px-5 py-3.5">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${theme.text}`}>
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{label}</span>
                      </span>
                    </td>
                  );
                })}
              </tr>

              {/* Nutrition Metrics Rows */}
              {metrics.map((m) => {
                const rawVals = valueSets.map((v) => v[m.key]);
                const winners = getBestIndices(rawVals, m.preference);
                return (
                  <tr key={m.key}>
                    <td className="px-5 py-3.5 font-medium text-slate-700 dark:text-slate-300">
                      {m.label}
                    </td>
                    {rawVals.map((val, idx) => {
                      const isBest = winners.has(idx);
                      const sodium = m.key === 'salt' ? saltToSodiumMg(val) : null;
                      return (
                        <td
                          key={comparedProducts[idx].barcode}
                          className={`px-5 py-3.5 ${
                            isBest ? 'bg-emerald-50/60 dark:bg-emerald-950/25' : ''
                          }`}
                        >
                          {val === null ? (
                            <span className="text-xs text-slate-400">{t.notListed}</span>
                          ) : (
                            <div>
                              <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                                {val} {m.unit}
                              </span>
                              {sodium !== null && (
                                <span className="ml-1.5 font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                                  ({sodium} mg Na)
                                </span>
                              )}
                              {isBest && (
                                <span className="ml-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                  · {t.compareBetterHighlight}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}

              {/* Allergens Row */}
              <tr>
                <td className="px-5 py-3.5 font-medium text-slate-700 dark:text-slate-300">
                  {t.compareAllergensRow}
                </td>
                {comparedProducts.map((p) => (
                  <td
                    key={p.barcode}
                    className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300"
                  >
                    {p.allergens.length > 0 ? p.allergens.join(', ') : t.noAllergensListed}
                  </td>
                ))}
              </tr>

              {/* Source Row */}
              <tr>
                <td className="px-5 py-3.5 font-medium text-slate-700 dark:text-slate-300">
                  {t.compareSourceRow}
                </td>
                {comparedProducts.map((p) => (
                  <td
                    key={p.barcode}
                    className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400"
                  >
                    {p.verificationStatus === 'user_submitted'
                      ? t.userEntryBadge
                      : p.dataSource.toLowerCase().includes('live')
                        ? t.compareApiBadge
                        : t.compareLocalBadge}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Visual Horizontal Comparison Bars */}
      <section className="fs-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white sm:text-lg">
            {t.compareVisualBarsTitle}
          </h2>
          <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
            {unitMode === '100' ? formatMsg(t.per100Unit, {unit: 'g/ml'}) : t.perServing}
          </span>
        </div>

        <div className="mt-5 space-y-5">
          {metrics.map((m) => {
            const rawVals = valueSets.map((v) => v[m.key]);
            const maxVal = Math.max(...rawVals.map((v) => v ?? 0), 0.1);
            const winners = getBestIndices(rawVals, m.preference);

            return (
              <div
                key={m.key}
                className="border-b border-slate-100 pb-4 last:border-b-0 last:pb-0 dark:border-slate-800"
              >
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{m.label}</p>
                <div className="mt-2.5 space-y-2.5">
                  {comparedProducts.map((prod, idx) => {
                    const val = rawVals[idx];
                    const isBest = winners.has(idx);
                    return (
                      <div key={prod.barcode} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                            {prod.name}
                          </span>
                          <span className="font-mono-num font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            {val !== null ? `${val} ${m.unit}` : t.notListed}
                            {isBest && (
                              <span className="ml-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                                ({t.compareBetterHighlight})
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          {val !== null && val > 0 && (
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                isBest
                                  ? 'bg-emerald-600 dark:bg-emerald-500'
                                  : barColors[idx % barColors.length]
                              }`}
                              style={{
                                width: `${Math.max(4, Math.round((val / maxVal) * 100))}%`,
                              }}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Summary & Ingredient Differences */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-teal-200 bg-teal-50/70 p-6 text-slate-900 dark:border-teal-800/70 dark:bg-teal-950/35 dark:text-slate-100 lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <Scale className="h-5 w-5 text-teal-700 dark:text-teal-400" />
            <h2 className="font-display text-lg font-bold">{t.summaryTitle}</h2>
          </div>
          <ul className="mt-4 space-y-2.5 text-sm font-medium">
            {summaryPoints.map((pt) => (
              <li key={pt} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 border-t border-teal-200/80 pt-3 text-xs leading-relaxed text-slate-600 dark:border-teal-800/70 dark:text-slate-300">
            <Info className="mr-1 inline h-3.5 w-3.5" />
            {t.summaryDisclaimer}
          </p>
        </section>

        <section className="fs-card p-6 lg:col-span-7">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {t.ingredientDiffTitle}
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                {formatMsg(t.onlyInProduct, {name: productA.name})}
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                {ingredientDiff.onlyA.length === 0 ? (
                  <li className="text-slate-400">{t.noneListed}</li>
                ) : (
                  ingredientDiff.onlyA.map((ing) => <li key={ing}>· {ing}</li>)
                )}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-sky-700 dark:text-sky-400">
                {formatMsg(t.onlyInProduct, {name: productB.name})}
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                {ingredientDiff.onlyB.length === 0 ? (
                  <li className="text-slate-400">{t.noneListed}</li>
                ) : (
                  ingredientDiff.onlyB.map((ing) => <li key={ing}>· {ing}</li>)
                )}
              </ul>
            </div>
          </div>

          <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {formatMsg(t.sharedIngredients, {count: ingredientDiff.shared.length})}{' '}
              <span className="font-normal text-slate-500 dark:text-slate-400">
                {ingredientDiff.shared.length > 0
                  ? ingredientDiff.shared.join(', ')
                  : t.noSharedIngredients}
              </span>
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
