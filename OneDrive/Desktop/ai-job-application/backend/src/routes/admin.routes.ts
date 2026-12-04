import { Router } from 'express';
import { supabase } from '../lib/supabase.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();
router.use(authenticate, authorize('admin'));

router.get('/analytics', async (_req, res, next) => {
  try {
    const [users, employers, pendingEmployers, jobs, pendingJobs, reports, openReports, applications, payments] = await Promise.all([
      supabase.from('users').select('id', { count: 'exact', head: true }),
      supabase.from('employer_profiles').select('id', { count: 'exact', head: true }),
      supabase.from('employer_profiles').select('id', { count: 'exact', head: true }).eq('verification_status', 'pending'),
      supabase.from('job_listings').select('id', { count: 'exact', head: true }),
      supabase.from('job_listings').select('id', { count: 'exact', head: true }).eq('is_active', true).eq('is_verified', false),
      supabase.from('scam_reports').select('id', { count: 'exact', head: true }),
      supabase.from('scam_reports').select('id', { count: 'exact', head: true }).in('status', ['open', 'reviewing']),
      supabase.from('applications').select('id', { count: 'exact', head: true }),
      supabase.from('payments').select('amount, status')
    ]);
    if (users.error) throw users.error;
    if (employers.error) throw employers.error;
    if (pendingEmployers.error) throw pendingEmployers.error;
    if (jobs.error) throw jobs.error;
    if (pendingJobs.error) throw pendingJobs.error;
    if (reports.error) throw reports.error;
    if (openReports.error) throw openReports.error;
    if (applications.error) throw applications.error;
    if (payments.error) throw payments.error;
    const activeSubscribers = await supabase.from('users')
      .select('id', { count: 'exact', head: true })
      .eq('subscription_status', 'active');
    if (activeSubscribers.error) throw activeSubscribers.error;
    const completePayments = (payments.data || []).filter(payment => payment.status === 'complete');
    res.json({
      success: true,
      data: {
        totalUsers: users.count || 0,
        activeSubscribers: activeSubscribers.count || 0,
        employers: employers.count || 0,
        pendingEmployers: pendingEmployers.count || 0,
        jobs: jobs.count || 0,
        pendingJobs: pendingJobs.count || 0,
        scamReports: reports.count || 0,
        openReports: openReports.count || 0,
        applications: applications.count || 0,
        monthlyRecurringRevenue: completePayments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
      }
    });
  } catch (error) { next(error); }
});

router.get('/users', async (_req, res, next) => {
  try {
    const { data, error } = await supabase.from('users')
      .select('id, email, full_name, role, is_active, account_type, subscription_status, created_at')
      .order('created_at', { ascending: false })
      .limit(250);
    if (error) throw error;
    res.json({ success: true, data: data || [] });
  } catch (error) { next(error); }
});

router.get('/employers', async (_req, res, next) => {
  try {
    const { data, error } = await supabase.from('employer_profiles')
      .select('id, user_id, company_name, company_registration, website, country, province, city, postal_code, verification_status, verification_notes, created_at')
      .order('created_at', { ascending: false })
      .limit(250);
    if (error) throw error;
    res.json({ success: true, data: data || [] });
  } catch (error) { next(error); }
});

router.patch('/employers/:id', async (req, res, next) => {
  try {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(req.params.id)) {
      throw new AppError(400, 'A valid employer profile is required.');
    }
    const { verification_status: status, verification_notes: notes } = req.body || {};
    if (!['pending', 'verified', 'rejected'].includes(status)) {
      throw new AppError(400, 'Choose a valid employer verification status.');
    }
    if (notes !== undefined && (typeof notes !== 'string' || notes.length > 2000)) {
      throw new AppError(400, 'Verification notes must be 2,000 characters or fewer.');
    }
    const { data, error } = await supabase.from('employer_profiles')
      .update({
        verification_status: status,
        verification_notes: typeof notes === 'string' && notes.trim() ? notes.trim() : null
      })
      .eq('id', req.params.id)
      .select('id, user_id, company_name, verification_status, verification_notes')
      .single();
    if (error) throw error;
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

router.get('/jobs', async (_req, res, next) => {
  try {
    const { data, error } = await supabase.from('job_listings')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(250);
    if (error) throw error;
    res.json({ success: true, data: data || [] });
  } catch (error) { next(error); }
});

router.patch('/jobs/:id', async (req, res, next) => {
  try {
    const { is_verified, is_active } = req.body || {};
    if (is_verified !== undefined && typeof is_verified !== 'boolean') throw new AppError(400, 'is_verified must be boolean.');
    if (is_active !== undefined && typeof is_active !== 'boolean') throw new AppError(400, 'is_active must be boolean.');
    const update: Record<string, unknown> = {};
    if (is_verified !== undefined) update.is_verified = is_verified;
    if (is_active !== undefined) update.is_active = is_active;
    if (!Object.keys(update).length) throw new AppError(400, 'No valid vacancy update supplied.');
    const { data, error } = await supabase.from('job_listings').update(update).eq('id', req.params.id).select('*').single();
    if (error) throw error;
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

router.get('/reports', async (_req, res, next) => {
  try {
    const { data, error } = await supabase.from('scam_reports')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(250);
    if (error) throw error;
    res.json({ success: true, data: data || [] });
  } catch (error) { next(error); }
});

router.patch('/reports/:id', async (req, res, next) => {
  try {
    const status = req.body?.status;
    if (!['open', 'reviewing', 'resolved', 'dismissed'].includes(status)) throw new AppError(400, 'Invalid report status.');
    const { data, error } = await supabase.from('scam_reports')
      .update({ status, admin_notes: typeof req.body?.admin_notes === 'string' ? req.body.admin_notes : null })
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) throw error;
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

export default router;
