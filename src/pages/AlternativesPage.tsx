import React, {useMemo, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {ArrowLeftRight, RotateCcw, Sparkles} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatMsg, TranslationBundle} from '../i18n/translations';
import {CatalogProductRecord, DietaryTag} from '../types';
import {ProductVisual} from '../components/ProductVisual';

const DIET_FILTERS: DietaryTag[] = [
  'Vegetarian',
  'Vegan',
  'Gluten-Free',
  'Dairy-Free',
  'Low-Sugar Focus',
  'High-Protein Focus',
];

function explainAlternative(
  base: CatalogProductRecord,
  candidate: CatalogProductRecord,
  t: TranslationBundle,
): string[] {
  const reasons: string[] = [];

  if (base.per100.sugar !== null && candidate.per100.sugar !== null) {
    const delta = Number((base.per100.sugar - candidate.per100.sugar).toFixed(1));
    if (delta > 0.5)
      reasons.push(formatMsg(t.lessSugarReason, {diff: delta, unit: candidate.unitType}));
  }
  if (base.per100.salt !== null && candidate.per100.salt !== null) {
    const delta = Number((base.per100.salt - candidate.per100.salt).toFixed(2));
    if (delta > 0.1)
      reasons.push(formatMsg(t.lessSaltReason, {diff: delta, unit: candidate.unitType}));
  }
  if (base.per100.fat !== null && candidate.per100.fat !== null) {
    const delta = Number((base.per100.fat - candidate.per100.fat).toFixed(1));
    if (delta > 1.0)
      reasons.push(formatMsg(t.lessFatReason, {diff: delta, unit: candidate.unitType}));
  }
  if (base.per100.protein !== null && candidate.per100.protein !== null) {
    const delta = Number((candidate.per100.protein - base.per100.protein).toFixed(1));
    if (delta > 1.0)
      reasons.push(formatMsg(t.moreProteinReason, {diff: delta, unit: candidate.unitType}));
  }
  if (base.per100.fiber !== null && candidate.per100.fiber !== null) {
    const delta = Number((candidate.per100.fiber - base.per100.fiber).toFixed(1));
    if (delta > 1.0)
      reasons.push(formatMsg(t.moreFiberReason, {diff: delta, unit: candidate.unitType}));
  }

  return reasons.length > 0 ? reasons : [t.sameCategoryReason];
}

export const AlternativesPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {allKnownProducts, getProduct, preferences, t} = useApp();

  const defaultBase = getProduct('0016000122543')?.barcode ?? allKnownProducts[0].barcode;
  const initialBaseId = searchParams.get('for') || defaultBase;
  const [baseId, setBaseId] = useState(getProduct(initialBaseId) ? initialBaseId : defaultBase);
  const [selectedDiets, setSelectedDiets] = useState<DietaryTag[]>(
    preferences.dietaryPreferences,
  );
  const [sameCategoryOnly, setSameCategoryOnly] = useState(true);
  const [lowerSugarOnly, setLowerSugarOnly] = useState(false);

  const baseProduct = getProduct(baseId) ?? allKnownProducts[0];

  const handleSelectBase = (nextId: string) => {
    setBaseId(nextId);
    setSearchParams({for: nextId}, {replace: true});
  };

  const toggleDiet = (tag: DietaryTag) => {
    setSelectedDiets((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
    );
  };

  const candidates = useMemo(() => {
    return allKnownProducts
      .filter((p) => {
        if (p.barcode === baseProduct.barcode) return false;
        if (sameCategoryOnly && p.category !== baseProduct.category) return false;
        if (
          lowerSugarOnly &&
          (p.per100.sugar === null ||
            baseProduct.per100.sugar === null ||
            p.per100.sugar >= baseProduct.per100.sugar)
        ) {
          return false;
        }
        if (
          selectedDiets.length > 0 &&
          !selectedDiets.every((tag) => p.dietaryTags.includes(tag))
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (a.per100.sugar ?? 999) - (b.per100.sugar ?? 999))
      .slice(0, 18);
  }, [allKnownProducts, baseProduct, sameCategoryOnly, lowerSugarOnly, selectedDiets]);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold text-[#8B5CF6] dark:text-[#C4B5FD]">
          {t.alternativesSubtitle}
        </p>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">
          {t.alternativesTitle}
        </h1>
        <p className="mt-1 text-sm text-[#141414]/75 dark:text-[#FAF7F0]/75">
          {t.alternativesDesc}
        </p>
      </header>

      <section className="pop-card bg-white dark:bg-[#1D1B24] p-5 sm:p-6 space-y-5">
        <div className="grid items-center gap-4 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <label htmlFor="base-product-select" className="block text-xs font-extrabold">
              {t.findAlternativesFor}
            </label>
            <select
              id="base-product-select"
              value={baseProduct.barcode}
              onChange={(e) => handleSelectBase(e.target.value)}
              className="pop-input mt-1.5 min-h-[46px] w-full bg-[#FAF7F0] dark:bg-[#272433] px-3.5 text-sm font-bold text-[#141414] dark:text-[#FAF7F0]"
            >
              {allKnownProducts.map((p) => (
                <option key={p.barcode} value={p.barcode}>
                  {p.name} — {p.brand} ({t.categories[p.category]})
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
                {baseProduct.per100.sugar !== null
                  ? `${baseProduct.per100.sugar}g ${t.sugar}`
                  : t.notListed}{' '}
                ·{' '}
                {baseProduct.per100.protein !== null
                  ? `${baseProduct.per100.protein}g ${t.protein}`
                  : t.notListed}{' '}
                / 100{baseProduct.unitType}
              </p>
            </div>
          </div>
        </div>

        {/* Scope & Dietary Filters */}
        <div className="flex flex-wrap items-center gap-2 border-t-2 border-[#141414]/10 dark:border-white/10 pt-4">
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
              ? `${t.sameCategory} (${t.categories[baseProduct.category]})`
              : t.allCategories}
          </button>

          <button
            type="button"
            onClick={() => setLowerSugarOnly((v) => !v)}
            className={`min-h-[38px] rounded-xl border-2 border-[#141414] dark:border-[#4A455C] px-3.5 py-1 text-xs font-bold whitespace-nowrap cursor-pointer ${
              lowerSugarOnly
                ? 'bg-[#FFE600] text-[#141414]'
                : 'bg-[#FAF7F0] dark:bg-[#272433]'
            }`}
          >
            {lowerSugarOnly ? `✓ ${t.lowerSugarOnly}` : t.lowerSugarOnly}
          </button>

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
                {active ? `✓ ${t.dietaryTags[tag]}` : t.dietaryTags[tag]}
              </button>
            );
          })}

          {(selectedDiets.length > 0 || lowerSugarOnly || !sameCategoryOnly) && (
            <button
              type="button"
              onClick={() => {
                setSelectedDiets([]);
                setLowerSugarOnly(false);
                setSameCategoryOnly(true);
              }}
              className="inline-flex min-h-[38px] items-center gap-1 px-2 text-xs font-bold underline underline-offset-4 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.reset}</span>
            </button>
          )}
        </div>
      </section>

      {candidates.length === 0 ? (
        <div className="pop-card-alt bg-white dark:bg-[#1D1B24] p-8 text-center">
          <Sparkles className="mx-auto h-8 w-8 text-[#8B5CF6]" />
          <h2 className="mt-3 font-display text-xl font-extrabold">{t.noAlternativesMatch}</h2>
          <p className="mt-1 text-xs text-[#141414]/70 dark:text-[#FAF7F0]/70">
            {t.noAlternativesDesc}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            {sameCategoryOnly && (
              <button
                type="button"
                onClick={() => setSameCategoryOnly(false)}
                className="pop-btn min-h-[44px] bg-[#FFE600] px-4 py-2 text-xs font-extrabold text-[#141414] cursor-pointer"
              >
                {t.includeAllCategories}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedDiets([]);
                setLowerSugarOnly(false);
              }}
              className="pop-btn min-h-[44px] bg-[#FAF7F0] dark:bg-[#272433] px-4 py-2 text-xs font-bold cursor-pointer"
            >
              {t.clearFilters}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {candidates.map((item) => {
            const reasons = explainAlternative(baseProduct, item, t);
            return (
              <article
                key={item.barcode}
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
                        {item.brand} · {t.categories[item.category]}
                      </p>
                      <h2 className="mt-0.5 font-display text-lg font-extrabold leading-snug">
                        {item.name}
                      </h2>
                      <p className="mt-1 font-mono-num text-xs font-bold">
                        {item.per100.calories !== null
                          ? `${item.per100.calories} kcal`
                          : t.notListed}{' '}
                        ·{' '}
                        {item.per100.sugar !== null
                          ? `${item.per100.sugar}g ${t.sugar}`
                          : t.notListed}{' '}
                        ·{' '}
                        {item.per100.protein !== null
                          ? `${item.per100.protein}g ${t.protein}`
                          : t.notListed}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 rounded-xl border-2 border-[#141414] dark:border-[#3E3A4D] bg-[#C7F9E2] dark:bg-[#19382B] p-3.5 text-[#141414] dark:text-[#FAF7F0]">
                    <p className="text-xs font-extrabold">
                      {formatMsg(t.whySuggested, {name: baseProduct.name})}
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
                    to={`/compare?a=${encodeURIComponent(baseProduct.barcode)}&b=${encodeURIComponent(item.barcode)}`}
                    className="pop-btn inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 bg-[#FFE600] px-4 py-2 text-xs font-extrabold text-[#141414] whitespace-nowrap"
                  >
                    <ArrowLeftRight className="h-4 w-4" />
                    <span>{t.compareSideBySide}</span>
                  </Link>
                  <Link
                    to={`/product/${encodeURIComponent(item.barcode)}`}
                    className="pop-btn inline-flex min-h-[44px] items-center justify-center bg-[#FAF7F0] dark:bg-[#272433] px-4 py-2 text-xs font-bold whitespace-nowrap"
                  >
                    {t.details}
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
