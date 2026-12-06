import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bell, ExternalLink, Flag, Search, ShieldCheck } from 'lucide-react';
import type { JobListing } from '../types';
import { getSavedJobs, getVerifiedJobs, removeSavedJob, saveJob, searchJobs } from '../services/jobService';
import AddressFields, { type AddressLocation } from '../components/AddressFields';
import api from '../lib/api';
import { getApiError } from '../utils/apiError';

const quickFilters = [
  { label: 'All', value: '' },
  { label: 'Remote', value: 'remote' },
  { label: 'Hybrid', value: 'hybrid' },
  { label: 'On-site', value: 'on-site' }
];

function apiError(error: any): string {
  return error?.response?.data?.error || error?.message || 'Could not load verified jobs.';
}

export default function JobsPage() {
  const [searchParams] = useSearchParams();
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [address, setAddress] = useState<AddressLocation>(() => ({
    country: searchParams.get('country') || '',
    province: searchParams.get('province') || '',
    city: searchParams.get('city') || searchParams.get('location') || '',
    postalCode: searchParams.get('postalCode') || ''
  }));
  const [arrangement, setArrangement] = useState(searchParams.get('arrangement') || '');
  const [employmentType, setEmploymentType] = useState(searchParams.get('employmentType') || '');
  const [showLocationFilters, setShowLocationFilters] = useState(Boolean(
    searchParams.get('country') || searchParams.get('province') || searchParams.get('city')
      || searchParams.get('location') || searchParams.get('postalCode')
  ));
  const [saved, setSaved] = useState<string[]>(() => {
    return [];
  });
  const [dismissed, setDismissed] = useState<string[]>(() => {
    try {
      const dismissedIds: unknown = JSON.parse(localStorage.getItem('dismissed_job_ids') || '[]');
      return Array.isArray(dismissedIds) ? dismissedIds.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reportingJobId, setReportingJobId] = useState<string | null>(null);
  const [reportEvidence, setReportEvidence] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState('');
  const [reportNotice, setReportNotice] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const timeout = window.setTimeout(() => {
      const locationSearch = [address.city, address.province, address.country, address.postalCode].filter(Boolean).join(', ');
      const runSearch = query.trim() || locationSearch.trim() || arrangement || employmentType
        ? searchJobs({
          q: query.trim(),
          country: address.country.trim(),
          province: address.province.trim(),
          city: address.city.trim(),
          postalCode: address.postalCode.trim(),
          location: locationSearch,
          arrangement,
          employmentType
        })
        : getVerifiedJobs();
      void runSearch
        .then(data => { if (active) setJobs(data); })
        .catch(loadError => { if (active) setError(apiError(loadError)); })
        .finally(() => { if (active) setLoading(false); });
    }, 300);
    return () => { active = false; window.clearTimeout(timeout); };
  }, [query, address, arrangement, employmentType]);

  useEffect(() => {
    let active = true;
    void getSavedJobs()
      .then(rows => {
        if (active) setSaved(rows.map(row => row.jobListingId || row.sourceUrl));
      })
      .catch(() => {
        // Saving still remains available in the UI; a visible error is shown if an action fails.
      });
    return () => { active = false; };
  }, []);

  const filteredJobs = useMemo(() => jobs.filter(job => {
    const search = query.trim().toLowerCase();
    const includesLocation = (expected: string, actual: string | null | undefined) =>
      !expected || (actual || job.location).toLowerCase().includes(expected.toLowerCase());
    return (!search || job.title.toLowerCase().includes(search)
      || job.companyName.toLowerCase().includes(search)
      || job.description.toLowerCase().includes(search))
      && includesLocation(address.country, job.country)
      && includesLocation(address.province, job.province)
      && includesLocation(address.city, job.city)
      && includesLocation(address.postalCode, job.postalCode)
      && (!arrangement || job.workArrangement === arrangement)
      && !dismissed.includes(job.id);
  }), [jobs, query, address, arrangement, dismissed]);

  async function toggleSaved(job: JobListing) {
    const key = /^[0-9a-f]{8}-/i.test(job.id) ? job.id : job.sourceUrl;
    const isSaved = saved.includes(key) || saved.includes(job.sourceUrl);
    setReportError('');
    try {
      if (isSaved) {
        await removeSavedJob(job.sourceUrl);
        setSaved(current => current.filter(savedId => savedId !== key && savedId !== job.sourceUrl));
      } else {
        await saveJob(job);
        setSaved(current => current.includes(key) ? current : [...current, key]);
      }
    } catch (saveError) {
      setReportError(getApiError(saveError, 'Could not update this saved job.'));
    }
  }
  function dismissJob(id: string) {
    setDismissed(current => {
      const next = current.includes(id) ? current : [...current, id];
      localStorage.setItem('dismissed_job_ids', JSON.stringify(next));
      return next;
    });
  }

  async function submitReport(event: FormEvent<HTMLFormElement>, job: JobListing) {
    event.preventDefault();
    setReportBusy(true);
    setReportError('');
    setReportNotice('');
    try {
      await api.post(`/api/jobs/${encodeURIComponent(job.id)}/report`, {
        evidence: reportEvidence,
        source_url: job.sourceUrl
      });
      setReportingJobId(null);
      setReportEvidence('');
      setReportNotice('Thank you. Your report was sent to the safety team for review.');
    } catch (submitError) {
      setReportError(getApiError(submitError, 'Could not submit this report.'));
    } finally {
      setReportBusy(false);
    }
  }

  const partnerRoles = jobs.filter(job => job.isVerified).length;
  const openMarketRoles = jobs.length - partnerRoles;
  const workTypeCount = new Set(jobs.map(job => job.employmentType).filter(Boolean)).size;
  const provinceCount = new Set(jobs.map(job => job.province).filter((province): province is string => Boolean(province))).size;
  const remoteCount = jobs.filter(job => job.isRemote || job.workArrangement === 'remote').length;
  const externalSearch = encodeURIComponent(query.trim());
  const locationText = [address.city, address.province, address.country, address.postalCode].filter(Boolean).join(', ');
  const externalLocation = encodeURIComponent(locationText);
  const indeedUrl = `https://za.indeed.com/jobs${externalSearch || externalLocation ? `?${[
    externalSearch ? `q=${externalSearch}` : '',
    externalLocation ? `l=${externalLocation}` : ''
  ].filter(Boolean).join('&')}` : ''}`;
  const linkedInUrl = `https://www.linkedin.com/jobs/search/${externalSearch || externalLocation ? `?${[
    externalSearch ? `keywords=${externalSearch}` : '',
    externalLocation ? `location=${externalLocation}` : ''
  ].filter(Boolean).join('&')}` : ''}`;
  const externalPortals = [
    { name: 'LinkedIn Jobs', url: linkedInUrl, description: 'Search roles on LinkedIn' },
    { name: 'Indeed South Africa', url: indeedUrl, description: 'Search roles on Indeed' },
    { name: 'PNet', url: 'https://www.pnet.co.za/', description: 'Browse South African vacancies' },
    { name: 'Careers24', url: 'https://www.careers24.com/', description: 'Browse South African vacancies' },
    { name: 'The Muse', url: 'https://www.themuse.com/search', description: 'Explore company and career listings' },
    { name: 'Arbeitnow', url: 'https://www.arbeitnow.com/', description: 'Browse external job listings' },
    { name: 'Remote OK', url: 'https://remoteok.com/', description: 'Explore remote roles' }
  ];
  const careerTools = [
    { name: 'Hiration', url: 'https://www.hiration.com/', description: 'CV and cover letter tools' },
    { name: 'Micro1', url: 'https://www.micro1.ai/', description: 'Explore AI talent opportunities' }
  ];

  return (
    <div className="job-discovery">
      <header className="job-discovery-header">
        <h1>Roles for what you’re looking for</h1>
        <p>Partner roles and open-market listings, reviewed or linked to their original source.</p>
        <div className="job-search-field">
          <label htmlFor="job-search">Search</label>
          <div className="search-bar">
            <Search size={18} aria-hidden="true" />
            <input id="job-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="e.g. frontend, data" aria-label="Search jobs by title, company, or skills" />
          </div>
        </div>
        <div className="job-catalog-summary" aria-live="polite">
          <span>{loading ? 'Loading roles…' : `${filteredJobs.length} roles`}</span>
          <span>·</span>
          <span>{partnerRoles} partner</span>
          <span>·</span>
          <span>{openMarketRoles} open-market</span>
          <span className="catalog-divider">|</span>
          <span>{workTypeCount} kinds of work</span>
          <span>,</span>
          <span>{provinceCount} {provinceCount === 1 ? 'province' : 'provinces'}</span>
          <span>, plus {remoteCount} remote</span>
          <button type="button" className="text-button" aria-expanded={showLocationFilters} onClick={() => setShowLocationFilters(open => !open)}>
            {locationText ? `${locationText} · change` : 'change location'} →
          </button>
        </div>
        <div className="job-discovery-actions">
          <div className="toolbar" aria-label="Filter by work arrangement">
            {quickFilters.map(filter => (
              <button key={filter.label} type="button" className={arrangement === filter.value ? 'pill active' : 'pill'} onClick={() => setArrangement(filter.value)}>{filter.label}</button>
            ))}
          </div>
          <div className="field job-type-filter">
            <label htmlFor="job-employment-type">Type of job</label>
            <select id="job-employment-type" value={employmentType} onChange={event => setEmploymentType(event.target.value)}>
              <option value="">All job types</option>
              <option value="full_time">Full-time</option>
              <option value="part_time">Part-time</option>
              <option value="contract">Contract</option>
              <option value="internship">Internship</option>
              <option value="learnership">Learnership</option>
              <option value="graduate">Graduate programme</option>
              <option value="temporary">Temporary</option>
            </select>
          </div>
          <div className="row">
            <Link to="/matches" className="text-button">Your matches →</Link>
            <Link to="/notifications" className="text-button"><Bell size={15} /> Alerts</Link>
          </div>
        </div>
      </header>

      {showLocationFilters && (
        <section className="card stack job-location-filters" aria-label="Location filters">
          <AddressFields idPrefix="jobs-address" value={address} onChange={setAddress} />
          <div className="field">
            <label htmlFor="job-arrangement">Work arrangement</label>
            <select id="job-arrangement" value={arrangement} onChange={event => setArrangement(event.target.value)}>
              <option value="">Any arrangement</option>
              <option value="remote">Remote</option>
              <option value="on-site">On-site</option>
              <option value="hybrid">Hybrid</option>
              <option value="flexible">Flexible</option>
            </select>
          </div>
        </section>
      )}

      <section className="card stack" aria-label="External job portals and career tools">
        <div>
          <h2>Explore external portals</h2>
          <p className="muted">These links open separate services. Applications and account details are managed on each provider’s site.</p>
        </div>
        <div className="grid2">
          <div className="stack-sm">
            <strong>Job portals</strong>
            <div className="row">
              {externalPortals.map(portal => (
                <a key={portal.name} className="btn secondary" href={portal.url} target="_blank" rel="noopener noreferrer" aria-label={`${portal.description} on ${portal.name}`}>
                  {portal.name} <ExternalLink size={14} />
                </a>
              ))}
            </div>
          </div>
          <div className="stack-sm">
            <strong>CV and opportunity tools</strong>
            <div className="row">
              {careerTools.map(tool => (
                <a key={tool.name} className="btn secondary" href={tool.url} target="_blank" rel="noopener noreferrer" aria-label={`${tool.description} on ${tool.name}`}>
                  {tool.name} <ExternalLink size={14} />
                </a>
              ))}
            </div>
          </div>
        </div>
        <div className="row">
          <Link className="btn secondary" to="/documents">Upload CV or cover letter</Link>
          <Link className="btn secondary" to="/career-tools">Review and tailor your CV</Link>
        </div>
      </section>

      <div className="job-results-heading">
        <h2>{query || locationText ? 'Roles matching your search' : 'Open roles'}</h2>
        <span>{loading ? 'Updating…' : `${filteredJobs.length} ${filteredJobs.length === 1 ? 'role' : 'roles'}`}</span>
      </div>
      {error && <div className="error" role="alert">{error}</div>}
      {reportError && <div className="danger" role="alert">{reportError}</div>}
      {reportNotice && <div className="success" role="status">{reportNotice}</div>}
      <div className="job-listings">
        {filteredJobs.map(job => (
          <article key={job.id} className="job-listing-card">
            <div className="job-listing-main">
              <div className="job-listing-badges">
                {job.sourceName && <span className="job-category">{job.sourceName}</span>}
                <span className="job-listing-type">{job.isVerified ? 'Partner role' : 'Open market'}</span>
                <span className={`job-verification ${job.isVerified ? 'is-verified' : ''}`}>
                  <ShieldCheck size={13} /> {job.isVerified ? 'Reviewed' : 'Check source'}
                </span>
              </div>
              <h3>{job.title}</h3>
              <div className="job-listing-company">{job.companyName}{job.location ? ` · ${job.location}` : ''}</div>
              <p className="job-listing-description">{job.description}</p>
              <p className="job-listing-fit">
                {job.experienceLevel ? `${job.experienceLevel} level` : job.employmentType}
                {job.isRemote || job.workArrangement === 'remote' ? ' · Remote' : ''}
                {job.isVerified ? ' · Reviewed listing' : ' · Confirm details at the original source'}
              </p>
              {job.requirements.length > 0 && <p className="job-listing-requirements"><strong>Asks for:</strong> {job.requirements.slice(0, 3).join(' · ')}</p>}
              <div className="job-listing-actions">
                <a className="btn" href={job.sourceUrl} target="_blank" rel="noopener noreferrer">Apply on source website <ExternalLink size={14} /></a>
                <button type="button" className="ghost" onClick={() => void toggleSaved(job)}>
                  {saved.includes(job.id) || saved.includes(job.sourceUrl) ? 'Saved' : 'Save job'}
                </button>
                <button type="button" className="text-button" onClick={() => dismissJob(job.id)}>Dismiss</button>
                <button
                  type="button"
                  className="text-button"
                  aria-expanded={reportingJobId === job.id}
                  onClick={() => {
                    setReportingJobId(current => current === job.id ? null : job.id);
                    setReportEvidence('');
                    setReportError('');
                  }}
                >
                  <Flag size={14} /> Report listing
                </button>
              </div>
              {reportingJobId === job.id && (
                <form className="card stack-sm" onSubmit={event => void submitReport(event, job)}>
                  <label htmlFor={`report-evidence-${job.id.replace(/[^a-z0-9_-]/gi, '-')}`}>What looks suspicious or incorrect?</label>
                  <textarea
                    id={`report-evidence-${job.id.replace(/[^a-z0-9_-]/gi, '-')}`}
                    value={reportEvidence}
                    onChange={event => setReportEvidence(event.target.value)}
                    minLength={10}
                    maxLength={5000}
                    rows={3}
                    required
                    placeholder="Describe the issue, such as a request for upfront payment or a broken application link."
                  />
                  <small className="muted">Share evidence only. Don’t include passwords, identity numbers, or other sensitive details.</small>
                  <div className="row">
                    <button type="submit" disabled={reportBusy || reportEvidence.trim().length < 10}>{reportBusy ? 'Submitting…' : 'Send report'}</button>
                    <button type="button" className="ghost" onClick={() => setReportingJobId(null)} disabled={reportBusy}>Cancel</button>
                  </div>
                </form>
              )}
              <small className="muted">Continue to the original company or portal website to complete the application there.</small>
            </div>
            <aside className="job-listing-aside" aria-label="Job details">
              <div>{job.salaryMin !== null && job.salaryMax !== null
                ? `${job.currency} ${job.salaryMin.toLocaleString()} – ${job.salaryMax.toLocaleString()}`
                : 'Salary not listed'}</div>
              <span>{job.workArrangement || (job.isRemote ? 'Remote' : job.employmentType)}</span>
              <div className="job-listing-closing">
                {job.closingDate ? `Closes ${new Date(job.closingDate).toLocaleDateString()}` : job.postedDate ? `Posted ${new Date(job.postedDate).toLocaleDateString()}` : 'Check listing for dates'}
              </div>
            </aside>
          </article>
        ))}
        {!loading && !error && filteredJobs.length === 0 && (
          <div className="card stack job-empty-state">
            <h3>No matching roles found</h3>
            <p className="muted">Try another search or location. We only show sourced listings and clearly mark whether they have been reviewed.</p>
            <div className="row">
              <a className="btn secondary" href={indeedUrl} target="_blank" rel="noreferrer">Search Indeed <ExternalLink size={14} /></a>
              <a className="btn secondary" href={linkedInUrl} target="_blank" rel="noreferrer">Search LinkedIn <ExternalLink size={14} /></a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
