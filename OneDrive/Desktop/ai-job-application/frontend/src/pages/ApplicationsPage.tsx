import { useEffect, useState } from 'react';
import { Building2, CalendarClock, CheckCircle2, FileText, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Application } from '../types';
import { getApplications, updateApplication } from '../services/applicationService';
import { getApiError } from '../utils/apiError';
import api from '../lib/api';

type ChangeDecision = 'accepted' | 'rejected' | 'pending';

export default function ApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [canPrepareApplications, setCanPrepareApplications] = useState(false);
  useEffect(() => {
    Promise.all([getApplications(), api.get('/api/payments/status')])
      .then(([applicationData, billingResponse]) => {
        setApplications(applicationData);
        const subscription = billingResponse.data.data?.subscription;
        const trialEnd = typeof subscription?.subscription_trial_ends_at === 'string'
          ? Date.parse(subscription.subscription_trial_ends_at)
          : 0;
        const trialActive = typeof subscription?.subscription_status === 'string'
          && ['trialing', 'cancelled'].includes(subscription.subscription_status)
          && trialEnd > Date.now();
        setCanPrepareApplications(subscription?.subscription_status === 'active' || trialActive);
      })
      .catch(loadError => setError(getApiError(loadError, 'Could not load applications.')))
      .finally(() => setLoading(false));
  }, []);
  const app = applications.find(application => application.status === 'awaiting_approval')
    || applications.find(application => application.status === 'preparing')
    || applications[0];
  const [tone, setTone] = useState<'professional' | 'friendly' | 'confident'>('professional');
  const [coverLetter, setCoverLetter] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [decisions, setDecisions] = useState<Record<number, ChangeDecision>>({});
  const [approved, setApproved] = useState(false);
  const [aiConsent, setAiConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [savedMessage, setSavedMessage] = useState('');
  useEffect(() => {
    if (!app) return;
    setCoverLetter(app.coverLetterDraft || '');
    setAnswers(app.applicationAnswers || {});
    setDecisions(Object.fromEntries((app.tailoredCvSuggestions?.changes || []).map((_, i) => [i, 'pending'])));
  }, [app?.id]);

  if (loading) return <div className="card muted">Loading application preparation…</div>;
  if (error) return <div className="danger" role="alert">{error}</div>;
  if (!app) {
    return (
      <div className="card stack">
        <h1>No application is ready to prepare</h1>
        <p className="muted">Add an application in the tracker, then return here to review CV suggestions, the cover letter, source details, and final approval.</p>
      </div>
    );
  }

  const allDecided = Object.values(decisions).every(d => d !== 'pending');
  const canApprove = allDecided && coverLetter.trim().length > 0;
  async function savePreparation(status: Application['status']) {
    if (!app) return;
    if (!canPrepareApplications) {
      setError('Start the 3-day free trial or subscribe before preparing or approving applications.');
      return;
    }
    setSaving(true);
    setSavedMessage('');
    setError('');
    try {
      const updated = await updateApplication(app.id, {
        status,
        coverLetterDraft: coverLetter,
        applicationAnswers: answers,
        tailoredCvSuggestions: app.tailoredCvSuggestions
      });
      setApplications(current => current.map(item => item.id === updated.id ? updated : item));
      setSavedMessage(status === 'awaiting_approval' ? 'Application review and approval saved.' : 'Application preparation saved.');
    } catch (saveError) {
      setError(getApiError(saveError, 'Could not save application preparation.'));
    } finally {
      setSaving(false);
    }
  }
  async function generateCoverLetter() {
    if (!app || !aiConsent) return;
    setGenerating(true);
    setError('');
    setSavedMessage('');
    try {
      const response = await api.post('/api/ai/cover-letter', {
        applicationId: app.id,
        tone,
        consentAiProcessing: true
      });
      setCoverLetter(response.data.data.draft);
      setSavedMessage(response.data.data.warning);
    } catch (generationError) {
      setError(getApiError(generationError, 'Could not generate a cover letter.'));
    } finally {
      setGenerating(false);
    }
  }
  const checklist = [
    { label: 'CV selected and documents ready', done: !!app.cvVersionId },
    { label: 'Tailored CV edits reviewed', done: allDecided },
    { label: 'Cover letter and answers reviewed', done: coverLetter.trim().length > 0 },
    { label: 'Source details confirmed', done: !!app.sourceUrl },
    { label: 'Explicit approval given', done: approved },
  ];
  const progress = Math.round((checklist.filter(c => c.done).length / checklist.length) * 100);

  return (
    <div className="stack">
      {!canPrepareApplications && (
        <div className="warning" role="note">
          Prepare and approve applications with the R29/month plan, including a 3-day free trial. Job browsing and profile editing stay free.{' '}
          <Link to="/pricing">View plan and trial terms</Link>
        </div>
      )}
      <section className="readiness-hero shadow-glow ring-1 ring-white/20" style={{ gridTemplateColumns: '1fr auto' }}>
        <div className="stack-sm">
          <div style={{ fontWeight: 700, opacity: 0.9 }}>Prepare for your next application</div>
          <h1 style={{ color: '#fff', marginBottom: 4 }}>{app.jobTitle}</h1>
          <div className="row" style={{ gap: 10, color: 'rgba(255,255,255,0.9)' }}>
            <span className="row" style={{ gap: 6 }}><Building2 size={16} /> {app.companyName}</span>
            <span className="row" style={{ gap: 6 }}><CalendarClock size={16} /> Status: {app.status.replace('_', ' ')}</span>
          </div>
          <p className="muted" style={{ maxWidth: 760 }}>Keep your documents, details, and next steps ready. AI can suggest drafts, but you review every change and explicitly approve before any submission or hand-off.</p>
          <div className="progress" style={{ background: 'rgba(255,255,255,0.25)', height: 10 }}><span style={{ width: `${progress}%`, background: '#fff' }} /></div>
          <div style={{ fontSize: 13, opacity: 0.95 }}>{progress}% ready · {checklist.filter(c => c.done).length}/{checklist.length} steps complete</div>
        </div>
        <div className="ring" style={{ ['--pct' as any]: `${progress}%` }}>
          <div className="ring-inner">{progress}%</div>
        </div>
      </section>

      <div className="grid2">
        <div className="card stack">
          <h2>Preparation checklist</h2>
          <div className="list">
            {checklist.map(item => (
              <div key={item.label} className="prep-item">
                <span className="prep-icon" style={item.done ? { background: '#ecfdf3', color: '#15803d' } : {}}>
                  {item.done ? <CheckCircle2 size={18} /> : <FileText size={18} />}
                </span>
                <div>
                  <strong>{item.label}</strong>
                  <div className="muted" style={{ fontSize: 13 }}>{item.done ? 'Complete' : 'Needs your review'}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="info"><ShieldCheck size={16} style={{ verticalAlign: 'text-bottom' }} /> No blind applications. Nothing is submitted without your explicit approval.</div>
        </div>

        <div className="card stack">
          <h2>Application details</h2>
          <div className="kv">
            <div className="muted">Role</div><div><strong>{app.jobTitle}</strong> at {app.companyName}</div>
            <div className="muted">Source</div><div>{app.sourceUrl ? <a href={app.sourceUrl} target="_blank" rel="noreferrer">Open original listing</a> : 'Manual/hand-off'}</div>
            <div className="muted">CV version</div><div>{app.cvVersionId || 'Not selected'} {app.supportingDocuments.length ? `· Supporting docs: ${app.supportingDocuments.length}` : ''}</div>
            <div className="muted">Notes</div><div>{app.notes || '—'}</div>
          </div>
        </div>
      </div>

      <div className="card stack">
        <div className="row-between">
          <div>
            <h2>Tailored CV suggestions</h2>
            <p className="muted">Suggestions show comparison to your original CV. Accept or reject every edit. No false claims or keywords that do not represent your experience.</p>
          </div>
          <span className={`badge ${allDecided ? 'success' : 'warning'}`}>{allDecided ? 'All edits reviewed' : 'Review required for each edit'}</span>
        </div>
        {!app.tailoredCvSuggestions ? <div className="muted">No tailoring suggestions for this application.</div> : (
          <div className="list">
            {app.tailoredCvSuggestions.changes.map((change, i) => (
              <div key={i} className="list-item stack-sm">
                <div className="row-between"><strong>{change.section} · {change.type}</strong><span className="badge">{decisions[i]}</span></div>
                <div className="grid2">
                  <div><div className="muted">Original</div><div className="card" style={{ background: '#fff7ed', boxShadow: 'none' }}>{change.original}</div></div>
                  <div><div className="muted">Suggested</div><div className="card" style={{ background: '#ecfdf5', boxShadow: 'none' }}>{change.suggested}</div></div>
                </div>
                <div className="info"><strong>Reason:</strong> {change.reason}</div>
                <div className="row">
                  <button className={decisions[i] === 'accepted' ? '' : 'secondary'} onClick={() => setDecisions(d => ({ ...d, [i]: 'accepted' }))}>Accept edit</button>
                  <button className={decisions[i] === 'rejected' ? 'danger' : 'ghost'} onClick={() => setDecisions(d => ({ ...d, [i]: 'rejected' }))}>Reject edit</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card stack">
        <h2>Cover letter & application answers</h2>
        <p className="muted">Drafts use your confirmed information. You can edit wording, choose tone, and approve the final version. AI should flag questions it cannot answer accurately rather than guess.</p>
        <div className="row" style={{ alignItems: 'end' }}>
          <div className="field" style={{ maxWidth: 260 }}>
            <label>Tone</label>
            <select value={tone} onChange={e => setTone(e.target.value as any)}>
              <option value="professional">Professional</option>
              <option value="friendly">Friendly</option>
              <option value="confident">Confident</option>
            </select>
          </div>
          <label className="checkline">
            <input type="checkbox" checked={aiConsent} onChange={event => setAiConsent(event.target.checked)} />
            <span>Allow my profile details and this application’s role information to be sent to the configured AI provider to draft a cover letter.</span>
          </label>
          <button className="secondary" onClick={() => void generateCoverLetter()} disabled={!canPrepareApplications || !aiConsent || generating}>
            {generating ? 'Generating…' : 'Generate draft'}
          </button>
        </div>
        <div className="field">
          <label>Cover letter draft (editable)</label>
          <textarea value={coverLetter} onChange={e => setCoverLetter(e.target.value)} style={{ minHeight: 180 }} />
        </div>
        <div className="stack-sm">
          <strong>Application answers (drafts)</strong>
          {Object.entries(answers).length === 0 ? <div className="muted">No drafted answers.</div> : Object.entries(answers).map(([q, a]) => (
            <div key={q} className="field">
              <label>{q}</label>
              <textarea value={a} onChange={e => setAnswers(prev => ({ ...prev, [q]: e.target.value }))} />
              <small className="muted">Review for accuracy. If information is missing, add it yourself — AI must not guess.</small>
            </div>
          ))}
          <div className="warning">Example flag: "Expected salary for this specific role/location?" — cannot be answered accurately from your profile alone. Please provide or confirm.</div>
        </div>
      </div>

      <div className="card stack">
        <h2>Review and approval</h2>
        <p className="muted">Review all details before submission: employer, role, source link, CV version, cover letter, answers, and documents. You must explicitly approve.</p>
        <div className="list-item stack-sm">
          <label className="checkline"><input type="checkbox" checked={allDecided} readOnly /> <span>I have accepted or rejected every tailored CV edit.</span></label>
          <label className="checkline"><input type="checkbox" checked={coverLetter.trim().length > 0} readOnly /> <span>I have reviewed and edited the cover letter/answers for accuracy.</span></label>
          <label className="checkline"><input type="checkbox" checked={!!app.sourceUrl} readOnly /> <span>I have confirmed the vacancy source/details {app.sourceUrl ? '(link available above)' : '(manual entry)'}.</span></label>
          <label className="checkline"><input type="checkbox" checked={approved} onChange={e => setApproved(e.target.checked)} /> <span><strong>I approve this application for submission/handoff.</strong> I understand nothing is submitted without this approval.</span></label>
        </div>
        <div className="row">
          <button disabled={!canPrepareApplications || !canApprove || !approved || saving} onClick={() => void savePreparation('awaiting_approval')}>{saving ? 'Saving…' : 'Save approval'}</button>
          <button className="secondary" disabled={!canPrepareApplications || saving} onClick={() => void savePreparation('preparing')}>{saving ? 'Saving…' : 'Save draft'}</button>
        </div>
        {savedMessage && <div className="success" role="status">{savedMessage}</div>}
        {!canApprove && <div className="warning">Complete all review items (decide on every CV edit and ensure cover letter is present) before approval.</div>}
      </div>

      <div className="card stack">
        <h2>Submission options</h2>
        <p className="muted">This app does not submit applications to third-party sites. After you save your approval, use the employer’s own application page to complete the process; no access controls or site restrictions are bypassed.</p>
        <div className="grid2">
          <div className="list-item stack-sm">
            <strong>Guided hand-off</strong>
            <p className="muted">Open the original listing, then complete and record the application yourself in the tracker.</p>
            {app.sourceUrl
              ? <a className="btn secondary" href={app.sourceUrl} target="_blank" rel="noopener noreferrer">Continue to application website</a>
              : <span className="muted">No employer listing URL is attached.</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
