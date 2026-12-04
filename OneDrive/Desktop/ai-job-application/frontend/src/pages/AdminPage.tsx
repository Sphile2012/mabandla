import { useEffect, useState } from 'react';
import api from '../lib/api';
import { getApiError } from '../utils/apiError';
import { useAuthStore } from '../store/authStore';

interface Analytics {
  totalUsers: number;
  activeSubscribers: number;
  employers: number;
  pendingEmployers: number;
  jobs: number;
  pendingJobs: number;
  scamReports: number;
  openReports: number;
  applications: number;
  monthlyRecurringRevenue: number;
}

export default function AdminPage() {
  const { user } = useAuthStore();
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [employers, setEmployers] = useState<Array<Record<string, unknown>>>([]);
  const [jobs, setJobs] = useState<Array<Record<string, unknown>>>([]);
  const [reports, setReports] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function load() {
    setError('');
    setLoading(true);
    try {
      const [analyticsResponse, usersResponse, employersResponse, jobsResponse, reportsResponse] = await Promise.all([
        api.get('/api/admin/analytics'),
        api.get('/api/admin/users'),
        api.get('/api/admin/employers'),
        api.get('/api/admin/jobs'),
        api.get('/api/admin/reports')
      ]);
      setAnalytics(analyticsResponse.data.data);
      setUsers(usersResponse.data.data || []);
      setEmployers(employersResponse.data.data || []);
      setJobs(jobsResponse.data.data || []);
      setReports(reportsResponse.data.data || []);
    } catch (loadError) {
      setError(getApiError(loadError, 'Could not load the admin dashboard.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user?.role === 'admin') void load();
  }, [user?.role]);
  if (user?.role !== 'admin') {
    return <div className="card stack"><h1>Owner access required</h1><p className="muted">This dashboard is available only to the platform owner or an authorised administrator.</p></div>;
  }

  async function updateJob(id: string, update: { is_verified?: boolean; is_active?: boolean }) {
    try {
      await api.patch(`/api/admin/jobs/${id}`, update);
      setMessage('Vacancy updated.');
      await load();
    } catch (updateError) {
      setError(getApiError(updateError, 'Could not update the vacancy.'));
    }
  }

  async function updateReport(id: string, status: string) {
    try {
      await api.patch(`/api/admin/reports/${id}`, { status });
      setMessage('Scam report updated.');
      await load();
    } catch (updateError) {
      setError(getApiError(updateError, 'Could not update the scam report.'));
    }
  }

  async function updateEmployer(id: string, verificationStatus: 'verified' | 'rejected') {
    try {
      await api.patch(`/api/admin/employers/${id}`, { verification_status: verificationStatus });
      setMessage(`Employer ${verificationStatus}.`);
      await load();
    } catch (updateError) {
      setError(getApiError(updateError, 'Could not update employer verification.'));
    }
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div><span className="eyebrow">Platform operations</span><h1>Admin dashboard</h1><p className="muted">Review employer verification, job listings, and user-submitted safety reports.</p></div>
        <button className="secondary" onClick={() => void load()} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh data'}</button>
      </div>
      {error && <div className="danger" role="alert">{error}</div>}
      {message && <div className="success" role="status">{message}</div>}
      {loading && !analytics && <div className="card" role="status">Loading live platform data…</div>}
      {analytics && (
        <div className="grid3" aria-label="Platform metrics">
          {[
            ['Registered users', analytics.totalUsers],
            ['Active subscribers', analytics.activeSubscribers],
            ['Employers', analytics.employers],
            ['Applications tracked', analytics.applications],
            ['Active jobs needing review', analytics.pendingJobs],
            ['Employers awaiting review', analytics.pendingEmployers],
            ['Open safety reports', analytics.openReports],
            ['All job listings', analytics.jobs],
            ['All safety reports', analytics.scamReports]
          ].map(([label, value]) => <div key={String(label)} className="stat"><div className="muted">{label}</div><div className="value">{String(value)}</div></div>)}
        </div>
      )}

      <div className="grid2">
        <div className="card stack">
          <div className="row-between"><h2>Employer reviews</h2><span className={`badge ${analytics?.pendingEmployers ? 'warning' : 'success'}`}>{analytics?.pendingEmployers ?? '—'} pending</span></div>
          <p className="muted">Review company registration details before employers can publish new vacancies.</p>
        </div>
        <div className="card stack">
          <div className="row-between"><h2>Safety queue</h2><span className={`badge ${analytics?.openReports ? 'warning' : 'success'}`}>{analytics?.openReports ?? '—'} open</span></div>
          <p className="muted">Check user-submitted listing reports and update their review status.</p>
        </div>
      </div>

      <div className="card stack">
        <h2>Recent users</h2>
        {loading && users.length === 0 ? <p className="muted">Loading users…</p> : users.length === 0 ? <p className="muted">No users found.</p> : (
          <div className="table-wrap"><table><thead><tr><th>Email</th><th>Role</th><th>Plan</th><th>Status</th></tr></thead><tbody>
            {users.map(user => <tr key={String(user.id)}><td>{String(user.email)}</td><td>{String(user.role)}</td><td>{String(user.account_type)}</td><td>{String(user.subscription_status)}</td></tr>)}
          </tbody></table></div>
        )}
      </div>

      <div className="card stack">
        <h2>Employer verification</h2>
        {employers.length === 0 ? <p className="muted">No employer profiles have been submitted.</p> : (
          <div className="table-wrap"><table><thead><tr><th>Company</th><th>Registration</th><th>Website</th><th>Location</th><th>Status</th><th>Actions</th></tr></thead><tbody>
            {employers.map(employer => <tr key={String(employer.id)}>
              <td><strong>{String(employer.company_name)}</strong><br /><small className="muted">Account {String(employer.user_id)}</small></td>
              <td>{String(employer.company_registration || '—')}</td>
              <td>{employer.website ? <a href={String(employer.website)} target="_blank" rel="noreferrer">{String(employer.website)}</a> : '—'}</td>
              <td>{[employer.city, employer.province, employer.country].filter(Boolean).map(String).join(', ') || '—'}</td>
              <td><span className="badge">{String(employer.verification_status)}</span></td>
              <td><div className="row">
                <button className="ghost" onClick={() => void updateEmployer(String(employer.id), 'verified')} disabled={employer.verification_status === 'verified'}>Verify</button>
                <button className="ghost" onClick={() => void updateEmployer(String(employer.id), 'rejected')} disabled={employer.verification_status === 'rejected'}>Reject</button>
              </div></td>
            </tr>)}
          </tbody></table></div>
        )}
      </div>

      <div className="card stack">
        <h2>Vacancy review</h2>
        {jobs.length === 0 ? <p className="muted">No vacancies in the database.</p> : (
          <div className="table-wrap"><table><thead><tr><th>Role</th><th>Company</th><th>Source</th><th>Actions</th></tr></thead><tbody>
            {jobs.map(job => <tr key={String(job.id)}>
              <td>{String(job.title)}</td><td>{String(job.company_name)}</td><td>{String(job.source_name || 'Unknown')}</td>
              <td><div className="row">
                <button className="ghost" onClick={() => void updateJob(String(job.id), { is_verified: !job.is_verified })}>{job.is_verified ? 'Unverify' : 'Verify'}</button>
                <button className="ghost" onClick={() => void updateJob(String(job.id), { is_active: !job.is_active })}>{job.is_active ? 'Close' : 'Activate'}</button>
              </div></td>
            </tr>)}
          </tbody></table></div>
        )}
      </div>

      <div className="card stack">
        <h2>Scam reports</h2>
        {reports.length === 0 ? <p className="muted">No scam reports have been submitted.</p> : (
          <div className="list">{reports.map(report => <div className="list-item" key={String(report.id)}>
            <div className="row-between"><strong>{String(report.status)}</strong><small>{new Date(String(report.created_at)).toLocaleString()}</small></div>
            <p className="muted">{String(report.evidence)}</p>
            {typeof report.source_url === 'string' && <a href={report.source_url} target="_blank" rel="noreferrer">Open reported listing</a>}
            <div className="row">
              {['reviewing', 'resolved', 'dismissed'].map(status => <button key={status} className="ghost" onClick={() => void updateReport(String(report.id), status)}>{status}</button>)}
            </div>
          </div>)}</div>
        )}
      </div>
    </div>
  );
}
