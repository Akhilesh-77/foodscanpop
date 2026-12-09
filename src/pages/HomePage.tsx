import React, {useMemo, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  Barcode,
  BookOpen,
  ScanBarcode,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatMsg} from '../i18n/translations';
import {normalizeBarcode} from '../utils/barcode';
import {UserAvatar} from '../components/BrandLogo';
import {ProductVisual} from '../components/ProductVisual';
import {HealthScoreInline} from '../components/HealthScoreCard';
import {PWAInstallButton} from '../components/PWAInstallButton';

const DAILY_REFS = {
  calories: 2000,
  sugar: 50,
  protein: 50,
  fat: 70,
  salt: 6,
};

export const HomePage: React.FC = () => {
  const {
    preferences,
    allKnownProducts,
    getProduct,
    scanHistory,
    loggedTodayIds,
    toggleLoggedToday,
    t,
  } = useApp();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return t.greetingMorning;
    if (hour < 18) return t.greetingAfternoon;
    return t.greetingEvening;
  }, [t]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const norm = normalizeBarcode(q);
    return allKnownProducts
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.barcode.includes(norm),
      )
      .slice(0, 6);
  }, [allKnownProducts, searchQuery]);

  const recentProducts = useMemo(() => {
    const seen = new Set<string>();
    const list: {productId: string; scannedAt: string}[] = [];
    for (const rec of scanHistory) {
      if (!seen.has(rec.productId)) {
        seen.add(rec.productId);
        list.push({productId: rec.productId, scannedAt: rec.scannedAt});
      }
      if (list.length >= 4) break;
    }
    return list;
  }, [scanHistory]);

  const dailyTotals = useMemo(() => {
    return loggedTodayIds.reduce(
      (acc, id) => {
        const prod = getProduct(id);
        if (!prod) return acc;
        const src = prod.perServing.calories !== null ? prod.perServing : prod.per100;
        return {
          calories: acc.calories + (src.calories ?? 0),
          sugar: acc.sugar + (src.sugar ?? 0),
          protein: acc.protein + (src.protein ?? 0),
          fat: acc.fat + (src.fat ?? 0),
          salt: acc.salt + (src.salt ?? 0),
        };
      },
      {calories: 0, sugar: 0, protein: 0, fat: 0, salt: 0},
    );
  }, [loggedTodayIds, getProduct]);

  const recommendedSwaps = useMemo(() => {
    const pairs: [string, string][] = [
      ['0016000122543', '0016000170032'],
      ['0049000050103', '0012993441111'],
      ['0044000060237', '0857777004195'],
    ];
    return pairs
      .map(([fromId, toId]) => {
        const from = getProduct(fromId);
        const to = getProduct(toId);
        return from && to ? {from, to} : null;
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [getProduct]);

  const progressRows = [
    {
      label: t.calories,
      value: Math.round(dailyTotals.calories),
      ref: DAILY_REFS.calories,
      unit: 'kcal',
      barColor: 'bg-teal-600 dark:bg-teal-500',
    },
    {
      label: t.sugar,
      value: Number(dailyTotals.sugar.toFixed(1)),
      ref: DAILY_REFS.sugar,
      unit: 'g',
      barColor: 'bg-amber-500 dark:bg-amber-400',
    },
    {
      label: t.protein,
      value: Number(dailyTotals.protein.toFixed(1)),
      ref: DAILY_REFS.protein,
      unit: 'g',
      barColor: 'bg-emerald-600 dark:bg-emerald-500',
    },
    {
      label: t.salt,
      value: Number(dailyTotals.salt.toFixed(2)),
      ref: DAILY_REFS.salt,
      unit: 'g',
      barColor: 'bg-sky-600 dark:bg-sky-500',
    },
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeBarcode(searchQuery);
    if (/^\d{8}$|^\d{12,14}$/.test(cleaned)) {
      navigate(`/scan?upc=${encodeURIComponent(cleaned)}`);
    } else if (searchQuery.trim()) {
      navigate(`/scan?mode=search&q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <div className="space-y-8">
      {/* Greeting Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <Link to="/profile" aria-label={t.navProfile}>
            <UserAvatar avatarId={preferences.avatarId} size="md" />
          </Link>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.homeSubtitle}
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              {greeting}, {preferences.displayName}
            </h1>
          </div>
        </div>

        <div className="lg:hidden">
          <PWAInstallButton variant="compact" />
        </div>
      </header>

      {/* Primary Hero + Quick Search */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-teal-800 to-teal-950 p-6 text-white shadow-sm lg:col-span-7 sm:p-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-200">
              {t.appName}
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold leading-tight sm:text-4xl">
              {t.tagline}
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-teal-100/90">
              {t.homeHeroDesc}
            </p>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/scan')}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-teal-900 shadow-xs transition-colors hover:bg-teal-50 sm:flex-none cursor-pointer"
            >
              <ScanBarcode className="h-4 w-4 shrink-0" />
              <span>{t.scanYourFood}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/scan?mode=manual')}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-teal-500/50 bg-teal-900/50 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800/70 cursor-pointer"
            >
              <Barcode className="h-4 w-4 shrink-0" />
              <span>{t.typeBarcode}</span>
            </button>
          </div>
        </div>

        {/* Right Column: Instant Search + Core Feature Cards */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-5">
          <form onSubmit={handleSearchSubmit} className="fs-card relative p-5">
            <label
              htmlFor="home-search"
              className="block font-display text-sm font-bold text-slate-900 dark:text-white"
            >
              {t.quickSearchTitle}
            </label>
            <div className="relative mt-2.5">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="home-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="fs-input min-h-[44px] w-full pl-10 pr-10 text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={t.clearSearch}
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {searchQuery.trim() && (
              <div className="mt-3 max-h-64 overflow-y-auto border-t border-slate-200 pt-2 dark:border-slate-800">
                {searchResults.length === 0 ? (
                  <div className="py-2 text-xs text-slate-600 dark:text-slate-400">
                    <p>{formatMsg(t.noLocalSearchMatch, {query: searchQuery})}</p>
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          /^\d{8,14}$/.test(normalizeBarcode(searchQuery))
                            ? `/scan?upc=${encodeURIComponent(normalizeBarcode(searchQuery))}`
                            : `/scan?mode=search&q=${encodeURIComponent(searchQuery.trim())}`,
                        )
                      }
                      className="mt-2 font-semibold text-teal-700 hover:underline dark:text-teal-400 cursor-pointer"
                    >
                      {t.searchOnlineCta} →
                    </button>
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {searchResults.map((prod) => (
                      <li key={prod.barcode}>
                        <Link
                          to={`/product/${encodeURIComponent(prod.barcode)}`}
                          className="flex min-h-[50px] items-center justify-between gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {prod.name}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                              <span className="truncate">{prod.brand}</span>
                              <span>·</span>
                              <HealthScoreInline product={prod} />
                            </div>
                          </div>
                          <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </form>

          <div className="grid grid-cols-2 gap-3.5">
            <Link
              to="/compare"
              className="fs-card group flex min-h-[96px] flex-col justify-between p-4 transition-colors hover:border-teal-500/60"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                <ArrowLeftRight className="h-4 w-4" />
              </div>
              <div className="mt-3">
                <p className="font-display text-sm font-bold text-slate-900 group-hover:text-teal-700 dark:text-white dark:group-hover:text-teal-300">
                  {t.compareCardTitle}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {t.compareCardSub}
                </p>
              </div>
            </Link>

            <Link
              to="/alternatives"
              className="fs-card group flex min-h-[96px] flex-col justify-between p-4 transition-colors hover:border-teal-500/60"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="mt-3">
                <p className="font-display text-sm font-bold text-slate-900 group-hover:text-teal-700 dark:text-white dark:group-hover:text-teal-300">
                  {t.alternativesCardTitle}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {t.alternativesCardSub}
                </p>
              </div>
            </Link>
          </div>

          <Link
            to="/how-it-works"
            className="fs-card group flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:border-teal-500/60"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-teal-700 dark:bg-slate-800 dark:text-teal-400">
                <BookOpen className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {t.navHowItWorks}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {t.howSubtitle}
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700 dark:group-hover:text-teal-400" />
          </Link>
        </div>
      </section>

      {/* Daily Nutrition Overview */}
      <section className="fs-card p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
              {t.dailyOverviewTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {formatMsg(t.dailyOverviewSub, {count: loggedTodayIds.length})}
            </p>
          </div>
          <Link
            to="/scan"
            className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400 whitespace-nowrap"
          >
            {t.scanAndLogItem} →
          </Link>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {progressRows.map((metric) => {
            const pct = Math.min(100, Math.round((metric.value / metric.ref) * 100));
            return (
              <div key={metric.label} className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {metric.label}
                  </span>
                  <span className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                    {metric.value}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                      /{metric.ref}
                      {metric.unit}
                    </span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${metric.barColor}`}
                    style={{width: `${pct}%`}}
                  />
                </div>
                <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                  {formatMsg(t.ofDailyRef, {pct})}
                </p>
              </div>
            );
          })}
        </div>

        {loggedTodayIds.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.loggedItemsLabel}
            </span>
            {loggedTodayIds.map((id) => {
              const prod = getProduct(id);
              if (!prod) return null;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggleLoggedToday(id)}
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 cursor-pointer"
                >
                  <span>{prod.name}</span>
                  <X className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Recently Scanned Products */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
              {t.recentlyScanned}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.recentlyScannedSub}
            </p>
          </div>
          <Link
            to="/history"
            className="inline-flex min-h-[38px] items-center gap-1 text-sm font-semibold text-teal-700 hover:underline dark:text-teal-400 whitespace-nowrap"
          >
            <span>{t.viewAll}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {recentProducts.length === 0 ? (
          <div className="fs-card p-8 text-center">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {t.noScannedYet}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t.noScannedYetSub}
            </p>
            <div className="mt-4 flex justify-center">
              <Link
                to="/scan"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600"
              >
                <ScanBarcode className="h-4 w-4" />
                <span>{t.openScanner}</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {recentProducts.map(({productId}) => {
              const prod = getProduct(productId);
              if (!prod) return null;
              return (
                <Link
                  key={prod.barcode}
                  to={`/product/${encodeURIComponent(prod.barcode)}`}
                  className="fs-card group flex flex-col overflow-hidden p-3.5 transition-colors hover:border-teal-500/60"
                >
                  <ProductVisual product={prod} className="aspect-[4/3] w-full rounded-xl" />
                  <div className="mt-3 flex flex-1 flex-col justify-between gap-3">
                    <div>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {prod.brand} · {t.categories[prod.category]}
                      </p>
                      <h3 className="mt-0.5 line-clamp-2 font-display text-sm font-bold leading-snug text-slate-900 group-hover:text-teal-700 dark:text-white dark:group-hover:text-teal-300">
                        {prod.name}
                      </h3>
                    </div>

                    <div className="space-y-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                      <HealthScoreInline product={prod} showBar />
                      <div className="flex items-center justify-between font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                        <span>
                          {prod.per100.calories !== null
                            ? `${prod.per100.calories} kcal`
                            : t.notListed}
                        </span>
                        <span>
                          {prod.per100.sugar !== null
                            ? `${prod.per100.sugar}g ${t.sugar}`
                            : t.notListed}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Recommended Comparisons */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
              {t.quickSwapsTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.quickSwapsSub}</p>
          </div>
          <Link
            to="/alternatives"
            className="inline-flex min-h-[38px] items-center gap-1 text-sm font-semibold text-teal-700 hover:underline dark:text-teal-400 whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4" />
            <span>{t.exploreSwaps}</span>
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {recommendedSwaps.map((swap) => (
            <div key={swap.to.barcode} className="fs-card flex flex-col justify-between p-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {formatMsg(t.compareWith, {name: swap.from.name})}
                </p>
                <div className="mt-2.5 flex items-center gap-3">
                  <ProductVisual product={swap.to} className="h-16 w-20 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="truncate font-display text-sm font-bold text-slate-900 dark:text-white">
                      {swap.to.name}
                    </h3>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {swap.to.brand} · {t.categories[swap.to.category]}
                    </p>
                    <HealthScoreInline product={swap.to} />
                  </div>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2">
                <Link
                  to={`/compare?a=${encodeURIComponent(swap.from.barcode)}&b=${encodeURIComponent(swap.to.barcode)}`}
                  className="flex min-h-[40px] flex-1 items-center justify-center rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                  {t.comparePair}
                </Link>
                <Link
                  to={`/product/${encodeURIComponent(swap.to.barcode)}`}
                  className="flex min-h-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  {t.details}
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
