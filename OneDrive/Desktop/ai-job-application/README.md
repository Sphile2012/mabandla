# AI Job Application Platform

<cite index="1-1,1-3,1-4">An AI-assisted job application platform that helps job seekers find suitable vacancies and manage applications from one place. Upload your information once, discover relevant jobs, prepare stronger applications and track your progress.</cite>

## Purpose

<cite index="1-1">Help job seekers find suitable vacancies and manage applications from one place, with AI assistance and user-controlled submission.</cite>

## Initial Market

<cite index="1-2">South Africa, with room to expand to other markets after validating the product.</cite>

## Technology Stack

### Frontend
- React 18 + TypeScript
- Vite (build tool)
- React Router (routing)
- Zustand (state management)
- React Query (server state)
- React Hook Form + Zod (form validation)
- IndexedDB via idb (offline storage)
- PWA + Service Workers (offline support)
- Lucide React (icons)

### Backend
- Node.js + TypeScript
- Express.js (REST API)
- Supabase (PostgreSQL database + authentication)
- JWT (session management)
- OpenAI API (AI features)
- Multer (file uploads)
- pdf-parse + mammoth (document parsing)

### Infrastructure
- Supabase for database and authentication
- Object storage for CV and document files
- Winston for logging

## Project Structure

```
├── frontend/           # React + TypeScript frontend
│   ├── src/
│   │   ├── components/    # Reusable UI components
│   │   ├── pages/         # Page components
│   │   ├── hooks/         # Custom React hooks
│   │   ├── services/      # API and service layer
│   │   ├── store/         # Zustand stores
│   │   ├── types/         # TypeScript types
│   │   ├── utils/         # Utility functions
│   │   └── lib/           # Third-party configurations
│   └── public/            # Static assets
│
├── backend/            # Node.js + TypeScript backend
│   ├── src/
│   │   ├── controllers/   # Request handlers
│   │   ├── routes/        # API routes
│   │   ├── services/      # Business logic
│   │   ├── middleware/    # Express middleware
│   │   ├── models/        # Data models
│   │   ├── types/         # TypeScript types
│   │   └── utils/         # Utility functions
│   └── tests/             # Backend tests
│
└── docs/               # Documentation
```

## Key Features

### MVP Features (First Release)
- ✅ Secure registration and profile management
- ✅ CV upload and editable extracted profile
- ✅ Vacancy search and saved jobs
- ✅ Explainable job matching
- ✅ Cover-letter and CV assistance
- ✅ Persistent application tracker with manual status updates, notes, references and follow-ups

### Core Features
<cite index="1-16,1-17,1-18">A. Account creation with email verification, secure password reset, optional multi-factor authentication, session management and account deletion</cite>

<cite index="1-19,1-20">B. Job-seeker profile storing preferred job titles, industries, locations, remote/on-site preference, employment type, salary expectations, experience level, languages and availability</cite>

<cite index="1-21,1-22">C. CV and document vault for uploading CVs, certificates, transcripts, licenses, portfolios and references with clear document management</cite>

<cite index="1-23,1-24,1-25">D. AI-powered CV information extraction that suggests structured details which users must confirm or correct, never inventing qualifications</cite>

<cite index="1-26,1-27,1-28">E. Vacancy discovery using approved job-board feeds with filters for role, location, salary, work arrangement, experience level and closing date</cite>

<cite index="1-29,1-30,1-31">F. AI job matching with explainable match scores showing matching skills, missing requirements and suitability reasons</cite>

<cite index="1-32,1-33,1-34">G. Eligibility and closing-date checks highlighting requirements with user making final eligibility decisions</cite>

<cite index="1-36,1-37,1-38">H. Tailored CV suggestions showing comparisons with user accepting or rejecting every edit, never adding false claims</cite>

<cite index="1-39,1-40,1-41">I. Cover-letter and application-answer assistant with editable drafts and tone selection</cite>

<cite index="1-43,1-44,1-45">J. Application review and approval showing all details before submission with clear approval step</cite>

<cite index="1-46,1-47,1-48">K. Application submission via authorized APIs or guided hand-off to employer sites, never bypassing access controls</cite>

<cite index="1-49,1-50,1-51">L. Application tracker recording statuses, dates, employers, roles and notes</cite>

<cite index="1-52,1-53,1-54">M. Notifications and reminders with user-controlled channels and frequency</cite>

<cite index="1-55,1-56,1-57">N. Interview preparation with practice questions and answer structures</cite>

<cite index="1-59,1-60">O. Skills and career development identifying requested skills and suggesting learning resources</cite>

<cite index="1-61,1-62,1-63">P. Employer and vacancy verification signals with fraud detection</cite>

<cite index="1-65,1-66">Q. Help center with FAQs, support contact and data management guidance</cite>

## Important Principles

<cite index="1-11,1-12">**User Control**: The platform does not apply blindly. Applicants must review vacancies, check prepared information and approve applications before submission.</cite>

<cite index="1-13">**Compliance**: Some employers' websites do not permit automated submissions, so the product uses approved integrations or guides users through applications.</cite>

## User Journey

<cite index="1-69,1-70,1-71,1-72,1-73,1-74,1-75,1-76">
1. **Join** - Create account, verify email, accept privacy information
2. **Build profile** - Enter career preferences, upload CV and documents
3. **Check extracted details** - Review and correct education, work history and skills
4. **Discover opportunities** - Browse matching vacancies, confirm listing details
5. **Prepare application** - Generate tailored CV, cover letter and draft answers
6. **Review and approve** - Check every detail, choose whether to proceed
7. **Submit or hand off** - Submit via authorized route or continue on employer website
8. **Track progress** - Record results, receive reminders, prepare for interviews
</cite>

## Privacy & Security

<cite index="1-91,1-92,1-93">CVs and certificates contain personal information. For South African launch, designed around the Protection of Personal Information Act (POPIA). Clear explanations of what information is collected, why it's needed, who receives it, how long it's kept and user rights.</cite>

Key security measures:
- <cite index="1-94">Encryption in transit and at rest; protected secrets and API keys</cite>
- <cite index="1-95">Role-based access, least-privilege permissions, secure file storage and expiring download links</cite>
- <cite index="1-96">Clear permission before sharing documents or submitting applications</cite>
- <cite index="1-97">Audit trail of important actions without exposing unnecessary personal data</cite>
- <cite index="1-98">Account export and deletion processes with retention schedule</cite>
- <cite index="1-99,1-100">No selling of CVs or personal information; no unrelated data usage without legal basis</cite>
- <cite index="1-101">Protection against malicious uploads, prompt injection, account takeover and fraudulent vacancies</cite>
- <cite index="1-102">Human review route for AI errors and accessibility concerns</cite>

## Setup Instructions

### Prerequisites
- Node.js 18+ and npm
- Supabase account
- OpenAI API key

### Installation

1. Clone the repository
2. Install dependencies:
```bash
npm run install:all
```

3. Configure environment variables:

**Backend (.env)**
```env
# Server
PORT=3001
NODE_ENV=development

# Supabase
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# JWT
JWT_SECRET=your_jwt_secret
JWT_EXPIRES_IN=7d

# OpenAI
OPENAI_API_KEY=your_openai_api_key

# File Upload
MAX_FILE_SIZE=10485760
ALLOWED_FILE_TYPES=pdf,doc,docx,jpg,jpeg,png
```

**Frontend (.env)**
```env
VITE_API_URL=http://localhost:3001
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

4. Apply the SQL files in `supabase/migrations/` to your Supabase project in filename order. Use the Supabase SQL Editor (or your normal reviewed migration workflow). These migrations add private document buckets, confirmed CV extraction fields, verified-job controls, CV versions, match alerts, profile details, and payment records. Do not expose the service-role key in the frontend.

   The latest location migration adds country and postal-code fields to job listings and employer profiles. Job seeker country, province/state, city and postal code are stored in the profile details JSON.

5. In Supabase, open **Authentication → Sign In / Providers → Email** and disable email confirmation if you want password signup without verification emails. This changes the security posture of signup; use strong passwords and appropriate abuse controls.

6. To enable Google sign-in:
   - Create a Google OAuth client in Google Cloud and add the Supabase callback URL shown on the Supabase Google provider page as an authorized redirect URI. For the current project it is `https://ybfuvqznjezdicmultkt.supabase.co/auth/v1/callback`.
   - Enter the client ID and secret directly in **Supabase → Authentication → Sign In / Providers → Google**, then enable Google.
   - Add your app callback (for local development, `http://localhost:5173/auth/callback`) to Supabase's allowed redirect URLs. Never put the Google client secret in frontend environment variables or chat.

   To enable LinkedIn sign-in, create a LinkedIn OpenID Connect app, use the Supabase project's OAuth callback URL as its redirect URL, then enter the LinkedIn client ID and secret in **Supabase → Authentication → Sign In / Providers → LinkedIn (OIDC)** and enable the provider. Keep provider secrets in Supabase; the frontend only starts OAuth and must never contain a client secret. Add `http://localhost:5173/auth/callback` to the allowed redirect URLs.

7. For AI CV extraction, interview practice, CV tailoring, or cover-letter drafting, configure `OPENAI_API_KEY` on the backend only. CV tailoring and cover-letter drafting send personal CV/profile information to the configured AI provider only after the user explicitly consents in the UI. Local ATS checklist analysis does not send CV content to the AI provider.

8. For PayFast, begin with `PAYFAST_TEST_MODE=true`. Configure the merchant ID, merchant key, optional passphrase, `API_PUBLIC_URL` (public HTTPS backend), and `FRONTEND_URL` on the server. PayFast must be able to reach `/api/payments/notify`; test checkout and notifications in sandbox before changing to live mode. Plans are monthly and currently priced at R29, R59, and R99. Never expose merchant credentials in the frontend.

9. Job listings are shown only when active, manually verified, and linked to an HTTPS source. New user-submitted listings stay unverified; an authorized reviewer must verify a real source before users can see or match with them. No fake/demo listings are shown as vacancies.

10. Live job search also queries public feeds (The Muse, Arbeitnow, Remote OK, and the South African Indeed RSS feed). LinkedIn and PNet results require an authorized partner/API/feed URL configured on the backend as `LINKEDIN_JOBS_FEED_URL` or `PNET_JOBS_FEED_URL`. Feed URLs can use `{q}` and `{location}` placeholders and return JSON, RSS, or Atom. Do not scrape logged-in pages or bypass a provider's access restrictions. Live-feed results link back to the provider and are not treated as manually verified database vacancies.

11. Run development servers:
```bash
npm run dev
```

Frontend: http://localhost:5173
Backend: http://localhost:3001

## Revenue Model

<cite index="1-2">Possible options include a free tier with limited job matches and paid plans for higher usage, advanced CV assistance or additional tracking tools. Illustrative prices previously considered are R49, R99 and R149 per month.</cite>

## Success Metrics

- Number of users who complete a profile
- Share of suggested vacancies users consider relevant
- Number of applications prepared and approved by users
- Time taken to prepare an application compared with previous process
- Application completion and submission error rates
- Number of interviews users report receiving
- User satisfaction, retention, support requests and privacy/security incidents

## Contributing

See CONTRIBUTING.md for development guidelines.

## License

MIT
