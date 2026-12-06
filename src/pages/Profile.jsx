import { useState, useEffect, useRef } from 'react';
import { prince } from '@/api/princeClient';
import { motion } from 'framer-motion';
import { User, Building2, Save, CheckCircle, Shield, LogOut, CreditCard, Award, Flame, TrendingUp, Lock, Palette } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { getUserBadges, getXPToNextLevel } from '@/lib/gamification';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/AuthContext';
import ProfilePhotoField from '@/components/ProfilePhotoField';

const banks = ['FNB', 'Standard Bank', 'ABSA', 'Nedbank', 'Capitec', 'African Bank', 'Discovery Bank', 'TymeBank', 'Investec'];
const grades = ['Grade 10', 'Grade 11', 'Grade 12'];

// Reusable dark section card — plain function, no forwardRef needed
function Section({ sectionRef = null, icon, title, desc, children }) {
  return (
    <div ref={sectionRef} className="rounded-2xl p-5 border border-white/8 bg-white/[0.04]">
      <div className="flex items-center gap-2 mb-1">
        {icon}
        <h3 className="font-semibold text-white text-sm">{title}</h3>
      </div>
      <p className="text-xs text-slate-500 mb-4">{desc}</p>
      {children}
    </div>
  );
}

export default function Profile() {
  const { user, setAuthenticatedUser, logout } = useAuth();
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const bankingRef = useRef(null);

  const [formData, setFormData] = useState({
    full_name: '', phone_number: '', grade: '',
    bank_name: '', account_holder: '', account_number: '', account_type: '',
  });

  useEffect(() => {
    if (window.location.hash === '#banking') {
      setTimeout(() => bankingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 400);
    }
    if (!user) return;
    setFormData({
      full_name: user.full_name || '',
      phone_number: user.phone_number || '',
      grade: user.grade || '',
      bank_name: user.bank_name || '',
      account_holder: user.account_holder || '',
      account_number: user.account_number || '',
      account_type: user.account_type || '',
    });
  }, [user]);

  const set = field => e => setFormData(p => ({ ...p, [field]: e.target.value }));
  const setS = field => v => setFormData(p => ({ ...p, [field]: v }));

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.full_name.trim()) { toast.error('Full name is required'); return; }
    setLoading(true); setSaved(false);
    try {
      const updated = await prince.auth.updateMe(formData);
      setAuthenticatedUser(updated);
      setSaved(true);
      toast.success('Profile updated!');
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      toast.error('Failed to save: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoUpload = async (slot, file) => {
    const { file_url } = await prince.integrations.Profile.UploadPhoto({ file, slot });
    const updated = await prince.auth.updateMe({ [slot]: file_url });
    setAuthenticatedUser(updated);
    if (slot === 'app_wallpaper_url') {
      localStorage.setItem('app-wallpaper', 'custom');
      window.dispatchEvent(new Event('app-wallpaper-change'));
    }
    toast.success('Photo updated!');
  };

  const handlePhotoRemove = async (slot) => {
    const updated = await prince.auth.updateMe({ [slot]: null });
    setAuthenticatedUser(updated);
    if (slot === 'app_wallpaper_url' && localStorage.getItem('app-wallpaper') === 'custom') {
      localStorage.setItem('app-wallpaper', 'aurora');
      window.dispatchEvent(new Event('app-wallpaper-change'));
    }
    toast.success('Photo removed.');
  };

  const handleLogout = () => {
    logout('/');
  };

  const { data: badges = [] } = useQuery({
    queryKey: ['user-badges', user?.email],
    queryFn: () => getUserBadges(user.email),
    enabled: !!user?.email,
  });

  if (!user) return (
    <div className="min-h-screen flex items-center justify-center bg-[#080d1a]">
      <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  const initials = user.full_name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?';
  const now = new Date();
  const trialActive = user.trial_end_date && new Date(user.trial_end_date) > now;
  const subActive = user.subscription_active && user.subscription_end_date && new Date(user.subscription_end_date) > now;

  const xpToNextLevel = getXPToNextLevel(user?.xp || 0);

  return (
    <div className="min-h-screen pb-12 bg-[#080d1a]">
      {/* Header */}
      <div className="relative overflow-hidden py-12 px-4">
        {user.profile_cover_url ? (
          <img src={user.profile_cover_url} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 bg-[linear-gradient(135deg,#0f0a2e,#1a0a3e,#0a1628)]" />
        )}
        <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(8,13,26,0.88),rgba(15,10,46,0.68),rgba(8,13,26,0.82))]" />
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="relative max-w-3xl mx-auto text-center">
          <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 text-white text-2xl font-bold bg-[linear-gradient(135deg,#7c3aed,#2563eb)] shadow-[0_8px_24px_rgba(124,58,237,0.4)]">
            {user.avatar_url
              ? <img src={user.avatar_url} alt={`${user.full_name}'s profile`} className="h-full w-full rounded-full object-cover" />
              : initials}
          </div>
          <h1 className="text-2xl font-bold text-white mb-1">{user.full_name}</h1>
          <p className="text-slate-400 text-sm mb-3">{user.email}</p>
          <div className="flex items-center justify-center gap-2 flex-wrap mb-4">
            {user.grade && <Badge variant="outline" className="bg-white/10 text-slate-200 border-white/15">{user.grade}</Badge>}
            {trialActive && <Badge variant="warning" className="">Trial Active</Badge>}
            {subActive && <Badge variant="success" className="">{user.subscription_tier} · Active</Badge>}
            {!trialActive && !subActive && user.subscription_tier && <Badge variant="destructive" className="">Subscription Expired</Badge>}
          </div>

          {/* XP and Stats */}
          <div className="flex items-center justify-center gap-6 mb-4">
            <div className="text-center">
              <div className="flex items-center gap-1 justify-center text-violet-400">
                <TrendingUp className="w-4 h-4" />
                <span className="text-2xl font-bold">{user.xp || 0}</span>
              </div>
              <p className="text-xs text-slate-500">Total XP</p>
            </div>
            <div className="text-center">
              <div className="flex items-center gap-1 justify-center text-cyan-400">
                <Award className="w-4 h-4" />
                <span className="text-2xl font-bold">Level {user.level || 1}</span>
              </div>
              <p className="text-xs text-slate-500">{xpToNextLevel} XP to next</p>
            </div>
            <div className="text-center">
              <div className="flex items-center gap-1 justify-center text-orange-400">
                <Flame className="w-4 h-4" />
                <span className="text-2xl font-bold">{user.current_streak || 0}</span>
              </div>
              <p className="text-xs text-slate-500">Day Streak</p>
            </div>
          </div>

          {/* Badges */}
          {badges.length > 0 && (
            <div className="flex items-center justify-center gap-2 flex-wrap">
              {badges.slice(0, 6).map(badge => (
                <div key={badge.id} className="w-10 h-10 rounded-full flex items-center justify-center bg-violet-500/20 border border-violet-500/30" title={badge.name}>
                  <Award className="w-5 h-5 text-violet-300" />
                </div>
              ))}
              {badges.length > 6 && (
                <div className="w-10 h-10 rounded-full flex items-center justify-center bg-white/10 border border-white/20">
                  <span className="text-sm text-slate-400">+{badges.length - 6}</span>
                </div>
              )}
            </div>
          )}
        </motion.div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-8">
        <form onSubmit={handleSave} className="space-y-5">

          <Section icon={<Palette className="w-4 h-4 text-violet-400" />} title="Photos & Wallpaper" desc="Personalize your profile and the app. You can upload a photo or take one with your camera.">
            <div className="grid gap-6 md:grid-cols-2">
              <ProfilePhotoField label="Profile photo" slot="avatar_url" value={user.avatar_url} onUpload={handlePhotoUpload} onRemove={handlePhotoRemove} shape="avatar" />
              <ProfilePhotoField label="Profile cover" slot="profile_cover_url" value={user.profile_cover_url} onUpload={handlePhotoUpload} onRemove={handlePhotoRemove} />
              <ProfilePhotoField label="App wallpaper" slot="app_wallpaper_url" value={user.app_wallpaper_url} onUpload={handlePhotoUpload} onRemove={handlePhotoRemove} />
            </div>
          </Section>

          {/* Personal Info */}
          <Section icon={<User className="w-4 h-4 text-violet-400" />} title="Personal Information" desc="Your account details">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className="text-slate-300">Full Name *</Label>
                <Input value={formData.full_name} onChange={set('full_name')} placeholder="Your full name" className="mt-1.5" required />
              </div>
              <div>
                <Label className="text-slate-300">Email Address</Label>
                <Input value={user.email} disabled className="mt-1.5 opacity-50" />
              </div>
              <div>
                <Label className="text-slate-300">Phone Number</Label>
                <Input type="tel" value={formData.phone_number} onChange={set('phone_number')} placeholder="e.g. 0812345678" className="mt-1.5" />
              </div>
              <div>
                <Label className="text-slate-300">Grade Level</Label>
                <Select value={formData.grade} onValueChange={setS('grade')}>
                  <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select grade" /></SelectTrigger>
                  <SelectContent>{grades.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
          </Section>

          {/* Banking */}
          <Section sectionRef={bankingRef} icon={<Building2 className="w-4 h-4 text-violet-400" />} title="Banking Details" desc="Used for refunds only">
            <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 mb-4">
              <Shield className="w-3.5 h-3.5 text-amber-400 mt-0.5 flex-shrink-0" />
              <p className="text-xs text-amber-300">Securely stored and only used for refunds. Never shared with third parties.</p>
            </div>
            <div className="space-y-4">
              <div>
                <Label className="text-slate-300">Bank Name</Label>
                <Select value={formData.bank_name} onValueChange={setS('bank_name')}>
                  <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select your bank" /></SelectTrigger>
                  <SelectContent>{banks.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-slate-300">Account Holder Name</Label>
                <Input value={formData.account_holder} onChange={set('account_holder')} placeholder="Full name as per bank account" className="mt-1.5" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-slate-300">Account Number</Label>
                  <Input value={formData.account_number} onChange={set('account_number')} placeholder="Account number" className="mt-1.5" />
                </div>
                <div>
                  <Label className="text-slate-300">Account Type</Label>
                  <Select value={formData.account_type} onValueChange={setS('account_type')}>
                    <SelectTrigger className="mt-1.5"><SelectValue placeholder="Type" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Cheque">Cheque</SelectItem>
                      <SelectItem value="Savings">Savings</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          </Section>

          {/* Subscription */}
          <Section icon={<CreditCard className="w-4 h-4 text-violet-400" />} title="Subscription" desc="Your current plan">
            {trialActive ? (
              <div className="flex items-center justify-between p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
                <div>
                  <p className="text-white font-semibold">Free Trial</p>
                  <p className="text-amber-300 text-sm">Expires {new Date(user.trial_end_date).toLocaleDateString()}</p>
                </div>
                <Link to={createPageUrl('Pricing')}>
                  <button type="button" className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[linear-gradient(135deg,#7c3aed,#2563eb)]">
                    Subscribe
                  </button>
                </Link>
              </div>
            ) : subActive ? (
              <div className="flex items-center justify-between p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                <div>
                  <p className="text-white font-semibold">{user.subscription_tier} Plan</p>
                  <p className="text-emerald-300 text-sm">Valid until {new Date(user.subscription_end_date).toLocaleDateString()}</p>
                </div>
                <Badge variant="success" className="">Active</Badge>
              </div>
            ) : (
              <div className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/10">
                <div>
                  <p className="text-white font-semibold">No Active Plan</p>
                  <p className="text-slate-400 text-sm">Subscribe to access all lessons</p>
                </div>
                <Link to={createPageUrl('Pricing')}>
                  <button type="button" className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[linear-gradient(135deg,#7c3aed,#2563eb)]">
                    View Plans
                  </button>
                </Link>
              </div>
            )}
          </Section>

          {/* Save */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 h-11 rounded-xl font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-50 transition-all hover:-translate-y-0.5 bg-[linear-gradient(135deg,#7c3aed,#2563eb)] shadow-[0_4px_16px_rgba(124,58,237,0.35)]"
            >
              {loading ? (
                <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Saving...</>
              ) : saved ? (
                <><CheckCircle className="w-4 h-4" /> Saved!</>
              ) : (
                <><Save className="w-4 h-4" /> Save Changes</>
              )}
            </button>
            <Link to={createPageUrl('ChangePassword')}>
              <button
                type="button"
                className="h-11 px-6 rounded-xl font-semibold text-violet-400 border border-violet-500/30 hover:bg-violet-500/10 transition-all flex items-center gap-2"
              >
                <Lock className="w-4 h-4" /> Change Password
              </button>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="h-11 px-6 rounded-xl font-semibold text-red-400 border border-red-500/30 hover:bg-red-500/10 transition-all flex items-center gap-2"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
