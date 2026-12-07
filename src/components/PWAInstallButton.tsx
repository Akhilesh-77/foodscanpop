import React, {useState} from 'react';
import {Download, Share, WifiOff, CheckCircle2, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'full';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({variant = 'compact'}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'full') {
      return (
        <div className="flex items-center gap-3 rounded-xl border-2 border-[#141414] dark:border-[#3E3A4D] bg-[#C7F9E2] dark:bg-[#19382B] px-4 py-3 text-sm font-semibold text-[#141414] dark:text-[#FAF7F0]">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>FoodScan POP is installed and running in standalone mode.</span>
        </div>
      );
    }
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`pop-btn inline-flex min-h-[44px] items-center justify-center gap-2 bg-[#FFE600] px-4 py-2 text-sm font-bold text-[#141414] whitespace-nowrap shrink-0 cursor-pointer ${
          variant === 'full' ? 'w-full' : ''
        }`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>Install App</span>
      </button>
    );
  }

  // iOS Safari or browsers where beforeinstallprompt hasn't fired yet (still offer full guide in Settings)
  if (isIOS || variant === 'full') {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={`pop-btn inline-flex min-h-[44px] items-center justify-center gap-2 bg-[#FFE600] px-4 py-2 text-sm font-bold text-[#141414] whitespace-nowrap shrink-0 cursor-pointer ${
            variant === 'full' ? 'w-full' : ''
          }`}
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>{isIOS ? 'Install on iOS' : 'How to Install PWA'}</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-guide-title"
          >
            <div className="pop-card w-full max-w-md bg-[#FAF7F0] dark:bg-[#1D1B24] p-6 text-[#141414] dark:text-[#FAF7F0]">
              <div className="flex items-start justify-between gap-4">
                <h3 id="pwa-guide-title" className="font-display text-xl font-extrabold">
                  Install FoodScan POP
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close install instructions"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-[#141414] dark:border-[#4A455C] bg-white dark:bg-[#272433] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {isIOS ? (
                <ol className="mt-4 space-y-3 text-sm leading-relaxed">
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono-num font-bold">1.</span>
                    <span>
                      Tap the <strong className="inline-flex items-center gap-1"><Share className="h-3.5 w-3.5" /> Share</strong> button in Safari&apos;s toolbar.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono-num font-bold">2.</span>
                    <span>
                      Scroll down and select <strong>Add to Home Screen</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono-num font-bold">3.</span>
                    <span>Tap <strong>Add</strong> to launch FoodScan POP like a native app with offline history.</span>
                  </li>
                </ol>
              ) : (
                <ol className="mt-4 space-y-3 text-sm leading-relaxed">
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono-num font-bold">1.</span>
                    <span>
                      Open your browser&apos;s address bar menu (Chrome, Edge, or Brave on Android/Desktop).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono-num font-bold">2.</span>
                    <span>
                      Click <strong>Install FoodScan POP</strong> or <strong>Add to Home Screen</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono-num font-bold">3.</span>
                    <span>Saved products, comparison history, and the 120-product verified UPC catalogue remain accessible offline.</span>
                  </li>
                </ol>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="pop-btn mt-6 w-full min-h-[44px] bg-[#38E59D] py-2.5 text-sm font-bold text-[#141414] cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 right-4 z-50 mx-auto flex max-w-md items-center gap-2.5 rounded-xl border-[2.5px] border-[#141414] bg-[#FFE600] px-4 py-2.5 text-xs font-bold text-[#141414] shadow-[4px_4px_0px_#141414] lg:bottom-5 lg:left-auto lg:right-5"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>Offline Mode — Saved products, history, and 120 verified UPC records are ready locally.</span>
    </div>
  );
};
