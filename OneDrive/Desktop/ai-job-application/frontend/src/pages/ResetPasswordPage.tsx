import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, isFrontendSupabaseConfigured } from '../lib/supabase';
import * as authService from '../services/authService';

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [credentialType, setCredentialType] = useState<'password' | 'pin'>('password');
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [canReset, setCanReset] = useState(false);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        // Supabase recovery links include tokens in URL; detectSessionInUrl may establish a session.
        const hash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash;
        const params = new URLSearchParams(hash);
        const type = params.get('type');
        const token = params.get('access_token');
        if (type === 'recovery' && token) {
          setAccessToken(token);
        }

        if (isFrontendSupabaseConfigured && supabase) {
          const { data } = await supabase.auth.getSession();
          if (!mounted) return;
          if (data.session || (type === 'recovery' && token)) {
            setCanReset(true);
          } else {
            setError('This password reset link is invalid or has expired. Please request a new one.');
          }
        } else if (type === 'recovery' && token) {
          // Fallback: use backend endpoint with access token if Supabase client is unavailable.
          setCanReset(true);
        } else {
          setError('Password reset is unavailable because Supabase frontend configuration is missing and no recovery token was found.');
        }
      } catch {
        if (mounted) setError('Unable to validate the password reset link. Please request a new one.');
      } finally {
        if (mounted) setChecking(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (credentialType === 'pin' && !/^\d{6}$/.test(password)) {
      setError('PIN must contain exactly 6 digits.');
      return;
    }
    if (credentialType === 'password' && password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) { setError(`${credentialType === 'pin' ? 'PINs' : 'Passwords'} do not match.`); return; }

    setLoading(true);
    try {
      if (isFrontendSupabaseConfigured && supabase) {
        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) throw updateError;
      } else if (accessToken) {
        const res = await authService.resetPassword({ password, accessToken });
        if (!res.success) throw new Error(res.error || 'Failed to reset password');
      } else {
        throw new Error('No valid recovery session is available.');
      }

      if (supabase) {
        await supabase.auth.signOut();
      }
      setMessage(`${credentialType === 'pin' ? 'PIN' : 'Password'} updated successfully. Redirecting to login...`);
      setTimeout(() => navigate('/login', { replace: true }), 1200);
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || 'Failed to reset password. The link may have expired.');
    } finally {
      setLoading(false);
    }
  }

  if (checking) {
    return <div className="auth-wrap"><div className="card">Validating reset link...</div></div>;
  }

  return (
    <div className="auth-wrap">
      <div className="card stack" style={{ width: '100%', maxWidth: 480 }}>
        <h1>Reset your password or PIN</h1>
        <p className="muted">Choose a new password or 6-digit PIN for your account. After resetting, sign in with your new credential.</p>
        {error && <div className="error">{error}</div>}
        {message && <div className="success">{message}</div>}
        {canReset && !message && (
          <form className="stack" onSubmit={onSubmit}>
            <div className="toolbar" aria-label="Credential type">
              <button type="button" className={credentialType === 'password' ? 'pill active' : 'pill'} onClick={() => { setCredentialType('password'); setPassword(''); setConfirm(''); }}>Password</button>
              <button type="button" className={credentialType === 'pin' ? 'pill active' : 'pill'} onClick={() => { setCredentialType('pin'); setPassword(''); setConfirm(''); }}>6-digit PIN</button>
            </div>
            <div className="field">
              <label htmlFor="password">New {credentialType === 'pin' ? 'PIN' : 'password'}</label>
              <input
                id="password"
                type="password"
                inputMode={credentialType === 'pin' ? 'numeric' : undefined}
                pattern={credentialType === 'pin' ? '[0-9]{6}' : undefined}
                maxLength={credentialType === 'pin' ? 6 : undefined}
                value={password}
                onChange={(e) => setPassword(credentialType === 'pin' ? e.target.value.replace(/\D/g, '').slice(0, 6) : e.target.value)}
                minLength={credentialType === 'password' ? 8 : undefined}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="confirm">Confirm new {credentialType === 'pin' ? 'PIN' : 'password'}</label>
              <input
                id="confirm"
                type="password"
                inputMode={credentialType === 'pin' ? 'numeric' : undefined}
                pattern={credentialType === 'pin' ? '[0-9]{6}' : undefined}
                maxLength={credentialType === 'pin' ? 6 : undefined}
                value={confirm}
                onChange={(e) => setConfirm(credentialType === 'pin' ? e.target.value.replace(/\D/g, '').slice(0, 6) : e.target.value)}
                minLength={credentialType === 'password' ? 8 : undefined}
                required
              />
            </div>
            <button type="submit" disabled={loading}>{loading ? 'Updating...' : `Update ${credentialType === 'pin' ? 'PIN' : 'password'}`}</button>
          </form>
        )}
        <div className="row">
          <Link to="/login">Back to login</Link>
          <Link to="/forgot-password">Request new link</Link>
        </div>
      </div>
    </div>
  );
}
