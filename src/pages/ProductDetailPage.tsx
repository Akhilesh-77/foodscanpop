import React, {useState} from 'react';
import {Link, useNavigate, useParams} from 'react-router-dom';
import {
  ArrowLeft,
  ArrowLeftRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  Plus,
  Sparkles,
} from 'lucide-react';
import {getNutritionalHighlights, getProductById} from '../data/products';
import {useApp} from '../context/AppContext';
import {ProductVisual} from '../components/ProductVisual';

export const ProductDetailPage: React.FC = () => {
  const {id} = useParams<{id: string}>();
  const navigate = useNavigate();
  const {savedIds, toggleSavedProduct, loggedTodayIds, toggleLoggedToday, preferences} = useApp();
  const [unitMode, setUnitMode] = useState<'serving' | '100'>('serving');
  const [expandedIngredient, setExpandedIngredient] = useState<string | null>(null);

  const product = id ? getProductById(id) : undefined;

  if (!product) {
    return (
      <div className="pop-card mx-auto max-w-lg bg-white dark:bg-[#1D1B24] p-8 text-center">
        <h1 className="font-display text-2xl font-extrabold">Product not found</h1>
        <p className="mt-2 text-sm text-[#141414]/70 dark:text-[#FAF7F0]/70">
          This item is not in the FoodScan POP demonstration catalog.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Link
            to="/scan"
            className="pop-btn inline-flex min-h-[44px] items-center bg-[#FFE600] px-5 py-2 text-sm font-bold text-[#141414]"
          >
            Open Scanner
          </Link>
          <Link
            to="/home"
            className="pop-btn inline-flex min-h-[44px] items-center bg-[#FAF7F0] dark:bg-[#272433] px-5 py-2 text-sm font-bold"
          >
            Go Home
          </Link>
        </div>
      </div>
    );
  }

  const isSaved = savedIds.includes(product.id);
  const isLogged = loggedTodayIds.includes(product.id);
  const values = unitMode === 'serving' ? product.perServing : product.per100;
  const highlights = getNutritionalHighlights(product);

  const matchingDietPrefs = preferences.dietaryPreferences.filter((pref) =>
    product.dietaryTags.includes(pref),
  );

  const nutritionBars = [
    {
      label: 'Calories',
      value: values.calories,
      unit: 'kcal',
      max: unitMode === 'serving' ? 500 : 600,
      color: 'bg-[#FFE600]',
    },
    {
      label: 'Sugar',
      value: values.sugar,
      unit: 'g',
      max: unitMode === 'serving' ? 40 : 35,
      color: 'bg-[#FF4D94]',
    },
    {
      label: 'Protein',
      value: values.protein,
      unit: 'g',
      max: unitMode === 'serving' ? 25 : 30,
      color: 'bg-[#38E59D]',
    },
    {
      label: 'Fat',
      value: values.fat,
      unit: 'g',
      subtext: `of which saturated: ${values.saturatedFat}g`,
      max: unitMode === 'serving' ? 25 : 35,
      color: 'bg-[#8B5CF6]',
    },
    {
      label: 'Salt',
      value: values.salt,
      unit: 'g',
      max: unitMode === 'serving' ? 2.5 : 3.5,
      color: 'bg-[#FFE600]',
    },
    {
      label: 'Fiber',
      value: values.fiber,
      unit: 'g',
      max: unitMode === 'serving' ? 15 : 15,
      color: 'bg-[#38E59D]',
    },
  ];

  const toneStyle = {
    mint: 'bg-[#C7F9E2] dark:bg-[#19382B] text-[#141414] dark:text-[#FAF7F0]',
    yellow: 'bg-[#FFF59D] dark:bg-[#3A3418] text-[#141414] dark:text-[#FAF7F0]',
    pink: 'bg-[#FFD0E3] dark:bg-[#3A1E2D] text-[#141414] dark:text-[#FAF7F0]',
    violet: 'bg-[#E5DBFF] dark:bg-[#2B2142] text-[#141414] dark:text-[#FAF7F0]',
  };

  return (
    <div className="space-y-6">
      {/* Top Back Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="pop-btn inline-flex min-h-[44px] items-center gap-2 bg-white dark:bg-[#1D1B24] px-4 py-2 text-sm font-bold cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>

        <p className="font-mono-num text-xs font-bold text-[#141414]/65 dark:text-[#FAF7F0]/65">
          EAN {product.barcode} · Demonstration Sample
        </p>
      </div>

      {/* Hero Product Split */}
      <section className="pop-card grid items-stretch gap-6 bg-white dark:bg-[#1D1B24] p-5 sm:p-7 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <ProductVisual product={product} className="aspect-[4/3] w-full rounded-[16px] lg:h-full" />
        </div>

        <div className="flex flex-col justify-between gap-5 lg:col-span-7">
          <div>
            <p className="text-xs font-bold text-[#141414]/65 dark:text-[#FAF7F0]/65">
              {product.brand} · {product.category} · ${product.priceUsd.toFixed(2)} est.
            </p>
            <h1 className="mt-1 font-display text-3xl font-extrabold leading-tight sm:text-4xl">
              {product.name}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#141414]/80 dark:text-[#FAF7F0]/80">
              {product.shortNote} Serving size: <strong>{product.servingLabel}</strong>.
            </p>

            {/* Unboxed dietary metadata with typographic separators */}
            <div className="mt-3 text-xs font-semibold text-[#141414]/70 dark:text-[#FAF7F0]/70">
              <span>Dietary notes: </span>
              {product.dietaryTags.join(' · ')}
            </div>

            {matchingDietPrefs.length > 0 && (
              <p className="mt-2 text-xs font-bold text-[#141414] dark:text-[#38E59D]">
                Matches your preferences: {matchingDietPrefs.join(' · ')}
              </p>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => toggleSavedProduct(product.id)}
              className={`pop-btn inline-flex min-h-[46px] items-center gap-2 px-4 py-2 text-sm font-bold whitespace-nowrap cursor-pointer ${
                isSaved
                  ? 'bg-[#FF4D94] text-[#141414]'
                  : 'bg-[#FAF7F0] dark:bg-[#272433] text-[#141414] dark:text-[#FAF7F0]'
              }`}
            >
              <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
              <span>{isSaved ? 'Saved' : 'Save Item'}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleLoggedToday(product.id)}
              className={`pop-btn inline-flex min-h-[46px] items-center gap-2 px-4 py-2 text-sm font-bold whitespace-nowrap cursor-pointer ${
                isLogged
                  ? 'bg-[#38E59D] text-[#141414]'
                  : 'bg-[#FAF7F0] dark:bg-[#272433] text-[#141414] dark:text-[#FAF7F0]'
              }`}
            >
              {isLogged ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              <span>{isLogged ? 'Logged Today' : 'Log Serving'}</span>
            </button>

            <Link
              to={`/compare?a=${product.id}`}
              className="pop-btn inline-flex min-h-[46px] items-center gap-2 bg-[#FFE600] px-5 py-2 text-sm font-extrabold text-[#141414] whitespace-nowrap"
            >
              <ArrowLeftRight className="h-4 w-4" />
              <span>Compare</span>
            </Link>

            <Link
              to={`/alternatives?for=${product.id}`}
              className="pop-btn inline-flex min-h-[46px] items-center gap-2 bg-[#8B5CF6] px-4 py-2 text-sm font-bold text-white whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4" />
              <span>Similar Options</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Nutritional Highlights (Objective numeric callouts) */}
      {highlights.length > 0 && (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {highlights.map((h) => (
            <div
              key={h.label}
              className={`pop-card-alt p-4 ${toneStyle[h.tone]}`}
            >
              <p className="font-display text-base font-extrabold">{h.label}</p>
              <p className="mt-1 font-mono-num text-xs font-semibold opacity-85">
                {h.detail}
              </p>
            </div>
          ))}
        </section>
      )}

      {/* Nutrition Facts + Ingredients 2-Column */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Nutrition Breakdown */}
        <section className="pop-card bg-white dark:bg-[#1D1B24] p-6 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-extrabold">Nutrition Breakdown</h2>
              <p className="text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
                {unitMode === 'serving'
                  ? `Showing per serving (${product.servingLabel})`
                  : `Showing per 100${product.unitType}`}
              </p>
            </div>

            <div className="inline-flex rounded-xl border-2 border-[#141414] dark:border-[#4A455C] bg-[#FAF7F0] dark:bg-[#272433] p-1">
              <button
                type="button"
                onClick={() => setUnitMode('serving')}
                className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-bold whitespace-nowrap cursor-pointer ${
                  unitMode === 'serving'
                    ? 'bg-[#FFE600] text-[#141414] border border-[#141414]'
                    : 'text-[#141414]/70 dark:text-[#FAF7F0]/70'
                }`}
              >
                Per Serving
              </button>
              <button
                type="button"
                onClick={() => setUnitMode('100')}
                className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-bold whitespace-nowrap cursor-pointer ${
                  unitMode === '100'
                    ? 'bg-[#FFE600] text-[#141414] border border-[#141414]'
                    : 'text-[#141414]/70 dark:text-[#FAF7F0]/70'
                }`}
              >
                Per 100{product.unitType}
              </button>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            {nutritionBars.map((row) => {
              const widthPct = Math.min(100, Math.max(4, Math.round((row.value / row.max) * 100)));
              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <span className="text-sm font-bold">{row.label}</span>
                      {row.subtext && (
                        <span className="ml-2 text-xs text-[#141414]/60 dark:text-[#FAF7F0]/60">
                          ({row.subtext})
                        </span>
                      )}
                    </div>
                    <span className="font-mono-num text-sm font-extrabold">
                      {row.value} {row.unit}
                    </span>
                  </div>
                  <div className="h-3.5 w-full overflow-hidden rounded-md border-2 border-[#141414] dark:border-[#4A455C] bg-[#FAF7F0] dark:bg-[#272433]">
                    <div
                      className={`h-full border-r-2 border-[#141414] transition-all duration-300 ${row.color}`}
                      style={{width: `${row.value === 0 ? 0 : widthPct}%`}}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 border-t-2 border-[#141414]/15 dark:border-white/10 pt-4 text-xs text-[#141414]/75 dark:text-[#FAF7F0]/75">
            <strong>Allergen info:</strong> {product.allergens.join(', ')}.
          </div>
        </section>

        {/* Ingredients + Simple Explanations */}
        <section className="pop-card bg-white dark:bg-[#1D1B24] p-6 lg:col-span-6">
          <div>
            <h2 className="font-display text-xl font-extrabold">
              Ingredients & Plain Explanations
            </h2>
            <p className="text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
              Listed in descending order by weight. Tap any ingredient to focus its role.
            </p>
          </div>

          <div className="mt-4 divide-y-2 divide-[#141414]/10 dark:divide-white/10">
            {product.ingredients.map((ing, idx) => {
              const isOpen = expandedIngredient === ing.name || idx < 3;
              return (
                <div key={ing.name} className="py-3">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedIngredient((cur) => (cur === ing.name ? null : ing.name))
                    }
                    className="flex min-h-[40px] w-full items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-extrabold">
                        {idx + 1}. {ing.name}
                      </p>
                      <p className="text-xs font-semibold text-[#8B5CF6] dark:text-[#C4B5FD]">
                        Role: {ing.role}
                      </p>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 opacity-60" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 opacity-60" />
                    )}
                  </button>
                  {isOpen && (
                    <p className="mt-1.5 text-xs leading-relaxed text-[#141414]/80 dark:text-[#FAF7F0]/80">
                      {ing.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Transparent Data Source Card */}
      <section className="pop-card-alt flex items-start gap-3.5 bg-[#FAF7F0] dark:bg-[#1D1B24] p-5">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#8B5CF6] dark:text-[#C4B5FD]" />
        <div className="text-xs leading-relaxed">
          <p className="font-display text-sm font-extrabold">About This Product Data</p>
          <p className="mt-1 text-[#141414]/80 dark:text-[#FAF7F0]/80">
            {product.dataSource} Nutritional highlights compare displayed numbers against common reference thresholds only and do not constitute medical advice or claim a food is inherently &ldquo;healthy&rdquo; or &ldquo;unhealthy&rdquo;.
          </p>
        </div>
      </section>
    </div>
  );
};
