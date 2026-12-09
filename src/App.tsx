import React, {useEffect} from 'react';
import {BrowserRouter, Navigate, Route, Routes, useLocation} from 'react-router-dom';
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

const ScrollToTop: React.FC = () => {
  const {pathname} = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const AppRoutes: React.FC = () => {
  const {preferences} = useApp();

  return (
    <>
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
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
    </>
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
