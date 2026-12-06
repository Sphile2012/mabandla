import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { AppLayout, PublicLayout } from './components/AppLayout';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import AuthCallbackPage from './pages/AuthCallbackPage';
import DashboardPage from './pages/DashboardPage';
import ProfilePage from './pages/ProfilePage';
import DocumentsPage from './pages/DocumentsPage';
import JobsPage from './pages/JobsPage';
import MatchesPage from './pages/MatchesPage';
import ApplicationsPage from './pages/ApplicationsPage';
import TrackerPage from './pages/TrackerPage';
import NotificationsPage from './pages/NotificationsPage';
import InterviewPrepPage from './pages/InterviewPrepPage';
import TechnicalPracticePage from './pages/TechnicalPracticePage';
import SkillsPage from './pages/SkillsPage';
import HelpPage from './pages/HelpPage';
import PrivacyPage from './pages/PrivacyPage';
import StudentHubPage from './pages/StudentHubPage';
import SalaryPage from './pages/SalaryPage';
import EmployerPage from './pages/EmployerPage';
import CareerToolsPage from './pages/CareerToolsPage';
import PricingPage from './pages/PricingPage';
import AdminPage from './pages/AdminPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import { useAuthStore } from './store/authStore';

function ProtectedApp() {
  const { token, initialized } = useAuthStore();
  if (!initialized) return <div className="auth-wrap"><div className="card">Loading...</div></div>;
  if (!token) return <Navigate to="/login" replace />;
  return <AppLayout />;
}

export default function App() {
  const { initialize, initialized, token } = useAuthStore();
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    localStorage.getItem('talentra-theme') === 'dark' ? 'dark' : 'light'
  );

  useEffect(() => { void initialize(); }, [initialize]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('talentra-theme', theme);
  }, [theme]);

  if (!initialized) {
    return <div className="auth-wrap"><div className="card">Loading application...</div></div>;
  }

  return (
    <>
    <button
      type="button"
      className="theme-toggle"
      onClick={() => setTheme(current => current === 'light' ? 'dark' : 'light')}
      aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
    >
      {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
      {theme === 'light' ? 'Dark mode' : 'Light mode'}
    </button>
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={token ? <Navigate to="/jobs" replace /> : <HomePage />} />
        <Route path="help" element={<HelpPage />} />
        <Route path="privacy" element={<PrivacyPage />} />
      </Route>

      <Route path="login" element={token ? <Navigate to="/jobs" replace /> : <LoginPage />} />
      <Route path="register" element={token ? <Navigate to="/jobs" replace /> : <RegisterPage />} />
      <Route path="forgot-password" element={token ? <Navigate to="/jobs" replace /> : <ForgotPasswordPage />} />
      <Route path="reset-password" element={<ResetPasswordPage />} />
      <Route path="auth/callback" element={<AuthCallbackPage />} />

      <Route element={<ProtectedApp />}>
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="documents" element={<DocumentsPage />} />
        <Route path="jobs" element={<JobsPage />} />
        <Route path="matches" element={<MatchesPage />} />
        <Route path="applications" element={<ApplicationsPage />} />
        <Route path="tracker" element={<TrackerPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="interview-prep" element={<InterviewPrepPage />} />
        <Route path="technical-practice" element={<TechnicalPracticePage />} />
        <Route path="skills" element={<SkillsPage />} />
        <Route path="career-tools" element={<CareerToolsPage />} />
        <Route path="student-hub" element={<StudentHubPage />} />
        <Route path="salary" element={<SalaryPage />} />
        <Route path="employer" element={<EmployerPage />} />
        <Route path="pricing" element={<PricingPage />} />
        <Route path="admin" element={<AdminPage />} />
      </Route>

      <Route path="*" element={<Navigate to={token ? '/jobs' : '/'} replace />} />
    </Routes>
    </>
  );
}
