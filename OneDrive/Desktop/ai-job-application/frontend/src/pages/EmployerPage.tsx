import { useState } from 'react';
import { BarChart3, Briefcase, CalendarClock, Search, Users } from 'lucide-react';

export default function EmployerPage() {
  const [showVacancy, setShowVacancy] = useState(false);
  const [activeRole, setActiveRole] = useState('Junior Frontend Developer');
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState('All');
  const [vacancyMessage, setVacancyMessage] = useState('');
  const [candidateMessage, setCandidateMessage] = useState('');
  const [candidates] = useState([
    { name: 'Lethabo M.', role: 'Frontend Developer', stage: 'New', score: 92, status: 'Screened' },
    { name: 'Thandi N.', role: 'UI / Frontend', stage: 'Interview', score: 88, status: 'Interview' },
    { name: 'Sipho K.', role: 'Web Developer', stage: 'Assessment', score: 84, status: 'Assessment' },
    { name: 'Aisha P.', role: 'Junior Developer', stage: 'Shortlist', score: 79, status: 'Shortlisted' },
  ]);

  const visibleCandidates = candidates.filter(candidate =>
    (stageFilter === 'All' || candidate.stage === stageFilter) &&
    `${candidate.name} ${candidate.role}`.toLowerCase().includes(query.toLowerCase())
  );

  function publishVacancy() {
    setVacancyMessage(`"${activeRole}" was prepared for publishing. Real employer publishing requires an authorized recruiter account.`);
    setShowVacancy(false);
  }

  function reviewCandidate(name: string) {
    setCandidateMessage(`${name} selected for human review. AI match scores are advisory.`);
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div><span className="eyebrow">Employer dashboard</span><h1>Welcome back, Recruiter</h1><p className="muted">Screen candidates, interviews, and talent pipelines.</p></div>
        <button onClick={() => setShowVacancy(value => !value)}>+ Post a vacancy</button>
      </div>

      {showVacancy && (
        <div className="card stack">
          <h2>Create vacancy</h2>
          <div className="grid2">
            <div className="field"><label>Role title</label><input value={activeRole} onChange={e => setActiveRole(e.target.value)} /></div>
            <div className="field"><label>Province</label><select><option>Gauteng</option><option>Western Cape</option><option>KwaZulu-Natal</option><option>Remote</option></select></div>
          </div>
          <div className="row"><button onClick={publishVacancy}>Publish vacancy</button><button className="ghost" onClick={() => { setVacancyMessage(`"${activeRole}" saved as a draft.`); setShowVacancy(false); }}>Save draft</button></div>
        </div>
      )}
      {vacancyMessage && <div className="success" role="status">{vacancyMessage}</div>}

      <div className="stats-row">
        <div className="stat-chip"><strong>24</strong><span className="muted">New candidates</span></div>
        <div className="stat-chip"><strong>1,204</strong><span className="muted">CVs in database</span></div>
        <div className="stat-chip"><strong>36</strong><span className="muted">Interviews</span></div>
        <div className="stat-chip"><strong>6.2%</strong><span className="muted">Fill rate</span></div>
      </div>

      <div className="grid2">
        <div className="card stack">
          <div className="row-between"><h2>Candidate funnel</h2><span className="badge">This month</span></div>
          <div className="stack-sm">
            {[
              ['Applied', 128, '#7c3aed'],
              ['Screened', 96, '#a78bfa'],
              ['Interview', 48, '#60a5fa'],
              ['Offer', 18, '#34d399'],
            ].map(([label, count, color]) => (
              <div key={String(label)} className="row" style={{ alignItems: 'center' }}>
                <span className="muted" style={{ width: 72 }}>{label}</span>
                <div className="progress" style={{ flex: 1, background: '#f1f5f9' }}><span style={{ width: `${Math.min(100, Number(count) / 1.28)}%`, background: String(color) }} /></div>
                <strong style={{ width: 42, textAlign: 'right' }}>{count}</strong>
              </div>
            ))}
          </div>
        </div>
        <div className="card stack">
          <div className="row-between"><h2>Hiring velocity</h2><span className="badge info">18.4 days avg.</span></div>
          <div style={{ height: 170, display: 'flex', alignItems: 'end', gap: 10, borderBottom: '1px solid #e5e7eb', padding: '12px 8px 0' }}>
            {[35, 48, 42, 62, 55, 78, 68, 88, 74, 92].map((height, index) => <div key={index} style={{ flex: 1, height: `${height}%`, borderRadius: '8px 8px 0 0', background: index === 9 ? '#6d28d9' : '#ddd6fe' }} />)}
          </div>
          <div className="row-between muted" style={{ fontSize: 12 }}><span>Jan</span><span>Mar</span><span>May</span><span>Jul</span><span>Sep</span><span>Nov</span></div>
        </div>
      </div>

      <div className="card stack">
        <div className="row-between">
          <div><h2>Recent applications</h2><p className="muted">Candidates for {activeRole}</p></div>
          <div className="row">
            <div className="search-bar"><Search size={16} /><input aria-label="Search candidates" placeholder="Search candidates" value={query} onChange={event => setQuery(event.target.value)} /></div>
            <select aria-label="Filter candidates by stage" value={stageFilter} onChange={event => setStageFilter(event.target.value)}><option>All</option><option>New</option><option>Interview</option><option>Assessment</option><option>Shortlist</option></select>
          </div>
        </div>
        {candidateMessage && <div className="success" role="status">{candidateMessage}</div>}
        <div className="table-wrap">
          <table>
            <thead><tr><th>Candidate</th><th>Role</th><th>Stage</th><th>AI match</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {visibleCandidates.map(candidate => (
                <tr key={candidate.name}>
                  <td><strong>{candidate.name}</strong></td>
                  <td className="muted">{candidate.role}</td>
                  <td><span className="badge info">{candidate.stage}</span></td>
                  <td><strong style={{ color: '#15803d' }}>{candidate.score}%</strong></td>
                  <td>{candidate.status}</td>
                  <td><button type="button" className="ghost" style={{ padding: '7px 10px' }} onClick={() => reviewCandidate(candidate.name)}>Review</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid2">
        <div className="card stack"><h2><CalendarClock size={18} style={{ display: 'inline', marginRight: 8 }} />Upcoming interviews</h2><div className="list-item row-between"><div><strong>Thandi N. · Frontend role</strong><div className="muted">10:30 · Microsoft Teams</div></div><span className="badge warning">Today</span></div></div>
        <div className="card stack"><h2><Users size={18} style={{ display: 'inline', marginRight: 8 }} />Recruitment tools</h2><div className="row"><button className="secondary"><Search size={16} /> Search candidates</button><button className="secondary"><Briefcase size={16} /> Manage roles</button></div><div className="info"><BarChart3 size={16} style={{ verticalAlign: 'middle' }} /> AI match results remain advisory and require human review.</div></div>
      </div>
    </div>
  );
}
