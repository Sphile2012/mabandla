import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import type { Application } from '../types';
import { getApplications } from '../services/applicationService';
import { getApiError } from '../utils/apiError';

const journey = [
  ['Join', 'Create your account and review privacy information.'],
  ['Build profile', 'Enter preferences and upload your CV and documents.'],
  ['Check extracted details', 'Review and correct education, work history and skills.'],
  ['Discover opportunities', 'Browse matching vacancies and confirm listing details.'],
  ['Prepare application', 'Generate tailored CV suggestions, cover letter and draft answers.'],
  ['Review and approve', 'Check every detail and choose whether to proceed.'],
  ['Submit or hand off', 'Submit via authorized route or continue on employer website.'],
  ['Track progress', 'Record results, receive reminders and prepare for interviews.'],
];

export default function DashboardPage() {
  const { user, profile } = useAuthStore();
  const [applications, setApplications] = useState<Application[]>([]);
  const [applicationsError, setApplicationsError] = useState('');

  useEffect(() => {
    getApplications()
      .then(setApplications)
      .catch(error => setApplicationsError(getApiError(error, 'Could not load application totals.')));
  }, []);

  const awaiting = applications.filter(application => application.status === 'awaiting_approval').length;
  const interviews = applications.filter(application => application.status === 'interview').length;

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">Welcome{user?.fullName ? `, ${user.fullName}` : ''}. You review and approve every application before anything is submitted.</p>
        </div>
        <div className="row">
          <Link to="/jobs" className="btn secondary">Discover jobs</Link>
          <Link to="/applications" className="btn">Prepare application</Link>
        </div>
      </div>

      <div className="grid3">
        <div className="stat"><div className="muted">Profile completion</div><div className="value">{profile?.completionPercentage ?? 0}%</div><div className="progress" style={{ marginTop: 8 }}><span style={{ width: `${profile?.completionPercentage ?? 0}%` }} /></div></div>
        <div className="stat"><div className="muted">Awaiting your approval</div><div className="value">{awaiting}</div><small>No application is submitted without your approval</small></div>
        <div className="stat"><div className="muted">Interviews scheduled</div><div className="value">{interviews}</div><small>Reminders and preparation support</small></div>
        <div className="stat"><div className="muted">Applications tracked</div><div className="value">{applications.length}</div><small>Status, notes, references, follow-ups</small></div>
      </div>
      {applicationsError && <div className="error" role="alert">{applicationsError}</div>}

      <div className="grid2">
        <div className="card stack">
          <h2>Suggested user journey</h2>
          <div className="list">
            {journey.map(([title, desc], i) => (
              <div key={title} className="list-item">
                <div className="row-between"><strong>{i + 1}. {title}</strong><span className="badge">{i < 2 ? 'Start here' : 'Guided'}</span></div>
                <p className="muted">{desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="stack">
          <div className="card stack">
            <h2>Action needed</h2>
            <div className="list">
              <div className="list-item">
                <div className="row-between"><strong>Update your application statuses</strong><span className="badge info">Your tracker</span></div>
                <p className="muted">Record employer updates and keep your next steps, interviews, and outcomes current.</p>
                <Link to="/tracker" className="btn" style={{ width: 'fit-content' }}>Open application tracker</Link>
              </div>
              <div className="list-item">
                <div className="row-between"><strong>Check extracted CV details</strong><span className="badge info">User confirmation required</span></div>
                <p className="muted">AI suggests structured details from your CV; you must confirm or correct them. The system never invents qualifications.</p>
                <Link to="/documents" className="btn secondary" style={{ width: 'fit-content' }}>Open document vault</Link>
              </div>
            </div>
          </div>

          <div className="card stack">
            <h2>Important principles</h2>
            <div className="info">The platform does not apply blindly. You review vacancies, check prepared information, and approve applications before submission.</div>
            <ul style={{ margin: 0, paddingLeft: 18 }} className="muted">
              <li>AI suggestions are editable and never treated as verified facts.</li>
              <li>Missing or unclear listing details are shown; you make the final eligibility decision.</li>
              <li>Submissions use authorized APIs/integrations or guided hand-off — no bypassing access controls.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
