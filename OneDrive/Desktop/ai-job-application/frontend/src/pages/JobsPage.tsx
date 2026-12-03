import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bell, Briefcase, Clock, MapPin, Search, ShieldCheck } from 'lucide-react';
import type { JobListing } from '../types';
import { getVerifiedJobs, searchJobs } from '../services/jobService';
import { useAuthStore } from '../store/authStore';
import LocationAutocomplete from '../components/LocationAutocomplete';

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
  const { user } = useAuthStore();
  const [searchParams] = useSearchParams();
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [location, setLocation] = useState(searchParams.get('location') || '');
  const [arrangement, setArrangement] = useState(searchParams.get('arrangement') || '');
  const [saved, setSaved] = useState<string[]>(() => {
    try {
      const savedIds: unknown = JSON.parse(localStorage.getItem('saved_job_ids') || '[]');
      return Array.isArray(savedIds) ? savedIds.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const timeout = window.setTimeout(() => {
      const runSearch = query.trim() || location.trim() || arrangement
        ? searchJobs({ q: query.trim(), location: location.trim(), arrangement })
        : getVerifiedJobs();
      void runSearch
        .then(data => { if (active) setJobs(data); })
        .catch(loadError => { if (active) setError(apiError(loadError)); })
        .finally(() => { if (active) setLoading(false); });
    }, 300);
    return () => { active = false; window.clearTimeout(timeout); };
  }, [query, location, arrangement]);

  const filteredJobs = useMemo(() => jobs.filter(job => {
    const search = query.trim().toLowerCase();
    return (!search || job.title.toLowerCase().includes(search)
      || job.companyName.toLowerCase().includes(search)
      || job.description.toLowerCase().includes(search))
      && (!location || job.location.toLowerCase().includes(location.toLowerCase()))
      && (!arrangement || job.workArrangement === arrangement);
  }), [jobs, query, location, arrangement]);

  function toggleSaved(id: string) {
    setSaved(current => {
      const next = current.includes(id) ? current.filter(savedId => savedId !== id) : [...current, id];
      localStorage.setItem('saved_job_ids', JSON.stringify(next));
      return next;
    });
  }

  const firstName = user?.fullName?.split(' ')[0];

  return (
    <div className="stack">
      <section className="card stack border-0 bg-jobly-gradient text-white shadow-glow rounded-[28px]" style={{ color: '#fff', border: 'none' }}>
        <div className="row-between">
          <div>
            <div style={{ opacity: 0.9, fontWeight: 600 }}>Good day{firstName ? `, ${firstName}` : ''}</div>
            <h1 style={{ color: '#fff', marginTop: 4 }}>Verified opportunities</h1>
            <p style={{ color: 'rgba(255,255,255,0.85)', maxWidth: 700 }}>Database listings require manual verification. Live external listings are clearly labeled and must be confirmed at their original source.</p>
          </div>
          <Link to="/notifications" className="btn secondary"><Bell size={16} /> Match alerts</Link>
        </div>
        <div className="search-bar" style={{ border: 'none', boxShadow: '0 10px 20px rgba(17,24,39,0.12)' }}>
          <Search size={18} color="#7c3aed" />
          <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search title, company, or skills" aria-label="Search jobs" />
        </div>
        <div className="toolbar">
          {quickFilters.map(filter => (
            <button key={filter.label} type="button" className={arrangement === filter.value ? 'pill active' : 'pill'} style={arrangement === filter.value ? {} : { background: 'rgba(255,255,255,0.9)' }} onClick={() => setArrangement(filter.value)}>{filter.label}</button>
          ))}
        </div>
      </section>

      <section className="stats-row">
        <div className="stat-chip"><strong>{loading ? '…' : filteredJobs.length}</strong><span className="muted">verified roles</span></div>
        <div className="stat-chip"><strong>{saved.length}</strong><span className="muted">saved jobs</span></div>
      </section>

      <div className="card grid2" style={{ alignItems: 'end' }}>
        <div className="field">
          <label htmlFor="job-location">Location</label>
          <LocationAutocomplete id="job-location" value={location} onChange={setLocation} />
        </div>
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
      </div>

      <div className="row-between">
        <h2>Open verified jobs</h2>
        <Link to="/matches" className="btn ghost">See your matches</Link>
      </div>

      {error && <div className="danger" role="alert">{error}</div>}
      <div className="list">
        {filteredJobs.map(job => (
          <div key={job.id} className="card job-card card-3d">
            <div className="job-card-head">
              <div className="row" style={{ alignItems: 'flex-start' }}>
                <span className="company-mark"><Briefcase size={18} /></span>
                <div>
                  <h3 style={{ marginBottom: 2 }}>{job.title}</h3>
                  <div className="muted">{job.companyName}</div>
                  <div className="meta-row" style={{ marginTop: 8 }}>
                    <span className="tag"><MapPin size={14} /> {job.location}</span>
                    <span className="tag"><Clock size={14} /> {job.employmentType}</span>
                    <span className="tag" style={{ color: job.isVerified ? '#15803d' : '#2A2DB0', background: job.isVerified ? '#ecfdf3' : '#E9EAFB' }}>
                      <ShieldCheck size={14} /> {job.isVerified ? 'Manually verified' : 'Live external listing'}
                    </span>
                  </div>
                </div>
              </div>
              <button type="button" className="ghost" onClick={() => toggleSaved(job.id)}>{saved.includes(job.id) ? 'Saved' : 'Save job'}</button>
            </div>

            <p className="muted">{job.description}</p>
            <div className="row-between">
              <div className="row" style={{ gap: 8 }}>
                <span className="badge primary">{job.salaryMin !== null && job.salaryMax !== null
                  ? `${job.currency} ${job.salaryMin.toLocaleString()} – ${job.salaryMax.toLocaleString()}`
                  : 'Salary not specified'}</span>
                {job.workArrangement && <span className="badge">{job.workArrangement}</span>}
                {job.closingDate && <span className="badge info">Closes {new Date(job.closingDate).toLocaleDateString()}</span>}
              </div>
              <span className="muted" style={{ fontSize: 13 }}>Source: {job.sourceName}</span>
            </div>
            <div className="row">
              <Link to={`/interview-prep?jobId=${encodeURIComponent(job.id)}`} className="btn">Practice interview</Link>
              <a className="btn ghost" href={job.sourceUrl} target="_blank" rel="noreferrer">View original listing</a>
            </div>
          </div>
        ))}
        {!loading && !error && filteredJobs.length === 0 && (
          <div className="card stack">
            <h3>No verified jobs available right now</h3>
            <p className="muted">We will not show invented or unreviewed vacancies. Listings appear only after a legitimacy review confirms the employer/source and original HTTPS listing.</p>
          </div>
        )}
      </div>
    </div>
  );
}
