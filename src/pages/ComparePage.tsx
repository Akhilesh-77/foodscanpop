import React, {useEffect, useMemo, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {ArrowLeftRight, CheckCircle2, Info, Scale} from 'lucide-react';
import {DEMO_PRODUCTS, getProductById} from '../data/products';
import {useApp} from '../context/AppContext';
import {Product, NutritionValues} from '../types';
import {ProductVisual} from '../components/ProductVisual';

interface MetricSpec {
  key: keyof NutritionValues;
  label: string;
  unit: string;
  preference: 'lower' | 'higher';
}

const METRICS: MetricSpec[] = [
  {key: 'calories', label: 'Calories', unit: 'kcal', preference: 'lower'},
  {key: 'sugar', label: 'Sugar', unit: 'g', preference: 'lower'},
  {key: 'salt', label: 'Salt', unit: 'g', preference: 'lower'},
  {key: 'fat', label: 'Total Fat', unit: 'g', preference: 'lower'},
  {key: 'saturatedFat', label: 'Saturated Fat', unit: 'g', preference: 'lower'},
  {key: 'protein', label: 'Protein', unit: 'g', preference: 'higher'},
  {key: 'fiber', label: 'Fiber', unit: 'g', preference: 'higher'},
];

const QUICK_PAIRS: {label: string; a: string; b: string}[] = [
  {label: 'Honey Cereal vs Rolled Oats', a: 'zap-os-honey', b: 'oats-plain-pop'},
  {label: 'Berry Soda vs Lime Sparkling', a: 'berry-fizzz-soda', b: 'citrus-spark-water'},
  {label: 'Nacho Chips vs Chickpea Puffs', a: 'crunchy-triangles-nacho', b: 'roasted-chickpea-puffs'},
  {label: 'Instant Ramen vs Lentil Cup', a: 'spicy-cup-noodles', b: 'lentil-quinoa-bowl'},
];

export const ComparePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {addComparisonRecord} = useApp();

  const initialA = searchParams.get('a') || 'zap-os-honey';
  const defaultB = initialA === 'oats-plain-pop' ? 'zap-os-honey' : 'oats-plain-pop';
  const initialB = searchParams.get('b') || defaultB;

  const [productAId, setProductAId] = useState(
    getProductById(initialA) ? initialA : 'zap-os-honey',
  );
  const [productBId, setProductBId] = useState(
    getProductById(initialB) ? initialB : defaultB,
  );
  const [unitMode, setUnitMode] = useState<'100' | 'serving'>('100');

  const productA: Product = getProductById(productAId) ?? DEMO_PRODUCTS[0];
  const productB: Product = getProductById(productBId) ?? DEMO_PRODUCTS[1];

  useEffect(() => {
    setSearchParams({a: productA.id, b: productB.id}, {replace: true});
    if (productA.id !== productB.id) {
      addComparisonRecord(productA.id, productB.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productA.id, productB.id]);

  const swapProducts = () => {
    setProductAId(productB.id);
    setProductBId(productA.id);
  };

  const valsA = unitMode === '100' ? productA.per100 : productA.perServing;
  const valsB = unitMode === '100' ? productB.per100 : productB.perServing;

  const ingredientDiff = useMemo(() => {
    const namesA = productA.ingredients.map((i) => i.name);
    const namesB = productB.ingredients.map((i) => i.name);
    const lowerB = new Set(namesB.map((n) => n.toLowerCase()));
    const lowerA = new Set(namesA.map((n) => n.toLowerCase()));

    return {
      shared: namesA.filter((n) => lowerB.has(n.toLowerCase())),
      onlyA: namesA.filter((n) => !lowerB.has(n.toLowerCase())),
      onlyB: namesB.filter((n) => !lowerA.has(n.toLowerCase())),
    };
  }, [productA, productB]);

  const summaryPoints = useMemo(() => {
    if (productA.id === productB.id) {
      return ['You selected the exact same product in both slots — pick a second product to see differences.'];
    }
    const notes: string[] = [];
    const suffix = unitMode === '100' ? 'per 100g/ml' : 'per serving';

    const sugarDiff = Number((valsA.sugar - valsB.sugar).toFixed(1));
    if (Math.abs(sugarDiff) >= 0.2) {
      const lowerProd = sugarDiff > 0 ? productB : productA;
      notes.push(
        `${lowerProd.name} has ${Math.abs(sugarDiff)}g less sugar ${suffix}.`,
      );
    }

    const saltDiff = Number((valsA.salt - valsB.salt).toFixed(2));
    if (Math.abs(saltDiff) >= 0.05) {
      const lowerProd = saltDiff > 0 ? productB : productA;
      notes.push(
        `${lowerProd.name} has ${Math.abs(saltDiff)}g less salt ${suffix}.`,
      );
    }

    const proteinDiff = Number((valsA.protein - valsB.protein).toFixed(1));
    if (Math.abs(proteinDiff) >= 0.5) {
      const higherProd = proteinDiff > 0 ? productA : productB;
      notes.push(
        `${higherProd.name} supplies ${Math.abs(proteinDiff)}g more protein ${suffix}.`,
      );
    }

    const fatDiff = Number((valsA.fat - valsB.fat).toFixed(1));
    if (Math.abs(fatDiff) >= 0.5) {
      const lowerProd = fatDiff > 0 ? productB : productA;
      notes.push(
        `${lowerProd.name} contains ${Math.abs(fatDiff)}g less total fat ${suffix}.`,
      );
    }

    const calDiff = Math.round(valsA.calories - valsB.calories);
    if (Math.abs(calDiff) >= 5) {
      const lowerProd = calDiff > 0 ? productB : productA;
      notes.push(
        `${lowerProd.name} is ${Math.abs(calDiff)} kcal lower in energy ${suffix}.`,
      );
    }

    return notes;
  }, [productA, productB, valsA, valsB, unitMode]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[#8B5CF6] dark:text-[#C4B5FD]">
            Objective Side-by-Side Breakdown · Demo Dataset
          </p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            Product Comparison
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
            Per 100g / 100ml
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
            Per Serving
          </button>
        </div>
      </header>

      {/* Quick Preset Pairs */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-[#141414]/65 dark:text-[#FAF7F0]/65">
          Popular pairs:
        </span>
        {QUICK_PAIRS.map((pair) => (
          <button
            key={pair.label}
            type="button"
            onClick={() => {
              setProductAId(pair.a);
              setProductBId(pair.b);
            }}
            className="min-h-[38px] rounded-xl border-2 border-[#141414] dark:border-[#4A455C] bg-white dark:bg-[#1D1B24] px-3 py-1 text-xs font-bold hover:bg-[#FFE600] hover:text-[#141414] transition-colors whitespace-nowrap cursor-pointer"
          >
            {pair.label}
          </button>
        ))}
      </div>

      {/* Product A & Product B Selectors */}
      <section className="grid items-stretch gap-4 md:grid-cols-11">
        {/* Product A */}
        <div className="pop-card-alt bg-white dark:bg-[#1D1B24] p-4 md:col-span-5">
          <label htmlFor="select-product-a" className="block text-xs font-extrabold text-[#FF4D94]">
            Product A
          </label>
          <select
            id="select-product-a"
            value={productA.id}
            onChange={(e) => setProductAId(e.target.value)}
            className="pop-input mt-1.5 min-h-[44px] w-full bg-[#FAF7F0] dark:bg-[#272433] px-3 text-sm font-bold text-[#141414] dark:text-[#FAF7F0]"
          >
            {DEMO_PRODUCTS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.category})
              </option>
            ))}
          </select>

          <div className="mt-4 flex items-center gap-3.5">
            <ProductVisual product={productA} className="h-20 w-24 shrink-0 rounded-xl" />
            <div className="min-w-0">
              <Link
                to={`/product/${productA.id}`}
                className="font-display text-lg font-extrabold hover:underline"
              >
                {productA.name}
              </Link>
              <p className="text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
                {productA.brand} · ${productA.priceUsd.toFixed(2)} · {productA.servingLabel}
              </p>
            </div>
          </div>
        </div>

        {/* Center Swap Control */}
        <div className="flex items-center justify-center md:col-span-1">
          <button
            type="button"
            onClick={swapProducts}
            aria-label="Swap Product A and Product B"
            className="pop-btn flex h-12 w-12 items-center justify-center bg-[#FFE600] text-[#141414] cursor-pointer"
          >
            <ArrowLeftRight className="h-5 w-5" />
          </button>
        </div>

        {/* Product B */}
        <div className="pop-card-alt bg-white dark:bg-[#1D1B24] p-4 md:col-span-5">
          <label htmlFor="select-product-b" className="block text-xs font-extrabold text-[#8B5CF6] dark:text-[#C4B5FD]">
            Product B
          </label>
          <select
            id="select-product-b"
            value={productB.id}
            onChange={(e) => setProductBId(e.target.value)}
            className="pop-input mt-1.5 min-h-[44px] w-full bg-[#FAF7F0] dark:bg-[#272433] px-3 text-sm font-bold text-[#141414] dark:text-[#FAF7F0]"
          >
            {DEMO_PRODUCTS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.category})
              </option>
            ))}
          </select>

          <div className="mt-4 flex items-center gap-3.5">
            <ProductVisual product={productB} className="h-20 w-24 shrink-0 rounded-xl" />
            <div className="min-w-0">
              <Link
                to={`/product/${productB.id}`}
                className="font-display text-lg font-extrabold hover:underline"
              >
                {productB.name}
              </Link>
              <p className="text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
                {productB.brand} · ${productB.priceUsd.toFixed(2)} · {productB.servingLabel}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Side-by-Side Metric Matrix */}
      <section className="pop-card bg-white dark:bg-[#1D1B24] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-extrabold">
            Nutrient-by-Nutrient Breakdown
          </h2>
          <span className="font-mono-num text-xs font-bold text-[#141414]/65 dark:text-[#FAF7F0]/65">
            Unit: {unitMode === '100' ? 'Per 100g / 100ml' : 'Per labeled serving'}
          </span>
        </div>

        <div className="mt-5 space-y-5">
          {METRICS.map((m) => {
            const aVal = valsA[m.key];
            const bVal = valsB[m.key];
            const maxVal = Math.max(aVal, bVal, 0.1);
            const isTie = Math.abs(aVal - bVal) < 0.01;
            const aPreferred =
              !isTie && (m.preference === 'lower' ? aVal < bVal : aVal > bVal);
            const bPreferred =
              !isTie && (m.preference === 'lower' ? bVal < aVal : bVal > aVal);

            const comparativeText = isTie
              ? 'Same value for both products'
              : aPreferred
                ? `${productA.name} has ${m.preference === 'lower' ? 'lower' : 'higher'} ${m.label.toLowerCase()} (${Number(Math.abs(aVal - bVal).toFixed(2))}${m.unit} difference)`
                : `${productB.name} has ${m.preference === 'lower' ? 'lower' : 'higher'} ${m.label.toLowerCase()} (${Number(Math.abs(aVal - bVal).toFixed(2))}${m.unit} difference)`;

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
                  {/* Bar A */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="truncate pr-2">{productA.name}</span>
                      <span className="font-mono-num whitespace-nowrap">
                        {aVal} {m.unit} {aPreferred ? '★' : ''}
                      </span>
                    </div>
                    <div className="h-3.5 w-full overflow-hidden rounded-md border-2 border-[#141414] dark:border-[#4A455C] bg-[#FAF7F0] dark:bg-[#272433]">
                      <div
                        className={`h-full border-r-2 border-[#141414] ${
                          aPreferred ? 'bg-[#38E59D]' : 'bg-[#FF4D94]'
                        }`}
                        style={{width: `${aVal === 0 ? 0 : Math.max(5, Math.round((aVal / maxVal) * 100))}%`}}
                      />
                    </div>
                  </div>

                  {/* Bar B */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="truncate pr-2">{productB.name}</span>
                      <span className="font-mono-num whitespace-nowrap">
                        {bVal} {m.unit} {bPreferred ? '★' : ''}
                      </span>
                    </div>
                    <div className="h-3.5 w-full overflow-hidden rounded-md border-2 border-[#141414] dark:border-[#4A455C] bg-[#FAF7F0] dark:bg-[#272433]">
                      <div
                        className={`h-full border-r-2 border-[#141414] ${
                          bPreferred ? 'bg-[#38E59D]' : 'bg-[#8B5CF6]'
                        }`}
                        style={{width: `${bVal === 0 ? 0 : Math.max(5, Math.round((bVal / maxVal) * 100))}%`}}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Summary + Ingredient Differences */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="pop-card bg-[#FFE600] p-6 text-[#141414] lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <Scale className="h-6 w-6" />
            <h2 className="font-display text-xl font-extrabold">Comparison Summary</h2>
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
            Comparative notes reflect individual nutrient figures only (lower sugar/salt/fat/calories or higher protein/fiber). Individual dietary needs vary; this app does not label foods as universally &ldquo;healthy&rdquo; or &ldquo;unhealthy&rdquo;.
          </p>
        </section>

        <section className="pop-card bg-white dark:bg-[#1D1B24] p-6 lg:col-span-7">
          <h2 className="font-display text-xl font-extrabold">Ingredient Differences</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="text-xs font-extrabold text-[#FF4D94]">
                Unique to {productA.name} ({ingredientDiff.onlyA.length})
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs font-semibold">
                {ingredientDiff.onlyA.length === 0 ? (
                  <li className="opacity-60">None</li>
                ) : (
                  ingredientDiff.onlyA.map((ing) => <li key={ing}>· {ing}</li>)
                )}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-extrabold text-[#8B5CF6] dark:text-[#C4B5FD]">
                Unique to {productB.name} ({ingredientDiff.onlyB.length})
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs font-semibold">
                {ingredientDiff.onlyB.length === 0 ? (
                  <li className="opacity-60">None</li>
                ) : (
                  ingredientDiff.onlyB.map((ing) => <li key={ing}>· {ing}</li>)
                )}
              </ul>
            </div>
          </div>

          <div className="mt-4 border-t-2 border-[#141414]/15 dark:border-white/10 pt-3">
            <p className="text-xs font-bold text-[#141414]/70 dark:text-[#FAF7F0]/70">
              Shared ingredients ({ingredientDiff.shared.length}):{' '}
              <span className="font-normal">
                {ingredientDiff.shared.length > 0
                  ? ingredientDiff.shared.join(', ')
                  : 'No identical ingredient entries between these two products.'}
              </span>
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
