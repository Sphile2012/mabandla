import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { setToken } from '@/api/client';
import BrandLogo from '@/components/BrandLogo';
import { useAuth } from '@/lib/AuthContext';
import { consumePendingFeatureUrl } from '@/utils';
import { getSafeReturnUrl, withReturnUrl } from '@/lib/returnUrl';

export default function ConfirmAccount() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setAuthenticatedUser } = useAuth();
  const returnUrl = getSafeReturnUrl(new URLSearchParams(location.search).get('return_url'));
  const [message, setMessage] = useState('Confirming your email address...');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const token = new URLSearchParams(window.location.search).get('token');
    if (!token) {
      setError('This confirmation link is invalid or has expired. Request a new link and try again.');
      return () => { active = false; };
    }
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('token');
    window.history.replaceState({}, '', `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);

    const confirmAccount = async () => {
      try {
        const baseUrl = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
        const response = await fetch(`${baseUrl}/auth/confirm-email`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not confirm your account.');
        if (!data.token) throw new Error('The server did not return a sign-in token. Please sign in.');
        if (!active) return;

        setToken(data.token);
        setAuthenticatedUser(data.user);
        setMessage('Your email is confirmed. Redirecting you to finish setting up your account...');
        const pendingUrl = consumePendingFeatureUrl();
        const destination = data.user?.grade
          ? returnUrl || pendingUrl || createPageUrl('Home')
          : withReturnUrl(createPageUrl('CompleteProfile'), returnUrl || pendingUrl);
        navigate(destination, { replace: true });
      } catch (confirmationError) {
        if (active) setError(confirmationError.message || 'Could not confirm your account.');
      }
    };

    confirmAccount();
    return () => { active = false; };
  }, [navigate, returnUrl, setAuthenticatedUser]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#fffaff] px-4 py-10">
      <section className="w-full max-w-md rounded-3xl border border-violet-100 bg-white p-8 text-center shadow-xl">
        <BrandLogo className="mx-auto mb-6 h-14 w-auto max-w-full" />
        {error ? (
          <>
            <h1 className="text-2xl font-bold text-slate-800">Confirmation failed</h1>
            <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>
            <a href={withReturnUrl(createPageUrl('Login'), returnUrl)} className="mt-6 inline-flex font-semibold text-violet-700 hover:text-violet-900">
              Return to sign in
            </a>
          </>
        ) : (
          <>
            <div className="mx-auto mb-5 h-8 w-8 animate-spin rounded-full border-4 border-violet-100 border-t-violet-600" />
            <h1 className="text-2xl font-bold text-slate-800">Confirming your account</h1>
            <p className="mt-3 text-sm text-slate-600">{message}</p>
          </>
        )}
      </section>
    </main>
  );
}
