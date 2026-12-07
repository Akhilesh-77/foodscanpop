import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Link, useNavigate, useSearchParams} from 'react-router-dom';
import {Html5Qrcode, Html5QrcodeSupportedFormats} from 'html5-qrcode';
import {
  AlertCircle,
  BookOpen,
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
  WifiOff,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {VERIFIED_UPC_CATALOG} from '../data/upcCatalog';
import {lookupProductByBarcode, searchOpenFoodFactsLive} from '../services/foodApi';
import {
  extractBarcodeFromScan,
  normalizeBarcode,
  validateBarcodeFormat,
} from '../utils/barcode';
import {buildProductQrUrl} from '../utils/productQr';
import {CatalogProductRecord, ScanRecord} from '../types';
import {ProductVisual} from '../components/ProductVisual';
import {ManualProductModal} from '../components/ManualProductModal';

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

  const [tab, setTab] = useState<ScanTab>(
    incomingUpc
      ? 'manual'
      : initialMode === 'search'
        ? 'search'
        : initialMode === 'manual'
          ? 'manual'
          : 'camera',
  );

  const {cachedProducts, allKnownProducts, cacheProduct, addScanRecord} = useApp();
  const navigate = useNavigate();

  // Camera & QR image upload state
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scanLockRef = useRef(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [decodingImage, setDecodingImage] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  // Manual UPC / QR entry state
  const [upcInput, setUpcInput] = useState(incomingUpc || '');

  // Lookup status & result states
  const [lookupBusy, setLookupBusy] = useState<string | null>(null);
  const [notFoundState, setNotFoundState] = useState<{
    barcode: string;
    reason: 'not_found' | 'offline_miss' | 'network_error' | 'unsupported_qr';
    detail: string;
  } | null>(null);
  const [showManualAdd, setShowManualAdd] = useState(false);

  // Search tab state
  const [searchQuery, setSearchQuery] = useState('');
  const [liveResults, setLiveResults] = useState<CatalogProductRecord[]>([]);
  const [searchingLive, setSearchingLive] = useState(false);
  const [liveSearchedOnce, setLiveSearchedOnce] = useState(false);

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
        // Ignore cleanup errors on already-stopped streams
      }
    }
  }, []);

  const performRealLookup = useCallback(
    async (rawCodeOrQr: string, method: ScanRecord['method']) => {
      const extracted = extractBarcodeFromScan(rawCodeOrQr);
      if (!extracted) {
        await stopCamera();
        scanLockRef.current = false;
        setNotFoundState({
          barcode: rawCodeOrQr.trim().slice(0, 80),
          reason: 'unsupported_qr',
          detail:
            'The scanned QR code or text does not contain a FoodScan POP product link, retail barcode (UPC-A, UPC-E, EAN-8, EAN-13), or supported product URL.',
        });
        return;
      }

      await stopCamera();
      setNotFoundState(null);
      setLookupBusy(extracted.barcode);

      const result = await lookupProductByBarcode(extracted.barcode, cachedProducts);
      setLookupBusy(null);
      scanLockRef.current = false;

      if (result.status === 'found') {
        cacheProduct(result.product);
        const resolvedMethod: ScanRecord['method'] =
          extracted.sourceType === 'barcode' ? method : 'qr';
        addScanRecord(result.product, resolvedMethod);
        navigate(`/product/${encodeURIComponent(result.product.barcode)}`);
        return;
      }

      if (result.status === 'offline_miss') {
        setNotFoundState({
          barcode: result.barcode,
          reason: 'offline_miss',
          detail:
            'You are currently offline and this barcode is not in the 120-product local directory or your cached scans. Reconnect to query Open Food Facts live, or add it manually below.',
        });
      } else if (result.status === 'network_error') {
        setNotFoundState({
          barcode: result.barcode,
          reason: 'network_error',
          detail: `Could not reach Open Food Facts (${result.message}). You can retry or add this product manually.`,
        });
      } else {
        setNotFoundState({
          barcode: result.barcode,
          reason: 'not_found',
          detail:
            'No matching product record was found for this exact barcode in our 120-item verified local directory or in Open Food Facts.',
        });
      }
    },
    [addScanRecord, cacheProduct, cachedProducts, navigate, stopCamera],
  );

  // Auto-lookup if navigated from UPC Product Directory via /scan?upc=...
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
          // Keep scanning frames silently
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
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Camera permission was denied or no camera device was detected.';
      setCameraError(
        `Camera access unavailable (${msg}). Use Manual UPC Entry or Product Search instead.`,
      );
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
        // ignore clear errors
      }
      setDecodingImage(false);
      setNotFoundState({
        barcode: file.name,
        reason: 'unsupported_qr',
        detail:
          'No scannable QR code or retail barcode was detected in that image. Make sure the QR code is clear, uncropped, and well-lit.',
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

    // If user typed a barcode directly into Search, run exact barcode lookup!
    if (/^\d{8}$|^\d{12,14}$/.test(normalizeBarcode(q))) {
      await performRealLookup(q, 'search');
      return;
    }

    setSearchingLive(true);
    setLiveSearchedOnce(true);
    const results = await searchOpenFoodFactsLive(q);
    setLiveResults(results);
    setSearchingLive(false);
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

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[#8B5CF6] dark:text-[#C4B5FD]">
            Module A · Live Barcode/QR Camera · Open Food Facts Lookup
          </p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Product Scanner
          </h1>
        </div>

        {/* Mode Segmented Tabs */}
        <div
          role="tablist"
          aria-label="Scanner modes"
          className="inline-flex rounded-xl border-[2.5px] border-[#141414] dark:border-[#4A455C] bg-white dark:bg-[#1D1B24] p-1 shadow-[3px_3px_0px_#141414]"
        >
          {(
            [
              {id: 'camera', label: 'Camera / QR', icon: Camera},
              {id: 'manual', label: 'Enter UPC', icon: Keyboard},
              {id: 'search', label: 'Search Food', icon: Search},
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
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'border-2 border-[#141414] bg-[#FFE600] text-[#141414]'
                    : 'text-[#141414]/75 dark:text-[#FAF7F0]/75 hover:text-[#141414] dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Active Lookup Loading Overlay */}
      {lookupBusy && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div className="pop-card w-full max-w-sm bg-[#FFE600] p-6 text-center text-[#141414]">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border-[2.5px] border-[#141414] bg-white shadow-[4px_4px_0px_#141414]">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
            <p className="mt-4 font-mono-num text-xs font-extrabold">
              UPC {lookupBusy}
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold">
              Looking Up Product...
            </h2>
            <p className="mt-1 text-xs font-semibold">
              Checking local verified UPC directory and Open Food Facts database.
            </p>
          </div>
        </div>
      )}

      {/* PROPER PRODUCT-NOT-FOUND / ERROR PANEL */}
      {notFoundState && (
        <section
          role="alert"
          className="pop-card bg-[#FFD0E3] dark:bg-[#3A1E2D] p-6 text-[#141414] dark:text-[#FAF7F0]"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              {notFoundState.reason === 'offline_miss' ? (
                <WifiOff className="mt-0.5 h-6 w-6 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-6 w-6 shrink-0" />
              )}
              <div>
                <h2 className="font-display text-xl font-extrabold">
                  {notFoundState.reason === 'unsupported_qr'
                    ? 'Unsupported QR Code Payload'
                    : notFoundState.reason === 'offline_miss'
                      ? 'Offline — Product Not Cached Locally'
                      : 'Product Not Found'}
                </h2>
                <p className="mt-1 font-mono-num text-xs font-bold">
                  Scanned / entered: {notFoundState.barcode}
                </p>
                <p className="mt-1.5 max-w-2xl text-xs font-semibold leading-relaxed opacity-90">
                  {notFoundState.detail}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            {notFoundState.reason !== 'unsupported_qr' && (
              <button
                type="button"
                onClick={() => setShowManualAdd(true)}
                className="pop-btn inline-flex min-h-[44px] items-center gap-2 bg-[#38E59D] px-4 py-2 text-xs font-extrabold text-[#141414] cursor-pointer"
              >
                <PlusCircle className="h-4 w-4" />
                <span>Add Missing Product Manually</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setNotFoundState(null);
                if (tab === 'camera') void startCamera();
              }}
              className="pop-btn min-h-[44px] bg-white px-4 py-2 text-xs font-bold text-[#141414] cursor-pointer"
            >
              Try Another Barcode
            </button>
            <Link
              to="/directory"
              className="pop-btn inline-flex min-h-[44px] items-center gap-2 bg-[#FFE600] px-4 py-2 text-xs font-extrabold text-[#141414]"
            >
              <BookOpen className="h-4 w-4" />
              <span>Browse 120 Verified UPCs</span>
            </Link>
          </div>
        </section>
      )}

      {/* TAB 1: CAMERA BARCODE & QR SCANNER */}
      {tab === 'camera' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="pop-card bg-white dark:bg-[#1D1B24] p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-extrabold">
                  Live Barcode &amp; QR Camera
                </h2>
                <p className="text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
                  Reads UPC-A, UPC-E, EAN-8, EAN-13, and product QR links. Camera activates only when started.
                </p>
              </div>

              {cameraActive && (
                <button
                  type="button"
                  onClick={toggleTorch}
                  disabled={!torchSupported}
                  className={`pop-btn inline-flex min-h-[42px] items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold whitespace-nowrap ${
                    torchSupported
                      ? torchOn
                        ? 'bg-[#FFE600] text-[#141414] cursor-pointer'
                        : 'bg-[#FAF7F0] dark:bg-[#272433] cursor-pointer'
                      : 'opacity-50 cursor-not-allowed bg-[#FAF7F0] dark:bg-[#272433]'
                  }`}
                >
                  {torchOn ? <Flashlight className="h-4 w-4" /> : <FlashlightOff className="h-4 w-4" />}
                  <span>{torchSupported ? (torchOn ? 'Light On' : 'Flashlight') : 'No Torch'}</span>
                </button>
              )}
            </div>

            <div className="relative mt-4 flex min-h-[290px] items-center justify-center overflow-hidden rounded-[16px] border-[2.5px] border-[#141414] bg-[#141414]">
              <div id="foodscan-camera-reader" className="w-full" />
              <div id="foodscan-file-qr-reader" className="hidden" />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleQrImageUpload(e)}
                className="hidden"
                aria-label="Upload QR code or barcode image"
              />

              {!cameraActive && !cameraStarting && !decodingImage && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#181620] p-6 text-center text-[#FAF7F0]">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#FFE600] bg-[#FFE600]/15 text-[#FFE600]">
                    <QrCode className="h-8 w-8" />
                  </div>
                  <p className="mt-4 font-display text-lg font-bold">
                    Scan Product QR or Retail Barcode
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-[#FAF7F0]/75">
                    Scan another person&apos;s FoodScan POP Product QR code, any UPC-A / UPC-E / EAN-8 / EAN-13 barcode, or upload a saved QR image.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={startCamera}
                      className="pop-btn inline-flex min-h-[48px] items-center gap-2 bg-[#FFE600] px-6 py-2.5 text-sm font-extrabold text-[#141414] cursor-pointer"
                    >
                      <Camera className="h-4 w-4" />
                      <span>Start Camera Scanner</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="pop-btn inline-flex min-h-[48px] items-center gap-2 bg-[#38E59D] px-4 py-2.5 text-xs font-extrabold text-[#141414] cursor-pointer"
                    >
                      <ImageUp className="h-4 w-4" />
                      <span>Scan QR Image</span>
                    </button>
                  </div>
                </div>
              )}

              {(cameraStarting || decodingImage) && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#181620] p-6 text-center text-[#FAF7F0]">
                  <Loader2 className="h-8 w-8 animate-spin text-[#FFE600]" />
                  <p className="mt-3 font-display text-base font-bold">
                    {decodingImage
                      ? 'Reading QR code from image...'
                      : 'Requesting camera permission...'}
                  </p>
                </div>
              )}

              {cameraActive && (
                <div className="pointer-events-none absolute inset-x-8 top-8 h-1 rounded-full bg-[#FF4D94] shadow-[0_0_12px_#FF4D94] animate-scan-beam" />
              )}
            </div>

            {cameraActive && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-semibold text-[#141414]/70 dark:text-[#FAF7F0]/70">
                  Center any retail barcode or product QR code in the viewfinder.
                </p>
                <button
                  type="button"
                  onClick={() => void stopCamera()}
                  className="pop-btn inline-flex min-h-[44px] items-center gap-2 bg-[#FF4D94] px-4 py-2 text-xs font-bold text-[#141414] cursor-pointer"
                >
                  <CameraOff className="h-4 w-4" />
                  <span>Stop Camera</span>
                </button>
              </div>
            )}

            {cameraError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-3 rounded-xl border-2 border-[#141414] bg-[#FFF59D] p-4 text-xs font-semibold text-[#141414]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-bold">Camera unavailable</p>
                  <p className="mt-0.5 leading-relaxed">{cameraError}</p>
                </div>
              </div>
            )}
          </div>

          {/* Right Panel: Quick Manual UPC & Connected Directory */}
          <div className="pop-card-alt flex flex-col justify-between bg-white dark:bg-[#1D1B24] p-5 lg:col-span-5 space-y-5">
            <div>
              <h2 className="font-display text-lg font-extrabold">
                Quick Manual UPC Lookup
              </h2>
              <p className="mt-1 text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
                Paste any UPC from the Directory (leading zeros preserved) or type a retail barcode to look it up immediately.
              </p>

              <form onSubmit={handleManualSubmit} className="mt-3 flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  value={upcInput}
                  onChange={(e) => setUpcInput(e.target.value)}
                  placeholder="e.g. 0016000170032"
                  aria-label="Enter UPC or EAN barcode"
                  className="pop-input min-h-[44px] flex-1 bg-[#FAF7F0] dark:bg-[#272433] px-3 font-mono-num text-sm font-bold text-[#141414] dark:text-[#FAF7F0]"
                />
                <button
                  type="submit"
                  className="pop-btn min-h-[44px] bg-[#FFE600] px-4 text-xs font-extrabold text-[#141414] whitespace-nowrap cursor-pointer"
                >
                  Look Up
                </button>
              </form>

              <div className="mt-5">
                <p className="text-xs font-extrabold text-[#141414]/70 dark:text-[#FAF7F0]/70">
                  Quick-test verified UPCs from Directory:
                </p>
                <div className="mt-2.5 space-y-2">
                  {quickTestProducts.slice(0, 4).map((prod) => (
                    <button
                      key={prod.barcode}
                      type="button"
                      onClick={() => void performRealLookup(prod.barcode, 'directory')}
                      className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-xl border-2 border-[#141414] dark:border-[#4A455C] bg-[#FAF7F0] dark:bg-[#272433] p-2 text-left transition-transform hover:-translate-y-0.5 hover:bg-[#FFE600]/30 cursor-pointer"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <ProductVisual product={prod} className="h-10 w-12 shrink-0 rounded-lg" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-extrabold">{prod.name}</p>
                          <p className="font-mono-num text-[11px] opacity-70">{prod.barcode}</p>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-extrabold text-[#8B5CF6] dark:text-[#C4B5FD]">
                        Scan →
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <Link
              to="/directory"
              className="pop-btn flex min-h-[44px] w-full items-center justify-center gap-2 bg-[#38E59D] py-2 text-xs font-extrabold text-[#141414]"
            >
              <BookOpen className="h-4 w-4" />
              <span>Open UPC Product Directory (120+ Codes)</span>
            </Link>
          </div>
        </div>
      )}

      {/* TAB 2: DEDICATED MANUAL UPC & QR PAYLOAD ENTRY */}
      {tab === 'manual' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="pop-card bg-white dark:bg-[#1D1B24] p-6 lg:col-span-7 space-y-4">
            <div>
              <h2 className="font-display text-xl font-extrabold">
                Manual UPC / EAN or Product QR Lookup
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#141414]/70 dark:text-[#FAF7F0]/70">
                Enter any 8-, 12-, or 13-digit retail barcode (UPC-A, UPC-E, EAN-8, EAN-13) or paste an Open Food Facts / GS1 Digital Link product QR URL. Leading zeros are preserved automatically.
              </p>
            </div>

            <form onSubmit={handleManualSubmit} className="space-y-3">
              <div>
                <label htmlFor="manual-upc-field" className="block text-xs font-extrabold">
                  Barcode Number or Product QR URL
                </label>
                <input
                  id="manual-upc-field"
                  type="text"
                  value={upcInput}
                  onChange={(e) => setUpcInput(e.target.value)}
                  placeholder="0016000170032 or https://world.openfoodfacts.org/product/0016000170032"
                  className="pop-input mt-1.5 min-h-[50px] w-full bg-[#FAF7F0] dark:bg-[#272433] px-4 font-mono-num text-base font-bold text-[#141414] dark:text-[#FAF7F0]"
                />
              </div>

              {upcInput.trim() && (
                <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                  {extractBarcodeFromScan(upcInput)?.sourceType !== 'barcode' &&
                  extractBarcodeFromScan(upcInput) !== null ? (
                    <span className="inline-flex items-center gap-1.5 text-[#15803D] dark:text-[#38E59D]">
                      <QrCode className="h-4 w-4" />
                      <span>
                        Product identifier extracted from QR URL:{' '}
                        <span className="font-mono-num">
                          {extractBarcodeFromScan(upcInput)?.barcode}
                        </span>
                      </span>
                    </span>
                  ) : validation.isValidRetail ? (
                    <span className="inline-flex items-center gap-1.5 text-[#15803D] dark:text-[#38E59D]">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>
                        Format: {validation.format} ·{' '}
                        {validation.hasValidCheckDigit
                          ? 'Valid GS1 check digit'
                          : 'Check digit warning — will still attempt lookup'}
                      </span>
                    </span>
                  ) : (
                    <span className="text-[#141414]/65 dark:text-[#FAF7F0]/65">
                      Enter 8, 12, or 13 digits (or a supported product QR URL).
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={!upcInput.trim()}
                  className="pop-btn inline-flex min-h-[48px] items-center gap-2 bg-[#FFE600] px-6 py-2.5 text-sm font-extrabold text-[#141414] disabled:opacity-50 cursor-pointer"
                >
                  <ScanBarcode className="h-4 w-4" />
                  <span>Look Up Product</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowManualAdd(true)}
                  className="pop-btn inline-flex min-h-[48px] items-center gap-2 bg-[#FAF7F0] dark:bg-[#272433] px-4 py-2.5 text-xs font-bold cursor-pointer"
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>Add Custom Product</span>
                </button>
              </div>
            </form>
          </section>

          <section className="pop-card-alt bg-white dark:bg-[#1D1B24] p-6 lg:col-span-5 space-y-4">
            <h2 className="font-display text-lg font-extrabold">
              Test Real Verified UPCs &amp; QR URL
            </h2>
            <p className="text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
              Tap any verified product below or test a real GS1/Open Food Facts QR link.
            </p>

            <div className="space-y-2">
              {quickTestProducts.map((prod) => (
                <button
                  key={prod.barcode}
                  type="button"
                  onClick={() => {
                    setUpcInput(prod.barcode);
                    void performRealLookup(prod.barcode, 'manual-upc');
                  }}
                  className="flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl border-2 border-[#141414] dark:border-[#4A455C] bg-[#FAF7F0] dark:bg-[#272433] px-3 py-2 text-left hover:bg-[#FFE600]/35 cursor-pointer"
                >
                  <span className="truncate text-xs font-extrabold">{prod.name}</span>
                  <span className="font-mono-num text-xs font-bold text-[#8B5CF6] dark:text-[#C4B5FD]">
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
                className="flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl border-2 border-[#141414] bg-[#C7F9E2] dark:bg-[#19382B] px-3 py-2 text-left text-xs font-extrabold cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <QrCode className="h-4 w-4 shrink-0" />
                  <span>Test FoodScan Product QR (Cheerios)</span>
                </span>
                <span>Run →</span>
              </button>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: SEARCH BY PRODUCT NAME OR BARCODE (LOCAL + LIVE OPEN FOOD FACTS) */}
      {tab === 'search' && (
        <div className="space-y-5">
          <form
            onSubmit={handleLiveSearch}
            className="pop-card-alt bg-white dark:bg-[#1D1B24] p-5 space-y-3"
          >
            <label htmlFor="scanner-name-search" className="block font-display text-base font-extrabold">
              Search Local Verified Catalogue &amp; Live Open Food Facts
            </label>
            <div className="flex flex-wrap gap-2.5">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#141414]/60 dark:text-[#FAF7F0]/60" />
                <input
                  id="scanner-name-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Type product name, brand, or UPC barcode (e.g. Cheerios, Nutella, 0044000060237)..."
                  className="pop-input min-h-[48px] w-full bg-[#FAF7F0] dark:bg-[#272433] pl-10 pr-4 text-sm font-semibold text-[#141414] dark:text-[#FAF7F0]"
                />
              </div>
              <button
                type="submit"
                disabled={searchingLive || searchQuery.trim().length < 2}
                className="pop-btn inline-flex min-h-[48px] items-center gap-2 bg-[#FFE600] px-5 text-xs font-extrabold text-[#141414] disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                {searchingLive ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                <span>Search Open Food Facts Live</span>
              </button>
            </div>
          </form>

          {/* Live Open Food Facts API Results */}
          {liveSearchedOnce && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-extrabold">
                Live Open Food Facts Results ({liveResults.length})
              </h2>
              {searchingLive ? (
                <div className="pop-card-alt bg-white dark:bg-[#1D1B24] p-6 text-center text-sm font-bold">
                  Querying Open Food Facts...
                </div>
              ) : liveResults.length === 0 ? (
                <div className="pop-card-alt bg-white dark:bg-[#1D1B24] p-6 text-center text-xs font-semibold text-[#141414]/70 dark:text-[#FAF7F0]/70">
                  No live results returned for &ldquo;{searchQuery}&rdquo; (or currently offline). Check local verified matches below.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {liveResults.map((prod) => (
                    <button
                      key={prod.barcode}
                      type="button"
                      onClick={() => openSearchResult(prod)}
                      className="pop-card-alt flex flex-col justify-between bg-white dark:bg-[#1D1B24] p-4 text-left transition-transform hover:-translate-y-0.5 cursor-pointer"
                    >
                      <div>
                        <ProductVisual product={prod} className="aspect-[4/3] w-full rounded-[12px]" />
                        <p className="mt-3 text-xs font-semibold text-[#8B5CF6] dark:text-[#C4B5FD]">
                          {prod.brand} · Open Food Facts Live
                        </p>
                        <h3 className="mt-0.5 font-display text-base font-extrabold leading-snug">
                          {prod.name}
                        </h3>
                        <p className="mt-1 font-mono-num text-xs opacity-70">
                          UPC {prod.barcode}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Instant Offline Local Verified Matches */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold">
                {searchQuery.trim()
                  ? `Local Verified Directory Matches (${localSearchMatches.length})`
                  : 'Featured from Local Verified UPC Directory'}
              </h2>
              <Link
                to="/directory"
                className="text-xs font-bold underline decoration-2 underline-offset-4"
              >
                View all 120 UPCs
              </Link>
            </div>

            {localSearchMatches.length === 0 ? (
              <div className="pop-card-alt bg-white dark:bg-[#1D1B24] p-6 text-center text-xs font-semibold text-[#141414]/70 dark:text-[#FAF7F0]/70">
                No local matches for &ldquo;{searchQuery}&rdquo;. Click <strong>Search Open Food Facts Live</strong> above to query the full global database.
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {localSearchMatches.map((prod) => (
                  <button
                    key={prod.barcode}
                    type="button"
                    onClick={() => openSearchResult(prod)}
                    className="pop-card-alt flex flex-col justify-between bg-white dark:bg-[#1D1B24] p-4 text-left transition-transform hover:-translate-y-0.5 cursor-pointer"
                  >
                    <div>
                      <ProductVisual product={prod} className="aspect-[4/3] w-full rounded-[12px]" />
                      <p className="mt-3 text-xs font-semibold text-[#141414]/60 dark:text-[#FAF7F0]/60">
                        {prod.brand} · {prod.category}
                      </p>
                      <h3 className="mt-0.5 font-display text-base font-extrabold leading-snug">
                        {prod.name}
                      </h3>
                      <p className="mt-1 font-mono-num text-xs opacity-70">
                        UPC {prod.barcode}
                      </p>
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
