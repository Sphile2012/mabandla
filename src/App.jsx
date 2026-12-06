import { Suspense, useEffect, useState } from 'react';
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { pagesConfig } from './pages.config'
import { BrowserRouter as Router, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import ErrorBoundary from '@/components/ErrorBoundary';
import { ThemeProvider } from 'next-themes';
import SplashScreen from '@/components/SplashScreen';
import { createPageUrl } from '@/utils';
import { getSafeReturnUrl, withReturnUrl } from '@/lib/returnUrl';

const { Pages, Layout, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = mainPageKey ? Pages[mainPageKey] : <></>;
const GUEST_ACCESSIBLE_PAGES = new Set([
  'Home',
  'About',
  'Pricing',
  'Categories',
  'DailyChallenge',
  'UserGuide',
  'Login',
  'Register',
  'ForgotPassword',
  'ResetPassword',
  'OTPVerify',
  'ConfirmAccount',
  'PaymentSuccess',
]);

const LayoutWrapper = ({ children, currentPageName }) => Layout ?
  <Layout currentPageName={currentPageName}>{children}</Layout>
  : <>{children}</>;

const PageLoading = () => (
  <div className="flex min-h-[50vh] items-center justify-center" role="status">Loading page…</div>
);

function FeatureRoute({ children }) {
  const location = useLocation();
  const returnPath = getSafeReturnUrl(`${location.pathname}${location.search}${location.hash}`) || createPageUrl('Home');
  const { isAuthenticated, isLoadingAuth, authError } = useAuth();
  const [storedReturnPath, setStoredReturnPath] = useState(null);

  useEffect(() => {
    if (!isLoadingAuth && !isAuthenticated) {
      sessionStorage.setItem('pendingFeature', returnPath);
      setStoredReturnPath(returnPath);
    }
  }, [isAuthenticated, isLoadingAuth, returnPath]);

  if (isLoadingAuth) {
    return <div className="flex min-h-[50vh] items-center justify-center" role="status">Loading your page…</div>;
  }
  if (authError) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p role="alert" className="text-sm text-red-700">We could not verify your sign-in. Please try again or sign in.</p>
        <Link to={withReturnUrl(createPageUrl('Login'), returnPath)} className="mt-4 inline-flex font-semibold text-violet-700 underline">Go to sign in</Link>
      </div>
    );
  }
  if (!isAuthenticated) {
    if (storedReturnPath !== returnPath) {
      return <div className="flex min-h-[50vh] items-center justify-center" role="status">Preparing sign-in…</div>;
    }
    return <Navigate to={withReturnUrl(createPageUrl('Register'), returnPath)} replace />;
  }
  return children;
}

function PageRoute({ path, Page }) {
  const content = GUEST_ACCESSIBLE_PAGES.has(path)
    ? <Page />
    : <FeatureRoute><Page /></FeatureRoute>;

  return (
    <LayoutWrapper currentPageName={path}>
      {content}
    </LayoutWrapper>
  );
}

const AuthenticatedApp = () => {
  return (
    <Suspense fallback={<PageLoading />}>
      <Routes>
        <Route path="/" element={<PageRoute path={mainPageKey} Page={MainPage} />} />
        {Object.entries(Pages).map(([path, Page]) => (
          <Route
            key={path}
            path={`/${path}`}
            element={<PageRoute path={path} Page={Page} />}
          />
        ))}
        <Route path="*" element={<PageNotFound />} />
      </Routes>
    </Suspense>
  );
};


function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
        <AuthProvider>
          <QueryClientProvider client={queryClientInstance}>
            <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <SplashScreen />
              <AuthenticatedApp />
            </Router>
            <Toaster />
          </QueryClientProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  )
}

export default App
