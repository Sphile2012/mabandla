import { FormEvent, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Calendar, Download, ExternalLink, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Application, ApplicationStatus } from '../types';
import { createApplication, deleteApplication, getApplications, updateApplication, updateApplicationStatus } from '../services/applicationService';
import { getApiError } from '../utils/apiError';

const statuses: Array<{ value: ApplicationStatus; label: string }> = [
  { value: 'saved', label: 'Saved' },
  { value: 'preparing', label: 'Preparing' },
  { value: 'awaiting_approval', label: 'Awaiting approval' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'assessment', label: 'Assessment' },
  { value: 'interview', label: 'Interview' },
  { value: 'offer', label: 'Offer' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'withdrawn', label: 'Withdrawn' },
  { value: 'closed', label: 'Closed' }
];

const filters = [
  { label: 'All', value: 'all' },
  ...statuses.map(status => ({ label: status.label, value: status.value })),
  { label: 'Closed applications', value: 'closed-group' }
] as const;

function labelForStatus(status: string) {
  return status.replace(/_/g, ' ').replace(/\b\w/g, character => character.toUpperCase());
}

function isClosed(status: ApplicationStatus) {
  return ['rejected', 'withdrawn', 'closed'].includes(status);
}

function safeDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString();
}

export default function TrackerPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [filter, setFilter] = useState<string>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<ApplicationStatus>('saved');
  const [applicationReference, setApplicationReference] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editReference, setEditReference] = useState('');
  const [editFollowUpDate, setEditFollowUpDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editInterviewDate, setEditInterviewDate] = useState('');
  const [editInterviewType, setEditInterviewType] = useState('Interview');
  const [editInterviewLocation, setEditInterviewLocation] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingIds, setUpdatingIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [subscriptionRequired, setSubscriptionRequired] = useState(false);

  useEffect(() => {
    getApplications()
      .then(setApplications)
      .catch(loadError => setError(getApiError(loadError, 'Could not load your applications.')))
      .finally(() => setLoading(false));
  }, []);

  const visibleApplications = useMemo(() => {
    if (filter === 'all') return applications;
    if (filter === 'closed-group') return applications.filter(application => isClosed(application.status));
    return applications.filter(application => application.status === filter);
  }, [applications, filter]);

  const counts = useMemo(() => ({
    total: applications.length,
    active: applications.filter(application => !isClosed(application.status)).length,
    interviews: applications.filter(application => application.status === 'interview').length,
    offers: applications.filter(application => application.status === 'offer').length
  }), [applications]);

  async function addApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    setSubscriptionRequired(false);
    try {
      const created = await createApplication({
        companyName: company.trim(),
        jobTitle: role.trim(),
        sourceUrl: sourceUrl.trim(),
        status,
        notes: notes.trim(),
        applicationReference: applicationReference.trim(),
        followUpDate: followUpDate || undefined
      });
      setApplications(current => [created, ...current]);
      setCompany('');
      setRole('');
      setSourceUrl('');
      setNotes('');
      setStatus('saved');
      setApplicationReference('');
      setFollowUpDate('');
      setShowAdd(false);
      setMessage('Application added to your tracker.');
    } catch (saveError) {
      setError(getApiError(saveError, 'Could not add this application.'));
      setSubscriptionRequired(axios.isAxiosError(saveError) && saveError.response?.status === 402);
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(applicationId: string, nextStatus: ApplicationStatus) {
    setError('');
    setMessage('');
    setSubscriptionRequired(false);
    setUpdatingIds(current => new Set(current).add(applicationId));
    try {
      const updated = await updateApplicationStatus(applicationId, nextStatus);
      setApplications(current => current.map(application => application.id === updated.id ? updated : application));
      setMessage(`Status updated to ${labelForStatus(nextStatus)}.`);
    } catch (updateError) {
      setError(getApiError(updateError, 'Could not update application status.'));
      setSubscriptionRequired(axios.isAxiosError(updateError) && updateError.response?.status === 402);
    } finally {
      setUpdatingIds(current => {
        const next = new Set(current);
        next.delete(applicationId);
        return next;
      });
    }
  }

  function beginTrackingEdit(application: Application) {
    setEditingId(application.id);
    setEditReference(application.applicationReference || '');
    setEditFollowUpDate(application.followUpDate || '');
    setEditNotes(application.notes || '');
    setEditInterviewDate(application.interviewDates[0]?.date || '');
    setEditInterviewType(application.interviewDates[0]?.type || 'Interview');
    setEditInterviewLocation(application.interviewDates[0]?.location || '');
  }

  async function saveTrackingEdit(applicationId: string) {
    setError('');
    setMessage('');
    setUpdatingIds(current => new Set(current).add(applicationId));
    try {
      const updated = await updateApplication(applicationId, {
        applicationReference: editReference.trim() || null,
        followUpDate: editFollowUpDate || null,
        notes: editNotes.trim() || null,
        interviewDates: editInterviewDate ? [{
          date: editInterviewDate,
          type: editInterviewType.trim() || 'Interview',
          location: editInterviewLocation.trim() || undefined,
          notes: '',
          completed: false
        }] : []
      });
      setApplications(current => current.map(application => application.id === updated.id ? updated : application));
      setEditingId(null);
      setMessage('Tracking details saved.');
    } catch (updateError) {
      setError(getApiError(updateError, 'Could not save tracking details.'));
    } finally {
      setUpdatingIds(current => {
        const next = new Set(current);
        next.delete(applicationId);
        return next;
      });
    }
  }

  async function removeApplication(applicationId: string) {
    if (!window.confirm('Remove this application from your tracker?')) return;
    setError('');
    setMessage('');
    setUpdatingIds(current => new Set(current).add(applicationId));
    try {
      await deleteApplication(applicationId);
      setApplications(current => current.filter(application => application.id !== applicationId));
      setMessage('Application removed from your tracker.');
    } catch (deleteError) {
      setError(getApiError(deleteError, 'Could not remove this application.'));
    } finally {
      setUpdatingIds(current => {
        const next = new Set(current);
        next.delete(applicationId);
        return next;
      });
    }
  }

  function exportApplications() {
    const columns = ['Company', 'Role', 'Status', 'Reference', 'Source URL', 'Follow-up date', 'Submitted at', 'Notes'];
    const escapeCsv = (value: string | null | undefined) => `"${String(value || '').replace(/"/g, '""')}"`;
    const rows = applications.map(application => [
      application.companyName,
      application.jobTitle,
      labelForStatus(application.status),
      application.applicationReference,
      application.sourceUrl,
      application.followUpDate,
      application.submittedAt,
      application.notes
    ].map(escapeCsv).join(','));
    const csv = [columns.join(','), ...rows].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `talentra-applications-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="text-slate-900">Application tracker</h1>
          <p className="muted">Keep every application in one place and update its status as you hear back.</p>
        </div>
        <div className="row">
          <button type="button" className="secondary" onClick={exportApplications} disabled={applications.length === 0}><Download size={16} /> Export CSV</button>
          <button type="button" onClick={() => setShowAdd(value => !value)}><Plus size={16} /> Add application</button>
        </div>
      </div>

      {error && <div className="error" role="alert">{error}</div>}
      {subscriptionRequired && (
        <div className="warning" role="note">
          A subscription or active trial is required for application preparation and approval.{' '}
          <Link to="/pricing">Start the 3-day free trial</Link>
        </div>
      )}
      {message && <div className="success" role="status">{message}</div>}

      {showAdd && (
        <form className="card stack" onSubmit={event => void addApplication(event)}>
          <h2>Add application</h2>
          <div className="grid2">
            <div className="field"><label htmlFor="application-company">Company</label><input id="application-company" required maxLength={200} value={company} onChange={event => setCompany(event.target.value)} placeholder="Employer name" /></div>
            <div className="field"><label htmlFor="application-role">Role</label><input id="application-role" required maxLength={200} value={role} onChange={event => setRole(event.target.value)} placeholder="Job title" /></div>
            <div className="field"><label htmlFor="application-source">Job listing URL (optional)</label><input id="application-source" type="url" value={sourceUrl} onChange={event => setSourceUrl(event.target.value)} placeholder="https://…" /></div>
            <div className="field"><label htmlFor="application-status">Current status</label><select id="application-status" value={status} onChange={event => setStatus(event.target.value as ApplicationStatus)}>{statuses.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></div>
            <div className="field"><label htmlFor="application-reference">Application reference (optional)</label><input id="application-reference" maxLength={200} value={applicationReference} onChange={event => setApplicationReference(event.target.value)} placeholder="Employer or portal reference" /></div>
            <div className="field"><label htmlFor="application-follow-up">Follow-up date (optional)</label><input id="application-follow-up" type="date" value={followUpDate} onChange={event => setFollowUpDate(event.target.value)} /></div>
          </div>
          <div className="field"><label htmlFor="application-notes">Notes (optional)</label><textarea id="application-notes" rows={3} maxLength={2000} value={notes} onChange={event => setNotes(event.target.value)} placeholder="Follow-up reminders, reference number, or next steps" /></div>
          <div className="row"><button type="submit" disabled={saving || !company.trim() || !role.trim()}>{saving ? 'Saving…' : 'Save application'}</button><button type="button" className="ghost" onClick={() => setShowAdd(false)}>Cancel</button></div>
        </form>
      )}

      <section className="stats-row" aria-label="Application statistics">
        <div className="stat-chip"><strong>{counts.total}</strong><span className="muted">total applications</span></div>
        <div className="stat-chip"><strong>{counts.active}</strong><span className="muted">active applications</span></div>
        <div className="stat-chip"><strong>{counts.interviews}</strong><span className="muted">interviews</span></div>
        <div className="stat-chip"><strong>{counts.offers}</strong><span className="muted">offers</span></div>
      </section>

      <div className="card stack-sm">
        <div className="status-tabs" aria-label="Filter applications">
          {filters.map(item => (
            <button key={item.value} type="button" className={filter === item.value ? 'pill active' : 'pill'} onClick={() => setFilter(item.value)}>{item.label}</button>
          ))}
        </div>
        <p className="muted">Change a status whenever you receive an update. Your changes are saved to your account.</p>
      </div>

      {loading && <div className="card muted">Loading your applications…</div>}
      {!loading && (
        <div className="list">
          {visibleApplications.map(application => {
            const nextDate = application.interviewDates[0]?.date || application.followUpDate;
            const nextDateLabel = safeDate(nextDate);
            return (
              <article key={application.id} className="card app-item">
                <div className="row-between">
                  <div className="row" style={{ alignItems: 'flex-start' }}>
                    <span className="company-mark">{application.companyName.charAt(0).toUpperCase()}</span>
                    <div>
                      <h3 style={{ marginBottom: 2 }}>{application.jobTitle}</h3>
                      <div className="muted">{application.companyName}</div>
                      <div className="meta-row" style={{ marginTop: 8 }}>
                        <span className={`status-pill ${application.status}`}>{labelForStatus(application.status)}</span>
                        {safeDate(application.submittedAt) && <span className="tag"><Calendar size={14} /> Applied {safeDate(application.submittedAt)}</span>}
                        {nextDateLabel && <span className="tag"><Calendar size={14} /> Next: {nextDateLabel}</span>}
                        {application.applicationReference && <span className="tag">Ref: {application.applicationReference}</span>}
                        {safeDate(application.lastUpdatedAt) && <span className="tag">Updated {safeDate(application.lastUpdatedAt)}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="row">
                    <div className="field">
                      <label htmlFor={`application-status-${application.id}`}>Update status</label>
                      <select id={`application-status-${application.id}`} value={application.status} disabled={updatingIds.has(application.id)} onChange={event => void changeStatus(application.id, event.target.value as ApplicationStatus)}>
                        {statuses.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
                      </select>
                    </div>
                    {application.sourceUrl && <a className="btn ghost" href={application.sourceUrl} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Listing</a>}
                    <button type="button" className="danger" disabled={updatingIds.has(application.id)} onClick={() => void removeApplication(application.id)}>Delete</button>
                  </div>
                </div>
                {application.notes && <div className="muted"><strong>Notes:</strong> {application.notes}</div>}
                {application.interviewDates.length > 0 && (
                  <div className="info">
                    <strong>Interview:</strong> {new Date(application.interviewDates[0].date).toLocaleString()} · {application.interviewDates[0].type}
                    {application.interviewDates[0].location ? ` · ${application.interviewDates[0].location}` : ''}
                  </div>
                )}
                {editingId === application.id ? (
                  <div className="card stack" style={{ boxShadow: 'none', border: '1px solid #e5e7eb' }}>
                    <h3>Edit tracking details</h3>
                    <div className="grid2">
                      <div className="field"><label htmlFor={`edit-reference-${application.id}`}>Application reference</label><input id={`edit-reference-${application.id}`} maxLength={200} value={editReference} onChange={event => setEditReference(event.target.value)} /></div>
                      <div className="field"><label htmlFor={`edit-follow-up-${application.id}`}>Follow-up date</label><input id={`edit-follow-up-${application.id}`} type="date" value={editFollowUpDate} onChange={event => setEditFollowUpDate(event.target.value)} /></div>
                      <div className="field"><label htmlFor={`edit-interview-date-${application.id}`}>Interview date</label><input id={`edit-interview-date-${application.id}`} type="datetime-local" value={editInterviewDate} onChange={event => setEditInterviewDate(event.target.value)} /></div>
                      <div className="field"><label htmlFor={`edit-interview-type-${application.id}`}>Interview type</label><input id={`edit-interview-type-${application.id}`} maxLength={100} value={editInterviewType} onChange={event => setEditInterviewType(event.target.value)} placeholder="Interview, assessment, etc." /></div>
                      <div className="field"><label htmlFor={`edit-interview-location-${application.id}`}>Interview location / link</label><input id={`edit-interview-location-${application.id}`} maxLength={500} value={editInterviewLocation} onChange={event => setEditInterviewLocation(event.target.value)} /></div>
                    </div>
                    <div className="field"><label htmlFor={`edit-notes-${application.id}`}>Private notes</label><textarea id={`edit-notes-${application.id}`} rows={3} maxLength={2000} value={editNotes} onChange={event => setEditNotes(event.target.value)} /></div>
                    <div className="row">
                      <button type="button" disabled={updatingIds.has(application.id)} onClick={() => void saveTrackingEdit(application.id)}>{updatingIds.has(application.id) ? 'Saving…' : 'Save tracking details'}</button>
                      <button type="button" className="ghost" onClick={() => setEditingId(null)}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <button type="button" className="ghost" style={{ width: 'fit-content' }} onClick={() => beginTrackingEdit(application)}>Edit tracking details</button>
                )}
                {application.status === 'awaiting_approval' && <div className="warning"><strong>Action needed:</strong> Review and approve this application before submitting or handing it off.</div>}
              </article>
            );
          })}
          {visibleApplications.length === 0 && <div className="card muted">{applications.length === 0 ? 'No applications yet. Add one to start tracking your job search.' : 'No applications in this view.'}</div>}
        </div>
      )}

      <div className="info">Talentra stores your tracker privately under your account. Status updates are manual; employers do not automatically send updates to this tracker.</div>
    </div>
  );
}
