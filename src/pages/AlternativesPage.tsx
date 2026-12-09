import React, {useMemo, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {ArrowLeftRight, RotateCcw, Sparkles} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatMsg, TranslationBundle} from '../i18n/translations';
import {CatalogProductRecord, DietaryTag} from '../types';
import {ProductVisual} from '../components/ProductVisual';
import {HealthScoreInline} from '../components/HealthScoreCard';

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
        <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
          {t.alternativesSubtitle}
        </p>
        <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          {t.alternativesTitle}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.alternativesDesc}</p>
      </header>

      <section className="fs-card space-y-5 p-5 sm:p-6">
        <div className="grid items-center gap-4 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <label
              htmlFor="base-product-select"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              {t.findAlternativesFor}
            </label>
            <select
              id="base-product-select"
              value={baseProduct.barcode}
              onChange={(e) => handleSelectBase(e.target.value)}
              className="fs-input mt-1.5 min-h-[44px] w-full px-3.5 text-sm font-medium"
            >
              {allKnownProducts.map((p) => (
                <option key={p.barcode} value={p.barcode}>
                  {p.name} — {p.brand} ({t.categories[p.category]})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/70 lg:col-span-6">
            <ProductVisual product={baseProduct} className="h-16 w-20 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="truncate font-display text-sm font-bold text-slate-900 dark:text-white">
                {baseProduct.name}
              </p>
              <HealthScoreInline product={baseProduct} />
              <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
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
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setSameCategoryOnly((v) => !v)}
            className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              sameCategoryOnly
                ? 'border-teal-600 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-100'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            {sameCategoryOnly
              ? `${t.sameCategory} (${t.categories[baseProduct.category]})`
              : t.allCategories}
          </button>

          <button
            type="button"
            onClick={() => setLowerSugarOnly((v) => !v)}
            className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              lowerSugarOnly
                ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-100'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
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
                className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'border-teal-600 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-600'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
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
              className="inline-flex min-h-[36px] items-center gap-1 px-2 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.reset}</span>
            </button>
          )}
        </div>
      </section>

      {candidates.length === 0 ? (
        <div className="fs-card p-8 text-center">
          <Sparkles className="mx-auto h-8 w-8 text-teal-700 dark:text-teal-400" />
          <h2 className="mt-3 font-display text-lg font-bold">{t.noAlternativesMatch}</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {t.noAlternativesDesc}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5">
            {sameCategoryOnly && (
              <button
                type="button"
                onClick={() => setSameCategoryOnly(false)}
                className="min-h-[40px] rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 cursor-pointer"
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
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
            >
              {t.clearFilters}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {candidates.map((item) => {
            const reasons = explainAlternative(baseProduct, item, t);
            return (
              <article key={item.barcode} className="fs-card flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start gap-4">
                    <ProductVisual product={item} className="h-22 w-26 shrink-0 rounded-xl" />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {item.brand} · {t.categories[item.category]}
                      </p>
                      <h2 className="font-display text-base font-bold leading-snug text-slate-900 dark:text-white">
                        {item.name}
                      </h2>
                      <HealthScoreInline product={item} showBar />
                      <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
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

                  <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-emerald-950 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-100">
                    <p className="text-xs font-semibold">
                      {formatMsg(t.whySuggested, {name: baseProduct.name})}
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs opacity-90">
                      {reasons.map((r) => (
                        <li key={r}>· {r}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2.5">
                  <Link
                    to={`/compare?a=${encodeURIComponent(baseProduct.barcode)}&b=${encodeURIComponent(item.barcode)}`}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 whitespace-nowrap"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    <span>{t.compareSideBySide}</span>
                  </Link>
                  <Link
                    to={`/product/${encodeURIComponent(item.barcode)}`}
                    className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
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
