import { Router } from 'express';
import { supabase } from '../lib/supabase.js';
import { authenticate } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { AuthenticatedRequest } from '../types/index.js';
import { calculateJobMatches } from '../utils/jobMatching.js';

const router = Router();
router.use(authenticate);

type ExternalJob = {
  id: string;
  title: string;
  company_name: string;
  location: string;
  country: string | null;
  province: string | null;
  city: string | null;
  postal_code: string | null;
  work_arrangement: string | null;
  employment_type: string;
  description: string;
  requirements: string[];
  responsibilities: string[];
  benefits: string[];
  source_name: string;
  source_url: string;
  posted_date: string;
  scraped_at: string;
  is_active: boolean;
  is_verified: boolean;
};

async function fetchJson(url: string, timeoutMs = 8000): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json', 'User-Agent': 'Talentra-Job-Search/1.0' } });
    if (!response.ok) throw new Error(`Source returned ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchText(url: string, timeoutMs = 8000): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/xml,text/xml,text/html;q=0.9,application/json;q=0.8', 'User-Agent': 'Talentra-Job-Search/1.0' }
    });
    if (!response.ok) throw new Error(`Source returned ${response.status}`);
    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}

function templateUrl(template: string, q: string, location: string): string {
  return template
    .replace(/\{q\}|\{query\}/gi, encodeURIComponent(q))
    .replace(/\{location\}/gi, encodeURIComponent(location));
}

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseFeedItems(text: string, provider: string): ExternalJob[] {
  const items: ExternalJob[] = [];
  try {
    const parsed = JSON.parse(text);
    const rows = Array.isArray(parsed) ? parsed
      : Array.isArray((parsed as { data?: unknown }).data) ? (parsed as { data: unknown[] }).data
      : Array.isArray((parsed as { jobs?: unknown }).jobs) ? (parsed as { jobs: unknown[] }).jobs
      : [];
    for (const raw of rows) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Record<string, unknown>;
      const job = externalJob({
        title: item.title || item.name || item.position,
        company_name: item.company_name || item.companyName || item.company,
        location: item.location || item.city,
        country: item.country,
        province: item.province || item.state,
        city: item.city,
        postal_code: item.postal_code || item.postalCode || item.zip,
        work_arrangement: item.work_arrangement || item.workArrangement || (item.remote === true ? 'remote' : null),
        employment_type: item.employment_type || item.employmentType,
        description: item.description || item.summary,
        source_url: item.source_url || item.sourceUrl || item.url || item.link,
        posted_date: item.posted_date || item.postedDate || item.date,
      }, provider);
      if (job) items.push(job);
    }
  } catch {
    const itemMatches = text.match(/<item[\s\S]*?<\/item>/gi) || text.match(/<entry[\s\S]*?<\/entry>/gi) || [];
    for (const item of itemMatches) {
      const tag = (name: string): string => {
        const match = item.match(new RegExp(`<${name}(?:[^>]*)>([\\s\\S]*?)<\\/${name}>`, 'i'));
        return match ? decodeXml(match[1]) : '';
      };
      const linkMatch = item.match(/<link[^>]*href=["']([^"']+)["']/i)
        || item.match(/<link[^>]*>([\s\S]*?)<\/link>/i)
        || item.match(/<guid[^>]*>([\s\S]*?)<\/guid>/i);
      const sourceUrl = decodeXml(linkMatch?.[1] || '').trim();
      const job = externalJob({
        title: tag('title'),
        company_name: tag('author') || tag('company') || 'Independent employer',
        location: tag('location') || 'South Africa',
        description: tag('description') || tag('summary') || tag('content'),
        source_url: sourceUrl,
        posted_date: tag('pubDate') || tag('published') || tag('updated'),
      }, provider);
      if (job) items.push(job);
    }
  }
  return items;
}

function externalJob(data: Record<string, unknown>, source: string): ExternalJob | null {
  const url = typeof data.source_url === 'string' ? data.source_url : '';
  const title = typeof data.title === 'string' ? data.title.trim() : '';
  const company = typeof data.company_name === 'string' ? data.company_name.trim() : '';
  if (!/^https:\/\/[^/\s]+/i.test(url) || !title) return null;
  return {
    id: `external-${source.toLowerCase().replace(/[^a-z0-9]+/g,'-')}-${Buffer.from(url).toString('base64url').slice(0,24)}`,
    title,
    company_name: company || 'Independent employer',
    location: typeof data.location === 'string' && data.location.trim() ? data.location : 'Remote',
    country: typeof data.country === 'string' && data.country.trim() ? data.country.trim() : null,
    province: typeof data.province === 'string' && data.province.trim() ? data.province.trim() : null,
    city: typeof data.city === 'string' && data.city.trim() ? data.city.trim() : null,
    postal_code: typeof data.postal_code === 'string' && data.postal_code.trim() ? data.postal_code.trim() : null,
    work_arrangement: typeof data.work_arrangement === 'string' ? data.work_arrangement : null,
    employment_type: typeof data.employment_type === 'string' ? data.employment_type : 'Not specified',
    description: typeof data.description === 'string' ? data.description.slice(0, 12000) : '',
    requirements: [],
    responsibilities: [],
    benefits: [],
    source_name: source,
    source_url: url,
    posted_date: typeof data.posted_date === 'string' ? data.posted_date : new Date().toISOString(),
    scraped_at: new Date().toISOString(),
    is_active: true,
    is_verified: false,
  };
}

function matchesEmploymentType(type: string, text: string): boolean {
  const patterns: Record<string, RegExp> = {
    full_time: /\b(full[- ]time|permanent)\b/i,
    part_time: /\bpart[- ]time\b/i,
    contract: /\b(contract|freelance)\b/i,
    internship: /\bintern(ship)?\b/i,
    learnership: /\blearnership\b/i,
    graduate: /\bgraduate\b/i,
    temporary: /\b(temporary|fixed[- ]term)\b/i
  };
  return patterns[type]?.test(text) ?? true;
}

async function searchExternalPortals(q: string, location: string): Promise<ExternalJob[]> {
  const results: ExternalJob[] = [];
  const museUrl = `https://www.themuse.com/api/public/jobs?page=1&page_size=20&api_key=&${new URLSearchParams({
    ...(q ? { search: q } : {}),
    ...(location ? { location } : {})
  }).toString()}`;
  const arbeitUrl = `https://arbeitnow.com/api/job-board-api?${new URLSearchParams({ ...(q ? { search: q } : {}) }).toString()}`;

  const [museResult, arbeitResult, remoteResult] = await Promise.allSettled([
    fetchJson(museUrl),
    fetchJson(arbeitUrl),
    fetchJson('https://remoteok.com/api'),
  ]);

  if (museResult.status === 'fulfilled') {
    const muse = museResult.value as { results?: Array<Record<string, unknown>> };
    for (const item of muse.results || []) {
      const locations = Array.isArray(item.locations) ? item.locations as Array<{ name?: string }> : [];
      const company = item.company as { name?: string } | undefined;
      const refs = item.refs as { landing_page?: string } | undefined;
      const job = externalJob({
        title: item.name,
        company_name: company?.name,
        location: locations.map(entry => entry.name).filter(Boolean).join(', ') || location,
        work_arrangement: /remote/i.test(locations.map(entry => entry.name).join(' ')) ? 'remote' : null,
        employment_type: 'Full-time',
        description: typeof item.contents === 'string' ? item.contents.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '',
        source_url: refs?.landing_page,
        posted_date: item.publication_date,
      }, 'The Muse');
      if (job) results.push(job);
    }
  }

  if (arbeitResult.status === 'fulfilled') {
    const arbeit = arbeitResult.value as { data?: Array<Record<string, unknown>> };
    for (const item of arbeit.data || []) {
      const job = externalJob({
        title: item.title,
        company_name: item.company_name,
        location: item.location,
        work_arrangement: item.remote === true ? 'remote' : null,
        employment_type: Array.isArray(item.job_types) ? (item.job_types as unknown[]).join(', ') : 'Full-time',
        description: typeof item.description === 'string' ? item.description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '',
        source_url: item.url,
      }, 'Arbeitnow');
      if (job) results.push(job);
    }
  }

  if (remoteResult.status === 'fulfilled') {
    const remoteRows = remoteResult.value;
    if (Array.isArray(remoteRows)) {
      for (const item of remoteRows.slice(1, 51) as Array<Record<string, unknown>>) {
        const haystack = `${item.position || ''} ${item.company || ''} ${Array.isArray(item.tags) ? item.tags.join(' ') : ''}`.toLowerCase();
        if (q && !q.toLowerCase().split(/\s+OR\s+|\s+/).filter(Boolean).some(term => haystack.includes(term))) continue;
        const job = externalJob({
          title: item.position,
          company_name: item.company,
          location: typeof item.location === 'string' && item.location ? item.location : 'Remote',
          work_arrangement: 'remote',
          employment_type: 'Full-time',
          description: typeof item.description === 'string' ? item.description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '',
          source_url: item.url,
          posted_date: typeof item.date === 'string' ? item.date : undefined,
        }, 'Remote OK');
        if (job) results.push(job);
      }
    }
  }

  const configuredFeeds: Array<{ provider: string; envName: 'LINKEDIN_JOBS_FEED_URL' | 'INDEED_JOBS_FEED_URL' | 'PNET_JOBS_FEED_URL' }> = [
    { provider: 'LinkedIn', envName: 'LINKEDIN_JOBS_FEED_URL' },
    { provider: 'Indeed', envName: 'INDEED_JOBS_FEED_URL' },
    { provider: 'PNet', envName: 'PNET_JOBS_FEED_URL' },
  ];
  const feedResults = await Promise.allSettled(configuredFeeds.map(async ({ provider, envName }) => {
    const template = envName === 'INDEED_JOBS_FEED_URL'
      ? (process.env[envName] || 'https://za.indeed.com/rss?q={q}&l={location}')
      : process.env[envName];
    if (!template) return [];
    const url = templateUrl(template, q, location);
    const text = await fetchText(url);
    return parseFeedItems(text, provider);
  }));
  for (const result of feedResults) {
    if (result.status === 'fulfilled') results.push(...result.value);
  }

  return results;
}

router.get('/', async (req, res, next) => {
  try {
    const { q, country, province, city, postalCode, arrangement, type, experience } = req.query;
    let query = supabase.from('job_listings').select('*')
      .eq('is_active', true)
      .eq('is_verified', true)
      .not('source_name', 'is', null)
      .like('source_url', 'https://%')
      .order('posted_date', { ascending: false });
    if (country) query = query.ilike('country', `%${String(country)}%`);
    if (province) query = query.ilike('province', String(province));
    if (city) query = query.ilike('city', String(city));
    if (postalCode) query = query.ilike('postal_code', `%${String(postalCode)}%`);
    if (arrangement) query = query.eq('work_arrangement', String(arrangement));
    if (type) query = query.eq('employment_type', String(type));
    if (experience) query = query.eq('experience_level', String(experience));
    if (q) query = query.or(`title.ilike.%${String(q)}%,company_name.ilike.%${String(q)}%,description.ilike.%${String(q)}%`);
    const { data, error } = await query;
    if (error) throw error;
    const today = new Date().toISOString().slice(0, 10);
    const jobs = (data || []).filter((job) =>
      !/\.example(?:\/|$)/i.test(job.source_url || '')
      && (!job.closing_date || String(job.closing_date).slice(0, 10) >= today)
    );
    res.json({ success: true, data: jobs });
  } catch (error) { next(error); }
});

router.get('/search', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const location = typeof req.query.location === 'string' ? req.query.location.trim() : '';
    const country = typeof req.query.country === 'string' ? req.query.country.trim() : '';
    const province = typeof req.query.province === 'string' ? req.query.province.trim() : '';
    const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
    const postalCode = typeof req.query.postalCode === 'string' ? req.query.postalCode.trim() : '';
    const searchLocation = [city, province, country, postalCode].filter(Boolean).join(', ') || location;
    const arrangement = typeof req.query.arrangement === 'string' ? req.query.arrangement.trim() : '';
    const employmentType = typeof req.query.employmentType === 'string' ? req.query.employmentType.trim() : '';
    const category = req.query.category === 'student' ? 'student' : '';
    const employmentTypeFilters: Record<string, { search: string; filter: string }> = {
      full_time: {
        search: 'full-time',
        filter: 'employment_type.ilike.%full-time%,employment_type.ilike.%full time%,employment_type.ilike.%permanent%'
      },
      part_time: {
        search: 'part-time',
        filter: 'employment_type.ilike.%part-time%,employment_type.ilike.%part time%'
      },
      contract: {
        search: 'contract',
        filter: 'employment_type.ilike.%contract%,employment_type.ilike.%freelance%'
      },
      internship: {
        search: 'internship',
        filter: 'employment_type.ilike.%intern%,title.ilike.%intern%,description.ilike.%intern%'
      },
      learnership: {
        search: 'learnership',
        filter: 'employment_type.ilike.%learnership%,title.ilike.%learnership%,description.ilike.%learnership%'
      },
      graduate: {
        search: 'graduate programme',
        filter: 'employment_type.ilike.%graduate%,title.ilike.%graduate%,description.ilike.%graduate%'
      },
      temporary: {
        search: 'temporary',
        filter: 'employment_type.ilike.%temporary%,employment_type.ilike.%fixed-term%'
      }
    };
    if (employmentType && !employmentTypeFilters[employmentType]) {
      throw new AppError(400, 'Choose a valid job type.');
    }
    const searchText = category
      ? 'graduate OR internship OR learnership OR bursary OR scholarship OR student'
      : [q, employmentType ? employmentTypeFilters[employmentType].search : ''].filter(Boolean).join(' ');

    let databaseQuery = supabase.from('job_listings').select('*')
      .eq('is_active', true)
      .eq('is_verified', true)
      .not('source_name', 'is', null)
      .like('source_url', 'https://%')
      .order('posted_date', { ascending: false });
    if (arrangement) databaseQuery = databaseQuery.eq('work_arrangement', arrangement);
    if (q && !category) databaseQuery = databaseQuery.or(`title.ilike.%${q}%,company_name.ilike.%${q}%,description.ilike.%${q}%`);
    if (employmentType) databaseQuery = databaseQuery.or(employmentTypeFilters[employmentType].filter);
    if (country) databaseQuery = databaseQuery.ilike('country', `%${country}%`);
    if (province) databaseQuery = databaseQuery.ilike('province', `%${province}%`);
    if (city) databaseQuery = databaseQuery.ilike('city', `%${city}%`);
    if (postalCode) databaseQuery = databaseQuery.ilike('postal_code', `%${postalCode}%`);
    if (location && !country && !province && !city && !postalCode) {
      databaseQuery = databaseQuery.or(`location.ilike.%${location}%,city.ilike.%${location}%,province.ilike.%${location}%`);
    }

    const [databaseResult, externalJobs] = await Promise.all([
      databaseQuery,
      searchExternalPortals(searchText, searchLocation),
    ]);
    if (databaseResult.error) throw databaseResult.error;

    const today = new Date().toISOString().slice(0, 10);
    const databaseJobs = (databaseResult.data || []).filter((job) =>
      !/\.example(?:\/|$)/i.test(job.source_url || '')
      && (!job.closing_date || String(job.closing_date).slice(0, 10) >= today)
    );
    const externalFiltered = externalJobs.filter(job => {
      if (category && !/\b(graduate|intern(ship)?|learnership|bursar(y|ies)|scholarship|student|work-integrated learning|wil)\b/i.test(`${job.title} ${job.description} ${job.employment_type}`)) return false;
      const jobTypeText = `${job.title} ${job.description} ${job.employment_type}`;
      if (employmentType && !matchesEmploymentType(employmentType, jobTypeText)) return false;
      const locationText = `${job.location} ${job.country || ''} ${job.province || ''} ${job.city || ''} ${job.postal_code || ''}`.toLowerCase();
      if (country && !locationText.includes(country.toLowerCase())) return false;
      if (province && !locationText.includes(province.toLowerCase())) return false;
      if (city && !locationText.includes(city.toLowerCase())) return false;
      if (postalCode && !locationText.includes(postalCode.toLowerCase())) return false;
      if (!arrangement) return true;
      if (arrangement === 'remote') return job.work_arrangement === 'remote';
      return true;
    });
    const databaseFiltered = databaseJobs.filter(job =>
      (!category || /\b(graduate|intern(ship)?|learnership|bursar(y|ies)|scholarship|student|work-integrated learning|wil)\b/i.test(`${job.title} ${job.description || ''} ${job.employment_type || ''}`))
      && (!employmentType || matchesEmploymentType(
        employmentType,
        `${job.title} ${job.description || ''} ${job.employment_type || ''}`
      ))
    );
    const combined = [...databaseFiltered, ...externalFiltered];
    const seen = new Set<string>();
    const unique = combined.filter(job => {
      const key = String(job.source_url || '').trim().toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    res.json({
      success: true,
      data: unique,
      meta: {
        externalSources: [
          'The Muse',
          'Arbeitnow',
          'Remote OK',
          ...(process.env.LINKEDIN_JOBS_FEED_URL ? ['LinkedIn'] : []),
          'Indeed',
          ...(process.env.PNET_JOBS_FEED_URL ? ['PNet'] : [])
        ],
        category: category || null,
        liveSearch: true
      }
    });
  } catch (error) { next(error); }
});

router.get('/matches', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = await calculateJobMatches(req.user!.id);
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

router.get('/saved', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { data, error } = await supabase.from('saved_jobs')
      .select('id, job_listing_id, source_url, title, company_name, location, source_name, employment_type, work_arrangement, closing_date, created_at')
      .eq('user_id', req.user!.id)
      .order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ success: true, data: data || [] });
  } catch (error) { next(error); }
});

router.post('/saved', async (req: AuthenticatedRequest, res, next) => {
  try {
    const sourceUrl = typeof req.body?.source_url === 'string' ? req.body.source_url.trim() : '';
    let parsedSourceUrl: URL;
    try {
      parsedSourceUrl = new URL(sourceUrl);
    } catch {
      throw new AppError(400, 'A valid HTTPS job source URL is required.');
    }
    if (parsedSourceUrl.protocol !== 'https:' || !parsedSourceUrl.hostname
      || parsedSourceUrl.username || parsedSourceUrl.password) {
      throw new AppError(400, 'A valid HTTPS job source URL is required.');
    }

    const jobListingId = typeof req.body?.job_listing_id === 'string' ? req.body.job_listing_id : '';
    let listing: Record<string, unknown> | null = null;
    if (jobListingId) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(jobListingId)) {
        throw new AppError(400, 'Invalid job listing reference.');
      }
      const { data, error } = await supabase.from('job_listings')
        .select('id, title, company_name, source_url, location, source_name, employment_type, work_arrangement, closing_date')
        .eq('id', jobListingId)
        .eq('is_active', true)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new AppError(404, 'Job listing is no longer available.');
      if (data.source_url !== sourceUrl) throw new AppError(400, 'Job source URL does not match the listing.');
      listing = data;
    }

    const title = listing ? String(listing.title) : (typeof req.body?.title === 'string' ? req.body.title.trim() : '');
    const companyName = listing ? String(listing.company_name) : (typeof req.body?.company_name === 'string' ? req.body.company_name.trim() : '');
    if (!title || title.length > 200 || !companyName || companyName.length > 200) {
      throw new AppError(400, 'Job title and company name are required and must be 200 characters or fewer.');
    }

    const payload = {
      user_id: req.user!.id,
      job_listing_id: listing ? String(listing.id) : null,
      source_url: sourceUrl,
      title,
      company_name: companyName,
      location: listing ? String(listing.location || '') : (typeof req.body?.location === 'string' ? req.body.location.trim().slice(0, 200) : null),
      source_name: listing ? String(listing.source_name || '') : (typeof req.body?.source_name === 'string' ? req.body.source_name.trim().slice(0, 120) : null),
      employment_type: listing ? String(listing.employment_type || '') : (typeof req.body?.employment_type === 'string' ? req.body.employment_type.trim().slice(0, 120) : null),
      work_arrangement: listing ? String(listing.work_arrangement || '') : (typeof req.body?.work_arrangement === 'string' ? req.body.work_arrangement.trim().slice(0, 120) : null),
      closing_date: listing ? listing.closing_date : null
    };
    const { data, error } = await supabase.from('saved_jobs')
      .upsert(payload, { onConflict: 'user_id,source_url' })
      .select('id, job_listing_id, source_url, title, company_name, location, source_name, employment_type, work_arrangement, closing_date, created_at')
      .single();
    if (error) throw error;
    res.status(201).json({ success: true, data });
  } catch (error) { next(error); }
});

router.delete('/saved', async (req: AuthenticatedRequest, res, next) => {
  try {
    const sourceUrl = typeof req.query.source_url === 'string' ? req.query.source_url : '';
    if (!sourceUrl) throw new AppError(400, 'Saved job source URL is required.');
    const { error } = await supabase.from('saved_jobs')
      .delete()
      .eq('user_id', req.user!.id)
      .eq('source_url', sourceUrl);
    if (error) throw error;
    res.json({ success: true, message: 'Saved job removed.' });
  } catch (error) { next(error); }
});

router.post('/:id/report', async (req: AuthenticatedRequest, res, next) => {
  try {
    const evidence = typeof req.body?.evidence === 'string' ? req.body.evidence.trim() : '';
    const submittedSourceUrl = typeof req.body?.source_url === 'string' ? req.body.source_url.trim() : '';
    if (evidence.length < 10 || evidence.length > 5000) {
      throw new AppError(400, 'Provide between 10 and 5,000 characters describing your concern.');
    }

    let jobListingId: string | null = null;
    let sourceUrl = submittedSourceUrl;
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(req.params.id)) {
      const { data: listing, error: listingError } = await supabase.from('job_listings')
        .select('id, source_url')
        .eq('id', req.params.id)
        .maybeSingle();
      if (listingError) throw listingError;
      if (!listing) throw new AppError(404, 'Job listing not found.');
      jobListingId = listing.id;
      sourceUrl = listing.source_url || sourceUrl;
    } else if (!/^external-[a-z0-9_-]{1,160}$/i.test(req.params.id)) {
      throw new AppError(404, 'Job listing not found.');
    }

    if (!sourceUrl) throw new AppError(400, 'The listing source URL is required.');
    try {
      const parsedSourceUrl = new URL(sourceUrl);
      if (parsedSourceUrl.protocol !== 'https:' || !parsedSourceUrl.hostname
        || parsedSourceUrl.username || parsedSourceUrl.password) {
        throw new Error('Invalid source URL');
      }
    } catch {
      throw new AppError(400, 'Source URL must be a valid HTTPS address.');
    }

    const { data, error } = await supabase.from('scam_reports').insert({
      user_id: req.user!.id,
      job_listing_id: jobListingId,
      source_url: sourceUrl,
      evidence
    }).select('*').single();
    if (error) throw error;
    res.status(201).json({ success: true, data });
  } catch (error) { next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const { data, error } = await supabase.from('job_listings').select('*')
      .eq('id', req.params.id)
      .eq('is_active', true)
      .eq('is_verified', true)
      .not('source_name', 'is', null)
      .like('source_url', 'https://%')
      .maybeSingle();
    if (error || !data || /\.example(?:\/|$)/i.test(data.source_url || '')) throw new AppError(404, 'Job listing not found');
    if (data.closing_date && String(data.closing_date).slice(0, 10) < new Date().toISOString().slice(0, 10)) {
      throw new AppError(404, 'Job listing not found');
    }
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

router.post('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = req.body;
    if (typeof body.title !== 'string' || !body.title.trim()
      || typeof body.company_name !== 'string' || !body.company_name.trim()) {
      throw new AppError(400, 'Title and company are required');
    }
    const { data, error } = await supabase.from('job_listings').insert({
      title: body.title.trim(),
      company_name: body.company_name.trim(),
      description: typeof body.description === 'string' ? body.description.trim() : '',
      location: typeof body.location === 'string' ? body.location.trim() : null,
      country: typeof body.country === 'string' ? body.country.trim() : null,
      province: typeof body.province === 'string' ? body.province.trim() : null,
      city: typeof body.city === 'string' ? body.city.trim() : null,
      postal_code: typeof body.postal_code === 'string' ? body.postal_code.trim() : null,
      work_arrangement: typeof body.work_arrangement === 'string' ? body.work_arrangement : null,
      employment_type: typeof body.employment_type === 'string' ? body.employment_type : null,
      experience_level: typeof body.experience_level === 'string' ? body.experience_level : null,
      salary_min: Number.isFinite(Number(body.salary_min)) ? Number(body.salary_min) : null,
      salary_max: Number.isFinite(Number(body.salary_max)) ? Number(body.salary_max) : null,
      source_name: typeof body.source_name === 'string' ? body.source_name.trim() : null,
      source_url: typeof body.source_url === 'string' && /^https:\/\//i.test(body.source_url) ? body.source_url : null,
      posted_date: new Date().toISOString(),
      submitted_by: req.user!.id,
      is_active: false,
      is_verified: false,
      verification_flags: ['Awaiting manual legitimacy review'],
      scraped_at: new Date().toISOString(),
    }).select('*').single();
    if (error) throw error;
    res.status(201).json({ success: true, data });
  } catch (error) { next(error); }
});

export default router;
