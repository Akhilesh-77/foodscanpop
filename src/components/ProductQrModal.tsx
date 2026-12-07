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
          setQrError('Unable to generate QR code for this product right now.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [product.barcode]);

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
      showToast(`Downloaded foodscan-qr-${product.barcode}.png`);
    } catch {
      // Fallback: download raw QR data URL directly
      const anchor = document.createElement('a');
      anchor.href = qrDataUrl;
      anchor.download = `foodscan-qr-${product.barcode}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      showToast('Downloaded QR code image.');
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
              title: `${product.name} — FoodScan POP QR`,
              text: `Scan this FoodScan POP QR code for ${product.name} (UPC ${product.barcode})`,
              files: [file],
            });
            showToast('QR card shared!');
            return;
          }
        } catch (fileErr) {
          if (fileErr instanceof Error && fileErr.name === 'AbortError') {
            return;
          }
          // Fall through to URL share if file share isn't supported
        }

        await navigator.share({
          title: `${product.name} — FoodScan POP`,
          text: `Check ${product.name} (UPC ${product.barcode}) in FoodScan POP`,
          url: productUrl,
        });
        showToast('Product link shared!');
        return;
      }

      // Desktop browsers without Web Share API: copy scannable link cleanly
      await copyText(productUrl, 'link');
      showToast('Share link copied to clipboard — ready to send!');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      await copyText(productUrl, 'link');
      showToast('Product link copied to clipboard.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-qr-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pop-card max-h-[92vh] w-full max-w-md overflow-y-auto bg-[#FAF7F0] dark:bg-[#1D1B24] p-5 sm:p-6 text-[#141414] dark:text-[#FAF7F0]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#141414] bg-[#FFE600] px-2.5 py-0.5 text-[11px] font-extrabold text-[#141414]">
              <QrCode className="h-3.5 w-3.5" />
              <span>Scannable Product QR</span>
            </div>
            <h2
              id="product-qr-modal-title"
              className="mt-2 font-display text-xl font-extrabold leading-tight sm:text-2xl"
            >
              {product.name}
            </h2>
            <p className="mt-0.5 text-xs font-semibold text-[#141414]/65 dark:text-[#FAF7F0]/65">
              {product.brand} · {product.category}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR code dialog"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#141414] dark:border-[#4A455C] bg-white dark:bg-[#272433] hover:bg-[#FF4D94] hover:text-[#141414] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* High-Contrast Scannable QR Frame (always pure black on pure white for reliable camera scanning) */}
        <div className="mt-5 flex flex-col items-center">
          <div className="w-full max-w-[300px] rounded-[18px] border-[3px] border-[#141414] bg-white p-3.5 shadow-[5px_5px_0px_#141414]">
            {qrError ? (
              <div className="flex aspect-square items-center justify-center p-4 text-center text-xs font-bold text-[#141414]">
                {qrError}
              </div>
            ) : !qrDataUrl ? (
              <div className="flex aspect-square flex-col items-center justify-center gap-2 text-[#141414]">
                <Loader2 className="h-8 w-8 animate-spin text-[#8B5CF6]" />
                <span className="text-xs font-bold">Generating QR...</span>
              </div>
            ) : (
              <img
                src={qrDataUrl}
                alt={`Scannable QR code for ${product.name} (UPC ${product.barcode})`}
                className="aspect-square w-full select-none object-contain"
              />
            )}
          </div>

          {/* Existing UPC Barcode Displayed Prominently Alongside QR */}
          <div className="mt-4 flex w-full max-w-[300px] items-center justify-between gap-2 rounded-xl border-2 border-[#141414] bg-[#C7F9E2] px-3.5 py-2.5 text-[#141414]">
            <div className="min-w-0">
              <p className="text-[10px] font-extrabold uppercase tracking-wider opacity-75">
                Existing UPC Barcode
              </p>
              <p className="font-mono-num text-sm font-extrabold tracking-wide">
                {product.barcode}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void copyText(product.barcode, 'upc')}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border-2 border-[#141414] bg-white px-2.5 py-1 text-xs font-extrabold text-[#141414] hover:bg-[#FFE600] cursor-pointer"
            >
              {copiedState === 'upc' ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          <p className="mt-3 max-w-xs text-center text-xs font-semibold leading-relaxed text-[#141414]/75 dark:text-[#FAF7F0]/75">
            Point another device&apos;s <strong>FoodScan POP QR Scanner</strong> at this code to open this exact product automatically.
          </p>
        </div>

        {/* Share / Copy Status Banner */}
        {shareFeedback && (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 rounded-xl border-2 border-[#141414] bg-[#FFE600] px-3.5 py-2 text-center text-xs font-extrabold text-[#141414]"
          >
            {shareFeedback}
          </div>
        )}

        {/* Download & Share Actions */}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={!qrDataUrl || busyAction !== null}
            onClick={() => void handleDownload()}
            className="pop-btn inline-flex min-h-[46px] items-center justify-center gap-2 bg-[#FFE600] px-4 py-2 text-xs font-extrabold text-[#141414] disabled:opacity-50 cursor-pointer"
          >
            {busyAction === 'download' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>Download QR</span>
          </button>

          <button
            type="button"
            disabled={!qrDataUrl || busyAction !== null}
            onClick={() => void handleShare()}
            className="pop-btn inline-flex min-h-[46px] items-center justify-center gap-2 bg-[#38E59D] px-4 py-2 text-xs font-extrabold text-[#141414] disabled:opacity-50 cursor-pointer"
          >
            {busyAction === 'share' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Share2 className="h-4 w-4" />
            )}
            <span>Share QR</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => void copyText(productUrl, 'link')}
          className="mt-3 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border-2 border-[#141414] dark:border-[#4A455C] bg-white dark:bg-[#272433] px-4 py-2 text-xs font-bold hover:bg-[#FAF7F0] dark:hover:bg-[#312D40] cursor-pointer"
        >
          {copiedState === 'link' ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#15803D] dark:text-[#38E59D]" />
              <span>Copied Direct Product Link</span>
            </>
          ) : (
            <>
              <Link2 className="h-3.5 w-3.5" />
              <span>Copy Scannable Product Link</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
