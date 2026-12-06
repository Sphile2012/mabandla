import { Router } from 'express';
import { supabase } from '../lib/supabase.js';
import { authenticate } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { assertApplicationSubscription } from '../middleware/subscription.js';
import type { ApplicationStatus, AuthenticatedRequest } from '../types/index.js';

const router = Router();
router.use(authenticate);

const applicationStatuses: ApplicationStatus[] = [
  'saved',
  'preparing',
  'awaiting_approval',
  'submitted',
  'assessment',
  'interview',
  'offer',
  'rejected',
  'withdrawn',
  'closed'
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function requiredText(value: unknown, field: string, limit = 200): string {
  if (typeof value !== 'string' || !value.trim()) throw new AppError(400, `${field} is required.`);
  return value.trim().slice(0, limit);
}

function optionalText(value: unknown, field: string, limit = 2000): string | null {
  if (value === undefined) return null;
  if (value === null || value === '') return null;
  if (typeof value !== 'string') throw new AppError(400, `${field} must be text.`);
  return value.trim().slice(0, limit) || null;
}

function validStatus(value: unknown): value is ApplicationStatus {
  return typeof value === 'string' && applicationStatuses.includes(value as ApplicationStatus);
}

function needsApplicationSubscription(status: ApplicationStatus, body: Record<string, unknown>): boolean {
  return ['preparing', 'awaiting_approval', 'submitted'].includes(status)
    || ['tailored_cv_suggestions', 'cover_letter_draft', 'application_answers']
      .some(field => {
        const value = body[field];
        if (value === undefined || value === null) return false;
        if (typeof value === 'string') return Boolean(value.trim());
        if (typeof value === 'object') return Object.keys(value).length > 0;
        return true;
      });
}

function optionalDate(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) {
    throw new AppError(400, 'Follow-up date must use YYYY-MM-DD format.');
  }
  return value;
}

function optionalHttpUrl(value: unknown): string | null {
  const raw = optionalText(value, 'Source URL', 1000);
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new AppError(400, 'Source URL must be a valid HTTP or HTTPS address.');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new AppError(400, 'Source URL must use HTTP or HTTPS.');
  }
  return url.toString();
}

router.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    let query = supabase.from('applications')
      .select('*, job_listings(*)')
      .eq('user_id', req.user!.id)
      .order('updated_at', { ascending: false });
    if (req.query.status) {
      const status = String(req.query.status);
      if (!validStatus(status)) throw new AppError(400, 'Invalid application status.');
      query = query.eq('status', status);
    }
    const { data, error } = await query;
    if (error) throw error;
    res.json({ success: true, data: data || [] });
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = isRecord(req.body) ? req.body : {};
    const status = body.status === undefined ? 'saved' : body.status;
    if (!validStatus(status)) throw new AppError(400, 'Choose a valid application status.');
    if (needsApplicationSubscription(status, body)) {
      await assertApplicationSubscription(req.user!.id);
    }
    const row = {
      user_id: req.user!.id,
      job_listing_id: typeof body.job_listing_id === 'string' && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(body.job_listing_id)
        ? body.job_listing_id
        : null,
      company_name: requiredText(body.company_name, 'Company', 200),
      job_title: requiredText(body.job_title, 'Job title', 200),
      source_url: optionalHttpUrl(body.source_url),
      status,
      application_reference: optionalText(body.application_reference, 'Application reference', 200),
      notes: optionalText(body.notes, 'Notes'),
      follow_up_date: optionalDate(body.follow_up_date),
      tailored_cv_suggestions: isRecord(body.tailored_cv_suggestions) ? body.tailored_cv_suggestions : null,
      cover_letter_draft: optionalText(body.cover_letter_draft, 'Cover letter', 20000),
      application_answers: isRecord(body.application_answers) ? body.application_answers : null,
      supporting_documents: Array.isArray(body.supporting_documents)
        ? body.supporting_documents.filter((value): value is string =>
          typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(value)).slice(0, 20)
        : [],
      interview_dates: Array.isArray(body.interview_dates) ? body.interview_dates : [],
      submitted_at: status === 'submitted' ? new Date().toISOString() : null,
      last_updated_at: new Date().toISOString()
    };
    const { data, error } = await supabase.from('applications')
      .insert(row)
      .select('*, job_listings(*)')
      .single();
    if (error) throw error;
    res.status(201).json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(req.params.id)) {
      throw new AppError(400, 'Invalid application id.');
    }
    const body = isRecord(req.body) ? req.body : {};
    const allowedKeys = [
      'status', 'application_reference', 'notes', 'follow_up_date',
      'tailored_cv_suggestions', 'cover_letter_draft', 'application_answers',
      'supporting_documents', 'interview_dates', 'company_name', 'job_title', 'source_url'
    ];
    const providedKeys = Object.keys(body).filter(key => allowedKeys.includes(key));
    if (providedKeys.length === 0) throw new AppError(400, 'Provide a status or tracking detail to update.');

    const { data: existing, error: existingError } = await supabase.from('applications')
      .select('id, submitted_at')
      .eq('id', req.params.id)
      .eq('user_id', req.user!.id)
      .maybeSingle();
    if (existingError) throw existingError;
    if (!existing) throw new AppError(404, 'Application not found.');
    const targetStatus = body.status === undefined ? 'saved' : body.status;
    if (!validStatus(targetStatus)) {
      throw new AppError(400, 'Choose a valid application status.');
    }
    if (needsApplicationSubscription(targetStatus, body)) {
      await assertApplicationSubscription(req.user!.id);
    }

    const updates: Record<string, unknown> = {
      last_updated_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    if (Object.prototype.hasOwnProperty.call(body, 'status')) {
      if (!validStatus(body.status)) throw new AppError(400, 'Choose a valid application status.');
      updates.status = body.status;
      if (body.status === 'submitted' && !existing.submitted_at) {
        updates.submitted_at = new Date().toISOString();
      }
    }
    if (Object.prototype.hasOwnProperty.call(body, 'application_reference')) {
      updates.application_reference = optionalText(body.application_reference, 'Application reference', 200);
    }
    if (Object.prototype.hasOwnProperty.call(body, 'notes')) {
      updates.notes = optionalText(body.notes, 'Notes');
    }
    if (Object.prototype.hasOwnProperty.call(body, 'follow_up_date')) {
      updates.follow_up_date = optionalDate(body.follow_up_date);
    }
    if (Object.prototype.hasOwnProperty.call(body, 'tailored_cv_suggestions')) {
      updates.tailored_cv_suggestions = isRecord(body.tailored_cv_suggestions) ? body.tailored_cv_suggestions : null;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'cover_letter_draft')) {
      updates.cover_letter_draft = optionalText(body.cover_letter_draft, 'Cover letter', 20000);
    }
    if (Object.prototype.hasOwnProperty.call(body, 'application_answers')) {
      updates.application_answers = isRecord(body.application_answers) ? body.application_answers : null;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'supporting_documents')) {
      if (!Array.isArray(body.supporting_documents) || body.supporting_documents.some(value => typeof value !== 'string')) {
        throw new AppError(400, 'Supporting documents must be document ids.');
      }
      updates.supporting_documents = body.supporting_documents.slice(0, 20);
    }
    if (Object.prototype.hasOwnProperty.call(body, 'interview_dates')) {
      if (!Array.isArray(body.interview_dates)) throw new AppError(400, 'Interview dates must be a list.');
      updates.interview_dates = body.interview_dates.slice(0, 50);
    }
    if (Object.prototype.hasOwnProperty.call(body, 'company_name')) {
      updates.company_name = requiredText(body.company_name, 'Company', 200);
    }
    if (Object.prototype.hasOwnProperty.call(body, 'job_title')) {
      updates.job_title = requiredText(body.job_title, 'Job title', 200);
    }
    if (Object.prototype.hasOwnProperty.call(body, 'source_url')) {
      updates.source_url = optionalHttpUrl(body.source_url);
    }

    const { data, error } = await supabase.from('applications').update(updates)
      .eq('id', req.params.id)
      .eq('user_id', req.user!.id)
      .select('*, job_listings(*)')
      .single();
    if (error) throw error;
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(req.params.id)) {
      throw new AppError(400, 'Invalid application id.');
    }
    const { data, error } = await supabase.from('applications')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.user!.id)
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new AppError(404, 'Application not found.');
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

export default router;
