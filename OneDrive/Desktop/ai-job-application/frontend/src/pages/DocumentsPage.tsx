import { ChangeEvent, useEffect, useMemo, useState } from 'react';
import { Download, FileText, Trash2, UploadCloud } from 'lucide-react';
import api from '../lib/api';
import type { Document, ExtractedCVData } from '../types';
import { getApiError } from '../utils/apiError';
import { useAuthStore } from '../store/authStore';
import AddressFields, { type AddressLocation } from '../components/AddressFields';

type DocumentRow = Record<string, unknown>;

function stringValue(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function experienceToText(entries: ExtractedCVData['workExperience']): string {
  return (entries || []).map(entry => [
    entry.jobTitle,
    entry.companyName,
    entry.startDate,
    entry.isCurrent ? 'Present' : entry.endDate || '',
    entry.description || ''
  ].join(' | ')).join('\n');
}

function educationToText(entries: ExtractedCVData['education']): string {
  return (entries || []).map(entry => [
    entry.institutionName,
    entry.degreeType,
    entry.fieldOfStudy,
    entry.startDate || '',
    entry.endDate || ''
  ].join(' | ')).join('\n');
}

function parseExperience(value: string): NonNullable<ExtractedCVData['workExperience']> {
  return value.split(/\r?\n/).map(line => line.split('|').map(part => part.trim())).filter(parts => parts[0] && parts[1])
    .map(parts => ({
      jobTitle: parts[0],
      companyName: parts[1],
      startDate: parts[2] || '',
      ...(parts[3] && !/^(present|current)$/i.test(parts[3]) ? { endDate: parts[3] } : {}),
      isCurrent: /^(present|current)$/i.test(parts[3] || ''),
      ...(parts[4] ? { description: parts.slice(4).join(' | ') } : {}),
      achievements: []
    }));
}

function parseEducation(value: string): NonNullable<ExtractedCVData['education']> {
  return value.split(/\r?\n/).map(line => line.split('|').map(part => part.trim())).filter(parts => parts[0] && parts[1])
    .map(parts => ({
      institutionName: parts[0],
      degreeType: parts[1],
      fieldOfStudy: parts[2] || '',
      ...(parts[3] ? { startDate: parts[3] } : {}),
      ...(parts[4] ? { endDate: parts[4] } : {})
    }));
}

function mapDocument(row: DocumentRow): Document {
  const rawData = row.extracted_data;
  const extractedData = rawData && typeof rawData === 'object' && !Array.isArray(rawData)
    ? rawData as ExtractedCVData
    : null;
  return {
    id: stringValue(row.id),
    userId: stringValue(row.user_id),
    documentType: stringValue(row.document_type) as Document['documentType'],
    fileName: stringValue(row.file_name),
    fileSize: Number(row.file_size || 0),
    fileType: stringValue(row.file_type),
    storagePath: stringValue(row.storage_path),
    title: typeof row.title === 'string' ? row.title : null,
    description: typeof row.description === 'string' ? row.description : null,
    isPrimary: Boolean(row.is_primary),
    isVerified: Boolean(row.is_verified),
    extractionConfirmed: Boolean(row.extraction_confirmed),
    extractionStatus: stringValue(row.extraction_status) as Document['extractionStatus'],
    extractedData,
    extractionError: typeof row.extraction_error === 'string' ? row.extraction_error : null,
    uploadedAt: stringValue(row.uploaded_at),
    updatedAt: stringValue(row.updated_at)
  };
}

export default function DocumentsPage() {
  const { refreshMe } = useAuthStore();
  const [docs, setDocs] = useState<Document[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [documentType, setDocumentType] = useState<Document['documentType']>('cv');
  const [uploading, setUploading] = useState(false);
  const [allowAiProcessing, setAllowAiProcessing] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState<AddressLocation>({ country: '', province: '', city: '', postalCode: '' });
  const [linkedIn, setLinkedIn] = useState('');
  const [portfolio, setPortfolio] = useState('');
  const [summary, setSummary] = useState('');
  const [experienceText, setExperienceText] = useState('');
  const [educationText, setEducationText] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [qualificationsText, setQualificationsText] = useState('');
  const [certificationsText, setCertificationsText] = useState('');
  const [languagesText, setLanguagesText] = useState('');
  const selected = useMemo(() => docs.find(doc => doc.id === selectedId) || docs[0], [docs, selectedId]);
  const extracted = selected?.extractedData;

  async function loadDocuments() {
    const response = await api.get('/api/documents');
    const documents: Document[] = (response.data.data || []).map((row: DocumentRow) => mapDocument(row));
    setDocs(documents);
    setSelectedId(current => documents.some(doc => doc.id === current) ? current : documents[0]?.id || '');
  }

  useEffect(() => {
    loadDocuments().catch(error => setError(getApiError(error, 'Could not load documents.')));
  }, []);

  useEffect(() => {
    setFullName(extracted?.personalInfo?.fullName || '');
    setEmail(extracted?.personalInfo?.email || '');
    setPhone(extracted?.personalInfo?.phone || '');
    setAddress({
      country: extracted?.personalInfo?.country || '',
      province: extracted?.personalInfo?.province || '',
      city: extracted?.personalInfo?.city || extracted?.personalInfo?.location || '',
      postalCode: extracted?.personalInfo?.postalCode || ''
    });
    setLinkedIn(extracted?.personalInfo?.linkedIn || '');
    setPortfolio(extracted?.personalInfo?.portfolio || '');
    setSummary(extracted?.summary || '');
    setExperienceText(experienceToText(extracted?.workExperience));
    setEducationText(educationToText(extracted?.education));
    setSkillsText((extracted?.skills || []).join('\n'));
    setQualificationsText((extracted?.qualifications || []).join('\n'));
    setCertificationsText((extracted?.certifications || []).join('\n'));
    setLanguagesText((extracted?.languages || []).join(', '));
  }, [selectedId, extracted]);

  async function onUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    setMessage('');
    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('documentType', documentType);
    formData.append('consentAiProcessing', String(allowAiProcessing));
    try {
      const response = await api.post('/api/documents', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const document = mapDocument(response.data.data);
      setDocs(current => [document, ...current]);
      setSelectedId(document.id);
      setMessage(document.extractionError
        ? `Uploaded ${document.fileName}. ${document.extractionError}`
        : `${document.fileName} uploaded. Review the extracted skills and qualifications before using them for matching.`);
    } catch (uploadError) {
      setError(getApiError(uploadError, 'Could not upload this document.'));
    } finally {
      setUploading(false);
    }
  }

  async function saveReview(confirmed: boolean) {
    if (!selected) return;
    setError('');
    const updatedData: ExtractedCVData = {
      ...(extracted || {}),
      personalInfo: {
        ...(extracted?.personalInfo || {}),
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        location: [address.city, address.province, address.country].filter(Boolean).join(', '),
        country: address.country.trim(),
        province: address.province.trim(),
        city: address.city.trim(),
        postalCode: address.postalCode.trim(),
        linkedIn: linkedIn.trim(),
        portfolio: portfolio.trim()
      },
      summary: summary.trim(),
      workExperience: parseExperience(experienceText),
      education: parseEducation(educationText),
      skills: skillsText.split('\n').map(value => value.trim()).filter(Boolean),
      qualifications: qualificationsText.split('\n').map(value => value.trim()).filter(Boolean),
      certifications: certificationsText.split('\n').map(value => value.trim()).filter(Boolean),
      languages: stringList(languagesText.split(',').map(value => value.trim()).filter(Boolean))
    };
    try {
      const response = await api.patch(`/api/documents/${selected.id}/extraction`, {
        extractedData: updatedData,
        confirmed
      });
      const updated = mapDocument(response.data.data);
      setDocs(current => current.map(doc => doc.id === updated.id ? updated : doc));
      setMessage(confirmed
        ? 'Details confirmed. They can now be used to calculate job matches and alerts.'
        : 'Details saved but not confirmed. They will not be used for matching.');
      if (confirmed) await refreshMe();
    } catch (saveError) {
      setError(getApiError(saveError, 'Could not save your review.'));
    }
  }

  async function setPrimary(document: Document) {
    try {
      const response = await api.patch(`/api/documents/${document.id}/primary`);
      const updated = mapDocument(response.data.data);
      setDocs(current => current.map(doc => ({
        ...doc,
        isPrimary: doc.id === updated.id
      })));
    } catch (updateError) {
      setError(getApiError(updateError, 'Could not update the primary CV.'));
    }
  }

  async function downloadDocument(document: Document) {
    try {
      const response = await api.get(`/api/documents/${document.id}/download`);
      window.open(response.data.data.url, '_blank', 'noopener,noreferrer');
    } catch (downloadError) {
      setError(getApiError(downloadError, 'Could not download this document.'));
    }
  }

  async function deleteDocument(document: Document) {
    if (!window.confirm(`Delete ${document.fileName}? This cannot be undone.`)) return;
    try {
      await api.delete(`/api/documents/${document.id}`);
      setDocs(current => current.filter(doc => doc.id !== document.id));
      if (selectedId === document.id) setSelectedId('');
      setMessage('Document deleted.');
    } catch (deleteError) {
      setError(getApiError(deleteError, 'Could not delete this document.'));
    }
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>CV & document vault</h1>
          <p className="muted">Upload CVs and qualifications. Extracted skills are only used for job matching after you review and confirm them.</p>
        </div>
        <div className="row">
          <select aria-label="Document type" value={documentType} onChange={event => setDocumentType(event.target.value as Document['documentType'])}>
            <option value="cv">CV</option>
            <option value="cover_letter">Cover letter</option>
            <option value="certificate">Certificate</option>
            <option value="transcript">Transcript</option>
            <option value="license">License</option>
            <option value="portfolio">Portfolio</option>
            <option value="other">Other</option>
          </select>
          <label className="btn">
            <input type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" onChange={onUpload} disabled={uploading} style={{ display: 'none' }} />
            <UploadCloud size={16} /> {uploading ? 'Uploading…' : 'Upload'}
          </label>
        </div>
      </div>

      {error && <div className="danger" role="alert">{error}</div>}
      {message && <div className="info" role="status">{message}</div>}
      <div className="warning"><strong>Privacy:</strong> Documents are stored in private buckets. PDF and DOCX text can be suggested for review; scans and unsupported document formats require manual entry.</div>
      <label className="checkline card">
        <input type="checkbox" checked={allowAiProcessing} onChange={event => setAllowAiProcessing(event.target.checked)} />
        <span>Allow AI to read this document’s text, including personal details, to prefill experience and education. If unchecked, only local text extraction runs. You can edit and review every suggestion before confirming.</span>
      </label>

      <div className="grid2">
        <div className="card stack">
          <h2>Your documents</h2>
          <div className="list">
            {docs.map(doc => (
              <button key={doc.id} className={`list-item ${selected?.id === doc.id ? 'active' : ''}`} onClick={() => setSelectedId(doc.id)} style={{ textAlign: 'left', background: selected?.id === doc.id ? '#f5f3ff' : '#fff', color: 'inherit' }}>
                <div className="row-between">
                  <strong>{doc.title || doc.fileName}</strong>
                  <span className={`badge ${doc.documentType === 'cv' ? 'primary' : ''}`}>{doc.documentType}</span>
                </div>
                <div className="muted">{doc.fileName} · {(doc.fileSize / 1024).toFixed(0)} KB</div>
                <div className="row" style={{ marginTop: 8 }}>
                  <span className={`badge ${doc.extractionStatus === 'completed' ? 'success' : doc.extractionStatus === 'failed' ? 'warning' : 'info'}`}>Extraction: {doc.extractionStatus}</span>
                  {doc.isPrimary && <span className="badge info">Primary CV</span>}
                  {doc.extractionConfirmed && <span className="badge success">Confirmed for matching</span>}
                </div>
              </button>
            ))}
            {docs.length === 0 && <div className="muted">No documents yet. Upload a CV or qualification to begin.</div>}
          </div>
          {selected && <div className="row">
            <button type="button" className="ghost" onClick={() => void downloadDocument(selected)}><Download size={15} /> Download</button>
            {selected.documentType === 'cv' && !selected.isPrimary && <button type="button" className="secondary" onClick={() => void setPrimary(selected)}>Set as primary CV</button>}
            <button type="button" className="danger" onClick={() => void deleteDocument(selected)}><Trash2 size={15} /> Delete</button>
          </div>}
        </div>

        <div className="card stack">
          <h2>Review extracted details</h2>
          {!selected ? <p className="muted">Upload or select a document to review its suggested details.</p> : (
            selected.documentType === 'cover_letter' ? (
              <div className="info">Cover letters are stored privately as documents. Talentra does not extract CV profile fields from them or send them to the AI provider.</div>
            ) : <>
              {selected.extractionError && <div className="warning">{selected.extractionError}</div>}
              <div className="info">Correct these suggestions before confirming. Only confirmed skills and qualifications affect your job matches and alerts.</div>
              <div className="grid2">
                <div className="field"><label htmlFor="cv-name">Full name</label><input id="cv-name" value={fullName} onChange={event => setFullName(event.target.value)} /></div>
                <div className="field"><label htmlFor="cv-email">Email</label><input id="cv-email" type="email" value={email} onChange={event => setEmail(event.target.value)} /></div>
                <div className="field"><label htmlFor="cv-phone">Phone</label><input id="cv-phone" value={phone} onChange={event => setPhone(event.target.value)} /></div>
                <AddressFields idPrefix="cv-address" value={address} onChange={setAddress} />
                <div className="field"><label htmlFor="cv-linkedin">LinkedIn URL</label><input id="cv-linkedin" value={linkedIn} onChange={event => setLinkedIn(event.target.value)} /></div>
                <div className="field"><label htmlFor="cv-portfolio">Portfolio URL</label><input id="cv-portfolio" value={portfolio} onChange={event => setPortfolio(event.target.value)} /></div>
              </div>
              <div className="field"><label htmlFor="cv-summary">Professional summary</label><textarea id="cv-summary" value={summary} onChange={event => setSummary(event.target.value)} rows={3} /></div>
              <div className="field"><label htmlFor="cv-experience">Work experience (Job title | Company | Start | End or Present | Details)</label><textarea id="cv-experience" value={experienceText} onChange={event => setExperienceText(event.target.value)} rows={5} /></div>
              <div className="field"><label htmlFor="cv-education">Education (Institution | Qualification | Field | Start | End)</label><textarea id="cv-education" value={educationText} onChange={event => setEducationText(event.target.value)} rows={4} /></div>
              <div className="field">
                <label htmlFor="extracted-skills">Skills (one per line)</label>
                <textarea id="extracted-skills" value={skillsText} onChange={event => setSkillsText(event.target.value)} rows={5} />
              </div>
              <div className="field">
                <label htmlFor="extracted-qualifications">Qualifications (one per line)</label>
                <textarea id="extracted-qualifications" value={qualificationsText} onChange={event => setQualificationsText(event.target.value)} rows={4} />
              </div>
              <div className="field">
                <label htmlFor="extracted-certifications">Certifications (one per line)</label>
                <textarea id="extracted-certifications" value={certificationsText} onChange={event => setCertificationsText(event.target.value)} rows={3} />
              </div>
              <div className="field"><label htmlFor="cv-languages">Languages (comma-separated)</label><input id="cv-languages" value={languagesText} onChange={event => setLanguagesText(event.target.value)} /></div>
              {selected.extractionConfirmed && <div className="success">These details are currently confirmed and used in matching.</div>}
              <div className="row">
                <button type="button" onClick={() => void saveReview(true)}><FileText size={15} /> Confirm details</button>
                <button type="button" className="secondary" onClick={() => void saveReview(false)}>Save without confirming</button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
