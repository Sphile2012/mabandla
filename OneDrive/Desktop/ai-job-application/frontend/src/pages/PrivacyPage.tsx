import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';
import { getApplications } from '../services/applicationService';

export default function PrivacyPage() {
  const navigate = useNavigate();
  const logout = useAuthStore(state => state.logout);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);

  async function exportData() {
    setWorking(true);
    setError('');
    setMessage('');
    try {
      const [profileResponse, documentsResponse, applications] = await Promise.all([
        api.get('/api/profile'),
        api.get('/api/documents'),
        getApplications()
      ]);
      const exportPayload = {
        exportedAt: new Date().toISOString(),
        profile: profileResponse.data.data,
        documents: Array.isArray(documentsResponse.data.data) ? documentsResponse.data.data : [],
        applications
      };
      const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `talentra-data-export-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setMessage('Your account data export has been downloaded.');
    } catch (exportError: any) {
      setError(exportError?.response?.data?.error || exportError?.message || 'Could not export your data.');
    } finally {
      setWorking(false);
    }
  }

  async function deleteAccount() {
    if (!window.confirm('Permanently delete this account and its profile, documents, applications, and notifications? This cannot be undone.')) return;
    setWorking(true);
    setError('');
    try {
      await api.delete('/api/auth/account');
      await logout();
      navigate('/register', { replace: true });
    } catch (deleteError: any) {
      setError(deleteError?.response?.data?.error || deleteError?.message || 'Could not delete your account.');
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>Privacy, trust & security</h1>
          <p className="muted">CVs and certificates contain personal information. For a South African launch, the platform is designed around POPIA principles: clear purpose, minimal collection, user control, and secure handling.</p>
        </div>
      </div>

      <div className="grid2">
        <div className="card stack">
          <h2>POPIA-aligned commitments</h2>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>Explain what information is collected, why it is needed, who receives it, how long it is kept, and your rights.</li>
            <li>Use role-based access, least-privilege permissions, secure file storage, and expiring download links.</li>
            <li>Obtain clear permission before sharing documents or submitting applications.</li>
            <li>Keep an audit trail of important actions, approvals and submissions without exposing unnecessary personal data.</li>
            <li>Provide account export and deletion processes, plus a retention schedule for documents and application records.</li>
            <li>Do not sell CVs or personal information. Do not use data for unrelated purposes without a legal basis and clear notice.</li>
          </ul>
        </div>
        <div className="card stack">
          <h2>Security safeguards</h2>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>Encryption in transit and at rest; protected secrets and API keys.</li>
            <li>Protection against malicious uploads, prompt injection in CVs/job descriptions, account takeover, and fraudulent vacancies.</li>
            <li>Verification signals for employers/listings; suspicious listings can be reported.</li>
            <li>Human review route for AI errors, disputed information, and accessibility concerns.</li>
          </ul>
          <div className="warning"><strong>Important:</strong> Verification signals reduce risk but cannot guarantee a vacancy is genuine. Always confirm details on the original source.</div>
        </div>
      </div>

      <div className="card stack">
        <h2>Data controls</h2>
        <div className="grid3">
          {error && <div className="danger" role="alert">{error}</div>}
          {message && <div className="success" role="status">{message}</div>}
          <div className="list-item stack-sm"><strong>Export your data</strong><p className="muted">Download a copy of your profile, documents metadata, and application records.</p><button className="secondary" type="button" onClick={() => void exportData()} disabled={working}>{working ? 'Working…' : 'Request export'}</button></div>
          <div className="list-item stack-sm"><strong>Manage documents</strong><p className="muted">Replace or delete CVs and supporting documents. Deletion should follow retention/legal requirements where applicable.</p><button className="secondary" type="button" onClick={() => navigate('/documents')}>Go to document vault</button></div>
          <div className="list-item stack-sm"><strong>Delete account</strong><p className="muted">Permanently remove this account and its associated data.</p><button className="danger" type="button" onClick={() => void deleteAccount()} disabled={working}>Request account deletion</button></div>
        </div>
      </div>

      <div className="card stack">
        <h2>User roles & administration</h2>
        <div className="grid3">
          <div className="list-item"><strong>Job seeker</strong><p className="muted">Manages their profile, documents, preferences, approvals and application records.</p></div>
          <div className="list-item"><strong>Platform administrator</strong><p className="muted">Manages reported listings, user support, system settings, approved data sources, access controls and audit records. Access to CVs/personal documents should be restricted and logged.</p></div>
          <div className="list-item"><strong>Potential future employer account</strong><p className="muted">Employers could publish verified vacancies and receive applications through a controlled employer portal (later phase, not required for first release).</p></div>
        </div>
      </div>
    </div>
  );
}
