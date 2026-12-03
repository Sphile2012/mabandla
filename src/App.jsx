import { useEffect, useState } from 'react';
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { pagesConfig } from './pages.config'
import { BrowserRouter as Router, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider } from '@/lib/AuthContext';
import ErrorBoundary from '@/components/ErrorBoundary';
import { ThemeProvider } from 'next-themes';
import SplashScreen from '@/components/SplashScreen';
import { prince } from '@/api/princeClient';
import { createPageUrl } from '@/utils';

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

function FeatureRoute({ children }) {
  const location = useLocation();
  const returnPath = `${location.pathname}${location.search}${location.hash}`;
  const [status, setStatus] = useState('checking');

  useEffect(() => {
    let active = true;
    prince.auth.me()
      .then((user) => {
        if (!active) return;
        if (!user) sessionStorage.setItem('pendingFeature', returnPath);
        setStatus(user ? 'signed-in' : 'guest');
      })
      .catch((error) => {
        if (!active) return;
        if (error.status === 401) {
          sessionStorage.setItem('pendingFeature', returnPath);
          setStatus('guest');
        } else {
          setStatus('error');
        }
      });

    return () => { active = false; };
  }, [returnPath]);

  if (status === 'checking') {
    return <div className="flex min-h-[50vh] items-center justify-center" role="status">Checking your sign-in…</div>;
  }
  if (status === 'error') {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p role="alert" className="text-sm text-red-700">We could not verify your sign-in. Please try again or sign in.</p>
        <Link to={createPageUrl('Login')} className="mt-4 inline-flex font-semibold text-violet-700 underline">Go to sign in</Link>
      </div>
    );
  }
  if (status === 'guest') return <Navigate to={createPageUrl('Register')} replace />;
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
