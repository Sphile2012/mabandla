import { Navigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';

export default function OTPVerify() {
  const email = new URLSearchParams(window.location.search).get('email') || '';

  return (
    <Navigate
      to={createPageUrl('Login')}
      replace
      state={{
        confirmationEmail: email,
        confirmationMessage: 'Account confirmation uses a secure email link. Request a fresh link below if you cannot find the original.',
      }}
    />
  );
}