import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useNavigate, useSearchParams} from 'react-router-dom';
import {Html5Qrcode, Html5QrcodeSupportedFormats} from 'html5-qrcode';
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  Flashlight,
  FlashlightOff,
  ImageUp,
  Keyboard,
  Loader2,
  PlusCircle,
  QrCode,
  ScanBarcode,
  Search,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatMsg} from '../i18n/translations';
import {VERIFIED_UPC_CATALOG} from '../data/upcCatalog';
import {
  LookupProgressStep,
  lookupProductByBarcode,
  searchOpenFoodFactsLive,
  searchProductViaAiOnline,
} from '../services/foodApi';
import {
  extractBarcodeFromScan,
  normalizeBarcode,
  validateBarcodeFormat,
} from '../utils/barcode';
import {buildProductQrUrl} from '../utils/productQr';
import {CatalogProductRecord, LookupDiagnostics, LookupErrorCode, ScanRecord} from '../types';
import {ProductVisual} from '../components/ProductVisual';
import {HealthScoreInline} from '../components/HealthScoreCard';
import {ManualProductModal} from '../components/ManualProductModal';
import {
  getErrorCodeBadgeTone,
  LookupDiagnosticsPanel,
} from '../components/LookupDiagnosticsPanel';

type ScanTab = 'camera' | 'manual' | 'search';

const SUPPORTED_FORMATS = [
  Html5QrcodeSupportedFormats.QR_CODE,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.CODE_128,
];

const QUICK_TEST_BARCODES = [
  '0016000170032', // Cheerios
  '0044000060237', // Oreo
  '0049000050103', // Coca Cola
  '0857777004195', // Blueberry RXBAR
  '0028400047456', // Doritos
  '0190646631727', // Oatly Barista
];

export const ScannerPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode = searchParams.get('mode');
  const incomingUpc = searchParams.get('upc');
  const incomingQuery = searchParams.get('q') || '';

  const [tab, setTab] = useState<ScanTab>(
    incomingUpc
      ? 'manual'
      : initialMode === 'search'
        ? 'search'
        : initialMode === 'manual'
          ? 'manual'
          : 'camera',
  );

  const {cachedProducts, allKnownProducts, cacheProduct, addScanRecord, t} = useApp();
  const navigate = useNavigate();

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scanLockRef = useRef(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [decodingImage, setDecodingImage] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const [upcInput, setUpcInput] = useState(incomingUpc || '');

  const [lookupBusy, setLookupBusy] = useState<string | null>(null);
  const [lookupStep, setLookupStep] = useState<LookupProgressStep>('local');
  const [notFoundState, setNotFoundState] = useState<{
    barcode: string;
    reason: 'lookup_error' | 'unsupported_qr';
    errorCode?: LookupErrorCode;
    userTitle?: string;
    userMessage?: string;
    diagnostics?: LookupDiagnostics;
  } | null>(null);
  const [showManualAdd, setShowManualAdd] = useState(false);

  const [searchQuery, setSearchQuery] = useState(incomingQuery);
  const [liveResults, setLiveResults] = useState<CatalogProductRecord[]>([]);
  const [searchingLive, setSearchingLive] = useState(false);
  const [liveSearchedOnce, setLiveSearchedOnce] = useState(false);
  const [aiSearchBusy, setAiSearchBusy] = useState(false);
  const [aiSearchFeedback, setAiSearchFeedback] = useState<{
    errorCode?: LookupErrorCode;
    httpStatus?: number;
    message: string;
    detail?: string;
  } | null>(null);

  useEffect(() => {
    if (incomingQuery) {
      setSearchQuery(incomingQuery);
      setTab('search');
    }
  }, [incomingQuery]);

  const validation = useMemo(() => validateBarcodeFormat(upcInput), [upcInput]);

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    setTorchOn(false);
    setTorchSupported(false);
    setCameraActive(false);
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
        instance.clear();
      } catch {
        // ignore cleanup errors
      }
    }
  }, []);

  const performRealLookup = useCallback(
    async (rawCodeOrQr: string, method: ScanRecord['method']) => {
      const extracted = extractBarcodeFromScan(rawCodeOrQr);
      const isDirectTypedInput =
        method === 'manual-upc' || method === 'directory' || method === 'search';

      if (!extracted && !isDirectTypedInput) {
        await stopCamera();
        scanLockRef.current = false;
        setNotFoundState({
          barcode: rawCodeOrQr.trim().slice(0, 80),
          reason: 'unsupported_qr',
          errorCode: 'INVALID_UPC',
          userTitle: t.unsupportedQrTitle,
          userMessage: t.unsupportedQrDesc,
        });
        return;
      }

      const targetCode = extracted ? extracted.barcode : rawCodeOrQr.trim();

      await stopCamera();
      setNotFoundState(null);
      setLookupStep('local');
      setLookupBusy(targetCode);

      const result = await lookupProductByBarcode(targetCode, cachedProducts, {
        onStep: (step) => setLookupStep(step),
      });
      setLookupBusy(null);
      scanLockRef.current = false;

      if (result.status === 'found') {
        cacheProduct(result.product);
        const resolvedMethod: ScanRecord['method'] =
          !extracted || extracted.sourceType === 'barcode' ? method : 'qr';
        addScanRecord(result.product, resolvedMethod);
        navigate(`/product/${encodeURIComponent(result.product.barcode)}`, {
          state: {
            lookupDiagnostics: result.diagnostics,
            resolvedOrigin: result.origin,
          },
        });
        return;
      }

      setNotFoundState({
        barcode: result.barcode,
        reason: 'lookup_error',
        errorCode: result.errorCode,
        userTitle: result.userTitle,
        userMessage: result.userMessage,
        diagnostics: result.diagnostics,
      });
    },
    [addScanRecord, cacheProduct, cachedProducts, navigate, stopCamera, t.unsupportedQrDesc, t.unsupportedQrTitle],
  );

  const handledIncomingRef = useRef<string | null>(null);
  useEffect(() => {
    if (incomingUpc && handledIncomingRef.current !== incomingUpc) {
      handledIncomingRef.current = incomingUpc;
      setUpcInput(incomingUpc);
      void performRealLookup(incomingUpc, 'directory');
    }
  }, [incomingUpc, performRealLookup]);

  useEffect(() => {
    if (tab !== 'camera') {
      void stopCamera();
    }
    return () => {
      void stopCamera();
    };
  }, [tab, stopCamera]);

  const switchTab = (next: ScanTab) => {
    setTab(next);
    setNotFoundState(null);
    setCameraError(null);
    setSearchParams({mode: next}, {replace: true});
  };

  const startCamera = async () => {
    setCameraError(null);
    setNotFoundState(null);
    setCameraStarting(true);
    scanLockRef.current = false;

    try {
      const scanner = new Html5Qrcode('foodscan-camera-reader', {
        formatsToSupport: SUPPORTED_FORMATS,
        verbose: false,
      });
      scannerRef.current = scanner;

      await scanner.start(
        {facingMode: 'environment'},
        {
          fps: 12,
          qrbox: (viewfinderWidth, viewfinderHeight) => {
            const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
            const size = Math.max(200, Math.min(280, Math.floor(minEdge * 0.78)));
            return {width: size, height: size};
          },
          aspectRatio: 4 / 3,
        },
        (decodedText) => {
          if (scanLockRef.current) return;
          scanLockRef.current = true;
          void performRealLookup(decodedText, 'barcode');
        },
        () => {
          // keep scanning
        },
      );

      setCameraActive(true);
      try {
        const capabilities = scanner.getRunningTrackCameraCapabilities();
        const torchFeature = capabilities.torchFeature();
        setTorchSupported(Boolean(torchFeature && torchFeature.isSupported()));
      } catch {
        setTorchSupported(false);
      }
    } catch {
      setCameraError(t.cameraUnavailableDesc);
      await stopCamera();
    } finally {
      setCameraStarting(false);
    }
  };

  const toggleTorch = async () => {
    const instance = scannerRef.current;
    if (!instance || !torchSupported) return;
    try {
      const torchFeature = instance.getRunningTrackCameraCapabilities().torchFeature();
      const next = !torchOn;
      await torchFeature.apply(next);
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
      setTorchOn(false);
    }
  };

  const handleQrImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCameraError(null);
    setNotFoundState(null);
    setDecodingImage(true);
    await stopCamera();

    const fileScanner = new Html5Qrcode('foodscan-file-qr-reader', {
      formatsToSupport: SUPPORTED_FORMATS,
      verbose: false,
    });
    try {
      const decodedText = await fileScanner.scanFile(file, false);
      fileScanner.clear();
      setDecodingImage(false);
      await performRealLookup(decodedText, 'qr');
    } catch {
      try {
        fileScanner.clear();
      } catch {
        // ignore
      }
      setDecodingImage(false);
      setNotFoundState({
        barcode: file.name,
        reason: 'unsupported_qr',
      });
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!upcInput.trim()) return;
    void performRealLookup(upcInput, 'manual-upc');
  };

  const localSearchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return VERIFIED_UPC_CATALOG.slice(0, 12);
    return allKnownProducts
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.barcode.includes(normalizeBarcode(q)),
      )
      .slice(0, 24);
  }, [allKnownProducts, searchQuery]);

  const handleLiveSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q.length < 2) return;

    if (/^\d{8}$|^\d{12,14}$/.test(normalizeBarcode(q))) {
      await performRealLookup(q, 'search');
      return;
    }

    setSearchingLive(true);
    setLiveSearchedOnce(true);
    setAiSearchFeedback(null);
    const results = await searchOpenFoodFactsLive(q);
    setLiveResults(results);
    setSearchingLive(false);
  };

  const handleAiSearchFallback = async () => {
    const q = searchQuery.trim();
    if (q.length < 2 || aiSearchBusy) return;
    setAiSearchBusy(true);
    setAiSearchFeedback(null);
    const res = await searchProductViaAiOnline(q);
    setAiSearchBusy(false);
    if (res.status === 'found' && res.product) {
      cacheProduct(res.product);
      addScanRecord(res.product, 'search');
      navigate(`/product/${encodeURIComponent(res.product.barcode)}`);
      return;
    }
    setAiSearchFeedback({
      errorCode: res.errorCode,
      httpStatus: res.httpStatus,
      message: res.userMessage || t.aiNotFoundNote,
      detail: res.detail,
    });
  };

  const openSearchResult = (product: CatalogProductRecord) => {
    cacheProduct(product);
    addScanRecord(product, 'search');
    navigate(`/product/${encodeURIComponent(product.barcode)}`);
  };

  const quickTestProducts = useMemo(
    () =>
      QUICK_TEST_BARCODES.map((code) =>
        VERIFIED_UPC_CATALOG.find((p) => p.barcode === code),
      ).filter((p): p is CatalogProductRecord => Boolean(p)),
    [],
  );

  const lookupStepMessage =
    lookupStep === 'ai'
      ? t.lookupStepAi
      : lookupStep === 'enrich'
        ? t.lookupStepEnrich
        : lookupStep === 'api'
          ? t.lookupStepApi
          : t.lookupStepLocal;

  const notFoundDesc = notFoundState
    ? notFoundState.userMessage || t.notFoundDesc
    : '';

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
            {t.scannerSubtitle}
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            {t.scannerTitle}
          </h1>
        </div>

        {/* Mode Segmented Control */}
        <div
          role="tablist"
          aria-label={t.scannerTitle}
          className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900"
        >
          {(
            [
              {id: 'camera', label: t.tabCamera, icon: Camera},
              {id: 'manual', label: t.tabManual, icon: Keyboard},
              {id: 'search', label: t.tabSearch, icon: Search},
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchTab(item.id)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Active Lookup Loading Modal */}
      {lookupBusy && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="fs-card w-full max-w-sm p-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
              <Loader2 className="h-7 w-7 animate-spin" />
            </div>
            <p className="mt-4 font-mono-num text-xs font-semibold text-slate-500 dark:text-slate-400">
              {lookupBusy}
            </p>
            <h2 className="mt-1 font-display text-xl font-bold">{t.lookingUpTitle}</h2>
            <p className="mt-1.5 text-xs font-medium text-teal-700 dark:text-teal-300">
              {lookupStepMessage}
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              {(['local', 'api', 'ai'] as const).map((tier) => {
                const active =
                  lookupStep === tier || (tier === 'ai' && lookupStep === 'enrich');
                const passed =
                  (tier === 'local' && lookupStep !== 'local') ||
                  (tier === 'api' && (lookupStep === 'ai' || lookupStep === 'enrich'));
                return (
                  <span
                    key={tier}
                    className={`h-2 rounded-full transition-all ${
                      active
                        ? 'w-8 bg-teal-600 dark:bg-teal-400'
                        : passed
                          ? 'w-4 bg-emerald-500'
                          : 'w-4 bg-slate-200 dark:bg-slate-700'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Product Lookup Error & Technical Diagnostics Panel */}
      {notFoundState && (
        <section
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50/90 p-5 text-rose-950 dark:border-rose-800/70 dark:bg-rose-950/35 dark:text-rose-100"
        >
          <div className="flex items-start gap-3">
            {notFoundState.errorCode === 'API_CONNECTION_ERROR' ? (
              <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-rose-700 dark:text-rose-300" />
            ) : (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700 dark:text-rose-300" />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-bold">
                  {notFoundState.userTitle || t.notFoundTitle}
                </h2>
                {notFoundState.errorCode && (
                  <span
                    className={`rounded-md border px-2 py-0.5 font-mono-num text-[11px] font-bold ${getErrorCodeBadgeTone(
                      notFoundState.errorCode,
                    )}`}
                  >
                    {notFoundState.errorCode}
                  </span>
                )}
              </div>
              <p className="mt-1 font-mono-num text-xs font-semibold">
                {formatMsg(t.scannedValueLabel, {value: notFoundState.barcode || '—'})}
              </p>
              <p className="mt-1.5 max-w-2xl text-xs leading-relaxed opacity-90">
                {notFoundDesc}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            {notFoundState.errorCode !== 'INVALID_UPC' &&
              notFoundState.reason !== 'unsupported_qr' && (
                <button
                  type="button"
                  onClick={() => void performRealLookup(notFoundState.barcode, 'manual-upc')}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 cursor-pointer"
                >
                  <ScanBarcode className="h-4 w-4" />
                  <span>Retry Lookup</span>
                </button>
              )}
            {notFoundState.errorCode !== 'INVALID_UPC' &&
              notFoundState.reason !== 'unsupported_qr' && (
                <button
                  type="button"
                  onClick={() => setShowManualAdd(true)}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 cursor-pointer"
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>{t.addMissingProductBtn}</span>
                </button>
              )}
            <button
              type="button"
              onClick={() => {
                setNotFoundState(null);
                if (tab === 'camera') void startCamera();
              }}
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 cursor-pointer"
            >
              {t.tryAnotherCode}
            </button>
          </div>

          {notFoundState.diagnostics && (
            <LookupDiagnosticsPanel diagnostics={notFoundState.diagnostics} />
          )}
        </section>
      )}

      {/* TAB 1: CAMERA BARCODE & QR SCANNER */}
      {tab === 'camera' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="fs-card p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold">{t.liveCameraTitle}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.liveCameraDesc}
                </p>
              </div>

              {cameraActive && (
                <button
                  type="button"
                  onClick={toggleTorch}
                  disabled={!torchSupported}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    torchSupported
                      ? torchOn
                        ? 'border-amber-400 bg-amber-50 text-amber-900 cursor-pointer'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer'
                      : 'border-slate-200 bg-slate-50 text-slate-400 opacity-60 cursor-not-allowed dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  {torchOn ? (
                    <Flashlight className="h-4 w-4" />
                  ) : (
                    <FlashlightOff className="h-4 w-4" />
                  )}
                  <span>
                    {torchSupported
                      ? torchOn
                        ? t.flashlightOn
                        : t.flashlightOff
                      : t.noFlashlight}
                  </span>
                </button>
              )}
            </div>

            <div className="relative mt-4 flex min-h-[290px] items-center justify-center overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
              <div id="foodscan-camera-reader" className="w-full" />
              <div id="foodscan-file-qr-reader" className="hidden" />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleQrImageUpload(e)}
                className="hidden"
                aria-label={t.scanQrImage}
              />

              {!cameraActive && !cameraStarting && !decodingImage && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900 p-6 text-center text-white">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-teal-400/40 bg-teal-500/15 text-teal-300">
                    <QrCode className="h-7 w-7" />
                  </div>
                  <p className="mt-4 font-display text-base font-bold">{t.cameraPromptTitle}</p>
                  <p className="mt-1 max-w-xs text-xs text-slate-300">{t.cameraPromptDesc}</p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={startCamera}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-500 cursor-pointer"
                    >
                      <Camera className="h-4 w-4" />
                      <span>{t.startCamera}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-700 cursor-pointer"
                    >
                      <ImageUp className="h-4 w-4" />
                      <span>{t.scanQrImage}</span>
                    </button>
                  </div>
                </div>
              )}

              {(cameraStarting || decodingImage) && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900 p-6 text-center text-white">
                  <Loader2 className="h-8 w-8 animate-spin text-teal-400" />
                  <p className="mt-3 text-sm font-semibold">
                    {decodingImage ? t.readingQrImage : t.cameraRequesting}
                  </p>
                </div>
              )}

              {cameraActive && (
                <div className="pointer-events-none absolute inset-x-8 top-8 h-0.5 rounded-full bg-teal-400 shadow-[0_0_12px_#2DD4BF] animate-scan-beam" />
              )}
            </div>

            {cameraActive && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-600 dark:text-slate-400">{t.cameraTip}</p>
                <button
                  type="button"
                  onClick={() => void stopCamera()}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300 cursor-pointer"
                >
                  <CameraOff className="h-4 w-4" />
                  <span>{t.stopCamera}</span>
                </button>
              </div>
            )}

            {cameraError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/35 dark:text-amber-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">{t.cameraUnavailableTitle}</p>
                  <p className="mt-0.5 leading-relaxed">{cameraError}</p>
                </div>
              </div>
            )}
          </div>

          {/* Right Panel: Quick Manual Barcode & Popular Foods */}
          <div className="fs-card flex flex-col justify-between space-y-5 p-5 lg:col-span-5">
            <div>
              <h2 className="font-display text-base font-bold">{t.quickBarcodeTitle}</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {t.quickBarcodeDesc}
              </p>

              <form onSubmit={handleManualSubmit} className="mt-3 flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  value={upcInput}
                  onChange={(e) => setUpcInput(e.target.value)}
                  placeholder={t.barcodePlaceholder}
                  aria-label={t.quickBarcodeTitle}
                  className="fs-input min-h-[42px] flex-1 px-3 font-mono-num text-sm font-semibold"
                />
                <button
                  type="submit"
                  className="min-h-[42px] rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 whitespace-nowrap cursor-pointer"
                >
                  {t.lookUp}
                </button>
              </form>

              <div className="mt-5">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {t.quickTryTitle}
                </p>
                <div className="mt-2.5 space-y-2">
                  {quickTestProducts.slice(0, 4).map((prod) => (
                    <button
                      key={prod.barcode}
                      type="button"
                      onClick={() => void performRealLookup(prod.barcode, 'manual-upc')}
                      className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2 text-left transition-colors hover:border-teal-500/60 hover:bg-teal-50/40 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <ProductVisual product={prod} className="h-10 w-12 shrink-0 rounded-lg" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                            {prod.name}
                          </p>
                          <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                            {prod.barcode}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-teal-700 dark:text-teal-400">
                        {t.scanAction} →
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DEDICATED MANUAL BARCODE & QR ENTRY */}
      {tab === 'manual' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="fs-card space-y-4 p-6 lg:col-span-7">
            <div>
              <h2 className="font-display text-lg font-bold">{t.manualTitle}</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {t.manualDesc}
              </p>
            </div>

            <form onSubmit={handleManualSubmit} className="space-y-3">
              <div>
                <label
                  htmlFor="manual-upc-field"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {t.manualFieldLabel}
                </label>
                <input
                  id="manual-upc-field"
                  type="text"
                  value={upcInput}
                  onChange={(e) => setUpcInput(e.target.value)}
                  placeholder={t.barcodePlaceholder}
                  className="fs-input mt-1.5 min-h-[48px] w-full px-4 font-mono-num text-base font-semibold"
                />
              </div>

              {upcInput.trim() && (
                <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
                  {extractBarcodeFromScan(upcInput)?.sourceType !== 'barcode' &&
                  extractBarcodeFromScan(upcInput) !== null ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                      <QrCode className="h-4 w-4" />
                      <span>
                        {formatMsg(t.qrDetectedLabel, {
                          code: extractBarcodeFromScan(upcInput)?.barcode ?? '',
                        })}
                      </span>
                    </span>
                  ) : validation.isValidRetail && validation.hasValidCheckDigit ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>
                        {formatMsg(t.validBarcodeLabel, {format: validation.format})}
                      </span>
                    </span>
                  ) : validation.isValidRetail && !validation.hasValidCheckDigit ? (
                    <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                      <AlertCircle className="h-4 w-4" />
                      <span>
                        {validation.format} length detected, but GS1 check digit does not match (INVALID_UPC).
                      </span>
                    </span>
                  ) : (
                    <span className="text-slate-500 dark:text-slate-400">{t.barcodeHint}</span>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={!upcInput.trim()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500 cursor-pointer"
                >
                  <ScanBarcode className="h-4 w-4" />
                  <span>{t.lookUpProduct}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowManualAdd(true)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>{t.addCustomProduct}</span>
                </button>
              </div>
            </form>
          </section>

          <section className="fs-card space-y-4 p-6 lg:col-span-5">
            <h2 className="font-display text-base font-bold">{t.testVerifiedTitle}</h2>

            <div className="space-y-2">
              {quickTestProducts.map((prod) => (
                <button
                  key={prod.barcode}
                  type="button"
                  onClick={() => {
                    setUpcInput(prod.barcode);
                    void performRealLookup(prod.barcode, 'manual-upc');
                  }}
                  className="flex min-h-[46px] w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-left transition-colors hover:border-teal-500/60 hover:bg-teal-50/40 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                    {prod.name}
                  </span>
                  <span className="font-mono-num text-xs font-medium text-teal-700 dark:text-teal-400">
                    {prod.barcode}
                  </span>
                </button>
              ))}

              <button
                type="button"
                onClick={() => {
                  const sampleQr = buildProductQrUrl('0016000170032');
                  setUpcInput(sampleQr);
                  void performRealLookup(sampleQr, 'qr');
                }}
                className="flex min-h-[46px] w-full items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-left text-xs font-semibold text-teal-900 transition-colors hover:bg-teal-100/70 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-200 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <QrCode className="h-4 w-4 shrink-0" />
                  <span>{t.testQrButton}</span>
                </span>
                <span>→</span>
              </button>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: SEARCH BY PRODUCT NAME OR BARCODE */}
      {tab === 'search' && (
        <div className="space-y-5">
          <form onSubmit={handleLiveSearch} className="fs-card space-y-3 p-5">
            <label
              htmlFor="scanner-name-search"
              className="block font-display text-sm font-bold text-slate-900 dark:text-white"
            >
              {t.searchOnlineTitle}
            </label>
            <div className="flex flex-wrap gap-2.5">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="scanner-name-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchOnlinePlaceholder}
                  className="fs-input min-h-[44px] w-full pl-10 pr-4 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={searchingLive || searchQuery.trim().length < 2}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-teal-700 px-5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500 whitespace-nowrap cursor-pointer"
              >
                {searchingLive ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                <span>{t.searchOnlineBtn}</span>
              </button>
            </div>
          </form>

          {liveSearchedOnce && (
            <section className="space-y-3">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {formatMsg(t.liveResultsTitle, {count: liveResults.length})}
              </h2>
              {searchingLive ? (
                <div className="fs-card p-6 text-center text-sm text-slate-600 dark:text-slate-400">
                  {t.searchingOnline}
                </div>
              ) : liveResults.length === 0 ? (
                <div className="fs-card space-y-3 p-6 text-center">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t.noOnlineResults}</p>
                  <p className="mx-auto max-w-md text-xs text-slate-600 dark:text-slate-300">
                    {t.aiSearchFallbackDesc}
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      disabled={aiSearchBusy}
                      onClick={() => void handleAiSearchFallback()}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-600 cursor-pointer"
                    >
                      {aiSearchBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                      <span>{aiSearchBusy ? t.aiEnrichingBtn : t.aiSearchFallbackBtn}</span>
                    </button>
                  </div>
                  {aiSearchFeedback && (
                    <div className="mx-auto max-w-lg rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-left text-xs text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/35 dark:text-amber-200">
                      <div className="flex flex-wrap items-center gap-2">
                        {aiSearchFeedback.errorCode && (
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${getErrorCodeBadgeTone(
                              aiSearchFeedback.errorCode,
                            )}`}
                          >
                            {aiSearchFeedback.errorCode}
                          </span>
                        )}
                        {aiSearchFeedback.httpStatus !== undefined && (
                          <span className="font-mono-num text-[10px] opacity-80">
                            HTTP {aiSearchFeedback.httpStatus}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 leading-relaxed">{aiSearchFeedback.message}</p>
                      {aiSearchFeedback.detail && (
                        <p className="mt-1 font-mono-num text-[10px] opacity-75">
                          {aiSearchFeedback.detail}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {liveResults.map((prod) => (
                    <button
                      key={prod.barcode}
                      type="button"
                      onClick={() => openSearchResult(prod)}
                      className="fs-card flex flex-col justify-between p-4 text-left transition-colors hover:border-teal-500/60 cursor-pointer"
                    >
                      <div>
                        <ProductVisual product={prod} className="aspect-[4/3] w-full rounded-xl" />
                        <p className="mt-3 text-xs font-medium text-teal-700 dark:text-teal-400">
                          {prod.brand} · {t.compareApiBadge}
                        </p>
                        <h3 className="mt-0.5 line-clamp-2 font-display text-sm font-bold leading-snug text-slate-900 dark:text-white">
                          {prod.name}
                        </h3>
                        <p className="mt-1 font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                          {prod.barcode}
                        </p>
                      </div>
                      <div className="mt-3 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                        <HealthScoreInline product={prod} showBar />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          <section className="space-y-3">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {searchQuery.trim()
                ? formatMsg(t.localMatchesTitle, {count: localSearchMatches.length})
                : t.featuredFoodsTitle}
            </h2>

            {localSearchMatches.length === 0 ? (
              <div className="fs-card p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                {t.noLocalMatches}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {localSearchMatches.map((prod) => (
                  <button
                    key={prod.barcode}
                    type="button"
                    onClick={() => openSearchResult(prod)}
                    className="fs-card flex flex-col justify-between p-4 text-left transition-colors hover:border-teal-500/60 cursor-pointer"
                  >
                    <div>
                      <ProductVisual product={prod} className="aspect-[4/3] w-full rounded-xl" />
                      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                        {prod.brand} · {t.categories[prod.category]}
                      </p>
                      <h3 className="mt-0.5 line-clamp-2 font-display text-sm font-bold leading-snug text-slate-900 dark:text-white">
                        {prod.name}
                      </h3>
                      <p className="mt-1 font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                        {prod.barcode}
                      </p>
                    </div>
                    <div className="mt-3 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                      <HealthScoreInline product={prod} showBar />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {showManualAdd && (
        <ManualProductModal
          initialBarcode={notFoundState?.barcode || upcInput}
          onClose={() => setShowManualAdd(false)}
          onSave={(newProduct) => {
            cacheProduct(newProduct);
            addScanRecord(newProduct, 'user-entry');
            setShowManualAdd(false);
            setNotFoundState(null);
            navigate(`/product/${encodeURIComponent(newProduct.barcode)}`);
          }}
        />
      )}
    </div>
  );
};
