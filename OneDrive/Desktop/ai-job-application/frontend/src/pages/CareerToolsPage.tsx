import { useEffect, useState } from 'react';
import { Download, FileText, Linkedin, Save, Sparkles } from 'lucide-react';
import api from '../lib/api';
import { getApiError } from '../utils/apiError';
import type { JobListing, ProfileDetails } from '../types';
import { getVerifiedJobs } from '../services/jobService';
import { useAuthStore } from '../store/authStore';
import AddressFields, { type AddressLocation } from '../components/AddressFields';

interface CvContent {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  country: string;
  province: string;
  city: string;
  postalCode: string;
  linkedIn: string;
  portfolio: string;
  summary: string;
  skills: string[];
  qualifications: string[];
  certifications: string[];
  languages: string[];
  workExperience: Array<Record<string, unknown>>;
  education: Array<Record<string, unknown>>;
}

interface CvVersion {
  id: string;
  title: string;
  content: CvContent;
  target_job_listing_id: string | null;
  created_at: string;
}

interface AtsResult {
  score: number;
  checks: Array<{ label: string; passed: boolean; advice: string }>;
  matchedKeywords: string[];
  note: string;
}

function listText(value: string): string[] {
  return value.split(',').map(item => item.trim()).filter(Boolean);
}

function experienceToText(entries: ProfileDetails['workExperience']): string {
  return (entries || []).map(entry => [
    entry.jobTitle, entry.companyName, entry.startDate,
    entry.isCurrent ? 'Present' : entry.endDate || '', entry.description || ''
  ].join(' | ')).join('\n');
}

function educationToText(entries: ProfileDetails['education']): string {
  return (entries || []).map(entry => [
    entry.institutionName, entry.degreeType, entry.fieldOfStudy, entry.startDate || '', entry.endDate || ''
  ].join(' | ')).join('\n');
}

function parseExperience(value: string): CvContent['workExperience'] {
  return value.split(/\r?\n/).map(line => line.split('|').map(part => part.trim())).filter(parts => parts[0] && parts[1])
    .map(parts => ({
      jobTitle: parts[0],
      companyName: parts[1],
      startDate: parts[2] || '',
      endDate: /^(present|current)$/i.test(parts[3] || '') ? '' : parts[3] || '',
      isCurrent: /^(present|current)$/i.test(parts[3] || ''),
      description: parts.slice(4).join(' | '),
      achievements: []
    }));
}

function parseEducation(value: string): CvContent['education'] {
  return value.split(/\r?\n/).map(line => line.split('|').map(part => part.trim())).filter(parts => parts[0] && parts[1])
    .map(parts => ({
      institutionName: parts[0],
      degreeType: parts[1],
      fieldOfStudy: parts[2] || '',
      startDate: parts[3] || '',
      endDate: parts[4] || ''
    }));
}

function getApiArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? value as T[] : [];
}

function contentFromProfile(user: { fullName: string | null; email: string; phoneNumber: string | null } | null, details: ProfileDetails | undefined): CvContent {
  return {
    fullName: user?.fullName || '',
    email: user?.email || '',
    phone: user?.phoneNumber || '',
    location: details?.location || '',
    country: details?.country || '',
    province: details?.province || '',
    city: details?.city || details?.location || '',
    postalCode: details?.postalCode || '',
    linkedIn: details?.linkedIn || '',
    portfolio: details?.portfolio || '',
    summary: details?.summary || '',
    skills: details?.skills || [],
    qualifications: details?.qualifications || [],
    certifications: details?.certifications || [],
    languages: [],
    workExperience: details?.workExperience || [],
    education: details?.education || []
  };
}

function contentToEditor(content: CvContent) {
  return {
    fullName: content.fullName || '',
    email: content.email || '',
    phone: content.phone || '',
    location: content.location || '',
    country: content.country || '',
    province: content.province || '',
    city: content.city || content.location || '',
    postalCode: content.postalCode || '',
    linkedIn: content.linkedIn || '',
    portfolio: content.portfolio || '',
    summary: content.summary || '',
    skills: (content.skills || []).join(', '),
    qualifications: (content.qualifications || []).join(', '),
    certifications: (content.certifications || []).join(', '),
    languages: (content.languages || []).join(', '),
    experience: experienceToText(content.workExperience as ProfileDetails['workExperience']),
    education: educationToText(content.education as ProfileDetails['education'])
  };
}

export default function CareerToolsPage() {
  const { user, profile } = useAuthStore();
  const [versions, setVersions] = useState<CvVersion[]>([]);
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [selectedVersion, setSelectedVersion] = useState('');
  const [title, setTitle] = useState('My CV');
  const [targetJobId, setTargetJobId] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState<AddressLocation>({ country: '', province: '', city: '', postalCode: '' });
  const [linkedIn, setLinkedIn] = useState('');
  const [portfolio, setPortfolio] = useState('');
  const [summary, setSummary] = useState('');
  const [experience, setExperience] = useState('');
  const [education, setEducation] = useState('');
  const [skills, setSkills] = useState('');
  const [qualifications, setQualifications] = useState('');
  const [certifications, setCertifications] = useState('');
  const [languages, setLanguages] = useState('');
  const [consent, setConsent] = useState(false);
  const [ats, setAts] = useState<AtsResult | null>(null);
  const [tailored, setTailored] = useState<{ content: CvContent; changes: string[]; warning: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  function applyContent(content: CvContent) {
    const editor = contentToEditor(content);
    setFullName(editor.fullName);
    setEmail(editor.email);
    setPhone(editor.phone);
    setAddress({
      country: editor.country,
      province: editor.province,
      city: editor.city || editor.location,
      postalCode: editor.postalCode
    });
    setLinkedIn(editor.linkedIn);
    setPortfolio(editor.portfolio);
    setSummary(editor.summary);
    setSkills(editor.skills);
    setQualifications(editor.qualifications);
    setCertifications(editor.certifications);
    setLanguages(editor.languages);
    setExperience(editor.experience);
    setEducation(editor.education);
  }

  useEffect(() => {
    Promise.all([api.get('/api/cv'), getVerifiedJobs()])
      .then(([cvResponse, verifiedJobs]) => {
        const savedVersions = getApiArray<CvVersion>(cvResponse.data.data);
        setVersions(savedVersions);
        setJobs(verifiedJobs);
        if (savedVersions.length > 0) {
          setSelectedVersion(savedVersions[0].id);
          setTitle(savedVersions[0].title);
          setTargetJobId(savedVersions[0].target_job_listing_id || '');
          applyContent(savedVersions[0].content);
        } else {
          applyContent(contentFromProfile(user, profile?.profileDetails));
        }
      })
      .catch(loadError => setError(getApiError(loadError, 'Could not load CV tools.')))
      .finally(() => setLoading(false));
  }, []);

  function chooseVersion(versionId: string) {
    const version = versions.find(item => item.id === versionId);
    if (!version) return;
    setSelectedVersion(version.id);
    setTitle(version.title);
    setTargetJobId(version.target_job_listing_id || '');
    applyContent(version.content);
    setAts(null);
    setTailored(null);
  }

  function currentContent(): CvContent {
    return {
      fullName, email, phone,
      location: [address.city, address.province, address.country].filter(Boolean).join(', '),
      country: address.country,
      province: address.province,
      city: address.city,
      postalCode: address.postalCode,
      linkedIn, portfolio, summary,
      skills: listText(skills),
      qualifications: listText(qualifications),
      certifications: listText(certifications),
      languages: listText(languages),
      workExperience: parseExperience(experience),
      education: parseEducation(education)
    };
  }

  async function saveCv() {
    setWorking(true);
    setError('');
    setMessage('');
    try {
      const response = await api.post('/api/cv', {
        title: title.trim() || 'My CV',
        content: currentContent(),
        targetJobId: targetJobId || null
      });
      const saved = response.data.data as CvVersion;
      setVersions(current => [saved, ...current]);
      setSelectedVersion(saved.id);
      setMessage('CV version saved securely to your account.');
    } catch (saveError) {
      setError(getApiError(saveError, 'Could not save this CV.'));
    } finally {
      setWorking(false);
    }
  }

  async function analyzeAts() {
    setWorking(true);
    setError('');
    try {
      const response = await api.post('/api/cv/ats-analysis', {
        content: currentContent(),
        jobId: targetJobId || null
      });
      setAts(response.data.data);
    } catch (analysisError) {
      setError(getApiError(analysisError, 'Could not analyse ATS compatibility.'));
    } finally {
      setWorking(false);
    }
  }

  async function tailorCv() {
    if (!targetJobId || !consent) return;
    setWorking(true);
    setError('');
    setTailored(null);
    try {
      const response = await api.post('/api/cv/tailor', {
        content: currentContent(),
        jobId: targetJobId,
        consentAiProcessing: consent
      });
      setTailored(response.data.data);
    } catch (tailorError) {
      setError(getApiError(tailorError, 'Could not tailor this CV.'));
    } finally {
      setWorking(false);
    }
  }

  function acceptTailoredCv() {
    if (!tailored) return;
    applyContent(tailored.content);
    setTailored(null);
    setMessage('Tailored suggestions applied to the editor. Review each statement before saving.');
  }

  const selectedJob = jobs.find(job => job.id === targetJobId);
  const profileLocation = [address.city, address.province, address.country].filter(Boolean).join(', ');
  const linkedInHeadline = `${fullName || 'Career professional'} | ${preferredTitle(fullName, skills)} | ${profileLocation || 'Open to opportunities'}`;
  const linkedInAbout = summary || `Results-focused ${preferredTitle(fullName, skills).toLowerCase()}${skills ? ` with experience across ${skills.split(',').slice(0, 4).join(', ')}` : ''}${profileLocation ? ` based in ${profileLocation}` : ''}. Add a summary based on your real experience and achievements.`;

  function preferredTitle(name: string, skillText: string) {
    void name;
    const firstSkill = skillText.split(',').map(item => item.trim()).find(Boolean);
    return firstSkill ? `${firstSkill} professional` : 'Career professional';
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>CV Builder, Revamp & ATS Review</h1>
          <p className="muted">Create a CV from scratch or start with your confirmed profile. Tailor it to a verified job, review every suggestion, and print or save it as PDF.</p>
        </div>
        <div className="row">
          <button type="button" className="secondary" onClick={() => window.print()}><Download size={16} /> Print / Save as PDF</button>
          <button type="button" onClick={() => void saveCv()} disabled={working}><Save size={16} /> Save version</button>
        </div>
      </div>

      {error && <div className="danger" role="alert">{error}</div>}
      {message && <div className="info" role="status">{message}</div>}
      {loading && <div className="muted">Loading your saved CVs and verified job listings…</div>}

      <section className="card linkedin-optimizer">
        <div className="linkedin-optimizer-head">
          <span className="linkedin-icon"><Linkedin size={22} /></span>
          <div>
            <h2>LinkedIn profile revamp</h2>
            <p className="muted">A starting point based on the profile and CV details you have already confirmed.</p>
          </div>
        </div>
        <div className="grid2">
          <div className="field">
            <label htmlFor="linkedin-headline">Suggested headline</label>
            <textarea id="linkedin-headline" rows={3} value={linkedInHeadline} readOnly />
          </div>
          <div className="field">
            <label htmlFor="linkedin-about">Suggested About section</label>
            <textarea id="linkedin-about" rows={6} value={linkedInAbout} readOnly />
          </div>
        </div>
        <p className="muted">Review every claim, add measurable achievements, and copy only what accurately represents you. Do not add skills you cannot demonstrate.</p>
      </section>

      <div className="grid2">
        <div className="card stack">
          <div className="field">
            <label htmlFor="cv-version">Saved CV versions</label>
            <select id="cv-version" value={selectedVersion} onChange={event => chooseVersion(event.target.value)}>
              <option value="">New CV</option>
              {versions.map(version => <option key={version.id} value={version.id}>{version.title} · {new Date(version.created_at).toLocaleDateString()}</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor="cv-title">Version title</label><input id="cv-title" value={title} onChange={event => setTitle(event.target.value)} placeholder="e.g. Frontend Developer CV" /></div>
          <div className="field">
            <label htmlFor="cv-target-job">Tailor for verified job (optional)</label>
            <select id="cv-target-job" value={targetJobId} onChange={event => setTargetJobId(event.target.value)}>
              <option value="">General CV</option>
              {jobs.map(job => <option key={job.id} value={job.id}>{job.title} — {job.companyName}</option>)}
            </select>
          </div>

          <h2>Contact information</h2>
          <div className="grid2">
            <div className="field"><label htmlFor="cv-full-name">Full name</label><input id="cv-full-name" value={fullName} onChange={event => setFullName(event.target.value)} /></div>
            <div className="field"><label htmlFor="cv-email">Email</label><input id="cv-email" type="email" value={email} onChange={event => setEmail(event.target.value)} /></div>
            <div className="field"><label htmlFor="cv-phone">Phone</label><input id="cv-phone" value={phone} onChange={event => setPhone(event.target.value)} /></div>
            <AddressFields idPrefix="builder-address" value={address} onChange={setAddress} />
            <div className="field"><label htmlFor="cv-linkedin">LinkedIn</label><input id="cv-linkedin" value={linkedIn} onChange={event => setLinkedIn(event.target.value)} /></div>
            <div className="field"><label htmlFor="cv-portfolio">Portfolio / website</label><input id="cv-portfolio" value={portfolio} onChange={event => setPortfolio(event.target.value)} /></div>
          </div>
          <div className="field"><label htmlFor="cv-summary-editor">Professional summary</label><textarea id="cv-summary-editor" rows={4} value={summary} onChange={event => setSummary(event.target.value)} /></div>
          <div className="field"><label htmlFor="cv-experience-editor">Experience (one per line: Role | Company | Start | End/Present | Achievements)</label><textarea id="cv-experience-editor" rows={6} value={experience} onChange={event => setExperience(event.target.value)} /></div>
          <div className="field"><label htmlFor="cv-education-editor">Education (one per line: School | Qualification | Field | Start | End)</label><textarea id="cv-education-editor" rows={5} value={education} onChange={event => setEducation(event.target.value)} /></div>
          <div className="field"><label htmlFor="cv-skills">Skills</label><textarea id="cv-skills" rows={3} value={skills} onChange={event => setSkills(event.target.value)} placeholder="Use only skills you can demonstrate." /></div>
          <div className="grid2">
            <div className="field"><label htmlFor="cv-qualifications">Qualifications</label><textarea id="cv-qualifications" rows={3} value={qualifications} onChange={event => setQualifications(event.target.value)} /></div>
            <div className="field"><label htmlFor="cv-certifications">Certifications & licences</label><textarea id="cv-certifications" rows={3} value={certifications} onChange={event => setCertifications(event.target.value)} /></div>
          </div>
          <div className="field"><label htmlFor="cv-languages">Languages</label><input id="cv-languages" value={languages} onChange={event => setLanguages(event.target.value)} /></div>
        </div>

        <div className="stack">
          <div className="card stack">
            <h2>Live CV preview</h2>
            <div className="cv-print-area stack">
              <header className="cv-print-header">
                <h1>{fullName || 'Your name'}</h1>
                <p>{[email, phone, address.city, address.province, address.country, address.postalCode, linkedIn, portfolio].filter(Boolean).join(' · ')}</p>
              </header>
              {summary && <section><h2>Professional Summary</h2><p>{summary}</p></section>}
              {experience && <section><h2>Work Experience</h2>{parseExperience(experience).map((entry, index) => <div key={`${entry.jobTitle}-${index}`}><h3>{String(entry.jobTitle)} · {String(entry.companyName)}</h3><p className="muted">{String(entry.startDate)}{entry.isCurrent ? ' – Present' : entry.endDate ? ` – ${String(entry.endDate)}` : ''}</p><p>{String(entry.description)}</p></div>)}</section>}
              {education && <section><h2>Education</h2>{parseEducation(education).map((entry, index) => <div key={`${entry.institutionName}-${index}`}><h3>{String(entry.degreeType)}{entry.fieldOfStudy ? ` · ${String(entry.fieldOfStudy)}` : ''}</h3><p>{String(entry.institutionName)}</p><p className="muted">{String(entry.startDate)}{entry.endDate ? ` – ${String(entry.endDate)}` : ''}</p></div>)}</section>}
              {skills && <section><h2>Skills</h2><p>{skills}</p></section>}
              {qualifications && <section><h2>Qualifications</h2><p>{qualifications}</p></section>}
              {certifications && <section><h2>Certifications</h2><p>{certifications}</p></section>}
              {languages && <section><h2>Languages</h2><p>{languages}</p></section>}
            </div>
          </div>

          <div className="card stack">
            <h2>ATS compatibility check</h2>
            <p className="muted">Checks core sections and, when selected, keyword overlap with a verified job. It is guidance—not a promise of ATS ranking or recruiter selection.</p>
            <button type="button" className="secondary" onClick={() => void analyzeAts()} disabled={working}><Sparkles size={16} /> Analyse CV</button>
            {ats && (
              <>
                <div className="badge primary" style={{ width: 'fit-content', fontSize: 20 }}>{ats.score}% checklist complete</div>
                <div className="list">{ats.checks.map(check => <div key={check.label} className="list-item"><strong>{check.passed ? '✓ ' : '• '}{check.label}</strong><p className="muted">{check.passed ? 'Looks present.' : check.advice}</p></div>)}</div>
                {targetJobId && <div className="info">Job keywords found in your skills: {ats.matchedKeywords.join(', ') || 'none detected'}</div>}
                <small>{ats.note}</small>
              </>
            )}
          </div>

          <div className="card stack">
            <h2>Tailor / revamp for this job</h2>
            <p className="muted">AI can reorganize and rephrase your real experience for a selected verified vacancy. It must not add unsupported facts.</p>
            <label className="checkline">
              <input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} />
              <span>I consent to sending this CV, including personal details, and the selected job description to the configured AI provider for tailoring.</span>
            </label>
            <button type="button" onClick={() => void tailorCv()} disabled={!targetJobId || !consent || working}><Sparkles size={16} /> Tailor this CV</button>
            {!selectedJob && <small>Select an open verified job above to enable tailoring.</small>}
            {tailored && (
              <div className="stack">
                <div className="warning">{tailored.warning}</div>
                <strong>Suggested changes</strong>
                <ul>{tailored.changes.map((change, index) => <li key={`${change}-${index}`}>{change}</li>)}</ul>
                <div className="row">
                  <button type="button" onClick={acceptTailoredCv}>Review in editor</button>
                  <button type="button" className="ghost" onClick={() => setTailored(null)}>Discard suggestions</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="info"><FileText size={16} style={{ verticalAlign: 'text-bottom' }} /> Print / Save as PDF opens your browser’s print dialog. Choose “Save as PDF” to download an ATS-readable document.</div>
    </div>
  );
}
