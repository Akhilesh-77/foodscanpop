import React, {useEffect, useRef, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatMsg, getLanguageMeta} from '../i18n/translations';
import {parseVoiceCommand} from '../utils/voiceCommands';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

interface VoiceCommandControlProps {
  variant?: 'compact' | 'pill';
}

export const VoiceCommandControl: React.FC<VoiceCommandControlProps> = ({variant = 'pill'}) => {
  const {preferences, updatePreferences, allKnownProducts, scanHistory, t} = useApp();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [typedCommand, setTypedCommand] = useState('');
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const isSupported = Boolean(getSpeechRecognitionCtor());
  const currentLangMeta = getLanguageMeta(preferences.language);

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    setListening(false);
  };

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopListening();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const executeCommand = (spokenText: string) => {
    const clean = spokenText.trim();
    if (!clean) return;
    setTranscript(clean);

    const fallbackId = scanHistory[0]?.productId ?? allKnownProducts[0]?.barcode;
    const action = parseVoiceCommand(clean, allKnownProducts, fallbackId);

    if (action.type === 'change_language') {
      const targetMeta = getLanguageMeta(action.language);
      updatePreferences({language: action.language});
      setFeedback({
        kind: 'success',
        text: formatMsg(t.languageChangedTo, {lang: targetMeta.nativeName}),
      });
      window.setTimeout(() => setOpen(false), 1100);
      return;
    }

    if (action.type === 'navigate') {
      const destLabel = t[action.labelKey];
      setFeedback({
        kind: 'success',
        text: `${t.voiceExecutedPrefix} ${destLabel}`,
      });
      window.setTimeout(() => {
        setOpen(false);
        navigate(action.path);
      }, 650);
      return;
    }

    if (action.type === 'search') {
      const target = action.query
        ? `/scan?mode=search&q=${encodeURIComponent(action.query)}`
        : '/scan?mode=search';
      setFeedback({
        kind: 'success',
        text: `${t.voiceExecutedPrefix} ${action.query ? `"${action.query}"` : t.tabSearch}`,
      });
      window.setTimeout(() => {
        setOpen(false);
        navigate(target);
      }, 650);
      return;
    }

    if (action.type === 'product_details') {
      const targetId = action.productId ?? fallbackId;
      if (targetId) {
        setFeedback({
          kind: 'success',
          text: `${t.voiceExecutedPrefix} ${action.productName ?? t.openDetails}`,
        });
        window.setTimeout(() => {
          setOpen(false);
          navigate(`/product/${encodeURIComponent(targetId)}`);
        }, 650);
        return;
      }
    }

    setFeedback({
      kind: 'error',
      text: t.voiceNotUnderstood,
    });
  };

  const startListening = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setFeedback({kind: 'error', text: t.voiceUnsupported});
      return;
    }

    stopListening();
    setFeedback(null);
    setTranscript('');

    try {
      const rec = new Ctor();
      rec.lang = currentLangMeta.bcp47;
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 2;

      let finalTranscript = '';

      rec.onstart = () => {
        setListening(true);
      };

      rec.onresult = (event) => {
        let interim = '';
        for (let i = 0; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result?.[0]?.transcript ?? '';
          if (result?.isFinal) {
            finalTranscript += text;
          } else {
            interim += text;
          }
        }
        const combined = (finalTranscript || interim).trim();
        setTranscript(combined);
        if (finalTranscript.trim()) {
          rec.stop();
          executeCommand(finalTranscript.trim());
        }
      };

      rec.onerror = (event) => {
        setListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setFeedback({kind: 'error', text: t.voicePermissionDenied});
        } else if (event.error === 'no-speech') {
          setFeedback({kind: 'info', text: t.voiceNotUnderstood});
        } else {
          setFeedback({kind: 'error', text: t.voiceNotUnderstood});
        }
      };

      rec.onend = () => {
        setListening(false);
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setListening(false);
      setFeedback({kind: 'error', text: t.voiceUnsupported});
    }
  };

  const handleOpen = () => {
    setOpen(true);
    setFeedback(null);
    setTranscript('');
    setTypedCommand('');
  };

  const handleClose = () => {
    stopListening();
    setOpen(false);
  };

  const exampleCommands = [
    t.voiceCmdScan,
    t.voiceCmdSearch,
    t.voiceCmdSaved,
    t.voiceCmdDetails,
    t.voiceCmdHome,
    t.voiceCmdDirectory,
    t.voiceCmdLanguage,
  ];

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        aria-label={t.voiceButtonLabel}
        title={t.voiceTitle}
        className={
          variant === 'compact'
            ? 'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 cursor-pointer'
            : 'inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 cursor-pointer'
        }
      >
        <Mic className="h-4 w-4 shrink-0" />
        <span>{t.voiceButtonLabel}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="voice-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={handleClose}
        >
          <div
            className="fs-card relative max-h-[92vh] w-full max-w-lg overflow-y-auto p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400">
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>{currentLangMeta.nativeName}</span>
                </p>
                <h2 id="voice-modal-title" className="mt-1 font-display text-xl font-bold">
                  {t.voiceTitle}
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {t.voiceSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label={t.close}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Mic Control */}
            <div className="mt-5 flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50/80 p-5 text-center dark:border-slate-800 dark:bg-slate-900/70">
              <button
                type="button"
                onClick={listening ? stopListening : startListening}
                disabled={!isSupported}
                className={`flex h-16 w-16 items-center justify-center rounded-full text-white transition-colors cursor-pointer disabled:opacity-50 ${
                  listening
                    ? 'bg-rose-600 ring-4 ring-rose-200 dark:ring-rose-900/60'
                    : 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500'
                }`}
                aria-label={listening ? t.voiceStopListening : t.voiceStartListening}
              >
                {listening ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
              </button>

              <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-100">
                {!isSupported
                  ? t.voiceUnsupported
                  : listening
                    ? t.voiceListeningNow
                    : t.voiceStartListening}
              </p>

              {transcript && (
                <div className="mt-3 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left dark:border-slate-700 dark:bg-slate-950">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {t.voiceHeardLabel}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    &ldquo;{transcript}&rdquo;
                  </p>
                </div>
              )}

              {feedback && (
                <div
                  role="status"
                  className={`mt-3 flex w-full items-start gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium ${
                    feedback.kind === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : feedback.kind === 'error'
                        ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                        : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                  }`}
                >
                  {feedback.kind === 'success' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}
            </div>

            {/* Tap-to-run Example Commands */}
            <div className="mt-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <Sparkles className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                <span>{t.voiceExamplesTitle}</span>
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {exampleCommands.map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    onClick={() => executeCommand(cmd)}
                    className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-teal-500 hover:bg-teal-50 hover:text-teal-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-teal-950/50 cursor-pointer"
                  >
                    &ldquo;{cmd}&rdquo;
                  </button>
                ))}
              </div>
            </div>

            {/* Type-a-command Fallback */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (typedCommand.trim()) {
                  executeCommand(typedCommand.trim());
                  setTypedCommand('');
                }
              }}
              className="mt-4 flex gap-2"
            >
              <input
                type="text"
                value={typedCommand}
                onChange={(e) => setTypedCommand(e.target.value)}
                placeholder={t.voiceTypeFallbackPlaceholder}
                className="fs-input min-h-[42px] flex-1 px-3.5 text-xs font-medium"
              />
              <button
                type="submit"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{t.voiceRunCommand}</span>
              </button>
            </form>

            <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500 dark:bg-slate-900/70 dark:text-slate-400">
              {t.voiceHonestNote}
            </p>
          </div>
        </div>
      )}
    </>
  );
};
