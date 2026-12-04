import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useAuthStore } from '../store/authStore';
import * as authService from '../services/authService';
import type { JobSeekerProfile, ProfileDetails } from '../types';
import { getApiError } from '../utils/apiError';
import AddressFields, { type AddressLocation } from '../components/AddressFields';

function toList(value: string): string[] {
  return value.split(',').map(item => item.trim()).filter(Boolean);
}

function fromList(value?: string[] | null): string {
  return (value || []).join(', ');
}

function experienceToText(entries: ProfileDetails['workExperience']): string {
  return (entries || []).map(entry => [
    entry.jobTitle,
    entry.companyName,
    entry.startDate,
    entry.isCurrent ? 'Present' : entry.endDate || '',
    entry.description || ''
  ].join(' | ')).join('\n');
}

function educationToText(entries: ProfileDetails['education']): string {
  return (entries || []).map(entry => [
    entry.institutionName,
    entry.degreeType,
    entry.fieldOfStudy,
    entry.startDate || '',
    entry.endDate || ''
  ].join(' | ')).join('\n');
}

function parseExperience(value: string): NonNullable<ProfileDetails['workExperience']> {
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

function parseEducation(value: string): NonNullable<ProfileDetails['education']> {
  return value.split(/\r?\n/).map(line => line.split('|').map(part => part.trim())).filter(parts => parts[0] && parts[1])
    .map(parts => ({
      institutionName: parts[0],
      degreeType: parts[1],
      fieldOfStudy: parts[2] || '',
      ...(parts[3] ? { startDate: parts[3] } : {}),
      ...(parts[4] ? { endDate: parts[4] } : {})
    }));
}

const experienceLevels = ['entry', 'junior', 'intermediate', 'senior', 'executive'] as const;
const workArrangements = ['remote', 'on-site', 'hybrid', 'flexible'] as const;

export default function ProfilePage() {
  const { user, profile, refreshMe, setProfile } = useAuthStore();
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [address, setAddress] = useState<AddressLocation>({ country: '', province: '', city: '', postalCode: '' });
  const [linkedIn, setLinkedIn] = useState('');
  const [portfolio, setPortfolio] = useState('');
  const [profilePhotoUrl, setProfilePhotoUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [experienceText, setExperienceText] = useState('');
  const [educationText, setEducationText] = useState('');
  const [skills, setSkills] = useState('');
  const [qualifications, setQualifications] = useState('');
  const [certifications, setCertifications] = useState('');
  const [references, setReferences] = useState('');
  const [preferredJobTitles, setPreferredJobTitles] = useState('');
  const [preferredLocations, setPreferredLocations] = useState('');
  const [preferredIndustries, setPreferredIndustries] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('');
  const [workArrangement, setWorkArrangement] = useState('');
  const [employmentType, setEmploymentType] = useState('full-time');
  const [languages, setLanguages] = useState('English');
  const [yearsOfExperience, setYearsOfExperience] = useState('');
  const [minSalary, setMinSalary] = useState('');
  const [maxSalary, setMaxSalary] = useState('');
  const [currency, setCurrency] = useState('ZAR');
  const [availabilityDate, setAvailabilityDate] = useState('');
  const [workAuthorizationSa, setWorkAuthorizationSa] = useState(false);
  const [willingToRelocate, setWillingToRelocate] = useState(false);
  const [profileVisibility, setProfileVisibility] = useState<'private' | 'public' | 'hidden_from_employer'>('private');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setPhoneNumber(user.phoneNumber || '');
    }
    if (profile) {
      const details = profile.profileDetails || {};
      setAddress({
        country: details.country || '',
        province: details.province || '',
        city: details.city || details.location || '',
        postalCode: details.postalCode || ''
      });
      setLinkedIn(details.linkedIn || '');
      setPortfolio(details.portfolio || '');
      setProfilePhotoUrl(details.profilePhotoUrl || '');
      setSummary(details.summary || '');
      setExperienceText(experienceToText(details.workExperience));
      setEducationText(educationToText(details.education));
      setSkills(fromList(details.skills));
      setQualifications(fromList(details.qualifications));
      setCertifications(fromList(details.certifications));
      setReferences(fromList(details.references));
      setPreferredJobTitles(fromList(profile.preferredJobTitles));
      setPreferredLocations(fromList(profile.preferredLocations));
      setPreferredIndustries(fromList(profile.preferredIndustries));
      setExperienceLevel(profile.experienceLevel || '');
      setWorkArrangement(profile.workArrangement || '');
      setEmploymentType(fromList(profile.employmentType) || 'full-time');
      setLanguages(fromList(profile.languages) || 'English');
      setYearsOfExperience(profile.yearsOfExperience === null ? '' : String(profile.yearsOfExperience));
      setMinSalary(profile.minSalary === null ? '' : String(profile.minSalary));
      setMaxSalary(profile.maxSalary === null ? '' : String(profile.maxSalary));
      setCurrency(profile.currency || 'ZAR');
      setAvailabilityDate(profile.availabilityDate || '');
      setWorkAuthorizationSa(!!profile.workAuthorizationSa);
      setWillingToRelocate(!!profile.willingToRelocate);
      setProfileVisibility(details.profileVisibility || 'private');
    }
  }, [user, profile]);

  const completion = useMemo(() => profile?.completionPercentage ?? 0, [profile]);

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const profileRes = await authService.updateProfile({ fullName, phoneNumber: phoneNumber || null });
      const selectedExperience = experienceLevels.includes(experienceLevel as typeof experienceLevels[number])
        ? experienceLevel as JobSeekerProfile['experienceLevel']
        : null;
      const selectedArrangement = workArrangements.includes(workArrangement as typeof workArrangements[number])
        ? workArrangement as JobSeekerProfile['workArrangement']
        : null;
      const parseOptionalNumber = (value: string) => value.trim() ? Number(value) : null;
      const prefRes = await authService.updatePreferences({
        profileDetails: {
          location: [address.city, address.province, address.country].filter(Boolean).join(', '),
          country: address.country.trim(),
          province: address.province.trim(),
          city: address.city.trim(),
          postalCode: address.postalCode.trim(),
          linkedIn: linkedIn.trim(),
          portfolio: portfolio.trim(),
          profilePhotoUrl,
          summary: summary.trim(),
          workExperience: parseExperience(experienceText),
          education: parseEducation(educationText),
          skills: toList(skills),
          qualifications: toList(qualifications),
          certifications: toList(certifications),
          references: toList(references),
          profileVisibility
        },
        preferredJobTitles: toList(preferredJobTitles),
        preferredLocations: toList(preferredLocations),
        preferredIndustries: toList(preferredIndustries),
        experienceLevel: selectedExperience,
        workArrangement: selectedArrangement,
        employmentType: toList(employmentType),
        languages: toList(languages),
        yearsOfExperience: parseOptionalNumber(yearsOfExperience),
        minSalary: parseOptionalNumber(minSalary),
        maxSalary: parseOptionalNumber(maxSalary),
        currency,
        availabilityDate: availabilityDate || null,
        workAuthorizationSa,
        willingToRelocate
      });

      if (prefRes.success && prefRes.data?.profile) {
        setProfile(prefRes.data.profile);
      } else if (profileRes.success && profileRes.data?.profile) {
        setProfile(profileRes.data.profile);
      } else {
        await refreshMe();
      }

      await refreshMe();
      setMessage('Profile saved successfully.');
    } catch (saveError) {
      setError(getApiError(saveError, 'Failed to save profile.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="stack">
      <div className="card">
        <h1>Your job application profile</h1>
        <p className="muted">Add your contact details, work history, education, skills, and job preferences. Reviewing a CV upload can prefill these sections for you.</p>
        <p><strong>Profile completion:</strong> {completion}%</p>
        <div className="progress"><span style={{ width: `${completion}%` }} /></div>
      </div>

      <form className="card stack" onSubmit={onSave}>
        {error && <div className="error" role="alert">{error}</div>}
        {message && <div className="success" role="status">{message}</div>}

        <h2>Personal information</h2>
        <div className="profile-photo-editor">
          <div className="profile-photo-preview">
            {profilePhotoUrl ? <img src={profilePhotoUrl} alt="Profile" /> : <span>{(fullName || 'User').charAt(0).toUpperCase()}</span>}
          </div>
          <div className="stack-sm">
            <strong>Profile photo</strong>
            <p className="muted">Choose a square JPG or PNG image. It will be resized before saving.</p>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={event => {
                const file = event.target.files?.[0];
                if (!file) return;
                if (file.size > 8 * 1024 * 1024) {
                  setError('Choose an image smaller than 8 MB.');
                  return;
                }
                const reader = new FileReader();
                reader.onload = () => {
                  const image = new Image();
                  image.onload = () => {
                    const canvas = document.createElement('canvas');
                    const size = 400;
                    canvas.width = size;
                    canvas.height = size;
                    const context = canvas.getContext('2d');
                    if (!context) return;
                    const scale = Math.max(size / image.width, size / image.height);
                    const width = image.width * scale;
                    const height = image.height * scale;
                    context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
                    setProfilePhotoUrl(canvas.toDataURL('image/jpeg', 0.82));
                  };
                  image.src = String(reader.result);
                };
                reader.readAsDataURL(file);
              }}
            />
          </div>
        </div>
        <div className="grid2">
          <div className="field"><label htmlFor="fullName">Full name</label><input id="fullName" value={fullName} onChange={event => setFullName(event.target.value)} /></div>
          <div className="field"><label htmlFor="email">Email</label><input id="email" value={user?.email || ''} disabled /></div>
          <div className="field"><label htmlFor="phone">Phone number</label><input id="phone" value={phoneNumber} onChange={event => setPhoneNumber(event.target.value)} /></div>
          <AddressFields idPrefix="profile-address" value={address} onChange={setAddress} />
          <div className="field"><label htmlFor="linkedin">LinkedIn URL</label><input id="linkedin" value={linkedIn} onChange={event => setLinkedIn(event.target.value)} /></div>
          <div className="field"><label htmlFor="portfolio">Portfolio / website</label><input id="portfolio" value={portfolio} onChange={event => setPortfolio(event.target.value)} /></div>
        </div>
        <div className="field"><label htmlFor="summary">Professional summary</label><textarea id="summary" value={summary} onChange={event => setSummary(event.target.value)} rows={4} /></div>

        <h2>Profile visibility</h2>
        <div className="field">
          <label htmlFor="profile-visibility">Who may discover this profile</label>
          <select id="profile-visibility" value={profileVisibility} onChange={event => setProfileVisibility(event.target.value as 'private' | 'public' | 'hidden_from_employer')}>
            <option value="private">Private — for AI preparation and job matching only</option>
            <option value="public">Visible — allow verified employers to discover suitable profiles</option>
            <option value="hidden_from_employer">Hidden from employers — keep profile private from recruiter discovery</option>
          </select>
          <small className="muted">This setting controls recruiter discovery only after employer sourcing is enabled. Talentra never exposes documents or contact details in a match summary.</small>
        </div>

        <h2>Work experience</h2>
        <div className="field">
          <label htmlFor="experience">One role per line</label>
          <textarea id="experience" value={experienceText} onChange={event => setExperienceText(event.target.value)} placeholder="Job title | Company | Start date | End date or Present | Responsibilities / achievements" rows={6} />
        </div>

        <h2>Education & qualifications</h2>
        <div className="field">
          <label htmlFor="education">One school or qualification per line</label>
          <textarea id="education" value={educationText} onChange={event => setEducationText(event.target.value)} placeholder="Institution | Qualification | Field of study | Start year | End year" rows={5} />
        </div>
        <div className="grid2">
          <div className="field"><label htmlFor="skills">Skills (comma-separated)</label><textarea id="skills" value={skills} onChange={event => setSkills(event.target.value)} rows={3} /></div>
          <div className="field"><label htmlFor="certifications">Certificates / licences (comma-separated)</label><textarea id="certifications" value={certifications} onChange={event => setCertifications(event.target.value)} rows={3} /></div>
          <div className="field"><label htmlFor="qualifications">Other qualifications (comma-separated)</label><textarea id="qualifications" value={qualifications} onChange={event => setQualifications(event.target.value)} rows={3} /></div>
          <div className="field"><label htmlFor="references">References (optional)</label><textarea id="references" value={references} onChange={event => setReferences(event.target.value)} placeholder="Add only details you are comfortable storing." rows={3} /></div>
        </div>

        <h2>Job preferences & availability</h2>
        <div className="grid2">
          <div className="field"><label htmlFor="titles">Preferred job titles (comma-separated)</label><input id="titles" value={preferredJobTitles} onChange={event => setPreferredJobTitles(event.target.value)} placeholder="e.g. Software Developer, Data Analyst" /></div>
          <div className="field"><label htmlFor="locations">Preferred locations (comma-separated)</label><input id="locations" value={preferredLocations} onChange={event => setPreferredLocations(event.target.value)} placeholder="e.g. Johannesburg, Cape Town, Remote" /></div>
          <div className="field"><label htmlFor="industries">Preferred industries (comma-separated)</label><input id="industries" value={preferredIndustries} onChange={event => setPreferredIndustries(event.target.value)} placeholder="e.g. Technology, Finance" /></div>
          <div className="field"><label htmlFor="employmentType">Employment types (comma-separated)</label><input id="employmentType" value={employmentType} onChange={event => setEmploymentType(event.target.value)} placeholder="full-time, contract" /></div>
          <div className="field"><label htmlFor="experienceLevel">Experience level</label><select id="experienceLevel" value={experienceLevel} onChange={event => setExperienceLevel(event.target.value)}><option value="">Select…</option><option value="entry">Entry</option><option value="junior">Junior</option><option value="intermediate">Intermediate</option><option value="senior">Senior</option><option value="executive">Executive</option></select></div>
          <div className="field"><label htmlFor="yearsExperience">Years of experience</label><input id="yearsExperience" type="number" min="0" step="1" value={yearsOfExperience} onChange={event => setYearsOfExperience(event.target.value)} /></div>
          <div className="field"><label htmlFor="workArrangement">Work arrangement</label><select id="workArrangement" value={workArrangement} onChange={event => setWorkArrangement(event.target.value)}><option value="">Select…</option><option value="remote">Remote</option><option value="on-site">On-site</option><option value="hybrid">Hybrid</option><option value="flexible">Flexible</option></select></div>
          <div className="field"><label htmlFor="languages">Languages (comma-separated)</label><input id="languages" value={languages} onChange={event => setLanguages(event.target.value)} /></div>
          <div className="field"><label htmlFor="minSalary">Minimum salary</label><input id="minSalary" type="number" min="0" value={minSalary} onChange={event => setMinSalary(event.target.value)} /></div>
          <div className="field"><label htmlFor="maxSalary">Maximum salary</label><input id="maxSalary" type="number" min="0" value={maxSalary} onChange={event => setMaxSalary(event.target.value)} /></div>
          <div className="field"><label htmlFor="currency">Salary currency</label><select id="currency" value={currency} onChange={event => setCurrency(event.target.value)}><option value="ZAR">ZAR (R)</option><option value="USD">USD ($)</option><option value="EUR">EUR (€)</option><option value="GBP">GBP (£)</option></select></div>
          <div className="field"><label htmlFor="availability">Available from</label><input id="availability" type="date" value={availabilityDate} onChange={event => setAvailabilityDate(event.target.value)} /></div>
        </div>

        <div className="stack">
          <label className="row"><input type="checkbox" checked={workAuthorizationSa} onChange={event => setWorkAuthorizationSa(event.target.checked)} /> I am authorized to work in South Africa</label>
          <label className="row"><input type="checkbox" checked={willingToRelocate} onChange={event => setWillingToRelocate(event.target.checked)} /> I am willing to relocate</label>
        </div>

        <div className="row"><button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button></div>
      </form>
    </div>
  );
}
