import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, isFrontendSupabaseConfigured } from '../lib/supabase';
import * as authService from '../services/authService';
import { useAuthStore } from '../store/authStore';

export default function AuthCallbackPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Processing your sign-in...');

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if (!isFrontendSupabaseConfigured || !supabase) {
          throw new Error('Supabase frontend configuration is missing. Please configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
        }

        const hash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash;
        const params = new URLSearchParams(hash);
        const errorDescription = params.get('error_description') || params.get('error');
        if (errorDescription) {
          throw new Error(errorDescription.replace(/\+/g, ' '));
        }

        const queryParams = new URLSearchParams(window.location.search);
        const oauthCode = queryParams.get('code');
        if (oauthCode) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(oauthCode);
          if (exchangeError) throw exchangeError;
        }

        // detectSessionInUrl handles token exchange; getSession confirms result.
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;

        if (!mounted) return;
        if (data.session) {
          const exchanged = await authService.exchangeOAuthSession(data.session.access_token);
          if (!exchanged.success || !exchanged.data?.token) {
            throw new Error('The social sign-in session could not be connected to your account.');
          }
          localStorage.setItem('auth_token', exchanged.data.token);
          await useAuthStore.getState().initialize();
          setStatus('success');
          setMessage('Social sign-in completed successfully.');
          navigate('/dashboard', { replace: true });
          return;
        } else {
          setStatus('success');
          setMessage('Email confirmation processed. If you are not signed in automatically, you can continue to log in.');
        }
      } catch (err: any) {
        if (!mounted) return;
        setStatus('error');
        setMessage(err?.message || 'Unable to complete sign-in. The link may be invalid or expired.');
      }
    })();
    return () => { mounted = false; };
  }, []);

  return (
    <div className="auth-wrap">
      <div className="card stack" style={{ width: '100%', maxWidth: 520 }}>
        <h1>Email confirmation</h1>
        {status === 'loading' && <div className="info">{message}</div>}
        {status === 'success' && <div className="success">{message}</div>}
        {status === 'error' && <div className="error">{message}</div>}
        <div className="row">
          <Link to="/login" className="btn">Go to login</Link>
          <Link to="/" className="btn secondary">Home</Link>
        </div>
      </div>
    </div>
  );
}
