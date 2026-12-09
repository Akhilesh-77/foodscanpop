import React, {useEffect, useState} from 'react';
import {
  Check,
  Copy,
  Download,
  Link2,
  Loader2,
  QrCode,
  Share2,
  X,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {CatalogProductRecord} from '../types';
import {
  buildProductQrUrl,
  generateProductQrDataUrl,
  renderProductQrCardBlob,
} from '../utils/productQr';

interface ProductQrModalProps {
  product: CatalogProductRecord;
  onClose: () => void;
}

export const ProductQrModal: React.FC<ProductQrModalProps> = ({product, onClose}) => {
  const {t} = useApp();
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const [copiedState, setCopiedState] = useState<'upc' | 'link' | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<'download' | 'share' | null>(null);

  const productUrl = buildProductQrUrl(product.barcode);

  useEffect(() => {
    let cancelled = false;
    setQrDataUrl(null);
    setQrError(null);

    void generateProductQrDataUrl(product.barcode)
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) {
          setQrError(t.qrError);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [product.barcode, t.qrError]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const showToast = (msg: string) => {
    setShareFeedback(msg);
    window.setTimeout(() => setShareFeedback(null), 2600);
  };

  const copyText = async (text: string, type: 'upc' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedState(type);
    window.setTimeout(() => setCopiedState(null), 2000);
  };

  const handleDownload = async () => {
    if (!qrDataUrl) return;
    setBusyAction('download');
    try {
      const blob = await renderProductQrCardBlob(product, qrDataUrl);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `foodscan-qr-${product.barcode}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      showToast(t.qrDownloadedMsg);
    } catch {
      const anchor = document.createElement('a');
      anchor.href = qrDataUrl;
      anchor.download = `foodscan-qr-${product.barcode}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      showToast(t.qrDownloadedMsg);
    } finally {
      setBusyAction(null);
    }
  };

  const handleShare = async () => {
    if (!qrDataUrl) return;
    setBusyAction('share');
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          const blob = await renderProductQrCardBlob(product, qrDataUrl);
          const file = new File([blob], `foodscan-qr-${product.barcode}.png`, {
            type: 'image/png',
          });
          if (
            typeof navigator.canShare === 'function' &&
            navigator.canShare({files: [file]})
          ) {
            await navigator.share({
              title: `${product.name} — ${t.appName}`,
              text: `${product.name} (UPC ${product.barcode})`,
              files: [file],
            });
            showToast(t.qrSharedMsg);
            return;
          }
        } catch (fileErr) {
          if (fileErr instanceof Error && fileErr.name === 'AbortError') {
            return;
          }
        }

        await navigator.share({
          title: `${product.name} — ${t.appName}`,
          text: `${product.name} (UPC ${product.barcode})`,
          url: productUrl,
        });
        showToast(t.qrSharedMsg);
        return;
      }

      await copyText(productUrl, 'link');
      showToast(t.qrCopiedForShareMsg);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      await copyText(productUrl, 'link');
      showToast(t.qrCopiedForShareMsg);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-qr-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="fs-card max-h-[92vh] w-full max-w-md overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400">
              <QrCode className="h-3.5 w-3.5" />
              <span>{t.qrModalBadge}</span>
            </p>
            <h2
              id="product-qr-modal-title"
              className="mt-1 font-display text-xl font-bold leading-tight"
            >
              {product.name}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {product.brand} · {t.categories[product.category]}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* High-Contrast Scannable QR Frame */}
        <div className="mt-5 flex flex-col items-center">
          <div className="w-full max-w-[280px] rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-700">
            {qrError ? (
              <div className="flex aspect-square items-center justify-center p-4 text-center text-xs font-semibold text-rose-700">
                {qrError}
              </div>
            ) : !qrDataUrl ? (
              <div className="flex aspect-square flex-col items-center justify-center gap-2 text-slate-700">
                <Loader2 className="h-7 w-7 animate-spin text-teal-700" />
                <span className="text-xs font-medium">{t.qrGenerating}</span>
              </div>
            ) : (
              <img
                src={qrDataUrl}
                alt={`${product.name} (${product.barcode})`}
                className="aspect-square w-full select-none object-contain"
              />
            )}
          </div>

          {/* Existing UPC Barcode Displayed Prominently Below QR */}
          <div className="mt-4 flex w-full max-w-[280px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t.qrModalExistingUpc}
              </p>
              <p className="font-mono-num text-sm font-bold tracking-wide text-slate-900 dark:text-slate-100">
                {product.barcode}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void copyText(product.barcode, 'upc')}
              className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              {copiedState === 'upc' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{t.copied}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>{t.copy}</span>
                </>
              )}
            </button>
          </div>

          <p className="mt-3 max-w-xs text-center text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {t.qrModalHelper}
          </p>
        </div>

        {shareFeedback && (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-center text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            {shareFeedback}
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={!qrDataUrl || busyAction !== null}
            onClick={() => void handleDownload()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500 cursor-pointer"
          >
            {busyAction === 'download' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>{t.qrDownload}</span>
          </button>

          <button
            type="button"
            disabled={!qrDataUrl || busyAction !== null}
            onClick={() => void handleShare()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {busyAction === 'share' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Share2 className="h-4 w-4" />
            )}
            <span>{t.qrShare}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => void copyText(productUrl, 'link')}
          className="mt-2.5 flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
        >
          {copiedState === 'link' ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{t.qrCopiedLink}</span>
            </>
          ) : (
            <>
              <Link2 className="h-3.5 w-3.5" />
              <span>{t.qrCopyLink}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
