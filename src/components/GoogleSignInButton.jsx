import { useEffect, useRef, useState } from 'react';

const GOOGLE_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

export default function GoogleSignInButton({ onCredential, disabled = false }) {
  const containerRef = useRef(null);
  const callbackRef = useRef(onCredential);
  const disabledRef = useRef(disabled);
  const [scriptError, setScriptError] = useState('');
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  useEffect(() => {
    callbackRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    disabledRef.current = disabled;
  }, [disabled]);

  useEffect(() => {
    if (!clientId) return undefined;
    let active = true;

    const renderGoogleButton = () => {
      if (!active || !containerRef.current || !window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          if (response.credential && !disabledRef.current) callbackRef.current(response.credential);
        },
      });
      window.google.accounts.id.renderButton(containerRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        text: 'continue_with',
        width: Math.min(320, containerRef.current.clientWidth || 320),
      });
    };

    let script = document.querySelector(`script[src="${GOOGLE_SCRIPT_URL}"]`);
    const handleLoad = () => renderGoogleButton();
    const handleError = () => {
      if (active) setScriptError('Google sign-in could not be loaded. Please try again later.');
    };

    if (window.google?.accounts?.id) {
      renderGoogleButton();
    } else if (script) {
      script.addEventListener('load', handleLoad);
      script.addEventListener('error', handleError);
    } else {
      script = document.createElement('script');
      script.src = GOOGLE_SCRIPT_URL;
      script.async = true;
      script.defer = true;
      script.addEventListener('load', handleLoad);
      script.addEventListener('error', handleError);
      document.head.appendChild(script);
    }

    return () => {
      active = false;
      script?.removeEventListener('load', handleLoad);
      script?.removeEventListener('error', handleError);
    };
  }, [clientId]);

  if (!clientId) {
    return (
      <p className="text-center text-xs text-slate-500">
        Google sign-in is unavailable until this site is configured with a Google OAuth client ID.
      </p>
    );
  }

  return (
    <div className="flex min-h-10 flex-col items-center justify-center gap-2">
      {scriptError && <p role="alert" className="text-center text-sm text-red-600">{scriptError}</p>}
      <div ref={containerRef} aria-disabled={disabled} className={disabled ? 'pointer-events-none opacity-60' : ''} />
    </div>
  );
}
