import { Navigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';

export default function OTPVerify() {
  return <Navigate to={createPageUrl('Login')} replace />;
}