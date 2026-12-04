import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import type { ExtractedCVData } from '../types/index.js';

const skillTerms = [
  'JavaScript', 'TypeScript', 'React', 'Angular', 'Vue', 'HTML', 'CSS', 'Node.js', 'Express',
  'Python', 'Java', 'C#', 'C++', 'SQL', 'PostgreSQL', 'MySQL', 'MongoDB', 'Git', 'Docker',
  'AWS', 'Azure', 'REST APIs', 'Excel', 'Google Sheets', 'Power BI', 'Tableau', 'Data analysis',
  'Data visualization', 'Financial analysis', 'Accounting', 'Bookkeeping', 'Payroll', 'Budgeting',
  'SAP', 'QuickBooks', 'Customer service', 'Communication', 'Sales', 'Marketing', 'Social media',
  'Project management', 'Research', 'Report writing', 'Administration', 'Microsoft Office',
  'Word', 'Outlook', 'Teamwork', 'Time management', 'Problem solving', 'First aid', 'Patient care',
  'Nursing', 'Caregiving', 'Medication administration', 'Infection control', 'Teaching',
  'Classroom management', 'Lesson planning', 'Electrical', 'Plumbing', 'Welding',
  'Mechanical maintenance', 'Health and safety', 'Forklift operation', 'Driving', 'Code 10', 'Code 14'
];

const qualificationPattern = /\b(matric|national senior certificate|nqf\s?\d|diploma|degree|bachelor|honours|master|ph\.?d|doctorate|certificate|qualification|trade test|red seal|bcom|bsc|beng|btech|ndip|postgraduate)\b/i;
const certificationPattern = /\b(certified|certification|certificate|license|licence|red seal|trade test)\b/i;
const sectionHeadings = [
  'profile', 'professional profile', 'summary', 'professional summary', 'career summary', 'objective',
  'work experience', 'professional experience', 'employment history', 'career history', 'experience',
  'education', 'education and training', 'academic background', 'qualifications', 'skills', 'technical skills',
  'certifications', 'certificates', 'languages', 'references', 'interests', 'projects'
];

function containsTerm(text: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, 'i').test(text);
}

export function extractSkills(text: string): string[] {
  return skillTerms.filter((skill) => containsTerm(text, skill));
}

function extractLines(text: string, pattern: RegExp): string[] {
  const seen = new Set<string>();
  return text
    .split(/\r?\n|(?<=[.!?])\s+/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 4 && line.length <= 240 && pattern.test(line))
    .filter((line) => {
      const key = line.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 20);
}

function findSection(lines: string[], names: string[]): string[] {
  const start = lines.findIndex((line) => names.includes(normalizeHeading(line)));
  if (start < 0) return [];
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index += 1) {
    if (sectionHeadings.includes(normalizeHeading(lines[index]))) {
      end = index;
      break;
    }
  }
  return lines.slice(start + 1, end).map((line) => line.trim()).filter(Boolean);
}

function normalizeHeading(value: string): string {
  return value.toLowerCase().replace(/[:\s]+$/g, '').replace(/\s+/g, ' ').trim();
}

function parseEntryLines(lines: string[], kind: 'work' | 'education'): ExtractedCVData['workExperience'] | ExtractedCVData['education'] {
  const entries: unknown[] = [];
  for (const line of lines) {
    const parts = line.split(/\s+[|•]\s+|\s+—\s+|\s+-\s+/).map((part) => part.trim()).filter(Boolean);
    if (parts.length < 2) continue;
    if (kind === 'work') {
      const datePart = parts.find((part) => /\b(19|20)\d{2}\b/.test(part)) || '';
      const dateRange = datePart.match(/((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+)?(?:19|20)\d{2}(?:\s*(?:-|–|to)\s*(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+)?(?:19|20)\d{2}|Present|Current)?/i)?.[0] || '';
      entries.push({
        jobTitle: parts[0],
        companyName: parts[1],
        startDate: dateRange,
        endDate: undefined,
        isCurrent: /\b(present|current)\b/i.test(datePart),
        description: parts.slice(2).filter((part) => part !== datePart).join(' — ') || undefined
      });
    } else {
      entries.push({
        institutionName: parts[0],
        degreeType: parts[1],
        fieldOfStudy: parts[2] || '',
        startDate: parts[3] || undefined,
        endDate: parts[4] || undefined
      });
    }
  }
  return entries as ExtractedCVData['workExperience'] | ExtractedCVData['education'];
}

function localExtract(text: string): ExtractedCVData {
  const lines = text.split(/\r?\n/).map((line) => line.replace(/\s+/g, ' ').trim());
  const nonEmptyLines = lines.filter(Boolean);
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
  const phone = text.match(/(?:\+?\d{1,3}[\s().-]?)?(?:\d[\s().-]?){8,14}\d/)?.[0]?.trim();
  const linkedin = text.match(/https?:\/\/(?:www\.)?linkedin\.com\/[^\s)]+/i)?.[0];
  const portfolio = text.match(/https?:\/\/[^\s)]+/i)?.[0];
  const nameCandidate = nonEmptyLines.slice(0, 8).find((line) =>
    /^[A-Z][A-Za-z'-]+(?:\s+[A-Z][A-Za-z'-]+){1,4}$/.test(line)
  );
  const cities = [
    'Johannesburg', 'Sandton', 'Soweto', 'Pretoria', 'Centurion', 'Cape Town', 'Stellenbosch',
    'George', 'Durban', 'Pietermaritzburg', 'Bloemfontein', 'Gqeberha', 'Port Elizabeth',
    'East London', 'Polokwane', 'Mbombela', 'Kimberley', 'Rustenburg'
  ];
  const city = cities.find((place) => containsTerm(text, place));
  const country = containsTerm(text, 'South Africa') ? 'South Africa' : undefined;
  const postalCode = text.match(/\b(?:postal|post|zip)\s*(?:code)?\s*[:#-]?\s*([A-Z0-9][A-Z0-9-]{1,9})\b/i)?.[1]?.trim();
  const provinces = [
    'Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal', 'Limpopo',
    'Mpumalanga', 'Northern Cape', 'North West', 'Western Cape'
  ];
  const province = provinces.find((name) => containsTerm(text, name));
  const summaryLines = findSection(lines, ['summary', 'professional summary', 'profile', 'professional profile', 'career summary', 'objective']);
  const workLines = findSection(lines, ['work experience', 'professional experience', 'employment history', 'career history', 'experience']);
  const educationLines = findSection(lines, ['education', 'education and training', 'academic background', 'qualifications']);
  const languageLines = findSection(lines, ['languages']);

  return {
    personalInfo: {
      ...(nameCandidate ? { fullName: nameCandidate } : {}),
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {}),
      ...(city ? { location: city, city } : {}),
      ...(country ? { country } : {}),
      ...(province ? { province } : {}),
      ...(postalCode ? { postalCode } : {}),
      ...(linkedin ? { linkedIn: linkedin } : {}),
      ...(portfolio ? { portfolio } : {})
    },
    ...(summaryLines.length ? { summary: summaryLines.join(' ').slice(0, 1200) } : {}),
    workExperience: parseEntryLines(workLines, 'work') as ExtractedCVData['workExperience'],
    education: parseEntryLines(educationLines, 'education') as ExtractedCVData['education'],
    skills: extractSkills(text),
    qualifications: extractLines(text, qualificationPattern),
    certifications: extractLines(text, certificationPattern),
    languages: languageLines.flatMap((line) => line.split(/[,;|]/)).map((language) => language.trim()).filter(Boolean)
  };
}

export async function extractDocumentData(
  buffer: Buffer,
  mimeType: string
): Promise<{ data: ExtractedCVData; error: string | null; text: string }> {
  let text = '';
  if (mimeType === 'application/pdf') {
    text = (await pdfParse(buffer)).text;
  } else if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    text = (await mammoth.extractRawText({ buffer })).value;
  } else {
    return {
      data: { skills: [], qualifications: [], certifications: [] },
      error: 'Text extraction supports PDF and DOCX. Add details manually for scanned images or legacy DOC files.',
      text
    };
  }

  if (!text.trim()) {
    return {
      data: { skills: [], qualifications: [], certifications: [] },
      error: 'No selectable text was found. This may be a scanned document; add the details manually.',
      text
    };
  }

  return {
    data: localExtract(text),
    error: null,
    text
  };
}
