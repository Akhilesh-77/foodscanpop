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
  const {getProduct, addReceiptRecord, t} = useApp();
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
        storeName: customSource ? `${template.storeName} (${customSource})` : template.storeName,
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
    setUploadNote(t.receiptNote);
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
        <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
          {t.receiptSubtitle}
        </p>
        <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          {t.receiptTitle}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.receiptDesc}</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="fs-card p-6 lg:col-span-5">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {t.uploadReceiptTitle}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {t.uploadReceiptDesc}
          </p>

          <label className="mt-4 flex min-h-[170px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-center transition-colors hover:border-teal-500 hover:bg-teal-50/40 dark:border-slate-700 dark:bg-slate-900/70">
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
                alt={t.uploadReceiptTitle}
                className="max-h-40 rounded-xl border border-slate-200 object-contain"
              />
            ) : (
              <>
                <Upload className="h-7 w-7 text-teal-700 dark:text-teal-400" />
                <p className="mt-2.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {t.captureOrUpload}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">JPG / PNG</p>
              </>
            )}
          </label>

          {uploadNote && (
            <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              {uploadNote}
            </p>
          )}

          {uploadedName && (
            <button
              type="button"
              onClick={() => runSimulatedReceiptAnalysis(SAMPLE_RECEIPTS[0], uploadedName)}
              className="mt-4 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 cursor-pointer"
            >
              <ReceiptText className="h-4 w-4" />
              <span>{t.runReceiptDemo}</span>
            </button>
          )}
        </section>

        <section className="fs-card p-6 lg:col-span-7">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {t.sampleReceiptsTitle}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {t.sampleReceiptsDesc}
          </p>

          <div className="mt-4 grid gap-3.5 sm:grid-cols-3">
            {SAMPLE_RECEIPTS.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => runSimulatedReceiptAnalysis(tpl)}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-left transition-colors hover:border-teal-500 hover:bg-teal-50/40 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:bg-slate-800 cursor-pointer"
              >
                <div>
                  <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                    <FileText className="h-4 w-4" />
                  </div>
                  <h3 className="mt-3 font-display text-sm font-bold leading-tight text-slate-900 dark:text-white">
                    {tpl.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {tpl.storeName}
                  </p>
                </div>
                <p className="mt-3 font-mono-num text-[11px] font-semibold text-teal-700 dark:text-teal-400">
                  {tpl.items.length} →
                </p>
              </button>
            ))}
          </div>
        </section>
      </div>

      {isScanning && (
        <div
          role="status"
          className="rounded-2xl border border-teal-200 bg-teal-50 p-6 text-center text-teal-900 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-200"
        >
          <p className="font-display text-lg font-bold">{t.scanningReceipt}</p>
        </div>
      )}

      {activeReceipt && nutritionSummary && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="fs-card p-6 lg:col-span-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-dashed border-slate-300 pb-4 dark:border-slate-700">
              <div>
                <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                  {t.receiptSubtitle}
                </p>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {activeReceipt.storeName}
                </h2>
                <p className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                  {activeReceipt.dateLabel}
                </p>
              </div>
              <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                ${activeReceipt.totalUsd.toFixed(2)}
              </p>
            </div>

            <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {activeReceipt.items.map((line, i) => {
                const matched = line.productId ? getProduct(line.productId) : null;
                return (
                  <li
                    key={`${line.rawText}-${i}`}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                        {line.rawText} × {line.quantity}
                      </p>
                      {matched ? (
                        <Link
                          to={`/product/${encodeURIComponent(matched.barcode)}`}
                          className="mt-0.5 inline-flex items-center gap-1.5 font-display text-sm font-bold text-slate-900 hover:text-teal-700 hover:underline dark:text-white"
                        >
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span>{matched.name}</span>
                        </Link>
                      ) : (
                        <p className="mt-0.5 text-sm font-medium text-slate-400">{t.notListed}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono-num text-sm font-semibold text-slate-900 dark:text-white">
                        ${line.priceUsd.toFixed(2)}
                      </span>
                      {matched && (
                        <Link
                          to={`/product/${encodeURIComponent(matched.barcode)}`}
                          aria-label={matched.name}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-teal-700 hover:bg-teal-50 dark:border-slate-700 dark:bg-slate-800 dark:text-teal-400"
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

          <section className="flex flex-col justify-between rounded-2xl border border-teal-200 bg-teal-50/75 p-6 text-slate-900 dark:border-teal-800/70 dark:bg-teal-950/35 dark:text-slate-100 lg:col-span-5">
            <div>
              <h2 className="font-display text-lg font-bold">{t.shoppingSummaryTitle}</h2>

              <div className="mt-4 grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-slate-200/80 bg-white p-3 text-center dark:border-slate-800 dark:bg-slate-900">
                  <p className="font-mono-num text-lg font-bold text-slate-900 dark:text-white">
                    {nutritionSummary.totalCalories}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {t.totalKcal}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-white p-3 text-center dark:border-slate-800 dark:bg-slate-900">
                  <p className="font-mono-num text-lg font-bold text-slate-900 dark:text-white">
                    {nutritionSummary.totalSugar}g
                  </p>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {t.totalSugar}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-white p-3 text-center dark:border-slate-800 dark:bg-slate-900">
                  <p className="font-mono-num text-lg font-bold text-slate-900 dark:text-white">
                    {nutritionSummary.totalProtein}g
                  </p>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {t.totalProtein}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-3 text-xs">
                {nutritionSummary.highestSugarItem && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
                    <p className="font-semibold">{t.highestSugarBasket}</p>
                    <p className="mt-0.5 font-display text-sm font-bold">
                      {nutritionSummary.highestSugarItem.name} (
                      {nutritionSummary.highestSugarItem.sugar}g / 100
                      {nutritionSummary.highestSugarItem.unit})
                    </p>
                    <Link
                      to={`/alternatives?for=${encodeURIComponent(nutritionSummary.highestSugarItem.barcode)}`}
                      className="mt-2 inline-flex items-center gap-1 font-semibold text-teal-800 underline dark:text-teal-300"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{t.checkLowerSugar}</span>
                    </Link>
                  </div>
                )}

                {nutritionSummary.highestProteinItem && (
                  <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                    <p className="font-semibold text-slate-600 dark:text-slate-400">
                      {t.highestProteinBasket}
                    </p>
                    <p className="mt-0.5 font-display text-sm font-bold text-slate-900 dark:text-white">
                      {nutritionSummary.highestProteinItem.name} (
                      {nutritionSummary.highestProteinItem.protein}g)
                    </p>
                  </div>
                )}
              </div>
            </div>

            <p className="mt-5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
              {t.receiptNote}
            </p>
          </section>
        </div>
      )}
    </div>
  );
};
