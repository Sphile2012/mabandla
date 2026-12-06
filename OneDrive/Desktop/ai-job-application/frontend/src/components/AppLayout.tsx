import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Banknote, Bell, Briefcase, ClipboardCheck, Code2, FileText, GraduationCap, HelpCircle, LayoutDashboard, LogOut, Menu, MessageSquare, Search, Shield, Sparkles, User, X } from 'lucide-react';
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
      { to: '/technical-practice', label: 'Technical Practice', icon: Code2 },
      { to: '/skills', label: 'Skills Development', icon: GraduationCap },
      { to: '/help', label: 'Help & Support', icon: HelpCircle },
      { to: '/privacy', label: 'Privacy & Security', icon: Shield },
      { to: '/employer', label: 'Employer Workspace', icon: Briefcase },
      { to: '/pricing', label: 'Plans & Billing', icon: Banknote },
    ]
  }
];

const primaryNav = [
  { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { to: '/jobs', label: 'Discover jobs', icon: Search },
  { to: '/tracker', label: 'My applications', icon: ClipboardCheck },
  { to: '/profile', label: 'Profile', icon: User },
];

export function AppLayout() {
  const { user, profile, token, logout } = useAuthStore();
  const primaryPaths = new Set(primaryNav.map(item => item.to));
  const moreNavSections = navSections.map(section => ({
    ...section,
    items: section.items.filter(item =>
      !primaryPaths.has(item.to) &&
      (item.to !== '/employer' || user?.role === 'employer' || user?.role === 'admin')
    )
  })).filter(section => section.items.length > 0);
  const ownerNavSections = user?.role === 'admin'
    ? [
        ...moreNavSections,
        {
          title: 'Owner',
          items: [
            { to: '/admin', label: 'Admin Dashboard', icon: Shield }
          ]
        }
      ]
    : moreNavSections;
  const profilePhotoUrl = profile?.profileDetails?.profilePhotoUrl;
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [unreadMatches, setUnreadMatches] = useState(0);
  const [alertError, setAlertError] = useState('');
  const previousUnreadMatches = useRef<number | null>(null);

  useEffect(() => {
    setMenuOpen(false);
    setMoreOpen(ownerNavSections.some(section => section.items.some(item => item.to === location.pathname)));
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
        const unread = alerts.filter((alert: { isRead: boolean }) => !alert.isRead).length;
        if (previousUnreadMatches.current !== null && unread > previousUnreadMatches.current
          && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          const newestUnread = alerts.find((alert: { isRead: boolean }) => !alert.isRead);
          const title = newestUnread?.job?.title || 'New verified job match';
          new Notification('New job match found', {
            body: `${title} — open Talentra to review the verified listing.`,
            tag: 'talentra-job-match'
          });
        }
        previousUnreadMatches.current = unread;
        setUnreadMatches(unread);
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
          {primaryNav.map(item => {
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} end={item.to === '/dashboard'} onClick={() => setMenuOpen(false)} className={({ isActive }) => `${isActive ? 'active' : ''} transition-all`}>
                <span className="inline-flex items-center gap-2"><Icon size={16} /> {item.label}</span>
              </NavLink>
            );
          })}
          <details className="sidebar-more" open={moreOpen} onToggle={event => setMoreOpen(event.currentTarget.open)}>
            <summary><Sparkles size={16} /> More tools</summary>
            <div className="sidebar-more-content">
              {ownerNavSections.map(section => (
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
            </div>
          </details>
        </nav>
        <div className="sidebar-account">
          <div className="sidebar-user">
            {profilePhotoUrl
              ? <img src={profilePhotoUrl} alt="" />
              : <span aria-hidden="true">{(user?.fullName || user?.email || 'U').slice(0, 1).toUpperCase()}</span>}
            <div className="sidebar-user-copy">
              <strong>{user?.fullName || 'Your profile'}</strong>
              <small>{user?.email}</small>
            </div>
          </div>
          <div className="sidebar-account-actions">
            <NavLink to="/help" onClick={() => setMenuOpen(false)}>Feedback</NavLink>
            <button type="button" onClick={() => void onLogout()}><LogOut size={15} /> Sign out</button>
          </div>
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
                <strong>Talentra</strong>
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
      </div>
    </div>
  );
}

export function PublicLayout() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.hash]);

  return (
    <div className="talentra-shell">
      <header className="talentra-nav">
        <div className="talentra-nav-inner">
          <NavLink to="/" className="talentra-brand" aria-label="Talentra home" onClick={() => setMenuOpen(false)}>
            <span><Sparkles size={17} /></span>Talentra
          </NavLink>
          <nav id="public-navigation" className={`public-nav${menuOpen ? ' is-open' : ''}`} aria-label="Public navigation">
            <a href="/#jobs" onClick={() => setMenuOpen(false)}>Find jobs</a>
            <a href="/#how" onClick={() => setMenuOpen(false)}>How it works</a>
            <a href="/#categories" onClick={() => setMenuOpen(false)}>Categories</a>
            <a href="/#employers" onClick={() => setMenuOpen(false)}>For employers</a>
            <NavLink to="/login" className="public-mobile-signin" onClick={() => setMenuOpen(false)}>Sign in</NavLink>
          </nav>
          <div className="row public-actions">
            <NavLink to="/login" className="talentra-signin" onClick={() => setMenuOpen(false)}>Sign in</NavLink>
            <NavLink to="/register" className="talentra-create">Create profile</NavLink>
          </div>
          <button
            type="button"
            className="public-menu-toggle"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-controls="public-navigation"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(open => !open)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>
      <main className="talentra-main"><Outlet /></main>
    </div>
  );
}
