import React, {useMemo, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  Barcode,
  ReceiptText,
  ScanBarcode,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {DEMO_PRODUCTS, getProductById} from '../data/products';
import {BrandLogo, UserAvatar} from '../components/BrandLogo';
import {ProductVisual} from '../components/ProductVisual';
import {PWAInstallButton} from '../components/PWAInstallButton';

const DAILY_REFS = {
  calories: 2000,
  sugar: 50,
  protein: 50,
  fat: 70,
  salt: 6,
};

export const HomePage: React.FC = () => {
  const {preferences, scanHistory, loggedTodayIds, toggleLoggedToday, t} = useApp();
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
    return DEMO_PRODUCTS.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.barcode.includes(q),
    );
  }, [searchQuery]);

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
        const prod = getProductById(id);
        if (!prod) return acc;
        return {
          calories: acc.calories + prod.perServing.calories,
          sugar: acc.sugar + prod.perServing.sugar,
          protein: acc.protein + prod.perServing.protein,
          fat: acc.fat + prod.perServing.fat,
          salt: acc.salt + prod.perServing.salt,
        };
      },
      {calories: 0, sugar: 0, protein: 0, fat: 0, salt: 0},
    );
  }, [loggedTodayIds]);

  const recommendedSwaps = useMemo(
    () => [
      {
        from: getProductById('zap-os-honey')!,
        to: getProductById('oats-plain-pop')!,
        reason: '27.8g less sugar & +6.0g more protein per 100g',
      },
      {
        from: getProductById('berry-fizzz-soda')!,
        to: getProductById('citrus-spark-water')!,
        reason: '10.6g less sugar & 44 fewer kcal per 100ml',
      },
      {
        from: getProductById('crunchy-triangles-nacho')!,
        to: getProductById('roasted-chickpea-puffs')!,
        reason: '15.2g less fat & +9.6g more protein per 100g',
      },
    ],
    [],
  );

  const progressRows = [
    {
      label: 'Calories',
      value: Math.round(dailyTotals.calories),
      ref: DAILY_REFS.calories,
      unit: 'kcal',
      barColor: 'bg-[#FFE600]',
    },
    {
      label: 'Sugar',
      value: Number(dailyTotals.sugar.toFixed(1)),
      ref: DAILY_REFS.sugar,
      unit: 'g',
      barColor: 'bg-[#FF4D94]',
    },
    {
      label: 'Protein',
      value: Number(dailyTotals.protein.toFixed(1)),
      ref: DAILY_REFS.protein,
      unit: 'g',
      barColor: 'bg-[#38E59D]',
    },
    {
      label: 'Salt',
      value: Number(dailyTotals.salt.toFixed(2)),
      ref: DAILY_REFS.salt,
      unit: 'g',
      barColor: 'bg-[#8B5CF6]',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Top Greeting Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="lg:hidden">
            <BrandLogo compact />
          </div>
          <Link to="/profile" aria-label="Open profile" className="hidden lg:block">
            <UserAvatar avatarId={preferences.avatarId} size="md" />
          </Link>
          <div>
            <p className="text-xs font-semibold text-[#141414]/65 dark:text-[#FAF7F0]/65">
              {t.demoNoticeShort}
            </p>
            <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              {greeting}, {preferences.displayName}!
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="lg:hidden">
            <PWAInstallButton variant="compact" />
          </div>
          <Link
            to="/profile"
            aria-label="Open profile and settings"
            className="lg:hidden"
          >
            <UserAvatar avatarId={preferences.avatarId} size="sm" />
          </Link>
        </div>
      </header>

      {/* Primary Hero Anchor + Search */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="pop-card flex flex-col justify-between bg-[#FFE600] p-6 text-[#141414] lg:col-span-7 sm:p-7">
          <div>
            <p className="text-xs font-bold text-[#141414]/80">
              Instant barcode & label check
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-extrabold leading-tight sm:text-4xl">
              {t.tagline}
            </h2>
            <p className="mt-2.5 max-w-lg text-sm font-medium leading-relaxed text-[#141414]/85">
              Point your camera at a barcode, test a demo packaged food, or snap a grocery receipt to inspect sugar, salt, fat, protein, and ingredients.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/scan')}
              className="pop-btn inline-flex min-h-[52px] flex-1 items-center justify-center gap-2.5 bg-[#141414] px-6 py-3 text-base font-extrabold text-[#FFE600] whitespace-nowrap sm:flex-none cursor-pointer"
            >
              <ScanBarcode className="h-5 w-5 shrink-0" />
              <span>{t.scanYourFood}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/scan?mode=barcode')}
              className="pop-btn inline-flex min-h-[52px] items-center justify-center gap-2 bg-white px-5 py-3 text-sm font-bold text-[#141414] whitespace-nowrap cursor-pointer"
            >
              <Barcode className="h-5 w-5 shrink-0" />
              <span>Barcode Mode</span>
            </button>
          </div>
        </div>

        {/* Quick Search + Shortcuts */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-5">
          <div className="pop-card-alt relative bg-white dark:bg-[#1D1B24] p-5">
            <label htmlFor="home-search" className="block font-display text-base font-extrabold">
              Search Demo Catalog
            </label>
            <div className="relative mt-2.5">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#141414]/60 dark:text-[#FAF7F0]/60" />
              <input
                id="home-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="pop-input min-h-[46px] w-full bg-[#FAF7F0] dark:bg-[#272433] pl-10 pr-10 text-sm font-semibold text-[#141414] dark:text-[#FAF7F0]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg hover:bg-black/10 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {searchQuery.trim() && (
              <div className="mt-3 max-h-60 overflow-y-auto border-t-2 border-[#141414]/15 dark:border-white/10 pt-2">
                {searchResults.length === 0 ? (
                  <p className="py-3 text-xs font-semibold text-[#141414]/65 dark:text-[#FAF7F0]/65">
                    No demonstration products matched &ldquo;{searchQuery}&rdquo;. Try &ldquo;oats&rdquo;, &ldquo;soda&rdquo;, or &ldquo;ramen&rdquo;.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#141414]/10 dark:divide-white/10">
                    {searchResults.map((prod) => (
                      <li key={prod.id}>
                        <Link
                          to={`/product/${prod.id}`}
                          className="flex min-h-[48px] items-center justify-between gap-3 py-2 hover:bg-[#FFE600]/25 rounded-lg px-2 transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold">{prod.name}</p>
                            <p className="truncate text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
                              {prod.brand} · {prod.category} · {prod.perServing.calories} kcal/serving
                            </p>
                          </div>
                          <ArrowRight className="h-4 w-4 shrink-0" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Link
              to="/receipt"
              className="pop-btn flex min-h-[96px] flex-col justify-between bg-[#FF4D94] p-4 text-[#141414]"
            >
              <ReceiptText className="h-6 w-6" />
              <div>
                <p className="font-display text-base font-extrabold leading-tight">
                  Receipt Scan
                </p>
                <p className="mt-0.5 text-xs font-semibold text-[#141414]/85">
                  Basket totals
                </p>
              </div>
            </Link>
            <Link
              to="/compare"
              className="pop-btn flex min-h-[96px] flex-col justify-between bg-[#38E59D] p-4 text-[#141414]"
            >
              <ArrowLeftRight className="h-6 w-6" />
              <div>
                <p className="font-display text-base font-extrabold leading-tight">
                  Compare 1v1
                </p>
                <p className="mt-0.5 text-xs font-semibold text-[#141414]/85">
                  Side-by-side facts
                </p>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Daily Nutrition Overview */}
      <section className="pop-card bg-white dark:bg-[#1D1B24] p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-extrabold sm:text-2xl">
              Daily Nutrition Overview
            </h2>
            <p className="text-xs font-medium text-[#141414]/65 dark:text-[#FAF7F0]/65">
              Based on {loggedTodayIds.length} demo serving{loggedTodayIds.length === 1 ? '' : 's'} logged today · Reference targets shown for illustration
            </p>
          </div>
          <Link
            to="/scan"
            className="text-xs font-bold text-[#8B5CF6] dark:text-[#C4B5FD] underline decoration-2 underline-offset-4 whitespace-nowrap"
          >
            Log another item
          </Link>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {progressRows.map((metric) => {
            const pct = Math.min(100, Math.round((metric.value / metric.ref) * 100));
            return (
              <div key={metric.label} className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-bold">{metric.label}</span>
                  <span className="font-mono-num text-sm font-bold">
                    {metric.value}
                    <span className="text-xs font-normal text-[#141414]/60 dark:text-[#FAF7F0]/60">
                      /{metric.ref}
                      {metric.unit}
                    </span>
                  </span>
                </div>
                <div className="h-4 w-full overflow-hidden rounded-lg border-2 border-[#141414] dark:border-[#4A455C] bg-[#FAF7F0] dark:bg-[#272433]">
                  <div
                    className={`h-full border-r-2 border-[#141414] transition-all duration-300 ${metric.barColor}`}
                    style={{width: `${pct}%`}}
                  />
                </div>
                <p className="font-mono-num text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
                  {pct}% of reference intake
                </p>
              </div>
            );
          })}
        </div>

        {loggedTodayIds.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t-2 border-[#141414]/10 dark:border-white/10 pt-4">
            <span className="text-xs font-bold text-[#141414]/65 dark:text-[#FAF7F0]/65">
              Logged servings:
            </span>
            {loggedTodayIds.map((id) => {
              const prod = getProductById(id);
              if (!prod) return null;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggleLoggedToday(id)}
                  title="Click to remove from today's log"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border-2 border-[#141414] dark:border-[#4A455C] bg-[#FAF7F0] dark:bg-[#272433] px-2.5 py-1 text-xs font-bold hover:bg-[#FF4D94]/25 cursor-pointer"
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
            <h2 className="font-display text-xl font-extrabold sm:text-2xl">
              Recently Scanned
            </h2>
            <p className="text-xs font-medium text-[#141414]/65 dark:text-[#FAF7F0]/65">
              Stored locally on your device for instant offline access
            </p>
          </div>
          <Link
            to="/history"
            className="inline-flex min-h-[40px] items-center gap-1 text-sm font-bold text-[#141414] dark:text-[#FFE600] underline decoration-2 underline-offset-4 whitespace-nowrap"
          >
            <span>View all</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {recentProducts.length === 0 ? (
          <div className="pop-card-alt bg-white dark:bg-[#1D1B24] p-6 text-center">
            <p className="text-sm font-bold">No scanned items yet.</p>
            <p className="mt-1 text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
              Scan a barcode or test a demonstration product to populate your feed.
            </p>
            <Link
              to="/scan"
              className="pop-btn mt-4 inline-flex min-h-[44px] items-center gap-2 bg-[#FFE600] px-5 py-2 text-sm font-bold text-[#141414]"
            >
              <ScanBarcode className="h-4 w-4" />
              <span>Open Scanner</span>
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {recentProducts.map(({productId}) => {
              const prod = getProductById(productId);
              if (!prod) return null;
              return (
                <Link
                  key={prod.id}
                  to={`/product/${prod.id}`}
                  className="pop-card-alt group flex flex-col overflow-hidden bg-white dark:bg-[#1D1B24] p-3.5 transition-transform hover:-translate-y-1"
                >
                  <ProductVisual product={prod} className="aspect-[4/3] w-full rounded-[12px]" />
                  <div className="mt-3 flex flex-1 flex-col justify-between">
                    <div>
                      <p className="text-xs font-semibold text-[#141414]/60 dark:text-[#FAF7F0]/60">
                        {prod.brand} · {prod.category}
                      </p>
                      <h3 className="mt-0.5 font-display text-base font-extrabold leading-snug group-hover:underline">
                        {prod.name}
                      </h3>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t-2 border-[#141414]/10 dark:border-white/10 pt-2.5 font-mono-num text-xs font-bold">
                      <span>{prod.perServing.calories} kcal</span>
                      <span>{prod.per100.sugar}g sugar/100{prod.unitType}</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Recommended Alternatives Spotlight */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-extrabold sm:text-2xl">
              Recommended Alternatives
            </h2>
            <p className="text-xs font-medium text-[#141414]/65 dark:text-[#FAF7F0]/65">
              Same-category demonstration items with lower sugar or fat per 100g/ml
            </p>
          </div>
          <Link
            to="/alternatives"
            className="inline-flex min-h-[40px] items-center gap-1 text-sm font-bold text-[#141414] dark:text-[#38E59D] underline decoration-2 underline-offset-4 whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4" />
            <span>Explore swaps</span>
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {recommendedSwaps.map((swap) => (
            <div
              key={swap.to.id}
              className="pop-card-alt flex flex-col justify-between bg-white dark:bg-[#1D1B24] p-4"
            >
              <div>
                <p className="text-xs font-semibold text-[#141414]/65 dark:text-[#FAF7F0]/65">
                  Instead of {swap.from.name}
                </p>
                <div className="mt-2.5 flex items-center gap-3">
                  <ProductVisual
                    product={swap.to}
                    className="h-16 w-20 shrink-0 rounded-[10px]"
                  />
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-base font-extrabold">
                      {swap.to.name}
                    </h3>
                    <p className="text-xs text-[#141414]/65 dark:text-[#FAF7F0]/65">
                      {swap.to.brand} · ${swap.to.priceUsd.toFixed(2)}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-xs font-bold text-[#141414] dark:text-[#38E59D]">
                  {swap.reason}
                </p>
              </div>
              <div className="mt-4 flex items-center gap-2">
                <Link
                  to={`/compare?a=${swap.from.id}&b=${swap.to.id}`}
                  className="pop-btn flex min-h-[40px] flex-1 items-center justify-center bg-[#38E59D] px-3 py-1.5 text-xs font-bold text-[#141414] whitespace-nowrap"
                >
                  Compare pair
                </Link>
                <Link
                  to={`/product/${swap.to.id}`}
                  className="pop-btn flex min-h-[40px] items-center justify-center bg-[#FAF7F0] dark:bg-[#272433] px-3 py-1.5 text-xs font-bold whitespace-nowrap"
                >
                  Details
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
