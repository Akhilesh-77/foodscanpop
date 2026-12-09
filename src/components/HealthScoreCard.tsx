import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatMsg} from '../i18n/translations';
import {CatalogProductRecord} from '../types';
import {
  calculateFoodHealthScore,
  HealthScoreResult,
  HealthVerdict,
} from '../utils/healthScore';

interface VerdictTheme {
  icon: React.ComponentType<{className?: string}>;
  surface: string;
  barFill: string;
  text: string;
  subtext: string;
  accentDot: string;
  badgeText: string;
}

export function getVerdictTheme(verdict: HealthVerdict): VerdictTheme {
  switch (verdict) {
    case 'recommended':
      return {
        icon: CheckCircle2,
        surface:
          'bg-emerald-50/90 border-emerald-200 dark:bg-emerald-950/35 dark:border-emerald-800/70',
        barFill: 'bg-emerald-600 dark:bg-emerald-500',
        text: 'text-emerald-800 dark:text-emerald-300',
        subtext: 'text-emerald-900/80 dark:text-emerald-200/80',
        accentDot: 'bg-emerald-600 dark:bg-emerald-400',
        badgeText: 'text-emerald-700 dark:text-emerald-300',
      };
    case 'limit':
      return {
        icon: AlertTriangle,
        surface:
          'bg-amber-50/90 border-amber-200 dark:bg-amber-950/35 dark:border-amber-800/70',
        barFill: 'bg-amber-500 dark:bg-amber-400',
        text: 'text-amber-800 dark:text-amber-300',
        subtext: 'text-amber-900/80 dark:text-amber-200/80',
        accentDot: 'bg-amber-500 dark:bg-amber-400',
        badgeText: 'text-amber-700 dark:text-amber-300',
      };
    case 'avoid':
      return {
        icon: ShieldAlert,
        surface:
          'bg-rose-50/90 border-rose-200 dark:bg-rose-950/35 dark:border-rose-800/70',
        barFill: 'bg-rose-600 dark:bg-rose-500',
        text: 'text-rose-800 dark:text-rose-300',
        subtext: 'text-rose-900/80 dark:text-rose-200/80',
        accentDot: 'bg-rose-600 dark:bg-rose-400',
        badgeText: 'text-rose-700 dark:text-rose-300',
      };
    default:
      return {
        icon: Info,
        surface:
          'bg-slate-100/90 border-slate-200 dark:bg-slate-800/60 dark:border-slate-700',
        barFill: 'bg-slate-400 dark:bg-slate-500',
        text: 'text-slate-700 dark:text-slate-200',
        subtext: 'text-slate-600 dark:text-slate-400',
        accentDot: 'bg-slate-400 dark:bg-slate-500',
        badgeText: 'text-slate-600 dark:text-slate-300',
      };
  }
}

export const HealthScoreInline: React.FC<{
  product: CatalogProductRecord;
  showBar?: boolean;
}> = ({product, showBar = false}) => {
  const {t} = useApp();
  const result = calculateFoodHealthScore(product);
  const theme = getVerdictTheme(result.verdict);
  const Icon = theme.icon;

  const shortLabel =
    result.verdict === 'recommended'
      ? t.verdictRecommendedShort
      : result.verdict === 'limit'
        ? t.verdictLimitShort
        : result.verdict === 'avoid'
          ? t.verdictAvoidShort
          : t.verdictInsufficient;

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
        <span className={`inline-flex items-center gap-1 font-semibold ${theme.badgeText}`}>
          <Icon className="h-3.5 w-3.5 shrink-0" />
          <span>{shortLabel}</span>
        </span>
        {result.score !== null && (
          <>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span className="font-mono-num font-bold text-slate-900 dark:text-slate-100">
              {result.score}%
            </span>
          </>
        )}
      </div>

      {showBar && result.score !== null && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-300 ${theme.barFill}`}
            style={{width: `${result.score}%`}}
          />
        </div>
      )}
    </div>
  );
};

interface HealthScoreCardProps {
  product: CatalogProductRecord;
  precomputed?: HealthScoreResult;
  compact?: boolean;
}

export const HealthScoreCard: React.FC<HealthScoreCardProps> = ({
  product,
  precomputed,
  compact = false,
}) => {
  const {t} = useApp();
  const result = precomputed ?? calculateFoodHealthScore(product);
  const theme = getVerdictTheme(result.verdict);
  const VerdictIcon = theme.icon;

  const verdictTitle =
    result.verdict === 'recommended'
      ? t.verdictRecommended
      : result.verdict === 'limit'
        ? t.verdictLimit
        : result.verdict === 'avoid'
          ? t.verdictAvoid
          : t.verdictInsufficient;

  const verdictMessage =
    result.verdict === 'recommended'
      ? t.verdictRecommendedMsg
      : result.verdict === 'limit'
        ? t.verdictLimitMsg
        : result.verdict === 'avoid'
          ? t.verdictAvoidMsg
          : t.verdictInsufficientMsg;

  return (
    <section
      aria-label={t.healthScoreTitle}
      className={`rounded-2xl border p-5 sm:p-6 ${theme.surface}`}
    >
      {/* Top verdict header + prominent 0–100% numeric score */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t.healthScoreTitle}
          </p>
          <div className="mt-1.5 flex items-center gap-2.5">
            <VerdictIcon className={`h-6 w-6 shrink-0 ${theme.text}`} />
            <h2 className={`font-display text-xl font-bold sm:text-2xl ${theme.text}`}>
              {verdictTitle}
            </h2>
          </div>
          <p className={`mt-1.5 max-w-2xl text-sm leading-relaxed ${theme.subtext}`}>
            {verdictMessage}
          </p>
        </div>

        <div className="shrink-0 sm:text-right">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.healthScoreRangeLabel}
          </p>
          <div className="mt-0.5 flex items-baseline gap-1 sm:justify-end">
            <span className={`font-mono-num text-4xl font-bold tracking-tight ${theme.text}`}>
              {result.score !== null ? `${result.score}%` : '—'}
            </span>
          </div>
          <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {formatMsg(t.scoreBasedOnCount, {
              count: result.knownNutrientCount,
              total: result.totalTrackedNutrients,
              unit: result.unitType,
            })}
          </p>
        </div>
      </div>

      {/* Prominent 0–100% Health Score Progress Bar with threshold markers */}
      <div className="mt-5">
        <div
          className="relative h-3.5 w-full overflow-hidden rounded-full bg-white/80 dark:bg-slate-900/70 ring-1 ring-inset ring-slate-900/10 dark:ring-white/10"
          role="progressbar"
          aria-valuenow={result.score ?? 0}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${t.healthScoreTitle}: ${result.score ?? 0}%`}
        >
          {result.score !== null && (
            <div
              className={`h-full rounded-full transition-all duration-500 ${theme.barFill}`}
              style={{width: `${Math.max(4, result.score)}%`}}
            />
          )}
          {/* Subtle threshold dividers at 45% and 70% */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-[45%] w-px bg-slate-900/20 dark:bg-white/25"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-[70%] w-px bg-slate-900/20 dark:bg-white/25"
          />
        </div>

        <div className="mt-2 grid grid-cols-3 text-[11px] font-medium text-slate-600 dark:text-slate-400">
          <span>{t.scaleAvoidLabel}</span>
          <span className="text-center">{t.scaleLimitLabel}</span>
          <span className="text-right">{t.scaleRecommendedLabel}</span>
        </div>
      </div>

      {/* Key scoring drivers */}
      {!compact && result.factors.length > 0 && (
        <div className="mt-5 border-t border-slate-900/10 dark:border-white/10 pt-4">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {t.scoreFactorsTitle}
          </p>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {result.factors.slice(0, 6).map((factor) => {
              const isPos = factor.impact > 0;
              return (
                <div
                  key={factor.key}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-900/10 dark:border-white/10 bg-white/85 dark:bg-slate-900/75 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-800 dark:text-slate-100">
                      {t.scoreFactorLabels[factor.key]}
                    </p>
                    <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                      {factor.measuredValue}
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-0.5 font-mono-num text-xs font-bold ${
                      isPos
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {isPos ? (
                      <TrendingUp className="h-3.5 w-3.5" />
                    ) : (
                      <TrendingDown className="h-3.5 w-3.5" />
                    )}
                    <span>{isPos ? `+${factor.impact}` : factor.impact}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Honest non-medical guidance disclaimer */}
      <p className="mt-4 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
        {t.scoreDisclaimer}
      </p>
    </section>
  );
};
