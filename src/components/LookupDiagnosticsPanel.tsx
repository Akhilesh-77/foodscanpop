import React, {useState} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  MinusCircle,
  Terminal,
} from 'lucide-react';
import {LookupDiagnostics, LookupErrorCode, LookupStageLog} from '../types';
import {getSourceDisplayLabel} from '../services/foodApi';

interface LookupDiagnosticsPanelProps {
  diagnostics: LookupDiagnostics;
  defaultOpen?: boolean;
  compact?: boolean;
}

export function getErrorCodeBadgeTone(code: LookupErrorCode): string {
  switch (code) {
    case 'INCOMPLETE_PRODUCT_DATA':
      return 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-200';
    case 'PRODUCT_NOT_FOUND':
    case 'INVALID_UPC':
      return 'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200';
    case 'API_QUOTA_EXHAUSTED':
    case 'API_RATE_LIMIT':
    case 'SEARCH_UNAVAILABLE':
      return 'border-amber-300 bg-amber-100/80 text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200';
    case 'API_KEY_ERROR':
    case 'API_CONNECTION_ERROR':
    case 'GEMINI_ERROR':
    default:
      return 'border-rose-300 bg-rose-100/80 text-rose-900 dark:border-rose-700/70 dark:bg-rose-950/60 dark:text-rose-200';
  }
}

function getStageStatusBadge(stage: LookupStageLog): {
  label: string;
  className: string;
  Icon: typeof CheckCircle2;
} {
  switch (stage.status) {
    case 'success':
      return {
        label: 'OK',
        className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
        Icon: CheckCircle2,
      };
    case 'partial':
      return {
        label: 'PARTIAL',
        className: 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300',
        Icon: AlertTriangle,
      };
    case 'miss':
      return {
        label: 'MISS',
        className: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
        Icon: MinusCircle,
      };
    case 'error':
      return {
        label: 'ERROR',
        className: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
        Icon: AlertCircle,
      };
    case 'skipped':
    default:
      return {
        label: 'SKIPPED',
        className: 'bg-slate-100 text-slate-500 dark:bg-slate-800/80 dark:text-slate-400',
        Icon: MinusCircle,
      };
  }
}

export const LookupDiagnosticsPanel: React.FC<LookupDiagnosticsPanelProps> = ({
  diagnostics,
  defaultOpen = false,
  compact = false,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const [copied, setCopied] = useState(false);

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(diagnostics, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div
      className={`rounded-xl border border-slate-200 bg-slate-50/80 text-left dark:border-slate-800 dark:bg-slate-900/70 ${
        compact ? '' : 'mt-4'
      }`}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-100/70 dark:hover:bg-slate-800/50 cursor-pointer rounded-xl"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Terminal className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Technical Diagnostics
          </span>
          {diagnostics.primaryErrorCode && (
            <span
              className={`rounded-md border px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${getErrorCodeBadgeTone(
                diagnostics.primaryErrorCode,
              )}`}
            >
              {diagnostics.primaryErrorCode}
            </span>
          )}
          <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
            {diagnostics.stages.length} stages · {diagnostics.totalDurationMs} ms
          </span>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
        )}
      </button>

      {open && (
        <div className="space-y-3 border-t border-slate-200 px-4 py-3.5 text-xs dark:border-slate-800">
          {/* Summary metadata grid */}
          <div className="grid gap-2 rounded-lg border border-slate-200/80 bg-white p-3 font-mono-num text-[11px] dark:border-slate-800 dark:bg-slate-950/60 sm:grid-cols-2">
            <div>
              <span className="text-slate-500 dark:text-slate-400">UPC / Input: </span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {diagnostics.normalizedBarcode || diagnostics.input || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Format: </span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {diagnostics.barcodeFormat || 'Unknown'}
                {diagnostics.hasValidCheckDigit !== undefined
                  ? diagnostics.hasValidCheckDigit
                    ? ' (Check digit valid)'
                    : ' (Check digit invalid)'
                  : ''}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Outcome: </span>
              <span className="font-semibold uppercase text-slate-900 dark:text-white">
                {diagnostics.finalOutcome}
              </span>
              {diagnostics.primaryErrorCode ? ` (${diagnostics.primaryErrorCode})` : ''}
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Data Source: </span>
              <span className="font-semibold text-teal-700 dark:text-teal-400">
                {diagnostics.resolvedSource
                  ? getSourceDisplayLabel(diagnostics.resolvedSource)
                  : 'None'}
              </span>
            </div>
          </div>

          {/* Stage-by-stage trace */}
          <div className="space-y-2">
            {diagnostics.stages.map((stage) => {
              const badge = getStageStatusBadge(stage);
              const StatusIcon = badge.Icon;
              return (
                <div
                  key={stage.stage}
                  className="rounded-lg border border-slate-200/90 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${badge.className}`}
                      >
                        <StatusIcon className="h-3 w-3" />
                        <span>{badge.label}</span>
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {stage.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-[10px]">
                      {stage.httpStatus !== undefined && stage.httpStatus !== null && (
                        <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                          HTTP {stage.httpStatus}
                        </span>
                      )}
                      {stage.errorCode && (
                        <span
                          className={`rounded border px-1.5 py-0.5 font-bold ${getErrorCodeBadgeTone(
                            stage.errorCode,
                          )}`}
                        >
                          {stage.errorCode}
                        </span>
                      )}
                      <span className="text-slate-500 dark:text-slate-400">
                        {stage.durationMs} ms
                      </span>
                    </div>
                  </div>

                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                    {stage.detail}
                  </p>

                  {(stage.endpoint ||
                    stage.model ||
                    stage.variantsTried?.length ||
                    stage.attempts ||
                    stage.missingFields?.length) && (
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 border-t border-slate-100 pt-1.5 font-mono-num text-[10px] text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
                      {stage.endpoint && <span>Endpoint: {stage.endpoint}</span>}
                      {stage.model && <span>Model: {stage.model}</span>}
                      {stage.searchGroundingUsed !== undefined && (
                        <span>
                          Web Grounding: {stage.searchGroundingUsed ? 'Enabled' : 'Disabled'}
                        </span>
                      )}
                      {stage.attempts && stage.attempts > 0 && <span>Attempts: {stage.attempts}</span>}
                      {stage.variantsTried && stage.variantsTried.length > 0 && (
                        <span>Variants: {stage.variantsTried.join(', ')}</span>
                      )}
                      {stage.missingFields && stage.missingFields.length > 0 && (
                        <span>Missing: {stage.missingFields.join(', ')}</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="font-mono-num">Logged: {diagnostics.timestamp}</span>
            <button
              type="button"
              onClick={() => void handleCopyJson()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copied ? 'Copied Diagnostics' : 'Copy Diagnostics JSON'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
