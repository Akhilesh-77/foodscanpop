import React, {useEffect} from 'react';
import {BrowserRouter, Link, Navigate, Route, Routes, useLocation} from 'react-router-dom';
import {AlertCircle, Home, ScanBarcode} from 'lucide-react';
import {AppProvider, useApp} from './context/AppContext';
import {Layout} from './components/Layout';
import {OnboardingPage} from './pages/OnboardingPage';
import {HomePage} from './pages/HomePage';
import {ScannerPage} from './pages/ScannerPage';
import {UpcDirectoryPage} from './pages/UpcDirectoryPage';
import {ProductDetailPage} from './pages/ProductDetailPage';
import {ComparePage} from './pages/ComparePage';
import {AlternativesPage} from './pages/AlternativesPage';
import {ReceiptScannerPage} from './pages/ReceiptScannerPage';
import {HistoryPage} from './pages/HistoryPage';
import {ProfilePage} from './pages/ProfilePage';
import {DataExplorerPage} from './pages/DataExplorerPage';
import {HowItWorksPage} from './pages/HowItWorksPage';

const KNOWN_STATIC_ROUTES = new Set([
  '/onboarding',
  '/home',
  '/scan',
  '/directory',
  '/compare',
  '/alternatives',
  '/how-it-works',
  '/receipt',
  '/history',
  '/profile',
  '/project-tools/data-explorer',
]);

function getCanonicalPathname(pathname: string): string {
  if (!pathname || pathname === '/') return '/';
  const withoutTrailing = pathname.replace(/\/+$/, '') || '/';
  const lower = withoutTrailing.toLowerCase();

  if (KNOWN_STATIC_ROUTES.has(lower)) {
    return lower;
  }

  // Normalize /Product/:id -> /product/:id while preserving exact dynamic :id casing
  const productMatch = withoutTrailing.match(/^\/product\/(.+)$/i);
  if (productMatch) {
    return `/product/${productMatch[1]}`;
  }

  return withoutTrailing;
}

const ScrollToTop: React.FC = () => {
  const {pathname} = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const RouteNormalizer: React.FC<{children: React.ReactNode}> = ({children}) => {
  const location = useLocation();
  const canonical = getCanonicalPathname(location.pathname);

  if (canonical !== location.pathname) {
    return (
      <Navigate
        to={{pathname: canonical, search: location.search, hash: location.hash}}
        state={location.state}
        replace
      />
    );
  }

  return <>{children}</>;
};

const NotFoundView: React.FC = () => {
  const location = useLocation();
  const {t} = useApp();

  return (
    <Layout>
      <div className="mx-auto max-w-lg py-12">
        <div className="fs-card p-6 text-center sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
            <AlertCircle className="h-6 w-6" />
          </div>
          <p className="mt-4 font-mono-num text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            404 · Page Not Found
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-bold text-slate-900 dark:text-white">
            This page does not exist
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            The route{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800 dark:bg-slate-800 dark:text-slate-200">
              {location.pathname}
            </code>{' '}
            does not match any FoodScan page.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/home"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <Home className="h-4 w-4" />
              <span>{t.navHome}</span>
            </Link>
            <Link
              to="/scan"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <ScanBarcode className="h-4 w-4" />
              <span>{t.navScan}</span>
            </Link>
          </div>
        </div>
      </div>
    </Layout>
  );
};

const AppRoutes: React.FC = () => {
  const {preferences} = useApp();

  return (
    <RouteNormalizer>
      <ScrollToTop />
      <Routes>
        <Route
          path="/"
          element={
            <Navigate
              to={preferences.onboardingComplete ? '/home' : '/onboarding'}
              replace
            />
          }
        />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route
          path="/home"
          element={
            <Layout>
              <HomePage />
            </Layout>
          }
        />
        <Route
          path="/scan"
          element={
            <Layout>
              <ScannerPage />
            </Layout>
          }
        />
        <Route
          path="/directory"
          element={
            <Layout>
              <UpcDirectoryPage />
            </Layout>
          }
        />
        <Route
          path="/product/:id"
          element={
            <Layout>
              <ProductDetailPage />
            </Layout>
          }
        />
        <Route
          path="/compare"
          element={
            <Layout>
              <ComparePage />
            </Layout>
          }
        />
        <Route
          path="/alternatives"
          element={
            <Layout>
              <AlternativesPage />
            </Layout>
          }
        />
        <Route
          path="/how-it-works"
          element={
            <Layout>
              <HowItWorksPage />
            </Layout>
          }
        />
        <Route
          path="/receipt"
          element={
            <Layout>
              <ReceiptScannerPage />
            </Layout>
          }
        />
        <Route
          path="/history"
          element={
            <Layout>
              <HistoryPage />
            </Layout>
          }
        />
        <Route
          path="/profile"
          element={
            <Layout>
              <ProfilePage />
            </Layout>
          }
        />
        <Route path="/project-tools/data-explorer" element={<DataExplorerPage />} />
        <Route path="*" element={<NotFoundView />} />
      </Routes>
    </RouteNormalizer>
  );
};

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}
