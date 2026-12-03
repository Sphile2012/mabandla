import { Router, Request, Response } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import { authenticate } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';
import { supabase } from '../lib/supabase.js';
import { AppError } from '../middleware/errorHandler.js';
import type { AuthenticatedRequest } from '../types/index.js';
import {
  register,
  login,
  logout,
  me,
  forgotPassword,
  resetPassword,
  resendConfirmation,
  oauthGoogle
} from '../controllers/auth.controller.js';

const router = Router();

router.post('/register', authRateLimiter, asyncHandler(register));
router.post('/login', authRateLimiter, asyncHandler(login));
router.post('/logout', authenticate, asyncHandler(logout));
router.get('/me', authenticate, asyncHandler(me));
router.post('/forgot-password', authRateLimiter, asyncHandler(forgotPassword));
router.post('/reset-password', authRateLimiter, asyncHandler(resetPassword));
router.post('/resend-confirmation', authRateLimiter, asyncHandler(resendConfirmation));
router.post('/oauth/google', authRateLimiter, asyncHandler(oauthGoogle));
router.post('/oauth', authRateLimiter, asyncHandler(oauthGoogle));
router.delete('/account', authenticate, asyncHandler(async (req: Request, res: Response) => {
  const authenticated = req as AuthenticatedRequest;
  const userId = authenticated.user?.id;
  if (!userId) throw new AppError(401, 'Authentication required');

  const { data: documents } = await supabase
    .from('documents')
    .select('storage_path')
    .eq('user_id', userId);
  const storagePaths = (documents || [])
    .map(document => document.storage_path)
    .filter((path): path is string => typeof path === 'string');
  if (storagePaths.length) {
    await supabase.storage.from('documents').remove(storagePaths);
  }

  const tables = ['match_alerts', 'applications', 'documents', 'notifications', 'job_seeker_profiles'];
  for (const table of tables) {
    const { error } = await supabase.from(table).delete().eq('user_id', userId);
    if (error) throw error;
  }
  const { error: deleteUserError } = await supabase.auth.admin.deleteUser(userId);
  if (deleteUserError) throw deleteUserError;

  res.json({ success: true, message: 'Account deleted successfully.' });
}));

export default router;
