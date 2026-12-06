const blockedPaths = new Set([
  '/login',
  '/register',
  '/forgotpassword',
  '/resetpassword',
  '/otpverify',
  '/confirmaccount',
  '/completeprofile',
]);

export function getSafeReturnUrl(value) {
  if (
    typeof value !== 'string'
    || !value.startsWith('/')
    || value.startsWith('//')
    || value.includes('\\')
    || /[\u0000-\u001f]/.test(value)
  ) return null;

  try {
    const url = new URL(value, 'https://return.invalid');
    const path = url.pathname.replace(/\/+$/, '').toLowerCase() || '/';
    if (
      url.origin !== 'https://return.invalid'
      || blockedPaths.has(path)
      || path === '/api'
      || path.startsWith('/api/')
    ) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

export function withReturnUrl(pageUrl, returnUrl) {
  const safeReturnUrl = getSafeReturnUrl(returnUrl);
  return safeReturnUrl
    ? `${pageUrl}${pageUrl.includes('?') ? '&' : '?'}return_url=${encodeURIComponent(safeReturnUrl)}`
    : pageUrl;
}

export function getBrowserReturnUrl(value, origin = window.location.origin) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin) return null;
    return getSafeReturnUrl(`${url.pathname}${url.search}${url.hash}`);
  } catch {
    return null;
  }
}
