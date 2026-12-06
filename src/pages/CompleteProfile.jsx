import React, { useState, useEffect } from 'react';
import { prince } from '@/api/princeClient';
import { useLocation, useNavigate } from 'react-router-dom';
import { consumePendingFeatureUrl, createPageUrl } from '@/utils';
import { getSafeReturnUrl, withReturnUrl } from '@/lib/returnUrl';
import { motion } from 'framer-motion';
import { CheckCircle, ArrowRight, Sparkles, Building2, Shield } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { useAuth } from '@/lib/AuthContext';

const grades = ['Grade 10', 'Grade 11', 'Grade 12'];
const banks = ['FNB', 'Standard Bank', 'ABSA', 'Nedbank', 'Capitec', 'African Bank', 'Discovery Bank', 'TymeBank', 'Investec'];

export default function CompleteProfile() {
  const { user, isLoadingAuth, setAuthenticatedUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({ phone_number: '', grade: '', bank_name: '', account_holder: '', account_number: '', account_type: '' });
  const navigate = useNavigate();
  const location = useLocation();
  const returnUrl = getSafeReturnUrl(new URLSearchParams(location.search).get('return_url'));

  useEffect(() => {
    if (isLoadingAuth) return;
    if (!user) {
      navigate(withReturnUrl(createPageUrl('Login'), returnUrl), { replace: true });
      return;
    }

    const now = new Date();
    const hasActiveTrial = user.trial_end_date && new Date(user.trial_end_date) > now;
    const hasActiveSub = user.subscription_active && user.subscription_end_date && new Date(user.subscription_end_date) > now;
    if (hasActiveTrial || hasActiveSub) {
      const pendingUrl = consumePendingFeatureUrl();
      navigate(returnUrl || pendingUrl || createPageUrl('Home'), { replace: true });
      return;
    }

    const pending = sessionStorage.getItem('pendingRegistration');
    if (pending) {
      try {
        const details = JSON.parse(pending);
        setFormData((prev) => ({
          ...prev,
          phone_number: details.phone_number || '',
          grade: details.grade || '',
          bank_name: details.bank_name || '',
          account_holder: details.account_holder || '',
          account_number: details.account_number || '',
          account_type: details.account_type || '',
        }));
        sessionStorage.removeItem('pendingRegistration');
      } catch { /* Ignore malformed local registration details. */ }
    }
  }, [isLoadingAuth, navigate, returnUrl, user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.grade) { toast.error('Please select your grade'); return; }
    setLoading(true);
    try {
      const updatedUser = await prince.auth.startTrial({
        phone_number: formData.phone_number,
        grade: formData.grade,
        ...(formData.bank_name && { bank_name: formData.bank_name }),
        ...(formData.account_holder && { account_holder: formData.account_holder }),
        ...(formData.account_number && { account_number: formData.account_number }),
        ...(formData.account_type && { account_type: formData.account_type }),
      });
      setAuthenticatedUser(updatedUser);
      toast.success('🎉 Welcome! Your 3-day free trial has started!');
      const pendingUrl = consumePendingFeatureUrl();
      navigate(returnUrl || pendingUrl || createPageUrl('Home'));
    } catch (err) {
      toast.error('Failed to set up trial: ' + err.message);
      setLoading(false);
    }
  };

  if (isLoadingAuth || !user) return (
    <div className="min-h-screen flex items-center justify-center bg-[#080d1a]">
      <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="min-h-screen bg-[#080d1a]">
      {/* Hero */}
      <div className="relative overflow-hidden py-14 px-4 text-center bg-[linear-gradient(135deg,#0f0a2e,#1a0a3e,#0a1628)]">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(124,58,237,0.3)_0%,transparent_70%)]" />
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="relative max-w-xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold mb-5 uppercase tracking-widest bg-[rgba(124,58,237,0.2)] border border-[rgba(124,58,237,0.4)] text-[#a78bfa]">
            <Sparkles className="w-3.5 h-3.5" /> Start Your Free Trial
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-3 [font-family:'Sora',sans-serif]">
            Welcome, {user.full_name}! 👋
          </h1>
          <p className="text-slate-300">Get <span className="text-amber-300 font-semibold">3 days of Standard lessons</span> for your selected grade</p>
        </motion.div>
      </div>

      {/* Form */}
      <div className="max-w-xl mx-auto px-4 py-10">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
          className="rounded-2xl p-6 md:p-8 border border-white/10 bg-[rgba(255,255,255,0.04)]">

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email (readonly) */}
            <div>
              <Label className="text-slate-300">Email Address</Label>
              <Input value={user.email} disabled className="mt-1.5 opacity-60" />
            </div>

            {/* Phone */}
            <div>
              <Label className="text-slate-300">Phone Number</Label>
              <Input
                type="tel"
                value={formData.phone_number}
                onChange={e => setFormData(p => ({ ...p, phone_number: e.target.value }))}
                placeholder="e.g. 0812345678"
                className="mt-1.5"
              />
            </div>

            {/* Grade */}
            <div>
              <Label className="text-slate-300">Grade Level *</Label>
              <Select value={formData.grade} onValueChange={v => setFormData(p => ({ ...p, grade: v }))}>
                <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select your grade" /></SelectTrigger>
                <SelectContent>{grades.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}</SelectContent>
              </Select>
            </div>

            {/* Banking (optional) */}
            <div className="rounded-xl p-4 border border-white/8 bg-[rgba(255,255,255,0.03)]">
              <div className="flex items-center gap-2 mb-3">
                <Building2 className="w-4 h-4 text-violet-400" />
                <span className="text-sm font-semibold text-white">Banking Details <span className="text-slate-500 font-normal">(optional)</span></span>
              </div>
              <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/20 rounded-lg p-2.5 mb-3">
                <Shield className="w-3.5 h-3.5 text-amber-400 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-amber-300">Securely stored — only used for refunds. You can add this later in Profile.</p>
              </div>
              <div className="space-y-3">
                <Select value={formData.bank_name} onValueChange={v => setFormData(p => ({ ...p, bank_name: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select bank" /></SelectTrigger>
                  <SelectContent>{banks.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
                </Select>
                <Input value={formData.account_holder} onChange={e => setFormData(p => ({ ...p, account_holder: e.target.value }))} placeholder="Account holder name" />
                <div className="grid grid-cols-2 gap-3">
                  <Input value={formData.account_number} onChange={e => setFormData(p => ({ ...p, account_number: e.target.value }))} placeholder="Account number" />
                  <Select value={formData.account_type} onValueChange={v => setFormData(p => ({ ...p, account_type: v }))}>
                    <SelectTrigger><SelectValue placeholder="Type" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Cheque">Cheque</SelectItem>
                      <SelectItem value="Savings">Savings</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* Trial benefits */}
            <div className="rounded-xl p-4 border border-violet-500/20 bg-[rgba(124,58,237,0.08)]">
              <h3 className="text-sm font-semibold text-white mb-2 flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-violet-400" /> Your 3-Day Free Trial Includes:
              </h3>
              <ul className="space-y-1.5">
                {['All Standard lessons for your selected grade', 'Comment & ask questions on videos', 'Save your favourite lessons', 'No credit card required'].map(f => (
                  <li key={f} className="flex items-center gap-2 text-xs text-slate-300">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />{f}
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-xl font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-50 disabled:pointer-events-none transition-all hover:-translate-y-0.5 bg-[linear-gradient(135deg,#7c3aed,#2563eb)] shadow-[0_8px_24px_rgba(124,58,237,0.4)]"
            >
              {loading ? (
                <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Setting up trial...</>
              ) : (
                <>Start My Free Trial <ArrowRight className="w-4 h-4" /></>
              )}
            </button>
          </form>
        </motion.div>
      </div>
    </div>
  );
}
