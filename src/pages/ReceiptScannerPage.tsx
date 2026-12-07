import React, {useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  ReceiptText,
  Sparkles,
  Upload,
} from 'lucide-react';
import {SAMPLE_RECEIPTS, SampleReceiptTemplate} from '../data/receipts';
import {useApp} from '../context/AppContext';
import {AnalyzedReceipt} from '../types';

export const ReceiptScannerPage: React.FC = () => {
  const {getProduct, addReceiptRecord} = useApp();
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<AnalyzedReceipt | null>(null);
  const [uploadNote, setUploadNote] = useState<string | null>(null);

  const runSimulatedReceiptAnalysis = (template: SampleReceiptTemplate, customSource?: string) => {
    setUploadNote(null);
    setIsScanning(true);
    setActiveReceipt(null);

    window.setTimeout(() => {
      const totalUsd = Number(
        template.items.reduce((sum, item) => sum + item.priceUsd, 0).toFixed(2),
      );
      const analyzed: AnalyzedReceipt = {
        id: `rcpt-${Date.now()}`,
        storeName: customSource ? `${template.storeName} (Simulated OCR Demo)` : template.storeName,
        dateLabel: template.dateLabel,
        analyzedAt: new Date().toISOString(),
        isSimulatedOcr: true,
        items: template.items,
        totalUsd,
      };
      setActiveReceipt(analyzed);
      addReceiptRecord(analyzed);
      setIsScanning(false);
    }, 850);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setUploadedPreview(typeof reader.result === 'string' ? reader.result : null);
    };
    reader.readAsDataURL(file);
    setUploadNote(
      'Receipt photo loaded. Receipt OCR runs as a clearly labeled client-side simulation matching verified UPCs from the local directory — click "Run Demo OCR Simulation" to preview extraction.',
    );
  };

  const nutritionSummary = useMemo(() => {
    if (!activeReceipt) return null;
    let totalCalories = 0;
    let totalProtein = 0;
    let totalSugar = 0;
    let matchedCount = 0;
    let highestSugarItem: {barcode: string; name: string; sugar: number; unit: string} | null =
      null;
    let highestProteinItem: {barcode: string; name: string; protein: number} | null = null;

    for (const line of activeReceipt.items) {
      if (!line.productId) continue;
      const prod = getProduct(line.productId);
      if (!prod) continue;
      const src = prod.perServing.calories !== null ? prod.perServing : prod.per100;
      matchedCount += line.quantity;
      totalCalories += (src.calories ?? 0) * line.quantity;
      totalProtein += (src.protein ?? 0) * line.quantity;
      totalSugar += (src.sugar ?? 0) * line.quantity;

      if (
        prod.per100.sugar !== null &&
        (!highestSugarItem || prod.per100.sugar > highestSugarItem.sugar)
      ) {
        highestSugarItem = {
          barcode: prod.barcode,
          name: prod.name,
          sugar: prod.per100.sugar,
          unit: prod.unitType,
        };
      }
      if (
        src.protein !== null &&
        (!highestProteinItem || src.protein > highestProteinItem.protein)
      ) {
        highestProteinItem = {
          barcode: prod.barcode,
          name: prod.name,
          protein: src.protein,
        };
      }
    }

    return {
      matchedCount,
      totalCalories: Math.round(totalCalories),
      totalProtein: Number(totalProtein.toFixed(1)),
      totalSugar: Number(totalSugar.toFixed(1)),
      highestSugarItem,
      highestProteinItem,
    };
  }, [activeReceipt, getProduct]);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold text-[#8B5CF6] dark:text-[#C4B5FD]">
          Simulated Receipt OCR · Linked to Verified Open Food Facts UPCs
        </p>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">
          Receipt Scanner
        </h1>
        <p className="mt-1 text-sm text-[#141414]/75 dark:text-[#FAF7F0]/75">
          Upload a receipt image or test a sample shopping receipt below to see matched verified products, prices, and a basket nutrition summary.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="pop-card bg-white dark:bg-[#1D1B24] p-6 lg:col-span-5">
          <h2 className="font-display text-lg font-extrabold">
            Photograph or Upload Receipt
          </h2>
          <p className="mt-1 text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
            Capture or select an image to run simulated receipt parsing mapped to verified catalogue products.
          </p>

          <label className="mt-4 flex min-h-[170px] cursor-pointer flex-col items-center justify-center rounded-2xl border-[2.5px] border-dashed border-[#141414] dark:border-[#4A455C] bg-[#FAF7F0] dark:bg-[#272433] p-5 text-center hover:bg-[#FFE600]/20">
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="sr-only"
            />
            {uploadedPreview ? (
              <img
                src={uploadedPreview}
                alt="Uploaded receipt preview"
                className="max-h-40 rounded-xl border-2 border-[#141414] object-contain"
              />
            ) : (
              <>
                <Upload className="h-8 w-8 text-[#FF4D94]" />
                <p className="mt-2.5 text-sm font-bold">Capture or upload receipt</p>
                <p className="mt-1 text-xs text-[#141414]/60 dark:text-[#FAF7F0]/60">
                  JPG, PNG, or camera snapshot
                </p>
              </>
            )}
          </label>

          {uploadNote && (
            <p className="mt-3 rounded-xl border-2 border-[#141414] bg-[#FFF59D] p-3 text-xs font-semibold leading-relaxed text-[#141414]">
              {uploadNote}
            </p>
          )}

          {uploadedName && (
            <button
              type="button"
              onClick={() => runSimulatedReceiptAnalysis(SAMPLE_RECEIPTS[0], uploadedName)}
              className="pop-btn mt-4 flex min-h-[46px] w-full items-center justify-center gap-2 bg-[#FFE600] py-2 text-xs font-extrabold text-[#141414] cursor-pointer"
            >
              <ReceiptText className="h-4 w-4" />
              <span>Run Demo OCR Simulation</span>
            </button>
          )}
        </section>

        <section className="pop-card-alt bg-white dark:bg-[#1D1B24] p-6 lg:col-span-7">
          <h2 className="font-display text-lg font-extrabold">
            Try Sample Shopping Receipts
          </h2>
          <p className="mt-1 text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
            Each sample receipt maps extracted line items directly to verified UPC product records.
          </p>

          <div className="mt-4 grid gap-3.5 sm:grid-cols-3">
            {SAMPLE_RECEIPTS.map((tpl) => {
              const badgeColor =
                tpl.accent === 'pink'
                  ? 'bg-[#FF4D94]'
                  : tpl.accent === 'mint'
                    ? 'bg-[#38E59D]'
                    : 'bg-[#FFE600]';
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => runSimulatedReceiptAnalysis(tpl)}
                  className="flex flex-col justify-between rounded-2xl border-[2.5px] border-[#141414] dark:border-[#4A455C] bg-[#FAF7F0] dark:bg-[#272433] p-4 text-left shadow-[3px_3px_0px_#141414] transition-transform hover:-translate-y-1 cursor-pointer"
                >
                  <div>
                    <div
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#141414] text-[#141414] ${badgeColor}`}
                    >
                      <FileText className="h-5 w-5" />
                    </div>
                    <h3 className="mt-3 font-display text-base font-extrabold leading-tight">
                      {tpl.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#141414]/70 dark:text-[#FAF7F0]/70">
                      {tpl.description}
                    </p>
                  </div>
                  <p className="mt-3 font-mono-num text-[11px] font-bold text-[#8B5CF6] dark:text-[#C4B5FD]">
                    {tpl.items.length} receipt lines →
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {isScanning && (
        <div role="status" className="pop-card bg-[#FFE600] p-6 text-center text-[#141414]">
          <p className="font-display text-xl font-extrabold">
            Running Simulated OCR Extraction...
          </p>
          <p className="mt-1 text-xs font-semibold">
            Matching receipt lines to verified Open Food Facts UPC records.
          </p>
        </div>
      )}

      {activeReceipt && nutritionSummary && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="pop-card bg-white dark:bg-[#1D1B24] p-6 lg:col-span-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-dashed border-[#141414]/30 dark:border-white/20 pb-4">
              <div>
                <p className="text-xs font-bold text-[#8B5CF6] dark:text-[#C4B5FD]">
                  Simulated OCR Result · Saved to History
                </p>
                <h2 className="font-display text-xl font-extrabold">
                  {activeReceipt.storeName}
                </h2>
                <p className="font-mono-num text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
                  {activeReceipt.dateLabel}
                </p>
              </div>
              <p className="font-mono-num text-2xl font-extrabold">
                ${activeReceipt.totalUsd.toFixed(2)}
              </p>
            </div>

            <ul className="mt-4 divide-y-2 divide-[#141414]/10 dark:divide-white/10">
              {activeReceipt.items.map((line, i) => {
                const matched = line.productId ? getProduct(line.productId) : null;
                return (
                  <li
                    key={`${line.rawText}-${i}`}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-mono-num text-xs text-[#141414]/60 dark:text-[#FAF7F0]/60">
                        OCR: {line.rawText} × {line.quantity}
                      </p>
                      {matched ? (
                        <Link
                          to={`/product/${encodeURIComponent(matched.barcode)}`}
                          className="mt-0.5 inline-flex items-center gap-1.5 font-display text-base font-extrabold hover:underline"
                        >
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D] dark:text-[#38E59D]" />
                          <span>{matched.name}</span>
                        </Link>
                      ) : (
                        <p className="mt-0.5 text-sm font-bold text-[#141414]/60 dark:text-[#FAF7F0]/60">
                          Unmatched non-packaged / store line item
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono-num text-sm font-extrabold">
                        ${line.priceUsd.toFixed(2)}
                      </span>
                      {matched && (
                        <Link
                          to={`/product/${encodeURIComponent(matched.barcode)}`}
                          aria-label={`Inspect ${matched.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-[#141414] bg-[#FFE600] text-[#141414]"
                        >
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="pop-card flex flex-col justify-between bg-[#38E59D] p-6 text-[#141414] lg:col-span-5">
            <div>
              <h2 className="font-display text-2xl font-extrabold">
                Shopping Nutrition Summary
              </h2>
              <p className="mt-1 text-xs font-semibold text-[#141414]/80">
                Aggregated across {nutritionSummary.matchedCount} matched packaged unit
                {nutritionSummary.matchedCount === 1 ? '' : 's'} using listed serving values.
              </p>

              <div className="mt-5 grid grid-cols-3 gap-3">
                <div className="rounded-xl border-2 border-[#141414] bg-white p-3 text-center">
                  <p className="font-mono-num text-xl font-extrabold">
                    {nutritionSummary.totalCalories}
                  </p>
                  <p className="text-[11px] font-bold">Total kcal</p>
                </div>
                <div className="rounded-xl border-2 border-[#141414] bg-white p-3 text-center">
                  <p className="font-mono-num text-xl font-extrabold">
                    {nutritionSummary.totalSugar}g
                  </p>
                  <p className="text-[11px] font-bold">Total sugar</p>
                </div>
                <div className="rounded-xl border-2 border-[#141414] bg-white p-3 text-center">
                  <p className="font-mono-num text-xl font-extrabold">
                    {nutritionSummary.totalProtein}g
                  </p>
                  <p className="text-[11px] font-bold">Total protein</p>
                </div>
              </div>

              <div className="mt-5 space-y-3 text-xs font-bold">
                {nutritionSummary.highestSugarItem && (
                  <div className="rounded-xl border-2 border-[#141414] bg-[#FFE600] p-3.5">
                    <p>Highest sugar density in basket:</p>
                    <p className="mt-0.5 font-display text-base font-extrabold">
                      {nutritionSummary.highestSugarItem.name} (
                      {nutritionSummary.highestSugarItem.sugar}g / 100
                      {nutritionSummary.highestSugarItem.unit})
                    </p>
                    <Link
                      to={`/alternatives?for=${encodeURIComponent(nutritionSummary.highestSugarItem.barcode)}`}
                      className="mt-2 inline-flex items-center gap-1 underline decoration-2 underline-offset-4"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Check lower-sugar alternatives</span>
                    </Link>
                  </div>
                )}

                {nutritionSummary.highestProteinItem && (
                  <div className="rounded-xl border-2 border-[#141414] bg-white p-3.5">
                    <p>Highest protein item in basket:</p>
                    <p className="mt-0.5 font-display text-base font-extrabold">
                      {nutritionSummary.highestProteinItem.name} (
                      {nutritionSummary.highestProteinItem.protein}g)
                    </p>
                  </div>
                )}
              </div>
            </div>

            <p className="mt-5 text-[11px] font-semibold text-[#141414]/80">
              Receipt OCR is simulated for demonstration; matched product nutrition comes from verified Open Food Facts records.
            </p>
          </section>
        </div>
      )}
    </div>
  );
};
