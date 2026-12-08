import React, {useEffect, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {
  Accessibility,
  ArrowRight,
  Database,
  Globe,
  Palette,
  QrCode,
  RotateCcw,
  Smartphone,
  Trash2,
  Wifi,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {SUPPORTED_LANGUAGES} from '../i18n/translations';
import {DietaryTag, ThemePreference, UserPreferences} from '../types';
import {UserAvatar} from '../components/BrandLogo';
import {PWAInstallButton} from '../components/PWAInstallButton';

const DIET_OPTIONS: DietaryTag[] = [
  'Vegetarian',
  'Vegan',
  'Gluten-Free',
  'Dairy-Free',
  'Nut-Free',
  'Low-Sugar Focus',
  'High-Protein Focus',
];

const AVATARS: {id: UserPreferences['avatarId']; label: string}[] = [
  {id: 'zap', label: 'Zap'},
  {id: 'berry', label: 'Berry'},
  {id: 'avocado', label: 'Avo'},
  {id: 'bolt', label: 'Star'},
];

export const ProfilePage: React.FC = () => {
  const {
    preferences,
    updatePreferences,
    toggleDietaryPreference,
    clearAllHistory,
    resetSampleHistory,
    t,
  } = useApp();
  const isOnline = useOnlineStatus();
  const navigate = useNavigate();

  const [confirmClear, setConfirmClear] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [toolsOpen, setToolsOpen] = useState(false);

  const themes: {id: ThemePreference; label: string}[] = [
    {id: 'light', label: t.themeLight},
    {id: 'dark', label: t.themeDark},
    {id: 'system', label: t.themeSystem},
  ];

  useEffect(() => {
    if (!toolsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setToolsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toolsOpen]);

  const flashStatus = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage(null), 3000);
  };

  return (
    <div className="relative space-y-6 pb-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[#8B5CF6] dark:text-[#C4B5FD]">
            {t.profileSubtitle}
          </p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            {t.profileTitle}
          </h1>
        </div>

        <div className="inline-flex items-center gap-2 text-xs font-bold text-[#141414]/75 dark:text-[#FAF7F0]/75">
          {isOnline ? (
            <Wifi className="h-4 w-4 text-[#15803D] dark:text-[#38E59D]" />
          ) : (
            <WifiOff className="h-4 w-4 text-[#FF4D94]" />
          )}
          <span>{isOnline ? t.onlineStatus : t.offlineStatus}</span>
        </div>
      </header>

      {statusMessage && (
        <div
          role="status"
          className="pop-card-alt bg-[#38E59D] px-4 py-3 text-sm font-extrabold text-[#141414]"
        >
          {statusMessage}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Identity & Avatar */}
        <section className="pop-card bg-white dark:bg-[#1D1B24] p-6 lg:col-span-6 space-y-5">
          <div className="flex items-center gap-4">
            <UserAvatar avatarId={preferences.avatarId} size="lg" />
            <div className="flex-1">
              <label htmlFor="profile-name" className="block text-xs font-bold">
                {t.displayNameLabel}
              </label>
              <input
                id="profile-name"
                type="text"
                value={preferences.displayName}
                onChange={(e) => updatePreferences({displayName: e.target.value})}
                maxLength={24}
                className="pop-input mt-1 min-h-[44px] w-full bg-[#FAF7F0] dark:bg-[#272433] px-3.5 text-sm font-bold text-[#141414] dark:text-[#FAF7F0]"
              />
            </div>
          </div>

          <div>
            <p className="text-xs font-bold">{t.avatarLabel}</p>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {AVATARS.map((av) => {
                const selected = preferences.avatarId === av.id;
                return (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => updatePreferences({avatarId: av.id})}
                    className={`flex min-h-[48px] flex-col items-center gap-1.5 rounded-xl border-2 border-[#141414] dark:border-[#4A455C] p-2.5 text-xs font-bold cursor-pointer ${
                      selected
                        ? 'bg-[#FFE600] text-[#141414] shadow-[3px_3px_0px_#141414]'
                        : 'bg-[#FAF7F0] dark:bg-[#272433]'
                    }`}
                  >
                    <UserAvatar avatarId={av.id} size="sm" />
                    <span className="whitespace-nowrap">{av.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dietary Preferences */}
          <div className="border-t-2 border-[#141414]/15 dark:border-white/10 pt-5">
            <h2 className="font-display text-lg font-extrabold">{t.dietPrefsTitle}</h2>
            <p className="mt-0.5 text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
              {t.dietPrefsDesc}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {DIET_OPTIONS.map((tag) => {
                const active = preferences.dietaryPreferences.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleDietaryPreference(tag)}
                    className={`min-h-[40px] rounded-xl border-2 border-[#141414] dark:border-[#4A455C] px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                      active
                        ? 'bg-[#38E59D] text-[#141414] shadow-[2px_2px_0px_#141414]'
                        : 'bg-[#FAF7F0] dark:bg-[#272433]'
                    }`}
                  >
                    {active ? `✓ ${t.dietaryTags[tag]}` : t.dietaryTags[tag]}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Theme, Language (All 12), Accessibility */}
        <section className="pop-card bg-white dark:bg-[#1D1B24] p-6 lg:col-span-6 space-y-6">
          {/* Language (All 12 Languages) */}
          <div>
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#8B5CF6]" />
              <h2 className="font-display text-lg font-extrabold">{t.language}</h2>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {SUPPORTED_LANGUAGES.map((lang) => {
                const active = preferences.language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => updatePreferences({language: lang.code})}
                    className={`flex min-h-[48px] flex-col items-start justify-center rounded-xl border-2 border-[#141414] dark:border-[#4A455C] px-3 py-1.5 text-left cursor-pointer ${
                      active
                        ? 'bg-[#8B5CF6] text-white shadow-[3px_3px_0px_#141414]'
                        : 'bg-[#FAF7F0] dark:bg-[#272433]'
                    }`}
                  >
                    <span className="text-xs font-extrabold leading-tight">{lang.nativeName}</span>
                    <span
                      className={`text-[10px] font-semibold ${
                        active ? 'text-white/80' : 'text-[#141414]/60 dark:text-[#FAF7F0]/60'
                      }`}
                    >
                      {lang.englishName}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Theme */}
          <div className="border-t-2 border-[#141414]/15 dark:border-white/10 pt-5">
            <div className="flex items-center gap-2">
              <Palette className="h-4 w-4 text-[#FF4D94]" />
              <h2 className="font-display text-lg font-extrabold">{t.themeTitle}</h2>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2.5">
              {themes.map((th) => (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => updatePreferences({theme: th.id})}
                  className={`min-h-[44px] rounded-xl border-2 border-[#141414] dark:border-[#4A455C] px-3 py-2 text-xs font-bold cursor-pointer ${
                    preferences.theme === th.id
                      ? 'bg-[#FFE600] text-[#141414] shadow-[3px_3px_0px_#141414]'
                      : 'bg-[#FAF7F0] dark:bg-[#272433]'
                  }`}
                >
                  {th.label}
                </button>
              ))}
            </div>
          </div>

          {/* Accessibility */}
          <div className="border-t-2 border-[#141414]/15 dark:border-white/10 pt-5">
            <div className="flex items-center gap-2">
              <Accessibility className="h-4 w-4 text-[#38E59D]" />
              <h2 className="font-display text-lg font-extrabold">{t.accessibilityTitle}</h2>
            </div>
            <div className="mt-3 space-y-3">
              {[
                {
                  key: 'largeText' as const,
                  label: t.largeTextLabel,
                  desc: t.largeTextDesc,
                },
                {
                  key: 'reducedMotion' as const,
                  label: t.reducedMotionLabel,
                  desc: t.reducedMotionDesc,
                },
                {
                  key: 'highContrast' as const,
                  label: t.highContrastLabel,
                  desc: t.highContrastDesc,
                },
              ].map((item) => {
                const enabled = preferences[item.key];
                return (
                  <label
                    key={item.key}
                    className="flex min-h-[52px] cursor-pointer items-center justify-between gap-4 rounded-xl border-2 border-[#141414]/20 dark:border-white/15 bg-[#FAF7F0] dark:bg-[#272433] px-4 py-2.5"
                  >
                    <div>
                      <p className="text-sm font-bold">{item.label}</p>
                      <p className="text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
                        {item.desc}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(e) => updatePreferences({[item.key]: e.target.checked})}
                      className="h-5 w-5 accent-[#8B5CF6] cursor-pointer"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* PWA Install + Local Data Management */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="pop-card bg-[#FFE600] p-6 text-[#141414] lg:col-span-6">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5" />
            <h2 className="font-display text-xl font-extrabold">{t.installSectionTitle}</h2>
          </div>
          <p className="mt-2 text-xs font-semibold leading-relaxed text-[#141414]/85">
            {t.installSectionDesc}
          </p>
          <div className="mt-4">
            <PWAInstallButton variant="full" />
          </div>
        </section>

        <section className="pop-card bg-white dark:bg-[#1D1B24] p-6 lg:col-span-6 space-y-4">
          <h2 className="font-display text-xl font-extrabold">{t.dataControlsTitle}</h2>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                updatePreferences({onboardingComplete: false});
                navigate('/onboarding');
              }}
              className="pop-btn inline-flex min-h-[44px] items-center gap-2 bg-[#FAF7F0] dark:bg-[#272433] px-4 py-2 text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{t.replayOnboarding}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                resetSampleHistory();
                flashStatus(t.historyRestoredMsg);
              }}
              className="pop-btn inline-flex min-h-[44px] items-center gap-2 bg-[#38E59D] px-4 py-2 text-xs font-bold text-[#141414] cursor-pointer"
            >
              <span>{t.restoreSample}</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="pop-btn inline-flex min-h-[44px] items-center gap-2 bg-[#FF4D94] px-4 py-2 text-xs font-extrabold text-[#141414] cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>{t.clearAllHistory}</span>
            </button>
          </div>

          {confirmClear && (
            <div className="rounded-xl border-2 border-[#141414] bg-[#FFD0E3] p-4 text-[#141414]">
              <p className="text-xs font-extrabold">{t.confirmClearText}</p>
              <div className="mt-3 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    clearAllHistory();
                    setConfirmClear(false);
                    flashStatus(t.historyClearedMsg);
                  }}
                  className="pop-btn min-h-[40px] bg-[#141414] px-4 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  {t.yesClearAll}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="pop-btn min-h-[40px] bg-white px-4 py-1.5 text-xs font-bold text-[#141414] cursor-pointer"
                >
                  {t.cancel}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Discreet Bottom-Right Project Tools Trigger */}
      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={() => setToolsOpen(true)}
          aria-label={t.projectToolsLabel}
          title={t.projectToolsLabel}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#141414]/25 dark:border-white/20 bg-white/70 dark:bg-[#1D1B24]/70 text-[#141414]/55 dark:text-[#FAF7F0]/55 hover:border-[#141414] hover:bg-[#FFE600] hover:text-[#141414] transition-colors cursor-pointer"
        >
          <Wrench className="h-4 w-4" />
        </button>
      </div>

      {/* Hidden Project Tools Modal */}
      {toolsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-tools-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141414]/75 p-4 backdrop-blur-[2px]"
          onClick={() => setToolsOpen(false)}
        >
          <div
            className="pop-card w-full max-w-md bg-[#FAF7F0] dark:bg-[#1D1B24] p-5 sm:p-6 text-[#141414] dark:text-[#FAF7F0]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#8B5CF6] dark:text-[#C4B5FD]">
                  {t.projectToolsLabel}
                </p>
                <h2 id="project-tools-title" className="mt-1 font-display text-2xl font-extrabold">
                  {t.projectToolsTitle}
                </h2>
                <p className="mt-1 text-xs text-[#141414]/70 dark:text-[#FAF7F0]/70">
                  {t.projectToolsDesc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setToolsOpen(false)}
                aria-label={t.close}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#141414] dark:border-[#FAF7F0] bg-white dark:bg-[#272433] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              <Link
                to="/directory"
                onClick={() => setToolsOpen(false)}
                className="pop-card-alt flex items-center gap-3.5 bg-[#FFE600] p-4 text-[#141414] transition-transform hover:-translate-y-0.5"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#141414] bg-white">
                  <QrCode className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-base font-extrabold">{t.openDirectoryTool}</p>
                  <p className="text-xs font-semibold text-[#141414]/75">
                    {t.openDirectoryToolDesc}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </Link>

              <Link
                to="/project-tools/data-explorer"
                onClick={() => setToolsOpen(false)}
                className="pop-card-alt flex items-center gap-3.5 bg-[#141414] p-4 text-[#FAF7F0] transition-transform hover:-translate-y-0.5"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#38E59D] bg-[#1D1B24] text-[#38E59D]">
                  <Database className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-base font-extrabold">{t.openDataExplorerTool}</p>
                  <p className="text-xs font-medium text-[#FAF7F0]/75">
                    {t.openDataExplorerToolDesc}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#38E59D]" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
