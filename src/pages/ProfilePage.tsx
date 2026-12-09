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
  {id: 'zap', label: 'Shield'},
  {id: 'berry', label: 'Apple'},
  {id: 'avocado', label: 'Leaf'},
  {id: 'bolt', label: 'Spark'},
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
          <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
            {t.profileSubtitle}
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            {t.profileTitle}
          </h1>
        </div>

        <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400">
          {isOnline ? (
            <Wifi className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <WifiOff className="h-4 w-4 text-rose-600 dark:text-rose-400" />
          )}
          <span>{isOnline ? t.onlineStatus : t.offlineStatus}</span>
        </div>
      </header>

      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          {statusMessage}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Identity & Dietary Preferences */}
        <section className="fs-card space-y-5 p-6 lg:col-span-6">
          <div className="flex items-center gap-4">
            <UserAvatar avatarId={preferences.avatarId} size="lg" />
            <div className="flex-1">
              <label
                htmlFor="profile-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {t.displayNameLabel}
              </label>
              <input
                id="profile-name"
                type="text"
                value={preferences.displayName}
                onChange={(e) => updatePreferences({displayName: e.target.value})}
                maxLength={24}
                className="fs-input mt-1 min-h-[42px] w-full px-3.5 text-sm font-semibold"
              />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t.avatarLabel}
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {AVATARS.map((av) => {
                const selected = preferences.avatarId === av.id;
                return (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => updatePreferences({avatarId: av.id})}
                    className={`flex min-h-[48px] flex-col items-center gap-1.5 rounded-xl border p-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                      selected
                        ? 'border-teal-600 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-100'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    <UserAvatar avatarId={av.id} size="sm" />
                    <span className="whitespace-nowrap">{av.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {t.dietPrefsTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{t.dietPrefsDesc}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {DIET_OPTIONS.map((tag) => {
                const active = preferences.dietaryPreferences.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleDietaryPreference(tag)}
                    className={`min-h-[38px] rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-teal-600 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-100'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {active ? `✓ ${t.dietaryTags[tag]}` : t.dietaryTags[tag]}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Language (All 12), Theme, Accessibility */}
        <section className="fs-card space-y-6 p-6 lg:col-span-6">
          <div>
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {t.language}
              </h2>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {SUPPORTED_LANGUAGES.map((lang) => {
                const active = preferences.language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => updatePreferences({language: lang.code})}
                    className={`flex min-h-[48px] flex-col items-start justify-center rounded-xl border px-3 py-1.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-teal-600 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-100'
                        : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    <span className="text-xs font-semibold leading-tight">{lang.nativeName}</span>
                    <span
                      className={`text-[10px] ${
                        active
                          ? 'text-teal-700 dark:text-teal-300'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {lang.englishName}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Palette className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {t.themeTitle}
              </h2>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2.5">
              {themes.map((th) => (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => updatePreferences({theme: th.id})}
                  className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    preferences.theme === th.id
                      ? 'border-teal-600 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-100'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {th.label}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Accessibility className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {t.accessibilityTitle}
              </h2>
            </div>
            <div className="mt-3 space-y-2.5">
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
                    className="flex min-h-[50px] cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/70"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {item.label}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(e) => updatePreferences({[item.key]: e.target.checked})}
                      className="h-4 w-4 accent-teal-700 cursor-pointer"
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
        <section className="fs-card p-6 lg:col-span-6">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5 text-teal-700 dark:text-teal-400" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {t.installSectionTitle}
            </h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {t.installSectionDesc}
          </p>
          <div className="mt-4">
            <PWAInstallButton variant="full" />
          </div>
        </section>

        <section className="fs-card space-y-4 p-6 lg:col-span-6">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {t.dataControlsTitle}
          </h2>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => {
                updatePreferences({onboardingComplete: false});
                navigate('/onboarding');
              }}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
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
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-semibold text-teal-900 transition-colors hover:bg-teal-100/70 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200 cursor-pointer"
            >
              <span>{t.restoreSample}</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>{t.clearAllHistory}</span>
            </button>
          </div>

          {confirmClear && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-950 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-100">
              <p className="text-xs font-semibold">{t.confirmClearText}</p>
              <div className="mt-3 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    clearAllHistory();
                    setConfirmClear(false);
                    flashStatus(t.historyClearedMsg);
                  }}
                  className="min-h-[38px] rounded-lg bg-rose-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 cursor-pointer"
                >
                  {t.yesClearAll}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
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
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 transition-colors hover:border-teal-500 hover:text-teal-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500 dark:hover:text-teal-400 cursor-pointer"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setToolsOpen(false)}
        >
          <div
            className="fs-card w-full max-w-md p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                  {t.projectToolsLabel}
                </p>
                <h2 id="project-tools-title" className="mt-1 font-display text-xl font-bold">
                  {t.projectToolsTitle}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {t.projectToolsDesc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setToolsOpen(false)}
                aria-label={t.close}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              <Link
                to="/directory"
                onClick={() => setToolsOpen(false)}
                className="flex items-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50 p-4 transition-colors hover:border-teal-500 dark:border-slate-800 dark:bg-slate-900/80"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                  <QrCode className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {t.openDirectoryTool}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.openDirectoryToolDesc}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
              </Link>

              <Link
                to="/project-tools/data-explorer"
                onClick={() => setToolsOpen(false)}
                className="flex items-center gap-3.5 rounded-xl border border-slate-800 bg-[#0D1117] p-4 text-slate-100 transition-colors hover:border-emerald-500/70"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-950/60 text-emerald-400">
                  <Database className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-sm font-bold text-white">
                    {t.openDataExplorerTool}
                  </p>
                  <p className="text-xs text-slate-400">{t.openDataExplorerToolDesc}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-emerald-400" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
