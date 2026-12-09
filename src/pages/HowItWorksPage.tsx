import React, {useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Cpu,
  Database,
  FileSearch,
  FlaskConical,
  Info,
  Layers,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {VERIFIED_UPC_CATALOG} from '../data/upcCatalog';
import {calculateFoodHealthScore, HEALTH_SCORE_CONFIG} from '../utils/healthScore';
import {HealthScoreCard} from '../components/HealthScoreCard';
import {WorkflowAnimation} from '../components/WorkflowAnimation';

export const HowItWorksPage: React.FC = () => {
  const {allKnownProducts, t} = useApp();

  const defaultBarcode =
    allKnownProducts.find((p) => p.barcode === '0016000170032')?.barcode ??
    VERIFIED_UPC_CATALOG[0].barcode;
  const [selectedBarcode, setSelectedBarcode] = useState(defaultBarcode);

  const inspectedProduct = useMemo(
    () =>
      allKnownProducts.find((p) => p.barcode === selectedBarcode) ??
      allKnownProducts[0] ??
      VERIFIED_UPC_CATALOG[0],
    [allKnownProducts, selectedBarcode],
  );

  const liveScore = useMemo(
    () => calculateFoodHealthScore(inspectedProduct),
    [inspectedProduct],
  );

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <header className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
          {t.howSubtitle}
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          {t.howTitle}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {t.howIntro}
        </p>
      </header>

      {/* Complete 11-Stage Connected Animated Workflow */}
      <WorkflowAnimation />

      {/* Honest AI Lookup + Deterministic Scoring Disclosure Banner */}
      <section className="rounded-2xl border border-teal-200 bg-teal-50/75 p-5 dark:border-teal-800/70 dark:bg-teal-950/35 sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white dark:bg-teal-600">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white sm:text-lg">
              {t.wfHonestAiDisclosureTitle}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {t.wfHonestAiDisclosureBody}
            </p>
          </div>
        </div>
      </section>

      {/* Purpose + Data Sources & Preparation */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="fs-card p-6 lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <FileSearch className="h-5 w-5 text-teal-700 dark:text-teal-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {t.howModelWhatTitle}
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {t.howModelWhatBody}
          </p>

          <div className="mt-5 grid grid-cols-3 gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div>
              <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                {VERIFIED_UPC_CATALOG.length}+
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {t.localCatalogBadge}
              </p>
            </div>
            <div>
              <p className="font-mono-num text-xl font-bold text-teal-700 dark:text-teal-400">
                API v2
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Open Food Facts</p>
            </div>
            <div>
              <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                Step 3
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.aiSourceBadge}</p>
            </div>
          </div>
        </section>

        <section className="fs-card p-6 lg:col-span-7">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-teal-700 dark:text-teal-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {t.howDataTitle}
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {t.howDataBody}
          </p>
          <ul className="mt-4 space-y-2.5">
            {t.howDataPoints.map((pt) => (
              <li
                key={pt}
                className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Input Features & Scoring Rules Table */}
      <section className="fs-card overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Layers className="h-5 w-5 text-teal-700 dark:text-teal-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {t.howFeaturesTitle}
            </h2>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/70">
                <th className="px-6 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t.howFeaturesColFeature}
                </th>
                <th className="px-6 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t.howFeaturesColRole}
                </th>
                <th className="px-6 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t.howFeaturesColRule}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {t.howFeaturesRows.map((row) => (
                <tr key={row.feature}>
                  <td className="px-6 py-3.5 font-semibold text-slate-900 dark:text-white">
                    {row.feature}
                  </td>
                  <td className="px-6 py-3.5 text-xs font-medium text-teal-700 dark:text-teal-400">
                    {row.role}
                  </td>
                  <td className="px-6 py-3.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {row.rule}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Formula & Verdict Thresholds */}
      <section className="fs-card p-6">
        <div className="flex items-center gap-2.5">
          <Calculator className="h-5 w-5 text-teal-700 dark:text-teal-400" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {t.howFormulaTitle}
          </h2>
        </div>
        <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {t.howFormulaBody}
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
            <p className="font-mono-num text-xs font-bold text-teal-700 dark:text-teal-400">
              {t.howFormulaBaseline}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
            <p className="font-mono-num text-xs font-bold text-slate-800 dark:text-slate-200">
              {t.howFormulaClamp}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t.howFormulaSafeguard}
            </p>
          </div>
        </div>

        {/* Visual 3-zone recommendation scale */}
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-4 dark:border-rose-800/70 dark:bg-rose-950/30">
            <p className="font-mono-num text-xs font-bold text-rose-700 dark:text-rose-300">
              0% – 44%
            </p>
            <p className="mt-1 font-display text-sm font-bold text-rose-900 dark:text-rose-200">
              {t.verdictAvoid}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-rose-800/80 dark:text-rose-200/80">
              {t.verdictAvoidMsg}
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 dark:border-amber-800/70 dark:bg-amber-950/30">
            <p className="font-mono-num text-xs font-bold text-amber-700 dark:text-amber-300">
              45% – 69%
            </p>
            <p className="mt-1 font-display text-sm font-bold text-amber-900 dark:text-amber-200">
              {t.verdictLimit}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-amber-800/80 dark:text-amber-200/80">
              {t.verdictLimitMsg}
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 dark:border-emerald-800/70 dark:bg-emerald-950/30">
            <p className="font-mono-num text-xs font-bold text-emerald-700 dark:text-emerald-300">
              70% – 100%
            </p>
            <p className="mt-1 font-display text-sm font-bold text-emerald-900 dark:text-emerald-200">
              {t.verdictRecommended}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-emerald-800/80 dark:text-emerald-200/80">
              {t.verdictRecommendedMsg}
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Live Score Calculation Inspector */}
      <section className="fs-card space-y-5 p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-teal-700 dark:text-teal-400" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {t.howInteractiveTitle}
              </h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {t.howInteractiveDesc}
            </p>
          </div>

          <div className="w-full sm:w-80">
            <select
              aria-label={t.howInteractiveTitle}
              value={inspectedProduct.barcode}
              onChange={(e) => setSelectedBarcode(e.target.value)}
              className="fs-input min-h-[42px] w-full px-3 text-xs font-semibold"
            >
              {allKnownProducts.map((p) => (
                <option key={p.barcode} value={p.barcode}>
                  {p.name} — {p.brand}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Live Step-by-Step Arithmetic Breakdown */}
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/70 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5 text-xs font-semibold dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-300">
                {t.howInteractiveBaseLabel}
              </span>
              <span className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                {HEALTH_SCORE_CONFIG.BASELINE_SCORE}
              </span>
            </div>

            <div className="mt-2.5 space-y-2">
              {liveScore.factors.map((f) => {
                const pos = f.impact > 0;
                return (
                  <div
                    key={f.key}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {t.scoreFactorLabels[f.key]}
                      </p>
                      <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                        {f.measuredValue}
                      </p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-0.5 font-mono-num font-bold ${
                        pos
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {pos ? (
                        <TrendingUp className="h-3.5 w-3.5" />
                      ) : (
                        <TrendingDown className="h-3.5 w-3.5" />
                      )}
                      <span>{pos ? `+${f.impact}` : f.impact}</span>
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                {t.howInteractiveFinalLabel}
              </span>
              <span className="font-mono-num text-lg font-bold text-teal-700 dark:text-teal-400">
                {liveScore.score !== null ? `${liveScore.score}%` : '—'}
              </span>
            </div>

            <Link
              to={`/product/${encodeURIComponent(inspectedProduct.barcode)}`}
              className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
            >
              <span>{t.openDetails}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="lg:col-span-7">
            <HealthScoreCard product={inspectedProduct} precomputed={liveScore} compact />
          </div>
        </div>
      </section>

      {/* Honest ML Training / Validation Status & Roadmap */}
      <section className="fs-card space-y-5 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2.5">
              <FlaskConical className="h-5 w-5 text-teal-700 dark:text-teal-400" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {t.howTrainingTitle}
              </h2>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {t.howTrainingBody}
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-2.5 dark:border-amber-800/70 dark:bg-amber-950/35">
            <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
              {t.howTrainingStatusLabel}
            </p>
            <p className="mt-0.5 text-xs font-bold text-amber-950 dark:text-amber-100">
              {t.howTrainingStatusValue}
            </p>
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {t.howRoadmapSteps.map((step) => (
            <div
              key={step.phase}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/70"
            >
              <p className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                {step.phase}
              </p>
              <h3 className="mt-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
                {step.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Medical & Dietary Guidance Disclaimer */}
      <section className="rounded-2xl border border-slate-200 bg-slate-100/80 p-5 dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-slate-500 dark:text-slate-400" />
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {t.howMedicalNotice}
          </p>
        </div>
      </section>
    </div>
  );
};
