import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { createPageUrl, getPendingFeatureUrl } from '@/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, ArrowRight, AlertCircle, CheckCircle } from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';
import { toast } from 'sonner';
import { getApiBaseUrl, parseJsonBody } from '@/api/client';
import { SECURITY_QUESTIONS } from '@/lib/securityQuestions';
import { setToken } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { getSafeReturnUrl, withReturnUrl } from '@/lib/returnUrl';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setAuthenticatedUser } = useAuth();
  const returnUrl = getSafeReturnUrl(new URLSearchParams(location.search).get('return_url')) || getPendingFeatureUrl();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [method, setMethod] = useState('email');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [securityQuestions, setSecurityQuestions] = useState([
    { question: '', answer: '' },
    { question: '', answer: '' },
  ]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    setLoading(true);
    try {
      const emailAddress = email.trim().toLowerCase();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(emailAddress)) throw new Error('Please enter a valid email address.');

      let endpoint = '/auth/forgot-password';
      let body = { email: emailAddress, return_url: returnUrl };
      if (method === 'questions') {
        if (securityQuestions.some(({ question, answer }) => !question || answer.trim().length < 3)
          || securityQuestions[0].question === securityQuestions[1].question) {
          throw new Error('Choose two different questions and enter both answers.');
        }
        endpoint = '/auth/reset-with-security-questions';
        body = { email: emailAddress, security_questions: securityQuestions, return_url: returnUrl };
      } else if (method === 'previous') {
        if (!currentPassword) throw new Error('Enter the previous password you remember.');
        if (newPassword.length < 8 || newPassword.length > 128) {
          throw new Error('Your new password must be between 8 and 128 characters.');
        }
        if (newPassword !== confirmPassword) throw new Error('The new passwords do not match.');
        endpoint = '/auth/reset-with-current-password';
        body = { email: emailAddress, current_password: currentPassword, new_password: newPassword };
      }

      const res = await fetch(`${getApiBaseUrl()}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await parseJsonBody(res);

      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }

      setSuccess(true);
      setSuccessMessage(method === 'previous'
        ? 'Your password was reset. Sign in with your new password.'
        : 'If an account exists and the details are correct, password reset instructions have been emailed. Use the link or code to set a new password.');
      if (method === 'previous') {
        setToken(null);
        setAuthenticatedUser(null);
      }
      toast.success(method === 'previous'
        ? 'Password reset successfully.'
        : 'If an account exists and the details are correct, reset instructions have been emailed.');
    } catch (err) {
      console.error('Forgot password error:', err);
      if (err.name === 'TypeError') {
        setError('Network error — please check your connection and try again.');
      } else if (err.message?.includes('fetch')) {
        setError('Unable to connect to server. Please ensure the backend is running on port 3001.');
      } else {
        setError(err.message || 'Could not reset the password. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const updateSecurityQuestion = (index, key, value) => {
    setSecurityQuestions((questions) => questions.map((question, currentIndex) => (
      currentIndex === index ? { ...question, [key]: value } : question
    )));
  };

  const inputClass = "h-12 w-full rounded-xl border border-white/10 bg-white/[0.06] pl-10 pr-4 text-sm text-white placeholder:text-slate-500 outline-none transition-all hover:border-white/20 focus:border-violet-500";

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10 bg-[linear-gradient(135deg,#050818 0%,#0a0f2e 50%,#0d0520 100%)]">

      {/* Glow */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[700px] h-[700px] rounded-full bg-[radial-gradient(circle,rgba(124,58,237,0.15) 0%,transparent 70%)] blur-[40px]" />
      </div>

      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}
        className="w-full max-w-md relative z-10">

        {/* Logo */}
        <div className="text-center mb-8">
          <Link to={createPageUrl('Home')}>
            <BrandLogo className="mx-auto mb-4 h-14 sm:h-16 w-auto max-w-full" />
          </Link>
          <h1 className="text-3xl font-bold text-white mb-1">Reset Password</h1>
          <p className="text-slate-400 text-sm">Choose the safest recovery method available to you</p>
        </div>

        {/* Card */}
        <div className="rounded-2xl p-6 md:p-8 border border-white/10 bg-[rgba(255,255,255,0.04)] backdrop-blur-[20px]">

          {/* Error/Success Messages */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -8, height: 0 }}
                animate={{ opacity: 1, y: 0, height: 'auto' }}
                exit={{ opacity: 0, y: -8, height: 0 }}
                className="mb-5 overflow-hidden">
                <div className="flex items-start gap-2.5 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl px-4 py-3 text-sm">
                  <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {success && (
              <motion.div
                initial={{ opacity: 0, y: -8, height: 0 }}
                animate={{ opacity: 1, y: 0, height: 'auto' }}
                exit={{ opacity: 0, y: -8, height: 0 }}
                className="mb-5 overflow-hidden">
                <div className="flex items-start gap-2.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-xl px-4 py-3 text-sm">
                  <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <div>
                    <div className="font-medium">Check your email</div>
                    <div className="text-xs mt-1 opacity-90">
                      If an account exists and the details are correct, password reset instructions have been emailed.
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {!success ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-3 gap-2" role="group" aria-label="Password recovery method">
                {[
                  ['email', 'Email link'],
                  ['previous', 'Old password'],
                  ['questions', 'Security questions'],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={method === value}
                    onClick={() => { setMethod(value); setError(''); setSuccess(false); }}
                    className={`rounded-lg border px-2 py-2 text-xs font-medium sm:text-sm ${method === value ? 'border-violet-400 bg-violet-500/15 text-white' : 'border-white/10 text-slate-400 hover:text-white'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Email */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
                  <input
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoFocus
                    autoComplete="email"
                    className={`${inputClass} pl-4`}
                  />
                </div>
              </div>

              {method === 'previous' && (
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-300">Previous password</label>
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                    required
                    maxLength={128}
                    className={inputClass}
                  />
                </div>
              )}

              {method === 'questions' && (
                <div className="space-y-4">
                  <p className="text-xs text-slate-400">Choose the same questions you selected when you created your account. If the answers match, a reset link and code will be sent to your email. You still need access to that email to change your password.</p>
                  {securityQuestions.map((securityQuestion, index) => (
                    <div key={index} className="space-y-2">
                      <label htmlFor={`recovery-question-${index}`} className="block text-sm font-medium text-slate-300">
                        Security question {index + 1}
                      </label>
                      <select
                        id={`recovery-question-${index}`}
                        value={securityQuestion.question}
                        onChange={(event) => updateSecurityQuestion(index, 'question', event.target.value)}
                        required
                        className="h-12 w-full rounded-xl border border-white/10 bg-slate-900 px-3 text-sm text-white"
                      >
                        <option value="">Choose a question</option>
                        {SECURITY_QUESTIONS.map(({ id, label }) => (
                          <option key={id} value={id} disabled={securityQuestions.some((item, currentIndex) => currentIndex !== index && item.question === id)}>
                            {label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        autoComplete="off"
                        placeholder="Your answer"
                        value={securityQuestion.answer}
                        onChange={(event) => updateSecurityQuestion(index, 'answer', event.target.value)}
                        minLength={3}
                        maxLength={100}
                        required
                        className={inputClass}
                      />
                    </div>
                  ))}
                </div>
              )}

              {method === 'previous' && (
                <>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-300">New password</label>
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      minLength={8}
                      maxLength={128}
                      required
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-300">Confirm new password</label>
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      minLength={8}
                      maxLength={128}
                      required
                      className={inputClass}
                    />
                  </div>
                </>
              )}

              {/* Submit */}
              <button type="submit" disabled={loading}
                className="w-full h-12 rounded-xl font-semibold text-white flex items-center justify-center gap-2 mt-2 transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 disabled:pointer-events-none bg-[linear-gradient(135deg,#7c3aed,#2563eb)] shadow-[0_4px_20px_rgba(124,58,237,0.4)]">
                {loading ? (
                  <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Sending...</>
                ) : (
                  <>{method === 'email' ? 'Send Reset Link' : method === 'questions' ? 'Verify Answers & Email Reset' : 'Reset Password'} <ArrowRight className="w-4 h-4" /></>
                )}
              </button>
            </form>
          ) : (
            <div className="text-center space-y-4">
              <p className="text-slate-300 text-sm">
                {successMessage}
              </p>
              {method !== 'previous' ? (
                <button
                  onClick={() => navigate(withReturnUrl(`${createPageUrl('ResetPassword')}?email=${encodeURIComponent(email.trim().toLowerCase())}`, returnUrl), { state: { email: email.trim().toLowerCase() } })}
                  className="w-full h-12 rounded-xl font-semibold text-white flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5 active:translate-y-0 bg-[linear-gradient(135deg,#7c3aed,#2563eb)] shadow-[0_4px_20px_rgba(124,58,237,0.4)]">
                  Enter Reset Code <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <Link to={withReturnUrl(createPageUrl('Login'), returnUrl)} className="flex h-12 w-full items-center justify-center rounded-xl bg-[linear-gradient(135deg,#7c3aed,#2563eb)] font-semibold text-white">
                  Go to Sign In
                </Link>
              )}
            </div>
          )}

          <div className="flex items-center gap-3 my-5">
            <div className="flex-1 h-px bg-white/8" />
            <span className="text-xs text-slate-600">remember password?</span>
            <div className="flex-1 h-px bg-white/8" />
          </div>

          <Link to={withReturnUrl(createPageUrl('Login'), returnUrl)}
            className="block w-full h-12 rounded-xl border border-white/10 bg-[rgba(255,255,255,0.04)] text-center text-sm font-semibold leading-[3rem] text-slate-300 transition-all hover:border-white/20 hover:text-white">
            Back to Sign In
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
