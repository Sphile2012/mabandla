import { FormEvent, useState } from 'react';

export default function HelpPage() {
  const [topic, setTopic] = useState('Correct profile/CV data');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState('');

  function sendSupport(event: FormEvent) {
    event.preventDefault();
    if (!message.trim()) return;
    const subject = encodeURIComponent(`Talentra support: ${topic}`);
    const body = encodeURIComponent(message.trim());
    setSent('Your support request is ready. Continue using your email app to send it.');
    window.location.href = `mailto:support@talentra.co.za?subject=${subject}&body=${body}`;
  }

  const faqs = [
    ['Does the platform apply to jobs automatically?', 'No. You review vacancies, check prepared information, and explicitly approve applications before submission. Some submissions use authorized integrations; others use guided hand-off.'],
    ['Can AI invent or improve my qualifications?', 'No. AI can suggest wording, structure, and highlights based on your confirmed information, but it must not invent qualifications, experience, dates, or skills. You review and accept/reject edits.'],
    ['How are match scores calculated?', 'Matches compare your confirmed profile and preferences with listing details. Scores are explainable and show matching skills, missing/unclear requirements, and reasons. You make the final eligibility decision.'],
    ['What if a job listing looks suspicious?', 'Listings may show verification signals (e.g. source, last verified, flags). Report suspicious listings and verify on the employer/original site before sharing personal information.'],
    ['How do I manage or delete my data?', 'You can update profile information, replace/delete documents, export account data, and request account deletion (subject to retention/legal requirements). See Privacy & Security for details.'],
  ];

  const mvp = [
    ['Secure registration and profile', 'Creates a reliable applicant record.'],
    ['CV upload and editable extracted profile', 'Reduces repeated data entry while keeping the user in control.'],
    ['Vacancy search and saved jobs', 'Delivers the core job-discovery value.'],
    ['Explainable matching', 'Helps users understand why a role is relevant.'],
    ['Cover-letter and CV assistance', 'Makes each application easier to prepare.'],
    ['Approval-based application checklist and tracker', 'Creates a safe, useful workflow even before automated submission is available.'],
  ];

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>Help & support</h1>
          <p className="muted">FAQs, guidance for correcting profile data, data management, support contact, and product/architecture context. If you find an AI error or accessibility issue, you can request human review.</p>
        </div>
      </div>

      <div className="grid2">
        <div className="card stack">
          <h2>Frequently asked questions</h2>
          <div className="list">
            {faqs.map(([q, a]) => (
              <div key={q} className="list-item">
                <strong>{q}</strong>
                <p className="muted" style={{ marginTop: 6 }}>{a}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="stack">
          <form className="card stack" onSubmit={sendSupport}>
            <h2>Contact support</h2>
            <div className="field"><label htmlFor="support-topic">Topic</label><select id="support-topic" value={topic} onChange={event => setTopic(event.target.value)}><option>Correct profile/CV data</option><option>AI suggestion error</option><option>Accessibility concern</option><option>Suspicious job listing</option><option>Account/data request</option><option>Other</option></select></div>
            <div className="field"><label htmlFor="support-message">Message</label><textarea id="support-message" required value={message} onChange={event => setMessage(event.target.value)} placeholder="Describe the issue. Do not include passwords or unnecessary sensitive data." /></div>
            <button type="submit" disabled={!message.trim()}>Send support request</button>
            {sent && <div className="success" role="status">{sent}</div>}
            <small className="muted">For urgent account-security issues, use the security contact channel configured for production.</small>
          </form>
          <div className="card stack">
            <h2>Correcting information</h2>
            <ul style={{ margin: 0, paddingLeft: 18 }} className="muted">
              <li>Profile/preferences: edit in <strong>Profile & Preferences</strong>.</li>
              <li>CV extraction: review and correct suggested fields in <strong>CV & Documents</strong> before confirming.</li>
              <li>Applications: edit drafts and update tracker status/notes anytime.</li>
              <li>AI errors: reject incorrect suggestions and report for human review.</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="grid2">
        <div className="card stack">
          <h2>South African launch considerations</h2>
          <p className="muted">Start with South African job seekers and a focused set of job categories or vacancy sources. Potential sources to investigate include employer career portals and job boards such as PNet, Careers24 and LinkedIn. Access must be confirmed individually: do not assume that a website permits scraping, automated account access or automated applications. Prefer official APIs, partner feeds, employer permissions and links to the original vacancy.</p>
          <p className="muted">Local product details could include province, city and suburb filters, remote-work preferences, South African qualification terminology, salary display in rand, closing-date reminders and clear support for graduates and entry-level applicants. Validate demand with job seekers before committing to integrations or paid plans.</p>
        </div>
        <div className="card stack">
          <h2>Recommended MVP and later phases</h2>
          <p className="muted">The first release should prove that people can find relevant jobs and prepare better applications. Avoid trying to automate every employer website on day one.</p>
          <div className="list">
            {mvp.map(([title, why]) => (
              <div key={title} className="list-item">
                <strong>Build first: {title}</strong>
                <p className="muted" style={{ marginTop: 4 }}>{why}</p>
              </div>
            ))}
            <div className="list-item">
              <strong>Later phases</strong>
              <p className="muted" style={{ marginTop: 4 }}>After testing the MVP, consider authorized application integrations, interview preparation, notifications, employer accounts, analytics and premium subscription. Add integrations one at a time after checking each provider’s terms, technical requirements and user value.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="card stack">
        <h2>Possible technology architecture</h2>
        <div className="grid2">
          <div className="list-item"><strong>Frontend</strong><p className="muted">React and TypeScript for a responsive web app; a mobile-friendly experience should come first, with a native app considered later.</p></div>
          <div className="list-item"><strong>Backend</strong><p className="muted">Node.js services for profiles, job records, application workflows, notifications and integrations.</p></div>
          <div className="list-item"><strong>Database and authentication</strong><p className="muted">Supabase PostgreSQL can support structured records and sign-in. Configure row-level security carefully so users can access only their own information.</p></div>
          <div className="list-item"><strong>File storage</strong><p className="muted">Private object storage for CVs and certificates, with access controls and short-lived links.</p></div>
          <div className="list-item"><strong>AI services</strong><p className="muted">Separate, testable services for document extraction, job matching and drafting. Require user confirmation of extracted facts and generated content.</p></div>
          <div className="list-item"><strong>Automation</strong><p className="muted">Use approved APIs or permitted workflows only. Provide a manual hand-off when automation is not allowed or reliable.</p></div>
        </div>
      </div>

      <div className="grid2">
        <div className="card stack">
          <h2>How to measure success</h2>
          <ul style={{ margin: 0, paddingLeft: 18 }} className="muted">
            <li>Number of users who complete a profile.</li>
            <li>Share of suggested vacancies users consider relevant.</li>
            <li>Number of applications prepared and approved by users.</li>
            <li>Time taken to prepare an application compared with the user’s previous process.</li>
            <li>Application completion and submission error rates.</li>
            <li>Number of interviews users report receiving (self-reported, not proof of causation).</li>
            <li>User satisfaction, retention, support requests and privacy/security incidents.</li>
          </ul>
        </div>
        <div className="card stack">
          <h2>Key risks and how to manage them</h2>
          <div className="list">
            <div className="list-item"><strong>Job sites block bots or prohibit scraping</strong><p className="muted" style={{ marginTop: 4 }}>Use official integrations, permission-based feeds or user hand-off.</p></div>
            <div className="list-item"><strong>AI invents or distorts applicant details</strong><p className="muted" style={{ marginTop: 4 }}>Use confirmed profile data, show drafts and require user review.</p></div>
            <div className="list-item"><strong>Fake or expired vacancies</strong><p className="muted" style={{ marginTop: 4 }}>Display source links and dates; verify where possible and let users report listings.</p></div>
            <div className="list-item"><strong>Sensitive personal data is exposed</strong><p className="muted" style={{ marginTop: 4 }}>Apply privacy-by-design, strong access controls, encryption and retention limits.</p></div>
            <div className="list-item"><strong>Users expect guaranteed employment</strong><p className="muted" style={{ marginTop: 4 }}>Be transparent: the platform assists applications but cannot guarantee interviews or jobs.</p></div>
            <div className="list-item"><strong>Automated submissions go to the wrong role or contain errors</strong><p className="muted" style={{ marginTop: 4 }}>Show a complete application preview and require explicit approval before submission.</p></div>
          </div>
        </div>
      </div>
    </div>
  );
}
