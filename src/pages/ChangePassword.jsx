import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { prince } from '@/api/princeClient';
import { useAuth } from '@/lib/AuthContext';
import { createPageUrl } from '@/utils';

export default function ChangePassword() {
  const { logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (newPassword.length < 8 || newPassword.length > 128) {
      setError('Your new password must be between 8 and 128 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.');
      return;
    }

    setIsSaving(true);
    try {
      await prince.auth.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      logout('/Login');
    } catch (requestError) {
      setError(requestError.message || 'Could not change your password. Please try again.');
      setIsSaving(false);
    }
  };

  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-[#080d1a] px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-6 text-white shadow-xl md:p-8">
        <div className="mb-6 text-center">
          <Lock className="mx-auto mb-3 h-8 w-8 text-violet-400" />
          <h1 className="text-2xl font-bold">Change password</h1>
          <p className="mt-2 text-sm text-slate-300">Confirm your current password, then choose a new one.</p>
        </div>
        {error && <p role="alert" className="mb-4 rounded-lg border border-red-400/30 bg-red-950/40 p-3 text-sm text-red-200">{error}</p>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="current-password">Current password</Label>
            <Input
              id="current-password"
              type="password"
              autoComplete="current-password"
              minLength={8}
              maxLength={128}
              required
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              className="mt-1.5 bg-white text-slate-900"
            />
          </div>
          <div>
            <Label htmlFor="new-password">New password</Label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              className="mt-1.5 bg-white text-slate-900"
            />
          </div>
          <div>
            <Label htmlFor="confirm-password">Confirm new password</Label>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="mt-1.5 bg-white text-slate-900"
            />
          </div>
          <Button type="submit" className="w-full" disabled={isSaving}>
            {isSaving ? 'Updating…' : 'Update password'}
          </Button>
        </form>
        <div className="mt-5 text-center">
          <Link to={createPageUrl('Profile')} className="text-sm text-violet-300 underline underline-offset-2">Back to Profile</Link>
        </div>
      </section>
    </main>
  );
}
