import React, {useEffect, useMemo, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {ArrowLeftRight, CheckCircle2, Info, Scale} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatMsg} from '../i18n/translations';
import {parseAndExplainIngredients} from '../utils/ingredients';
import {CatalogProductRecord, NullableNutritionValues} from '../types';
import {ProductVisual} from '../components/ProductVisual';

interface MetricSpec {
  key: keyof NullableNutritionValues;
  label: string;
  unit: string;
  preference: 'lower' | 'higher';
}

const QUICK_PAIRS: {label: string; a: string; b: string}[] = [
  {label: 'Cinnamon Toast Crunch vs Cheerios', a: '0016000122543', b: '0016000170032'},
  {label: 'Coca Cola vs LaCroix Sparkling', a: '0049000050103', b: '0012993441111'},
  {label: 'Oreo vs Blueberry RXBAR', a: '0044000060237', b: '0857777004195'},
  {label: 'Doritos vs Goldfish Crackers', a: '0028400047456', b: '0014100085461'},
];

export const ComparePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {allKnownProducts, getProduct, addComparisonRecord, t} = useApp();

  const metrics: MetricSpec[] = [
    {key: 'calories', label: t.calories, unit: 'kcal', preference: 'lower'},
    {key: 'sugar', label: t.sugar, unit: 'g', preference: 'lower'},
    {key: 'salt', label: t.salt, unit: 'g', preference: 'lower'},
    {key: 'fat', label: t.fat, unit: 'g', preference: 'lower'},
    {key: 'saturatedFat', label: t.saturatedFat, unit: 'g', preference: 'lower'},
    {key: 'protein', label: t.protein, unit: 'g', preference: 'higher'},
    {key: 'fiber', label: t.fiber, unit: 'g', preference: 'higher'},
  ];

  const fallbackA = getProduct('0016000122543')?.barcode ?? allKnownProducts[0].barcode;
  const fallbackB = getProduct('0016000170032')?.barcode ?? allKnownProducts[1].barcode;

  const initialA = searchParams.get('a') || fallbackA;
  const initialB =
    searchParams.get('b') || (initialA === fallbackB ? fallbackA : fallbackB);

  const [productAId, setProductAId] = useState(getProduct(initialA) ? initialA : fallbackA);
  const [productBId, setProductBId] = useState(getProduct(initialB) ? initialB : fallbackB);
  const [unitMode, setUnitMode] = useState<'100' | 'serving'>('100');

  const productA: CatalogProductRecord = getProduct(productAId) ?? allKnownProducts[0];
  const productB: CatalogProductRecord = getProduct(productBId) ?? allKnownProducts[1];

  useEffect(() => {
    setSearchParams({a: productA.barcode, b: productB.barcode}, {replace: true});
    if (productA.barcode !== productB.barcode) {
      addComparisonRecord(productA.barcode, productB.barcode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productA.barcode, productB.barcode]);

  const swapProducts = () => {
    setProductAId(productB.barcode);
    setProductBId(productA.barcode);
  };

  const valsA = unitMode === '100' ? productA.per100 : productA.perServing;
  const valsB = unitMode === '100' ? productB.per100 : productB.perServing;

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
    if (productA.barcode === productB.barcode) {
      return [t.sameProductSelected];
    }
    const notes: string[] = [];

    if (valsA.sugar !== null && valsB.sugar !== null) {
      const diff = Number((valsA.sugar - valsB.sugar).toFixed(1));
      if (Math.abs(diff) >= 0.2) {
        const lower = diff > 0 ? productB : productA;
        notes.push(
          formatMsg(t.hasLower, {
            name: lower.name,
            metric: t.sugar,
            diff: Math.abs(diff),
            unit: 'g',
          }),
        );
      }
    }
    if (valsA.salt !== null && valsB.salt !== null) {
      const diff = Number((valsA.salt - valsB.salt).toFixed(2));
      if (Math.abs(diff) >= 0.05) {
        const lower = diff > 0 ? productB : productA;
        notes.push(
          formatMsg(t.hasLower, {
            name: lower.name,
            metric: t.salt,
            diff: Math.abs(diff),
            unit: 'g',
          }),
        );
      }
    }
    if (valsA.protein !== null && valsB.protein !== null) {
      const diff = Number((valsA.protein - valsB.protein).toFixed(1));
      if (Math.abs(diff) >= 0.5) {
        const higher = diff > 0 ? productA : productB;
        notes.push(
          formatMsg(t.hasHigher, {
            name: higher.name,
            metric: t.protein,
            diff: Math.abs(diff),
            unit: 'g',
          }),
        );
      }
    }
    if (valsA.fat !== null && valsB.fat !== null) {
      const diff = Number((valsA.fat - valsB.fat).toFixed(1));
      if (Math.abs(diff) >= 0.5) {
        const lower = diff > 0 ? productB : productA;
        notes.push(
          formatMsg(t.hasLower, {
            name: lower.name,
            metric: t.fat,
            diff: Math.abs(diff),
            unit: 'g',
          }),
        );
      }
    }
    if (valsA.calories !== null && valsB.calories !== null) {
      const diff = Math.round(valsA.calories - valsB.calories);
      if (Math.abs(diff) >= 5) {
        const lower = diff > 0 ? productB : productA;
        notes.push(
          formatMsg(t.hasLower, {
            name: lower.name,
            metric: t.calories,
            diff: Math.abs(diff),
            unit: ' kcal',
          }),
        );
      }
    }

    return notes.length > 0 ? notes : [t.notOnBothLabels];
  }, [productA, productB, valsA, valsB, t]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[#8B5CF6] dark:text-[#C4B5FD]">
            {t.compareSubtitle}
          </p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            {t.compareTitle}
          </h1>
        </div>

        <div className="inline-flex rounded-xl border-[2.5px] border-[#141414] dark:border-[#4A455C] bg-white dark:bg-[#1D1B24] p-1 shadow-[3px_3px_0px_#141414]">
          <button
            type="button"
            onClick={() => setUnitMode('100')}
            className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
              unitMode === '100'
                ? 'border-2 border-[#141414] bg-[#FFE600] text-[#141414]'
                : 'text-[#141414]/75 dark:text-[#FAF7F0]/75'
            }`}
          >
            {formatMsg(t.per100Unit, {unit: 'g/ml'})}
          </button>
          <button
            type="button"
            onClick={() => setUnitMode('serving')}
            className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
              unitMode === 'serving'
                ? 'border-2 border-[#141414] bg-[#FFE600] text-[#141414]'
                : 'text-[#141414]/75 dark:text-[#FAF7F0]/75'
            }`}
          >
            {t.perServing}
          </button>
        </div>
      </header>

      {/* Popular Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-[#141414]/65 dark:text-[#FAF7F0]/65">
          {t.quickMatchups}
        </span>
        {QUICK_PAIRS.map((pair) => (
          <button
            key={pair.label}
            type="button"
            onClick={() => {
              setProductAId(pair.a);
              setProductBId(pair.b);
            }}
            className="min-h-[38px] rounded-xl border-2 border-[#141414] dark:border-[#4A455C] bg-white dark:bg-[#1D1B24] px-3 py-1 text-xs font-bold transition-colors hover:bg-[#FFE600] hover:text-[#141414] whitespace-nowrap cursor-pointer"
          >
            {pair.label}
          </button>
        ))}
      </div>

      {/* Product A & B Selectors */}
      <section className="grid items-stretch gap-4 md:grid-cols-11">
        <div className="pop-card-alt bg-white dark:bg-[#1D1B24] p-4 md:col-span-5">
          <label htmlFor="select-product-a" className="block text-xs font-extrabold text-[#FF4D94]">
            {t.productA}
          </label>
          <select
            id="select-product-a"
            value={productA.barcode}
            onChange={(e) => setProductAId(e.target.value)}
            className="pop-input mt-1.5 min-h-[44px] w-full bg-[#FAF7F0] dark:bg-[#272433] px-3 text-sm font-bold text-[#141414] dark:text-[#FAF7F0]"
          >
            {allKnownProducts.map((p) => (
              <option key={p.barcode} value={p.barcode}>
                {p.name} — {p.brand} ({p.barcode})
              </option>
            ))}
          </select>

          <div className="mt-4 flex items-center gap-3.5">
            <ProductVisual product={productA} className="h-20 w-24 shrink-0 rounded-xl" />
            <div className="min-w-0">
              <Link
                to={`/product/${encodeURIComponent(productA.barcode)}`}
                className="font-display text-lg font-extrabold hover:underline"
              >
                {productA.name}
              </Link>
              <p className="font-mono-num text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
                {productA.brand} · {productA.barcode}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center md:col-span-1">
          <button
            type="button"
            onClick={swapProducts}
            aria-label={t.swapProducts}
            className="pop-btn flex h-12 w-12 items-center justify-center bg-[#FFE600] text-[#141414] cursor-pointer"
          >
            <ArrowLeftRight className="h-5 w-5" />
          </button>
        </div>

        <div className="pop-card-alt bg-white dark:bg-[#1D1B24] p-4 md:col-span-5">
          <label
            htmlFor="select-product-b"
            className="block text-xs font-extrabold text-[#8B5CF6] dark:text-[#C4B5FD]"
          >
            {t.productB}
          </label>
          <select
            id="select-product-b"
            value={productB.barcode}
            onChange={(e) => setProductBId(e.target.value)}
            className="pop-input mt-1.5 min-h-[44px] w-full bg-[#FAF7F0] dark:bg-[#272433] px-3 text-sm font-bold text-[#141414] dark:text-[#FAF7F0]"
          >
            {allKnownProducts.map((p) => (
              <option key={p.barcode} value={p.barcode}>
                {p.name} — {p.brand} ({p.barcode})
              </option>
            ))}
          </select>

          <div className="mt-4 flex items-center gap-3.5">
            <ProductVisual product={productB} className="h-20 w-24 shrink-0 rounded-xl" />
            <div className="min-w-0">
              <Link
                to={`/product/${encodeURIComponent(productB.barcode)}`}
                className="font-display text-lg font-extrabold hover:underline"
              >
                {productB.name}
              </Link>
              <p className="font-mono-num text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
                {productB.brand} · {productB.barcode}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Metric-by-Metric Matrix */}
      <section className="pop-card bg-white dark:bg-[#1D1B24] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-extrabold">{t.breakdownTitle}</h2>
          <span className="font-mono-num text-xs font-bold text-[#141414]/65 dark:text-[#FAF7F0]/65">
            {unitMode === '100' ? formatMsg(t.per100Unit, {unit: 'g/ml'}) : t.perServing}
          </span>
        </div>

        <div className="mt-5 space-y-5">
          {metrics.map((m) => {
            const aVal = valsA[m.key];
            const bVal = valsB[m.key];
            const bothAvailable = aVal !== null && bVal !== null;
            const maxVal = Math.max(aVal ?? 0, bVal ?? 0, 0.1);
            const isTie = bothAvailable && Math.abs(aVal - bVal) < 0.01;
            const aPreferred =
              bothAvailable &&
              !isTie &&
              (m.preference === 'lower' ? aVal < bVal : aVal > bVal);
            const bPreferred =
              bothAvailable &&
              !isTie &&
              (m.preference === 'lower' ? bVal < aVal : bVal > aVal);

            const winner = aPreferred ? productA : productB;
            const diffNum = bothAvailable ? Number(Math.abs(aVal - bVal).toFixed(2)) : 0;
            const comparativeText = !bothAvailable
              ? t.notOnBothLabels
              : isTie
                ? t.sameValueBoth
                : formatMsg(m.preference === 'lower' ? t.hasLower : t.hasHigher, {
                    name: winner.name,
                    metric: m.label,
                    diff: diffNum,
                    unit: m.unit,
                  });

            return (
              <div
                key={m.key}
                className="border-b-2 border-[#141414]/10 dark:border-white/10 pb-4 last:border-b-0 last:pb-0"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-display text-base font-extrabold">{m.label}</span>
                  <span className="text-xs font-semibold text-[#141414]/70 dark:text-[#FAF7F0]/70">
                    {comparativeText}
                  </span>
                </div>

                <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="truncate pr-2">{productA.name}</span>
                      <span className="font-mono-num whitespace-nowrap">
                        {aVal !== null ? `${aVal} ${m.unit}${aPreferred ? ' ★' : ''}` : t.notListed}
                      </span>
                    </div>
                    <div className="h-3.5 w-full overflow-hidden rounded-md border-2 border-[#141414] dark:border-[#4A455C] bg-[#FAF7F0] dark:bg-[#272433]">
                      {aVal !== null && aVal > 0 && (
                        <div
                          className={`h-full border-r-2 border-[#141414] ${
                            aPreferred ? 'bg-[#38E59D]' : 'bg-[#FF4D94]'
                          }`}
                          style={{
                            width: `${Math.max(5, Math.round((aVal / maxVal) * 100))}%`,
                          }}
                        />
                      )}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="truncate pr-2">{productB.name}</span>
                      <span className="font-mono-num whitespace-nowrap">
                        {bVal !== null ? `${bVal} ${m.unit}${bPreferred ? ' ★' : ''}` : t.notListed}
                      </span>
                    </div>
                    <div className="h-3.5 w-full overflow-hidden rounded-md border-2 border-[#141414] dark:border-[#4A455C] bg-[#FAF7F0] dark:bg-[#272433]">
                      {bVal !== null && bVal > 0 && (
                        <div
                          className={`h-full border-r-2 border-[#141414] ${
                            bPreferred ? 'bg-[#38E59D]' : 'bg-[#8B5CF6]'
                          }`}
                          style={{
                            width: `${Math.max(5, Math.round((bVal / maxVal) * 100))}%`,
                          }}
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Summary & Ingredient Differences */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="pop-card bg-[#FFE600] p-6 text-[#141414] lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <Scale className="h-6 w-6" />
            <h2 className="font-display text-xl font-extrabold">{t.summaryTitle}</h2>
          </div>
          <ul className="mt-4 space-y-2.5 text-sm font-bold">
            {summaryPoints.map((pt) => (
              <li key={pt} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 border-t-2 border-[#141414]/20 pt-3 text-xs font-semibold leading-relaxed text-[#141414]/85">
            <Info className="mr-1 inline h-3.5 w-3.5" />
            {t.summaryDisclaimer}
          </p>
        </section>

        <section className="pop-card bg-white dark:bg-[#1D1B24] p-6 lg:col-span-7">
          <h2 className="font-display text-xl font-extrabold">{t.ingredientDiffTitle}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="text-xs font-extrabold text-[#FF4D94]">
                {formatMsg(t.onlyInProduct, {name: productA.name})}
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs font-semibold">
                {ingredientDiff.onlyA.length === 0 ? (
                  <li className="opacity-60">{t.noneListed}</li>
                ) : (
                  ingredientDiff.onlyA.map((ing) => <li key={ing}>· {ing}</li>)
                )}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-extrabold text-[#8B5CF6] dark:text-[#C4B5FD]">
                {formatMsg(t.onlyInProduct, {name: productB.name})}
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs font-semibold">
                {ingredientDiff.onlyB.length === 0 ? (
                  <li className="opacity-60">{t.noneListed}</li>
                ) : (
                  ingredientDiff.onlyB.map((ing) => <li key={ing}>· {ing}</li>)
                )}
              </ul>
            </div>
          </div>

          <div className="mt-4 border-t-2 border-[#141414]/15 dark:border-white/10 pt-3">
            <p className="text-xs font-bold text-[#141414]/70 dark:text-[#FAF7F0]/70">
              {formatMsg(t.sharedIngredients, {count: ingredientDiff.shared.length})}{' '}
              <span className="font-normal">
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
