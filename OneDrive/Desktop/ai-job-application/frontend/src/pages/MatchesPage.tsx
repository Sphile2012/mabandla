import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCircle2, ExternalLink, Sparkles } from 'lucide-react';
import type { CalculatedJobMatch } from '../services/jobService';
import { getJobMatches } from '../services/jobService';

function apiError(error: any): string {
  return error?.response?.data?.error || error?.message || 'Could not load your job matches.';
}

export default function MatchesPage() {
  const [matches, setMatches] = useState<CalculatedJobMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getJobMatches()
      .then(setMatches)
      .catch(loadError => setError(apiError(loadError)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>Your verified job matches</h1>
          <p className="muted">Matches use only manually verified, open vacancies and skills or qualifications you confirmed. A match is a guide, not a hiring guarantee.</p>
        </div>
        <Link to="/notifications" className="btn secondary"><Bell size={16} /> Match alerts</Link>
      </div>

      <div className="info"><Sparkles size={16} style={{ verticalAlign: 'text-bottom' }} /> We create an in-app alert when a verified vacancy scores 65% or higher. Alerts refresh while you are signed in and when you return to the app.</div>
      {error && <div className="danger" role="alert">{error}</div>}
      {loading && <div className="card muted">Checking verified jobs against your confirmed profile and documents…</div>}

      <div className="list">
        {matches.map(match => (
          <div key={match.job.id} className="card stack card-3d">
            <div className="row-between">
              <div>
                <h2>{match.job.title}</h2>
                <div className="muted">{match.job.companyName} · {match.job.location} · Verified by {match.job.sourceName}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="badge primary" style={{ fontSize: 18, padding: '7px 12px' }}>{match.matchScore}% match</div>
                <div className="muted" style={{ marginTop: 6 }}>{match.eligibilityStatus.replace('_', ' ')}</div>
              </div>
            </div>

            <div className="grid2">
              <div className="list-item">
                <strong>Confirmed matching details</strong>
                <div className="row" style={{ marginTop: 8 }}>
                  {match.matchingSkills.length
                    ? match.matchingSkills.map(skill => <span key={skill} className="badge success"><CheckCircle2 size={13} /> {skill}</span>)
                    : <span className="muted">No specific skills matched.</span>}
                </div>
              </div>
              <div className="list-item">
                <strong>Why it matched</strong>
                <ul style={{ margin: '8px 0 0 18px' }}>
                  {match.matchReasons.map(reason => <li key={reason}>{reason}</li>)}
                </ul>
              </div>
            </div>

            {match.missingRequirements.length > 0 && (
              <div className="warning">
                <strong>Not found in confirmed details:</strong>
                <ul style={{ margin: '6px 0 0 18px' }}>
                  {match.missingRequirements.map(requirement => <li key={requirement}>{requirement} — review manually; this does not prove you lack it.</li>)}
                </ul>
              </div>
            )}

            <div className="row">
              <a className="btn ghost" href={match.job.sourceUrl} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Confirm at original source</a>
              <Link to={`/interview-prep?jobId=${encodeURIComponent(match.job.id)}`} className="btn">Practice interview</Link>
            </div>
          </div>
        ))}
        {!loading && !error && matches.length === 0 && (
          <div className="card stack">
            <h2>No current matches</h2>
            <p className="muted">There may be no verified open vacancies yet, or no confirmed profile/CV details available to compare. We never invent jobs or treat unreviewed CV extraction as fact.</p>
            <div className="row">
              <Link to="/documents" className="btn secondary">Review CV & qualifications</Link>
              <Link to="/profile" className="btn ghost">Update job preferences</Link>
              <Link to="/jobs" className="btn ghost">Browse verified jobs</Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
