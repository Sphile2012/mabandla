import { FormEvent, useEffect, useState } from 'react';
import { Briefcase, ExternalLink, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import { getApiError } from '../utils/apiError';
import { useAuthStore } from '../store/authStore';

interface EmployerProfile {
  id: string;
  company_name: string;
  company_registration: string | null;
  website: string | null;
  country: string | null;
  province: string | null;
  city: string | null;
  postal_code: string | null;
  verification_status: 'pending' | 'verified' | 'rejected';
  verification_notes: string | null;
}

interface Vacancy {
  id: string;
  title: string;
  description: string;
  location: string | null;
  source_url: string;
  employment_type: string | null;
  work_arrangement: string | null;
  closing_date: string | null;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
}

const emptyCompany = {
  company_name: '',
  company_registration: '',
  website: '',
  country: 'South Africa',
  province: '',
  city: '',
  postal_code: ''
};

const emptyVacancy = {
  title: '',
  description: '',
  location: '',
  source_url: '',
  employment_type: 'full-time',
  work_arrangement: 'onsite',
  closing_date: ''
};

export default function EmployerPage() {
  const { user } = useAuthStore();
  const [profile, setProfile] = useState<EmployerProfile | null>(null);
  const [company, setCompany] = useState(emptyCompany);
  const [vacancies, setVacancies] = useState<Vacancy[]>([]);
  const [vacancy, setVacancy] = useState(emptyVacancy);
  const [loading, setLoading] = useState(true);
  const [savingCompany, setSavingCompany] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [profileResponse, vacanciesResponse] = await Promise.all([
        api.get('/api/employer/profile'),
        api.get('/api/employer/vacancies')
      ]);
      const loadedProfile = profileResponse.data.data as EmployerProfile | null;
      setProfile(loadedProfile);
      setVacancies(vacanciesResponse.data.data || []);
      if (loadedProfile) {
        setCompany({
          company_name: loadedProfile.company_name || '',
          company_registration: loadedProfile.company_registration || '',
          website: loadedProfile.website || '',
          country: loadedProfile.country || 'South Africa',
          province: loadedProfile.province || '',
          city: loadedProfile.city || '',
          postal_code: loadedProfile.postal_code || ''
        });
      }
    } catch (loadError) {
      setError(getApiError(loadError, 'Could not load your employer workspace.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user?.role === 'employer' || user?.role === 'admin') void load();
  }, [user?.role]);

  if (user?.role !== 'employer' && user?.role !== 'admin') {
    return (
      <div className="card stack">
        <h1>Employer access required</h1>
        <p className="muted">Employer workspaces are available to recruiter accounts. You can contact support if your account type needs to be changed.</p>
        <Link to="/help">Contact support</Link>
      </div>
    );
  }

  async function saveCompany(event: FormEvent) {
    event.preventDefault();
    setSavingCompany(true);
    setError('');
    setMessage('');
    try {
      const response = await api.put('/api/employer/profile', company);
      setProfile(response.data.data);
      setMessage('Company details saved. The verification status is pending review.');
      await load();
    } catch (saveError) {
      setError(getApiError(saveError, 'Could not save your company details.'));
    } finally {
      setSavingCompany(false);
    }
  }

  async function publishVacancy(event: FormEvent) {
    event.preventDefault();
    setPublishing(true);
    setError('');
    setMessage('');
    try {
      await api.post('/api/employer/vacancies', vacancy);
      setVacancy(emptyVacancy);
      setMessage('Vacancy published to the job listings.');
      await load();
    } catch (publishError) {
      setError(getApiError(publishError, 'Could not publish the vacancy.'));
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <span className="eyebrow">Employer workspace</span>
          <h1>Company & vacancies</h1>
          <p className="muted">Manage verified company details and real job listings. Candidate ranking and funnel analytics are not enabled yet.</p>
        </div>
        <button type="button" className="secondary" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>
      {error && <div className="danger" role="alert">{error}</div>}
      {message && <div className="success" role="status">{message}</div>}
      {loading && <div className="card" role="status">Loading employer data...</div>}

      <form className="card stack" onSubmit={event => void saveCompany(event)}>
        <div className="row-between">
          <div>
            <h2>Company profile</h2>
            <p className="muted">Company details are reviewed before vacancy publishing is enabled.</p>
          </div>
          {profile && <span className={`badge ${profile.verification_status === 'verified' ? 'success' : profile.verification_status === 'rejected' ? 'danger' : 'warning'}`}>{profile.verification_status}</span>}
        </div>
        {profile?.verification_notes && <div className="info">Reviewer note: {profile.verification_notes}</div>}
        <div className="grid2">
          <div className="field">
            <label htmlFor="company-name">Company name</label>
            <input id="company-name" required minLength={2} maxLength={200} value={company.company_name} onChange={event => setCompany({ ...company, company_name: event.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="company-registration">Company registration number</label>
            <input id="company-registration" maxLength={100} value={company.company_registration} onChange={event => setCompany({ ...company, company_registration: event.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="company-website">Company website (HTTPS)</label>
            <input id="company-website" type="url" pattern="https://.*" value={company.website} onChange={event => setCompany({ ...company, website: event.target.value })} placeholder="https://company.example" />
          </div>
          <div className="field">
            <label htmlFor="company-country">Country</label>
            <input id="company-country" maxLength={100} value={company.country} onChange={event => setCompany({ ...company, country: event.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="company-province">Province / region</label>
            <input id="company-province" maxLength={100} value={company.province} onChange={event => setCompany({ ...company, province: event.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="company-city">City</label>
            <input id="company-city" maxLength={120} value={company.city} onChange={event => setCompany({ ...company, city: event.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="company-postal">Postal code</label>
            <input id="company-postal" maxLength={20} value={company.postal_code} onChange={event => setCompany({ ...company, postal_code: event.target.value })} />
          </div>
        </div>
        <div><button type="submit" disabled={savingCompany}>{savingCompany ? 'Saving...' : 'Save company details'}</button></div>
      </form>

      <div className="card stack">
        <div>
          <h2>Post a vacancy</h2>
          {profile?.verification_status !== 'verified' && <p className="muted">Posting unlocks after an administrator verifies the company.</p>}
        </div>
        <form className="stack" onSubmit={event => void publishVacancy(event)}>
          <div className="grid2">
            <div className="field">
              <label htmlFor="vacancy-title">Role title</label>
              <input id="vacancy-title" required maxLength={200} value={vacancy.title} onChange={event => setVacancy({ ...vacancy, title: event.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="vacancy-location">Location</label>
              <input id="vacancy-location" maxLength={200} value={vacancy.location} onChange={event => setVacancy({ ...vacancy, location: event.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="vacancy-type">Employment type</label>
              <select id="vacancy-type" value={vacancy.employment_type} onChange={event => setVacancy({ ...vacancy, employment_type: event.target.value })}>
                <option value="full-time">Full-time</option><option value="part-time">Part-time</option><option value="contract">Contract</option><option value="internship">Internship</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="vacancy-arrangement">Work arrangement</label>
              <select id="vacancy-arrangement" value={vacancy.work_arrangement} onChange={event => setVacancy({ ...vacancy, work_arrangement: event.target.value })}>
                <option value="onsite">On-site</option><option value="hybrid">Hybrid</option><option value="remote">Remote</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="vacancy-closing">Closing date (optional)</label>
              <input id="vacancy-closing" type="date" value={vacancy.closing_date} onChange={event => setVacancy({ ...vacancy, closing_date: event.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="vacancy-url">Application / careers URL</label>
              <input id="vacancy-url" type="url" pattern="https://.*" required value={vacancy.source_url} onChange={event => setVacancy({ ...vacancy, source_url: event.target.value })} placeholder="https://company.example/careers" />
            </div>
          </div>
          <div className="field">
            <label htmlFor="vacancy-description">Job description</label>
            <textarea id="vacancy-description" required maxLength={20000} rows={7} value={vacancy.description} onChange={event => setVacancy({ ...vacancy, description: event.target.value })} />
          </div>
          <div><button type="submit" disabled={publishing || profile?.verification_status !== 'verified'}>{publishing ? 'Publishing...' : 'Publish vacancy'}</button></div>
        </form>
      </div>

      <div className="card stack">
        <div className="row-between"><h2><Briefcase size={18} style={{ display: 'inline', marginRight: 8 }} />Your vacancies</h2><span className="badge">{vacancies.length} total</span></div>
        {vacancies.length === 0
          ? <p className="muted">No vacancies have been published by this employer account.</p>
          : <div className="list">{vacancies.map(item => (
            <div className="list-item stack-sm" key={item.id}>
              <div className="row-between">
                <strong>{item.title}</strong>
                <span className={`badge ${item.is_active ? 'success' : 'muted'}`}>{item.is_active ? 'Active' : 'Inactive'}</span>
              </div>
              <div className="muted">{[item.location, item.employment_type, item.work_arrangement].filter(Boolean).join(' · ') || 'Location and arrangement not specified'}</div>
              {item.closing_date && <small className="muted">Closes {new Date(`${item.closing_date}T00:00:00`).toLocaleDateString()}</small>}
              <a href={item.source_url} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Application link</a>
            </div>
          ))}</div>}
        <p className="muted">Vacancy ownership is scoped to your employer account. Recruiter candidate discovery and applicant scorecards are not available in this release.</p>
      </div>
    </div>
  );
}
