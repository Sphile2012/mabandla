import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Banknote, Bell, Briefcase, ClipboardCheck, FileText, GraduationCap, HelpCircle, LayoutDashboard, LogOut, Menu, MessageSquare, Search, Shield, Sparkles, User, X } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { JoblyLogo } from './JoblyLogo';
import api from '../lib/api';

const navSections = [
  {
    title: 'Overview',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/notifications', label: 'Notifications', icon: Bell },
    ]
  },
  {
    title: 'Profile & Documents',
    items: [
      { to: '/profile', label: 'Profile & Preferences', icon: User },
      { to: '/documents', label: 'CV & Documents', icon: FileText },
      { to: '/career-tools', label: 'AI CV Builder', icon: FileText },
    ]
  },
  {
    title: 'Jobs',
    items: [
      { to: '/jobs', label: 'Discover Jobs', icon: Search },
      { to: '/matches', label: 'Matches & Eligibility', icon: Sparkles },
      { to: '/student-hub', label: 'Student & Graduate Hub', icon: GraduationCap },
      { to: '/salary', label: 'Salary Intelligence', icon: Banknote },
    ]
  },
  {
    title: 'Applications',
    items: [
      { to: '/applications', label: 'Prepare & Review', icon: ClipboardCheck },
      { to: '/tracker', label: 'Application Tracker', icon: ClipboardCheck },
    ]
  },
  {
    title: 'Growth & Support',
    items: [
      { to: '/interview-prep', label: 'AI Prep', icon: MessageSquare },
      { to: '/skills', label: 'Skills Development', icon: GraduationCap },
      { to: '/help', label: 'Help & Support', icon: HelpCircle },
      { to: '/privacy', label: 'Privacy & Security', icon: Shield },
      { to: '/employer', label: 'Employer Workspace', icon: Briefcase },
      { to: '/pricing', label: 'Plans & Billing', icon: Banknote },
    ]
  }
];

const bottomNav = [
  { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { to: '/jobs', label: 'Discover', icon: Search },
  { to: '/tracker', label: 'Applications', icon: ClipboardCheck },
  { to: '/interview-prep', label: 'AI Prep', icon: Sparkles },
  { to: '/profile', label: 'Profile', icon: User },
];

export function AppLayout() {
  const { user, profile, token, logout } = useAuthStore();
  const profilePhotoUrl = profile?.profileDetails?.profilePhotoUrl;
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [unreadMatches, setUnreadMatches] = useState(0);
  const [alertError, setAlertError] = useState('');

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenuOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    const refresh = async () => {
      try {
        const response = await api.get('/api/notifications/matches');
        if (!active) return;
        const alerts = response.data.data || [];
        setUnreadMatches(alerts.filter((alert: { isRead: boolean }) => !alert.isRead).length);
        setAlertError('');
      } catch (error: any) {
        if (!active) return;
        setAlertError(error?.response?.data?.error || 'Match alerts could not be refreshed.');
      }
    };
    void refresh();
    const interval = window.setInterval(() => void refresh(), 120_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [token]);

  async function onLogout() {
    setMenuOpen(false);
    await logout();
    navigate('/');
  }

  return (
    <div className="app-shell bg-transparent">
      {menuOpen && <button type="button" className="nav-backdrop" aria-label="Close navigation menu" onClick={() => setMenuOpen(false)} />}
      <aside id="primary-sidebar" className={`sidebar${menuOpen ? ' is-open' : ''}`} aria-label="Main navigation">
        <div className="brand px-1">
          <JoblyLogo size={38} className="drop-shadow-sm" />
          <button type="button" className="menu-close" aria-label="Close navigation menu" onClick={() => setMenuOpen(false)}><X size={20} /></button>
        </div>
        <nav className="side-nav">
          {navSections.map(section => (
            <div key={section.title}>
              <div className="side-section">{section.title}</div>
              {section.items.map(item => {
                const Icon = item.icon;
                return (
                  <NavLink key={item.to} to={item.to} onClick={() => setMenuOpen(false)} className={({ isActive }) => `${isActive ? 'active' : ''} transition-all`}>
                    <span className="inline-flex items-center gap-2"><Icon size={16} /> {item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="mt-auto border-t border-jobly-200/60 pt-3 stack-sm">
          <div className="text-sm text-slate-500 truncate">{user?.fullName || user?.email}</div>
          <button className="ghost justify-start rounded-xl" onClick={() => void onLogout()}>
            <LogOut size={16} /> Log out
          </button>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="topbar-leading">
            <button type="button" className="menu-toggle" aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-controls="primary-sidebar" aria-expanded={menuOpen} onClick={() => setMenuOpen(open => !open)}>
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <div className="flex items-center gap-3">
              <div className="hidden sm:block"><JoblyLogo size={34} showWordmark={false} /></div>
              <div>
                {profilePhotoUrl ? <img className="topbar-avatar" src={profilePhotoUrl} alt="" /> : null}
                <strong className="text-white">Talentra</strong>
                <div className="muted text-[13px]">Know why a role fits. Review and approve every application.</div>
              </div>
            </div>
          </div>
          <NavLink to="/notifications" onClick={() => setMenuOpen(false)} className="btn ghost rounded-xl" aria-label={`${unreadMatches} unread match alerts`} title={alertError || undefined}>
            <Bell size={16} /> Alerts
            {unreadMatches > 0 && <span className="badge danger">{unreadMatches > 99 ? '99+' : unreadMatches}</span>}
            {alertError && <span className="sr-only">{alertError}</span>}
          </NavLink>
        </header>
        <main className="content">
          <Outlet />
        </main>
        <nav className="bottom-nav" aria-label="Primary">
          {bottomNav.map(item => {
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} onClick={() => setMenuOpen(false)} className={({ isActive }) => `${isActive ? 'active' : ''} transition-colors`}>
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

export function PublicLayout() {
  return (
    <div className="talentra-shell">
      <header className="talentra-nav">
        <div className="talentra-nav-inner">
          <NavLink to="/" className="talentra-brand" aria-label="Talentra home">
            <span><Sparkles size={17} /></span>Talentra
          </NavLink>
          <nav className="public-nav" aria-label="Public navigation">
            <a href="/#jobs">Find jobs</a>
            <a href="/#how">How it works</a>
            <a href="/#categories">Categories</a>
            <a href="/#employers">For employers</a>
          </nav>
          <div className="row public-actions">
            <NavLink to="/login" className="talentra-signin">Sign in</NavLink>
            <NavLink to="/register" className="talentra-create">Create profile</NavLink>
          </div>
        </div>
      </header>
      <main className="talentra-main"><Outlet /></main>
    </div>
  );
}
