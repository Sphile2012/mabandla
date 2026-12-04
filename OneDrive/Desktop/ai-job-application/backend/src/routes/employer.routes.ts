import { Router } from 'express';
import { supabase } from '../lib/supabase.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import type { AuthenticatedRequest } from '../types/index.js';

const router = Router();
router.use(authenticate, authorize('employer', 'admin'));

function isSafeHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

router.get('/profile', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { data, error } = await supabase.from('employer_profiles')
      .select('*')
      .eq('user_id', req.user!.id)
      .maybeSingle();
    if (error) throw error;
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

router.put('/profile', async (req: AuthenticatedRequest, res, next) => {
  try {
    const companyName = typeof req.body?.company_name === 'string' ? req.body.company_name.trim() : '';
    if (companyName.length < 2 || companyName.length > 200) throw new AppError(400, 'Company name must be between 2 and 200 characters.');
    const website = typeof req.body?.website === 'string' ? req.body.website.trim() : '';
    if (website && !isSafeHttpsUrl(website)) throw new AppError(400, 'Company website must be a valid HTTPS URL.');
    const payload = {
      user_id: req.user!.id,
      company_name: companyName,
      company_registration: typeof req.body?.company_registration === 'string' ? req.body.company_registration.trim().slice(0, 100) : null,
      website: website || null,
      country: typeof req.body?.country === 'string' ? req.body.country.trim() : null,
      province: typeof req.body?.province === 'string' ? req.body.province.trim() : null,
      city: typeof req.body?.city === 'string' ? req.body.city.trim() : null,
      postal_code: typeof req.body?.postal_code === 'string' ? req.body.postal_code.trim() : null,
      verification_status: 'pending',
      verification_notes: null
    };
    const { data, error } = await supabase.from('employer_profiles')
      .upsert(payload, { onConflict: 'user_id' })
      .select('*')
      .single();
    if (error) throw error;
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

router.get('/vacancies', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { data: profile, error: profileError } = await supabase.from('employer_profiles')
      .select('company_name')
      .eq('user_id', req.user!.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile) return res.json({ success: true, data: [] });
    const { data, error } = await supabase.from('job_listings')
      .select('*')
      .eq('employer_user_id', req.user!.id)
      .order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ success: true, data: data || [] });
  } catch (error) { next(error); }
});

router.post('/vacancies', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { data: profile, error: profileError } = await supabase.from('employer_profiles')
      .select('company_name, verification_status')
      .eq('user_id', req.user!.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile) throw new AppError(400, 'Complete and save your company profile first.');
    if (profile.verification_status !== 'verified') throw new AppError(403, 'The company must be verified before publishing vacancies.');
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    if (!title || title.length > 200 || !description || description.length > 20000) {
      throw new AppError(400, 'Title (up to 200 characters) and description (up to 20,000 characters) are required.');
    }
    const sourceUrl = typeof req.body?.source_url === 'string' ? req.body.source_url.trim() : '';
    if (!isSafeHttpsUrl(sourceUrl)) throw new AppError(400, 'A valid HTTPS application or careers URL is required.');
    const { data, error } = await supabase.from('job_listings').insert({
      employer_user_id: req.user!.id,
      title,
      company_name: profile.company_name,
      description,
      location: typeof req.body?.location === 'string' ? req.body.location.trim() : null,
      country: typeof req.body?.country === 'string' ? req.body.country.trim() : null,
      province: typeof req.body?.province === 'string' ? req.body.province.trim() : null,
      city: typeof req.body?.city === 'string' ? req.body.city.trim() : null,
      postal_code: typeof req.body?.postal_code === 'string' ? req.body.postal_code.trim() : null,
      work_arrangement: typeof req.body?.work_arrangement === 'string' ? req.body.work_arrangement : null,
      employment_type: typeof req.body?.employment_type === 'string' ? req.body.employment_type : null,
      closing_date: typeof req.body?.closing_date === 'string' && req.body.closing_date ? req.body.closing_date : null,
      source_name: profile.company_name,
      source_url: sourceUrl,
      is_active: true,
      is_verified: true
    }).select('*').single();
    if (error) throw error;
    res.status(201).json({ success: true, data });
  } catch (error) { next(error); }
});

export default router;
