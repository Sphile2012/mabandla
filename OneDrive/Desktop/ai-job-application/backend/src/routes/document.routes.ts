import { Router } from 'express';
import multer from 'multer';
import { randomUUID } from 'crypto';
import { authenticate } from '../middleware/auth.js';
import { AuthenticatedRequest } from '../types/index.js';
import { supabase } from '../lib/supabase.js';
import { AppError } from '../middleware/errorHandler.js';
import { extractDocumentData } from '../utils/documentExtraction.js';
import { extractCvWithAi } from '../utils/aiCvExtraction.js';
import type { ExtractedCVData, ProfileDetails } from '../types/index.js';

const router = Router();

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function cleanText(value: unknown, limit = 1000): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, limit) : undefined;
}

function cleanStringArray(value: unknown): string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) return [];
  return value.map((item) => (item as string).trim().slice(0, 300)).filter(Boolean).slice(0, 50);
}

function normalizeExtractedData(value: unknown): ExtractedCVData {
  if (!isRecord(value)) throw new AppError(400, 'Extracted CV details must be an object');
  const personal = isRecord(value.personalInfo) ? value.personalInfo : {};
  const workExperience = Array.isArray(value.workExperience) ? value.workExperience.filter(isRecord).slice(0, 30).map((entry) => ({
    jobTitle: cleanText(entry.jobTitle, 200) || '',
    companyName: cleanText(entry.companyName, 200) || '',
    startDate: cleanText(entry.startDate, 80) || '',
    isCurrent: entry.isCurrent === true,
    ...(cleanText(entry.endDate, 80) ? { endDate: cleanText(entry.endDate, 80) } : {}),
    ...(cleanText(entry.location, 200) ? { location: cleanText(entry.location, 200) } : {}),
    ...(cleanText(entry.description, 1200) ? { description: cleanText(entry.description, 1200) } : {}),
    achievements: cleanStringArray(entry.achievements).slice(0, 20)
  })) : [];
  const education = Array.isArray(value.education) ? value.education.filter(isRecord).slice(0, 30).map((entry) => ({
    institutionName: cleanText(entry.institutionName, 200) || '',
    degreeType: cleanText(entry.degreeType, 200) || '',
    fieldOfStudy: cleanText(entry.fieldOfStudy, 200) || '',
    ...(cleanText(entry.location, 200) ? { location: cleanText(entry.location, 200) } : {}),
    ...(cleanText(entry.startDate, 80) ? { startDate: cleanText(entry.startDate, 80) } : {}),
    ...(cleanText(entry.endDate, 80) ? { endDate: cleanText(entry.endDate, 80) } : {}),
    ...(cleanText(entry.grade, 80) ? { grade: cleanText(entry.grade, 80) } : {})
  })) : [];

  return {
    personalInfo: {
      ...(cleanText(personal.fullName, 160) ? { fullName: cleanText(personal.fullName, 160) } : {}),
      ...(cleanText(personal.email, 254) ? { email: cleanText(personal.email, 254) } : {}),
      ...(cleanText(personal.phone, 80) ? { phone: cleanText(personal.phone, 80) } : {}),
      ...(cleanText(personal.location, 200) ? { location: cleanText(personal.location, 200) } : {}),
      ...(cleanText(personal.country, 100) ? { country: cleanText(personal.country, 100) } : {}),
      ...(cleanText(personal.province, 100) ? { province: cleanText(personal.province, 100) } : {}),
      ...(cleanText(personal.city, 100) ? { city: cleanText(personal.city, 100) } : {}),
      ...(cleanText(personal.postalCode, 20) ? { postalCode: cleanText(personal.postalCode, 20) } : {}),
      ...(cleanText(personal.linkedIn, 500) ? { linkedIn: cleanText(personal.linkedIn, 500) } : {}),
      ...(cleanText(personal.portfolio, 500) ? { portfolio: cleanText(personal.portfolio, 500) } : {})
    },
    ...(cleanText(value.summary, 2000) ? { summary: cleanText(value.summary, 2000) } : {}),
    workExperience,
    education,
    skills: cleanStringArray(value.skills),
    qualifications: cleanStringArray(value.qualifications),
    certifications: cleanStringArray(value.certifications),
    languages: cleanStringArray(value.languages)
  };
}

async function populateProfileFromConfirmedCv(userId: string, data: ExtractedCVData): Promise<void> {
  const { data: profile, error: profileError } = await supabase.from('job_seeker_profiles')
    .select('profile_details')
    .eq('user_id', userId)
    .maybeSingle();
  if (profileError) throw new AppError(500, `Could not load profile for CV import: ${profileError.message}`);

  const current = isRecord(profile?.profile_details) ? profile.profile_details : {};
  const details: ProfileDetails = { ...current } as ProfileDetails;
  const fillText = (key: 'location' | 'country' | 'province' | 'city' | 'postalCode' | 'linkedIn' | 'portfolio' | 'summary', value: string | undefined) => {
    if (!cleanText(current[key]) && value) details[key] = value;
  };
  fillText('location', data.personalInfo?.location);
  fillText('country', data.personalInfo?.country);
  fillText('province', data.personalInfo?.province);
  fillText('city', data.personalInfo?.city);
  fillText('postalCode', data.personalInfo?.postalCode);
  fillText('linkedIn', data.personalInfo?.linkedIn);
  fillText('portfolio', data.personalInfo?.portfolio);
  fillText('summary', data.summary);
  if (!Array.isArray(current.workExperience) || current.workExperience.length === 0) details.workExperience = data.workExperience || [];
  if (!Array.isArray(current.education) || current.education.length === 0) details.education = data.education || [];
  if (!Array.isArray(current.skills) || current.skills.length === 0) details.skills = data.skills || [];
  if (!Array.isArray(current.qualifications) || current.qualifications.length === 0) details.qualifications = data.qualifications || [];
  if (!Array.isArray(current.certifications) || current.certifications.length === 0) details.certifications = data.certifications || [];

  const { error: saveProfileError } = await supabase.from('job_seeker_profiles')
    .upsert({ user_id: userId, profile_details: details }, { onConflict: 'user_id' });
  if (saveProfileError) throw new AppError(500, `Could not populate profile from CV: ${saveProfileError.message}`);

  const { data: user, error: userError } = await supabase.from('users')
    .select('full_name, phone_number')
    .eq('id', userId)
    .single();
  if (userError) throw new AppError(500, `Could not load personal profile fields: ${userError.message}`);
  const userUpdates: Record<string, string> = {};
  if (!user.full_name && data.personalInfo?.fullName) userUpdates.full_name = data.personalInfo.fullName;
  if (!user.phone_number && data.personalInfo?.phone) userUpdates.phone_number = data.personalInfo.phone;
  if (Object.keys(userUpdates).length > 0) {
    const { error: updateUserError } = await supabase.from('users').update(userUpdates).eq('id', userId);
    if (updateUserError) throw new AppError(500, `Could not populate personal details from CV: ${updateUserError.message}`);
  }
}
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = new Set([
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/jpeg',
      'image/png'
    ]);
    if (!allowed.has(file.mimetype)) {
      cb(new AppError(400, 'Unsupported document type'));
      return;
    }
    cb(null, true);
  }
});

router.use(authenticate);

router.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .eq('user_id', req.user!.id)
      .order('uploaded_at', { ascending: false });
    if (error) throw error;
    res.json({ success: true, data: data || [] });
  } catch (error) {
    next(error);
  }
});

router.post('/', upload.single('file'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.file) throw new AppError(400, 'A document file is required');

    const documentType = String(req.body.documentType || 'other');
    const allowedTypes = new Set(['cv', 'certificate', 'transcript', 'license', 'portfolio', 'reference', 'cover_letter', 'other']);
    if (!allowedTypes.has(documentType)) throw new AppError(400, 'Invalid document type');
    const aiConsent = req.body.consentAiProcessing === 'true';
    const extraction = documentType === 'cover_letter'
      ? { data: {}, text: '', error: null }
      : await extractDocumentData(req.file.buffer, req.file.mimetype);
    const extractedData = documentType === 'cover_letter'
      ? {}
      : normalizeExtractedData(aiConsent && extraction.text
        ? await extractCvWithAi(extraction.text)
        : extraction.data);

    const bucket = documentType === 'cv' ? 'cvs' : 'documents';
    const extension = req.file.originalname.includes('.') ? req.file.originalname.split('.').pop() : 'bin';
    const storagePath = `${req.user!.id}/${documentType}/${randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(storagePath, req.file.buffer, { contentType: req.file.mimetype, upsert: false });
    if (uploadError) throw uploadError;

    if (documentType === 'cv') {
      await supabase.from('documents').update({ is_primary: false })
        .eq('user_id', req.user!.id).eq('document_type', 'cv');
    }

    const { data, error } = await supabase.from('documents').insert({
      user_id: req.user!.id,
      document_type: documentType,
      file_name: req.file.originalname,
      file_size: req.file.size,
      file_type: req.file.mimetype,
      storage_path: storagePath,
      title: req.body.title?.trim() || null,
      description: req.body.description?.trim() || null,
      is_primary: documentType === 'cv',
      is_verified: false,
      extraction_confirmed: false,
      extraction_status: extraction.error ? 'failed' : 'completed',
      extracted_data: extractedData,
      extraction_error: extraction.error
    }).select('*').single();

    if (error) {
      await supabase.storage.from(bucket).remove([storagePath]);
      throw error;
    }
    res.status(201).json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id/extraction', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { extractedData, confirmed } = req.body;
    if (!isRecord(extractedData) || typeof confirmed !== 'boolean') {
      throw new AppError(400, 'Extracted details and a confirmation choice are required');
    }
    const cleanedData = normalizeExtractedData(extractedData);

    const { data, error } = await supabase.from('documents').update({
      extracted_data: cleanedData,
      extraction_confirmed: confirmed
    }).eq('id', req.params.id)
      .eq('user_id', req.user!.id)
      .select('*')
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new AppError(404, 'Document not found');
    if (confirmed) await populateProfileFromConfirmedCv(req.user!.id, cleanedData);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id/primary', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { data: document, error: findError } = await supabase
      .from('documents').select('id, document_type')
      .eq('id', req.params.id).eq('user_id', req.user!.id).single();
    if (findError || !document) throw new AppError(404, 'Document not found');
    if (document.document_type !== 'cv') throw new AppError(400, 'Only CV documents can be primary');

    await supabase.from('documents').update({ is_primary: false })
      .eq('user_id', req.user!.id).eq('document_type', 'cv');
    const { data, error } = await supabase.from('documents').update({ is_primary: true })
      .eq('id', document.id).eq('user_id', req.user!.id).select('*').single();
    if (error) throw error;
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.get('/:id/download', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { data: document, error } = await supabase
      .from('documents').select('document_type, storage_path')
      .eq('id', req.params.id).eq('user_id', req.user!.id).single();
    if (error || !document) throw new AppError(404, 'Document not found');
    const bucket = document.document_type === 'cv' ? 'cvs' : 'documents';
    const { data: signed, error: signedError } = await supabase.storage
      .from(bucket).createSignedUrl(document.storage_path, 300);
    if (signedError || !signed?.signedUrl) throw signedError || new AppError(500, 'Could not create download link');
    res.json({ success: true, data: { url: signed.signedUrl } });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { data: document, error } = await supabase
      .from('documents').select('document_type, storage_path')
      .eq('id', req.params.id).eq('user_id', req.user!.id).single();
    if (error || !document) throw new AppError(404, 'Document not found');

    const bucket = document.document_type === 'cv' ? 'cvs' : 'documents';
    const { error: storageError } = await supabase.storage.from(bucket).remove([document.storage_path]);
    if (storageError) throw storageError;
    const { error: deleteError } = await supabase.from('documents').delete()
      .eq('id', req.params.id).eq('user_id', req.user!.id);
    if (deleteError) throw deleteError;
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

export default router;
