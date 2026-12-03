import { useState } from 'react';
import { ArrowRight, Check, MapPin, Search, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import LocationAutocomplete from '../components/LocationAutocomplete';

export default function HomePage() {
  const { user } = useAuthStore();
  const [location, setLocation] = useState('');
  const jobsPath = user ? '/jobs' : '/register';
  const popular = ['Remote', 'Data & AI', 'Design', 'Engineering', 'Marketing'];
  const matchRows = [
    ['Design systems', 'Strong', 92],
    ['User research', 'Strong', 84],
    ['Prototyping', 'Good', 70],
    ['Case studies', 'Gap', 35],
  ] as const;
  const featuredJobs = [
    ['M', 'Machine Learning Engineer', 'Cape Town · Hybrid', 'Full-time', 'Python', 'MLOps', '#E9EAFB'],
    ['P', 'Product Designer', 'Remote', 'Full-time', 'Figma', 'Design systems', '#D6F26B'],
    ['D', 'Data Analyst', 'Johannesburg · On-site', 'Contract', 'SQL', 'Dashboards', '#FBE3D6'],
    ['F', 'Frontend Developer', 'Cape Town · Hybrid', 'Full-time', 'React', 'TypeScript', '#D5ECE8'],
  ];

  return (
    <div className="talentra-home">
      <section className="landing-hero">
        <div className="landing-hero-copy">
          <div className="talentra-kicker"><Sparkles size={14} /> AI-matched job search</div>
          <h1>Stop searching.<br />Start getting matched.</h1>
          <p>Upload your CV once. Talentra reads your skills, finds roles that genuinely fit, and tells you why, so you apply to fewer jobs and hear back from more.</p>
          <form action={jobsPath} method="get" className="talentra-search">
            <div className="talentra-search-field">
              <label htmlFor="role-search">Role or skill</label>
              <input id="role-search" name="q" type="text" placeholder="e.g. Product designer" />
            </div>
            <div className="talentra-search-field location-field">
              <label htmlFor="location-search">Location</label>
              <LocationAutocomplete id="location-search" name="location" value={location} onChange={setLocation} placeholder="Type a city or province" />
            </div>
            <button type="submit"><Search size={18} /> Search jobs</button>
          </form>
          <div className="popular-searches"><span>Popular:</span>{popular.map(item => <Link key={item} to={jobsPath}>{item}</Link>)}</div>
        </div>
      </section>

      <section className="match-showcase" aria-label="AI match breakdown">
        <div className="match-copy">
          <h2>Know why a job fits, before you apply.</h2>
          <p>Every listing comes with a match breakdown: which of your skills line up, what is missing, and how to close the gap.</p>
          <ul>
            <li><Check /> <span>Skills matched against real requirements, not just keywords</span></li>
            <li><Check /> <span>Clear gaps and next steps for every role</span></li>
            <li><Check /> <span>Alerts only when a new role is a strong fit</span></li>
          </ul>
        </div>
        <div className="match-card">
          <div className="match-card-head">
            <div><strong>Senior Product Designer</strong><span>Sample listing · Remote</span></div>
            <b>Strong match</b>
          </div>
          <div className="match-bars">
            {matchRows.map(([name, label, score]) => (
              <div key={name}>
                <div className="match-bar-label"><span>{name}</span><span>{label}</span></div>
                <div className="match-bar-track"><i className={label === 'Gap' ? 'gap' : ''} style={{ width: `${score}%` }} /></div>
              </div>
            ))}
          </div>
          <div className="match-suggestion"><strong>Suggestion:</strong> add one case study that shows design-system work to strengthen this application.</div>
        </div>
      </section>

      <section className="how-section" id="how">
        <div className="section-heading"><span>How it works</span><h2>From CV to interview in three steps</h2></div>
        <div className="how-grid">
          <article><b>1</b><h3>Upload your CV</h3><p>Add a CV or link a profile. We extract your skills, experience and the work you want to do next.</p></article>
          <article><b>2</b><h3>Get matched</h3><p>See roles ranked by fit, each with a plain-language explanation of why it suits you.</p></article>
          <article><b>3</b><h3>Apply with confidence</h3><p>Tailor your application with suggestions, then track every response in one place.</p></article>
        </div>
      </section>

      <section className="jobs-section" id="jobs">
        <div className="jobs-heading"><div><span>Fresh roles</span><h2>Featured jobs</h2></div><Link to={jobsPath}>Browse all jobs <ArrowRight size={18} /></Link></div>
        <div className="featured-grid">
          {featuredJobs.map(([initial, title, location, type, skill1, skill2, color]) => (
            <Link key={title} to={jobsPath} className="featured-job">
              <div className="job-card-top">
                <div className="job-company"><i style={{ background: color }}>{initial}</i><div><strong>{title}</strong><span>Company name</span></div></div>
                <b>Match score</b>
              </div>
              <div className="job-tags"><span>{type}</span><span>{skill1}</span><span>{skill2}</span></div>
              <div className="job-location"><MapPin size={16} /> {location}</div>
            </Link>
          ))}
        </div>
      </section>

      <section className="category-section" id="categories">
        <div className="section-heading"><span>Explore roles</span><h2>Browse by category</h2></div>
        <div className="category-grid">{['Technology', 'Design', 'Data & AI', 'Marketing', 'Finance', 'Operations'].map(category => <Link key={category} to={jobsPath}>{category}<ArrowRight size={17} /></Link>)}</div>
      </section>
    </div>
  );
}
