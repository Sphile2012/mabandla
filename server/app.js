/**
 * Prince Math Academy — Netlify Serverless API
 * All backend logic lives here, deployed as a single Netlify Function.
 *
 * Routes:
 *   GET  /api/auth/me
 *   PATCH /api/auth/me
 *   GET  /api/entities/:entity
 *   GET  /api/entities/:entity/:id
 *   POST /api/entities/:entity
 *   PATCH /api/entities/:entity/:id
 *   DELETE /api/entities/:entity/:id
 *   POST /api/functions/createPayFastPayment
 *   POST /api/functions/trackVideoView
 *   POST /api/functions/getAdminStats
 *   POST /api/functions/sendNewVideoNotifications
 *   POST /api/functions/validateVideoUpload
 *   POST /api/payfast-checkout
 *   POST /api/payfast-webhook
 *   POST /api/upload
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';
import { Readable } from 'node:stream';
import { isIP } from 'node:net';
import nodemailer from 'nodemailer';
import { createClient } from '@supabase/supabase-js';
import { createDailyChallenge, isCorrectDailyAnswer } from './dailyChallenge.js';
import {
  createMonthlySubscriptionFields,
  createPayfastCheckoutHtml,
  generatePayfastCheckoutSignature,
  generatePayfastSignature,
  pfEncode,
} from './payfast.js';
import { canReadUserRecord, redactCommentRecord, redactStudyGroupRecord } from './entityPrivacy.js';
import { getUploadValidationError } from './uploadRules.js';
import { isOwnedProfilePhotoUrl, PROFILE_PHOTO_FIELDS } from './profilePhotoRules.js';
import { getSafeReturnUrl } from '../src/lib/returnUrl.js';
import { canWatchVideo as userHasVideoAccess } from '../src/lib/access.js';
import { normalizeSecurityAnswer, SECURITY_QUESTIONS } from '../src/lib/securityQuestions.js';

// ─── Supabase client ──────────────────────────────────────────────────────────
const requiredConfigErrors = [];
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const JWT_SECRET = process.env.JWT_SECRET;
const isPayfastSandbox = () => process.env.PAYFAST_SANDBOX === 'true';
const getPayfastCredentials = () => isPayfastSandbox()
  ? {
    merchantId: process.env.PAYFAST_SANDBOX_MERCHANT_ID,
    merchantKey: process.env.PAYFAST_SANDBOX_MERCHANT_KEY,
    passphrase: process.env.PAYFAST_SANDBOX_PASSPHRASE,
  }
  : {
    merchantId: process.env.PAYFAST_MERCHANT_ID,
    merchantKey: process.env.PAYFAST_MERCHANT_KEY,
    passphrase: process.env.PAYFAST_PASSPHRASE,
  };
const payfastHost = () => (isPayfastSandbox() ? 'https://sandbox.payfast.co.za' : 'https://www.payfast.co.za');
let supabase = null;

if (!supabaseUrl || !supabaseServiceKey) {
  requiredConfigErrors.push('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured.');
} else {
  try {
    supabase = createClient(supabaseUrl, supabaseServiceKey);
  } catch {
    requiredConfigErrors.push('Supabase configuration is invalid.');
  }
}

if (!JWT_SECRET || JWT_SECRET.length < 32 || JWT_SECRET.startsWith('change-me')) {
  requiredConfigErrors.push('JWT_SECRET must be set to a private value of at least 32 characters.');
}

// ─── Express app ──────────────────────────────────────────────────────────────
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }));

const defaultOrigins = [
  'https://princemath.co.za',
  'https://www.princemath.co.za',
];
const allowedOrigins = new Set([
  ...defaultOrigins,
  process.env.APP_ORIGIN,
  process.env.URL,
  process.env.DEPLOY_PRIME_URL,
  process.env.DEPLOY_URL,
  'http://localhost:5000',
  'http://127.0.0.1:5000',
  'http://localhost:8888',
].filter(Boolean).map((o) => o.replace(/\/$/, '')));

function isAllowedOrigin(origin) {
  if (!origin) return true;
  const normalized = origin.replace(/\/$/, '');
  if (allowedOrigins.has(normalized)) return true;
  try {
    const { hostname, protocol } = new URL(normalized);
    if (protocol === 'https:' && hostname.endsWith('.netlify.app')) return true;
  } catch {
    return false;
  }
  return false;
}

app.use(cors({
  origin: (origin, cb) => cb(null, isAllowedOrigin(origin)),
  credentials: true,
}));

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

const limiter = (windowMs, max, message) => rateLimit({
  windowMs,
  max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: message },
  keyGenerator: (req) => {
    const clientIp = req.ip || req.get('x-nf-client-connection-ip');
    return clientIp && isIP(clientIp) ? ipKeyGenerator(clientIp) : 'ip:unknown';
  },
});

app.use('/api', limiter(60_000, 300, 'Too many requests. Please slow down.'));
app.use('/api/auth/login', limiter(15 * 60_000, 10, 'Too many login attempts. Try again in 15 minutes.'));
app.use('/api/auth/register', limiter(60 * 60_000, 10, 'Too many sign-ups from this network. Try again later.'));
app.use(['/api/auth/forgot-password', '/api/auth/verify-otp', '/api/auth/reset-password',
  '/api/auth/confirm-email', '/api/auth/resend-confirmation'],
  limiter(15 * 60_000, 10, 'Too many reset attempts. Try again in 15 minutes.'));
app.use(['/api/auth/reset-with-current-password', '/api/auth/reset-with-security-questions',
  '/api/auth/reset-password-link', '/api/auth/change-password'],
  limiter(15 * 60_000, 10, 'Too many password attempts. Try again in 15 minutes.'));
app.use('/api/functions/downloadNotes', limiter(60_000, 10, 'Too many download requests. Please wait.'));
app.use('/api/functions/trackVideoView', limiter(60_000, 30, 'Too many video view requests. Please wait.'));
app.use('/api/functions/chatAssistant', limiter(60_000, 12, 'Too many assistant requests. Please wait.'));

app.get('/api/health', async (_req, res) => {
  const { merchantId, merchantKey, passphrase } = getPayfastCredentials();
  const paymentConfiguration = merchantId && merchantKey && passphrase && getAppOrigin()
    ? 'configured'
    : 'not_configured';
  const emailConfiguration = process.env.SMTP_USER && process.env.SMTP_PASS
    && getAppOrigin()
    ? 'configured'
    : 'not_configured';
  const assistantConfiguration = process.env.AI_API_KEY ? 'configured' : 'not_configured';

  if (requiredConfigErrors.length) {
    return res.status(503).json({
      status: 'not_ready',
      database: 'not_configured',
      payments: paymentConfiguration,
      email: emailConfiguration,
      assistant: assistantConfiguration,
      errors: requiredConfigErrors,
    });
  }

  try {
    const { error } = await supabase.from('users')
      .select('id')
      .limit(1);
    if (error) {
      console.error('Database health check failed:', error.message);
      return res.status(503).json({
        status: 'not_ready',
        database: 'unavailable',
        payments: paymentConfiguration,
        email: emailConfiguration,
        assistant: assistantConfiguration,
        errors: ['The database connection could not be verified.'],
      });
    }

    const { error: recoverySchemaError } = await supabase.from('users')
      .select('password_reset_token_hash,password_reset_expires,security_question_1,security_answer_1_hash,security_question_2,security_answer_2_hash')
      .limit(1);
    return res.json({
      status: 'ok',
      database: 'connected',
      payments: paymentConfiguration,
      email: emailConfiguration,
      assistant: assistantConfiguration,
      password_recovery: recoverySchemaError ? 'schema_not_ready' : 'configured',
    });
  } catch (error) {
    console.error('Database health check failed:', error.message);
    return res.status(503).json({
      status: 'not_ready',
      database: 'unavailable',
      payments: paymentConfiguration,
      email: emailConfiguration,
      assistant: assistantConfiguration,
      errors: ['The database connection could not be verified.'],
    });
  }
});

app.use('/api', (_req, res, next) => {
  const publicDailyQuestion = _req.method === 'GET' && _req.path === '/functions/dailyChallenge';
  if (requiredConfigErrors.length && !publicDailyQuestion) {
    return res.status(503).json({
      error: 'Backend not configured',
      message: requiredConfigErrors.join(' '),
    });
  }
  next();
});

// ─── Auth helpers ─────────────────────────────────────────────────────────────
async function authenticatePrivateEntityRead(req, res, next) {
  if (['User', 'UserBadge', 'Favorite', 'XPEvent', 'Notification', 'Message', 'VideoProgress', 'Feedback',
    'ForumPost', 'ForumReply', 'StudyGroup', 'StudyGroupMember'].includes(req.params.entity)) {
    return requireAuth(req, res, next);
  }
  return optionalAuth(req, res, next);
}

function ownsRecord(record, user) {
  return ['user_email', 'author_email', 'sender_email', 'recipient_email', 'creator_email']
    .some((field) => record[field] && record[field] === user.email);
}

const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

function signToken(userId) {
  return jwt.sign({ sub: userId }, JWT_SECRET, { algorithm: 'HS256', expiresIn: '7d' });
}

function getTokenFromReq(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7);
  return null;
}

async function requireAuth(req, res, next) {
  const token = getTokenFromReq(req);
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    const { data: user, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', payload.sub)
      .single();
    if (error || !user) return res.status(401).json({ error: 'User not found' });
    // Sessions issued before the last password reset are no longer valid.
    if (user.password_changed_at && payload.iat * 1000 < new Date(user.password_changed_at).getTime() - 1000) {
      return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

async function optionalAuth(req, res, next) {
  if (!getTokenFromReq(req) || requiredConfigErrors.length) return next();
  return requireAuth(req, res, next);
}

async function requireAdmin(req, res, next) {
  await requireAuth(req, res, async () => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }
    next();
  });
}

const ASSIGNABLE_ROLES = new Set(['student', 'teacher', 'admin']);

app.get('/api/admin/users', requireAdmin, async (_req, res) => {
  const { data, error } = await supabase.from('users')
    .select('id,email,full_name,grade,role,email_verified,subscription_active,xp,level,current_streak,longest_streak,created_at,created_date')
    .order('created_at', { ascending: false })
    .limit(1000);
  if (error) {
    console.error('Admin user list could not be loaded:', error.message);
    return res.status(503).json({ error: 'Could not load user accounts. Please try again later.' });
  }
  res.json((data || []).map((account) => ({
    ...account,
    email_verified: account.email_verified !== false,
  })));
});

app.get('/api/admin/payments', requireAdmin, async (_req, res) => {
  const { data, error } = await supabase.from('payments')
    .select('id,pf_payment_id,m_payment_id,user_id,grade,tier,amount,status,applied_at,created_at')
    .order('created_at', { ascending: false })
    .limit(1000);
  if (error) {
    console.error('Admin payment list could not be loaded:', error.message);
    return res.status(503).json({ error: 'Could not load payment transactions.' });
  }
  res.json(data || []);
});

app.patch('/api/admin/users/:id/role', requireAdmin, async (req, res) => {
  const { role } = req.body;
  if (!ASSIGNABLE_ROLES.has(role)) {
    return res.status(400).json({ error: 'Choose a valid account role.' });
  }
  if (req.params.id === req.user.id && role !== 'admin') {
    return res.status(409).json({ error: 'You cannot remove your own administrator role.' });
  }

  const { data: target, error: lookupError } = await supabase.from('users')
    .select('id,role').eq('id', req.params.id).maybeSingle();
  if (lookupError) {
    console.error('Admin role lookup failed:', lookupError.message);
    return res.status(503).json({ error: 'Could not update this account role. Please try again later.' });
  }
  if (!target) return res.status(404).json({ error: 'Account not found.' });

  if (target.role === 'admin' && role !== 'admin') {
    const { count, error: countError } = await supabase.from('users')
      .select('id', { count: 'exact', head: true }).eq('role', 'admin');
    if (countError) {
      console.error('Admin role count failed:', countError.message);
      return res.status(503).json({ error: 'Could not verify administrator accounts. Please try again later.' });
    }
    if (count <= 1) {
      return res.status(409).json({ error: 'At least one administrator account must remain.' });
    }
  }

  const { data, error } = await supabase.from('users').update({ role })
    .eq('id', target.id)
    .select('id,email,full_name,grade,role,email_verified,created_at,created_date')
    .single();
  if (error) {
    console.error('Admin role update failed:', error.message);
    return res.status(503).json({ error: 'Could not update this account role. Please try again later.' });
  }
  res.json(data ? { ...data, email_verified: data.email_verified !== false } : data);
});

async function ensureAdministratorRemains(targetRole, newRole, res) {
  if (targetRole !== 'admin' || newRole === 'admin') return true;
  const { count, error } = await supabase.from('users')
    .select('id', { count: 'exact', head: true }).eq('role', 'admin');
  if (error) {
    console.error('Admin role count failed:', error.message);
    res.status(503).json({ error: 'Could not verify administrator accounts. Please try again later.' });
    return false;
  }
  if (count <= 1) {
    res.status(409).json({ error: 'At least one administrator account must remain.' });
    return false;
  }
  return true;
}

function safeUser(user) {
  if (!user) return user;
  const safe = { ...user };
  for (const field of [
    'password_hash',
    'email_confirmation_token_hash',
    'email_confirmation_expires',
    'otp_hash',
    'otp_expires',
    'otp_attempts',
    'otp_verified',
    'security_answer_1_hash',
    'security_answer_2_hash',
    'password_reset_token_hash',
    'password_reset_expires',
  ]) delete safe[field];
  for (const [field, folder] of Object.entries(PROFILE_PHOTO_FIELDS)) {
    if (safe[field] && !isOwnedProfilePhotoUrl(safe[field], user.id, folder, supabaseUrl, PUBLIC_BUCKET)) delete safe[field];
  }
  return safe;
}

function validateSecurityQuestions(questions) {
  if (!Array.isArray(questions) || questions.length !== 2) return null;
  const allowedQuestions = new Set(SECURITY_QUESTIONS.map(({ id }) => id));
  const normalized = questions.map((item) => ({
    question: item?.question,
    answer: normalizeSecurityAnswer(item?.answer),
  }));
  if (normalized.some(({ question, answer }) => (
    !allowedQuestions.has(question) || answer.length < 3 || answer.length > 100
  )) || normalized[0].question === normalized[1].question) return null;
  return normalized;
}

async function hashSecurityQuestions(questions) {
  return {
    security_question_1: questions[0].question,
    security_answer_1_hash: await bcrypt.hash(questions[0].answer, 12),
    security_question_2: questions[1].question,
    security_answer_2_hash: await bcrypt.hash(questions[1].answer, 12),
  };
}

// Only these profile fields can be edited by the learner, and only with sane values.
const PROFILE_FIELDS = ['full_name', 'phone_number', 'grade', 'bank_name', 'account_holder', 'account_number', 'account_type'];

function sanitiseProfile(body, userId) {
  const updates = {};
  for (const key of PROFILE_FIELDS) {
    const value = body?.[key];
    if (value === undefined) continue;
    if (value === null || value === '') { updates[key] = key === 'full_name' ? undefined : null; continue; }
    if (typeof value !== 'string' || value.length > 100) return { error: `Invalid value for ${key}.` };
    if (key === 'grade' && !['Grade 10', 'Grade 11', 'Grade 12'].includes(value)) return { error: 'Invalid grade.' };
    if (key === 'phone_number' && !/^[0-9+()\s-]{7,20}$/.test(value)) return { error: 'Invalid phone number.' };
    updates[key] = value.trim();
  }
  for (const [field, folder] of Object.entries(PROFILE_PHOTO_FIELDS)) {
    const value = body?.[field];
    if (value === undefined) continue;
    if (value === null || value === '') {
      updates[field] = null;
      continue;
    }
    if (!isOwnedProfilePhotoUrl(value, userId, folder, supabaseUrl, PUBLIC_BUCKET)) {
      return { error: `Invalid value for ${field}.` };
    }
    updates[field] = value;
  }
  for (const key of Object.keys(updates)) if (updates[key] === undefined) delete updates[key];
  return { updates };
}

// Columns that must never be used to filter or sort (they would act as an oracle on private data).
const HIDDEN_COLUMNS = new Set([
  'password_hash',
  'email_confirmation_token_hash',
  'email_confirmation_expires',
  'otp_hash',
  'otp_expires',
  'otp_attempts',
  'otp_verified',
  'notes_url',
  'password_changed_at',
  'password_reset_token_hash',
  'password_reset_expires',
  'security_question_1',
  'security_question_2',
  'security_answer_1_hash',
  'security_answer_2_hash',
]);
function columnAllowed(entity, column, user) {
  if (typeof column !== 'string' || !/^[a-z_][a-z0-9_]*$/.test(column)) return false;
  if (user?.role !== 'admin' && (
    (entity === 'StudyGroup' && column === 'creator_email')
    || (entity === 'StudyGroupMember' && column === 'user_email')
  )) return false;
  if (user?.role === 'admin') return !HIDDEN_COLUMNS.has(column) || column === 'notes_url';
  if (HIDDEN_COLUMNS.has(column) || (entity === 'Video' && column === 'video_url')) return false;
  return entity !== 'User' || PUBLIC_USER_FIELDS.split(',').includes(column);
}

// ─── Auth routes ──────────────────────────────────────────────────────────────

// GET /api/auth/me
app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json(safeUser(req.user));
});

// PATCH /api/auth/me
app.patch('/api/auth/me', requireAuth, async (req, res) => {
  const { updates, error: invalid } = sanitiseProfile(req.body, req.user.id);
  if (invalid) return res.status(400).json({ error: invalid });
  if (!Object.keys(updates).length) return res.json(safeUser(req.user));
  const { data, error } = await supabase
    .from('users')
    .update(updates)
    .eq('id', req.user.id)
    .select()
    .single();
  if (error) return res.status(400).json({ error: 'Could not update your profile.' });
  res.json(safeUser(data));
});

app.post('/api/auth/start-trial', requireAuth, async (req, res) => {
  const { grade, phone_number, bank_name, account_holder, account_number, account_type } = req.body;
  if (!['Grade 10', 'Grade 11', 'Grade 12'].includes(grade)) {
    return res.status(400).json({ error: 'Select a valid grade to start your trial.' });
  }
  if (req.user.trial_end_date) {
    return res.status(409).json({ error: 'A trial has already been used for this account.' });
  }

  const trialEndDate = new Date();
  trialEndDate.setDate(trialEndDate.getDate() + 3);
  const updates = {
    grade,
    subscription_grade: grade,
    phone_number: phone_number || null,
    subscription_tier: 'Trial',
    trial_end_date: trialEndDate.toISOString(),
  };
  for (const [key, value] of Object.entries({ bank_name, account_holder, account_number, account_type })) {
    if (value) updates[key] = value;
  }

  const { data, error } = await supabase.from('users')
    .update(updates).eq('id', req.user.id).is('trial_end_date', null).select().maybeSingle();
  if (error) return res.status(400).json({ error: error.message });
  if (!data) return res.status(409).json({ error: 'A trial has already been used for this account.' });
  res.json(safeUser(data));
});

// POST /api/auth/register  — email + password sign-up
async function supportsEmailConfirmation() {
  const { error } = await supabase.from('users').select('email_verified').limit(1);
  return !error;
}

async function supportsSecurityQuestions() {
  const { error } = await supabase.from('users')
    .select('security_question_1,security_answer_1_hash,security_question_2,security_answer_2_hash')
    .limit(1);
  return !error;
}

app.post('/api/auth/register', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const full_name = String(req.body.full_name || '').trim();
  const { password } = req.body;
  if (!/^[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email) || typeof password !== 'string' || password.length < 8 || password.length > 128 || !full_name || full_name.length > 100) {
    return res.status(400).json({ error: 'A valid email, a name, and a password of at least 8 characters are required.' });
  }
  const securityQuestions = validateSecurityQuestions(req.body.security_questions);
  const returnUrl = getSafeReturnUrl(req.body.return_url);
  if (!securityQuestions) {
    return res.status(400).json({ error: 'Choose two different security questions and provide an answer of at least 3 characters for each.' });
  }
  const { data: existing, error: existingError } = await supabase.from('users').select('id').eq('email', email).maybeSingle();
  if (existingError) {
    console.error('Registration account lookup failed:', existingError.message);
    return res.status(503).json({ error: 'Could not create your account. Please try again later.' });
  }
  if (existing) return res.status(409).json({ error: 'An account with this email already exists.' });

  if (!(await supportsEmailConfirmation())) {
    return res.status(503).json({
      code: 'DATABASE_SCHEMA_NOT_READY',
      error: 'Account confirmation is not available yet. The database email-confirmation migration must be applied.',
    });
  }

  const securityQuestionFields = await hashSecurityQuestions(securityQuestions);
  const hash = await bcrypt.hash(password, 12);
  const id = uuidv4();
  const { data, error } = await supabase
    .from('users')
    .insert({
      id,
      email,
      password_hash: hash,
      full_name,
      role: 'student',
      email_verified: false,
      ...securityQuestionFields,
    })
    .select()
    .single();
  if (error) {
    console.error('Registration account could not be created:', error.message);
    return res.status(400).json({ error: 'Could not create your account. Please try again.' });
  }
  try {
    await sendConfirmationEmail(data, returnUrl);
  } catch (mailError) {
    console.error('Account confirmation email failed:', mailError.message);
    return res.status(503).json({
      code: 'CONFIRMATION_DELIVERY_FAILED',
      email,
      error: 'Your account was created, but the confirmation email could not be sent. Request a new link.',
    });
  }
  res.status(201).json({ confirmationRequired: true, message: 'Check your email for a link to confirm your account.' });
});

// POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
  const { password } = req.body;
  const identifier = String(req.body.email || req.body.username || '').trim().toLowerCase();
  if (typeof password !== 'string' || !password) return res.status(400).json({ error: 'password required' });
  if (!identifier) return res.status(400).json({ error: 'email required' });

  const { data: user, error } = await supabase.from('users').select('*').eq('email', identifier).maybeSingle();
  // Always run a hash comparison so response time doesn't reveal whether the account exists
  const valid = await bcrypt.compare(password, user?.password_hash || DUMMY_HASH);
  if (error || !user || !valid) return res.status(401).json({ error: 'Invalid credentials' });
  if (user.email_verified === false) {
    return res.status(403).json({
      code: 'EMAIL_NOT_VERIFIED',
      error: 'Please confirm your email before signing in.',
    });
  }
  const token = signToken(user.id);
  res.json({ token, user: safeUser(user) });
});

function getAppOrigin() {
  const origin = process.env.APP_ORIGIN
    || (process.env.CONTEXT === 'production'
      ? ''
      : process.env.DEPLOY_PRIME_URL || process.env.URL || process.env.DEPLOY_URL);
  if (!origin) return '';
  try {
    const url = new URL(origin);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return '';
    if (url.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(url.hostname)) return '';
    if (url.pathname !== '/' || url.search || url.hash) return '';
    return url.origin;
  } catch {
    return '';
  }
}

async function sendConfirmationEmail(user, returnUrl) {
  const mailer = getMailer();
  const appOrigin = getAppOrigin();
  if (!mailer || !appOrigin) {
    throw new Error('SMTP credentials and an app origin are required for confirmation email delivery.');
  }

  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const { error: saveTokenError } = await supabase.from('users').update({
    email_confirmation_token_hash: tokenHash,
    email_confirmation_expires: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  }).eq('id', user.id).eq('email_verified', false);
  if (saveTokenError) throw new Error(`Could not save confirmation token: ${saveTokenError.message}`);

  const confirmationUrl = new URL('/ConfirmAccount', appOrigin);
  confirmationUrl.searchParams.set('token', token);
  const safeReturnUrl = getSafeReturnUrl(returnUrl);
  if (safeReturnUrl) confirmationUrl.searchParams.set('return_url', safeReturnUrl);
  const confirmationLink = confirmationUrl.toString();
  try {
    const delivery = await mailer.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: user.email,
      subject: 'Confirm your Prince Math Academy account',
      text: `Confirm your email address by opening this link within 24 hours:\n\n${confirmationLink}\n\nIf you did not create this account, you can ignore this email.`,
      html: `<div style="font-family:sans-serif"><h2>Prince Math Academy</h2><p>Confirm your email address to finish creating your account.</p><p><a href="${confirmationLink}" style="display:inline-block;padding:12px 18px;background:#7c3aed;color:#fff;text-decoration:none;border-radius:10px;font-weight:600">Confirm account</a></p><p style="font-size:12px;color:#64748b">If the button does not work, open this link: <a href="${confirmationLink}">${confirmationLink}</a></p><p>This link expires in 24 hours. If you did not create this account, ignore this email.</p></div>`,
    });
    const accepted = delivery.accepted?.some((recipient) => {
      const address = typeof recipient === 'string' ? recipient : recipient.address;
      return typeof address === 'string' && address.toLowerCase() === user.email.toLowerCase();
    });
    if (!accepted) throw new Error('SMTP server did not accept the confirmation email.');
  } catch (mailError) {
    const { error: clearTokenError } = await supabase.from('users').update({
      email_confirmation_token_hash: null,
      email_confirmation_expires: null,
    }).eq('id', user.id).eq('email_confirmation_token_hash', tokenHash);
    if (clearTokenError) console.error('Failed to clear undelivered confirmation token:', clearTokenError.message);
    throw mailError;
  }
}

// POST /api/auth/confirm-email
app.post('/api/auth/confirm-email', async (req, res) => {
  const { token } = req.body;
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/i.test(token)) {
    return res.status(400).json({ error: 'Confirmation link is invalid or expired.' });
  }

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const { data: user, error } = await supabase.from('users').update({
    email_verified: true,
    email_confirmation_token_hash: null,
    email_confirmation_expires: null,
  }).eq('email_confirmation_token_hash', tokenHash)
    .gt('email_confirmation_expires', new Date().toISOString())
    .eq('email_verified', false)
    .select('*')
    .maybeSingle();
  if (error) {
    console.error('Account email could not be confirmed:', error.message);
    return res.status(503).json({ error: 'Could not confirm your account. Please try again later.' });
  }
  if (!user) return res.status(400).json({ error: 'Confirmation link is invalid or expired, or has already been used.' });
  res.json({ token: signToken(user.id), user: safeUser(user) });
});

// POST /api/auth/resend-confirmation
app.post('/api/auth/resend-confirmation', async (req, res) => {
  const email = normaliseEmail(req.body.email);
  if (!email) return res.status(400).json({ error: 'Email is required.' });
  if (!(await supportsEmailConfirmation())) {
    return res.status(503).json({
      error: 'Account confirmation is not available until the database email-confirmation migration is applied.',
    });
  }
  const { data: user, error } = await supabase.from('users')
    .select('id,email,full_name,email_verified').eq('email', email).maybeSingle();
  if (error) {
    console.error('Confirmation resend account lookup failed:', error.message);
    return res.status(503).json({ error: 'Could not request a confirmation link. Please try again later.' });
  }
  if (!user || user.email_verified !== false) {
    return res.json({ message: 'If this account needs confirmation, a new link will be sent.' });
  }
  try {
    await sendConfirmationEmail(user, req.body.return_url);
  } catch (mailError) {
    console.error('Confirmation resend email failed:', mailError.message);
    return res.status(503).json({ error: 'The confirmation email could not be sent. Please try again later.' });
  }
  res.json({ message: 'If this account needs confirmation, a new link will be sent.' });
});

// ─── Password Reset with OTP ──────────────────────────────────────────────
// Codes are stored hashed in the users table (otp_hash/otp_expires/otp_attempts/otp_verified)
// so they work across serverless instances.
const hashOtp = (email, otp) => crypto.createHmac('sha256', JWT_SECRET || 'x').update(`${email}:${otp}`).digest('hex');
let mailer;
function getMailer() {
  if (mailer !== undefined) return mailer;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE } = process.env;
  if (!SMTP_USER || !SMTP_PASS) {
    mailer = null;
    return mailer;
  }
  const port = Number(SMTP_PORT || 465);
  const secure = typeof SMTP_SECURE === 'string' && SMTP_SECURE !== ''
    ? SMTP_SECURE === 'true'
    : port === 465;
  mailer = nodemailer.createTransport({
    host: SMTP_HOST || 'smtp.gmail.com',
    port,
    secure,
    requireTLS: !secure,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  return mailer;
}
const normaliseEmail = (e) => String(e || '').trim().toLowerCase();

async function sendPasswordResetInstructions(userId, email, returnUrl) {
  const mailer = getMailer();
  if (!mailer) return 'Password reset email is not configured on this server.';
  const otp = String(crypto.randomInt(100000, 1000000));
  const resetToken = crypto.randomBytes(32).toString('hex');
  const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
  const { error: saveOtpError } = await supabase.from('users').update({
    otp_hash: hashOtp(email, otp),
    otp_expires: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    otp_attempts: 0,
    otp_verified: false,
    password_reset_token_hash: resetTokenHash,
    password_reset_expires: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
  }).eq('id', userId);
  if (saveOtpError) {
    console.error('Password reset code could not be saved:', saveOtpError.message);
    return 'Could not start password reset. Please try again later.';
  }

  try {
    const appOrigin = getAppOrigin();
    const resetUrl = appOrigin ? new URL('/ResetPassword', appOrigin) : null;
    if (resetUrl) {
      resetUrl.searchParams.set('token', resetToken);
      const safeReturnUrl = getSafeReturnUrl(returnUrl);
      if (safeReturnUrl) resetUrl.searchParams.set('return_url', safeReturnUrl);
    }
    const resetLink = resetUrl?.toString() || '';
    const delivery = await mailer.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: email,
      subject: 'Reset your Prince Math Academy password',
      text: `Use this secure link to reset your password within 10 minutes:\n\n${resetLink || 'A reset link is unavailable; use the emailed code on the Reset Password page.'}\n\nYou can also enter this reset code: ${otp}\n\nIf you did not ask for a reset, ignore this email.`,
      html: `<div style="font-family:sans-serif"><h2>Prince Math Academy</h2>${resetLink ? `<p><a href="${resetLink}" style="display:inline-block;padding:12px 18px;background:#7c3aed;color:#fff;text-decoration:none;border-radius:10px;font-weight:600">Reset password</a></p><p style="font-size:12px;color:#64748b">This link expires in 10 minutes. If the button does not work, open: <a href="${resetLink}">${resetLink}</a></p>` : '<p>Open the Reset Password page to continue.</p>'}<p>Or enter this 6-digit code: <strong style="font-size:24px;letter-spacing:4px;color:#6d28d9">${otp}</strong></p><p>If you did not ask for a reset, ignore this email.</p></div>`,
    });
    const accepted = delivery.accepted?.some((recipient) => (
      (typeof recipient === 'string' ? recipient : recipient.address).toLowerCase() === email
    ));
    if (!accepted) throw new Error('SMTP server did not accept the reset email.');
  } catch (err) {
    console.error('Reset email failed:', err.message);
    const { error: clearOtpError } = await supabase.from('users').update({
      otp_hash: null,
      otp_expires: null,
      otp_attempts: 0,
      otp_verified: false,
      password_reset_token_hash: null,
      password_reset_expires: null,
    }).eq('id', userId);
    if (clearOtpError) console.error('Failed to clear undelivered reset code:', clearOtpError.message);
    return 'Reset email could not be sent. Please try again later.';
  }
  return null;
}

app.post('/api/auth/forgot-password', async (req, res) => {
  const email = normaliseEmail(req.body.email);
  const returnUrl = getSafeReturnUrl(req.body.return_url);
  if (!email) return res.status(400).json({ error: 'Email is required' });
  const generic = { message: 'If an account exists with this email, password reset instructions have been sent.' };
  if (!getMailer()) {
    return res.status(503).json({ error: 'Password reset email is not configured on this server.' });
  }

  const { data: user, error: lookupError } = await supabase.from('users').select('id').eq('email', email).maybeSingle();
  if (lookupError) {
    console.error('Password reset account lookup failed:', lookupError.message);
    return res.status(503).json({ error: 'Could not start password reset. Please try again later.' });
  }
  if (!user) return res.json(generic);

  const sendError = await sendPasswordResetInstructions(user.id, email, returnUrl);
  if (sendError) return res.status(503).json({ error: sendError });
  res.json(generic);
});

async function checkOtp(email, otp) {
  const { data: u, error: lookupError } = await supabase.from('users')
    .select('id,otp_hash,otp_expires,otp_attempts,otp_verified').eq('email', email).maybeSingle();
  if (lookupError) {
    console.error('Password reset code lookup failed:', lookupError.message);
    return { serviceError: true };
  }
  if (!u || !u.otp_hash) return { error: 'Invalid or expired code' };
  if (new Date(u.otp_expires) < new Date()) return { error: 'Code has expired' };
  if ((u.otp_attempts || 0) >= 5) return { error: 'Too many attempts. Request a new code.' };
  const expected = Buffer.from(u.otp_hash);
  const given = Buffer.from(hashOtp(email, String(otp)));
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) {
    const { error: attemptError } = await supabase.from('users')
      .update({ otp_attempts: (u.otp_attempts || 0) + 1 }).eq('id', u.id);
    if (attemptError) {
      console.error('Password reset attempt could not be recorded:', attemptError.message);
      return { serviceError: true };
    }
    return { error: 'Invalid code' };
  }
  return { user: u };
}

app.post('/api/auth/verify-otp', async (req, res) => {
  const email = normaliseEmail(req.body.email);
  const { otp } = req.body;
  if (!email || !otp) return res.status(400).json({ error: 'Email and OTP are required' });
  const result = await checkOtp(email, otp);
  if (result.serviceError) return res.status(503).json({ error: 'Could not verify the code. Please try again later.' });
  if (result.error) return res.status(400).json({ error: result.error });
  const { error: verifyError } = await supabase.from('users')
    .update({ otp_verified: true }).eq('id', result.user.id);
  if (verifyError) {
    console.error('Password reset code could not be marked verified:', verifyError.message);
    return res.status(503).json({ error: 'Could not verify the code. Please try again later.' });
  }
  res.json({ message: 'Code verified successfully.' });
});

app.post('/api/auth/reset-password', async (req, res) => {
  const email = normaliseEmail(req.body.email);
  const { otp, new_password } = req.body;
  if (!email || !otp || typeof new_password !== 'string') {
    return res.status(400).json({ error: 'Email, OTP, and new password are required' });
  }
  if (new_password.length < 8 || new_password.length > 128) return res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });

  const result = await checkOtp(email, otp);
  if (result.serviceError) return res.status(503).json({ error: 'Could not verify the code. Please try again later.' });
  if (result.error) return res.status(400).json({ error: result.error });
  if (!result.user.otp_verified) return res.status(400).json({ error: 'Please verify your code first' });

  const hash = await bcrypt.hash(new_password, 12);
  const { error } = await supabase.from('users').update({
    password_hash: hash,
    password_changed_at: new Date().toISOString(),
    otp_hash: null,
    otp_expires: null,
    otp_attempts: 0,
    otp_verified: false,
    password_reset_token_hash: null,
    password_reset_expires: null,
  }).eq('id', result.user.id);
  if (error) return res.status(400).json({ error: 'Could not reset the password.' });
  res.json({ message: 'Password reset successfully.' });
});

app.post('/api/auth/reset-password-link', async (req, res) => {
  const { token, new_password } = req.body;
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/i.test(token)
    || typeof new_password !== 'string' || new_password.length < 8 || new_password.length > 128) {
    return res.status(400).json({ error: 'The reset link or new password is invalid.' });
  }

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const { data: user, error } = await supabase.from('users').update({
    password_hash: await bcrypt.hash(new_password, 12),
    password_changed_at: new Date().toISOString(),
    otp_hash: null,
    otp_expires: null,
    otp_attempts: 0,
    otp_verified: false,
    password_reset_token_hash: null,
    password_reset_expires: null,
  }).eq('password_reset_token_hash', tokenHash)
    .gt('password_reset_expires', new Date().toISOString())
    .select('id')
    .maybeSingle();
  if (error) {
    console.error('Password reset link could not be applied:', error.message);
    return res.status(503).json({ error: 'Could not reset the password. Please try again.' });
  }
  if (!user) return res.status(400).json({ error: 'This reset link is invalid, expired, or already used.' });
  res.json({ message: 'Password reset successfully.' });
});

async function saveNewPassword(userId, newPassword) {
  const { error } = await supabase.from('users').update({
    password_hash: await bcrypt.hash(newPassword, 12),
    password_changed_at: new Date().toISOString(),
    otp_hash: null,
    otp_expires: null,
    otp_attempts: 0,
    otp_verified: false,
    password_reset_token_hash: null,
    password_reset_expires: null,
  }).eq('id', userId);
  return error;
}

app.post('/api/auth/change-password', requireAuth, async (req, res) => {
  const { current_password, new_password } = req.body;
  if (typeof current_password !== 'string' || typeof new_password !== 'string'
    || new_password.length < 8 || new_password.length > 128) {
    return res.status(400).json({ error: 'Enter your current password and a new password of 8 to 128 characters.' });
  }
  if (!req.user.password_hash || !(await bcrypt.compare(current_password, req.user.password_hash))) {
    return res.status(400).json({ error: 'Your current password is incorrect. Google-only accounts can use password reset by email.' });
  }

  const error = await saveNewPassword(req.user.id, new_password);
  if (error) {
    console.error('Signed-in password change failed:', error.message);
    return res.status(503).json({ error: 'Could not change your password. Please try again.' });
  }
  res.json({ message: 'Password changed successfully. Please sign in again.' });
});

app.post('/api/auth/reset-with-current-password', async (req, res) => {
  const email = normaliseEmail(req.body.email);
  const { current_password, new_password } = req.body;
  if (!email || typeof current_password !== 'string' || typeof new_password !== 'string'
    || new_password.length < 8 || new_password.length > 128) {
    return res.status(400).json({ error: 'Enter your email, previous password, and a new password of 8 to 128 characters.' });
  }

  const { data: user, error: lookupError } = await supabase.from('users')
    .select('id,password_hash').eq('email', email).maybeSingle();
  if (lookupError) {
    console.error('Password recovery lookup failed:', lookupError.message);
    return res.status(503).json({ error: 'Could not verify the previous password. Please try again.' });
  }
  const valid = await bcrypt.compare(current_password, user?.password_hash || DUMMY_HASH);
  if (!user || !user.password_hash || !valid) {
    return res.status(400).json({ error: 'The email or previous password is incorrect.' });
  }

  const error = await saveNewPassword(user.id, new_password);
  if (error) {
    console.error('Password recovery with previous password failed:', error.message);
    return res.status(503).json({ error: 'Could not reset the password. Please try again.' });
  }
  res.json({ message: 'Password reset successfully.' });
});

app.post('/api/auth/reset-with-security-questions', async (req, res) => {
  const email = normaliseEmail(req.body.email);
  const questions = validateSecurityQuestions(req.body.security_questions);
  if (!email || !questions) {
    return res.status(400).json({ error: 'Enter your email and both security answers.' });
  }
  if (!getMailer()) {
    return res.status(503).json({ error: 'Password reset email is not configured on this server.' });
  }

  const { data: user, error: lookupError } = await supabase.from('users')
    .select('id,security_question_1,security_answer_1_hash,security_question_2,security_answer_2_hash')
    .eq('email', email)
    .maybeSingle();
  if (lookupError) {
    console.error('Security question recovery lookup failed:', lookupError.message);
    return res.status(503).json({ error: 'Could not verify your answers. Please try again.' });
  }
  const [firstAnswerMatches, secondAnswerMatches] = await Promise.all([
    bcrypt.compare(questions[0].answer, user?.security_answer_1_hash || DUMMY_HASH),
    bcrypt.compare(questions[1].answer, user?.security_answer_2_hash || DUMMY_HASH),
  ]);
  const questionsMatch = user
    && questions[0].question === user.security_question_1
    && questions[1].question === user.security_question_2;
  if (!questionsMatch || !firstAnswerMatches || !secondAnswerMatches) {
    return res.json({
      message: 'If the account and answers are correct, password reset instructions have been emailed.',
    });
  }

  const sendError = await sendPasswordResetInstructions(user.id, email, getSafeReturnUrl(req.body.return_url));
  if (sendError) return res.status(503).json({ error: sendError });
  res.json({
    message: 'If the account and answers are correct, password reset instructions have been emailed.',
  });
});

// ─── Access control ──────────────────────────────────────────────────────────
// Hide protected URLs from anyone who has not unlocked the lesson; private files get short-lived signed links
async function signPrivate(url, ttl = 4 * 60 * 60) {
  if (typeof url !== 'string' || !url.startsWith('private:')) return url;
  const { data, error } = await supabase.storage.from(PRIVATE_BUCKET).createSignedUrl(url.slice('private:'.length), ttl);
  return error ? null : data.signedUrl;
}

// Turn an expiring signed link back into its stored private path before saving
function unsignPrivate(url) {
  const m = typeof url === 'string' && url.match(/\/object\/sign\/prince-math-private\/([^?]+)/);
  return m ? `private:${decodeURIComponent(m[1])}` : url;
}

async function redactVideo(video, user) {
  if (!video) return video;
  const out = { ...video, has_notes: Boolean(video.notes_url) };
  delete out.notes_url;
  if (!userHasVideoAccess(user, video)) delete out.video_url;
  else {
    if (typeof video.video_url === 'string' && video.video_url.startsWith('private:')) {
      const playbackToken = jwt.sign({
        sub: user.id,
        video_id: video.id,
        purpose: 'video_stream',
      }, JWT_SECRET, { algorithm: 'HS256', expiresIn: '1h' });
      out.video_url = `/api/videos/${encodeURIComponent(video.id)}/stream?token=${encodeURIComponent(playbackToken)}`;
    }
    if (user?.role === 'admin') out.notes_url = video.notes_url;
  }
  return out;
}

// ─── Entity CRUD ──────────────────────────────────────────────────────────────
const ENTITY_TABLES = {
  Video: 'videos',
  Favorite: 'favorites',
  Comment: 'comments',
  XPEvent: 'xpevents',
  Notification: 'notifications',
  Message: 'messages',
  User: 'users',
  Announcement: 'announcements',
  Badge: 'badges',
  UserBadge: 'user_badges',
  VideoProgress: 'video_progress',
  ForumPost: 'forum_posts',
  ForumReply: 'forum_replies',
  StudyGroup: 'study_groups',
  StudyGroupMember: 'study_group_members',
  Feedback: 'feedback',
};
const COMMUNITY_ENTITIES = ['ForumPost', 'ForumReply', 'StudyGroup', 'StudyGroupMember'];
const hasLongText = (obj) => Object.values(obj || {}).some((v) => typeof v === 'string' && v.length > 5000);
const ALLOWED_ENTITIES = Object.keys(ENTITY_TABLES);
const TABLE = (name) => ENTITY_TABLES[name];
const PUBLIC_USER_FIELDS = 'id,email,full_name,grade,role,xp,level,current_streak,longest_streak,created_at,created_date';

// GET /api/entities/:entity
app.get('/api/entities/:entity', authenticatePrivateEntityRead, async (req, res) => {
  const { entity } = req.params;
  if (!ALLOWED_ENTITIES.includes(entity)) return res.status(404).json({ error: 'Unknown entity' });
  if (['User', 'UserBadge'].includes(entity) && !getTokenFromReq(req)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  let query = supabase.from(TABLE(entity)).select(entity === 'User' ? PUBLIC_USER_FIELDS : '*');
  if (entity === 'User' && req.user.role !== 'admin') {
    query = query.eq('id', req.user.id);
  }
  if (req.user && req.user.role !== 'admin') {
    if (['Favorite', 'XPEvent', 'Notification', 'VideoProgress', 'Feedback', 'UserBadge'].includes(entity)) {
      query = query.eq('user_email', req.user.email);
    } else if (entity === 'Message') {
      query = query.or(`sender_email.eq.${req.user.email},recipient_email.eq.${req.user.email}`);
    } else if (entity === 'Announcement') {
      query = query.eq('is_deleted', false).eq('is_active', true);
    }
  } else if (!req.user && entity === 'Announcement') {
    query = query.eq('is_deleted', false).eq('is_active', true);
  }

  // Filters
  const filtersRaw = req.query.filters;
  if (filtersRaw) {
    let filters;
    try { filters = JSON.parse(filtersRaw); } catch { return res.status(400).json({ error: 'Invalid filters.' }); }
    for (const [key, value] of Object.entries(filters || {})) {
      if (!columnAllowed(entity, key, req.user)) return res.status(400).json({ error: `Cannot filter by ${key}.` });
      if (value !== null && typeof value === 'object') return res.status(400).json({ error: 'Invalid filter value.' });
      query = query.eq(key, value);
    }
  }

  // Sort
  const sort = typeof req.query.sort === 'string' ? req.query.sort : '';
  if (sort) {
    const desc = sort.startsWith('-');
    const col = desc ? sort.slice(1) : sort;
    if (!columnAllowed(entity, col, req.user)) return res.status(400).json({ error: `Cannot sort by ${col}.` });
    query = query.order(col, { ascending: !desc });
  } else {
    query = query.order('created_at', { ascending: false });
  }

  // Limit (never return an unbounded table)
  const limit = parseInt(req.query.limit, 10);
  query = query.limit(limit > 0 ? Math.min(limit, 1000) : 1000);

  const { data, error } = await query;
  if (error) return res.status(400).json({ error: error.message });

  let result = data || [];
  if (entity === 'Announcement' && (!req.user || req.user.role !== 'admin')) {
    const now = Date.now();
    result = result.filter((a) => !a.expires_at || new Date(a.expires_at).getTime() > now);
  }

  // Normalise: expose created_at as created_date for frontend compatibility
  const rows = await Promise.all(result.map(async (r) => {
    const safeRow = redactCommentRecord(entity, redactStudyGroupRecord(entity, r, req.user));
    return normalise(entity === 'Video' ? await redactVideo(safeRow, req.user) : safeRow);
  }));
  res.json(rows);
});

// GET /api/entities/:entity/:id
app.get('/api/entities/:entity/:id', authenticatePrivateEntityRead, async (req, res) => {
  const { entity, id } = req.params;
  if (!ALLOWED_ENTITIES.includes(entity)) return res.status(404).json({ error: 'Unknown entity' });
  if (entity === 'XPEvent' && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'XP events cannot be edited directly.' });
  }
  if (['User', 'UserBadge'].includes(entity) && !getTokenFromReq(req)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const { data, error } = await supabase.from(TABLE(entity))
    .select(entity === 'User' ? PUBLIC_USER_FIELDS : '*').eq('id', id).single();
  if (error) return res.status(404).json({ error: 'Not found' });
  if (entity === 'User' && !canReadUserRecord(req.user, data)) {
    return res.status(404).json({ error: 'Not found' });
  }
  if (entity === 'Announcement' && (!req.user || req.user.role !== 'admin')) {
    if (data.is_deleted || data.is_active === false || (data.expires_at && new Date(data.expires_at).getTime() <= Date.now())) {
      return res.status(404).json({ error: 'Not found' });
    }
  }
  if (req.user && req.user.role !== 'admin' && ['Favorite', 'XPEvent', 'Notification', 'Message', 'VideoProgress', 'Feedback', 'UserBadge'].includes(entity) && !ownsRecord(data, req.user)) {
    return res.status(404).json({ error: 'Not found' });
  }
  const safeData = redactCommentRecord(entity, redactStudyGroupRecord(entity, data, req.user));
  res.json(normalise(entity === 'Video' ? await redactVideo(safeData, req.user) : safeData));
});

// POST /api/entities/:entity
app.post('/api/entities/:entity', requireAuth, async (req, res) => {
  const { entity } = req.params;
  if (!ALLOWED_ENTITIES.includes(entity)) return res.status(404).json({ error: 'Unknown entity' });
  if (entity === 'User') return res.status(405).json({ error: 'Use the registration endpoint to create an account.' });
  if (entity === 'XPEvent' && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'XP events are recorded by the award service.' });
  }
  if (['Video', 'Announcement', 'Badge', 'UserBadge'].includes(entity) && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator access required.' });
  }
  if (entity === 'StudyGroupMember') {
    const groupId = req.body?.group_id;
    if (typeof groupId !== 'string' || !groupId) {
      return res.status(400).json({ error: 'A study group is required.' });
    }
    const { data, error } = await supabase.rpc('join_study_group', {
      p_group_id: groupId,
      p_user_email: req.user.email,
    });
    if (error) {
      console.error('Study group join failed:', error.message);
      return res.status(503).json({ error: 'Could not join this study group. Please try again later.' });
    }
    const result = data?.[0];
    if (!result?.was_joined) {
      const responses = {
        group_not_found: [404, 'Study group not found.'],
        already_member: [409, 'You have already joined this study group.'],
        group_full: [409, 'This study group is full.'],
      };
      const [status, message] = responses[result?.reason] || [503, 'Could not join this study group.'];
      return res.status(status).json({ error: message });
    }
    return res.status(201).json({ group_id: groupId, is_current_user: true });
  }
  const payload = { ...req.body };
  if (entity === 'Video') payload.video_url = unsignPrivate(payload.video_url);
  if (hasLongText(payload)) return res.status(400).json({ error: 'Text is too long.' });
  for (const field of ['created_at', 'created_date', 'updated_at', 'has_notes']) delete payload[field];
  if (entity === 'StudyGroup') {
    const name = typeof payload.name === 'string' ? payload.name.trim() : '';
    const description = typeof payload.description === 'string' ? payload.description.trim() : '';
    if (!name || name.length > 100 || description.length > 500) {
      return res.status(400).json({ error: 'Group names must be 1–100 characters and descriptions up to 500 characters.' });
    }
    if (!Number.isInteger(payload.max_members) || payload.max_members < 2 || payload.max_members > 50) {
      return res.status(400).json({ error: 'A study group must allow between 2 and 50 members.' });
    }
    payload.name = name;
    payload.description = description;
  }
  payload.id = uuidv4();
  if (['ForumPost', 'ForumReply', 'StudyGroupMember', 'Feedback'].includes(entity)) {
    payload.user_email = req.user.email;
  }
  if (['ForumPost', 'ForumReply'].includes(entity)) {
    payload.user_name = req.user.full_name;
    payload.upvotes = 0;
    if (entity === 'ForumPost' && req.user.role !== 'admin') payload.is_pinned = false;
  }
  if (entity === 'StudyGroup') payload.creator_email = req.user.email;
  if (entity === 'Feedback') { payload.status = 'open'; }
  if (['Favorite', 'XPEvent', 'Notification', 'UserBadge', 'VideoProgress'].includes(entity) && req.user.role !== 'admin') {
    payload.user_email = req.user.email;
  }
  if (entity === 'Comment') {
    const content = typeof payload.content === 'string' ? payload.content.trim() : '';
    if (!payload.video_id || content.length < 1 || content.length > 2000) {
      return res.status(400).json({ error: 'Enter a comment of up to 2000 characters.' });
    }
    payload.content = content;
    const { data: video } = await supabase.from(TABLE('Video'))
      .select('id')
      .eq('id', payload.video_id)
      .maybeSingle();
    if (!video) return res.status(404).json({ error: 'Lesson not found.' });
    if (payload.reply_to) {
      const { data: parent } = await supabase.from(TABLE(entity))
        .select('id,video_id')
        .eq('id', payload.reply_to)
        .maybeSingle();
      if (!parent || parent.video_id !== payload.video_id) {
        return res.status(400).json({ error: 'Invalid reply target.' });
      }
    }
    payload.author_email = req.user.email;
    payload.author_name = req.user.full_name;
  }
  if (entity === 'Message') {
    payload.sender_email = req.user.email;
    payload.sender_name = req.user.full_name;
  }
  const { data, error } = await supabase.from(TABLE(entity)).insert(payload).select().single();
  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json(normalise(redactCommentRecord(entity, data)));
});

// PATCH /api/entities/:entity/:id — users can only edit their own records
app.patch('/api/entities/:entity/:id', requireAuth, async (req, res) => {
  const { entity, id } = req.params;
  if (!ALLOWED_ENTITIES.includes(entity)) return res.status(404).json({ error: 'Unknown entity' });
  if (entity === 'Video' && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator access required.' });
  }
  if (entity === 'StudyGroupMember' && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Study group memberships can only be changed by joining or leaving a group.' });
  }

  if (entity === 'User') {
    if (req.user.role !== 'admin' && req.user.id !== id) {
      return res.status(403).json({ error: 'You can only edit your own profile.' });
    }
    
    // Admin can update role, regular users can only update their own profile fields
    if (req.user.role === 'admin') {
      const allowedAdminFields = ['full_name', 'phone_number', 'grade', 'role', 'subscription_tier', 'subscription_active', 'subscription_end_date', 'subscription_grade', 'xp', 'level', 'current_streak', 'longest_streak'];
      const updates = {};
      for (const key of allowedAdminFields) {
        if (req.body[key] !== undefined) {
          // Validate role
          if (key === 'role' && !['student', 'teacher', 'admin'].includes(req.body[key])) {
            return res.status(400).json({ error: 'Invalid role. Must be student, teacher, or admin.' });
          }
          updates[key] = req.body[key];
        }
      }
      if (!Object.keys(updates).length) return res.status(400).json({ error: 'Nothing to update.' });
      if (updates.role !== undefined) {
        const { data: target, error: targetError } = await supabase.from('users')
          .select('role').eq('id', id).maybeSingle();
        if (targetError) return res.status(503).json({ error: 'Could not verify the target account role.' });
        if (!target) return res.status(404).json({ error: 'Account not found.' });
        if (id === req.user.id && updates.role !== 'admin') {
          return res.status(409).json({ error: 'You cannot remove your own administrator role.' });
        }
        if (!(await ensureAdministratorRemains(target.role, updates.role, res))) return;
      }
      const { data, error } = await supabase.from(TABLE(entity)).update(updates).eq('id', id).select(PUBLIC_USER_FIELDS).single();
      if (error) return res.status(400).json({ error: 'Could not update the user.' });
      return res.json(normalise(data));
    }
    
    const { updates, error: invalid } = sanitiseProfile(req.body);
    if (invalid) return res.status(400).json({ error: invalid });
    if (!Object.keys(updates).length) return res.status(400).json({ error: 'Nothing to update.' });
    const { data, error } = await supabase.from(TABLE(entity)).update(updates).eq('id', id).select(PUBLIC_USER_FIELDS).single();
    if (error) return res.status(400).json({ error: 'Could not update the profile.' });
    return res.json(normalise(data));
  }

  // Data protection: non-admins can only edit records they own
  if (hasLongText(req.body)) return res.status(400).json({ error: 'Text is too long.' });
  if (req.user.role !== 'admin') {
    const { data: existing } = await supabase.from(TABLE(entity)).select('*').eq('id', id).single();
    if (existing) {
      const isForumEntry = ['ForumPost', 'ForumReply'].includes(entity);
      if (isForumEntry && Object.hasOwn(req.body || {}, 'upvotes')) {
        const isVote = Object.keys(req.body || {}).length === 1
          && Number.isInteger(req.body.upvotes);
        if (!isVote) return res.status(403).json({ error: 'Vote counts can only be changed by casting a vote.' });
        const { data: vote, error } = await supabase.rpc('cast_forum_vote', {
          p_user_id: req.user.id,
          p_target_type: entity,
          p_target_id: id,
        }).single();
        if (error) {
          console.error('Forum vote failed:', error.message);
          return res.status(503).json({ error: 'Could not save your vote. Please try again later.' });
        }
        if (!vote.voted) return res.status(409).json({ error: 'You have already voted for this post.' });
        return res.json({ ...normalise(existing), upvotes: vote.upvotes });
      }
      if (!ownsRecord(existing, req.user)) {
        return res.status(403).json({ error: 'You can only edit your own records' });
      }
    }
  }

  const updates = { ...req.body };
  if (entity === 'StudyGroup') {
    if (updates.name !== undefined) {
      if (typeof updates.name !== 'string' || !updates.name.trim() || updates.name.trim().length > 100) {
        return res.status(400).json({ error: 'Group names must be 1–100 characters.' });
      }
      updates.name = updates.name.trim();
    }
    if (updates.description !== undefined) {
      if (typeof updates.description !== 'string' || updates.description.trim().length > 500) {
        return res.status(400).json({ error: 'Group descriptions must be at most 500 characters.' });
      }
      updates.description = updates.description.trim();
    }
    if (updates.max_members !== undefined) {
      if (!Number.isInteger(updates.max_members) || updates.max_members < 2 || updates.max_members > 50) {
        return res.status(400).json({ error: 'A study group must allow between 2 and 50 members.' });
      }
      const { count, error } = await supabase.from('study_group_members')
        .select('id', { count: 'exact', head: true }).eq('group_id', id);
      if (error) {
        console.error('Study group capacity could not be checked:', error.message);
        return res.status(503).json({ error: 'Could not verify the current group size.' });
      }
      if (updates.max_members < count) {
        return res.status(409).json({ error: 'Maximum members cannot be fewer than the current group size.' });
      }
    }
  }
  if (entity === 'Video' && updates.video_url) updates.video_url = unsignPrivate(updates.video_url);
  for (const field of ['id', 'created_at', 'created_date', 'updated_at', 'has_notes']) delete updates[field];
  if (entity === 'Comment') {
    if (updates.content !== undefined) {
      const content = typeof updates.content === 'string' ? updates.content.trim() : '';
      if (!content || content.length > 2000) {
        return res.status(400).json({ error: 'Enter a comment of up to 2000 characters.' });
      }
      updates.content = content;
    }
  }
  if (['Announcement', 'Badge', 'UserBadge'].includes(entity) && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator access required.' });
  }
  if (req.user.role !== 'admin') {
    for (const field of ['user_email', 'author_email', 'sender_email', 'recipient_email', 'creator_email',
      'user_name', 'upvotes', 'is_pinned', 'status']) {
      delete updates[field];
    }
  }
  const { data, error } = await supabase.from(TABLE(entity)).update(updates).eq('id', id).select().single();
  if (error) return res.status(400).json({ error: error.message });
  res.json(normalise(redactCommentRecord(entity, data)));
});

// DELETE /api/entities/:entity/:id — users can only delete their own records
app.delete('/api/entities/:entity/:id', requireAuth, async (req, res) => {
  const { entity, id } = req.params;
  if (!ALLOWED_ENTITIES.includes(entity)) return res.status(404).json({ error: 'Unknown entity' });
  if (entity === 'User') return res.status(405).json({ error: 'Account deletion is not available through this endpoint.' });
  if (['Video', 'Announcement', 'Badge', 'UserBadge'].includes(entity) && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator access required.' });
  }
  if (entity === 'XPEvent' && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'XP events cannot be deleted directly.' });
  }

  // Data protection: non-admins can only delete records they own
  if (req.user.role !== 'admin') {
    const { data: existing } = await supabase.from(TABLE(entity)).select('*').eq('id', id).single();
    if (existing) {
      if (!ownsRecord(existing, req.user)) {
        return res.status(403).json({ error: 'You can only delete your own records' });
      }
    }
  }

  const { error } = await supabase.from(TABLE(entity)).delete().eq('id', id);
  if (error) return res.status(400).json({ error: error.message });
  res.status(204).end();
});

// ─── Functions ────────────────────────────────────────────────────────────────

app.get('/api/functions/dailyChallenge', optionalAuth, async (req, res) => {
  const challenge = createDailyChallenge();
  let submission = null;
  if (req.user) {
    const { data, error } = await supabase.from('daily_challenge_submissions')
      .select('is_correct,xp_earned')
      .eq('user_email', req.user.email)
      .eq('challenge_id', challenge.id)
      .maybeSingle();
    if (error) {
      console.error('Daily challenge lookup failed:', error.message);
      return res.status(503).json({ error: 'Daily challenge progress is unavailable.' });
    }
    submission = data;
  }
  const { answer, explanation, ...publicChallenge } = challenge;
  res.json({ challenge: publicChallenge, submission });
});

app.post('/api/functions/dailyChallenge/submit', requireAuth, async (req, res) => {
  const challenge = createDailyChallenge();
  if (!isCorrectDailyAnswer(req.body.answer, challenge.answer)) {
    return res.status(200).json({ correct: false, message: 'Not quite. Check your working and try again.' });
  }

  const { data: submission, error: submissionError } = await supabase.from('daily_challenge_submissions')
    .upsert({
      id: uuidv4(),
      user_email: req.user.email,
      challenge_id: challenge.id,
      answer: String(req.body.answer).trim(),
      is_correct: true,
      xp_earned: challenge.xp_reward,
      submitted_at: new Date().toISOString(),
    }, { onConflict: 'user_email,challenge_id' })
    .select('is_correct,xp_earned')
    .single();
  if (submissionError) {
    console.error('Daily challenge submission failed:', submissionError.message);
    return res.status(503).json({ error: 'Your answer could not be saved. Please try again.' });
  }

  const { error: awardError } = await supabase.rpc('award_user_xp', {
    p_user_id: req.user.id,
    p_action_type: 'daily_challenge',
    p_xp_amount: challenge.xp_reward,
    p_reference_id: challenge.id,
  });
  if (awardError) {
    console.error('Daily challenge XP award failed:', awardError.message);
    return res.status(503).json({ error: 'Your answer was saved, but XP is temporarily unavailable.' });
  }

  res.json({
    correct: true,
    xp_earned: submission.xp_earned,
    explanation: challenge.explanation,
  });
});

app.post('/api/functions/chatAssistant', requireAuth, async (req, res) => {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: 'The study assistant is not configured yet. Please use Feedback to contact the academy.' });
  }

  const messages = req.body?.messages;
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 10) {
    return res.status(400).json({ error: 'Send up to 10 messages to the study assistant.' });
  }

  const conversation = [];
  for (const message of messages) {
    if (!['user', 'assistant'].includes(message?.role)
      || typeof message.content !== 'string'
      || !message.content.trim()
      || message.content.length > 2000) {
      return res.status(400).json({ error: 'Each message must contain valid text of up to 2000 characters.' });
    }
    conversation.push({ role: message.role, content: message.content.trim() });
  }
  if (conversation[conversation.length - 1].role !== 'user') {
    return res.status(400).json({ error: 'Send a question to continue the conversation.' });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  let providerResponse;
  try {
    providerResponse = await fetch(process.env.AI_API_URL || 'https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.AI_MODEL || 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are the Prince Math Academy study assistant. Help learners understand Grade 10–12 mathematics with clear, step-by-step explanations. You may help users navigate the academy. Do not request, reveal, or claim access to passwords, payment details, email addresses, or other private account data. If a learner needs account support, direct them to the Feedback page.',
          },
          ...conversation,
        ],
        max_tokens: 700,
        temperature: 0.3,
      }),
      signal: controller.signal,
    });
  } catch (error) {
    console.error('Study assistant provider request failed:', error.name || 'NetworkError');
    return res.status(502).json({ error: 'The study assistant is temporarily unavailable. Please try again.' });
  } finally {
    clearTimeout(timeout);
  }

  let providerData;
  try {
    providerData = await providerResponse.json();
  } catch {
    providerData = null;
  }
  const reply = providerData?.choices?.[0]?.message?.content;
  if (!providerResponse.ok || typeof reply !== 'string' || !reply.trim()) {
    console.error('Study assistant provider returned an unsuccessful response:', providerResponse.status);
    return res.status(502).json({ error: 'The study assistant could not answer just now. Please try again.' });
  }

  res.json({ reply: reply.trim().slice(0, 4000) });
});

const XP_REWARDS = {
  watch_video: 10,
  complete_video: 50,
  daily_challenge: 20,
  forum_post: 15,
  forum_reply: 5,
  study_group_join: 25,
  streak_bonus: 30,
};

app.post('/api/functions/awardXP', requireAuth, async (req, res) => {
  const { action_type } = req.body;
  const xpAmount = XP_REWARDS[action_type];
  if (!xpAmount) return res.status(400).json({ error: 'Unsupported XP action.' });

  const referenceId = action_type === 'streak_bonus'
    ? new Date().toISOString().slice(0, 10)
    : String(req.body.reference_id || '');
  if (!referenceId || referenceId.length > 200) {
    return res.status(400).json({ error: 'A valid activity reference is required.' });
  }

  const activityLookup = {
    watch_video: ['verified_video_views', 'video_id', referenceId],
    complete_video: ['video_progress', 'video_id', referenceId],
    daily_challenge: ['daily_challenge_submissions', 'challenge_id', referenceId],
    forum_post: ['forum_posts', 'id', referenceId],
    forum_reply: ['forum_replies', 'id', referenceId],
    study_group_join: ['study_group_members', 'group_id', referenceId],
  }[action_type];
  if (activityLookup) {
    let activityQuery = supabase.from(activityLookup[0]).select('*').eq(activityLookup[1], activityLookup[2]);
    if (action_type === 'watch_video') activityQuery = activityQuery.eq('user_id', req.user.id);
    if (['complete_video', 'daily_challenge', 'study_group_join', 'forum_post', 'forum_reply'].includes(action_type)) {
      activityQuery = activityQuery.eq('user_email', req.user.email);
    }
    if (action_type === 'complete_video') activityQuery = activityQuery.eq('completed', true);
    if (action_type === 'daily_challenge') activityQuery = activityQuery.eq('is_correct', true);
    const { data: activity, error: activityError } = await activityQuery.limit(1).maybeSingle();
    if (activityError) {
      console.error('XP activity verification failed:', activityError.message);
      return res.status(503).json({ error: 'Could not verify this activity. Please try again later.' });
    }
    if (!activity) return res.status(403).json({ error: 'The activity could not be verified.' });
  }

  const { data, error } = await supabase.rpc('award_user_xp', {
    p_user_id: req.user.id,
    p_action_type: action_type,
    p_xp_amount: xpAmount,
    p_reference_id: referenceId,
  }).single();
  if (error) return res.status(503).json({ error: 'XP service unavailable. Apply the latest Supabase schema migration.' });
  res.json(data);
});

app.post('/api/functions/awardBadge', requireAuth, async (req, res) => {
  const { user_email: requestedEmail, badge_type: badgeType, threshold } = req.body || {};
  const allowedTypes = new Set(['level_up', 'streak_3', 'streak_7', 'streak_30']);
  if (
    (requestedEmail && String(requestedEmail).toLowerCase() !== req.user.email.toLowerCase())
    || !allowedTypes.has(badgeType)
    || (badgeType === 'level_up' && (!Number.isInteger(threshold) || threshold < 2))
  ) {
    return res.status(400).json({ error: 'Invalid badge award request.' });
  }

  const { data, error } = await supabase.rpc('award_user_badge', {
    p_user_id: req.user.id,
    p_badge_category: badgeType,
    p_level_threshold: badgeType === 'level_up' ? threshold : null,
  }).single();
  if (error) {
    console.error('Badge award failed:', error.message);
    return res.status(503).json({ error: 'Could not award this badge. Please try again later.' });
  }
  res.json(data);
});

app.post('/api/functions/getLeaderboard', requireAuth, async (req, res) => {
  const requestedLimit = Number(req.body?.limit ?? 50);
  if (!Number.isSafeInteger(requestedLimit) || requestedLimit < 1) {
    return res.status(400).json({ error: 'Leaderboard limit must be a positive whole number.' });
  }
  const limit = Math.min(requestedLimit, 100);
  const { data, error } = await supabase.from('users')
    .select('id,full_name,xp,level,current_streak')
    .eq('role', 'student')
    .order('xp', { ascending: false, nullsFirst: false })
    .limit(limit);
  if (error) {
    console.error('Leaderboard could not be loaded:', error.message);
    return res.status(503).json({ error: 'Could not load the leaderboard. Please try again later.' });
  }
  res.json((data || []).map((student) => ({
    id: student.id,
    name: student.full_name || 'Student',
    xp: student.xp || 0,
    level: student.level || 1,
    streak: student.current_streak || 0,
  })));
});

app.post('/api/functions/updateStreak', requireAuth, async (req, res) => {
  const activityDate = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase.rpc('record_user_activity_streak', {
    p_user_id: req.user.id,
    p_activity_date: activityDate,
  }).single();
  if (error) return res.status(503).json({ error: 'Streak service unavailable. Apply the latest Supabase schema migration.' });
  res.json(data);
});

// POST /api/functions/createPayFastPayment
app.post('/api/functions/createPayFastPayment', requireAuth, async (req, res) => {
  const { grade, tier } = req.body;
  const PRICES = { Standard: 100, Premium: 150 };
  if (!['Grade 10', 'Grade 11', 'Grade 12'].includes(grade) || !PRICES[tier]) {
    return res.status(400).json({ error: 'Missing or invalid grade/tier' });
  }

  const { merchantId, merchantKey, passphrase } = getPayfastCredentials();
  const appOrigin = getAppOrigin();
  // PayFast requires a passphrase for recurring subscriptions.
  if (!merchantId || !merchantKey || !passphrase || !appOrigin) {
    return res.status(503).json({
      error: 'Payments are not configured yet. Set the PayFast credentials and canonical APP_ORIGIN in the backend environment.',
    });
  }
  const paymentUrl = `${payfastHost()}/eng/process`;

  const user = req.user;
  const nameParts = (user.full_name || 'Student User').trim().split(' ');
  const nameFirst = nameParts[0] || 'Student';
  const nameLast = nameParts.slice(1).join(' ') || 'User';

  const amountNum = PRICES[tier];
  const billingDate = new Date();
  billingDate.setDate(billingDate.getDate() + 1);
  const billingDateString = billingDate.toISOString().slice(0, 10);
  const paymentData = {
    merchant_id: merchantId,
    merchant_key: merchantKey,
    return_url: `${appOrigin}/PaymentSuccess`,
    cancel_url: `${appOrigin}/Pricing?payment=cancelled`,
    notify_url: `${appOrigin}/api/payfast-webhook`,
    name_first: nameFirst,
    name_last: nameLast,
    email_address: user.email,
    m_payment_id: `${user.id}_${Date.now()}`,
    amount: amountNum.toFixed(2),
    item_name: `${grade} ${tier} Subscription`,
    item_description: `Monthly subscription for ${grade} Mathematics - ${tier} Plan`,
    custom_str1: String(user.id),
    custom_str2: grade,
    custom_str3: tier,
    ...createMonthlySubscriptionFields(amountNum.toFixed(2), billingDateString),
  };

  const signature = generatePayfastCheckoutSignature(paymentData, passphrase);
  res.json({ paymentUrl, paymentData: { ...paymentData, signature } });
});

// POST /api/functions/trackVideoView
app.post('/api/functions/trackVideoView', requireAuth, async (req, res) => {
  const { video_id } = req.body;
  if (!video_id) return res.status(400).json({ error: 'video_id is required' });

  const { data: video, error } = await supabase.from('videos').select('*').eq('id', video_id).single();
  if (error || !video) return res.status(404).json({ error: 'Video not found' });
  if (!userHasVideoAccess(req.user, video)) return res.status(403).json({ error: 'Subscription required' });

  const { data: view, error: viewError } = await supabase.rpc('record_verified_video_view', {
    p_user_id: req.user.id,
    p_video_id: video_id,
  }).single();
  if (viewError) {
    console.error('Video view could not be recorded:', viewError.message);
    return res.status(503).json({ error: 'Could not record this video view. Please try again.' });
  }
  res.json({ success: true, views: view.views });
});

// POST /api/functions/getAdminStats
app.post('/api/functions/getAdminStats', requireAdmin, async (req, res) => {
  const [{ data: videos }, { data: users }] = await Promise.all([
    supabase.from('videos').select('id,title,views,grade,tier'),
    supabase.from('users').select('role,trial_end_date,subscription_active,subscription_end_date'),
  ]);

  const totalVideos = videos?.length || 0;
  const totalStudents = (users || []).filter(u => u.role !== 'admin').length;
  const totalViews = (videos || []).reduce((s, v) => s + (v.views || 0), 0);
  const avgViewsPerVideo = totalVideos > 0 ? Math.round(totalViews / totalVideos) : 0;

  const now = new Date();
  const activeSubscriptions = (users || []).filter(u => {
    if (u.role === 'admin') return false;
    const hasTrial = u.trial_end_date && new Date(u.trial_end_date) > now;
    const hasSub = u.subscription_active && u.subscription_end_date && new Date(u.subscription_end_date) > now;
    return hasTrial || hasSub;
  }).length;

  const gradeDistribution = (videos || []).reduce((acc, v) => {
    acc[v.grade] = (acc[v.grade] || 0) + 1;
    return acc;
  }, {});

  const tierDistribution = (videos || []).reduce((acc, v) => {
    acc[v.tier] = (acc[v.tier] || 0) + 1;
    return acc;
  }, {});

  const topVideos = [...(videos || [])]
    .sort((a, b) => (b.views || 0) - (a.views || 0))
    .slice(0, 5)
    .map(v => ({ id: v.id, title: v.title, views: v.views || 0, grade: v.grade }));

  res.json({
    success: true,
    stats: { totalVideos, totalStudents, totalViews, avgViewsPerVideo, activeSubscriptions, gradeDistribution, tierDistribution, topVideos },
  });
});

// POST /api/functions/getAllUsers - Admin only, list all users with details
app.post('/api/functions/getAllUsers', requireAdmin, async (req, res) => {
  const { data: users, error } = await supabase
    .from('users')
    .select('id,email,full_name,phone_number,grade,role,subscription_tier,subscription_active,subscription_end_date,subscription_grade,trial_end_date,xp,level,current_streak,longest_streak,created_at')
    .order('created_at', { ascending: false });
  
  if (error) return res.status(500).json({ error: 'Could not fetch users.' });
  res.json({ success: true, users: users || [] });
});

// POST /api/functions/updateUserRole - Admin only, change user role
app.post('/api/functions/updateUserRole', requireAdmin, async (req, res) => {
  const { user_id, role } = req.body;
  
  if (!user_id) return res.status(400).json({ error: 'user_id is required' });
  if (!role || !['student', 'teacher', 'admin'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role. Must be student, teacher, or admin.' });
  }
  
  // Prevent admin from removing their own admin role
  if (req.user.id === user_id && role !== 'admin') {
    return res.status(400).json({ error: 'Cannot remove your own admin role.' });
  }

  const { data: target, error: targetError } = await supabase.from('users')
    .select('role').eq('id', user_id).maybeSingle();
  if (targetError) {
    console.error('Admin role lookup failed:', targetError.message);
    return res.status(503).json({ error: 'Could not update this account role. Please try again later.' });
  }
  if (!target) return res.status(404).json({ error: 'User not found.' });
  if (!(await ensureAdministratorRemains(target.role, role, res))) return;
  
  const { data, error } = await supabase
    .from('users')
    .update({ role })
    .eq('id', user_id)
    .select('id,email,full_name,role')
    .single();
  
  if (error) return res.status(500).json({ error: 'Could not update user role.' });
  if (!data) return res.status(404).json({ error: 'User not found.' });
  
  res.json({ success: true, user: data });
});

// POST /api/functions/sendNewVideoNotifications
app.post('/api/functions/sendNewVideoNotifications', requireAdmin, async (req, res) => {
  const { video_id } = req.body;
  if (!video_id) return res.status(400).json({ error: 'video_id is required' });

  const { data: video, error: videoError } = await supabase.from('videos')
    .select('id,title,grade,tier')
    .eq('id', video_id)
    .maybeSingle();
  if (videoError) {
    console.error('New video notification lookup failed:', videoError.message);
    return res.status(503).json({ error: 'Could not load the uploaded lesson for notifications.' });
  }
  if (!video) return res.status(404).json({ error: 'Uploaded lesson not found.' });

  const { data: allUsers, error: usersError } = await supabase.from('users')
    .select('email,role,email_verified,grade,subscription_grade,trial_end_date,subscription_active,subscription_tier,subscription_end_date');
  if (usersError) {
    console.error('New video notification recipients could not be loaded:', usersError.message);
    return res.status(503).json({ error: 'Could not load eligible lesson recipients.' });
  }
  const targets = (allUsers || []).filter((user) => (
    user.role === 'student'
    && user.email
    && user.email !== req.user.email
    && user.email_verified !== false
    && userHasVideoAccess(user, video)
  ));

  let count = 0;
  let failed = 0;
  for (const u of targets) {
    const { error } = await supabase.from('notifications').insert({
      id: uuidv4(),
      user_email: u.email,
      video_id: video.id,
      message: `📚 New ${video.grade} lesson: "${video.title}"`,
      is_read: false,
    });
    if (!error) count++;
    else {
      failed++;
      console.error('New video notification could not be created:', error.message);
    }
  }

  res.json({ success: failed === 0, notifications_sent: count, notifications_failed: failed });
});

// POST /api/functions/validateVideoUpload
app.post('/api/functions/validateVideoUpload', requireAdmin, (req, res) => {
  const { title, grade, tier } = req.body;
  if (!title || !grade || !tier) {
    return res.status(400).json({ error: 'title, grade and tier are required' });
  }
  const validGrades = ['Grade 10', 'Grade 11', 'Grade 12'];
  if (!validGrades.includes(grade)) return res.status(400).json({ error: 'Invalid grade' });
  const validTiers = ['Standard', 'Premium'];
  if (!validTiers.includes(tier)) return res.status(400).json({ error: 'Invalid tier' });
  res.json({ success: true, message: 'Validation passed', uploader: req.user.full_name });
});

// ─── PayFast Webhook ──────────────────────────────────────────────────────────
const PAYFAST_PLANS = { Standard: 100, Premium: 150 };
const PAYFAST_GRADES = ['Grade 10', 'Grade 11', 'Grade 12'];
const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

app.post('/api/payfast-checkout', limiter(60_000, 30, 'Too many checkout attempts.'), async (req, res) => {
  const raw = req.body || {};
  const { merchantId, merchantKey, passphrase } = getPayfastCredentials();
  if (!merchantId || !merchantKey || !passphrase) {
    return res.status(503).json({ error: 'Payments are not configured.' });
  }

  const allowedFields = [
    'merchant_id', 'merchant_key', 'return_url', 'cancel_url', 'notify_url',
    'name_first', 'name_last', 'email_address', 'm_payment_id', 'amount',
    'item_name', 'item_description', 'custom_str1', 'custom_str2', 'custom_str3',
    'subscription_type', 'billing_date', 'recurring_amount', 'frequency', 'cycles',
  ];
  const fieldNames = Object.keys(raw).filter((key) => key !== 'signature');
  if (
    fieldNames.length !== allowedFields.length
    || fieldNames.some((key) => !allowedFields.includes(key))
    || !safeEqual(String(raw.signature || '').toLowerCase(), generatePayfastCheckoutSignature(
      Object.fromEntries(fieldNames.map((key) => [key, raw[key]])),
      passphrase,
    ))
  ) {
    return res.status(400).json({ error: 'Invalid PayFast checkout request.' });
  }

  const fields = Object.fromEntries(fieldNames.map((key) => [key, String(raw[key] ?? '')]));
  const grade = fields.custom_str2;
  const tier = fields.custom_str3;
  const amount = Object.hasOwn(PAYFAST_PLANS, tier) ? PAYFAST_PLANS[tier] : null;
  const userId = fields.custom_str1;
  const appOrigin = getAppOrigin();
  if (
    fields.merchant_id !== String(merchantId)
    || fields.merchant_key !== String(merchantKey)
    || !PAYFAST_GRADES.includes(grade)
    || !amount
    || fields.amount !== amount.toFixed(2)
    || fields.recurring_amount !== amount.toFixed(2)
    || fields.item_name !== `${grade} ${tier} Subscription`
    || fields.item_description !== `Monthly subscription for ${grade} Mathematics - ${tier} Plan`
    || fields.subscription_type !== '1'
    || fields.frequency !== '3'
    || fields.cycles !== '0'
    || !/^\d{4}-\d{2}-\d{2}$/.test(fields.billing_date)
    || fields.billing_date < new Date().toISOString().slice(0, 10)
    || !userId
    || !/^\d+$/.test(fields.m_payment_id.slice(userId.length + 1))
    || !fields.m_payment_id.startsWith(`${userId}_`)
    || !appOrigin
    || fields.return_url !== `${appOrigin}/PaymentSuccess`
    || fields.cancel_url !== `${appOrigin}/Pricing?payment=cancelled`
    || fields.notify_url !== `${appOrigin}/api/payfast-webhook`
  ) {
    return res.status(400).json({ error: 'Invalid PayFast checkout details.' });
  }

  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id, email')
    .eq('id', userId)
    .maybeSingle();
  if (userError) {
    console.error('PayFast checkout: user lookup failed', userError.message);
    return res.status(503).json({ error: 'Unable to verify the payment account.' });
  }
  if (!user || String(user.email).toLowerCase() !== fields.email_address.toLowerCase()) {
    return res.status(400).json({ error: 'Invalid PayFast payment account.' });
  }

  const paymentData = { ...fields, signature: String(raw.signature) };
  const paymentUrl = `${payfastHost()}/eng/process`;
  res.set({
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; form-action https:; base-uri 'none'; object-src 'none'",
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
  });
  res.type('html').send(createPayfastCheckoutHtml(paymentData, paymentUrl));
});

app.post('/api/payfast-webhook', limiter(60_000, 120, 'Too many requests.'), express.urlencoded({ extended: true, limit: '20kb' }), async (req, res) => {
  try {
    const raw = req.body || {};
    const { merchantId, passphrase } = getPayfastCredentials();
    if (!merchantId || !passphrase) return res.status(503).send('Payments not configured');

    // PayFast signs the submitted field order, excluding the signature itself.
    const signatureFields = Object.fromEntries(Object.entries(raw).filter(([key]) => key !== 'signature'));
    const expectedSignature = generatePayfastSignature(signatureFields, passphrase);
    if (!safeEqual(String(raw.signature || '').toLowerCase(), expectedSignature)) {
      console.error('PayFast ITN: invalid signature');
      return res.status(400).send('Invalid signature');
    }
    const paramString = Object.entries(signatureFields)
      .map(([key, value]) => `${key}=${pfEncode(value ?? '')}`)
      .join('&');

    // 2. The notification must be for our merchant account.
    if (String(raw.merchant_id) !== String(merchantId)) {
      console.error('PayFast ITN: merchant mismatch');
      return res.status(400).send('Invalid merchant');
    }

    // 3. Ask PayFast to confirm it really sent this notification (replaces fragile IP allow-lists).
    const confirm = await fetch(`${payfastHost()}/eng/query/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: paramString,
      signal: AbortSignal.timeout(10_000),
    });
    if ((await confirm.text()).trim() !== 'VALID') {
      console.error('PayFast ITN: server confirmation failed');
      return res.status(400).send('Not confirmed');
    }

    const pfPaymentId = String(raw.pf_payment_id || '');
    if (!pfPaymentId) return res.status(400).send('Missing payment id');

    const userId = String(raw.custom_str1 || '');
    const grade = raw.custom_str2;
    const tier = raw.custom_str3;
    const amount = parseFloat(raw.amount_gross);
    const planOk = PAYFAST_GRADES.includes(grade) && PAYFAST_PLANS[tier] !== undefined;

    // 4. Record the payment once. A replayed notification hits the unique key.
    const paymentRow = {
      id: uuidv4(),
      pf_payment_id: pfPaymentId,
      m_payment_id: raw.m_payment_id || null,
      user_id: userId || null,
      grade: grade || null,
      tier: tier || null,
      amount: Number.isFinite(amount) ? amount : null,
      status: raw.payment_status || null,
    };
    const { data: insertedPayment, error: insertError } = await supabase.from('payments').insert(paymentRow).select().maybeSingle();
    let payment = insertedPayment || paymentRow;
    if (insertError) {
      if (insertError.code === '23505') {
        const { data: existingPayment, error: existingError } = await supabase.from('payments')
          .select('*').eq('pf_payment_id', pfPaymentId).maybeSingle();
        if (existingError || !existingPayment) throw existingError || new Error('Payment record unavailable');
        if (existingPayment.applied_at) return res.send('OK');
        if (raw.payment_status !== 'COMPLETE' && existingPayment.status === 'COMPLETE') return res.send('OK');

        const { data: updatedPayment, error: updatePaymentError } = await supabase.from('payments')
          .update({
            m_payment_id: raw.m_payment_id || null,
            user_id: userId || null,
            grade: grade || null,
            tier: tier || null,
            amount: Number.isFinite(amount) ? amount : null,
            status: raw.payment_status || null,
          })
          .eq('pf_payment_id', pfPaymentId)
          .is('applied_at', null)
          .select()
          .maybeSingle();
        if (updatePaymentError) throw updatePaymentError;
        payment = updatedPayment || existingPayment;
      } else {
        throw insertError;
      }
    }

    if (payment.applied_at) return res.send('OK');
    if (raw.payment_status !== 'COMPLETE') return res.send('OK');
    if (payment.applied_at) return res.send('OK');

    if (!userId || !planOk || !Number.isFinite(amount) || Math.abs(amount - PAYFAST_PLANS[tier]) > 0.01) {
      console.error('PayFast ITN: amount/plan mismatch');
      return res.status(400).send('Invalid payment details');
    }

    const { data: application, error: activationError } = await supabase.rpc('apply_payfast_payment', {
      p_pf_payment_id: pfPaymentId,
      p_user_id: userId,
      p_grade: grade,
      p_tier: tier,
      p_amount: amount,
    });
    if (activationError) {
      console.error('PayFast ITN: subscription activation failed:', activationError.message);
      return res.status(503).send('Subscription activation failed');
    }
    const result = application?.[0];
    if (result?.reason === 'already_applied') return res.send('OK');
    if (result?.reason === 'user_not_found') {
      console.error('PayFast ITN: unknown user');
      return res.status(400).send('Unknown user');
    }
    if (!result?.applied) {
      console.error('PayFast ITN: payment could not be applied:', result?.reason || 'No result');
      return res.status(503).send('Subscription activation failed');
    }

    const { error: notificationError } = await supabase.from('notifications').insert({
      id: uuidv4(),
      user_email: result.user_email,
      message: `Your ${grade} ${tier} subscription is now active!`,
      is_read: false,
    });
    if (notificationError) {
      console.error('PayFast ITN: could not create activation notification:', notificationError.message);
    }

    res.send('OK');
  } catch (error) {
    console.error('Webhook error:', error?.message || error);
    res.status(500).send('Webhook processing failed');
  }
});

// ─── File Upload ──────────────────────────────────────────────────────────────
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 500 * 1024 * 1024, files: 1 } });
const PUBLIC_BUCKET = 'prince-math';
const PRIVATE_BUCKET = 'prince-math-private';

app.get('/api/videos/:id/stream', async (req, res) => {
  const { token } = req.query;
  if (typeof token !== 'string') return res.status(401).json({ error: 'Video access has expired. Reload the lesson to continue.' });

  let claims;
  try {
    claims = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ error: 'Video access has expired. Reload the lesson to continue.' });
  }
  if (claims.purpose !== 'video_stream' || claims.video_id !== req.params.id) {
    return res.status(403).json({ error: 'This video link is not valid for this lesson.' });
  }

  const { data: user, error: userError } = await supabase.from('users')
    .select('*').eq('id', claims.sub).maybeSingle();
  if (userError) {
    console.error('Video access account lookup failed:', userError.message);
    return res.status(503).json({ error: 'Video access could not be verified. Please try again.' });
  }
  if (!user || (user.password_changed_at && claims.iat * 1000 < new Date(user.password_changed_at).getTime() - 1000)) {
    return res.status(401).json({ error: 'Video access has expired. Reload the lesson to continue.' });
  }

  const { data: video, error: videoError } = await supabase.from('videos')
    .select('id,video_url').eq('id', req.params.id).maybeSingle();
  if (videoError) {
    console.error('Video stream lookup failed:', videoError.message);
    return res.status(503).json({ error: 'The video could not be loaded. Please try again.' });
  }
  if (!video || typeof video.video_url !== 'string' || !video.video_url.startsWith('private:')) {
    return res.status(404).json({ error: 'Video not found.' });
  }
  if (!userHasVideoAccess(user, video)) {
    return res.status(403).json({ error: 'Your subscription does not include this lesson.' });
  }

  const requestedRange = req.get('range');
  if (requestedRange && !/^bytes=\d*-\d*$/.test(requestedRange)) {
    return res.status(416).set('Accept-Ranges', 'bytes').end();
  }

  const signedUrl = await signPrivate(video.video_url, 60);
  if (!signedUrl) return res.status(503).json({ error: 'The video could not be prepared. Please try again.' });

  let upstream;
  try {
    upstream = await fetch(signedUrl, {
      headers: requestedRange ? { Range: requestedRange } : {},
    });
  } catch (error) {
    console.error('Video storage request failed:', error.name || 'NetworkError');
    return res.status(503).json({ error: 'The video could not be loaded. Please try again.' });
  }
  if (!upstream.ok || !upstream.body) {
    console.error('Video storage returned an unsuccessful response:', upstream.status);
    return res.status(503).json({ error: 'The video could not be loaded. Please try again.' });
  }

  res.status(upstream.status);
  for (const header of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
    const value = upstream.headers.get(header);
    if (value) res.set(header, value);
  }
  res.set({
    'Cache-Control': 'private, no-store',
    'Content-Disposition': 'inline',
    'X-Content-Type-Options': 'nosniff',
  });
  Readable.fromWeb(upstream.body).on('error', () => res.destroy()).pipe(res);
});

const bucketReadiness = new Map();
function ensureBucket(bucket, isPublic) {
  if (!bucketReadiness.has(bucket)) {
    const ready = supabase.storage.createBucket(bucket, { public: isPublic })
    .then(({ error }) => {
      if (error && !/already exists|duplicate/i.test(error.message)) {
        throw error;
      }
    })
    .catch((error) => {
      bucketReadiness.delete(bucket);
      throw error;
    });
    bucketReadiness.set(bucket, ready);
  }
  return bucketReadiness.get(bucket);
}

app.post('/api/upload', requireAdmin, limiter(60_000, 30, 'Too many uploads. Please wait.'), upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file provided' });

  const kind = req.query.kind === 'notes' ? 'notes' : req.file.mimetype.startsWith('image/') ? 'image' : 'video';
  const validationError = getUploadValidationError(kind, req.file.mimetype, req.file.originalname, req.file.size);
  if (validationError) return res.status(validationError.status).json({ error: validationError.message });

  const ext = req.file.originalname.split('.').pop().toLowerCase();
  const fileName = `${kind}/${uuidv4()}.${ext}`;
  try {
    const isPrivate = kind !== 'image';
    const bucket = isPrivate ? PRIVATE_BUCKET : PUBLIC_BUCKET;
    await ensureBucket(bucket, !isPrivate);
    const { error } = await supabase.storage.from(bucket).upload(fileName, req.file.buffer, {
      contentType: req.file.mimetype,
      upsert: false,
    });
    if (error) return res.status(500).json({ error: 'Upload failed. Please try again.' });
    if (isPrivate) return res.json({ file_url: `private:${fileName}` });
    const { data: { publicUrl } } = supabase.storage.from(bucket).getPublicUrl(fileName);
    res.json({ file_url: publicUrl });
  } catch (err) {
    console.error('Upload error:', err.message);
    res.status(500).json({ error: 'Upload failed. Please try again.' });
  }
});

app.post('/api/uploads/sign', requireAdmin, limiter(60_000, 30, 'Too many uploads. Please wait.'), async (req, res) => {
  const { name, contentType, size } = req.body || {};
  if (typeof name !== 'string' || typeof contentType !== 'string' || !Number.isSafeInteger(size) || size <= 0) {
    return res.status(400).json({ error: 'A file name, content type, and positive file size are required.' });
  }

  const kind = req.body?.kind === 'notes'
    ? 'notes'
    : req.body?.kind === 'image' || contentType.startsWith('image/')
      ? 'image'
      : 'video';

  const validationError = getUploadValidationError(kind, contentType, name, size);
  if (validationError) return res.status(validationError.status).json({ error: validationError.message });

  const extension = name.split('.').pop().toLowerCase();
  const filePath = `${kind}/${uuidv4()}.${extension}`;
  const isPrivate = kind !== 'image';
  const bucket = isPrivate ? PRIVATE_BUCKET : PUBLIC_BUCKET;

  try {
    await ensureBucket(bucket, !isPrivate);
    const { data, error } = await supabase.storage.from(bucket).createSignedUploadUrl(filePath);
    if (error) {
      console.error('Signed upload URL creation failed:', error.message);
      return res.status(503).json({ error: 'Could not prepare the upload. Please try again.' });
    }

    const file_url = isPrivate
      ? `private:${filePath}`
      : supabase.storage.from(bucket).getPublicUrl(filePath).data.publicUrl;
    res.json({ signedUrl: data.signedUrl, file_url });
  } catch (error) {
    console.error('Signed upload preparation failed:', error.message);
    res.status(503).json({ error: 'Could not prepare the upload. Please try again.' });
  }
});

app.post('/api/profile/media/sign', requireAuth, limiter(60_000, 30, 'Too many uploads. Please wait.'), async (req, res) => {
  const { slot, name, contentType, size } = req.body || {};
  const isValidSlot = typeof slot === 'string' && Object.prototype.hasOwnProperty.call(PROFILE_PHOTO_FIELDS, slot);
  const folder = isValidSlot ? PROFILE_PHOTO_FIELDS[slot] : null;
  if (!folder || typeof name !== 'string' || typeof contentType !== 'string' || !Number.isSafeInteger(size) || size <= 0) {
    return res.status(400).json({ error: 'Choose a profile photo and upload a valid image file.' });
  }

  const validationError = getUploadValidationError('profilePhoto', contentType, name, size);
  if (validationError) return res.status(validationError.status).json({ error: validationError.message });

  const extension = name.split('.').pop().toLowerCase();
  const filePath = `profiles/${req.user.id}/${folder}/${uuidv4()}.${extension}`;
  try {
    await ensureBucket(PUBLIC_BUCKET, true);
    const { data, error } = await supabase.storage.from(PUBLIC_BUCKET).createSignedUploadUrl(filePath);
    if (error) {
      console.error('Profile photo upload URL creation failed:', error.message);
      return res.status(503).json({ error: 'Could not prepare your photo upload. Please try again.' });
    }

    const file_url = supabase.storage.from(PUBLIC_BUCKET).getPublicUrl(filePath).data.publicUrl;
    res.json({ signedUrl: data.signedUrl, file_url });
  } catch (error) {
    console.error('Profile photo upload preparation failed:', error.message);
    res.status(503).json({ error: 'Could not prepare your photo upload. Please try again.' });
  }
});

// ─── Limited notes downloads ─────────────────────────────────────────────────
const downloadLimit = (value, fallback) => {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
};
const DOWNLOAD_LIMIT_PER_DAY = downloadLimit(process.env.DOWNLOAD_LIMIT_PER_DAY, 5);
const DOWNLOAD_LIMIT_PER_LESSON = downloadLimit(process.env.DOWNLOAD_LIMIT_PER_LESSON, 3);

app.post('/api/functions/downloadNotes', requireAuth, async (req, res) => {
  const { video_id } = req.body;
  if (!video_id) return res.status(400).json({ error: 'video_id is required' });

  const { data: video } = await supabase.from('videos').select('*').eq('id', video_id).maybeSingle();
  if (!video || !video.notes_url) return res.status(404).json({ error: 'No notes available for this lesson.' });
  if (!userHasVideoAccess(req.user, video)) {
    return res.status(403).json({ error: 'Subscribe to unlock this lesson’s notes.' });
  }

  const isStaff = req.user.role === 'admin';
  let remaining = null;
  let url = video.notes_url;
  if (url.startsWith('private:')) {
    const notesPath = url.slice('private:'.length);
    const requestedExtension = notesPath.split('.').pop()?.toLowerCase();
    const extension = ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'].includes(requestedExtension)
      ? requestedExtension
      : 'pdf';
    const downloadName = (video.title || 'notes').replace(/[^\w -]/g, '') || 'notes';
    const { data, error } = await supabase.storage.from(PRIVATE_BUCKET)
      .createSignedUrl(notesPath, 60, { download: `${downloadName}.${extension}` });
    if (error) return res.status(500).json({ error: 'Could not prepare the download.' });
    url = data.signedUrl;
  }

  if (!isStaff) {
    const { data: reservation, error: reservationError } = await supabase.rpc('reserve_note_download', {
      p_user_email: req.user.email,
      p_video_id: video_id,
      p_daily_limit: DOWNLOAD_LIMIT_PER_DAY,
      p_lesson_limit: DOWNLOAD_LIMIT_PER_LESSON,
    });
    if (reservationError) {
      console.error('Download allowance could not be reserved:', reservationError.message);
      return res.status(503).json({ error: 'Could not check your download allowance. Please try again later.' });
    }

    const result = reservation?.[0];
    if (!result?.allowed) {
      if (result?.reason === 'daily_limit') {
        return res.status(429).json({
          error: `Daily limit reached (${DOWNLOAD_LIMIT_PER_DAY} downloads per 24 hours). Try again tomorrow.`,
          remaining: 0,
        });
      }
      if (result?.reason === 'lesson_limit') {
        return res.status(429).json({
          error: `You have downloaded these notes ${DOWNLOAD_LIMIT_PER_LESSON} times already today.`,
          remaining: 0,
        });
      }
      return res.status(403).json({ error: 'Your download allowance could not be verified.' });
    }
    remaining = result.remaining;
  }
  res.json({ url, remaining: remaining ?? null, limit: DOWNLOAD_LIMIT_PER_DAY });
});

// ─── Helpers ──────────────────────────────────────────────────────────────────
function normalise(row) {
  if (!row) return row;
  // Expose created_at as created_date for frontend compatibility
  return { ...row, created_date: row.created_date || row.created_at };
}

// ─── Error handler ────────────────────────────────────────────────────────────
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, _req, res, _next) => {
  if (err?.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'File too large.' });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body.' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large.' });
  console.error('Unhandled error:', err?.message);
  res.status(500).json({ error: 'Something went wrong.' });
});

// ─── Export ───────────────────────────────────────────────────────────────────
export default app;
