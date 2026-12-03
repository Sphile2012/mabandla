import { Router } from 'express';
import { supabase } from '../lib/supabase.js';
import { authenticate } from '../middleware/auth.js';
import { AuthenticatedRequest } from '../types/index.js';
import { AppError } from '../middleware/errorHandler.js';
import { assertMatchAlertId, getMatchAlerts } from '../utils/jobMatching.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { data, error } = await supabase.from('notifications').select('*').eq('user_id', req.user!.id).order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ success: true, data: data || [] });
  } catch (error) { next(error); }
});

router.get('/matches', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = await getMatchAlerts(req.user!.id);
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

router.patch('/matches/:id/read', async (req: AuthenticatedRequest, res, next) => {
  try {
    assertMatchAlertId(req.params.id);
    const { data, error } = await supabase.from('match_alerts')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('user_id', req.user!.id)
      .select('*')
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new AppError(404, 'Match alert not found');
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

router.post('/matches/read-all', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { error } = await supabase.from('match_alerts')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('user_id', req.user!.id)
      .eq('is_read', false);
    if (error) throw error;
    res.json({ success: true });
  } catch (error) { next(error); }
});

router.patch('/:id/read', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { data, error } = await supabase.from('notifications').update({ is_read: true, read_at: new Date().toISOString() })
      .eq('id', req.params.id).eq('user_id', req.user!.id).select('*').single();
    if (error) throw error;
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

router.post('/read-all', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { error } = await supabase.from('notifications').update({ is_read: true, read_at: new Date().toISOString() })
      .eq('user_id', req.user!.id).eq('is_read', false);
    if (error) throw error;
    res.json({ success: true });
  } catch (error) { next(error); }
});

export default router;
