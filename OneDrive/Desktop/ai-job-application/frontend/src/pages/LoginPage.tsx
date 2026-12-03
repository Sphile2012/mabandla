import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as authService from '../services/authService';
import { useAuthStore } from '../store/authStore';

export default function LoginPage() {
  const navigate = useNavigate();
  const login = useAuthStore(state => state.login);
  const authLoading = useAuthStore(state => state.loading);
  const [localError, setLocalError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [linkedInLoading, setLinkedInLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setLocalError(null);
    try {
      await login(email.trim(), password);
      navigate('/dashboard', { replace: true });
    } catch (error: any) {
      setLocalError(error?.message || 'Could not log in.');
    }
  }

  async function onGoogle() {
    setLocalError(null);
    setGoogleLoading(true);
    try {
      await authService.signInWithGoogle();
    } catch (err: any) {
      setGoogleLoading(false);
      setLocalError(err?.message || 'Google sign-in is unavailable.');
    }
  }

  async function onLinkedIn() {
    setLocalError(null);
    setLinkedInLoading(true);
    try {
      await authService.signInWithLinkedIn();
    } catch (err: any) {
      setLinkedInLoading(false);
      setLocalError(err?.message || 'LinkedIn sign-in is unavailable.');
    }
  }

  return (
    <div className="auth-wrap">
      <div className="card stack" style={{ width: '100%', maxWidth: 480 }}>
        <h1>Log in</h1>
        <p className="muted">Sign in with email and password or use a connected account. Indeed and PNet are job-listing sources and do not provide sign-in here.</p>
        {localError && <div className="error">{localError}</div>}
        <form className="stack" onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="login-email">Email address</label>
            <input id="login-email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="login-password">Password or 6-digit PIN</label>
            <input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} />
          </div>
          <button type="submit" disabled={authLoading}>{authLoading ? 'Logging in...' : 'Log in'}</button>
        </form>
        <div className="row-between">
          <span className="muted">Forgot your password?</span>
          <Link to="/forgot-password">Reset password</Link>
        </div>
        <div className="divider"><span>or</span></div>
        <div className="grid2">
          <button type="button" className="secondary" onClick={onGoogle} disabled={googleLoading}>
            {googleLoading ? 'Redirecting...' : 'Continue with Google'}
          </button>
          <button type="button" className="secondary" onClick={onLinkedIn} disabled={linkedInLoading}>
            {linkedInLoading ? 'Redirecting...' : 'Continue with LinkedIn'}
          </button>
        </div>
        <p className="muted">No account yet? <Link to="/register">Create one</Link></p>
      </div>
    </div>
  );
}
