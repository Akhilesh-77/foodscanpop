import React, {useEffect, useMemo, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  ArrowLeftRight,
  Barcode,
  Calculator,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Database,
  FileCheck2,
  Globe2,
  Pause,
  Play,
  RotateCcw,
  ScanBarcode,
  SearchCheck,
  ShieldCheck,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatMsg} from '../i18n/translations';
import {getLanguageMeta} from '../i18n/languages';
import {VERIFIED_UPC_CATALOG} from '../data/upcCatalog';

type WorkflowScenario = 'local' | 'api' | 'ai';

const STAGE_ICONS = [
  ScanBarcode,
  Barcode,
  Database,
  Cloud,
  Sparkles,
  FileCheck2,
  SearchCheck,
  Calculator,
  ShieldCheck,
  ArrowLeftRight,
  Globe2,
] as const;

const SCENARIO_SKIPPED_INDICES: Record<WorkflowScenario, number[]> = {
  local: [3, 4], // Stages 4 (API) & 5 (AI) skipped when found locally
  api: [4], // Stage 5 (AI) skipped when Open Food Facts returns complete data
  ai: [], // All 11 stages execute in AI fallback path
};

const SCENARIO_SAMPLE_DATA: Record<
  WorkflowScenario,
  {
    upc: string;
    productName: string;
    score: number;
    verdictKey: 'recommended' | 'limit' | 'avoid';
    sugar: string;
    protein: string;
    fiber: string;
  }
> = {
  local: {
    upc: '0016000170032',
    productName: 'Cheerios (120+ Local Catalogue)',
    score: 84,
    verdictKey: 'recommended',
    sugar: '3.6g',
    protein: '12.5g',
    fiber: '10.7g',
  },
  api: {
    upc: '3017620422003',
    productName: 'Open Food Facts API v2 Match',
    score: 38,
    verdictKey: 'avoid',
    sugar: '56.3g',
    protein: '6.3g',
    fiber: '3.4g',
  },
  ai: {
    upc: '8901058851434',
    productName: 'AI Grounded Online Match',
    score: 58,
    verdictKey: 'limit',
    sugar: '8.2g',
    protein: '7.4g',
    fiber: '4.1g',
  },
};

export const WorkflowAnimation: React.FC = () => {
  const {preferences, t} = useApp();
  const reducedMotion = preferences.reducedMotion;

  const [scenario, setScenario] = useState<WorkflowScenario>('ai');
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(!reducedMotion);

  const stages = t.wfStages;
  const totalStages = stages.length;
  const skippedSet = useMemo(
    () => new Set(SCENARIO_SKIPPED_INDICES[scenario]),
    [scenario],
  );

  const activeSequence = useMemo(
    () =>
      Array.from({length: totalStages}, (_, i) => i).filter((i) => !skippedSet.has(i)),
    [skippedSet, totalStages],
  );

  // Ensure activeIndex never sits on a skipped stage when switching scenarios
  useEffect(() => {
    if (skippedSet.has(activeIndex)) {
      setActiveIndex(0);
    }
  }, [activeIndex, skippedSet]);

  // Auto-advance animation timer
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setActiveIndex((current) => {
        const pos = activeSequence.indexOf(current);
        if (pos === -1 || pos >= activeSequence.length - 1) {
          return activeSequence[0] ?? 0;
        }
        return activeSequence[pos + 1];
      });
    }, 3400);
    return () => window.clearInterval(timer);
  }, [isPlaying, activeSequence]);

  const goToNext = () => {
    setIsPlaying(false);
    const pos = activeSequence.indexOf(activeIndex);
    const nextIdx =
      pos === -1 || pos >= activeSequence.length - 1
        ? activeSequence[0]
        : activeSequence[pos + 1];
    setActiveIndex(nextIdx);
  };

  const goToPrev = () => {
    setIsPlaying(false);
    const pos = activeSequence.indexOf(activeIndex);
    const prevIdx =
      pos <= 0 ? activeSequence[activeSequence.length - 1] : activeSequence[pos - 1];
    setActiveIndex(prevIdx);
  };

  const handleRestart = () => {
    setActiveIndex(0);
    setIsPlaying(!reducedMotion);
  };

  const handleScenarioChange = (next: WorkflowScenario) => {
    setScenario(next);
    setActiveIndex(0);
    setIsPlaying(!reducedMotion);
  };

  const currentStage = stages[activeIndex] ?? stages[0];
  const CurrentIcon = STAGE_ICONS[activeIndex % STAGE_ICONS.length];
  const sample = SCENARIO_SAMPLE_DATA[scenario];
  const progressPct = Math.round(((activeIndex + 1) / totalStages) * 100);
  const currentLangMeta = getLanguageMeta(preferences.language);

  return (
    <section className="fs-card overflow-hidden">
      {/* Top Header & Scenario Switcher */}
      <div className="border-b border-slate-200 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-900/60 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              {t.wfSectionBadge}
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
              {t.wfSectionTitle}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
              {t.wfSectionDesc}
            </p>
          </div>

          {/* Playback Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 cursor-pointer"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? t.wfPause : t.wfPlay}</span>
            </button>
            <button
              type="button"
              onClick={goToPrev}
              aria-label={t.wfPrev}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="hidden sm:inline">{t.wfPrev}</span>
            </button>
            <button
              type="button"
              onClick={goToNext}
              aria-label={t.wfNext}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
            >
              <span className="hidden sm:inline">{t.wfNext}</span>
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleRestart}
              aria-label={t.wfRestart}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Interactive Lookup Path Selector */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {t.wfScenarioLabel}
          </span>
          {(
            [
              {id: 'local', label: t.wfScenarioLocal},
              {id: 'api', label: t.wfScenarioApi},
              {id: 'ai', label: t.wfScenarioAi},
            ] as const
          ).map((item) => {
            const active = scenario === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleScenarioChange(item.id)}
                className={`min-h-[34px] rounded-lg border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-200'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Continuous Progress Bar with Animated Data Indicator */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold">
            <span className="text-teal-700 dark:text-teal-400">
              {formatMsg(t.wfStageOf, {current: activeIndex + 1, total: totalStages})}
            </span>
            <span className="font-mono-num text-slate-500 dark:text-slate-400">
              {progressPct}%
            </span>
          </div>
          <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <motion.div
              className="h-full rounded-full bg-teal-600 dark:bg-teal-400"
              animate={{width: `${progressPct}%`}}
              transition={{duration: reducedMotion ? 0 : 0.45, ease: 'easeOut'}}
            />
          </div>
        </div>
      </div>

      {/* Connected 11-Stage Node Pipeline */}
      <div className="p-5 sm:p-6">
        <div className="relative grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {stages.map((stage, idx) => {
            const Icon = STAGE_ICONS[idx % STAGE_ICONS.length];
            const isSkipped = skippedSet.has(idx);
            const isActive = activeIndex === idx;
            const isCompleted = !isSkipped && idx < activeIndex;

            return (
              <button
                key={stage.title}
                type="button"
                onClick={() => {
                  if (isSkipped) return;
                  setIsPlaying(false);
                  setActiveIndex(idx);
                }}
                disabled={isSkipped}
                className={`group relative flex flex-col justify-between rounded-xl border p-3 text-left transition-all ${
                  isSkipped
                    ? 'border-dashed border-slate-200 bg-slate-50/50 opacity-50 cursor-not-allowed dark:border-slate-800 dark:bg-slate-900/30'
                    : isActive
                      ? 'border-teal-600 bg-teal-50/90 shadow-sm ring-2 ring-teal-500/25 dark:border-teal-400 dark:bg-teal-950/50 cursor-pointer'
                      : isCompleted
                        ? 'border-emerald-200 bg-emerald-50/50 hover:border-emerald-400 dark:border-emerald-900/70 dark:bg-emerald-950/20 cursor-pointer'
                        : 'border-slate-200 bg-white hover:border-teal-400/70 dark:border-slate-800 dark:bg-slate-900/60 cursor-pointer'
                }`}
              >
                {/* Animated moving pulse dot along top edge when active */}
                {isActive && !reducedMotion && (
                  <motion.span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-1 left-3 h-2 w-2 rounded-full bg-teal-500 shadow-[0_0_8px_#14B8A6]"
                    animate={{x: [0, 64, 0], opacity: [0.6, 1, 0.6]}}
                    transition={{duration: 2.2, repeat: Infinity, ease: 'easeInOut'}}
                  />
                )}

                <div className="flex items-center justify-between gap-1.5">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                      isActive
                        ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                        : isCompleted
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="h-4 w-4" />
                    ) : isSkipped ? (
                      <SkipForward className="h-3.5 w-3.5" />
                    ) : (
                      <Icon className="h-4 w-4" />
                    )}
                  </div>
                  <span className="font-mono-num text-[11px] font-bold text-slate-400 dark:text-slate-500">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                </div>

                <div className="mt-2.5">
                  <p
                    className={`line-clamp-2 text-xs font-bold leading-snug ${
                      isActive
                        ? 'text-teal-950 dark:text-teal-100'
                        : 'text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {stage.shortTitle}
                  </p>
                  <p
                    className={`mt-1 text-[10px] font-semibold ${
                      isActive
                        ? 'text-teal-700 dark:text-teal-300'
                        : isCompleted
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {isSkipped
                      ? t.wfStatusSkipped
                      : isActive
                        ? t.wfStatusActive
                        : isCompleted
                          ? t.wfStatusCompleted
                          : t.wfStatusPending}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Stage Animated Spotlight Panel */}
        <div className="mt-6 grid items-stretch gap-5 rounded-2xl border border-slate-200 bg-slate-50/75 p-5 dark:border-slate-800 dark:bg-slate-900/70 lg:grid-cols-12">
          {/* Left: Stage Explanation */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${scenario}-${activeIndex}`}
                initial={reducedMotion ? false : {opacity: 0, y: 8}}
                animate={{opacity: 1, y: 0}}
                exit={reducedMotion ? undefined : {opacity: 0, y: -8}}
                transition={{duration: 0.25}}
              >
                <div className="inline-flex items-center gap-2 rounded-lg bg-teal-100/80 px-2.5 py-1 text-xs font-semibold text-teal-800 dark:bg-teal-950/70 dark:text-teal-300">
                  <CurrentIcon className="h-3.5 w-3.5" />
                  <span>
                    {formatMsg(t.wfStageOf, {current: activeIndex + 1, total: totalStages})}
                  </span>
                </div>
                <h3 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
                  {currentStage.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {currentStage.desc}
                </p>
                <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {t.wfStageNoteLabel}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed font-medium text-slate-700 dark:text-slate-200">
                    {currentStage.techDetail}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Right: Live Purpose-Built Stage Animation Visualizer */}
          <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950/80 lg:col-span-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={`viz-${scenario}-${activeIndex}`}
                initial={reducedMotion ? false : {opacity: 0, scale: 0.97}}
                animate={{opacity: 1, scale: 1}}
                exit={reducedMotion ? undefined : {opacity: 0, scale: 0.97}}
                transition={{duration: 0.25}}
                className="w-full max-w-md"
              >
                {/* STAGE 1: Camera Scan / Search Reticle */}
                {activeIndex === 0 && (
                  <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-5 text-white">
                    <div className="flex items-end justify-center gap-1 py-4">
                      {[3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 4, 2, 1, 3, 1, 2, 3].map((w, i) => (
                        <div
                          key={i}
                          className="h-14 rounded-xs bg-white"
                          style={{width: `${w * 3}px`}}
                        />
                      ))}
                    </div>
                    {!reducedMotion && (
                      <motion.div
                        className="absolute inset-x-4 h-0.5 rounded-full bg-teal-400 shadow-[0_0_12px_#2DD4BF]"
                        animate={{top: ['20%', '78%', '20%']}}
                        transition={{duration: 2, repeat: Infinity, ease: 'easeInOut'}}
                      />
                    )}
                    <p className="mt-2 text-center font-mono-num text-xs tracking-[0.22em] text-teal-300">
                      {sample.upc}
                    </p>
                  </div>
                )}

                {/* STAGE 2: UPC Digit Extraction & Checksum */}
                {activeIndex === 1 && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap justify-center gap-1">
                      {sample.upc.split('').map((digit, i) => (
                        <motion.span
                          key={`${digit}-${i}`}
                          initial={reducedMotion ? false : {opacity: 0, y: 6}}
                          animate={{opacity: 1, y: 0}}
                          transition={{delay: reducedMotion ? 0 : i * 0.04}}
                          className="flex h-9 w-7 items-center justify-center rounded-lg border border-teal-200 bg-teal-50 font-mono-num text-sm font-bold text-teal-900 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200"
                        >
                          {digit}
                        </motion.span>
                      ))}
                    </div>
                    <div className="flex items-center justify-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>EAN-13 / UPC-A Validated · Leading zeros preserved</span>
                    </div>
                  </div>
                )}

                {/* STAGE 3: Local Catalogue Check */}
                {activeIndex === 2 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900">
                      <div className="flex items-center gap-2.5">
                        <Database className="h-5 w-5 text-teal-700 dark:text-teal-400" />
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            {t.localCatalogBadge}
                          </p>
                          <p className="font-mono-num text-[11px] text-slate-500">
                            {VERIFIED_UPC_CATALOG.length}+ UPCs + local cache
                          </p>
                        </div>
                      </div>
                      <span
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                          scenario === 'local'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {scenario === 'local' ? t.aiStatusVerified : '→ Step 4'}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <motion.div
                        className={`h-full rounded-full ${
                          scenario === 'local' ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                        initial={{width: '0%'}}
                        animate={{width: '100%'}}
                        transition={{duration: reducedMotion ? 0 : 0.7}}
                      />
                    </div>
                  </div>
                )}

                {/* STAGE 4: External Open Food Facts API v2 */}
                {activeIndex === 3 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-slate-800 dark:bg-slate-900">
                        FoodScan
                      </div>
                      <div className="relative h-1 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        {!reducedMotion && (
                          <motion.div
                            className="absolute inset-y-0 w-10 rounded-full bg-teal-500"
                            animate={{x: ['-100%', '400%']}}
                            transition={{duration: 1.4, repeat: Infinity, ease: 'linear'}}
                          />
                        )}
                      </div>
                      <div className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-900 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
                        Open Food Facts v2
                      </div>
                    </div>
                    <p className="rounded-lg bg-slate-100 px-3 py-2 font-mono-num text-[11px] text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                      GET /api/v2/product/{sample.upc}.json
                    </p>
                    <p className="text-center text-xs font-semibold text-teal-700 dark:text-teal-400">
                      {scenario === 'api'
                        ? t.liveApiSourceBadge
                        : 'Incomplete / Not Found → Step 5'}
                    </p>
                  </div>
                )}

                {/* STAGE 5: AI-Assisted Online Lookup (Gemini + Google Search Grounding) */}
                {activeIndex === 4 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-slate-800 dark:bg-slate-900">
                        /api/ai-product-lookup
                      </div>
                      <div className="relative h-1 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        {!reducedMotion && (
                          <motion.div
                            className="absolute inset-y-0 w-10 rounded-full bg-teal-500"
                            animate={{x: ['-100%', '400%']}}
                            transition={{duration: 1.3, repeat: Infinity, ease: 'linear'}}
                          />
                        )}
                      </div>
                      <div className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-900 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Search Grounding</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[11px] font-semibold">
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-center text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                        {t.aiStatusVerified}
                      </div>
                      <div className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 text-center text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                        {t.aiStatusUncertain}
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-center text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                        {t.aiStatusMissing}
                      </div>
                    </div>
                  </div>
                )}

                {/* STAGE 6: Data Validation & Normalization */}
                {activeIndex === 5 && (
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    {[
                      {label: 'Per 100g / 100ml', val: t.aiStatusVerified},
                      {label: 'kJ → kcal', val: '÷ 4.184'},
                      {label: 'Sodium → Salt', val: '× 2.5'},
                      {label: t.aiFieldLabels.image, val: 'Safe URL / Fallback'},
                    ].map((row, idx) => (
                      <motion.div
                        key={row.label}
                        initial={reducedMotion ? false : {opacity: 0, x: -6}}
                        animate={{opacity: 1, x: 0}}
                        transition={{delay: reducedMotion ? 0 : idx * 0.08}}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                          {row.label}
                        </p>
                        <p className="mt-0.5 font-mono-num text-[11px] font-bold text-teal-700 dark:text-teal-400">
                          {row.val}
                        </p>
                      </motion.div>
                    ))}
                  </div>
                )}

                {/* STAGE 7: Ingredient & Nutrient Analysis */}
                {activeIndex === 6 && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-2.5 dark:border-amber-800 dark:bg-amber-950/35">
                        <p className="text-[11px] text-amber-800 dark:text-amber-300">{t.sugar}</p>
                        <p className="font-mono-num text-sm font-bold text-amber-950 dark:text-amber-100">
                          {sample.sugar}
                        </p>
                      </div>
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-2.5 dark:border-emerald-800 dark:bg-emerald-950/35">
                        <p className="text-[11px] text-emerald-800 dark:text-emerald-300">
                          {t.protein}
                        </p>
                        <p className="font-mono-num text-sm font-bold text-emerald-950 dark:text-emerald-100">
                          {sample.protein}
                        </p>
                      </div>
                      <div className="rounded-xl border border-teal-200 bg-teal-50/80 p-2.5 dark:border-teal-800 dark:bg-teal-950/35">
                        <p className="text-[11px] text-teal-800 dark:text-teal-300">{t.fiber}</p>
                        <p className="font-mono-num text-sm font-bold text-teal-950 dark:text-teal-100">
                          {sample.fiber}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap justify-center gap-1.5 text-[11px] font-medium">
                      {(['Base', 'Sweetener', 'Additive', 'Nutrient'] as const).map((role) => (
                        <span
                          key={role}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                        >
                          {t.ingredientRoles[role]}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* STAGE 8: Animated 0–100% Food Health Score Calculation */}
                {activeIndex === 7 && (
                  <div className="space-y-3">
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {t.healthScoreTitle}
                      </span>
                      <span className="font-mono-num text-2xl font-bold text-teal-700 dark:text-teal-400">
                        {sample.score}%
                      </span>
                    </div>
                    <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <motion.div
                        className={`h-full rounded-full ${
                          sample.score >= 70
                            ? 'bg-emerald-600'
                            : sample.score >= 45
                              ? 'bg-amber-500'
                              : 'bg-rose-600'
                        }`}
                        initial={{width: '0%'}}
                        animate={{width: `${sample.score}%`}}
                        transition={{duration: reducedMotion ? 0 : 0.85, ease: 'easeOut'}}
                      />
                    </div>
                    <p className="text-center font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                      {t.howFormulaBaseline}
                    </p>
                  </div>
                )}

                {/* STAGE 9: Eat / Limit / Avoid Recommendation */}
                {activeIndex === 8 && (
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        {
                          key: 'avoid',
                          label: t.verdictAvoidShort,
                          range: '0–44%',
                          activeCls:
                            'border-rose-500 bg-rose-50 text-rose-900 ring-2 ring-rose-500/20 dark:bg-rose-950/50 dark:text-rose-100',
                        },
                        {
                          key: 'limit',
                          label: t.verdictLimitShort,
                          range: '45–69%',
                          activeCls:
                            'border-amber-500 bg-amber-50 text-amber-900 ring-2 ring-amber-500/20 dark:bg-amber-950/50 dark:text-amber-100',
                        },
                        {
                          key: 'recommended',
                          label: t.verdictRecommendedShort,
                          range: '70–100%',
                          activeCls:
                            'border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500/20 dark:bg-emerald-950/50 dark:text-emerald-100',
                        },
                      ] as const
                    ).map((zone) => {
                      const isHit = sample.verdictKey === zone.key;
                      return (
                        <div
                          key={zone.key}
                          className={`rounded-xl border p-3 text-center transition-all ${
                            isHit
                              ? zone.activeCls
                              : 'border-slate-200 bg-slate-50/70 opacity-50 dark:border-slate-800 dark:bg-slate-900'
                          }`}
                        >
                          <p className="font-mono-num text-[11px] font-bold">{zone.range}</p>
                          <p className="mt-1 font-display text-xs font-bold">{zone.label}</p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* STAGE 10: Comparisons & Healthier Swaps */}
                {activeIndex === 9 && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
                        <p className="text-[11px] text-slate-500">{t.productA}</p>
                        <p className="mt-1 font-mono-num text-lg font-bold text-amber-600 dark:text-amber-400">
                          48%
                        </p>
                        <div className="mt-1.5 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800">
                          <div className="h-full w-[48%] rounded-full bg-amber-500" />
                        </div>
                      </div>
                      <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 p-3 dark:border-emerald-800 dark:bg-emerald-950/35">
                        <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                          {t.productB} ✓
                        </p>
                        <p className="mt-1 font-mono-num text-lg font-bold text-emerald-700 dark:text-emerald-300">
                          86%
                        </p>
                        <div className="mt-1.5 h-1.5 rounded-full bg-emerald-200/70 dark:bg-emerald-900">
                          <div className="h-full w-[86%] rounded-full bg-emerald-600" />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* STAGE 11: Localized Presentation in User's Language */}
                {activeIndex === 10 && (
                  <div className="space-y-3 text-center">
                    <div className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2 text-sm font-bold text-teal-900 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
                      <Globe2 className="h-4 w-4" />
                      <span>
                        {currentLangMeta.nativeName} ({currentLangMeta.englishName})
                      </span>
                    </div>
                    <div className="flex flex-wrap justify-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {['EN', 'हिन्दी', 'ಕನ್ನಡ', 'తెలుగు', 'தமிழ்', 'മലയാളം', 'मराठी', 'বাংলা', 'ગુજરાતી', 'ਪੰਜਾਬੀ', 'ES', 'FR'].map(
                        (code) => (
                          <span
                            key={code}
                            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 dark:border-slate-800 dark:bg-slate-900"
                          >
                            {code}
                          </span>
                        ),
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
};
