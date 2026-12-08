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
            ? 'pop-btn inline-flex h-10 items-center justify-center gap-1.5 bg-[#FF4D94] px-3 text-xs font-extrabold text-[#141414] cursor-pointer'
            : 'pop-btn inline-flex min-h-[42px] items-center justify-center gap-2 bg-[#FF4D94] px-3.5 py-2 text-xs font-extrabold text-[#141414] cursor-pointer'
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141414]/75 p-4 backdrop-blur-[2px]"
          onClick={handleClose}
        >
          <div
            className="pop-card relative w-full max-w-lg max-h-[92vh] overflow-y-auto bg-[#FAF7F0] dark:bg-[#1D1B24] p-5 sm:p-6 text-[#141414] dark:text-[#FAF7F0]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#141414] bg-[#FFE600] px-2.5 py-0.5 text-[11px] font-extrabold text-[#141414]">
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>{currentLangMeta.nativeName}</span>
                </span>
                <h2 id="voice-modal-title" className="mt-2 font-display text-2xl font-extrabold">
                  {t.voiceTitle}
                </h2>
                <p className="mt-1 text-xs font-medium text-[#141414]/75 dark:text-[#FAF7F0]/75">
                  {t.voiceSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label={t.close}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#141414] dark:border-[#FAF7F0] bg-white dark:bg-[#272433] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Big Mic Control */}
            <div className="mt-5 flex flex-col items-center rounded-2xl border-2 border-[#141414] dark:border-[#4A455C] bg-white dark:bg-[#131217] p-5 text-center">
              <button
                type="button"
                onClick={listening ? stopListening : startListening}
                disabled={!isSupported}
                className={`pop-btn flex h-20 w-20 items-center justify-center rounded-full text-[#141414] cursor-pointer disabled:opacity-50 ${
                  listening ? 'bg-[#FF4D94] animate-pulse' : 'bg-[#38E59D]'
                }`}
                aria-label={listening ? t.voiceStopListening : t.voiceStartListening}
              >
                {listening ? <MicOff className="h-9 w-9" /> : <Mic className="h-9 w-9" />}
              </button>

              <p className="mt-3 font-display text-base font-extrabold">
                {!isSupported
                  ? t.voiceUnsupported
                  : listening
                    ? t.voiceListeningNow
                    : t.voiceStartListening}
              </p>

              {/* Recognized speech display */}
              {transcript && (
                <div className="mt-3 w-full rounded-xl border-2 border-[#141414] bg-[#FFE600] px-3.5 py-2.5 text-left text-[#141414]">
                  <p className="text-[11px] font-bold opacity-75">{t.voiceHeardLabel}</p>
                  <p className="mt-0.5 text-sm font-extrabold">&ldquo;{transcript}&rdquo;</p>
                </div>
              )}

              {/* Feedback banner */}
              {feedback && (
                <div
                  role="status"
                  className={`mt-3 flex w-full items-start gap-2 rounded-xl border-2 border-[#141414] px-3.5 py-2.5 text-left text-xs font-extrabold text-[#141414] ${
                    feedback.kind === 'success'
                      ? 'bg-[#38E59D]'
                      : feedback.kind === 'error'
                        ? 'bg-[#FFD0E3]'
                        : 'bg-[#E9D5FF]'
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
              <p className="flex items-center gap-1.5 text-xs font-extrabold">
                <Sparkles className="h-3.5 w-3.5 text-[#8B5CF6]" />
                <span>{t.voiceExamplesTitle}</span>
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {exampleCommands.map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    onClick={() => executeCommand(cmd)}
                    className="min-h-[36px] rounded-xl border-2 border-[#141414] dark:border-[#4A455C] bg-white dark:bg-[#272433] px-3 py-1.5 text-xs font-bold hover:bg-[#FFE600] hover:text-[#141414] cursor-pointer text-left"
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
                className="pop-input min-h-[44px] flex-1 bg-white dark:bg-[#272433] px-3.5 text-xs font-semibold text-[#141414] dark:text-[#FAF7F0]"
              />
              <button
                type="submit"
                className="pop-btn inline-flex min-h-[44px] items-center gap-1.5 bg-[#FFE600] px-4 text-xs font-extrabold text-[#141414] cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{t.voiceRunCommand}</span>
              </button>
            </form>

            {/* Honest browser limitation note */}
            <p className="mt-4 rounded-xl border-2 border-[#141414]/20 dark:border-white/15 bg-white/70 dark:bg-[#272433]/60 px-3 py-2 text-[11px] font-medium leading-relaxed text-[#141414]/75 dark:text-[#FAF7F0]/75">
              {t.voiceHonestNote}
            </p>
          </div>
        </div>
      )}
    </>
  );
};
