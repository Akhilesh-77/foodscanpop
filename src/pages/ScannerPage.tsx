import React, {useEffect, useMemo, useRef, useState} from 'react';
import {useNavigate, useSearchParams} from 'react-router-dom';
import {Html5Qrcode, Html5QrcodeSupportedFormats} from 'html5-qrcode';
import {
  AlertCircle,
  Camera,
  CameraOff,
  FileImage,
  Flashlight,
  FlashlightOff,
  ScanBarcode,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import {DEMO_PRODUCTS, getProductByBarcode} from '../data/products';
import {useApp} from '../context/AppContext';
import {ProductVisual} from '../components/ProductVisual';

type ScanMode = 'barcode' | 'label' | 'demo';

const BARCODE_FORMATS = [
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.QR_CODE,
];

const LABEL_SAMPLES = [
  {
    id: 'zap-os-honey',
    label: 'Honey Ring Cereal Box Back',
    snippet: 'Serving 40g · 157 kcal · Sugar 29g/100g · Whole Grain Corn, Cane Sugar, Honey',
  },
  {
    id: 'oat-almond-bar',
    label: 'Protein Bar Wrapper Panel',
    snippet: 'Serving 60g · 233 kcal · Protein 15g · Roasted Almonds, Pea & Whey Crisps, Oats',
  },
  {
    id: 'spicy-cup-noodles',
    label: 'Instant Ramen Cup Nutrition Label',
    snippet: 'Serving 70g · 312 kcal · Salt 2.9g/100g · Enriched Wheat Flour, Palm Oil, Chili Sachet',
  },
];

export const ScannerPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode = (searchParams.get('mode') as ScanMode) || 'barcode';
  const [mode, setMode] = useState<ScanMode>(
    ['barcode', 'label', 'demo'].includes(initialMode) ? initialMode : 'barcode',
  );
  const {addScanRecord} = useApp();
  const navigate = useNavigate();

  // Camera state
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [unmatchedBarcode, setUnmatchedBarcode] = useState<string | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  // Label upload state
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [labelNotice, setLabelNotice] = useState<string | null>(null);

  // Manual search state
  const [manualQuery, setManualQuery] = useState('');

  // Identification loading animation
  const [identifying, setIdentifying] = useState<{
    productId: string;
    productName: string;
    methodLabel: string;
  } | null>(null);

  const switchMode = (next: ScanMode) => {
    setMode(next);
    setSearchParams({mode: next}, {replace: true});
    setUnmatchedBarcode(null);
    setCameraError(null);
  };

  const stopCamera = async () => {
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
  };

  useEffect(() => {
    if (mode !== 'barcode') {
      void stopCamera();
    }
    return () => {
      void stopCamera();
    };
  }, [mode]);

  const triggerIdentifyProduct = (
    productId: string,
    productName: string,
    method: 'barcode' | 'label-demo' | 'demo-tap' | 'manual',
    methodLabel: string,
  ) => {
    void stopCamera();
    setIdentifying({productId, productName, methodLabel});
    addScanRecord(productId, method);
    window.setTimeout(() => {
      navigate(`/product/${productId}`);
    }, 950);
  };

  const startCamera = async () => {
    setCameraError(null);
    setUnmatchedBarcode(null);
    setCameraStarting(true);

    try {
      const scanner = new Html5Qrcode('foodscan-camera-reader', {
        formatsToSupport: BARCODE_FORMATS,
        verbose: false,
      });
      scannerRef.current = scanner;

      await scanner.start(
        {facingMode: 'environment'},
        {
          fps: 10,
          qrbox: {width: 240, height: 150},
          aspectRatio: 4 / 3,
        },
        (decodedText) => {
          const found = getProductByBarcode(decodedText);
          if (found) {
            triggerIdentifyProduct(
              found.id,
              found.name,
              'barcode',
              `Barcode ${decodedText} matched`,
            );
          } else {
            // Honest prototype behavior: never pretend an unknown barcode succeeded
            void stopCamera();
            setUnmatchedBarcode(decodedText);
          }
        },
        () => {
          // Frame did not contain a barcode yet; keep scanning silently
        },
      );

      setCameraActive(true);
      // Detect flashlight/torch capability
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
          : 'Camera permission was denied or no camera was found.';
      setCameraError(
        `Could not access camera (${msg}). You can still use Demo Scan or Manual Search below.`,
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

  const handleLabelFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLabelNotice(null);
    setUploadedFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setUploadedPreview(typeof reader.result === 'string' ? reader.result : null);
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyzeUploadedLabel = () => {
    if (!uploadedFileName) return;
    const lower = uploadedFileName.toLowerCase();
    const matched = DEMO_PRODUCTS.find(
      (p) =>
        lower.includes(p.category.toLowerCase().split(' ')[0]) ||
        p.name
          .toLowerCase()
          .split(' ')
          .some((word) => word.length > 3 && lower.includes(word)),
    );
    if (matched) {
      triggerIdentifyProduct(
        matched.id,
        matched.name,
        'label-demo',
        'Simulated label text match',
      );
    } else {
      // Honest disclosure: we do not run cloud OCR on arbitrary images in this offline demo
      setLabelNotice(
        `Photo "${uploadedFileName}" captured! Because this offline PWA prototype does not connect to an external cloud OCR server, it cannot read arbitrary new packaging automatically. Pick a matching demonstration label below or search manually.`,
      );
    }
  };

  const filteredProducts = useMemo(() => {
    const q = manualQuery.trim().toLowerCase();
    if (!q) return DEMO_PRODUCTS;
    return DEMO_PRODUCTS.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.barcode.includes(q),
    );
  }, [manualQuery]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[#8B5CF6] dark:text-[#C4B5FD]">
            Live Barcode · Label Mode · Demo Catalog
          </p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            Product Scanner
          </h1>
        </div>

        {/* Mode Segmented Control */}
        <div
          role="tablist"
          aria-label="Scanner mode"
          className="inline-flex rounded-xl border-[2.5px] border-[#141414] dark:border-[#4A455C] bg-white dark:bg-[#1D1B24] p-1 shadow-[3px_3px_0px_#141414]"
        >
          {(
            [
              {id: 'barcode', label: 'Barcode', icon: ScanBarcode},
              {id: 'label', label: 'Food Label', icon: FileImage},
              {id: 'demo', label: 'Demo & Search', icon: Sparkles},
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchMode(tab.id)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'border-2 border-[#141414] bg-[#FFE600] text-[#141414]'
                    : 'text-[#141414]/75 dark:text-[#FAF7F0]/75 hover:text-[#141414] dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Identifying Loading Overlay */}
      {identifying && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div className="pop-card w-full max-w-sm bg-[#FFE600] p-6 text-center text-[#141414]">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border-[2.5px] border-[#141414] bg-white shadow-[4px_4px_0px_#141414]">
              <ScanBarcode className="h-8 w-8 animate-pulse" />
            </div>
            <p className="mt-4 font-mono-num text-xs font-bold">{identifying.methodLabel}</p>
            <h2 className="mt-1 font-display text-2xl font-extrabold">
              Analyzing Nutrition...
            </h2>
            <p className="mt-1 text-sm font-semibold">{identifying.productName}</p>
            <div className="mt-5 h-3.5 w-full overflow-hidden rounded-lg border-2 border-[#141414] bg-white">
              <div className="h-full w-3/4 animate-pulse bg-[#FF4D94]" />
            </div>
          </div>
        </div>
      )}

      {/* MODE 1: REAL CAMERA BARCODE SCANNER */}
      {mode === 'barcode' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="pop-card bg-white dark:bg-[#1D1B24] p-5 lg:col-span-7">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-extrabold">Camera Barcode Reader</h2>
                <p className="text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
                  Camera permission is requested only when you click Start Camera.
                </p>
              </div>
              {cameraActive && (
                <button
                  type="button"
                  onClick={toggleTorch}
                  disabled={!torchSupported}
                  title={
                    torchSupported
                      ? 'Toggle device flashlight'
                      : 'Flashlight control not supported by this browser/camera'
                  }
                  className={`pop-btn inline-flex min-h-[44px] items-center gap-1.5 px-3.5 py-2 text-xs font-bold whitespace-nowrap ${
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

            {/* Camera viewport */}
            <div className="relative mt-4 overflow-hidden rounded-[16px] border-[2.5px] border-[#141414] bg-[#141414] min-h-[280px] flex items-center justify-center">
              <div id="foodscan-camera-reader" className="w-full" />

              {!cameraActive && !cameraStarting && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#181620] p-6 text-center text-[#FAF7F0]">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#FFE600] bg-[#FFE600]/15 text-[#FFE600]">
                    <Camera className="h-8 w-8" />
                  </div>
                  <p className="mt-4 font-display text-lg font-bold">
                    Ready to Scan EAN / UPC Barcodes
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-[#FAF7F0]/75">
                    Supports EAN-13, EAN-8, UPC-A, Code 128, and QR codes right in your browser.
                  </p>
                  <button
                    type="button"
                    onClick={startCamera}
                    className="pop-btn mt-5 inline-flex min-h-[48px] items-center gap-2 bg-[#FFE600] px-6 py-2.5 text-sm font-extrabold text-[#141414] cursor-pointer"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Start Camera Scanner</span>
                  </button>
                </div>
              )}

              {cameraStarting && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#181620] p-6 text-center text-[#FAF7F0]">
                  <p className="font-display text-base font-bold">Requesting camera access...</p>
                  <p className="mt-1 text-xs text-[#FAF7F0]/70">
                    Approve the browser camera prompt to begin scanning.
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
                  Hold a barcode steady inside the frame.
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

            {/* Honest Camera Error State */}
            {cameraError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-3 rounded-xl border-2 border-[#141414] bg-[#FFD0E3] p-4 text-xs font-semibold text-[#141414]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-bold">Camera unavailable</p>
                  <p className="mt-0.5 leading-relaxed">{cameraError}</p>
                </div>
              </div>
            )}

            {/* Honest Unknown Barcode State */}
            {unmatchedBarcode && (
              <div
                role="status"
                className="mt-4 rounded-xl border-2 border-[#141414] bg-[#FFF59D] p-4 text-[#141414]"
              >
                <p className="font-display text-base font-extrabold">
                  Barcode read, but not in demo catalog
                </p>
                <p className="mt-1 text-xs leading-relaxed">
                  We decoded barcode <span className="font-mono-num font-bold">{unmatchedBarcode}</span>, which isn&apos;t part of this prototype&apos;s 12 demonstration products. Try scanning again, search manually, or test a demo barcode on the right.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={startCamera}
                    className="pop-btn min-h-[40px] bg-white px-3.5 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    Scan Again
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('demo')}
                    className="pop-btn min-h-[40px] bg-[#38E59D] px-3.5 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    Browse Demo Products
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Quick Demo Scan Fallback Sidebar */}
          <div className="pop-card-alt flex flex-col justify-between bg-white dark:bg-[#1D1B24] p-5 lg:col-span-5">
            <div>
              <h2 className="font-display text-lg font-extrabold">Instant Demo Scan</h2>
              <p className="mt-1 text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
                No package nearby? Tap any fictional demonstration barcode below to run the scanner flow immediately.
              </p>

              <div className="mt-4 space-y-2.5">
                {DEMO_PRODUCTS.slice(0, 5).map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() =>
                      triggerIdentifyProduct(
                        prod.id,
                        prod.name,
                        'demo-tap',
                        `Demo Barcode ${prod.barcode}`,
                      )
                    }
                    className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-xl border-2 border-[#141414] dark:border-[#4A455C] bg-[#FAF7F0] dark:bg-[#272433] p-2.5 text-left transition-transform hover:-translate-y-0.5 hover:bg-[#FFE600]/30 cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ProductVisual product={prod} className="h-11 w-14 shrink-0 rounded-lg" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold">{prod.name}</p>
                        <p className="font-mono-num text-[11px] text-[#141414]/65 dark:text-[#FAF7F0]/65">
                          EAN {prod.barcode}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-extrabold text-[#8B5CF6] dark:text-[#C4B5FD]">
                      Zap
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => switchMode('demo')}
              className="pop-btn mt-4 min-h-[44px] w-full bg-[#38E59D] py-2 text-xs font-bold text-[#141414] cursor-pointer"
            >
              See all 12 demo items & manual search
            </button>
          </div>
        </div>
      )}

      {/* MODE 2: FOOD-LABEL IMAGE MODE */}
      {mode === 'label' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="pop-card bg-white dark:bg-[#1D1B24] p-6 lg:col-span-6">
            <h2 className="font-display text-lg font-extrabold">
              Photograph or Upload a Nutrition Label
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#141414]/70 dark:text-[#FAF7F0]/70">
              Prototype demonstration mode: capture a packaging photo or upload an image to test label intake. Offline prototype mode matches sample demo labels without calling an external OCR cloud.
            </p>

            <label className="mt-4 flex min-h-[180px] cursor-pointer flex-col items-center justify-center rounded-2xl border-[2.5px] border-dashed border-[#141414] dark:border-[#4A455C] bg-[#FAF7F0] dark:bg-[#272433] p-5 text-center transition-colors hover:bg-[#FFE600]/20">
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleLabelFileUpload}
                className="sr-only"
              />
              {uploadedPreview ? (
                <img
                  src={uploadedPreview}
                  alt="Uploaded food label preview"
                  className="max-h-44 rounded-xl border-2 border-[#141414] object-contain"
                />
              ) : (
                <>
                  <Upload className="h-8 w-8 text-[#8B5CF6]" />
                  <p className="mt-3 text-sm font-bold">Tap to take photo or pick image</p>
                  <p className="mt-1 text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
                    PNG, JPG, or camera snapshot
                  </p>
                </>
              )}
            </label>

            {uploadedFileName && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="truncate text-xs font-bold">Selected: {uploadedFileName}</p>
                <button
                  type="button"
                  onClick={handleAnalyzeUploadedLabel}
                  className="pop-btn min-h-[44px] bg-[#FFE600] px-5 py-2 text-xs font-extrabold text-[#141414] cursor-pointer"
                >
                  Run Label Check
                </button>
              </div>
            )}

            {labelNotice && (
              <div
                role="status"
                className="mt-4 rounded-xl border-2 border-[#141414] bg-[#FFF59D] p-3.5 text-xs font-semibold leading-relaxed text-[#141414]"
              >
                {labelNotice}
              </div>
            )}
          </div>

          <div className="pop-card-alt bg-white dark:bg-[#1D1B24] p-6 lg:col-span-6">
            <h2 className="font-display text-lg font-extrabold">
              Test With Sample Food Labels
            </h2>
            <p className="mt-1 text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
              Select a pre-captured demonstration nutrition panel to simulate label parsing.
            </p>
            <div className="mt-4 space-y-3">
              {LABEL_SAMPLES.map((sample) => {
                const prod = DEMO_PRODUCTS.find((p) => p.id === sample.id)!;
                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() =>
                      triggerIdentifyProduct(
                        prod.id,
                        prod.name,
                        'label-demo',
                        'Simulated label extraction',
                      )
                    }
                    className="flex w-full items-start gap-3.5 rounded-xl border-2 border-[#141414] dark:border-[#4A455C] bg-[#FAF7F0] dark:bg-[#272433] p-3.5 text-left transition-transform hover:-translate-y-0.5 hover:bg-[#38E59D]/25 cursor-pointer"
                  >
                    <ProductVisual product={prod} className="h-16 w-20 shrink-0 rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-extrabold">{sample.label}</p>
                      <p className="mt-1 font-mono-num text-xs leading-relaxed text-[#141414]/70 dark:text-[#FAF7F0]/70">
                        {sample.snippet}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODE 3: DEMO SCAN & MANUAL PRODUCT SEARCH */}
      {mode === 'demo' && (
        <div className="space-y-5">
          <div className="pop-card-alt bg-white dark:bg-[#1D1B24] p-5">
            <label htmlFor="manual-scan-search" className="block font-display text-base font-extrabold">
              Manual Product or Barcode Search
            </label>
            <div className="relative mt-2.5">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#141414]/60 dark:text-[#FAF7F0]/60" />
              <input
                id="manual-scan-search"
                type="search"
                value={manualQuery}
                onChange={(e) => setManualQuery(e.target.value)}
                placeholder="Type product name, brand, category, or EAN barcode (e.g. 5901234123457)..."
                className="pop-input min-h-[48px] w-full bg-[#FAF7F0] dark:bg-[#272433] pl-10 pr-4 text-sm font-semibold text-[#141414] dark:text-[#FAF7F0]"
              />
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="pop-card-alt bg-white dark:bg-[#1D1B24] p-8 text-center">
              <p className="font-display text-lg font-extrabold">No matching demo products</p>
              <p className="mt-1 text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
                Clear your search to see all 12 demonstration packaged-food items.
              </p>
              <button
                type="button"
                onClick={() => setManualQuery('')}
                className="pop-btn mt-4 min-h-[44px] bg-[#FFE600] px-5 py-2 text-xs font-bold text-[#141414] cursor-pointer"
              >
                Show All 12 Items
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredProducts.map((prod) => (
                <div
                  key={prod.id}
                  className="pop-card-alt flex flex-col justify-between bg-white dark:bg-[#1D1B24] p-4"
                >
                  <div>
                    <ProductVisual product={prod} className="aspect-[4/3] w-full rounded-[12px]" />
                    <p className="mt-3 text-xs font-semibold text-[#141414]/60 dark:text-[#FAF7F0]/60">
                      {prod.brand} · {prod.category} · Demo Data
                    </p>
                    <h3 className="mt-0.5 font-display text-lg font-extrabold leading-snug">
                      {prod.name}
                    </h3>
                    <p className="mt-1 font-mono-num text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
                      EAN {prod.barcode} · ${prod.priceUsd.toFixed(2)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      triggerIdentifyProduct(
                        prod.id,
                        prod.name,
                        manualQuery.trim() ? 'manual' : 'demo-tap',
                        manualQuery.trim() ? 'Manual search match' : `Demo Barcode ${prod.barcode}`,
                      )
                    }
                    className="pop-btn mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 bg-[#FFE600] py-2 text-xs font-extrabold text-[#141414] cursor-pointer"
                  >
                    <ScanBarcode className="h-4 w-4" />
                    <span>Simulate Scan</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
