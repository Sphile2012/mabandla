import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import * as authService from '../services/authService';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const res = await authService.forgotPassword(email);
      setMessage(res.message || 'If an account exists for that email, a password reset link has been sent.');
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || 'Unable to send reset email right now.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-wrap">
      <div className="card stack" style={{ width: '100%', maxWidth: 480 }}>
        <h1>Reset your password or PIN</h1>
        <p className="muted">Enter your account email and we’ll send a secure link to reset your password or 6-digit PIN if an account exists.</p>
        <form className="stack" onSubmit={onSubmit}>
          {error && <div className="error">{error}</div>}
          {message && <div className="success">{message}</div>}
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <button type="submit" disabled={loading}>{loading ? 'Sending...' : 'Send recovery link'}</button>
        </form>
        <div className="row">
          <Link to="/login">Back to login</Link>
          <Link to="/register">Create account</Link>
        </div>
      </div>
    </div>
  );
}
