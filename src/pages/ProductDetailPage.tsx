import React, {useEffect, useMemo, useState} from 'react';
import {Link, useNavigate, useParams} from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowLeftRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Info,
  Loader2,
  Plus,
  PlusCircle,
  QrCode,
  Sparkles,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {getNutritionalHighlights, lookupProductByBarcode} from '../services/foodApi';
import {parseAndExplainIngredients} from '../utils/ingredients';
import {CatalogProductRecord} from '../types';
import {ProductVisual} from '../components/ProductVisual';
import {ManualProductModal} from '../components/ManualProductModal';
import {ProductQrModal} from '../components/ProductQrModal';

export const ProductDetailPage: React.FC = () => {
  const {id} = useParams<{id: string}>();
  const decodedId = id ? decodeURIComponent(id) : '';
  const navigate = useNavigate();
  const {
    getProduct,
    allKnownProducts,
    cachedProducts,
    cacheProduct,
    addScanRecord,
    savedIds,
    toggleSavedProduct,
    loggedTodayIds,
    toggleLoggedToday,
    preferences,
  } = useApp();

  const [fetchedProduct, setFetchedProduct] = useState<CatalogProductRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [unitMode, setUnitMode] = useState<'100' | 'serving'>('100');
  const [expandedIngredient, setExpandedIngredient] = useState<string | null>(null);
  const [copiedUpc, setCopiedUpc] = useState(false);
  const [showManualAdd, setShowManualAdd] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  const localProduct = decodedId ? getProduct(decodedId) : undefined;
  const product = localProduct ?? fetchedProduct;

  useEffect(() => {
    setFetchedProduct(null);
    setNotFound(false);
    setShowQrModal(false);

    if (!decodedId) {
      setNotFound(true);
      return;
    }

    if (localProduct) {
      const hasServing =
        localProduct.perServing.calories !== null ||
        localProduct.perServing.sugar !== null ||
        localProduct.perServing.protein !== null;
      setUnitMode(hasServing && localProduct.servingLabel ? 'serving' : '100');
      return;
    }

    let cancelled = false;
    setLoading(true);
    void lookupProductByBarcode(decodedId, cachedProducts).then((res) => {
      if (cancelled) return;
      setLoading(false);
      if (res.status === 'found') {
        cacheProduct(res.product);
        setFetchedProduct(res.product);
        const hasServing =
          res.product.perServing.calories !== null ||
          res.product.perServing.sugar !== null;
        setUnitMode(hasServing && res.product.servingLabel ? 'serving' : '100');
      } else {
        setNotFound(true);
      }
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decodedId, localProduct?.barcode]);

  const parsedIngredients = useMemo(
    () => parseAndExplainIngredients(product?.ingredientsText ?? null),
    [product?.ingredientsText],
  );

  const suggestedAlternatives = useMemo(() => {
    if (!product) return [];
    return allKnownProducts
      .filter((candidate) => {
        if (candidate.barcode === product.barcode) return false;
        if (candidate.category !== product.category) return false;
        const lowerSugar =
          product.per100.sugar !== null &&
          candidate.per100.sugar !== null &&
          candidate.per100.sugar < product.per100.sugar - 0.5;
        const higherProtein =
          product.per100.protein !== null &&
          candidate.per100.protein !== null &&
          candidate.per100.protein > product.per100.protein + 1;
        return lowerSugar || higherProtein;
      })
      .sort((a, b) => (a.per100.sugar ?? 999) - (b.per100.sugar ?? 999))
      .slice(0, 3);
  }, [allKnownProducts, product]);

  const copyBarcode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // ignore fallback
    }
    setCopiedUpc(true);
    window.setTimeout(() => setCopiedUpc(false), 1800);
  };

  if (loading) {
    return (
      <div className="pop-card mx-auto max-w-lg bg-white dark:bg-[#1D1B24] p-10 text-center">
        <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#8B5CF6]" />
        <h1 className="mt-4 font-display text-2xl font-extrabold">
          Fetching Verified Product Details...
        </h1>
        <p className="mt-1 font-mono-num text-xs opacity-70">UPC {decodedId}</p>
      </div>
    );
  }

  if (notFound || !product) {
    return (
      <div className="space-y-6">
        <div className="pop-card mx-auto max-w-xl bg-white dark:bg-[#1D1B24] p-8 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-[#FF4D94]" />
          <h1 className="mt-3 font-display text-2xl font-extrabold">Product Not Found</h1>
          <p className="mt-2 font-mono-num text-xs font-bold text-[#8B5CF6] dark:text-[#C4B5FD]">
            Identifier: {decodedId || 'Unknown'}
          </p>
          <p className="mt-2 text-sm text-[#141414]/75 dark:text-[#FAF7F0]/75">
            No matching record was found in the local verified UPC directory or Open Food Facts. We never display unrelated or fabricated data.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowManualAdd(true)}
              className="pop-btn inline-flex min-h-[44px] items-center gap-2 bg-[#38E59D] px-5 py-2 text-sm font-extrabold text-[#141414] cursor-pointer"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Add Missing Product Manually</span>
            </button>
            <Link
              to="/scan"
              className="pop-btn inline-flex min-h-[44px] items-center bg-[#FFE600] px-5 py-2 text-sm font-bold text-[#141414]"
            >
              Back to Scanner
            </Link>
            <Link
              to="/directory"
              className="pop-btn inline-flex min-h-[44px] items-center bg-[#FAF7F0] dark:bg-[#272433] px-5 py-2 text-sm font-bold"
            >
              Open UPC Directory
            </Link>
          </div>
        </div>

        {showManualAdd && (
          <ManualProductModal
            initialBarcode={decodedId}
            onClose={() => setShowManualAdd(false)}
            onSave={(newProduct) => {
              cacheProduct(newProduct);
              addScanRecord(newProduct, 'user-entry');
              setShowManualAdd(false);
              setNotFound(false);
              setFetchedProduct(newProduct);
            }}
          />
        )}
      </div>
    );
  }

  const isSaved = savedIds.includes(product.barcode);
  const isLogged = loggedTodayIds.includes(product.barcode);
  const hasServingData =
    product.perServing.calories !== null ||
    product.perServing.sugar !== null ||
    product.perServing.protein !== null ||
    product.perServing.fat !== null;

  const activeUnitMode = unitMode === 'serving' && hasServingData ? 'serving' : '100';
  const values = activeUnitMode === 'serving' ? product.perServing : product.per100;
  const highlights = getNutritionalHighlights(product);

  const matchingDietPrefs = preferences.dietaryPreferences.filter((pref) =>
    product.dietaryTags.includes(pref),
  );

  const nutritionRows = [
    {
      label: 'Calories',
      value: values.calories,
      unit: 'kcal',
      max: activeUnitMode === 'serving' ? 500 : 600,
      color: 'bg-[#FFE600]',
    },
    {
      label: 'Sugar',
      value: values.sugar,
      unit: 'g',
      max: activeUnitMode === 'serving' ? 40 : 35,
      color: 'bg-[#FF4D94]',
    },
    {
      label: 'Protein',
      value: values.protein,
      unit: 'g',
      max: activeUnitMode === 'serving' ? 25 : 30,
      color: 'bg-[#38E59D]',
    },
    {
      label: 'Fat',
      value: values.fat,
      unit: 'g',
      subtext:
        values.saturatedFat !== null
          ? `saturated fat: ${values.saturatedFat}g`
          : undefined,
      max: activeUnitMode === 'serving' ? 25 : 35,
      color: 'bg-[#8B5CF6]',
    },
    {
      label: 'Salt',
      value: values.salt,
      unit: 'g',
      max: activeUnitMode === 'serving' ? 2.5 : 3.5,
      color: 'bg-[#FFE600]',
    },
    {
      label: 'Fiber',
      value: values.fiber,
      unit: 'g',
      max: activeUnitMode === 'serving' ? 15 : 15,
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
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="pop-btn inline-flex min-h-[44px] items-center gap-2 bg-white dark:bg-[#1D1B24] px-4 py-2 text-sm font-bold cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void copyBarcode(product.barcode)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 border-[#141414] dark:border-[#4A455C] bg-white dark:bg-[#1D1B24] px-3 py-1 font-mono-num text-xs font-bold hover:bg-[#FFE600] hover:text-[#141414] cursor-pointer"
          >
            {copiedUpc ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedUpc ? 'Copied UPC' : `UPC ${product.barcode}`}</span>
          </button>
        </div>
      </div>

      {/* Hero Product Split */}
      <section className="pop-card grid items-stretch gap-6 bg-white dark:bg-[#1D1B24] p-5 sm:p-7 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <ProductVisual
            product={product}
            className="aspect-[4/3] w-full rounded-[16px] lg:h-full lg:min-h-[260px]"
          />
        </div>

        <div className="flex flex-col justify-between gap-5 lg:col-span-7">
          <div>
            <p className="text-xs font-bold text-[#141414]/65 dark:text-[#FAF7F0]/65">
              {product.brand} · {product.category} ·{' '}
              {product.verificationStatus === 'verified'
                ? 'Verified Open Food Facts Record'
                : 'User-Submitted Local Record'}
            </p>
            <h1 className="mt-1 font-display text-3xl font-extrabold leading-tight sm:text-4xl">
              {product.name}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#141414]/80 dark:text-[#FAF7F0]/80">
              Serving size:{' '}
              <strong>
                {product.servingLabel || 'Not specified on label (showing per 100' + product.unitType + ')'}
              </strong>
              .
            </p>

            {product.dietaryTags.length > 0 && (
              <div className="mt-3 text-xs font-semibold text-[#141414]/70 dark:text-[#FAF7F0]/70">
                <span>Label attributes: </span>
                {product.dietaryTags.join(' · ')}
              </div>
            )}

            {matchingDietPrefs.length > 0 && (
              <p className="mt-2 text-xs font-bold text-[#15803D] dark:text-[#38E59D]">
                Matches your preferences: {matchingDietPrefs.join(' · ')}
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="pop-btn inline-flex min-h-[46px] items-center gap-2 bg-[#FFE600] px-5 py-2 text-sm font-extrabold text-[#141414] whitespace-nowrap cursor-pointer"
            >
              <QrCode className="h-4 w-4" />
              <span>View QR Code</span>
            </button>

            <button
              type="button"
              onClick={() => toggleSavedProduct(product.barcode)}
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
              onClick={() => toggleLoggedToday(product.barcode)}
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
              to={`/compare?a=${encodeURIComponent(product.barcode)}`}
              className="pop-btn inline-flex min-h-[46px] items-center gap-2 bg-white dark:bg-[#272433] px-4 py-2 text-sm font-bold whitespace-nowrap"
            >
              <ArrowLeftRight className="h-4 w-4" />
              <span>Compare</span>
            </Link>

            <Link
              to={`/alternatives?for=${encodeURIComponent(product.barcode)}`}
              className="pop-btn inline-flex min-h-[46px] items-center gap-2 bg-[#8B5CF6] px-4 py-2 text-sm font-bold text-white whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4" />
              <span>Similar Options</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Nutritional Highlights */}
      {highlights.length > 0 && (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {highlights.map((h) => (
            <div key={h.label} className={`pop-card-alt p-4 ${toneStyle[h.tone]}`}>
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
        <section className="pop-card bg-white dark:bg-[#1D1B24] p-6 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-extrabold">Nutrition Facts</h2>
              <p className="text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
                {activeUnitMode === 'serving'
                  ? `Per serving (${product.servingLabel || 'labeled serving'})`
                  : `Per 100${product.unitType}`}
              </p>
            </div>

            <div className="inline-flex rounded-xl border-2 border-[#141414] dark:border-[#4A455C] bg-[#FAF7F0] dark:bg-[#272433] p-1">
              <button
                type="button"
                disabled={!hasServingData}
                onClick={() => setUnitMode('serving')}
                className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-bold whitespace-nowrap ${
                  activeUnitMode === 'serving'
                    ? 'bg-[#FFE600] text-[#141414] border border-[#141414]'
                    : 'text-[#141414]/70 dark:text-[#FAF7F0]/70'
                } ${!hasServingData ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                Per Serving
              </button>
              <button
                type="button"
                onClick={() => setUnitMode('100')}
                className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-bold whitespace-nowrap cursor-pointer ${
                  activeUnitMode === '100'
                    ? 'bg-[#FFE600] text-[#141414] border border-[#141414]'
                    : 'text-[#141414]/70 dark:text-[#FAF7F0]/70'
                }`}
              >
                Per 100{product.unitType}
              </button>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            {nutritionRows.map((row) => {
              const isMissing = row.value === null;
              const widthPct =
                row.value === null || row.value === 0
                  ? 0
                  : Math.min(100, Math.max(4, Math.round((row.value / row.max) * 100)));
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
                      {isMissing ? (
                        <span className="text-xs font-semibold opacity-60">
                          Not listed on label
                        </span>
                      ) : (
                        `${row.value} ${row.unit}`
                      )}
                    </span>
                  </div>
                  <div className="h-3.5 w-full overflow-hidden rounded-md border-2 border-[#141414] dark:border-[#4A455C] bg-[#FAF7F0] dark:bg-[#272433]">
                    {!isMissing && widthPct > 0 && (
                      <div
                        className={`h-full border-r-2 border-[#141414] transition-all duration-300 ${row.color}`}
                        style={{width: `${widthPct}%`}}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 border-t-2 border-[#141414]/15 dark:border-white/10 pt-4 text-xs text-[#141414]/75 dark:text-[#FAF7F0]/75">
            <strong>Allergens reported:</strong>{' '}
            {product.allergens.length > 0
              ? product.allergens.join(', ')
              : 'Not separately tagged in database — always check physical packaging.'}
          </div>
        </section>

        {/* Ingredients + Plain Explanations */}
        <section className="pop-card bg-white dark:bg-[#1D1B24] p-6 lg:col-span-6">
          <div>
            <h2 className="font-display text-xl font-extrabold">
              Ingredients &amp; Simple Explanations
            </h2>
            <p className="text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
              Parsed directly from the product&apos;s listed ingredients. Tap any item to expand or collapse its explanation.
            </p>
          </div>

          {parsedIngredients.length === 0 ? (
            <div className="mt-5 rounded-xl border-2 border-dashed border-[#141414]/30 dark:border-white/20 bg-[#FAF7F0] dark:bg-[#272433] p-5 text-xs font-semibold leading-relaxed text-[#141414]/75 dark:text-[#FAF7F0]/75">
              Ingredient list is currently unavailable for this barcode in the database. Refer to the physical package label for complete allergen and ingredient details.
            </div>
          ) : (
            <div className="mt-4 divide-y-2 divide-[#141414]/10 dark:divide-white/10">
              {parsedIngredients.map((ing, idx) => {
                const isOpen = expandedIngredient === ing.name || idx < 3;
                return (
                  <div key={`${ing.name}-${idx}`} className="py-3">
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
                          Category: {ing.role}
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
          )}
        </section>
      </div>

      {/* Verified Same-Category Alternatives (only when real matching items exist) */}
      {suggestedAlternatives.length > 0 && (
        <section className="pop-card bg-white dark:bg-[#1D1B24] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-extrabold">
                Similar Verified Alternatives
              </h2>
              <p className="text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
                Same-category items from the verified catalogue with lower sugar or higher protein per 100{product.unitType}.
              </p>
            </div>
            <Link
              to={`/alternatives?for=${encodeURIComponent(product.barcode)}`}
              className="text-xs font-extrabold text-[#8B5CF6] dark:text-[#C4B5FD] underline decoration-2 underline-offset-4"
            >
              View all options →
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {suggestedAlternatives.map((alt) => (
              <Link
                key={alt.barcode}
                to={`/product/${encodeURIComponent(alt.barcode)}`}
                className="flex flex-col justify-between rounded-2xl border-2 border-[#141414] dark:border-[#4A455C] bg-[#FAF7F0] dark:bg-[#272433] p-3.5 transition-transform hover:-translate-y-0.5"
              >
                <div className="flex items-center gap-3">
                  <ProductVisual product={alt} className="h-14 w-16 shrink-0 rounded-lg" />
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold opacity-70">{alt.brand}</p>
                    <p className="line-clamp-2 font-display text-sm font-extrabold leading-tight">
                      {alt.name}
                    </p>
                  </div>
                </div>
                <p className="mt-2.5 font-mono-num text-[11px] font-bold opacity-80">
                  {alt.per100.sugar !== null ? `${alt.per100.sugar}g sugar` : 'Sugar N/A'} ·{' '}
                  {alt.per100.protein !== null ? `${alt.per100.protein}g protein` : 'Protein N/A'}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Data Source & Responsible Information Disclosure */}
      <section className="pop-card-alt flex flex-wrap items-start justify-between gap-4 bg-[#FAF7F0] dark:bg-[#1D1B24] p-5">
        <div className="flex items-start gap-3.5 max-w-3xl">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#8B5CF6] dark:text-[#C4B5FD]" />
          <div className="text-xs leading-relaxed">
            <p className="font-display text-sm font-extrabold">
              Data Source: {product.dataSource}
            </p>
            <p className="mt-1 text-[#141414]/80 dark:text-[#FAF7F0]/80">
              FoodScan POP displays packaged-food label information for educational and informational comparison only. It does not make medical diagnoses or declare products medically safe or unsafe. Always verify allergens and nutrition facts directly on the physical package.
            </p>
          </div>
        </div>

        {product.sourceUrl && (
          <a
            href={product.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="pop-btn inline-flex min-h-[40px] items-center gap-1.5 bg-white dark:bg-[#272433] px-3.5 py-1.5 text-xs font-bold whitespace-nowrap"
          >
            <span>Open Food Facts Record</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </section>

      {showQrModal && (
        <ProductQrModal product={product} onClose={() => setShowQrModal(false)} />
      )}
    </div>
  );
};
