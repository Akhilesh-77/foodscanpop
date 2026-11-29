import React, {useMemo, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {ArrowLeftRight, Filter, RotateCcw, Sparkles} from 'lucide-react';
import {DEMO_PRODUCTS, getProductById} from '../data/products';
import {useApp} from '../context/AppContext';
import {DietaryTag, Product} from '../types';
import {ProductVisual} from '../components/ProductVisual';

type PriceFilter = 'all' | 'under3' | '3to4' | 'over4';

const DIET_FILTERS: DietaryTag[] = [
  'Vegetarian',
  'Vegan',
  'Gluten-Free',
  'Dairy-Free',
  'Nut-Free',
  'Low-Sugar Focus',
  'High-Protein Focus',
];

function explainAlternative(base: Product, candidate: Product): string[] {
  const reasons: string[] = [];
  const sugarDelta = Number((base.per100.sugar - candidate.per100.sugar).toFixed(1));
  const saltDelta = Number((base.per100.salt - candidate.per100.salt).toFixed(2));
  const fatDelta = Number((base.per100.fat - candidate.per100.fat).toFixed(1));
  const proteinDelta = Number((candidate.per100.protein - base.per100.protein).toFixed(1));
  const fiberDelta = Number((candidate.per100.fiber - base.per100.fiber).toFixed(1));
  const priceDelta = Number((base.priceUsd - candidate.priceUsd).toFixed(2));

  if (sugarDelta > 0.5) {
    reasons.push(`${sugarDelta}g less sugar per 100${candidate.unitType}`);
  }
  if (saltDelta > 0.1) {
    reasons.push(`${saltDelta}g less salt per 100${candidate.unitType}`);
  }
  if (fatDelta > 1.0) {
    reasons.push(`${fatDelta}g less fat per 100${candidate.unitType}`);
  }
  if (proteinDelta > 1.0) {
    reasons.push(`+${proteinDelta}g more protein per 100${candidate.unitType}`);
  }
  if (fiberDelta > 1.0) {
    reasons.push(`+${fiberDelta}g more fiber per 100${candidate.unitType}`);
  }
  if (priceDelta > 0.15) {
    reasons.push(`$${priceDelta.toFixed(2)} lower estimated price`);
  }
  if (candidate.ingredients.length < base.ingredients.length) {
    reasons.push(
      `Shorter ingredient list (${candidate.ingredients.length} vs ${base.ingredients.length} items)`,
    );
  }

  return reasons.length > 0
    ? reasons
    : [`Similar ${candidate.category.toLowerCase()} option with distinct ingredients`];
}

export const AlternativesPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {preferences} = useApp();

  const initialBaseId = searchParams.get('for') || 'zap-os-honey';
  const [baseId, setBaseId] = useState(
    getProductById(initialBaseId) ? initialBaseId : 'zap-os-honey',
  );
  const [priceFilter, setPriceFilter] = useState<PriceFilter>('all');
  const [selectedDiets, setSelectedDiets] = useState<DietaryTag[]>(
    preferences.dietaryPreferences,
  );
  const [sameCategoryOnly, setSameCategoryOnly] = useState(true);

  const baseProduct = getProductById(baseId) ?? DEMO_PRODUCTS[0];

  const handleSelectBase = (nextId: string) => {
    setBaseId(nextId);
    setSearchParams({for: nextId}, {replace: true});
  };

  const toggleDiet = (tag: DietaryTag) => {
    setSelectedDiets((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const candidates = useMemo(() => {
    return DEMO_PRODUCTS.filter((p) => {
      if (p.id === baseProduct.id) return false;
      if (sameCategoryOnly && p.category !== baseProduct.category) return false;
      if (priceFilter === 'under3' && p.priceUsd >= 3) return false;
      if (priceFilter === '3to4' && (p.priceUsd < 3 || p.priceUsd > 4)) return false;
      if (priceFilter === 'over4' && p.priceUsd <= 4) return false;
      if (
        selectedDiets.length > 0 &&
        !selectedDiets.every((tag) => p.dietaryTags.includes(tag))
      ) {
        return false;
      }
      return true;
    }).sort((a, b) => a.per100.sugar - b.per100.sugar);
  }, [baseProduct, sameCategoryOnly, priceFilter, selectedDiets]);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold text-[#8B5CF6] dark:text-[#C4B5FD]">
          Curated Demo Catalog Swaps · Zero Fabricated Items
        </p>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">
          Better Alternatives
        </h1>
        <p className="mt-1 text-sm text-[#141414]/75 dark:text-[#FAF7F0]/75">
          Pick a product to view similar items from the demonstration catalog and see exact numeric reasons for each suggestion.
        </p>
      </header>

      {/* Base Product Picker + Filters */}
      <section className="pop-card bg-white dark:bg-[#1D1B24] p-5 sm:p-6 space-y-5">
        <div className="grid gap-4 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6">
            <label htmlFor="base-product-select" className="block text-xs font-extrabold">
              Find alternatives for:
            </label>
            <select
              id="base-product-select"
              value={baseProduct.id}
              onChange={(e) => handleSelectBase(e.target.value)}
              className="pop-input mt-1.5 min-h-[46px] w-full bg-[#FAF7F0] dark:bg-[#272433] px-3.5 text-sm font-bold text-[#141414] dark:text-[#FAF7F0]"
            >
              {DEMO_PRODUCTS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.category} (${p.priceUsd.toFixed(2)})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3.5 rounded-xl border-2 border-[#141414] dark:border-[#3E3A4D] bg-[#FAF7F0] dark:bg-[#272433] p-3 lg:col-span-6">
            <ProductVisual product={baseProduct} className="h-16 w-20 shrink-0 rounded-lg" />
            <div className="min-w-0">
              <p className="truncate font-display text-base font-extrabold">
                {baseProduct.name}
              </p>
              <p className="font-mono-num text-xs text-[#141414]/70 dark:text-[#FAF7F0]/70">
                {baseProduct.per100.sugar}g sugar · {baseProduct.per100.protein}g protein ·{' '}
                {baseProduct.per100.salt}g salt / 100{baseProduct.unitType}
              </p>
            </div>
          </div>
        </div>

        {/* Price & Scope Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-[#141414]/10 dark:border-white/10 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-bold">
              <Filter className="h-3.5 w-3.5" />
              Price:
            </span>
            {(
              [
                {id: 'all', label: 'All Prices'},
                {id: 'under3', label: 'Under $3.00'},
                {id: '3to4', label: '$3.00–$4.00'},
                {id: 'over4', label: 'Over $4.00'},
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPriceFilter(opt.id)}
                className={`min-h-[38px] rounded-xl border-2 border-[#141414] dark:border-[#4A455C] px-3 py-1 text-xs font-bold whitespace-nowrap cursor-pointer ${
                  priceFilter === opt.id
                    ? 'bg-[#FFE600] text-[#141414]'
                    : 'bg-[#FAF7F0] dark:bg-[#272433]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setSameCategoryOnly((v) => !v)}
            className={`min-h-[38px] rounded-xl border-2 border-[#141414] dark:border-[#4A455C] px-3.5 py-1 text-xs font-bold whitespace-nowrap cursor-pointer ${
              sameCategoryOnly
                ? 'bg-[#38E59D] text-[#141414]'
                : 'bg-[#FAF7F0] dark:bg-[#272433]'
            }`}
          >
            {sameCategoryOnly
              ? `Same category only (${baseProduct.category})`
              : 'Showing all categories'}
          </button>
        </div>

        {/* Dietary Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold">Dietary:</span>
          {DIET_FILTERS.map((tag) => {
            const active = selectedDiets.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleDiet(tag)}
                className={`min-h-[38px] rounded-xl border-2 border-[#141414] dark:border-[#4A455C] px-3 py-1 text-xs font-bold whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#8B5CF6] text-white'
                    : 'bg-[#FAF7F0] dark:bg-[#272433]'
                }`}
              >
                {active ? `✓ ${tag}` : tag}
              </button>
            );
          })}
          {(selectedDiets.length > 0 || priceFilter !== 'all' || !sameCategoryOnly) && (
            <button
              type="button"
              onClick={() => {
                setSelectedDiets([]);
                setPriceFilter('all');
                setSameCategoryOnly(true);
              }}
              className="inline-flex min-h-[38px] items-center gap-1 px-2 text-xs font-bold underline underline-offset-4 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </section>

      {/* Results */}
      {candidates.length === 0 ? (
        <div className="pop-card-alt bg-white dark:bg-[#1D1B24] p-8 text-center">
          <Sparkles className="mx-auto h-8 w-8 text-[#8B5CF6]" />
          <h2 className="mt-3 font-display text-xl font-extrabold">
            No demo items match those exact filters
          </h2>
          <p className="mt-1 text-xs text-[#141414]/70 dark:text-[#FAF7F0]/70">
            We never invent fake items to fill empty results. Try expanding beyond &ldquo;{baseProduct.category}&rdquo; or clearing a dietary/price filter.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            {sameCategoryOnly && (
              <button
                type="button"
                onClick={() => setSameCategoryOnly(false)}
                className="pop-btn min-h-[44px] bg-[#FFE600] px-4 py-2 text-xs font-extrabold text-[#141414] cursor-pointer"
              >
                Include All Categories
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedDiets([]);
                setPriceFilter('all');
              }}
              className="pop-btn min-h-[44px] bg-[#FAF7F0] dark:bg-[#272433] px-4 py-2 text-xs font-bold cursor-pointer"
            >
              Clear Filters
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {candidates.map((item) => {
            const reasons = explainAlternative(baseProduct, item);
            return (
              <article
                key={item.id}
                className="pop-card-alt flex flex-col justify-between bg-white dark:bg-[#1D1B24] p-5"
              >
                <div>
                  <div className="flex items-start gap-4">
                    <ProductVisual
                      product={item}
                      className="h-24 w-28 shrink-0 rounded-[12px]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#141414]/60 dark:text-[#FAF7F0]/60">
                        {item.brand} · {item.category} · ${item.priceUsd.toFixed(2)}
                      </p>
                      <h2 className="mt-0.5 font-display text-lg font-extrabold leading-snug">
                        {item.name}
                      </h2>
                      <p className="mt-1 font-mono-num text-xs font-bold">
                        {item.per100.calories} kcal · {item.per100.sugar}g sugar ·{' '}
                        {item.per100.protein}g protein / 100{item.unitType}
                      </p>
                    </div>
                  </div>

                  {/* Why Suggested */}
                  <div className="mt-4 rounded-xl border-2 border-[#141414] dark:border-[#3E3A4D] bg-[#C7F9E2] dark:bg-[#19382B] p-3.5 text-[#141414] dark:text-[#FAF7F0]">
                    <p className="text-xs font-extrabold">
                      Why suggested vs {baseProduct.name}:
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs font-semibold">
                      {reasons.map((r) => (
                        <li key={r}>· {r}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2.5">
                  <Link
                    to={`/compare?a=${baseProduct.id}&b=${item.id}`}
                    className="pop-btn inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 bg-[#FFE600] px-4 py-2 text-xs font-extrabold text-[#141414] whitespace-nowrap"
                  >
                    <ArrowLeftRight className="h-4 w-4" />
                    <span>Compare Side-by-Side</span>
                  </Link>
                  <Link
                    to={`/product/${item.id}`}
                    className="pop-btn inline-flex min-h-[44px] items-center justify-center bg-[#FAF7F0] dark:bg-[#272433] px-4 py-2 text-xs font-bold whitespace-nowrap"
                  >
                    Details
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
