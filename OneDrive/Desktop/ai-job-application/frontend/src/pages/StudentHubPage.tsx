import { useEffect, useState } from 'react';
import { GraduationCap, Link as LinkIcon } from 'lucide-react';
import type { JobListing } from '../types';
import { searchJobs } from '../services/jobService';

function getErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'response' in error) {
    const response = (error as { response?: { data?: { error?: string } } }).response;
    if (response?.data?.error) return response.data.error;
  }
  return error instanceof Error ? error.message : 'Could not load student opportunities.';
}

export default function StudentHubPage() {
  const [opportunities, setOpportunities] = useState<JobListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    searchJobs({ category: 'student', location: 'South Africa' })
      .then(setOpportunities)
      .catch(loadError => setError(getErrorMessage(loadError)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="stack">
      <div className="page-header">
        <div><h1>Student & Graduate Hub</h1><p className="muted">Discover bursaries, learnerships, UNISA programmes, NSFAS updates and graduate opportunities in South Africa.</p></div>
        <a className="btn secondary" href="/notifications">View opportunity alerts</a>
      </div>
      <div className="stats-row">
        <div className="stat-chip"><strong>{loading ? '…' : opportunities.length}</strong><span className="muted">live opportunities</span></div>
        <div className="stat-chip"><strong>Graduate</strong><span className="muted">Programmes & internships</span></div>
        <div className="stat-chip"><strong>Bursaries</strong><span className="muted">Scholarships & study funding</span></div>
      </div>
      <div className="card stack">
        <h2>Graduate programmes, learnerships & bursaries</h2>
        <p className="muted">Results come from configured job-board APIs or feeds and verified listings. Confirm eligibility, deadlines, and application details on the original provider site.</p>
        {error && <div className="danger" role="alert">{error}</div>}
        <div className="list">
          {opportunities.map(opportunity => {
            return (
              <div key={opportunity.id} className="list-item row-between">
                <div className="row">
                  <span className="company-mark"><GraduationCap size={18} /></span>
                  <div><strong>{opportunity.title}</strong><div className="muted">{opportunity.companyName} · {opportunity.location} · {opportunity.sourceName}</div></div>
                </div>
                <div className="row">
                  {opportunity.closingDate && <span className="badge warning">Closes {new Date(opportunity.closingDate).toLocaleDateString()}</span>}
                  <a className="btn ghost" href={opportunity.sourceUrl} target="_blank" rel="noreferrer">View original</a>
                </div>
              </div>
            );
          })}
          {!loading && !error && opportunities.length === 0 && <div className="muted">No matching opportunities were returned by the connected sources. Check again later or configure authorized provider feeds.</div>}
          {loading && <div className="muted">Searching connected job sources…</div>}
        </div>
      </div>
      <div className="info"><LinkIcon size={16} style={{ verticalAlign: 'middle' }} /> External results are not independently verified by the platform. Always check the institution or funding provider’s original listing.</div>
    </div>
  );
}
