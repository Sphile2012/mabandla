import { FormEvent, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import * as authService from '../services/authService';
import { useAuthStore } from '../store/authStore';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const register = useAuthStore(state => state.register);
  const authLoading = useAuthStore(state => state.loading);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [linkedInLoading, setLinkedInLoading] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'jobseeker' | 'employer'>(() =>
    searchParams.get('role') === 'employer' ? 'employer' : 'jobseeker'
  );

  function requirePrivacy() {
    if (!acceptPrivacy) {
      setLocalError('Please review and accept the privacy information before continuing.');
      return false;
    }
    setLocalError(null);
    return true;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!requirePrivacy()) return;
    setLocalError(null);
    if (password.length !== 6 && password.length < 8) {
      setLocalError('Use at least 8 characters, or a 6-digit PIN.');
      return;
    }
    if (password.length === 6 && !/^\d{6}$/.test(password)) {
      setLocalError('A 6-character password must contain only digits.');
      return;
    }
    try {
      await register(email.trim(), password, fullName.trim(), role);
      navigate('/jobs', { replace: true });
    } catch (error: any) {
      setLocalError(error?.message || 'Could not create your account.');
    }
  }

  async function onGoogle() {
    if (!requirePrivacy()) return;
    setGoogleLoading(true);
    try { await authService.signInWithGoogle(); }
    catch (err: any) { setGoogleLoading(false); setLocalError(err?.message || 'Google sign-in is unavailable.'); }
  }

  async function onLinkedIn() {
    if (!requirePrivacy()) return;
    setLinkedInLoading(true);
    try { await authService.signInWithLinkedIn(); }
    catch (err: any) { setLinkedInLoading(false); setLocalError(err?.message || 'LinkedIn sign-in is unavailable.'); }
  }

  return (
    <div className="auth-wrap">
      <div className="card stack" style={{ width: '100%', maxWidth: 560 }}>
        <h1>Create your account</h1>
        <p className="muted">Create an account with email and password, or use a connected account.</p>
        {localError && <div className="error">{localError}</div>}
        <label className="checkline">
          <input type="checkbox" checked={acceptPrivacy} onChange={e => setAcceptPrivacy(e.target.checked)} />
          <span>I have read and accept the privacy information.</span>
        </label>
        <details className="list-item stack-sm">
          <summary>View privacy information</summary>
          <p className="muted">The POPIA-aligned privacy information explains what data is collected, why it is needed, who receives it, how long it is retained, and your rights to access, export, or delete it.</p>
          <Link to="/privacy">Read the full privacy and security information</Link>
        </details>
        <form className="stack" onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="register-role">I am joining as</label>
            <select id="register-role" value={role} onChange={event => setRole(event.target.value === 'employer' ? 'employer' : 'jobseeker')}>
              <option value="jobseeker">Job seeker</option>
              <option value="employer">Employer / recruiter</option>
            </select>
            {role === 'employer' && <small className="muted">Employer accounts must submit company details for review before posting vacancies.</small>}
          </div>
          <div className="field">
            <label htmlFor="register-name">Full name</label>
            <input id="register-name" autoComplete="name" required minLength={2} maxLength={120} value={fullName} onChange={event => setFullName(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="register-email">Email address</label>
            <input id="register-email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="register-password">Password or 6-digit PIN</label>
            <input id="register-password" type="password" autoComplete="new-password" required value={password} onChange={event => setPassword(event.target.value)} />
            <small className="muted">Use at least 8 characters, or exactly 6 digits.</small>
          </div>
          <button type="submit" disabled={authLoading}>{authLoading ? 'Creating account...' : 'Create account'}</button>
        </form>
        {role === 'jobseeker' ? (
          <>
            <div className="divider"><span>or</span></div>
            <div className="grid2">
              <button type="button" className="secondary" onClick={onGoogle} disabled={googleLoading}>
                {googleLoading ? 'Redirecting...' : 'Continue with Google'}
              </button>
              <button type="button" className="secondary" onClick={onLinkedIn} disabled={linkedInLoading}>
                {linkedInLoading ? 'Redirecting...' : 'Continue with LinkedIn'}
              </button>
            </div>
          </>
        ) : (
          <div className="info">Employer accounts currently use email and password registration so the recruiter role is applied correctly.</div>
        )}
        <p className="muted">Already have an account? <Link to="/login">Log in</Link></p>
      </div>
    </div>
  );
}
