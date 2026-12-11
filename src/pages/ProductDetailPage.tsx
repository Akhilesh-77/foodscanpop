import React, {useEffect, useMemo, useState} from 'react';
import {Link, useLocation, useNavigate, useParams} from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  HelpCircle,
  Info,
  Loader2,
  MinusCircle,
  Plus,
  PlusCircle,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatMsg} from '../i18n/translations';
import {
  enrichExistingProductWithAi,
  getMissingFieldNames,
  getNutritionalHighlights,
  getSourceDisplayLabel,
  isProductDataIncomplete,
  LookupProgressStep,
  lookupProductByBarcode,
} from '../services/foodApi';
import {saltToSodiumMg} from '../utils/healthScore';
import {parseAndExplainIngredients} from '../utils/ingredients';
import {
  AiFieldStatus,
  CatalogProductRecord,
  LookupDiagnostics,
  LookupErrorCode,
  LookupResolvedSource,
} from '../types';
import {ProductVisual} from '../components/ProductVisual';
import {HealthScoreCard, HealthScoreInline} from '../components/HealthScoreCard';
import {ManualProductModal} from '../components/ManualProductModal';
import {ProductQrModal} from '../components/ProductQrModal';
import {
  getErrorCodeBadgeTone,
  LookupDiagnosticsPanel,
} from '../components/LookupDiagnosticsPanel';

export const ProductDetailPage: React.FC = () => {
  const {id} = useParams<{id: string}>();
  const decodedId = useMemo(() => {
    if (!id) return '';
    try {
      return decodeURIComponent(id);
    } catch {
      return id;
    }
  }, [id]);
  const navigate = useNavigate();
  const location = useLocation();
  const navState = location.state as {
    lookupDiagnostics?: LookupDiagnostics;
    resolvedOrigin?: LookupResolvedSource;
  } | null;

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
    t,
  } = useApp();

  const [fetchedProduct, setFetchedProduct] = useState<CatalogProductRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [lookupStep, setLookupStep] = useState<LookupProgressStep>('local');
  const [refreshingLive, setRefreshingLive] = useState(false);
  const [enrichingAi, setEnrichingAi] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const [lookupError, setLookupError] = useState<{
    errorCode: LookupErrorCode;
    userTitle: string;
    userMessage: string;
    diagnostics: LookupDiagnostics;
  } | null>(null);
  const [lookupDiagnostics, setLookupDiagnostics] = useState<LookupDiagnostics | null>(
    navState?.lookupDiagnostics ?? null,
  );
  const [resolvedOrigin, setResolvedOrigin] = useState<LookupResolvedSource | undefined>(
    navState?.resolvedOrigin,
  );
  const [actionFeedback, setActionFeedback] = useState<{
    tone: 'error' | 'info';
    errorCode?: LookupErrorCode;
    httpStatus?: number;
    message: string;
    detail?: string;
  } | null>(null);
  const [unitMode, setUnitMode] = useState<'100' | 'serving'>('100');
  const [expandedIngredient, setExpandedIngredient] = useState<string | null>(null);
  const [copiedUpc, setCopiedUpc] = useState(false);
  const [showManualAdd, setShowManualAdd] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  const localProduct = decodedId ? getProduct(decodedId) : undefined;
  const product = fetchedProduct ?? localProduct;

  useEffect(() => {
    setFetchedProduct(null);
    setLookupError(null);
    setActionFeedback(null);
    setShowQrModal(false);

    if (!decodedId) {
      setLookupError({
        errorCode: 'INVALID_UPC',
        userTitle: 'Invalid Barcode Format',
        userMessage: 'No barcode was provided in the product URL.',
        diagnostics: {
          input: '',
          normalizedBarcode: '',
          timestamp: new Date().toISOString(),
          totalDurationMs: 0,
          finalOutcome: 'failed',
          primaryErrorCode: 'INVALID_UPC',
          stages: [
            {
              stage: 'validation',
              label: '1. Barcode Validation',
              status: 'error',
              durationMs: 0,
              errorCode: 'INVALID_UPC',
              detail: 'Empty product barcode parameter.',
            },
          ],
        },
      });
      return;
    }

    if (localProduct && retryTick === 0) {
      const hasServing =
        localProduct.perServing.calories !== null ||
        localProduct.perServing.sugar !== null ||
        localProduct.perServing.protein !== null;
      setUnitMode(hasServing && localProduct.servingLabel ? 'serving' : '100');

      if (navState?.lookupDiagnostics && navState.lookupDiagnostics.normalizedBarcode === localProduct.barcode) {
        setLookupDiagnostics(navState.lookupDiagnostics);
        setResolvedOrigin(navState.resolvedOrigin);
      } else {
        const missing = getMissingFieldNames(localProduct);
        const incomplete = isProductDataIncomplete(localProduct);
        const origin: LookupResolvedSource = cachedProducts[localProduct.barcode]
          ? 'local-cache'
          : 'local-catalog';
        setResolvedOrigin(origin);
        setLookupDiagnostics({
          input: decodedId,
          normalizedBarcode: localProduct.barcode,
          timestamp: new Date().toISOString(),
          totalDurationMs: 1,
          finalOutcome: incomplete ? 'incomplete' : 'found',
          resolvedSource: origin,
          primaryErrorCode: incomplete ? 'INCOMPLETE_PRODUCT_DATA' : undefined,
          missingFields: incomplete ? missing : undefined,
          stages: [
            {
              stage: 'validation',
              label: '1. Barcode Validation',
              status: 'success',
              durationMs: 0,
              detail: `Validated product identifier (${localProduct.barcode}).`,
            },
            {
              stage: 'catalog',
              label: '2. Product Catalogue Check',
              status: incomplete ? 'partial' : 'success',
              durationMs: 1,
              errorCode: incomplete ? 'INCOMPLETE_PRODUCT_DATA' : null,
              missingFields: incomplete ? missing : undefined,
              detail: `Resolved directly from ${localProduct.dataSource}.`,
            },
            {
              stage: 'external_api',
              label: '3. External Product API (Open Food Facts)',
              status: 'skipped',
              durationMs: 0,
              detail: 'Skipped — product already available in catalogue/cache.',
            },
            {
              stage: 'gemini_fallback',
              label: '4. Gemini Backend Fallback',
              status: 'skipped',
              durationMs: 0,
              detail: 'Skipped — product already available in catalogue/cache.',
            },
          ],
        });
      }
      return;
    }

    let cancelled = false;
    setLoading(true);
    setLookupStep('local');
    void lookupProductByBarcode(decodedId, cachedProducts, {
      forceRefresh: retryTick > 0,
      onStep: (step) => {
        if (!cancelled) setLookupStep(step);
      },
    }).then((res) => {
      if (cancelled) return;
      setLoading(false);
      if (res.status === 'found') {
        cacheProduct(res.product);
        setFetchedProduct(res.product);
        setLookupDiagnostics(res.diagnostics);
        setResolvedOrigin(res.origin);
        const hasServing =
          res.product.perServing.calories !== null ||
          res.product.perServing.sugar !== null;
        setUnitMode(hasServing && res.product.servingLabel ? 'serving' : '100');
      } else {
        setLookupError({
          errorCode: res.errorCode,
          userTitle: res.userTitle,
          userMessage: res.userMessage,
          diagnostics: res.diagnostics,
        });
        setLookupDiagnostics(res.diagnostics);
      }
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decodedId, localProduct?.barcode, retryTick]);

  const handleRefreshLiveApi = async () => {
    if (!product || refreshingLive) return;
    setRefreshingLive(true);
    setActionFeedback(null);
    const res = await lookupProductByBarcode(product.barcode, cachedProducts, {
      forceRefresh: true,
    });
    setLookupDiagnostics(res.diagnostics);
    if (res.status === 'found') {
      cacheProduct(res.product);
      setFetchedProduct(res.product);
      setResolvedOrigin(res.origin);
    } else {
      setActionFeedback({
        tone: 'error',
        errorCode: res.errorCode,
        message: res.userMessage,
        detail: res.diagnostics.stages
          .filter((s) => s.status === 'error' || s.status === 'miss')
          .map((s) => `${s.label}: ${s.detail}`)
          .join(' | '),
      });
    }
    setRefreshingLive(false);
  };

  const handleEnrichWithAi = async () => {
    if (!product || enrichingAi) return;
    setEnrichingAi(true);
    setActionFeedback(null);
    const res = await enrichExistingProductWithAi(product);
    if (res.status === 'enriched') {
      cacheProduct(res.product);
      setFetchedProduct(res.product);
      setResolvedOrigin('openfoodfacts-ai-enriched');
      setActionFeedback({
        tone: 'info',
        message: 'Updated missing fields using Gemini online search grounding.',
      });
    } else if (res.status === 'error') {
      setActionFeedback({
        tone: 'error',
        errorCode: res.errorCode,
        httpStatus: res.httpStatus,
        message: res.userMessage || 'Gemini enrichment request failed.',
        detail: res.detail,
      });
    } else {
      setActionFeedback({
        tone: 'info',
        errorCode: 'PRODUCT_NOT_FOUND',
        httpStatus: res.httpStatus,
        message: 'No additional verified label details were found online for the missing fields.',
        detail: res.detail,
      });
    }
    setEnrichingAi(false);
  };

  const parsedIngredients = useMemo(
    () => parseAndExplainIngredients(product?.ingredientsText ?? null, t),
    [product?.ingredientsText, t],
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
    const stepText =
      lookupStep === 'ai'
        ? t.lookupStepAi
        : lookupStep === 'enrich'
          ? t.lookupStepEnrich
          : lookupStep === 'api'
            ? t.lookupStepApi
            : t.lookupStepLocal;
    return (
      <div className="fs-card mx-auto max-w-lg p-10 text-center">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-teal-700 dark:text-teal-400" />
        <h1 className="mt-4 font-display text-xl font-bold">{t.fetchingProduct}</h1>
        <p className="mt-1.5 text-xs font-medium text-teal-700 dark:text-teal-300">{stepText}</p>
        <p className="mt-1 font-mono-num text-xs text-slate-500 dark:text-slate-400">
          {decodedId}
        </p>
      </div>
    );
  }

  if (lookupError || !product) {
    const activeErrorCode: LookupErrorCode = lookupError?.errorCode ?? 'PRODUCT_NOT_FOUND';
    return (
      <div className="space-y-6">
        <div className="fs-card mx-auto max-w-2xl p-6 sm:p-8">
          <div className="text-center">
            <AlertCircle className="mx-auto h-10 w-10 text-rose-600 dark:text-rose-400" />
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {lookupError?.userTitle || t.notFoundTitle}
              </h1>
              <span
                className={`rounded-md border px-2 py-0.5 font-mono-num text-[11px] font-bold ${getErrorCodeBadgeTone(
                  activeErrorCode,
                )}`}
              >
                {activeErrorCode}
              </span>
            </div>
            <p className="mt-2 font-mono-num text-xs font-semibold text-teal-700 dark:text-teal-400">
              UPC: {decodedId || '—'}
            </p>
            <p className="mx-auto mt-2.5 max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {lookupError?.userMessage || t.notFoundDesc}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {activeErrorCode !== 'INVALID_UPC' && (
                <button
                  type="button"
                  onClick={() => setRetryTick((n) => n + 1)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Retry Lookup</span>
                </button>
              )}
              {activeErrorCode !== 'INVALID_UPC' && (
                <button
                  type="button"
                  onClick={() => setShowManualAdd(true)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 cursor-pointer"
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>{t.addMissingProductBtn}</span>
                </button>
              )}
              <Link
                to="/scan"
                className="inline-flex min-h-[42px] items-center rounded-xl border border-slate-200 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {t.productNotFoundBack}
              </Link>
            </div>
          </div>

          {lookupError?.diagnostics && (
            <LookupDiagnosticsPanel diagnostics={lookupError.diagnostics} />
          )}
        </div>

        {showManualAdd && (
          <ManualProductModal
            initialBarcode={decodedId}
            onClose={() => setShowManualAdd(false)}
            onSave={(newProduct) => {
              cacheProduct(newProduct);
              addScanRecord(newProduct, 'user-entry');
              setShowManualAdd(false);
              setLookupError(null);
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
  const sodiumMg = saltToSodiumMg(values.salt);
  const highlights = getNutritionalHighlights(product, t);

  const matchingDietPrefs = preferences.dietaryPreferences.filter((pref) =>
    product.dietaryTags.includes(pref),
  );

  const sourceLabel = getSourceDisplayLabel(resolvedOrigin, product);
  const missingFields = getMissingFieldNames(product);
  const showAiEnrichBtn = isProductDataIncomplete(product);

  const nutritionRows = [
    {
      label: t.calories,
      value: values.calories,
      unit: 'kcal',
      max: activeUnitMode === 'serving' ? 500 : 600,
      color: 'bg-teal-600 dark:bg-teal-500',
    },
    {
      label: t.sugar,
      value: values.sugar,
      unit: 'g',
      max: activeUnitMode === 'serving' ? 40 : 35,
      color: 'bg-amber-500 dark:bg-amber-400',
    },
    {
      label: t.protein,
      value: values.protein,
      unit: 'g',
      max: activeUnitMode === 'serving' ? 25 : 30,
      color: 'bg-emerald-600 dark:bg-emerald-500',
    },
    {
      label: t.totalFat,
      value: values.fat,
      unit: 'g',
      subtext:
        values.saturatedFat !== null
          ? `${t.saturatedFat}: ${values.saturatedFat}g`
          : undefined,
      max: activeUnitMode === 'serving' ? 25 : 35,
      color: 'bg-sky-600 dark:bg-sky-500',
    },
    {
      label: t.saltAndSodium,
      value: values.salt,
      unit: 'g',
      subtext: sodiumMg !== null ? `${t.sodium}: ${sodiumMg} mg` : undefined,
      max: activeUnitMode === 'serving' ? 2.5 : 3.5,
      color: 'bg-rose-500 dark:bg-rose-400',
    },
    {
      label: t.fiber,
      value: values.fiber,
      unit: 'g',
      max: activeUnitMode === 'serving' ? 15 : 15,
      color: 'bg-emerald-600 dark:bg-emerald-500',
    },
  ];

  const toneStyle: Record<'good' | 'caution' | 'limit' | 'info', string> = {
    good: 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200',
    caution:
      'border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/35 dark:text-amber-200',
    limit:
      'border-rose-200 bg-rose-50/70 text-rose-900 dark:border-rose-800/70 dark:bg-rose-950/35 dark:text-rose-200',
    info: 'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-200',
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.back}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {showAiEnrichBtn && (
            <button
              type="button"
              onClick={() => void handleEnrichWithAi()}
              disabled={enrichingAi}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100 disabled:opacity-60 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300 cursor-pointer"
            >
              {enrichingAi ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>{enrichingAi ? t.aiEnrichingBtn : t.aiEnrichBtn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleRefreshLiveApi()}
            disabled={refreshingLive}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshingLive ? 'animate-spin' : ''}`} />
            <span>{refreshingLive ? t.refreshingLiveData : t.refreshLiveData}</span>
          </button>

          <button
            type="button"
            onClick={() => void copyBarcode(product.barcode)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-mono-num text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
          >
            {copiedUpc ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copiedUpc ? t.copiedUpc : `${t.copyUpc}: ${product.barcode}`}</span>
          </button>
        </div>
      </div>

      {/* Action Feedback (Refresh / AI Enrichment error or status) */}
      {actionFeedback && (
        <div
          role={actionFeedback.tone === 'error' ? 'alert' : 'status'}
          className={`rounded-2xl border p-4 text-xs ${
            actionFeedback.tone === 'error'
              ? 'border-rose-200 bg-rose-50/90 text-rose-950 dark:border-rose-800/70 dark:bg-rose-950/35 dark:text-rose-100'
              : 'border-teal-200 bg-teal-50/80 text-teal-950 dark:border-teal-800/70 dark:bg-teal-950/35 dark:text-teal-100'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            {actionFeedback.errorCode && (
              <span
                className={`rounded border px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${getErrorCodeBadgeTone(
                  actionFeedback.errorCode,
                )}`}
              >
                {actionFeedback.errorCode}
              </span>
            )}
            {actionFeedback.httpStatus !== undefined && (
              <span className="font-mono-num text-[10px] opacity-80">
                HTTP {actionFeedback.httpStatus}
              </span>
            )}
          </div>
          <p className="mt-1.5 leading-relaxed">{actionFeedback.message}</p>
          {actionFeedback.detail && (
            <p className="mt-1 font-mono-num text-[10px] opacity-75">{actionFeedback.detail}</p>
          )}
        </div>
      )}

      {/* INCOMPLETE_PRODUCT_DATA Notice */}
      {showAiEnrichBtn && (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/35 dark:text-amber-100">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">Partial Product Data Available</span>
                <span
                  className={`rounded border px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${getErrorCodeBadgeTone(
                    'INCOMPLETE_PRODUCT_DATA',
                  )}`}
                >
                  INCOMPLETE_PRODUCT_DATA
                </span>
              </div>
              <p className="mt-1 leading-relaxed opacity-90">
                Missing from source record: <strong className="font-mono-num">{missingFields.join(', ')}</strong>.
                FoodScan displays only confirmed fields and never invents missing nutrition values.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Hero Product Split */}
      <section className="fs-card grid items-stretch gap-6 p-5 sm:p-7 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <ProductVisual
            product={product}
            className="aspect-[4/3] w-full rounded-xl lg:h-full lg:min-h-[240px]"
          />
        </div>

        <div className="flex flex-col justify-between gap-5 lg:col-span-8">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {product.brand} · {t.categories[product.category]} · {sourceLabel}
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold leading-tight text-slate-900 dark:text-white sm:text-3xl">
              {product.name}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>
                {t.servingSizeLabel}{' '}
                <strong className="font-semibold text-slate-900 dark:text-white">
                  {product.servingLabel || t.servingNotListed}
                </strong>
              </span>
              {product.nutriScoreGrade && (
                <span>
                  {t.nutriScoreLabel}:{' '}
                  <strong className="font-mono-num uppercase text-slate-900 dark:text-white">
                    {product.nutriScoreGrade}
                  </strong>
                </span>
              )}
              {product.novaGroup && (
                <span>
                  {t.novaGroupLabel}:{' '}
                  <strong className="font-mono-num text-slate-900 dark:text-white">
                    {product.novaGroup}
                  </strong>
                </span>
              )}
            </div>

            {product.dietaryTags.length > 0 && (
              <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {t.labelAttributes}{' '}
                </span>
                {product.dietaryTags.map((tag) => t.dietaryTags[tag]).join(' · ')}
              </p>
            )}

            {matchingDietPrefs.length > 0 && (
              <p className="mt-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {t.matchesYourPrefs}{' '}
                {matchingDietPrefs.map((tag) => t.dietaryTags[tag]).join(' · ')}
              </p>
            )}
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 whitespace-nowrap cursor-pointer"
            >
              <QrCode className="h-4 w-4" />
              <span>{t.viewQrCode}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleSavedProduct(product.barcode)}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                isSaved
                  ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-200'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
              <span>{isSaved ? t.savedItem : t.saveItem}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleLoggedToday(product.barcode)}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                isLogged
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              {isLogged ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              <span>{isLogged ? t.loggedToday : t.logServing}</span>
            </button>

            <Link
              to={`/compare?a=${encodeURIComponent(product.barcode)}`}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
            >
              <ArrowLeftRight className="h-4 w-4" />
              <span>{t.navCompare}</span>
            </Link>

            <Link
              to={`/alternatives?for=${encodeURIComponent(product.barcode)}`}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              <span>{t.similarOptions}</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Prominent Food Health Score (0-100%) & Eat / Limit / Avoid Recommendation */}
      <HealthScoreCard product={product} />

      {/* Nutritional Highlights */}
      {highlights.length > 0 && (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {highlights.map((h) => (
            <div key={h.label} className={`rounded-2xl border p-4 ${toneStyle[h.tone]}`}>
              <p className="font-display text-sm font-bold">{h.label}</p>
              <p className="mt-1 font-mono-num text-xs opacity-85">{h.detail}</p>
            </div>
          ))}
        </section>
      )}

      {/* Nutrition Facts + Ingredients 2-Column */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="fs-card p-6 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {t.nutritionFacts}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeUnitMode === 'serving'
                  ? `${t.perServing}${product.servingLabel ? ` (${product.servingLabel})` : ''}`
                  : formatMsg(t.per100Unit, {unit: product.unitType})}
              </p>
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-950">
              <button
                type="button"
                disabled={!hasServingData}
                onClick={() => setUnitMode('serving')}
                className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeUnitMode === 'serving'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                } ${!hasServingData ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                {t.perServing}
              </button>
              <button
                type="button"
                onClick={() => setUnitMode('100')}
                className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  activeUnitMode === '100'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {formatMsg(t.per100Unit, {unit: product.unitType})}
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
                    <div className="min-w-0">
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {row.label}
                      </span>
                      {row.subtext && (
                        <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                          ({row.subtext})
                        </span>
                      )}
                    </div>
                    <span className="font-mono-num text-sm font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {isMissing ? (
                        <span className="text-xs font-normal text-slate-400">{t.notListed}</span>
                      ) : (
                        `${row.value} ${row.unit}`
                      )}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    {!isMissing && widthPct > 0 && (
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${row.color}`}
                        style={{width: `${widthPct}%`}}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 border-t border-slate-200 pt-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
            <strong className="font-semibold text-slate-900 dark:text-white">
              {t.allergensLabel}
            </strong>{' '}
            {product.allergens.length > 0 ? product.allergens.join(', ') : t.allergensFallback}
          </div>
        </section>

        {/* Ingredients + Plain-Language Explanations */}
        <section className="fs-card p-6 lg:col-span-6">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {t.ingredientsTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.ingredientsDesc}</p>
          </div>

          {parsedIngredients.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-xs leading-relaxed text-slate-600 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-400">
              {t.ingredientsUnavailable}
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {parsedIngredients.map((ing, idx) => {
                const isOpen = expandedIngredient === ing.name || idx < 3;
                return (
                  <div key={`${ing.name}-${idx}`} className="py-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedIngredient((cur) => (cur === ing.name ? null : ing.name))
                      }
                      className="flex min-h-[38px] w-full items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {idx + 1}. {ing.name}
                        </p>
                        <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                          {t.ingredientCategory} {t.ingredientRoles[ing.role]}
                        </p>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                      )}
                    </button>
                    {isOpen && (
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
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

      {/* Similar Better Alternatives */}
      {suggestedAlternatives.length > 0 && (
        <section className="fs-card space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {t.similarAlternativesTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.similarAlternativesSub}
              </p>
            </div>
            <Link
              to={`/alternatives?for=${encodeURIComponent(product.barcode)}`}
              className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
            >
              {t.viewAllOptions} →
            </Link>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-3">
            {suggestedAlternatives.map((alt) => (
              <Link
                key={alt.barcode}
                to={`/product/${encodeURIComponent(alt.barcode)}`}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition-colors hover:border-teal-500/60 dark:border-slate-800 dark:bg-slate-900/70"
              >
                <div className="flex items-center gap-3">
                  <ProductVisual product={alt} className="h-14 w-16 shrink-0 rounded-lg" />
                  <div className="min-w-0">
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {alt.brand}
                    </p>
                    <p className="line-clamp-2 font-display text-sm font-bold leading-tight text-slate-900 dark:text-white">
                      {alt.name}
                    </p>
                  </div>
                </div>
                <div className="mt-3 space-y-1.5 border-t border-slate-200/70 pt-2.5 dark:border-slate-800">
                  <HealthScoreInline product={alt} showBar />
                  <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                    {alt.per100.sugar !== null ? `${alt.per100.sugar}g ${t.sugar}` : t.notListed} ·{' '}
                    {alt.per100.protein !== null
                      ? `${alt.per100.protein}g ${t.protein}`
                      : t.notListed}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* AI-Assisted Online Lookup Field Verification & Grounded Reference Sources */}
      {product.aiLookupMeta && (
        <section className="fs-card space-y-4 p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {t.aiVerificationTitle}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {t.aiVerificationSubtitle}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-900">
              <span className="text-slate-500 dark:text-slate-400">{t.aiConfidenceLabel}: </span>
              <strong className="font-semibold text-slate-900 dark:text-white">
                {product.aiLookupMeta.confidence === 'high'
                  ? t.aiConfidenceHigh
                  : product.aiLookupMeta.confidence === 'medium'
                    ? t.aiConfidenceMedium
                    : t.aiConfidenceLow}
              </strong>
            </div>
          </div>

          {Object.keys(product.aiLookupMeta.fieldStatus).length > 0 && (
            <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {(
                Object.entries(product.aiLookupMeta.fieldStatus) as [
                  keyof typeof t.aiFieldLabels,
                  AiFieldStatus,
                ][]
              ).map(([fieldKey, status]) => {
                const label = t.aiFieldLabels[fieldKey] ?? fieldKey;
                const badgeClass =
                  status === 'verified'
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200'
                    : status === 'uncertain'
                      ? 'border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/35 dark:text-amber-200'
                      : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400';
                const StatusIcon =
                  status === 'verified'
                    ? CheckCircle2
                    : status === 'uncertain'
                      ? HelpCircle
                      : MinusCircle;
                const statusText =
                  status === 'verified'
                    ? t.aiStatusVerified
                    : status === 'uncertain'
                      ? t.aiStatusUncertain
                      : t.aiStatusMissing;
                return (
                  <div
                    key={fieldKey}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${badgeClass}`}
                  >
                    <span className="truncate font-medium">{label}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-semibold">
                      <StatusIcon className="h-3.5 w-3.5" />
                      <span>{statusText}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {product.aiLookupMeta.sources.length > 0 && (
            <div className="border-t border-slate-200 pt-3.5 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.aiSourcesTitle}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {product.aiLookupMeta.sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-xs items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-teal-800 transition-colors hover:border-teal-500 hover:bg-teal-50 dark:border-slate-700 dark:bg-slate-900 dark:text-teal-300"
                  >
                    <span className="truncate">{src.title}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {product.aiLookupMeta.notes && (
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {product.aiLookupMeta.notes}
            </p>
          )}
        </section>
      )}

      {/* Data Source & Transparency Footer */}
      <section className="fs-card space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex max-w-3xl items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-teal-700 dark:text-teal-400" />
            <div className="text-xs leading-relaxed">
              <p className="font-semibold text-slate-900 dark:text-white">
                {t.dataSourceLabel} {sourceLabel}
              </p>
              <p className="mt-1 text-slate-600 dark:text-slate-400">{t.disclaimerText}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/how-it-works"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <BookOpen className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
              <span>{t.navHowItWorks}</span>
            </Link>
            {product.sourceUrl && (
              <a
                href={product.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
              >
                <span>{t.openSourceLink}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>

        {lookupDiagnostics && (
          <LookupDiagnosticsPanel diagnostics={lookupDiagnostics} compact />
        )}
      </section>

      {showQrModal && (
        <ProductQrModal product={product} onClose={() => setShowQrModal(false)} />
      )}
    </div>
  );
};
