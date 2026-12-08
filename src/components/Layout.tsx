import React from 'react';
import {NavLink, useLocation} from 'react-router-dom';
import {
  Home,
  ScanBarcode,
  ArrowLeftRight,
  Bookmark,
  User,
  ReceiptText,
  Sparkles,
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
    {to: '/alternatives', label: t.navAlternatives, icon: Sparkles},
    {to: '/compare', label: t.navCompare, icon: ArrowLeftRight},
    {to: '/history', label: t.navSaved, icon: Bookmark},
    {to: '/profile', label: t.navProfile, icon: User},
  ];

  const mobileNav = [
    {to: '/home', label: t.navHome, icon: Home},
    {to: '/scan', label: t.navScan, icon: ScanBarcode},
    {to: '/alternatives', label: t.navAlternatives, icon: Sparkles},
    {to: '/history', label: t.navSaved, icon: Bookmark},
    {to: '/profile', label: t.navProfile, icon: User},
  ];

  const secondaryNav = [{to: '/receipt', label: t.navReceipt, icon: ReceiptText}];

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#141414] dark:bg-[#131217] dark:text-[#FAF7F0]">
      {/* Desktop Compact Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col justify-between border-r-[2.5px] border-[#141414] dark:border-[#3E3A4D] bg-white dark:bg-[#1D1B24] p-5 lg:flex">
        <div className="space-y-6">
          <NavLink to="/home" className="block">
            <BrandLogo />
          </NavLink>

          <nav aria-label="Main navigation" className="space-y-1.5">
            {desktopPrimaryNav.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({isActive}) =>
                    `flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-all ${
                      isActive
                        ? 'border-2 border-[#141414] bg-[#FFE600] text-[#141414] shadow-[3px_3px_0px_#141414]'
                        : 'border-2 border-transparent text-[#141414]/80 dark:text-[#FAF7F0]/80 hover:bg-[#FAF7F0] dark:hover:bg-[#272433]'
                    }`
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="border-t-2 border-[#141414]/15 dark:border-white/10 pt-4">
            <p className="mb-2 px-3 text-xs font-semibold text-[#141414]/60 dark:text-[#FAF7F0]/60">
              {t.navMoreTools}
            </p>
            <nav aria-label="More options" className="space-y-1.5">
              {secondaryNav.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({isActive}) =>
                      `flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-all ${
                        isActive
                          ? 'border-2 border-[#141414] bg-[#38E59D] text-[#141414] shadow-[3px_3px_0px_#141414]'
                          : 'border-2 border-transparent text-[#141414]/80 dark:text-[#FAF7F0]/80 hover:bg-[#FAF7F0] dark:hover:bg-[#272433]'
                      }`
                    }
                  >
                    <Icon className="h-5 w-5 shrink-0" />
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
            className="flex items-center gap-3 rounded-xl border-2 border-[#141414] dark:border-[#3E3A4D] bg-[#FAF7F0] dark:bg-[#272433] p-2.5 transition-transform hover:-translate-y-0.5"
          >
            <UserAvatar avatarId={preferences.avatarId} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{preferences.displayName}</p>
              <p className="truncate text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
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
          {/* Global Quick Utility Strip: Brand on mobile + Language Switcher + Voice Mic */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="lg:hidden">
              <NavLink to="/home">
                <BrandLogo compact />
              </NavLink>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <LanguageSelector compact />
              <VoiceCommandControl variant="compact" />
            </div>
          </div>

          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar (5 tabs, 64px height) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t-[2.5px] border-[#141414] dark:border-[#3E3A4D] bg-white/95 dark:bg-[#1D1B24]/95 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-1">
          {mobileNav.map((item) => {
            const Icon = item.icon;
            const isActive =
              location.pathname === item.to ||
              (item.to === '/home' && location.pathname === '/');
            const isScan = item.to === '/scan';

            return (
              <NavLink
                key={item.to}
                to={item.to}
                className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 py-1"
              >
                <span
                  className={`flex items-center justify-center rounded-xl transition-transform ${
                    isScan
                      ? 'h-9 w-11 border-2 border-[#141414] bg-[#FFE600] text-[#141414] shadow-[2px_2px_0px_#141414]'
                      : isActive
                        ? 'h-8 w-10 border-2 border-[#141414] bg-[#FF4D94] text-[#141414]'
                        : 'h-8 w-10 text-[#141414]/70 dark:text-[#FAF7F0]/70'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span
                  className={`max-w-[68px] truncate text-[11px] font-bold tracking-tight ${
                    isActive
                      ? 'text-[#141414] dark:text-[#FFE600]'
                      : 'text-[#141414]/70 dark:text-[#FAF7F0]/70'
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
