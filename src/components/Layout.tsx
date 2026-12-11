import React from 'react';
import {NavLink, useLocation} from 'react-router-dom';
import {
  ArrowLeftRight,
  Bookmark,
  BookOpen,
  Home,
  ReceiptText,
  ScanBarcode,
  Sparkles,
  User,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatMsg} from '../i18n/translations';
import {BrandLogo, UserAvatar} from './BrandLogo';
import {OfflineIndicator, PWAInstallButton} from './PWAInstallButton';
import {LanguageSelector} from './LanguageSelector';
import {VoiceCommandControl} from './VoiceCommandControl';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({children}) => {
  const {preferences, t} = useApp();
  const location = useLocation();

  const desktopPrimaryNav = [
    {to: '/home', label: t.navHome, icon: Home},
    {to: '/scan', label: t.navScan, icon: ScanBarcode},
    {to: '/compare', label: t.navCompare, icon: ArrowLeftRight},
    {to: '/alternatives', label: t.navAlternatives, icon: Sparkles},
    {to: '/how-it-works', label: t.navHowItWorks, icon: BookOpen},
    {to: '/history', label: t.navSaved, icon: Bookmark},
    {to: '/profile', label: t.navProfile, icon: User},
  ];

  const mobileNav = [
    {to: '/home', label: t.navHome, icon: Home},
    {to: '/scan', label: t.navScan, icon: ScanBarcode},
    {to: '/compare', label: t.navCompare, icon: ArrowLeftRight},
    {to: '/history', label: t.navSaved, icon: Bookmark},
    {to: '/profile', label: t.navProfile, icon: User},
  ];

  const secondaryNav = [{to: '/receipt', label: t.navReceipt, icon: ReceiptText}];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 dark:bg-[#0B1120] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col justify-between border-r border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827] lg:flex">
        <div className="space-y-6">
          <NavLink to="/home" className="block px-1">
            <BrandLogo />
          </NavLink>

          <nav aria-label="Main navigation" className="space-y-1">
            {desktopPrimaryNav.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({isActive}) =>
                    `flex min-h-[42px] items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-teal-50 text-teal-800 font-semibold dark:bg-teal-950/60 dark:text-teal-300'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                    }`
                  }
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <p className="mb-2 px-3.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {t.navMoreTools}
            </p>
            <nav aria-label="More options" className="space-y-1">
              {secondaryNav.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({isActive}) =>
                      `flex min-h-[42px] items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-teal-50 text-teal-800 font-semibold dark:bg-teal-950/60 dark:text-teal-300'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                      }`
                    }
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="space-y-3">
          <PWAInstallButton variant="compact" />
          <NavLink
            to="/profile"
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:bg-slate-800/80"
          >
            <UserAvatar avatarId={preferences.avatarId} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                {preferences.displayName}
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {preferences.dietaryPreferences.length > 0
                  ? formatMsg(t.navDietFiltersCount, {count: preferences.dietaryPreferences.length})
                  : t.navProfileSubtitle}
              </p>
            </div>
          </NavLink>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="min-h-screen pb-24 lg:pb-12 lg:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6 lg:px-8 lg:py-6">
          {/* Clean Top Utility Bar */}
          <header className="mb-6 flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200/80 pb-4 dark:border-slate-800/80">
            <div className="flex items-center gap-2 lg:hidden">
              <NavLink to="/home">
                <BrandLogo compact />
              </NavLink>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <NavLink
                to="/how-it-works"
                aria-label={t.navHowItWorks}
                className={({isActive}) =>
                  `inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors lg:hidden ${
                    isActive
                      ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                  }`
                }
              >
                <BookOpen className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
                <span className="max-w-[130px] truncate">{t.navHowItWorks}</span>
              </NavLink>
              <LanguageSelector compact />
              <VoiceCommandControl variant="compact" />
            </div>
          </header>

          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-[#111827]/95 lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-1">
          {mobileNav.map((item) => {
            const Icon = item.icon;
            const normalizedPath = (location.pathname.replace(/\/+$/, '') || '/').toLowerCase();
            const isActive =
              normalizedPath === item.to ||
              (item.to === '/home' && normalizedPath === '/');
            const isScan = item.to === '/scan';

            return (
              <NavLink
                key={item.to}
                to={item.to}
                className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 py-1"
              >
                <span
                  className={`flex items-center justify-center rounded-xl transition-colors ${
                    isScan
                      ? isActive
                        ? 'h-9 w-11 bg-teal-700 text-white shadow-xs dark:bg-teal-600'
                        : 'h-9 w-11 bg-teal-50 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300'
                      : isActive
                        ? 'h-8 w-10 bg-slate-100 text-teal-700 dark:bg-slate-800 dark:text-teal-300'
                        : 'h-8 w-10 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span
                  className={`max-w-[68px] truncate text-[11px] font-medium ${
                    isActive
                      ? 'font-semibold text-teal-800 dark:text-teal-300'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {item.label}
                </span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
};
