import React, {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {
  Accessibility,
  Globe,
  Palette,
  RotateCcw,
  Smartphone,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {DietaryTag, LanguageCode, ThemePreference, UserPreferences} from '../types';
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
  {id: 'zap', label: 'Yellow Zap'},
  {id: 'berry', label: 'Pink Berry'},
  {id: 'avocado', label: 'Mint Avo'},
  {id: 'bolt', label: 'Violet Star'},
];

const LANGUAGES: {code: LanguageCode; label: string}[] = [
  {code: 'en', label: 'English'},
  {code: 'es', label: 'Español'},
  {code: 'fr', label: 'Français'},
  {code: 'hi', label: 'हिन्दी'},
];

const THEMES: {id: ThemePreference; label: string}[] = [
  {id: 'light', label: 'Pop Light'},
  {id: 'dark', label: 'Midnight Pop'},
  {id: 'system', label: 'System Auto'},
];

export const ProfilePage: React.FC = () => {
  const {
    preferences,
    updatePreferences,
    toggleDietaryPreference,
    scanHistory,
    savedIds,
    clearAllHistory,
    resetSampleHistory,
  } = useApp();
  const isOnline = useOnlineStatus();
  const navigate = useNavigate();

  const [confirmClear, setConfirmClear] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const flashStatus = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage(null), 3000);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[#8B5CF6] dark:text-[#C4B5FD]">
            Local Preferences · Accessibility · PWA
          </p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            Profile &amp; Settings
          </h1>
        </div>

        <div className="inline-flex items-center gap-2 text-xs font-bold text-[#141414]/75 dark:text-[#FAF7F0]/75">
          {isOnline ? <Wifi className="h-4 w-4 text-[#15803D] dark:text-[#38E59D]" /> : <WifiOff className="h-4 w-4 text-[#FF4D94]" />}
          <span>{isOnline ? 'Online · Offline cache active' : 'Offline · Local storage active'}</span>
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
                Display Name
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
            <p className="text-xs font-bold">Sticker Avatar</p>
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
            <h2 className="font-display text-lg font-extrabold">Dietary Preferences</h2>
            <p className="mt-0.5 text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
              Highlights matching products and pre-selects filters in Better Alternatives.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {DIET_OPTIONS.map((tag) => {
                const active = preferences.dietaryPreferences.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleDietaryPreference(tag)}
                    className={`min-h-[40px] rounded-xl border-2 border-[#141414] dark:border-[#4A455C] px-3.5 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#38E59D] text-[#141414] shadow-[2px_2px_0px_#141414]'
                        : 'bg-[#FAF7F0] dark:bg-[#272433]'
                    }`}
                  >
                    {active ? `✓ ${tag}` : tag}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Theme, Language, Accessibility */}
        <section className="pop-card bg-white dark:bg-[#1D1B24] p-6 lg:col-span-6 space-y-6">
          {/* Theme */}
          <div>
            <div className="flex items-center gap-2">
              <Palette className="h-4 w-4 text-[#FF4D94]" />
              <h2 className="font-display text-lg font-extrabold">Theme Preference</h2>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2.5">
              {THEMES.map((th) => (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => updatePreferences({theme: th.id})}
                  className={`min-h-[44px] rounded-xl border-2 border-[#141414] dark:border-[#4A455C] px-3 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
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

          {/* Language */}
          <div className="border-t-2 border-[#141414]/15 dark:border-white/10 pt-5">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#8B5CF6]" />
              <h2 className="font-display text-lg font-extrabold">Language</h2>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => updatePreferences({language: lang.code})}
                  className={`min-h-[44px] rounded-xl border-2 border-[#141414] dark:border-[#4A455C] px-3 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                    preferences.language === lang.code
                      ? 'bg-[#8B5CF6] text-white shadow-[3px_3px_0px_#141414]'
                      : 'bg-[#FAF7F0] dark:bg-[#272433]'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          {/* Accessibility */}
          <div className="border-t-2 border-[#141414]/15 dark:border-white/10 pt-5">
            <div className="flex items-center gap-2">
              <Accessibility className="h-4 w-4 text-[#38E59D]" />
              <h2 className="font-display text-lg font-extrabold">Accessibility</h2>
            </div>
            <div className="mt-3 space-y-3">
              {[
                {
                  key: 'largeText' as const,
                  label: 'Larger Text Size',
                  desc: 'Increases base typography scale for easier scanning.',
                },
                {
                  key: 'reducedMotion' as const,
                  label: 'Reduce Motion',
                  desc: 'Disables scanner beam animations and transitions.',
                },
                {
                  key: 'highContrast' as const,
                  label: 'High-Contrast Outlines',
                  desc: 'Thickens card and button outlines for maximum legibility.',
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
            <h2 className="font-display text-xl font-extrabold">
              Install FoodScan POP (PWA)
            </h2>
          </div>
          <p className="mt-2 text-xs font-semibold leading-relaxed text-[#141414]/85">
            Install FoodScan POP on Android, iOS, or Desktop for a full-screen standalone app shell and offline access to your {savedIds.length} saved items and {scanHistory.length} scan records.
          </p>
          <div className="mt-4">
            <PWAInstallButton variant="full" />
          </div>
        </section>

        <section className="pop-card bg-white dark:bg-[#1D1B24] p-6 lg:col-span-6 space-y-4">
          <h2 className="font-display text-xl font-extrabold">Data &amp; Demo Controls</h2>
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
              <span>Replay Onboarding</span>
            </button>

            <button
              type="button"
              onClick={() => {
                resetSampleHistory();
                flashStatus('Sample verified scan history restored.');
              }}
              className="pop-btn inline-flex min-h-[44px] items-center gap-2 bg-[#38E59D] px-4 py-2 text-xs font-bold text-[#141414] cursor-pointer"
            >
              <span>Restore Sample History</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="pop-btn inline-flex min-h-[44px] items-center gap-2 bg-[#FF4D94] px-4 py-2 text-xs font-extrabold text-[#141414] cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>Clear All History</span>
            </button>
          </div>

          {confirmClear && (
            <div className="rounded-xl border-2 border-[#141414] bg-[#FFD0E3] p-4 text-[#141414]">
              <p className="text-xs font-extrabold">
                Remove all scanned products, saved favourites, daily log items, comparisons, and receipts?
              </p>
              <div className="mt-3 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    clearAllHistory();
                    setConfirmClear(false);
                    flashStatus('All local scan history and saved items cleared.');
                  }}
                  className="pop-btn min-h-[40px] bg-[#141414] px-4 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  Yes, Clear Everything
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="pop-btn min-h-[40px] bg-white px-4 py-1.5 text-xs font-bold text-[#141414] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
